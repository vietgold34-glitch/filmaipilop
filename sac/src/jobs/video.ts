import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makeThumbnail, newCode, saveAsset } from "../library.js";
import { db, log } from "../db.js";
import { PUBLIC_DIR, renderProductShort, renderStoryboard } from "../video/render.js";
import type { Shot } from "../video/director.js";
import { shopLabel } from "./content.js";

export function trustLines(p: { rating: number | null; sales: number | null; shopType: string | null }) {
  return [
    p.rating ? `${p.rating.toFixed(1)}★ từ người mua thật` : null,
    p.sales ? `Đã bán ${p.sales.toLocaleString("vi-VN")}` : null,
    shopLabel(p.shopType),
    "Giao qua Shopee, đổi trả theo chính sách Shopee",
  ].filter((x): x is string => Boolean(x));
}

const vnd = (n: number) => (n > 0 ? `${n.toLocaleString("vi-VN")}đ` : "");
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

/** video.render — render approved content that has no video yet. Also writes the post caption next to the MP4. */
export const hasStoryboard = (plan: unknown): plan is Shot[] => Array.isArray(plan) && plan.some((x) => x && typeof x.voice === "string" && x.voice);

export async function renderApproved(limit = 5, contentId?: string) {
  const items = await db.content.findMany({
    where: contentId ? { id: contentId, approvedAt: { not: null } } : { status: "APPROVED", videos: { none: {} } },
    include: { product: { include: { links: true } } },
    take: limit,
  });
  const done = [];
  for (const c of items) {
    const p = c.product;
    const plan = c.shotPlan as unknown;
    const r = hasStoryboard(plan)
      ? await renderStoryboard({
          id: c.id,
          hook: c.hook ?? p.name,
          productImage: p.imageUrl ?? "",
          price: vnd(p.priceVnd),
          trust: trustLines(p),
          scenes: plan.map((s) => ({
            voice: s.voice ?? "",
            clip: s.clipFile,
            clipSec: s.clipSec,
            image: s.keyframeFile,
            ai: Boolean(s.clipFile || s.keyframeFile),
          })),
        })
      : await renderProductShort({
      id: c.id,
      hook: c.hook ?? p.name,
      script: c.script,
      image: p.imageUrl ?? "",
      price: vnd(p.priceVnd),
      rating: p.rating?.toFixed(1),
      sold: p.sales ? short(p.sales) : undefined,
      productName: p.name,
      trust: trustLines(p),
    });
    const usedAi = "ai" in r ? r.ai : false;
    const link = p.links.find((l) => l.subIds.includes(c.id.toLowerCase().replace(/[^a-z0-9]/g, "")));
    writeFileSync(
      r.file.replace(/\.mp4$/, ".txt"),
      [c.caption ?? "", (c.hashtags ?? []).map((h) => `#${h}`).join(" "), link ? `Link: ${link.shortLink}` : "", `Sản phẩm cần gắn: ${p.name}`, usedAi ? "Video có cảnh minh họa bằng AI: bật nhãn \"Nội dung AI\" khi đăng." : ""].filter(Boolean).join("\n"),
    );
    await db.video.create({
      data: { contentId: c.id, filePath: r.file, durationSec: r.durationSec, voiceEngine: r.voice ? "piper" : null, renderMs: r.renderMs },
    });
    // Kho nội dung: video dựng + thumbnail + giọng đọc, mỗi lần dựng là một phiên bản.
    await saveAsset(c.id, "RENDER", { path: r.file, meta: { durationSec: r.durationSec, ai: usedAi } });
    const thumb = makeThumbnail(r.file);
    if (thumb) await saveAsset(c.id, "THUMBNAIL", { path: thumb });
    const wav = join(PUBLIC_DIR, `${c.id}.wav`);
    if (r.voice && existsSync(wav)) await saveAsset(c.id, "VOICE", { path: wav });
    await db.content.update({ where: { id: c.id }, data: { status: "READY", code: c.code ?? newCode() } });
    done.push(r.file);
  }
  await log("video.render", { rendered: done.length }, "CONTENT");
  return done;
}
