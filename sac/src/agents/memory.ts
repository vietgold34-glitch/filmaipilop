/**
 * Bộ nhớ dùng chung giữa các phòng. Ghi điều đáng nhớ (lỗi QA, phòng vượt ngân sách...) có đếm số lần,
 * và gom thêm sự thật từ DB (sản phẩm đã có video, hook ra đơn) để mỗi phòng biết phòng khác đã làm gì.
 */
import { db } from "../db.js";

const norm = (s: string) => s.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 120);

/** Nhớ một điều; gặp lại cùng điều thì tăng số lần. */
export async function remember(dept: string, topic: string, text: string) {
  const key = `${topic}:${norm(text)}`;
  return db.agentMemory.upsert({
    where: { key },
    create: { key, dept, topic, text: text.slice(0, 300) },
    update: { count: { increment: 1 }, text: text.slice(0, 300) },
  });
}

export const recall = (topic: string, take = 5) => db.agentMemory.findMany({ where: { topic }, orderBy: [{ count: "desc" }, { updatedAt: "desc" }], take });

/** Hook nào đã ra đơn (theo subID chứa contentId). */
export async function winningHooks(take = 3) {
  const contents = await db.content.findMany({ where: { hook: { not: null } }, select: { id: true, hook: true }, take: 300, orderBy: { createdAt: "desc" } });
  const orders = await db.order.findMany({ where: { source: { not: "SIMULATED" } }, select: { subIds: true, commission: { select: { amountVnd: true } } } });
  const key = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, "");
  return contents
    .map((c) => {
      const os = orders.filter((o) => o.subIds.includes(key(c.id)));
      return { hook: c.hook!, orders: os.length, commission: os.reduce((a, o) => a + (o.commission?.amountVnd ?? 0), 0) };
    })
    .filter((h) => h.orders)
    .sort((a, b) => b.commission - a.commission)
    .slice(0, take);
}

/** Tóm tắt bộ nhớ chung để đưa vào prompt (ngắn, tiết kiệm token). */
export async function memoryFacts(productId?: string) {
  const [qa, over, hooks, vids, lessons, used] = await Promise.all([
    recall("qa.issue", 5),
    recall("budget.over", 3),
    winningHooks(),
    productId ? db.video.count({ where: { content: { productId } } }) : Promise.resolve(null),
    recall("conversion.insight", 3),
    // Kho nội dung: hook đã dùng cho sản phẩm này, để không lặp lại.
    productId ? db.asset.findMany({ where: { kind: "HOOK", contentId: { in: (await db.content.findMany({ where: { productId }, select: { id: true } })).map((c) => c.id) } }, select: { text: true }, take: 5, orderBy: { createdAt: "desc" } }) : Promise.resolve([]),
  ]);
  return [
    vids != null ? `Sản phẩm này đã có ${vids} video.` : "",
    qa.length ? `Lỗi QA hay gặp: ${qa.map((m) => `${m.text} (${m.count} lần)`).join("; ")}.` : "",
    hooks.length ? `Hook từng ra đơn: ${hooks.map((h) => `"${h.hook}" ${h.orders} đơn`).join("; ")}.` : "Chưa có hook nào ra đơn thật.",
    lessons.length ? `Bài học chuyển đổi: ${lessons.map((m) => m.text).join("; ")}.` : "",
    used.length ? `Hook đã dùng cho sản phẩm này (đừng lặp): ${used.map((u) => `"${u.text}"`).join("; ")}.` : "",
    over.length ? `Phòng hay vượt ngân sách: ${over.map((m) => `${m.text} (${m.count} lần)`).join("; ")}.` : "",
  ].filter(Boolean).join("\n");
}
