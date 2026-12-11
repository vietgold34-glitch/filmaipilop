import { Queue } from "bullmq";
import IORedis from "ioredis";
import { config } from "./config.js";

/**
 * Hàng đợi BullMQ trên Redis, 2 làn để 100 sản phẩm + 30 video không chạy dồn một lúc:
 *  - sac: việc nhẹ (tìm hàng, kịch bản, báo cáo), chạy song song WORKER_CONCURRENCY.
 *  - sac-heavy: video và đăng bài, chạy HEAVY_CONCURRENCY (mặc định 1) và tối đa HEAVY_PER_MIN việc/phút.
 * Lỗi thì thử lại JOB_ATTEMPTS lần (lùi dần). Hỏng hết số lần thì vào sac-dlq (Dead Letter Queue) chờ CEO xem và chạy lại.
 */
export const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
export const queue = new Queue("sac", { connection });
export const heavyQueue = new Queue("sac-heavy", { connection });
export const dlq = new Queue("sac-dlq", { connection });

export const isHeavy = (name: string) => name.startsWith("video.") || name.startsWith("social.");

export async function enqueue(name: string, data: Record<string, unknown> = {}) {
  return (isHeavy(name) ? heavyQueue : queue).add(name, data, {
    attempts: Number(process.env.JOB_ATTEMPTS ?? 3),
    backoff: { type: "exponential", delay: 30_000 },
    removeOnComplete: 200,
    removeOnFail: 500,
  });
}

export async function queueStatus() {
  const [light, heavy, dead] = await Promise.all([
    queue.getJobCounts("waiting", "active", "delayed", "failed", "completed"),
    heavyQueue.getJobCounts("waiting", "active", "delayed", "failed", "completed"),
    dlq.getJobs(["waiting", "delayed", "paused"], 0, 49),
  ]);
  return { light, heavy, dlq: dead.map((j) => ({ id: j.id, name: j.data.name, error: j.data.error, attempts: j.data.attempts, at: new Date(j.timestamp).toISOString() })) };
}

/** CEO bấm chạy lại một việc trong DLQ. */
export async function retryDead(id: string) {
  const j = await dlq.getJob(id);
  if (!j) throw new Error("Không có việc này trong DLQ");
  await enqueue(j.data.name, j.data.data ?? {});
  await j.remove();
  return { requeued: j.data.name };
}

export async function installSchedules() {
  const tz = "Asia/Ho_Chi_Minh";
  await queue.upsertJobScheduler("morning", { pattern: "0 7 * * *", tz }, { name: "pipeline.morning" });
  await queue.upsertJobScheduler("backup", { pattern: "0 3 * * *", tz }, { name: "system.backup" });
  await queue.upsertJobScheduler("evening", { pattern: "0 21 * * *", tz }, { name: "pipeline.evening" });
}
