import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { upsertOrder, type OrderRow } from "./jobs/reports.js";

// Header candidates for the conversion CSV exported from affiliate.shopee.vn (VN and EN exports).
const COLS = {
  orderId: ["ID đơn hàng", "Order id", "Order ID"],
  status: ["Trạng thái đặt hàng", "Order Status", "Trạng thái đơn hàng"],
  purchasedAt: ["Thời Gian Đặt Hàng", "Purchase Time", "Thời gian đặt hàng"],
  amount: ["Giá trị đơn hàng (₫)", "Order Amount", "Giá trị đơn hàng"],
  commission: ["Tổng hoa hồng đơn hàng(₫)", "Total Order Commission", "Hoa hồng ròng tiếp thị liên kết(₫)", "Tổng hoa hồng đơn hàng"],
  subIds: ["Sub_id1", "Sub_id2", "Sub_id3", "Sub_id4", "Sub_id5"],
};

const pick = (row: Record<string, string>, names: string[]) => {
  for (const n of names) {
    const key = Object.keys(row).find((k) => k.trim().toLowerCase() === n.toLowerCase());
    if (key && row[key] !== undefined) return row[key];
  }
  return "";
};
const money = (s: string) => Math.round(Number(String(s).replace(/[^\d.-]/g, "")) || 0);

export function parseShopeeCsv(text: string): OrderRow[] {
  const rows = parse(text.replace(/^﻿/, ""), { columns: true, skip_empty_lines: true }) as Record<string, string>[];
  if (rows.length && !pick(rows[0], COLS.orderId)) {
    throw new Error(`Không thấy cột mã đơn. Các cột có: ${Object.keys(rows[0]).join(", ")}`);
  }
  return rows.map((r) => ({
    orderId: pick(r, COLS.orderId),
    status: pick(r, COLS.status),
    amountVnd: money(pick(r, COLS.amount)),
    commissionVnd: money(pick(r, COLS.commission)),
    purchasedAt: new Date(pick(r, COLS.purchasedAt) || Date.now()),
    subIds: COLS.subIds.map((c) => pick(r, [c])).filter(Boolean),
  }));
}

export async function importCsv(path: string) {
  const rows = parseShopeeCsv(readFileSync(path, "utf8"));
  for (const r of rows) await upsertOrder(r, "MANUAL");
  return rows.length;
}
