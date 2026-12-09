import { db, log } from "../db.js";
import { chat, extractJson } from "../llm.js";

const SYSTEM = `Bạn là biên kịch video ngắn bán hàng tiếng Việt cho Shopee Video và Facebook Reels.
Viết trung thực: không bịa công dụng, không hứa hẹn y tế, không nói "rẻ nhất". Chỉ dùng thông tin được cung cấp.
KHÔNG viết ở ngôi người đã dùng ("tôi đã dùng", "mình xài thử thấy"): người dẫn là người giới thiệu, dẫn chứng bằng số sao, lượt bán, loại shop.
KHÔNG nói thời gian giao hàng cụ thể; chỉ được nói "giao qua Shopee, đổi trả theo chính sách Shopee".
Trả về DUY NHẤT JSON: {"hook": string (<= 12 từ, 3 giây đầu), "script": string (lời đọc 20-35 giây, 60-90 từ, theo nhịp: vấn đề -> sản phẩm -> bằng chứng (đánh giá/lượt bán) -> kêu gọi bấm giỏ hàng), "caption": string (<= 150 ký tự), "hashtags": string[] (3-5, không dấu #)}`;

export interface Script {
  hook: string;
  script: string;
  caption: string;
  hashtags: string[];
}

const SHOP_LABEL: Record<string, string> = { MALL: "Shopee Mall", PREFERRED: "Shop Yêu thích", PREFERRED_PLUS: "Shop Yêu thích+" };
export const shopLabel = (t?: string | null) => (t ? SHOP_LABEL[t] ?? null : null);

export function productBrief(p: { name: string; priceVnd: number; rating: number | null; sales: number | null; shopType?: string | null }) {
  return [
    `Sản phẩm: ${p.name}`,
    `Giá: ${p.priceVnd.toLocaleString("vi-VN")}đ`,
    p.rating ? `Đánh giá: ${p.rating}/5` : "",
    p.sales ? `Đã bán: ${p.sales}` : "",
    shopLabel(p.shopType) ? `Shop: ${shopLabel(p.shopType)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** content.script — write a draft script for each SELECTED product without content. */
export async function writeScripts(limit = 10) {
  const products = await db.product.findMany({ where: { status: "SELECTED", contents: { none: {} } }, take: limit });
  const made = [];
  for (const p of products) {
    const raw = await chat(SYSTEM, productBrief(p), "content.script");
    const s = extractJson<Script>(raw);
    const c = await db.content.create({
      data: { productId: p.id, hook: s.hook, script: s.script, caption: s.caption, hashtags: s.hashtags ?? [] },
    });
    made.push(c);
  }
  await log("content.script", { made: made.length }, "CONTENT");
  return made;
}

/** Human approval gate: nothing is published without approvedAt. */
export async function approve(contentId: string, approve: boolean, reason?: string) {
  return db.content.update({
    where: { id: contentId },
    data: approve
      ? { status: "APPROVED", approvedAt: new Date(), rejectReason: null }
      : { status: "REJECTED", rejectReason: reason ?? "" },
  });
}
