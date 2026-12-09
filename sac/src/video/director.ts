/**
 * Video Director agent: 1) a fixed AI presenter (character), 2) the real product image,
 * 3) a shot list (setting, camera angle, surroundings, action) -> keyframe per shot -> 5s clip per shot.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { db, log } from "../db.js";
import { chat, extractJson } from "../llm.js";
import { costs, download, falRun, models, recordCost } from "./aiScene.js";

export interface Shot {
  setting: string; // where: kitchen counter, office desk...
  camera: string; // angle/framing: close-up, medium shot, over-the-shoulder, top-down...
  surroundings: string; // props and light around the subject
  action: string; // what the presenter does with the product
  motion: string; // camera/subject motion for the video model
  keyframeUrl?: string; // fal URL of the approved still for this shot
  keyframeFile?: string; // local copy in publicDir
}

export const DEFAULT_CHARACTER =
  "Vietnamese woman, about 25 years old, friendly natural smile, shoulder-length black hair, light makeup, plain cream t-shirt";

/** Step 1: get the active presenter, creating it once if none exists. */
export async function ensureCharacter(description = process.env.CHARACTER_DESC ?? DEFAULT_CHARACTER, name = "host") {
  const existing = await db.character.findFirst({ where: { active: true }, orderBy: { createdAt: "desc" } });
  if (existing) return existing;
  return createCharacter(name, description);
}

export async function createCharacter(name: string, description: string, outDir = join("output", "characters")) {
  const out = await falRun<{ images: { url: string }[] }>(models.t2i(), {
    prompt:
      `Photorealistic half-body portrait of ${description}. Facing camera, hands visible and empty, ` +
      `plain light-grey studio background, soft even light, smartphone photo quality, vertical 9:16, no text.`,
    aspect_ratio: "9:16",
    output_format: "jpeg",
  });
  const url = out.images[0]?.url;
  if (!url) throw new Error("fal không trả ảnh nhân vật");
  mkdirSync(outDir, { recursive: true });
  const localPath = await download(url, join(outDir, `${name}.jpg`));
  await recordCost(costs.image, `Nhân vật ${name}`, models.t2i());
  await db.character.updateMany({ data: { active: false } });
  const c = await db.character.upsert({
    where: { name },
    create: { name, description, imageUrl: url, localPath },
    update: { description, imageUrl: url, localPath, active: true },
  });
  await log("character.create", { name }, "CONTENT");
  return c;
}

const PLAN_SYSTEM = `You are a director of short vertical product videos for Shopee Vietnam.
Plan realistic shots of ONE presenter showing ONE product in a normal Vietnamese home or workplace.
Return ONLY JSON: {"shots":[{"setting":"...","camera":"...","surroundings":"...","action":"...","motion":"..."}]} in English.
- setting: concrete place where this product is really used.
- camera: framing and angle (e.g. "medium close-up, eye level", "top-down over the table", "over-the-shoulder").
- surroundings: 3-5 props, light and time of day that fit the setting.
- action: the presenter shows or uses the product the normal way; product fully visible; never eating/drinking claims of results.
- motion: one short sentence of camera + subject motion for a 5 second clip.
Vary the camera between shots.`;

export function fallbackShots(n: number): Shot[] {
  const base: Shot[] = [
    { setting: "bright modern Vietnamese apartment living room", camera: "medium close-up, eye level", surroundings: "sofa, small plant, morning window light", action: "presenter holds the product toward the camera at chest height", motion: "slow push-in while the presenter turns the product slightly and smiles" },
    { setting: "tidy kitchen counter", camera: "close-up, slightly top-down", surroundings: "wooden counter, cups, soft daylight", action: "presenter's hands place the product on the counter and point to its details", motion: "gentle handheld pan following the hands" },
    { setting: "office desk", camera: "over-the-shoulder", surroundings: "laptop, notebook, warm desk lamp", action: "presenter picks the product up from the desk", motion: "slow orbit around the desk" },
  ];
  return base.slice(0, n);
}

/** Step 3a: plan the shots with the free LLM, stored on the content for review. */
export async function planShots(contentId: string, n = Number(process.env.AI_SHOTS ?? 2)): Promise<Shot[]> {
  const c = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { product: true } });
  if (Array.isArray(c.shotPlan) && c.shotPlan.length) return c.shotPlan as unknown as Shot[];
  let shots: Shot[];
  try {
    const raw = await chat(PLAN_SYSTEM, `Product: ${c.product.name}\nScript: ${c.script}\nNumber of shots: ${n}`, "video.plan");
    shots = extractJson<{ shots: Shot[] }>(raw).shots.slice(0, n);
    if (!shots.length || shots.some((s) => !s.setting || !s.camera || !s.action)) throw new Error("plan rỗng");
  } catch {
    shots = fallbackShots(n);
  }
  await db.content.update({ where: { id: contentId }, data: { shotPlan: shots as object[] } });
  return shots;
}

export function keyframePrompt(productName: string, s: Shot) {
  return (
    `Image 1 is the presenter, image 2 is the product (${productName}). Create a new photo of the SAME person from image 1 ` +
    `with the EXACT product from image 2 (same shape, color, label; do not redesign it). ` +
    `Setting: ${s.setting}. Camera: ${s.camera}. Surroundings: ${s.surroundings}. Action: ${s.action}. ` +
    `Photorealistic smartphone video frame, natural light, vertical 9:16, no added text or logos.`
  );
}

/** Steps 2+3b: character + product + shot -> one still per shot (cheap, ~1.000đ each). Saved on the plan for preview. */
export async function makeKeyframes(contentId: string, publicDir: string, redo = false) {
  const c = await db.content.findUniqueOrThrow({ where: { id: contentId }, include: { product: true } });
  if (!c.product.imageUrl || !/^https?:/.test(c.product.imageUrl)) throw new Error("Sản phẩm chưa có ảnh URL");
  const character = await ensureCharacter();
  const shots = await planShots(contentId);
  mkdirSync(publicDir, { recursive: true });
  let usd = 0;
  for (const [i, s] of shots.entries()) {
    if (s.keyframeUrl && !redo) continue;
    const key = await falRun<{ images: { url: string }[] }>(models.image(), {
      prompt: keyframePrompt(c.product.name, s),
      image_urls: [character.imageUrl, c.product.imageUrl],
      aspect_ratio: "9:16",
      output_format: "jpeg",
    });
    const still = key.images[0]?.url;
    if (!still) throw new Error(`Cảnh ${i + 1}: fal không trả ảnh`);
    s.keyframeUrl = still;
    s.keyframeFile = `${contentId}-key${i + 1}.jpg`;
    await download(still, join(publicDir, s.keyframeFile));
    usd += costs.image;
  }
  await db.content.update({ where: { id: contentId }, data: { shotPlan: shots as object[] } });
  if (usd) await recordCost(usd, `Khung hình ${contentId}`, models.image());
  await log("video.keyframes", { contentId, shots: shots.length, usd }, "CONTENT");
  return shots;
}

/** Step 3c: each keyframe -> 5s clip. Reuses keyframes already made (and previewed). */
export async function makeShots(contentId: string, _productName: string, _productImageUrl: string, publicDir: string) {
  const character = await ensureCharacter();
  const shots = await makeKeyframes(contentId, publicDir);
  const clips: string[] = [];
  for (const [i, s] of shots.entries()) {
    const vid = await falRun<{ video: { url: string } }>(models.video(), {
      prompt: `${s.motion}. The product keeps exactly the same shape and label.`,
      image_url: s.keyframeUrl,
      duration: "5",
      negative_prompt: "product changes shape, extra hands, extra fingers, text, watermark, blur, distortion",
    });
    const file = `${contentId}-shot${i + 1}.mp4`;
    await download(vid.video.url, join(publicDir, file));
    clips.push(file);
  }
  const usd = costs.videoPerSec * 5 * clips.length;
  await recordCost(usd, `Video Director ${contentId} (${clips.length} cảnh)`, models.video());
  await log("video.director", { contentId, shots: clips.length, usd }, "CONTENT");
  return { clips, usd, character: character.name };
}
