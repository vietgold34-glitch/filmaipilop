import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Màn hình sống của từng phòng: worker ghi từng bước đang làm (gọi API, bộ đàm, bắt đầu/xong việc)
 * và chữ LLM đang viết ra (streaming) vào Redis; dashboard đọc /api/live mỗi 2 giây để hiện trên máy tính 3D.
 * Chỉ dữ liệu thật, không có gì giả lập.
 */
export const ctx = new AsyncLocalStorage<{ dept: string; job: string }>();
const K = (d: string) => `sac:live:${d}`, D = (d: string) => `sac:live:draft:${d}`;
let redis: import("ioredis").Redis | null | undefined;
async function r() {
  if (redis === undefined) redis = await import("./queue.js").then((q) => q.connection).catch(() => null);
  return redis;
}
export async function live(text: string, dept = ctx.getStore()?.dept) {
  if (!dept) return;
  const c = await r(); if (!c) return;
  await c.multi().lpush(K(dept), JSON.stringify({ at: Date.now(), text: text.slice(0, 220) })).ltrim(K(dept), 0, 29).expire(K(dept), 86400).exec().catch(() => {});
}
let lastDraft = 0;
/** Chữ LLM đang viết (cả đoạn đến thời điểm này). null = xoá. */
export async function draft(text: string | null, dept = ctx.getStore()?.dept, force = false) {
  if (!dept) return;
  if (!force && text && Date.now() - lastDraft < 300) return; lastDraft = Date.now();
  const c = await r(); if (!c) return;
  await (text ? c.set(D(dept), text.slice(-4000), "EX", 600) : c.del(D(dept))).catch(() => {});
}
export async function liveAll(codes: string[]) {
  const c = await r(); if (!c) return {};
  const out: Record<string, { lines: { at: number; text: string }[]; draft: string | null }> = {};
  await Promise.all(codes.map(async (d) => {
    const [ls, dr] = await Promise.all([c.lrange(K(d), 0, 14), c.get(D(d))]);
    out[d] = { lines: ls.map((x) => JSON.parse(x)).reverse(), draft: dr };
  }));
  return out;
}
