/**
 * Phòng Conversion Intelligence: tối ưu chuyển đổi (khác Phân tích chỉ báo số).
 * Tính phễu thật từng video: click → đơn → hoa hồng, tỉ lệ chuyển đổi, rồi đề xuất giữ / nhân bản / sửa hook-CTA / bỏ.
 * Một lần gọi LLM; kết quả nói trên bộ đàm và ghi vào bộ nhớ chung.
 */
import { db } from "../db.js";
import { chat, extractJson } from "../llm.js";
import { remember } from "./memory.js";
import { say, VI_ONLY, CALL_RULE } from "./radio.js";

const key = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, "");

export async function funnel(days = 14) {
  const since = new Date(Date.now() - days * 86400_000);
  const contents = await db.content.findMany({
    where: { posts: { some: {} } },
    include: { product: { select: { name: true, priceVnd: true, commissionRate: true } }, posts: { select: { socialAccount: { select: { platform: true } } } } },
    take: 100, orderBy: { createdAt: "desc" },
  });
  const links = await db.affiliateLink.findMany({ select: { id: true, subIds: true, clicks: { where: { date: { gte: since }, source: { not: "SIMULATED" } }, select: { clicks: true } } } });
  const orders = await db.order.findMany({ where: { purchasedAt: { gte: since }, source: { not: "SIMULATED" } }, select: { subIds: true, commission: { select: { amountVnd: true } } } });
  return contents.map((c) => {
    const k = key(c.id);
    const clicks = links.filter((l) => l.subIds.includes(k)).reduce((a, l) => a + l.clicks.reduce((x, y) => x + y.clicks, 0), 0);
    const os = orders.filter((o) => o.subIds.includes(k));
    const commission = os.reduce((a, o) => a + (o.commission?.amountVnd ?? 0), 0);
    return { id: c.id, code: c.code, product: c.product.name, price: c.product.priceVnd, hook: c.hook, platforms: [...new Set(c.posts.map((p) => String(p.socialAccount.platform)))], clicks, orders: os.length, cvr: clicks ? +(os.length / clicks * 100).toFixed(1) : 0, commission };
  });
}

const SYSTEM = `Bạn là trưởng phòng Conversion Intelligence (mã CONVERSION) của SAC, chuyên tối ưu chuyển đổi click → đơn cho video Shopee Affiliate.
Chỉ dùng số liệu PHỄU được đưa. ${VI_ONLY} Bạn là anh Khoa. ${CALL_RULE} Ít dữ liệu (dưới 30 click) thì nói là chưa đủ để kết luận, không bịa.
Với mỗi video đáng chú ý, chọn 1 hành động: NHAN_BAN (thắng, làm thêm biến thể), SUA_HOOK (ít click), SUA_CTA (nhiều click ít đơn), DOI_GIA (giá có thể là rào cản), BO (kém sau đủ dữ liệu).
Trả về DUY NHẤT JSON: {"think": "<= 20 từ", "actions": [{"code": "...", "action": "NHAN_BAN|SUA_HOOK|SUA_CTA|DOI_GIA|BO", "why": "<= 15 từ"}], "lines": [{"to": "CONTENT|VIDEO|SOCIAL|CEO", "text": "<= 30 từ, nói với phòng đó, để đọc thành giọng"}], "insight": "1 bài học ngắn để nhớ (<= 25 từ) hoặc rỗng"}`;

export async function conversionReview() {
  const f = await funnel();
  if (!f.length) {
    await say("CONVERSION", "SOCIAL", "REMIND", "Chưa có video nào được đăng nên chưa có phễu chuyển đổi. Phân phối đăng bài giúp mình.", undefined, "Không có bài đăng thì không đo được click và đơn.");
    return { videos: 0 };
  }
  const table = f.map((x) => `${x.code ?? x.id} | ${x.product} | ${x.price}đ | hook "${x.hook}" | ${x.platforms.join(",")} | ${x.clicks} click | ${x.orders} đơn | CVR ${x.cvr}% | HH ${x.commission}đ`).join("\n");
  const r = extractJson<{ think?: string; actions?: { code: string; action: string; why: string }[]; lines?: { to?: string; text: string }[]; insight?: string }>(
    await chat(SYSTEM, `PHỄU 14 NGÀY (code | sản phẩm | giá | hook | kênh | click | đơn | CVR | hoa hồng):\n${table}`, "conversion.review"));
  for (const l of (r.lines ?? []).slice(0, 5)) await say("CONVERSION", ["CONTENT", "VIDEO", "SOCIAL", "CEO"].includes(String(l.to)) ? l.to! : "CEO", "REMIND", l.text, undefined, r.think);
  for (const a of r.actions ?? []) await remember("CONVERSION", "conversion.action", `${a.code}: ${a.action} (${a.why})`);
  if (r.insight) await remember("CONVERSION", "conversion.insight", r.insight);
  return { videos: f.length, actions: r.actions ?? [] };
}
