import { Queue } from "bullmq";
import IORedis from "ioredis";
import { config } from "./config.js";

export const connection = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
export const queue = new Queue("sac", { connection });

export async function enqueue(name: string, data: Record<string, unknown> = {}) {
  return queue.add(name, data, { attempts: 2, backoff: { type: "exponential", delay: 30_000 }, removeOnComplete: 200 });
}

export async function installSchedules() {
  const tz = "Asia/Ho_Chi_Minh";
  await queue.upsertJobScheduler("morning", { pattern: "0 7 * * *", tz }, { name: "pipeline.morning" });
  await queue.upsertJobScheduler("evening", { pattern: "0 21 * * *", tz }, { name: "pipeline.evening" });
}
