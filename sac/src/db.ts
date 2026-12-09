import { PrismaClient } from "@prisma/client";

export const db = new PrismaClient();

export async function log(action: string, detail: unknown = {}, department?: string, employeeId?: string) {
  await db.activityLog.create({
    data: { action, detail: detail as object, department, employeeId },
  });
}
