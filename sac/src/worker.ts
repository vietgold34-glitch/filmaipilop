import { Worker } from "bullmq";
import { connection, installSchedules } from "./queue.js";
import { jobs } from "./jobs/index.js";
import { db, log } from "./db.js";
import { jobDone, jobStart, say } from "./agents/radio.js";

async function employeeFor(jobType: string) {
  return db.aiEmployee.findFirst({ where: { jobTypes: { has: jobType } }, orderBy: { rank: "desc" } });
}

const worker = new Worker(
  "sac",
  async (job) => {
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
    try {
      const result = await run(job.data);
      await jobDone(job.name, result, deptCode).catch(() => {});
      // Ghi kết quả về Google Sheets sau mỗi việc (nếu đã cấu hình).
      if (job.name !== "sheets.sync") (await import("./sheets.js")).syncSheets().catch((e) => console.error("Sheets:", e.message));
      await log("job.done", { job: job.name, result }, undefined, emp?.id);
      return result;
    } catch (e) {
      await log("job.failed", { job: job.name, error: String(e) }, undefined, emp?.id);
      if (emp) await db.aiEmployee.update({ where: { id: emp.id }, data: { status: "ERROR" } });
      // CEO nhắc phòng phụ trách trên bộ đàm (lỗi vượt trần đã được báo riêng).
      if (!String(e).includes("Vượt trần")) {
        const dept = emp ? (await db.department.findUnique({ where: { id: emp.departmentId } }))?.code : null;
        const to = job.name.startsWith("video.") ? "VIDEO" : dept ?? null;
        await say("CEO", to, "REMIND", `Việc ${job.name} vừa lỗi: ${String((e as Error).message ?? e).slice(0, 120)}. Kiểm tra và báo lại tôi.`, job.name, `Job ${job.name} hỏng, phòng ${to ?? "?"} phụ trách, phải nhắc ngay.`).catch(() => {});
      }
      throw e;
    } finally {
      if (emp) await db.aiEmployee.updateMany({ where: { id: emp.id, status: "ONLINE" }, data: { currentTask: null } });
    }
  },
  { connection, concurrency: 1 },
);

await installSchedules();
console.log("SAC worker đang chạy. Lịch: 07:00 tìm sản phẩm + viết kịch bản, 21:00 kéo đơn + tính doanh thu.");
worker.on("failed", (job, err) => console.error(`[${job?.name}] lỗi:`, err.message));
worker.on("completed", (job, res) => console.log(`[${job.name}] xong:`, JSON.stringify(res).slice(0, 200)));
