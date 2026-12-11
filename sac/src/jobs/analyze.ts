/**
 * Luồng phân tích sản phẩm khi đã có link: Market Intelligence lấy xu hướng từ khóa (Google Trends, TikTok nhập tay),
 * Product Intelligence chấm lại điểm (hoa hồng × nhu cầu × chất lượng × xu hướng) và kết luận CHỌN / CÂN NHẮC / BỎ.
 */
import { db, log } from "../db.js";
import { chat, extractJson } from "../llm.js";
import { score } from "../scoring.js";
import { googleTrends, manualSignal, saveSignal } from "../trends.js";
import { say } from "../agents/radio.js";
import { remember } from "../agents/memory.js";

export function keywordFromName(name: string) {
  return name.toLowerCase().replace(/[\[\(].*?[\]\)]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 1).slice(0, 4).join(" ");
}

const SYSTEM = `Bạn là Product Intelligence của SAC (Shopee Affiliate). Đánh giá một sản phẩm để làm video affiliate.
Dùng đúng số liệu đưa vào, không bịa. Thiếu số thì nói thiếu.
Trả về DUY NHẤT JSON: {"keyword": "từ khóa người Việt hay gõ tìm sản phẩm này, 2-4 từ, tiếng Việt CÓ DẤU đầy đủ, không dấu câu", "think": "<= 20 từ", "verdict": "CHỌN|CÂN NHẮC|BỎ", "why": "<= 30 từ: hoa hồng/đơn, nhu cầu, xu hướng, rủi ro (mùa vụ, cạnh tranh, luật)", "angle": "góc nội dung nên làm, <= 15 từ"}`;

export async function analyzeProduct(productId: string) {
  const p = await db.product.findUniqueOrThrow({ where: { id: productId } });
  let keyword = p.trendKeyword ?? keywordFromName(p.name);
  // 1) LLM chọn từ khóa tìm kiếm tốt hơn tên dài của shop (miễn phí qua FreeLLMAPI).
  let ai: { keyword?: string; think?: string; verdict?: string; why?: string; angle?: string } = {};
  try {
    ai = extractJson(await chat(SYSTEM, `Tên: ${p.name}\nGiá: ${p.priceVnd}đ\nHoa hồng: ${(p.commissionRate * 100).toFixed(1)}%\nSao: ${p.rating ?? "?"}\nĐã bán: ${p.sales ?? "?"}\n(Chưa có xu hướng, chỉ cần keyword ở bước này; verdict tạm)`, "product.analyze"));
    if (ai.keyword) keyword = ai.keyword.toLowerCase().trim();
  } catch { /* giữ từ khóa từ tên */ }

  // 2) Market Intelligence: Google Trends, không được thì tín hiệu nhập tay.
  let trend: { score: number; momentum: number | null; source: string } | null = null;
  try {
    const series = await googleTrends(keyword);
    const s = await saveSignal("GOOGLE_TRENDS", keyword, series);
    trend = { score: s.score, momentum: s.momentum, source: "Google Trends" };
  } catch (e) {
    const m = await manualSignal(keyword);
    if (m) trend = { score: m.score, momentum: m.momentum, source: m.source === "TIKTOK_MANUAL" ? "TikTok (nhập tay)" : "Google Trends (CSV)" };
    await say("MARKET", "PRODUCT", "REPORT", trend ? `Google Trends chặn, mình dùng số nhập tay: "${keyword}" ${trend.score} điểm.` : `Chưa lấy được xu hướng cho "${keyword}". Anh có thể dán CSV Google Trends ở trang Market.`, productId, `Google lỗi: ${String((e as Error).message).slice(0, 60)}`);
  }
  if (trend?.source === "Google Trends") {
    await say("MARKET", "PRODUCT", "REPORT", `Từ khóa "${keyword}": ${trend.score} điểm quan tâm, đà ${trend.momentum! >= 0 ? "tăng" : "giảm"} ${Math.abs(trend.momentum ?? 0)} phần trăm.`, productId, "Lấy 3 tháng Google Trends Việt Nam, so 1/3 cuối với phần trước.");
  }

  // 3) Product Intelligence: điểm mới + kết luận có xu hướng.
  const base = score(p);
  const final = Math.round(base * (trend ? 0.6 + (trend.score / 100) * 0.8 : 1));
  try {
    ai = extractJson(await chat(SYSTEM, `Tên: ${p.name}\nGiá: ${p.priceVnd}đ\nHoa hồng: ${(p.commissionRate * 100).toFixed(1)}% (~${Math.round(p.priceVnd * p.commissionRate)}đ/đơn)\nSao: ${p.rating ?? "?"}\nĐã bán: ${p.sales ?? "?"}\nXu hướng "${keyword}": ${trend ? `${trend.score}/100, đà ${trend.momentum ?? "?"}%, nguồn ${trend.source}` : "chưa có"}`, "product.analyze"));
  } catch { /* LLM lỗi: kết luận theo số */ }
  const verdict = ai.verdict ?? (final > base ? "CHỌN" : "CÂN NHẮC");
  const analysis = `${verdict}: ${ai.why ?? `điểm ${final}`}${ai.angle ? ` · Góc: ${ai.angle}` : ""}`;
  await db.product.update({ where: { id: productId }, data: { trendKeyword: keyword, trendScore: trend?.score ?? null, score: final, analysis, ...(verdict === "BỎ" ? { status: "REJECTED" } : {}) } });
  await say("PRODUCT", verdict === "BỎ" ? "CEO" : "CONTENT", "REPORT", `Sản phẩm ${keyword}: ${analysis}`, productId, ai.think ?? `Điểm gốc ${base}, sau xu hướng ${final}.`);
  if (ai.angle) await remember("PRODUCT", "product.angle", `${keyword}: ${ai.angle}`);
  await log("product.analyze", { productId, keyword, trend: trend?.score, final, verdict }, "PRODUCT");
  return { keyword, trend, base, final, verdict, analysis };
}

/** market.trends: làm mới xu hướng cho các sản phẩm đang chọn (ít lượt để Google không chặn). */
export async function refreshTrends(limit = 5) {
  const ps = await db.product.findMany({ where: { status: "SELECTED" }, orderBy: { discoveredAt: "desc" }, take: limit, select: { id: true } });
  const out = [];
  for (const p of ps) out.push(await analyzeProduct(p.id).catch((e) => ({ error: String(e.message ?? e) })));
  return out;
}
