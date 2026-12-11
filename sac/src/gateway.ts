import { live } from "./live.js";
/**
 * API Gateway: một cửa cho mọi kết nối ra ngoài. Quản lý xác thực (đã cấu hình chưa), giới hạn tốc độ,
 * timeout, thử lại khi 429/5xx/mất mạng, và thống kê lỗi. Chi phí ghi ở ApiUsage (llm.ts, aiScene.ts).
 * Dùng: gwFetch("fal") trả về hàm giống fetch.
 */
export type Provider = "gtrends" | "openai" | "freellmapi" | "fal" | "sheets" | "tiktok" | "youtube" | "facebook" | "shopee" | "telegram";

const env = (k: string) => Boolean(process.env[k]);
export const PROVIDERS: Record<Provider, { name: string; configured: () => boolean; rpm: number; timeoutMs: number; retries: number; paid: boolean }> = {
  freellmapi: { name: "FreeLLMAPI", configured: () => env("LLM_API_KEY") || (process.env.LLM_BASE_URL ?? "").includes("localhost") || !process.env.LLM_BASE_URL, rpm: 30, timeoutMs: 120_000, retries: 2, paid: false },
  openai: { name: "OpenAI", configured: () => env("OPENAI_API_KEY"), rpm: 60, timeoutMs: 120_000, retries: 2, paid: true },
  fal: { name: "fal.ai", configured: () => env("FAL_KEY"), rpm: 20, timeoutMs: 60_000, retries: 1, paid: true },
  sheets: { name: "Google Sheets", configured: () => env("SHEETS_WEBHOOK_URL"), rpm: 20, timeoutMs: 60_000, retries: 2, paid: false },
  tiktok: { name: "TikTok", configured: () => env("TIKTOK_CLIENT_KEY"), rpm: 6, timeoutMs: 300_000, retries: 1, paid: false },
  youtube: { name: "YouTube", configured: () => env("YT_CLIENT_ID"), rpm: 10, timeoutMs: 300_000, retries: 1, paid: false },
  facebook: { name: "Facebook Page", configured: () => env("FB_PAGE_TOKEN"), rpm: 10, timeoutMs: 300_000, retries: 1, paid: false },
  shopee: { name: "Shopee Affiliate", configured: () => env("SHOPEE_APP_ID"), rpm: 30, timeoutMs: 30_000, retries: 2, paid: false },
  gtrends: { name: "Google Trends", configured: () => true, rpm: 5, timeoutMs: 30_000, retries: 1, paid: false },
  telegram: { name: "Telegram", configured: () => env("TELEGRAM_BOT_TOKEN") && env("TELEGRAM_CHAT_ID"), rpm: 20, timeoutMs: 15_000, retries: 2, paid: false },
};

type Stat = { ok: number; fail: number; retried: number; limited: number; lastError?: string; lastAt?: string };
export const stats: Partial<Record<Provider, Stat>> = {};
const stamps: Partial<Record<Provider, number[]>> = {};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rpmOf = (p: Provider) => Number(process.env[`GW_RPM_${p.toUpperCase()}`] ?? PROVIDERS[p].rpm);

/** Chờ tới lượt nếu provider đã đủ số lượt trong 60 giây gần nhất. */
async function takeSlot(p: Provider) {
  const s = (stats[p] ??= { ok: 0, fail: 0, retried: 0, limited: 0 });
  const list = (stamps[p] ??= []);
  for (;;) {
    const now = Date.now();
    while (list.length && now - list[0] > 60_000) list.shift();
    if (list.length < rpmOf(p)) { list.push(now); return; }
    s.limited++;
    await sleep(60_000 - (now - list[0]) + 50);
  }
}

export function gwFetch(p: Provider, base: typeof fetch = fetch): typeof fetch {
  const cfg = PROVIDERS[p];
  return (async (input: any, init?: RequestInit) => {
    const s = (stats[p] ??= { ok: 0, fail: 0, retried: 0, limited: 0 });
    let last: unknown;
    for (let attempt = 0; attempt <= cfg.retries; attempt++) {
      await takeSlot(p);
      const t0 = Date.now(); void live(`→ Gọi ${cfg.name}${attempt ? ` (thử lại ${attempt})` : ""}…`);
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), cfg.timeoutMs);
      try {
        const res = await base(input, { ...init, signal: init?.signal ?? ctl.signal });
        if ((res.status === 429 || res.status >= 500) && attempt < cfg.retries) {
          s.retried++;
          last = new Error(`${cfg.name} ${res.status}`);
          await sleep(Number(res.headers.get("retry-after") ?? 0) * 1000 || 2000 * 2 ** attempt);
          continue;
        }
        if (res.ok) s.ok++; else { s.fail++; s.lastError = `HTTP ${res.status}`; }
        void live(`${res.ok ? "←" : "⚠"} ${cfg.name} trả ${res.status} sau ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
        s.lastAt = new Date().toISOString();
        return res;
      } catch (e) {
        last = e;
        if (attempt < cfg.retries) { s.retried++; await sleep(2000 * 2 ** attempt); continue; }
      } finally {
        clearTimeout(t);
      }
    }
    s.fail++;
    s.lastError = String((last as Error)?.message ?? last).slice(0, 200);
    s.lastAt = new Date().toISOString();
    throw new Error(`Gateway ${cfg.name}: ${s.lastError}`);
  }) as typeof fetch;
}

/** Bảng trạng thái cho dashboard: đã cấu hình chưa, lượt gọi, lỗi, chi phí hôm nay. */
export async function gatewayStatus() {
  const { db } = await import("./db.js");
  const { startOfDayVN } = await import("./budget.js");
  const cost = await db.apiUsage.groupBy({ by: ["provider"], where: { createdAt: { gte: startOfDayVN() } }, _sum: { costVnd: true }, _count: true });
  return (Object.keys(PROVIDERS) as Provider[]).map((p) => {
    const c = cost.find((x) => x.provider === p);
    return { id: p, name: PROVIDERS[p].name, configured: PROVIDERS[p].configured(), paid: PROVIDERS[p].paid, rpm: rpmOf(p), ...(stats[p] ?? { ok: 0, fail: 0, retried: 0, limited: 0 }), callsToday: c?._count ?? 0, costTodayVnd: c?._sum.costVnd ?? 0 };
  });
}
