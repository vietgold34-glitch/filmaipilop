/**
 * Chấm hook theo skill yt-script: 5 thuộc tính 0-100, điểm chung = 0.6 × trung bình + 0.4 × thấp nhất.
 * >=72 MẠNH, 55-71 DÙNG ĐƯỢC, <55 YẾU. Điểm thấp là lý do xem lại, điểm cao không phải lời hứa.
 */
export type HookAttr = "cuThe" | "goiNguoiXem" | "ruiRo" | "toMo" | "ngan";
export const ATTR_VI: Record<HookAttr, string> = { cuThe: "CỤ THỂ", goiNguoiXem: "GỌI NGƯỜI XEM", ruiRo: "RỦI RO", toMo: "TÒ MÒ", ngan: "NGẮN" };

const CLICHE = /tuyệt vời|đỉnh cao|siêu phẩm|thần thánh|thần kỳ|bí mật|khủng khiếp|đỉnh của chóp|không thể tin|cực phẩm|hết sẩy/gi;
const FILLER = /\b(thì|mà|là|nói chung|kiểu như|thật sự là)\b/gi;
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function scoreHook(text: string) {
  const t = text.trim();
  const low = t.toLowerCase();
  const words = t.split(/\s+/).filter(Boolean);
  const first6 = words.slice(0, 6).join(" ").toLowerCase();
  const you = /\b(bạn|chị em|anh em|mẹ bỉm|ai đang|ai hay|người hay)\b/;
  const s: Record<HookAttr, number> = {
    cuThe: clamp(45 + (/\d/.test(t) ? 30 : 0) + (/\d+\s*(k|đ|đồng|giây|phút|ngày|%|lần|cm|kg|ml)/i.test(t) ? 10 : 0) + (/\s[A-ZĐ][\p{L}]+/u.test(t) ? 10 : 0) - 15 * (t.match(CLICHE)?.length ?? 0) - 5 * (t.match(FILLER)?.length ?? 0)),
    goiNguoiXem: you.test(first6) ? 100 : you.test(low) ? 70 : 20,
    ruiRo: /mất|tốn|phí tiền|sai|đừng|hỏng|lỗi|bỏ lỡ|nếu không|cứ .* mãi|thiệt|hối hận|khổ/.test(low) ? 85 : 30,
    toMo: clamp((/vì sao|tại sao|làm sao|sao lại|không ai|hóa ra|cho đến khi|thật ra|\?|điều này|cái này/.test(low) ? 85 : 35) - (/\b(bởi vì|nghĩa là|tức là)\b/.test(low) ? 30 : 0)),
    // Short video: hook đọc trong ~3 giây nên 6-14 từ là đẹp nhất.
    ngan: words.length >= 6 && words.length <= 14 ? 100 : clamp(100 - 10 * (words.length < 6 ? 6 - words.length : words.length - 14)),
  };
  const vals = Object.values(s);
  const min = Math.min(...vals);
  const total = Math.round(0.6 * (vals.reduce((a, b) => a + b, 0) / vals.length) + 0.4 * min);
  const weakest = (Object.keys(s) as HookAttr[]).find((k) => s[k] === min)!;
  return { total, verdict: total >= 72 ? "MẠNH" : total >= 55 ? "DÙNG ĐƯỢC" : "YẾU", weakest, attrs: s };
}

/** Chọn hook điểm cao nhất trong các bản LLM viết. */
export function bestHook(hooks: { formula?: string; text: string }[]) {
  return hooks
    .filter((h) => h && typeof h.text === "string" && h.text.trim())
    .map((h) => ({ ...h, score: scoreHook(h.text) }))
    .sort((a, b) => b.score.total - a.score.total)[0];
}
