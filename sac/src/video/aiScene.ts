import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../db.js";

/** AI scene: a person holding/showing the real product image, via fal (pay per use). Labelled as AI in the video. */
export const aiConfigured = () => Boolean(process.env.FAL_KEY) && process.env.AI_SCENE !== "off";

const IMAGE_MODEL = () => process.env.AI_IMAGE_MODEL ?? "fal-ai/nano-banana/edit";
const VIDEO_MODEL = () => process.env.AI_VIDEO_MODEL ?? "fal-ai/kling-video/v2.5-turbo/pro/image-to-video";
const USD_VND = () => Number(process.env.USD_VND ?? 26000);
// Prices checked 2026-12-09 on fal: nano-banana edit 0.0398 USD/image, kling 2.5 turbo pro 0.07 USD/s.
const COST_USD = { image: Number(process.env.AI_IMAGE_COST_USD ?? 0.0398), videoPerSec: Number(process.env.AI_VIDEO_COST_USD_PER_SEC ?? 0.07) };

type Fetch = typeof fetch;

export async function falRun<T>(model: string, input: unknown, fetchImpl: Fetch = fetch, pollMs = 4000): Promise<T> {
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

export function presenterPrompt(productName: string) {
  return (
    `A friendly young Vietnamese person in a bright, tidy home, holding this exact product (${productName}) ` +
    `toward the camera at chest height, product clearly visible, label and shape unchanged, natural smartphone photo, ` +
    `vertical 9:16, no text, no logos added.`
  );
}

/** Returns the clip file name inside publicDir and records the cost as a real expense. */
export async function makePresenterClip(id: string, productName: string, productImageUrl: string, publicDir: string, fetchImpl: Fetch = fetch) {
  const img = await falRun<{ images: { url: string }[] }>(
    IMAGE_MODEL(),
    { prompt: presenterPrompt(productName), image_urls: [productImageUrl], num_images: 1, aspect_ratio: "9:16", output_format: "jpeg" },
    fetchImpl,
  );
  const still = img.images[0]?.url;
  if (!still) throw new Error("fal không trả ảnh");
  const vid = await falRun<{ video: { url: string } }>(
    VIDEO_MODEL(),
    {
      prompt: "The person turns the product slightly to show it to the camera and smiles, gentle handheld camera, product stays the same",
      image_url: still,
      duration: "5",
      negative_prompt: "product changes shape, extra hands, text, watermark, blur, distortion",
    },
    fetchImpl,
  );
  const res = await fetchImpl(vid.video.url);
  const file = `${id}-ai.mp4`;
  writeFileSync(join(publicDir, file), Buffer.from(await res.arrayBuffer()));
  const usd = COST_USD.image + COST_USD.videoPerSec * 5;
  await db.apiUsage.create({ data: { provider: "fal", model: `${IMAGE_MODEL()} + ${VIDEO_MODEL()}`, jobType: "video.ai_scene", costVnd: Math.round(usd * USD_VND()) } });
  await db.expense.create({ data: { category: "api", note: `AI scene ${id}`, amountVnd: Math.round(usd * USD_VND()), date: new Date() } });
  return { file, usd };
}
