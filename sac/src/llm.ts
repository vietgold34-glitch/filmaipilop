import { gwFetch } from "./gateway.js";
import { config } from "./config.js";
import { db } from "./db.js";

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
  const res = await fetchImpl(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.8,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text()}`);
  const body = (await res.json()) as {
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

export function extractJson<T>(text: string): T {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("LLM did not return JSON");
  return JSON.parse(m[0]) as T;
}
