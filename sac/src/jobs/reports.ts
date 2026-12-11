import type { DataSource, OrderStatus } from "@prisma/client";
import { db, log } from "../db.js";
import { conversionReport } from "../shopee/api.js";
import { parseSubIds } from "../scoring.js";

export function mapStatus(s: string): OrderStatus {
  const v = s.toUpperCase();
  if (v.includes("COMPLETE") || v.includes("HOÀN THÀNH")) return "COMPLETED";
  if (v.includes("CANCEL") || v.includes("HỦY") || v.includes("HUỶ")) return "CANCELLED";
  if (v.includes("UNPAID") || v.includes("CHƯA THANH TOÁN")) return "UNPAID";
  return "PENDING";
}

export interface OrderRow {
  orderId: string;
  status: string;
  amountVnd: number;
  commissionVnd: number;
  purchasedAt: Date;
  subIds: string[];
}

export async function upsertOrder(r: OrderRow, source: DataSource) {
  const link = await matchLink(r.subIds);
  const order = await db.order.upsert({
    where: { shopeeOrderId_source: { shopeeOrderId: r.orderId, source } },
    create: {
      source,
      shopeeOrderId: r.orderId,
      affiliateLinkId: link?.id,
      subIds: r.subIds,
      status: mapStatus(r.status),
      amountVnd: r.amountVnd,
      purchasedAt: r.purchasedAt,
    },
    update: { status: mapStatus(r.status), amountVnd: r.amountVnd },
  });
  await db.commission.upsert({
    where: { orderId: order.id },
    create: { source, orderId: order.id, amountVnd: r.commissionVnd },
    update: { amountVnd: r.commissionVnd },
  });
  return order;
}

/** Tìm link theo Sub_id: khớp đủ trước, rồi khớp một Sub_id bất kỳ (vd mã nội dung SAC-...). */
export async function matchLink(subIds: string[]) {
  if (!subIds.length) return null;
  return (await db.affiliateLink.findFirst({ where: { subIds: { equals: subIds } } })) ??
    (await db.affiliateLink.findFirst({ where: { subIds: { hasSome: subIds } }, orderBy: { createdAt: "desc" } }));
}

/** report.sync — pull real conversions from the Shopee Open API for the last `days` days. */
export async function syncConversions(days = 7) {
  // Chưa có key Shopee (chưa đủ doanh số để được cấp): chế độ thủ công, dữ liệu vào bằng CSV, không báo lỗi.
  if (!(await import("../config.js")).shopeeConfigured()) return "chế độ thủ công: nhập báo cáo CSV ở trang Tài chính";
  const end = Math.floor(Date.now() / 1000);
  const start = end - days * 86400;
  let n = 0;
  for await (const c of conversionReport(start, end)) {
    for (const o of c.orders) {
      await upsertOrder(
        {
          orderId: o.orderId,
          status: o.orderStatus,
          amountVnd: Math.round(o.items.reduce((s, i) => s + Number(i.actualAmount || 0), 0)),
          commissionVnd: Math.round(o.items.reduce((s, i) => s + Number(i.itemTotalCommission || 0), 0)),
          purchasedAt: new Date(c.purchaseTime * 1000),
          subIds: parseSubIds(c.utmContent),
        },
        "SHOPEE_API",
      );
      n++;
    }
  }
  await log("report.sync", { orders: n, days }, "FINANCE");
  return n;
}

/** finance.rollup — daily Revenue rows from real (non-simulated) orders and expenses. */
export async function rollup(days = 31) {
  const since = new Date(Date.now() - days * 86400_000);
  const orders = await db.order.findMany({
    where: { purchasedAt: { gte: since }, source: { not: "SIMULATED" }, status: { not: "CANCELLED" } },
    include: { commission: true },
  });
  const expenses = await db.expense.findMany({ where: { date: { gte: since }, source: { not: "SIMULATED" } } });
  const byDay = new Map<string, { orders: number; gmv: number; com: number; exp: number }>();
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const get = (k: string) => byDay.get(k) ?? byDay.set(k, { orders: 0, gmv: 0, com: 0, exp: 0 }).get(k)!;
  for (const o of orders) {
    const b = get(day(o.purchasedAt));
    b.orders++;
    b.gmv += o.amountVnd;
    b.com += o.commission?.amountVnd ?? 0;
  }
  for (const e of expenses) get(day(e.date)).exp += e.amountVnd;
  for (const [d, b] of byDay) {
    const date = new Date(`${d}T00:00:00Z`);
    const data = { orders: b.orders, gmvVnd: b.gmv, commissionVnd: b.com, expenseVnd: b.exp, profitVnd: b.com - b.exp };
    await db.revenue.upsert({
      where: { date_source: { date, source: "SHOPEE_API" } },
      create: { date, source: "SHOPEE_API", ...data },
      update: data,
    });
  }
  return { days: byDay.size, commissionVnd: [...byDay.values()].reduce((s, b) => s + b.com, 0) };
}
