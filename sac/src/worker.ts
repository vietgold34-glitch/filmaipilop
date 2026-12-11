import { Worker, type Job } from "bullmq";
import { connection, dlq, installSchedules } from "./queue.js";
import { jobs } from "./jobs/index.js";
import { db, log } from "./db.js";
import { jobDone, jobStart, jobVi, say } from "./agents/radio.js";
import { ctx, draft, live } from "./live.js";

async function employeeFor(jobType: string) {
  return db.aiEmployee.findFirst({ where: { jobTypes: { has: jobType } }, orderBy: { rank: "desc" } });
}

async function processJob(job: Job) {
  {
    const run = jobs[job.name];
    if (!run) throw new Error(`Không có job ${job.name}`);
    const emp = await employeeFor(job.name);
    if (emp?.status === "PAUSED") {
      await log("job.skipped_paused", { job: job.name }, undefined, emp.id);
      return { skipped: "employee paused" };
    }
    if (emp) await db.aiEmployee.update({ where: { id: emp.id }, data: { status: "ONLINE", currentTask: job.name } });
    const deptCode = emp ? (await db.department.findUnique({ where: { id: emp.departmentId } }))?.code : null;
    // Bắt buộc nói: mọi việc đều có lời trao đổi được đọc thành tiếng trên dashboard.
    await jobStart(job.name, deptCode).catch(() => {});
    const dc = deptCode ?? "CEO";
    await live(`▶ Bắt đầu: ${jobVi(job.name)}`, dc);
    try {
      const result = await ctx.run({ dept: dc, job: job.name }, () => run(job.data));
      await draft(null, dc); await live(`✓ Xong: ${jobVi(job.name)}`, dc);
      await jobDone(job.name, result, deptCode).catch(() => {});
      // Ghi kết quả về Google Sheets sau mỗi việc (nếu đã cấu hình).
      if (job.name !== "sheets.sync") (await import("./sheets.js")).syncSheets().catch((e) => console.error("Sheets:", e.message));
      await log("job.done", { job: job.name, result }, undefined, emp?.id);
      return result;
    } catch (e) {
      await draft(null, dc); await live(`⚠ Lỗi: ${String((e as Error).message ?? e).slice(0, 120)}`, dc);
      await log("job.failed", { job: job.name, error: String(e) }, undefined, emp?.id);
      if (emp) await db.aiEmployee.update({ where: { id: emp.id }, data: { status: "ERROR" } });
      // CEO nhắc phòng phụ trách trên bộ đàm (lỗi vượt trần đã được báo riêng).
      if (!String(e).includes("Vượt trần")) {
        const dept = emp ? (await db.department.findUnique({ where: { id: emp.departmentId } }))?.code : null;
        const to = job.name.startsWith("video.") ? "VIDEO" : dept ?? null;
        await say("CEO", to, "REMIND", `Việc ${jobVi(job.name)} vừa lỗi: ${String((e as Error).message ?? e).slice(0, 120)}. Kiểm tra và báo lại anh.`, job.name, `Job ${job.name} hỏng, phòng ${to ?? "?"} phụ trách, phải nhắc ngay.`).catch(() => {});
      }
      throw e;
    } finally {
      if (emp) await db.aiEmployee.updateMany({ where: { id: emp.id, status: "ONLINE" }, data: { currentTask: null } });
    }
  }
}

const workers = [
  new Worker("sac", processJob, { connection, concurrency: Number(process.env.WORKER_CONCURRENCY ?? 2) }),
  new Worker("sac-heavy", processJob, { connection, concurrency: Number(process.env.HEAVY_CONCURRENCY ?? 1), limiter: { max: Number(process.env.HEAVY_PER_MIN ?? 4), duration: 60_000 } }),
];

await installSchedules();
// Worker vừa khởi động thì không còn việc nào đang chạy: xoá trạng thái "đang làm" cũ để màn hình không báo sai.
await db.aiEmployee.updateMany({ where: { currentTask: { not: null } }, data: { currentTask: null } }).catch(() => {});
console.log("SAC worker đang chạy. Lịch: 07:00 tìm sản phẩm + viết kịch bản, 21:00 kéo đơn + tính doanh thu.");
for (const w of workers) {
  w.on("failed", async (job, err) => {
    console.error(`[${job?.name}] lỗi:`, err.message);
    // Hỏng hết số lần thử: chuyển vào Dead Letter Queue, CEO báo trên bộ đàm (+ Telegram).
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      await dlq.add("dead", { name: job.name, data: job.data, error: err.message.slice(0, 300), attempts: job.attemptsMade }).catch(() => {});
      await say("CEO", null, "ALERT", `Việc ${jobVi(job.name)} hỏng ${job.attemptsMade} lần, đã đưa vào hàng chờ lỗi. Anh xem ở trang Monitoring.`, job.name, "Thử lại nhiều lần vẫn hỏng, phải để người thật xem.").catch(() => {});
    }
  });
  w.on("completed", (job, res) => console.log(`[${job.name}] xong:`, JSON.stringify(res).slice(0, 200)));
}
