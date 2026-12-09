import { config } from "./config.js";
import { db } from "./db.js";

/** Calls any OpenAI-compatible chat endpoint (FreeLLMAPI by default) and records usage. */
export async function chat(system: string, user: string, jobType?: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const res = await fetchImpl(`${config.llm.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.llm.apiKey}` },
    body: JSON.stringify({
      model: config.llm.model,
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
      provider: config.llm.baseUrl.includes("localhost") ? "freellmapi" : "openai-compatible",
      model: body.model ?? config.llm.model,
      jobType,
      inputTokens: body.usage?.prompt_tokens ?? 0,
      outputTokens: body.usage?.completion_tokens ?? 0,
    },
  });
  return body.choices[0]?.message.content ?? "";
}

export function extractJson<T>(text: string): T {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("LLM did not return JSON");
  return JSON.parse(m[0]) as T;
}
