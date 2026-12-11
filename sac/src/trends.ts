/**
 * Market Intelligence: xu hướng từ khóa.
 *  - Google Trends: endpoint công khai của trang trends.google.com (miễn phí, không chính thức; hay bị 429 nên đi qua gateway, giới hạn 5 lượt/phút).
 *  - Dự phòng: CSV tải tay từ trends.google.com (multiTimeline.csv) hoặc TikTok Creative Center nhập tay.
 */
import { db } from "./db.js";
import { gwFetch } from "./gateway.js";

const strip = (t: string) => JSON.parse(t.slice(t.indexOf("{")));

/** Chuỗi điểm quan tâm 0-100 theo thời gian (VN, 3 tháng). */
export async function googleTrends(keyword: string, geo = "VN", time = "today 3-m", fetchImpl: typeof fetch = gwFetch("gtrends")): Promise<number[]> {
  // Lấy cookie NID trước, Google trả 429 nếu không có.
  const home = await fetchImpl(`https://trends.google.com/trends/?geo=${geo}`);
  const cookie = (home.headers.get("set-cookie") ?? "").split(";")[0];
  const headers = cookie ? { cookie } : undefined;
  const req = { comparisonItem: [{ keyword, geo, time }], category: 0, property: "" };
  const ex = await fetchImpl(`https://trends.google.com/trends/api/explore?hl=vi&tz=-420&req=${encodeURIComponent(JSON.stringify(req))}`, { headers });
  if (!ex.ok) throw new Error(`Google Trends explore ${ex.status}`);
  const w = (strip(await ex.text()).widgets as { id: string; token: string; request: unknown }[]).find((x) => x.id === "TIMESERIES");
  if (!w) throw new Error("Google Trends không trả biểu đồ");
  const ml = await fetchImpl(`https://trends.google.com/trends/api/widgetdata/multiline?hl=vi&tz=-420&req=${encodeURIComponent(JSON.stringify(w.request))}&token=${w.token}`, { headers });
  if (!ml.ok) throw new Error(`Google Trends dữ liệu ${ml.status}`);
  return (strip(await ml.text()).default.timelineData as { value: number[] }[]).map((d) => d.value[0] ?? 0);
}

/** Mức quan tâm gần đây (1/3 cuối chuỗi) và đà tăng so với phần trước. */
export function trendScore(series: number[]) {
  if (!series.length) return { score: 0, momentum: 0 };
  const cut = Math.max(1, Math.floor(series.length / 3));
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const recent = avg(series.slice(-cut)), before = avg(series.slice(0, -cut));
  const momentum = before ? recent / before - 1 : recent ? 1 : 0;
  const score = Math.min(100, Math.round(recent * (1 + Math.max(-0.5, Math.min(1, momentum)) * 0.5)));
  return { score, momentum: +(momentum * 100).toFixed(0) };
}

/** CSV tải từ trends.google.com: dòng tiêu đề "Tuần,<từ khóa>: (Việt Nam)" rồi "2026-09-14,45". "<1" tính là 0. */
export function parseTrendsCsv(csv: string) {
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const h = lines.findIndex((l) => /^(tuần|week|ngày|day|tháng|month)\s*,/i.test(l));
  if (h < 0) throw new Error("Không đọc được CSV Google Trends");
  const keyword = lines[h].split(",")[1].replace(/:.*$/, "").trim();
  const series = lines.slice(h + 1).map((l) => Number(l.split(",")[1]?.replace("<1", "0")) || 0);
  return { keyword, series };
}

export async function saveSignal(source: string, keyword: string, series: number[] | null, score?: number) {
  const t = series ? trendScore(series) : { score: score ?? 0, momentum: null as number | null };
  return db.trendSignal.create({ data: { source, keyword: keyword.toLowerCase().trim(), score: t.score, momentum: t.momentum, series: series ?? undefined } });
}

/** Tín hiệu nhập tay gần nhất khớp từ khóa (cho TikTok hoặc khi Google chặn). */
export async function manualSignal(keyword: string) {
  // So khớp không dấu: "ao dinh hinh" (nhập tay) khớp "áo định hình".
  const { noAccent } = await import("./agents/radio.js");
  const words = noAccent(keyword).split(/\s+/).filter((w) => w.length > 1);
  const recent = await db.trendSignal.findMany({ where: { source: { not: "GOOGLE_TRENDS" }, createdAt: { gte: new Date(Date.now() - 30 * 86400_000) } }, orderBy: { createdAt: "desc" }, take: 200 });
  return recent.find((s) => words.length && noAccent(s.keyword).split(/\s+/).filter((w) => words.includes(w)).length >= Math.min(2, words.length)) ?? null;
}
