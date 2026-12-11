import { gwFetch } from "../gateway.js";
import { writeFileSync } from "node:fs";
import { db } from "../db.js";

/** AI scene: a person holding/showing the real product image, via fal (pay per use). Labelled as AI in the video. */
export const aiConfigured = () => Boolean(process.env.FAL_KEY) && process.env.AI_SCENE !== "off";

const IMAGE_MODEL = () => process.env.AI_IMAGE_MODEL ?? "fal-ai/nano-banana/edit";
const VIDEO_MODEL = () => process.env.AI_VIDEO_MODEL ?? "fal-ai/kling-video/v2.5-turbo/pro/image-to-video";
const USD_VND = () => Number(process.env.USD_VND ?? 26000);
// Prices checked 2026-12-09 on fal: nano-banana edit 0.0398 USD/image, kling 2.5 turbo pro 0.07 USD/s.
const COST_USD = { image: Number(process.env.AI_IMAGE_COST_USD ?? 0.0398), videoPerSec: Number(process.env.AI_VIDEO_COST_USD_PER_SEC ?? 0.07) };

type Fetch = typeof fetch;

export async function falRun<T>(model: string, input: unknown, fetchImpl: Fetch = gwFetch("fal"), pollMs = 4000): Promise<T> {
  const headers = { Authorization: `Key ${process.env.FAL_KEY}`, "Content-Type": "application/json" };
  const sub = await fetchImpl(`${process.env.FAL_QUEUE_BASE ?? "https://queue.fal.run"}/${model}`, { method: "POST", headers, body: JSON.stringify(input) });
  const job = (await sub.json()) as { status_url?: string; response_url?: string; detail?: unknown };
  if (!sub.ok || !job.status_url) throw new Error(`fal ${model}: ${sub.status} ${JSON.stringify(job.detail ?? job).slice(0, 300)}`);
  for (let i = 0; i < 150; i++) {
    const st = (await (await fetchImpl(job.status_url, { headers })).json()) as { status: string };
    if (st.status === "COMPLETED") break;
    if (st.status === "FAILED" || st.status === "ERROR") throw new Error(`fal ${model} thất bại`);
    await new Promise((r) => setTimeout(r, pollMs));
  }
  const out = await fetchImpl(job.response_url!, { headers });
  if (!out.ok) throw new Error(`fal ${model} kết quả lỗi ${out.status}: ${(await out.text()).slice(0, 300)}`);
  return (await out.json()) as T;
}

export const models = { image: IMAGE_MODEL, video: VIDEO_MODEL, t2i: () => process.env.AI_CHARACTER_MODEL ?? "fal-ai/nano-banana" };
export const costs = COST_USD;

export async function recordCost(usd: number, what: string, model: string) {
  const vnd = Math.round(usd * USD_VND());
  await db.apiUsage.create({ data: { provider: "fal", model, jobType: "video.director", costVnd: vnd } });
  await db.expense.create({ data: { category: "api", note: what, amountVnd: vnd, date: new Date() } });
  return vnd;
}

export async function download(url: string, file: string, fetchImpl: Fetch = fetch) {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`Tải ${url} lỗi ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}
