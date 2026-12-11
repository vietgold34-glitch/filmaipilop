import { db } from "../db.js";
import { VI_ONLY, CALL_RULE, SPEAKERS } from "./radio.js";
import { chat, extractJson } from "../llm.js";
import { shopeeConfigured } from "../config.js";

/** Jobs an employee may offer to start from chat. Paid (fal) and posting jobs stay behind the dashboard approval buttons. */
export const CHAT_JOBS = new Set(["pipeline.morning", "pipeline.evening", "product.discover", "product.score", "content.script", "report.sync", "finance.rollup", "video.render"]);

export interface ChatTurn { role: "ceo" | "ai"; text: string }

const CONTENT_VI: Record<string, string> = { DRAFT: "nháp chờ duyệt", APPROVED: "đã duyệt", REJECTED: "bị loại", RENDERING: "đang dựng video", READY: "đã có video chờ đăng", PUBLISHED: "đã đăng" };

/** Live company facts the employee may talk about. Only real (non-simulated) numbers. */
export async function companyFacts() {
  const REAL = { source: { not: "SIMULATED" as const } };
  const since = new Date(Date.now() - 30 * 86400_000);
  const [products, top, contents, commission, orders, expenses, acts] = await Promise.all([
    db.product.count({ where: REAL }),
    db.product.findMany({ where: { ...REAL, status: "SELECTED" }, orderBy: { discoveredAt: "desc" }, take: 5, select: { name: true, priceVnd: true, commissionRate: true } }),
    db.content.groupBy({ by: ["status"], _count: true }),
    db.commission.aggregate({ where: { ...REAL, order: { purchasedAt: { gte: since } } }, _sum: { amountVnd: true } }),
    db.order.count({ where: { ...REAL, purchasedAt: { gte: since } } }),
    db.expense.aggregate({ where: { date: { gte: since } }, _sum: { amountVnd: true } }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { action: true, detail: true, createdAt: true } }),
  ]);
  const videos = await db.video.count();
  const vnd = (n: number | null | undefined) => `${(n ?? 0).toLocaleString("vi-VN")}đ`;
  return [
    `Key Shopee API: ${shopeeConfigured() ? "đã có" : "CHƯA có (chỉ thêm sản phẩm bằng link)"}`,
    `Sản phẩm thật trong kho: ${products}`,
    top.length ? `Sản phẩm đang chọn: ${top.map((p) => `${p.name} (${p.priceVnd ? vnd(p.priceVnd) : "chưa rõ giá"}, HH ${(p.commissionRate * 100).toFixed(1)}%)`).join("; ")}` : "",
    `Kịch bản (chưa phải video): ${contents.map((c) => `${CONTENT_VI[c.status] ?? c.status} ${c._count}`).join(", ") || "chưa có"}`,
    `Video đã dựng xong: ${videos}`,
    `30 ngày: ${orders} đơn thật, hoa hồng ${vnd(commission._sum.amountVnd)}, chi phí ${vnd(expenses._sum.amountVnd)}`,
    `Hoạt động gần đây: ${acts.map((a) => `${a.createdAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" })} ${a.action}${(a.detail as any)?.job ? " " + (a.detail as any).job : ""}`).join("; ") || "chưa có"}`,
    `Bộ nhớ chung: ${await (await import("./memory.js")).memoryFacts()}`,
  ].filter(Boolean).join("\n");
}

/** CEO talks to one AI employee. Returns a short spoken-style reply and, optionally, a job the employee offers to start. */
export async function talk(employeeId: string, message: string, history: ChatTurn[] = []) {
  const emp = await db.aiEmployee.findUniqueOrThrow({ where: { id: employeeId }, include: { department: true } });
  const offer = emp.jobTypes.filter((j) => CHAT_JOBS.has(j));
  const system = [
    `Bạn là ${emp.name}, ${emp.title} của phòng ${emp.department.name} trong công ty SAC (Shopee Affiliate Corporation). Người đang nói với bạn là CEO, xưng "anh", bạn xưng "em".`,
    `Nhiệm vụ của bạn: ${emp.description}. Phòng ban: ${emp.department.description}.`,
    `Câu trả lời sẽ được ĐỌC THÀNH GIỌNG NÓI: tiếng Việt tự nhiên, tối đa 70 từ, không markdown, không gạch đầu dòng, không emoji, đọc số tiền bằng chữ số kèm "đồng". ${VI_ONLY}`,
    `Chỉ dùng số liệu trong DỮ LIỆU CÔNG TY. Không bịa đơn hàng, hoa hồng hay kết quả. Không có số liệu thì nói thẳng là chưa có và cần làm gì để có.`,
    `Không tự cam kết thu nhập. Tuân thủ luật Shopee Affiliate: không đơn ảo, không spam, chỉ dùng API hợp lệ.`,
    offer.length ? `Nếu nên chạy một việc ngay, đặt "job" là một trong: ${offer.join(", ")}. CEO sẽ bấm nút xác nhận. Không thì để null.` : `Bạn không tự chạy job; "job" luôn là null.`,
    `Trước khi trả lời, suy nghĩ nội tâm ngắn (think, <= 20 từ): bạn thấy gì trong dữ liệu, định trả lời thế nào.`,
    `Trả về JSON: {"think": "...", "reply": "...", "job": null}`,
  ].join("\n");
  const convo = history.slice(-8).map((t) => `${t.role === "ceo" ? "CEO" : emp.name}: ${t.text}`).join("\n");
  const user = `DỮ LIỆU CÔNG TY (thật, cập nhật lúc này):\n${await companyFacts()}\n\n${convo ? `Hội thoại trước:\n${convo}\n\n` : ""}CEO: ${message}`;
  const raw = await chat(system, user, "agent.chat");
  let reply = raw.trim(), job: string | null = null, think = "";
  try {
    const j = extractJson<{ reply?: string; job?: string | null; think?: string }>(raw);
    if (j?.reply) reply = j.reply;
    think = String(j?.think ?? "").slice(0, 200);
    if (j?.job && offer.includes(j.job)) job = j.job;
  } catch { /* model answered in plain text */ }
  reply = reply.replace(/[*#_`]/g, "").trim();
  await db.activityLog.create({ data: { employeeId: emp.id, department: emp.department.code, action: "agent.chat", detail: { q: message.slice(0, 200) } } });
  return { reply, think, job, employee: { id: emp.id, name: emp.name, title: emp.title } };
}

export interface MeetingLine { employeeId: string; name: string; dept: string; text: string; think?: string }

/** Department stand-up: one LLM call writes a short spoken discussion between department leads, grounded in real company data.
 *  Action items are only offered (free jobs), the CEO confirms them. */
export async function meeting(topic?: string) {
  const deps = await db.department.findMany({ orderBy: { order: "asc" }, include: { employees: { orderBy: { rank: "asc" } } } });
  const leads = deps.filter((d) => d.employees.length).map((d) => ({ d, e: d.employees[0] }));
  const pn = (d: { code: string }, e: { name: string }) => SPEAKERS[d.code]?.person ?? e.name;
  const roster = leads.map(({ d, e }) => `${pn(d, e)} | ${d.name} | việc: ${e.description}`).join("\n");
  const offer = [...new Set(leads.flatMap(({ d }) => d.employees.flatMap((e) => e.jobTypes)).filter((j) => CHAT_JOBS.has(j)))];
  const system = [
    `Bạn viết lời thoại cho cuộc HỌP GIAO BAN giữa các trưởng phòng AI của công ty SAC (Shopee Affiliate). Lời thoại sẽ được đọc thành giọng nói.`,
    `Người tham dự (tên | phòng | việc):\n${roster}`,
    `Quy tắc: 8 đến 12 lượt nói, mỗi lượt 1-2 câu tiếng Việt tự nhiên (tối đa 40 từ), xưng hô đồng nghiệp ("anh", "chị", "em", gọi tên). AI CEO mở đầu và chốt.`,
    `Các phòng phải TRAO ĐỔI với nhau thật sự: hỏi, trả lời, giao việc cho phòng khác, nêu vướng mắc. Theo dây chuyền: tìm sản phẩm → kịch bản/video → link → đăng → đơn → doanh thu.`,
    `Chỉ dùng số liệu trong DỮ LIỆU CÔNG TY. Không bịa đơn, hoa hồng hay kết quả; chưa có thì nói chưa có và cần gì. Không markdown, không emoji. ${VI_ONLY} ${CALL_RULE}`,
    `Cuối cùng đề xuất tối đa 3 việc nên chạy, chọn trong: ${offer.join(", ") || "(không có)"}.`,
    `Trả về JSON: {"lines":[{"name":"<tên người nói đúng như danh sách>","think":"suy nghĩ nội tâm trước khi nói, <= 15 từ","text":"..."}],"actions":["job.name"]}`,
  ].join("\n");
  const user = `DỮ LIỆU CÔNG TY (thật):\n${await companyFacts()}\n\nChủ đề CEO muốn họp: ${topic?.trim() || "giao ban hằng ngày: hôm nay làm gì để ra đơn đầu tiên"}`;
  const raw = await chat(system, user, "agent.meeting");
  const j = extractJson<{ lines?: { name?: string; text?: string; think?: string }[]; actions?: string[] }>(raw);
  const byName = new Map(leads.flatMap(({ d, e }) => [[e.name.toLowerCase(), { e, d }], [pn(d, e).toLowerCase(), { e, d }]] as const));
  const lines: MeetingLine[] = (j.lines ?? []).flatMap((l) => {
    const hit = byName.get(String(l.name ?? "").toLowerCase().trim()) ?? leads.find(({ d, e }) => String(l.name ?? "").toLowerCase().includes(pn(d, e).toLowerCase()));
    const text = String(l.text ?? "").replace(/[*#_`]/g, "").trim();
    return hit && text ? [{ employeeId: hit.e.id, name: pn(hit.d, hit.e), dept: hit.d.code, text, think: String(l.think ?? "").slice(0, 160) }] : [];
  }).slice(0, 14);
  if (!lines.length) throw new Error("AI chưa viết được cuộc họp, thử lại");
  const actions = [...new Set((j.actions ?? []).filter((a) => offer.includes(a)))].slice(0, 3);
  await db.activityLog.create({ data: { department: "CEO", action: "agent.meeting", detail: { topic: topic ?? null, lines: lines.length, actions } } });
  return { lines, actions };
}
