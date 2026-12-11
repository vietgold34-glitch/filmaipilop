import { db } from "./db.js";

/** Trần chi phí API trả phí mỗi ngày (giờ VN). 0 = không giới hạn. */
export const dailyCap = () => Number(process.env.DAILY_BUDGET_VND ?? 100_000);
const usdVnd = () => Number(process.env.USD_VND ?? 26000);

/** Đầu ngày theo giờ Việt Nam (UTC+7). */
export function startOfDayVN(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * 3600_000);
}

export async function spentTodayVnd() {
  const r = await db.apiUsage.aggregate({ where: { createdAt: { gte: startOfDayVN() } }, _sum: { costVnd: true } });
  return r._sum.costVnd ?? 0;
}

/** Chi phí hôm nay theo phòng (map jobType -> phòng). */
export async function spentByDeptToday() {
  const { deptOfJob } = await import("./agents/radio.js");
  const rows = await db.apiUsage.groupBy({ by: ["jobType"], where: { createdAt: { gte: startOfDayVN() } }, _sum: { costVnd: true } });
  const out: Record<string, number> = {};
  for (const r of rows) {
    const d = r.jobType?.startsWith("video.") ? "VIDEO" : deptOfJob(r.jobType ?? "", null);
    out[d] = (out[d] ?? 0) + (r._sum.costVnd ?? 0);
  }
  return out;
}
/** Trần riêng từng phòng: DEPT_BUDGET_<MÃ> (vd DEPT_BUDGET_VIDEO=80000). 0 hoặc trống = chỉ theo trần chung. */
export const deptCap = (dept: string) => Number(process.env[`DEPT_BUDGET_${dept}`] ?? 0);

/** Gọi trước mỗi lần tốn tiền. Vượt trần thì ném lỗi (worker dừng việc) và CEO báo trên bộ đàm. */
export async function guardSpend(usd: number, what: string, dept = "VIDEO") {
  const est = Math.round(usd * usdVnd());
  const { say } = await import("./agents/radio.js");
  const dc = deptCap(dept);
  if (dc) {
    const ds = (await spentByDeptToday())[dept] ?? 0;
    if (ds + est > dc) {
      await (await import("./agents/memory.js")).remember("CEO", "budget.over", `Phòng ${dept}`);
      await say("CEO", dept, "ALERT", `Phòng ${dept} hết ngân sách riêng hôm nay: đã tiêu ${ds.toLocaleString("vi-VN")} trên ${dc.toLocaleString("vi-VN")} đồng. Dừng ${what}.`, undefined, "Trần riêng của phòng chặn trước trần chung.");
      throw new Error(`Vượt trần chi phí phòng ${dept} ${dc}đ`);
    }
  }
  const cap = dailyCap();
  if (!cap) return;
  const spent = await spentTodayVnd();
  if (spent + est > cap) {
    await (await import("./agents/memory.js")).remember("CEO", "budget.over", `Sản xuất video (${what})`);
    await say("CEO", "VIDEO", "ALERT", `Dừng lại. Hôm nay đã tiêu ${spent.toLocaleString("vi-VN")} đồng, làm thêm ${what} sẽ vượt trần ${cap.toLocaleString("vi-VN")} đồng. Mai làm tiếp.`, undefined, `Đã tiêu ${spent}, cần thêm ${est}, trần ${cap}: phải chặn.`);
    throw new Error(`Vượt trần chi phí ngày ${cap}đ (đã tiêu ${spent}đ, cần thêm ${est}đ cho ${what})`);
  }
  if (spent + est > cap * 0.8 && spent <= cap * 0.8) {
    await say("CEO", "VIDEO", "REMIND", `Nhắc phòng Sản xuất: đã dùng hơn 80 phần trăm ngân sách hôm nay. Chỉ làm video cho sản phẩm chắc ăn thôi.`, undefined, `Tiêu ${spent + est}/${cap} đồng, sắp chạm trần.`);
  }
}
