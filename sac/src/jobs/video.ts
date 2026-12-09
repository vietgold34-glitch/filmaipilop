import { writeFileSync } from "node:fs";
import { db, log } from "../db.js";
import { renderProductShort } from "../video/render.js";
import { shopLabel } from "./content.js";

export function trustLines(p: { rating: number | null; sales: number | null; shopType: string | null }) {
  return [
    p.rating ? `${p.rating.toFixed(1)}★ từ người mua thật` : null,
    p.sales ? `Đã bán ${p.sales.toLocaleString("vi-VN")}` : null,
    shopLabel(p.shopType),
    "Giao qua Shopee, đổi trả theo chính sách Shopee",
  ].filter((x): x is string => Boolean(x));
}

const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

/** video.render — render approved content that has no video yet. Also writes the post caption next to the MP4. */
export async function renderApproved(limit = 5) {
  const items = await db.content.findMany({
    where: { status: "APPROVED", videos: { none: {} } },
    include: { product: { include: { links: true } } },
    take: limit,
  });
  const done = [];
  for (const c of items) {
    const p = c.product;
    const r = await renderProductShort({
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
    const link = p.links.find((l) => l.subIds.includes(c.id.toLowerCase().replace(/[^a-z0-9]/g, "")));
    writeFileSync(
      r.file.replace(/\.mp4$/, ".txt"),
      [c.caption ?? "", (c.hashtags ?? []).map((h) => `#${h}`).join(" "), link ? `Link: ${link.shortLink}` : "", `Sản phẩm cần gắn: ${p.name}`, r.aiUsd ? "Video có cảnh minh họa bằng AI: bật nhãn \"Nội dung AI\" khi đăng." : ""].filter(Boolean).join("\n"),
    );
    await db.video.create({
      data: { contentId: c.id, filePath: r.file, durationSec: r.durationSec, voiceEngine: r.voice ? "piper" : null, renderMs: r.renderMs },
    });
    await db.content.update({ where: { id: c.id }, data: { status: "READY" } });
    done.push(r.file);
  }
  await log("video.render", { rendered: done.length }, "CONTENT");
  return done;
}
