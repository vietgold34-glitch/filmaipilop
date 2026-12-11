/** Kết quả làm việc của từng phòng (dữ liệu sẵn có), hiện ngay trong phòng trên trang Departments. */
import { db } from "./db.js";
import { startOfDayVN } from "./budget.js";

type Item = { title: string; sub?: string; at?: Date | string };
const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

async function itemsFor(code: string): Promise<Item[]> {
  const take = 5;
  switch (code) {
    case "PRODUCT":
      return (await db.product.findMany({ orderBy: { discoveredAt: "desc" }, take })).map((p) => ({ title: p.name.slice(0, 70), sub: `Điểm ${p.score ?? "-"} · ${p.analysis ?? p.status}`, at: p.discoveredAt }));
    case "MARKET":
      return (await db.trendSignal.findMany({ orderBy: { createdAt: "desc" }, take })).map((s) => ({ title: s.keyword, sub: `${Math.round(s.score)}/100${s.momentum != null ? `, đà ${s.momentum}%` : ""} · ${s.source}`, at: s.createdAt }));
    case "CONTENT":
      return (await db.content.findMany({ orderBy: { createdAt: "desc" }, take })).map((c) => ({ title: `${c.code ?? c.id.slice(-6)} · ${c.hook ?? ""}`, sub: c.status + (c.rejectReason ? ` · ${c.rejectReason}` : ""), at: c.createdAt }));
    case "QA":
      return (await db.agentMessage.findMany({ where: { from: "QA" }, orderBy: { createdAt: "desc" }, take })).map((m) => ({ title: m.kind === "CRITIQUE" ? "Bác" : "Đạt / báo cáo", sub: m.text, at: m.createdAt }));
    case "VIDEO":
      return (await db.video.findMany({ orderBy: { createdAt: "desc" }, take, include: { content: { select: { code: true, hook: true } } } })).map((v) => ({ title: `${v.content.code ?? "video"} · ${Math.round(v.durationSec ?? 0)}s`, sub: v.content.hook ?? "", at: v.createdAt }));
    case "AFFILIATE":
      return (await db.affiliateLink.findMany({ orderBy: { createdAt: "desc" }, take, include: { product: { select: { name: true } } } })).map((l) => ({ title: l.shortLink, sub: `${l.product.name.slice(0, 50)} · ${l.platform ?? ""}`, at: l.createdAt }));
    case "SOCIAL":
      return (await db.post.findMany({ orderBy: { id: "desc" }, take, include: { content: { select: { code: true } }, socialAccount: { select: { platform: true } } } })).map((p) => ({ title: `${p.content.code ?? ""} → ${p.socialAccount.platform}`, sub: p.url ?? (p.manual ? "đăng tay" : "chờ đăng"), at: p.publishedAt ?? p.scheduledAt ?? undefined }));
    case "FINANCE":
      return (await db.revenue.findMany({ orderBy: { date: "desc" }, take })).map((r) => ({ title: r.date.toISOString().slice(0, 10), sub: `${r.orders} đơn · HH ${vnd(r.commissionVnd)} · chi ${vnd(r.expenseVnd)} · lãi ${vnd(r.profitVnd)}` }));
    case "CONVERSION":
      return (await db.agentMemory.findMany({ where: { topic: { startsWith: "conversion." } }, orderBy: { updatedAt: "desc" }, take })).map((m) => ({ title: m.topic === "conversion.action" ? "Đề xuất" : "Bài học", sub: m.text, at: m.updatedAt }));
    default:
      return (await db.agentMessage.findMany({ where: { from: code }, orderBy: { createdAt: "desc" }, take })).map((m) => ({ title: m.kind, sub: m.text, at: m.createdAt }));
  }
}

export async function deptResults(code: string) {
  const dep = await db.department.findUniqueOrThrow({ where: { code }, include: { employees: { orderBy: { rank: "asc" } } } });
  const since = startOfDayVN();
  const logs = await db.activityLog.groupBy({ by: ["employeeId", "action"], where: { createdAt: { gte: since }, action: { in: ["job.done", "job.failed"] }, employeeId: { in: dep.employees.map((e) => e.id) } }, _count: true });
  const last = await Promise.all(dep.employees.map((e) => db.activityLog.findFirst({ where: { employeeId: e.id, action: { in: ["job.done", "job.failed"] } }, orderBy: { createdAt: "desc" } })));
  const employees = dep.employees.map((e, i) => ({
    id: e.id, name: e.name, title: e.title,
    doneToday: logs.find((l) => l.employeeId === e.id && l.action === "job.done")?._count ?? 0,
    failedToday: logs.find((l) => l.employeeId === e.id && l.action === "job.failed")?._count ?? 0,
    last: last[i] ? { job: (last[i]!.detail as any)?.job ?? last[i]!.action, ok: last[i]!.action === "job.done", at: last[i]!.createdAt } : null,
  }));
  return { code, name: dep.name, employees, items: await itemsFor(code) };
}
