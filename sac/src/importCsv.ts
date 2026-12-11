import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { matchLink, upsertOrder, type OrderRow } from "./jobs/reports.js";
import { db } from "./db.js";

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

const CLICK = { id: ["Click id", "Click ID", "ID Click", "ID lượt nhấp"], time: ["Thời gian Click", "Click Time", "Thời gian nhấp"] };

/** Nhập báo cáo tải từ affiliate.shopee.vn (dán/tải file): tự nhận báo cáo đơn hàng hay báo cáo click. */
export async function importReportText(text: string) {
  const rows = parse(text.replace(/^\uFEFF/, ""), { columns: true, skip_empty_lines: true, relax_column_count: true }) as Record<string, string>[];
  if (!rows.length) throw new Error("File trống");
  if (pick(rows[0], COLS.orderId)) {
    const os = parseShopeeCsv(text); let matched = 0;
    for (const r of os) if ((await upsertOrder(r, "MANUAL")).affiliateLinkId) matched++;
    return { type: "orders", rows: os.length, matched };
  }
  if (pick(rows[0], CLICK.id) || pick(rows[0], CLICK.time)) {
    const agg = new Map<string, number>(); let unmatched = 0;
    for (const r of rows) {
      const subs = COLS.subIds.map((c) => pick(r, [c])).filter(Boolean).concat((pick(r, ["Sub_id"]) || "").split("-").filter(Boolean));
      const link = await matchLink(subs); if (!link) { unmatched++; continue; }
      const d = new Date(pick(r, CLICK.time) || Date.now()); const day = isNaN(+d) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
      agg.set(`${link.id}|${day}`, (agg.get(`${link.id}|${day}`) ?? 0) + 1);
    }
    for (const [k, clicks] of agg) {
      const [affiliateLinkId, day] = k.split("|"); const date = new Date(day);
      await db.clickStat.upsert({ where: { affiliateLinkId_date_source: { affiliateLinkId, date, source: "MANUAL" } }, create: { affiliateLinkId, date, source: "MANUAL", clicks }, update: { clicks } });
    }
    return { type: "clicks", rows: rows.length, matched: rows.length - unmatched, unmatched };
  }
  throw new Error(`Không nhận ra báo cáo. Các cột có: ${Object.keys(rows[0]).slice(0, 8).join(", ")}`);
}
