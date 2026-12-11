import { gwFetch } from "./gateway.js";
import { config } from "./config.js";
import { db } from "./db.js";
import { ctx, draft } from "./live.js";

/** Calls any OpenAI-compatible chat endpoint (FreeLLMAPI by default) and records usage. */
const llmProvider = () => (config.llm.baseUrl.includes("openai.com") ? "openai" : "freellmapi");

/** Gọi LLM qua gateway. FreeLLMAPI lỗi mà có LLM_FALLBACK=openai + OPENAI_API_KEY thì chuyển sang OpenAI (trả phí). */
export async function chat(system: string, user: string, jobType?: string, fetchImpl?: typeof fetch): Promise<string> {
  try {
    return await chatOnce(system, user, jobType, fetchImpl ?? gwFetch(llmProvider()), config.llm.baseUrl, config.llm.apiKey, config.llm.model);
  } catch (e) {
    if (fetchImpl || process.env.LLM_FALLBACK !== "openai" || !process.env.OPENAI_API_KEY || llmProvider() === "openai") throw e;
    return chatOnce(system, user, jobType, gwFetch("openai"), "https://api.openai.com/v1", process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL ?? "gpt-4o-mini");
  }
}

async function chatOnce(system: string, user: string, jobType: string | undefined, fetchImpl: typeof fetch, baseUrl: string, apiKey: string, model: string): Promise<string> {
  // Đang trong một việc của worker: xin LLM trả từng chữ (stream) để màn hình phòng hiện chữ đang viết ra.
  const stream = !!ctx.getStore() && process.env.LLM_STREAM !== "0";
  const res = await fetchImpl(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.8,
      ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text()}`);
  const body = (stream && (res.headers.get("content-type") ?? "").includes("event-stream") ? await readStream(res) : await res.json()) as {
    model?: string;
    choices: { message: { content: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  await db.apiUsage.create({
    data: {
      provider: baseUrl.includes("openai.com") ? "openai" : "freellmapi",
      model: body.model ?? model,
      jobType,
      inputTokens: body.usage?.prompt_tokens ?? 0,
      outputTokens: body.usage?.completion_tokens ?? 0,
    },
  });
  // Một số model (qua FreeLLMAPI auto) trả kèm khối suy luận <think>...</think>: bỏ đi.
  return (body.choices[0]?.message.content ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

/** Đọc SSE kiểu OpenAI, ghép chữ dần và đẩy bản nháp lên màn hình phòng. */
async function readStream(res: Response) {
  let text = "", buf = "", model: string | undefined, usage: { prompt_tokens?: number; completion_tokens?: number } | undefined;
  const dec = new TextDecoder();
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim(); if (d === "[DONE]") continue;
      try {
        const j = JSON.parse(d); model ??= j.model; if (j.usage) usage = j.usage;
        const piece = j.choices?.[0]?.delta?.content ?? ""; if (piece) { text += piece; void draft(text); }
      } catch { /* dòng lỗi thì bỏ */ }
    }
  }
  await draft(text, undefined, true);
  return { model, usage, choices: [{ message: { content: text } }] };
}

export function extractJson<T>(text: string): T {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("LLM did not return JSON");
  return JSON.parse(m[0]) as T;
}
