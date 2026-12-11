import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentStatus, Platform } from "@prisma/client";
import { db } from "./db.js";
import { approve } from "./jobs/content.js";
import { linkForContent } from "./jobs/links.js";
import { jobs } from "./jobs/index.js";
import { hasStoryboard } from "./jobs/video.js";
import { fbConfigured, markManualPost } from "./social/facebook.js";
import { shopeeConfigured } from "./config.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.SAC_PORT ?? 3100);
const HOST = process.env.SAC_HOST ?? "127.0.0.1";
const TOKEN = process.env.SAC_ADMIN_TOKEN ?? "";

type Handler = (req: IncomingMessage, params: string[], body: any) => Promise<unknown>;
const routes: [string, RegExp, Handler][] = [];
const route = (method: string, path: string, h: Handler) =>
  routes.push([method, new RegExp(`^${path.replace(/:\w+/g, "([^/]+)")}$`), h]);

let enqueueFn: ((name: string, data?: Record<string, unknown>) => Promise<unknown>) | null = null;
async function dispatch(name: string, data: Record<string, unknown> = {}) {
  if (!jobs[name]) throw Object.assign(new Error(`Không có job ${name}`), { status: 404 });
  try {
    const q = await import("./queue.js");
    enqueueFn ??= q.enqueue;
    // Chống chạy trùng ca: đang chờ/đang chạy, hoặc vừa xong trong JOB_COOLDOWN_MIN phút (mặc định 30) thì bỏ qua.
    if (name.startsWith("pipeline.") || name.startsWith("radio.")) {
      const cd = Number(process.env.JOB_COOLDOWN_MIN ?? 30) * 60_000;
      // Không tính job lịch hẹn (07:00/21:00 nằm ở trạng thái delayed): trước đây nó làm nút bấm luôn bị "Bỏ qua".
      const js = await q.queue.getJobs(["waiting", "active", "completed"], 0, 100);
      const dup = js.find((j) => j?.name === name && (j.finishedOn ? j.finishedOn > Date.now() - cd : !!j.processedOn || !j.repeatJobKey));
      if (dup) return { skipped: name, reason: dup.finishedOn ? "vừa chạy xong" : "đang chạy" };
    }
    await Promise.race([enqueueFn(name, data), new Promise((_, rej) => setTimeout(() => rej(new Error("redis timeout")), 3000))]);
    return { queued: name };
  } catch {
    return { ran: name, result: await jobs[name](data) }; // Redis down: run inline
  }
}

const REAL = { source: { not: "SIMULATED" as const } };

route("GET", "/api/summary", async () => {
  const since = new Date(Date.now() - 30 * 86400_000);
  const [revenue, products, selected, videos, pending, ready, published, employees, departments, campaigns, clicks] = await Promise.all([
    db.revenue.findMany({ where: { date: { gte: since }, ...REAL }, orderBy: { date: "asc" } }),
    db.product.count(),
    db.product.count({ where: { status: "SELECTED" } }),
    db.video.count(),
    db.content.count({ where: { status: "DRAFT" } }),
    db.content.count({ where: { status: { in: ["APPROVED", "READY"] } } }),
    db.post.count(),
    db.aiEmployee.groupBy({ by: ["status"], _count: true }),
    db.department.count(),
    db.campaign.count({ where: { status: "ACTIVE" } }),
    db.clickStat.aggregate({ _sum: { clicks: true }, where: REAL }),
  ]);
  const sum = (k: "orders" | "gmvVnd" | "commissionVnd" | "expenseVnd" | "profitVnd") => revenue.reduce((s, r) => s + r[k], 0);
  const simulated = await db.order.count({ where: { source: "SIMULATED" } });
  return {
    period: "30 ngày",
    totals: {
      orders: sum("orders"), gmvVnd: sum("gmvVnd"), commissionVnd: sum("commissionVnd"),
      expenseVnd: sum("expenseVnd"), profitVnd: sum("profitVnd"), clicks: clicks._sum.clicks ?? 0,
    },
    daily: revenue.map((r) => ({ date: r.date.toISOString().slice(0, 10), commissionVnd: r.commissionVnd, orders: r.orders })),
    pipeline: { products, selected, pendingApproval: pending, readyToPost: ready, videos, published },
    org: { departments, campaigns, employees: Object.fromEntries(employees.map((e) => [e.status, e._count])) },
    integrations: { shopeeApi: shopeeConfigured(), facebook: fbConfigured() },
    simulatedOrdersExcluded: simulated,
  };
});

route("GET", "/api/products", async (req) => {
  const status = new URL(req.url!, "http://x").searchParams.get("status") ?? "SELECTED";
  return db.product.findMany({ where: { status }, orderBy: { score: "desc" }, take: 100 });
});

route("POST", "/api/products/from-url", async (_r, _p, b) => {
  const { addProductFromUrl } = await import("./jobs/products.js");
  // VND and counts use "." as thousands separator; percentages and stars may use "," or "." as decimal point.
  const int = (v: unknown) => (v === "" || v == null ? undefined : Number(String(v).replace(/\D/g, "")) || undefined);
  const dec = (v: unknown) => (v === "" || v == null ? undefined : Number(String(v).replace(",", ".").replace(/[^\d.]/g, "")) || undefined);
  return addProductFromUrl(String(b.url ?? ""), {
    name: b.name || undefined, imageUrl: b.imageUrl || undefined, priceVnd: int(b.priceVnd), commissionPct: dec(b.commissionPct), rating: dec(b.rating), sales: int(b.sales),
  });
});

route("GET", "/api/contents", async (req) => {
  const s = new URL(req.url!, "http://x").searchParams.get("status");
  return db.content.findMany({
    where: s ? { status: s as any } : { OR: [{ status: { in: ["DRAFT", "APPROVED", "READY"] } }, { status: "PUBLISHED", createdAt: { gte: new Date(Date.now() - 14 * 86400_000) } }] },
    include: { product: true, videos: true, posts: { include: { socialAccount: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
});

route("POST", "/api/contents/:id/approve", async (_r, [id], body) => {
  await approve(id, true);
  const link = await linkForContent(id, (body?.platform ?? "SHOPEE_VIDEO") as Platform);
  const c = await db.content.findUniqueOrThrow({ where: { id } });
  // Storyboard content waits for the CEO's image/video decisions; simple content renders straight away.
  const render = hasStoryboard(c.shotPlan) ? null : await dispatch("video.render", { contentId: id });
  return { link: link.shortLink, render };
});
route("POST", "/api/contents/:id/reject", async (_r, [id], body) => approve(id, false, body?.reason));
route("POST", "/api/contents/:id/publish/facebook", async (_r, [id]) => dispatch("social.publish", { contentId: id }));
// CEO clicked "Đăng" for one channel. TikTok runs inline so the caption comes back for the draft.
route("POST", "/api/contents/:id/publish/:platform", async (_r, [id, platform]) => {
  const P = platform.toUpperCase();
  if (!["FACEBOOK", "YOUTUBE", "TIKTOK"].includes(P)) throw Object.assign(new Error("Kênh không hỗ trợ"), { status: 400 });
  if (P === "TIKTOK") return { ran: "social.publish", result: await (await import("./social/publish.js")).publishTikTok(id) };
  return dispatch("social.publish", { contentId: id, platform: P });
});
route("POST", "/api/products/:id/link", async (_r, [id], b) => (await import("./jobs/links.js")).setProductLink(id, String(b.url ?? ""), b.subId ? String(b.subId) : undefined));
route("POST", "/api/reports/csv", async (_r, _p, b) => {
  const r = await (await import("./importCsv.js")).importReportText(String(b.csv ?? "")).catch((e) => { throw Object.assign(e, { status: 400 }); });
  await (await import("./jobs/reports.js")).rollup(31).catch(() => {}); // cập nhật Phân tích/Tài chính ngay
  await (await import("./agents/radio.js")).say("FINANCE", "CEO", "REPORT", r.type === "orders" ? `em vừa nhập báo cáo đơn hàng: ${r.rows} đơn, ${r.matched} đơn khớp được với video.` : `em vừa nhập báo cáo click: ${r.rows} lượt, ${r.matched} lượt khớp với link.`).catch(() => {});
  return r;
});
route("POST", "/api/contents/:id/link", async (_r, [id], b) => (await import("./jobs/links.js")).setManualLink(id, String(b.url ?? "")));
route("GET", "/api/channels", async () => {
  const o = await import("./social/oauth.js");
  const ch = (p: "youtube" | "tiktok") => ({ configured: o.oauthConfigured(p), redirectUri: o.redirectUri(p), ...o.connection(p) });
  return { facebook: { configured: fbConfigured(), connected: fbConfigured(), account: process.env.FB_PAGE_ID ? `Page ${process.env.FB_PAGE_ID}` : null }, youtube: ch("youtube"), tiktok: ch("tiktok") };
});
route("POST", "/api/channels/:p/disconnect", async (_r, [p]) => {
  if (p !== "youtube" && p !== "tiktok") throw Object.assign(new Error("Kênh không hỗ trợ"), { status: 400 });
  (await import("./social/oauth.js")).disconnect(p);
  return { ok: true };
});
route("POST", "/api/contents/:id/manual-post", async (_r, [id], body) => markManualPost(id, body?.platform ?? "SHOPEE_VIDEO", body?.url));

route("GET", "/api/characters", async () => db.character.findMany({ orderBy: { createdAt: "desc" } }));
route("POST", "/api/characters", async (_r, _p, b) => {
  const { createCharacter } = await import("./video/director.js");
  return createCharacter(b.name || "host", b.description || (await import("./video/director.js")).DEFAULT_CHARACTER);
});
route("GET", "/api/contents/:id/estimate", async (_r, [id]) => {
  const c = await db.content.findUniqueOrThrow({ where: { id } });
  const { MODES, estimateVnd, asMode } = await import("./video/mode.js");
  const n = ((c.shotPlan as any[]) ?? []).length;
  return { current: asMode(c.videoMode), modes: MODES.map((m) => estimateVnd(m, n)) };
});
route("POST", "/api/contents/:id/approve-images", async (_r, [id], b) => {
  const { asMode } = await import("./video/mode.js");
  await db.content.update({ where: { id }, data: { imagesApprovedAt: new Date(), ...(b?.mode ? { videoMode: asMode(String(b.mode)) } : {}) } });
  return dispatch("video.keyframes", { contentId: id, redo: Boolean(b?.redo) });
});
route("POST", "/api/contents/:id/approve-videos", async (_r, [id]) => {
  const c = await db.content.findUniqueOrThrow({ where: { id } });
  const { aiScenes, asMode } = await import("./video/mode.js");
  const plan = (c.shotPlan as any[]) ?? [];
  const need = aiScenes(asMode(c.videoMode), plan.length).clips;
  const missing = plan.findIndex((s, i) => need.includes(i) && !s.keyframeUrl && !s.clipFile);
  if (missing >= 0) throw Object.assign(new Error(`Cảnh ${missing + 1} chưa có khung hình hoặc clip: duyệt tạo hình ảnh hoặc tải clip Flow trước`), { status: 400 });
  await db.content.update({ where: { id }, data: { videosApprovedAt: new Date() } });
  return dispatch("video.clips", { contentId: id });
});
route("POST", "/api/contents/:id/render", async (_r, [id]) => dispatch("video.render", { contentId: id }));
route("GET", "/api/contents/:id/flow", async (_r, [id]) => {
  const c = await db.content.findUniqueOrThrow({ where: { id }, include: { product: true } });
  const ch = await db.character.findFirst({ where: { active: true } });
  const { flowPrompts, DEFAULT_CHARACTER } = await import("./video/director.js");
  return flowPrompts(c.product.name, ch?.description ?? process.env.CHARACTER_DESC ?? DEFAULT_CHARACTER, (c.shotPlan as any[]) ?? []);
});
route("POST", "/api/contents/:id/plan", async (_r, [id]) => (await import("./video/director.js")).planShots(id));

route("GET", "/api/departments", async () =>
  db.department.findMany({ orderBy: { order: "asc" }, include: { employees: { orderBy: { rank: "asc" } } } }));

route("GET", "/api/live", async () => (await import("./live.js")).liveAll((await db.department.findMany({ select: { code: true } })).map((d) => d.code)));
route("GET", "/api/departments/:code/results", async (_r, [code]) => (await import("./deptResults.js")).deptResults(decodeURIComponent(code)));

route("POST", "/api/employees", async (_r, _p, b) =>
  db.aiEmployee.create({
    data: { name: b.name, title: b.title ?? "AI Employee", rank: b.rank ?? 3, description: b.description ?? "", departmentId: b.departmentId, jobTypes: b.jobTypes ?? [], status: "PAUSED" },
  }));
route("PATCH", "/api/employees/:id", async (_r, [id], b) => {
  const allowed: AgentStatus[] = ["ONLINE", "PAUSED", "OFFLINE"];
  const data: Record<string, unknown> = {};
  if (b.status && allowed.includes(b.status)) data.status = b.status;
  for (const k of ["name", "title", "description", "systemPrompt", "schedule"]) if (typeof b[k] === "string") data[k] = b[k];
  if (Array.isArray(b.jobTypes)) data.jobTypes = b.jobTypes;
  return db.aiEmployee.update({ where: { id }, data });
});

route("POST", "/api/chat", async (_r, _p, b) => {
  const { talk } = await import("./agents/chat.js");
  const msg = String(b.message ?? "").trim();
  if (!b.employeeId || !msg) throw Object.assign(new Error("Thiếu nhân viên hoặc tin nhắn"), { status: 400 });
  return talk(String(b.employeeId), msg.slice(0, 1000), Array.isArray(b.history) ? b.history : []);
});

route("POST", "/api/meeting", async (_r, _p, b) => (await import("./agents/chat.js")).meeting(b.topic ? String(b.topic).slice(0, 300) : undefined));

route("POST", "/api/chat/run", async (_r, _p, b) => {
  const { CHAT_JOBS } = await import("./agents/chat.js");
  if (!CHAT_JOBS.has(b.job)) throw Object.assign(new Error("Việc này phải duyệt ở dashboard"), { status: 400 });
  return dispatch(b.job);
});

route("GET", "/api/tasks", async () => db.task.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { toDepartment: true, assignee: true } }));
route("POST", "/api/tasks", async (_r, _p, b) => {
  const task = await db.task.create({
    data: { title: b.title, detail: b.detail, jobType: b.jobType, toDepartmentId: b.toDepartmentId, fromDepartmentId: b.fromDepartmentId, assigneeId: b.assigneeId },
  });
  if (b.jobType) await dispatch(b.jobType, b.payload ?? {});
  return task;
});

route("GET", "/api/radio", async (req) => {
  const u = new URL(req.url!, "http://x");
  const { recent, SPEAKERS } = await import("./agents/radio.js");
  const { spentTodayVnd, dailyCap } = await import("./budget.js");
  const { speakable, addAccents, unaccentedRuns } = await import("./agents/radio.js");
  // Câu cũ hoặc câu mà bước thêm dấu nền chưa xong: thêm dấu ngay (có cache trong bộ nhớ nên chỉ gọi LLM một lần mỗi cụm) và lưu lại.
  const msgs = await recent(u.searchParams.get("after") ?? undefined);
  for (const m of msgs.slice(0, 15)) {
    if (unaccentedRuns(m.speak ?? m.text).filter((r) => r.split(" ").length >= 2).length && unaccentedRuns(m.text).length) {
      m.speak = speakable(await addAccents(m.text));
      await db.agentMessage.update({ where: { id: m.id }, data: { speak: m.speak } }).catch(() => {});
    }
  }
  return { speakers: SPEAKERS, messages: msgs.map((m) => ({ ...m, speak: speakable(m.speak && unaccentedRuns(m.text).length ? m.speak : m.text) })), spentToday: await spentTodayVnd(), cap: dailyCap() };
});
route("GET", "/api/system", async () => {
  const { gatewayStatus } = await import("./gateway.js");
  const queue = await Promise.race([
    import("./queue.js").then((q) => q.queueStatus()),
    new Promise((r) => setTimeout(() => r({ error: "Redis không trả lời" }), 3000)),
  ]).catch((e) => ({ error: String(e.message ?? e) }));
  const memory = await db.agentMemory.findMany({ orderBy: [{ count: "desc" }, { updatedAt: "desc" }], take: 30 });
  const { winningHooks } = await import("./agents/memory.js");
  const t = (p: Promise<unknown>, ms = 3000) => Promise.race([p.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]).catch(() => false);
  const lastJob = await db.activityLog.findFirst({ where: { action: { in: ["job.done", "job.failed"] } }, orderBy: { createdAt: "desc" } });
  const { statfs } = await import("node:fs/promises");
  const fsInfo = await statfs(ROOT).catch(() => null);
  const health = {
    db: await t(db.$queryRaw`SELECT 1`),
    redis: await t(import("./queue.js").then((q) => q.connection.ping())),
    llm: await t(fetch(`${process.env.LLM_BASE_URL ?? "http://localhost:3008/v1"}/models`, { headers: { Authorization: `Bearer ${process.env.LLM_API_KEY ?? ""}` } }).then((r) => { if (!r.ok) throw new Error(); })),
    lastJobAt: lastJob?.createdAt ?? null,
    diskFreeGb: fsInfo ? +((fsInfo.bavail * fsInfo.bsize) / 1e9).toFixed(1) : null,
  };
  const { spentByDeptToday, deptCap, dailyCap, spentTodayVnd } = await import("./budget.js");
  const byDept = await spentByDeptToday();
  const { CODES, SPEAKERS } = await import("./agents/radio.js");
  const budget = { total: await spentTodayVnd(), cap: dailyCap(), depts: CODES.map((c) => ({ code: c, name: SPEAKERS[c].name, spent: byDept[c] ?? 0, cap: deptCap(c) })) };
  const { listBackups } = await import("./backup.js");
  return { health, budget, backups: listBackups().slice(0, 10), gateway: await gatewayStatus(), queue, memory, hooks: await winningHooks(5) };
});
route("GET", "/api/trends", async () => db.trendSignal.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, source: true, keyword: true, score: true, momentum: true, createdAt: true } }));
route("POST", "/api/trends/manual", async (_r, _p, b) => {
  const { saveSignal } = await import("./trends.js");
  const kw = String(b.keyword ?? "").trim();
  if (!kw) throw Object.assign(new Error("Thiếu từ khóa"), { status: 400 });
  return saveSignal(b.source === "GOOGLE_CSV" ? "GOOGLE_CSV" : "TIKTOK_MANUAL", kw, null, Math.max(0, Math.min(100, Number(b.score) || 0)));
});
route("POST", "/api/trends/csv", async (_r, _p, b) => {
  const { parseTrendsCsv, saveSignal } = await import("./trends.js");
  const { keyword, series } = parseTrendsCsv(String(b.csv ?? ""));
  return saveSignal("GOOGLE_CSV", keyword, series);
});
route("GET", "/api/library", async (req) => (await import("./library.js")).libraryList(new URL(req.url!, "http://x").searchParams.get("q") ?? undefined));
route("GET", "/api/library/:code", async (_r, [code]) => (await import("./library.js")).history(decodeURIComponent(code)));
route("POST", "/api/queue/dlq/:id/retry", async (_r, [id]) => (await import("./queue.js")).retryDead(id));
route("POST", "/api/radio/evening", async () => dispatch("radio.evening"));
route("GET", "/api/activity", async () => db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { employee: true } }));
route("POST", "/api/jobs/:name", async (r, [name], b) => {
  console.log(new Date().toISOString(), "POST /api/jobs/" + name, "từ", r.headers["user-agent"]?.slice(0, 60) ?? "?", r.headers.referer ?? "");
  return dispatch(name, b ?? {});
});

route("GET", "/api/videos/:id/file", async () => null); // handled specially below

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage) {
  let raw = "";
  for await (const c of req) raw += c;
  return raw ? JSON.parse(raw) : {};
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x");
  try {
    if (url.pathname.startsWith("/api/")) {
      if (TOKEN && req.headers["x-sac-token"] !== TOKEN && url.searchParams.get("token") !== TOKEN) return send(res, 401, { error: "Sai token" });
      const ch = url.pathname.match(/^\/api\/characters\/([^/]+)\/image$/);
      if (ch) {
        const c = await db.character.findUnique({ where: { id: ch[1] } });
        if (!c?.localPath || !existsSync(c.localPath)) return send(res, 404, { error: "Không có ảnh" });
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        return createReadStream(c.localPath).pipe(res);
      }
      const kf = url.pathname.match(/^\/api\/keyframes\/([\w-]+\.(jpg|mp4))$/);
      if (kf) {
        const f = join(ROOT, "output", "public", kf[1]);
        if (!existsSync(f)) return send(res, 404, { error: "Không có ảnh" });
        res.writeHead(200, { "Content-Type": f.endsWith(".mp4") ? "video/mp4" : "image/jpeg" });
        return createReadStream(f).pipe(res);
      }
      const vid = url.pathname.match(/^\/api\/videos\/([^/]+)\/file$/);
      if (vid) {
        const v = await db.video.findUnique({ where: { id: vid[1] } });
        if (!v || !existsSync(v.filePath)) return send(res, 404, { error: "Không có video" });
        res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": statSync(v.filePath).size });
        return createReadStream(v.filePath).pipe(res);
      }
      const ra = url.pathname.match(/^\/api\/radio\/([\w-]+)\/audio$/);
      if (ra) {
        try {
          const f = await (await import("./agents/radio.js")).audioFile(ra[1]);
          res.writeHead(200, { "Content-Type": "audio/wav", "Content-Length": statSync(f).size });
          return createReadStream(f).pipe(res);
        } catch {
          return send(res, 404, { error: "Chưa có Piper: dùng giọng trình duyệt" });
        }
      }
      const up = url.pathname.match(/^\/api\/contents\/([^/]+)\/scenes\/(\d+)\/clip$/);
      if (up && req.method === "PUT") {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const { importClip } = await import("./video/director.js");
        const { PUBLIC_DIR } = await import("./video/render.js");
        return send(res, 200, await importClip(up[1], Number(up[2]), Buffer.concat(chunks), PUBLIC_DIR));
      }
      for (const [m, re, h] of routes) {
        const match = url.pathname.match(re);
        if (match && m === req.method) return send(res, 200, await h(req, match.slice(1), m === "GET" ? {} : await readBody(req)));
      }
      return send(res, 404, { error: "Không có API này" });
    }
    const oa = url.pathname.match(/^\/oauth\/(youtube|tiktok)\/(start|callback)$/);
    if (oa) {
      const o = await import("./social/oauth.js");
      const p = oa[1] as "youtube" | "tiktok";
      if (oa[2] === "start" && TOKEN && url.searchParams.get("token") !== TOKEN) return send(res, 401, { error: "Sai token" });
      if (oa[2] === "start") { res.writeHead(302, { Location: o.startUrl(p) }); return res.end(); }
      const err = url.searchParams.get("error_description") ?? url.searchParams.get("error");
      const msg = err ? `Lỗi: ${err}` : `Đã kết nối ${await o.handleCallback(p, url.searchParams.get("code") ?? "", url.searchParams.get("state") ?? "") ?? ""}`;
      res.writeHead(302, { Location: `/?msg=${encodeURIComponent(msg)}#social` });
      return res.end();
    }
    const file = join(ROOT, "public", url.pathname === "/" ? "index.html" : url.pathname.replace(/\.\./g, ""));
    if (existsSync(file) && statSync(file).isFile()) {
      const type = file.endsWith(".html") ? "text/html; charset=utf-8" : file.endsWith(".js") ? "text/javascript" : file.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      return res.end(readFileSync(file));
    }
    send(res, 404, { error: "not found" });
  } catch (e: any) {
    send(res, e?.status ?? 500, { error: e?.message ?? String(e) });
  }
});

server.listen(PORT, HOST, () => console.log(`SAC Command Center: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`));
