import { gwFetch } from "./gateway.js";
/**
 * Ghi kết quả các phòng về Google Sheets làm cơ sở dữ liệu ban đầu (qua Apps Script web app, không cần OAuth).
 * Mỗi bảng upsert theo id nên chạy lại bao nhiêu lần cũng không trùng. Chỉ đẩy các dòng đổi trong SHEETS_DAYS ngày gần đây.
 */
import { db, log } from "./db.js";

export const sheetsConfigured = () => Boolean(process.env.SHEETS_WEBHOOK_URL);
const d = (x?: Date | null) => (x ? x.toISOString().replace("T", " ").slice(0, 16) : "");

export async function buildTables(days = Number(process.env.SHEETS_DAYS ?? 30)) {
  const since = new Date(Date.now() - days * 86400_000);
  const [products, contents, links, revenue, expenses, radio] = await Promise.all([
    db.product.findMany({ where: { discoveredAt: { gte: since } }, orderBy: { discoveredAt: "asc" } }),
    db.content.findMany({ where: { createdAt: { gte: since } }, include: { product: { select: { name: true } }, videos: { select: { id: true } } }, orderBy: { createdAt: "asc" } }),
    db.affiliateLink.findMany({ where: { createdAt: { gte: since } }, include: { product: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.revenue.findMany({ where: { date: { gte: since } }, orderBy: { date: "asc" } }),
    db.expense.findMany({ where: { date: { gte: since } }, orderBy: { date: "asc" } }),
    db.agentMessage.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" } }),
  ]);
  return [
    { sheet: "Products", header: ["id", "Nguồn", "Tên", "Giá (đ)", "Hoa hồng %", "Sao", "Đã bán", "Loại shop", "Điểm", "Trạng thái", "Link sản phẩm", "Ngày tìm", "Từ khóa xu hướng", "Điểm xu hướng", "Phân tích"],
      rows: products.map((p) => [p.id, p.source, p.name, p.priceVnd, +(p.commissionRate * 100).toFixed(2), p.rating ?? "", p.sales ?? "", p.shopType ?? "", p.score ?? "", p.status, p.productUrl, d(p.discoveredAt), p.trendKeyword ?? "", p.trendScore ?? "", p.analysis ?? ""]) },
    { sheet: "Kich ban", header: ["id", "Sản phẩm", "Hook", "Kịch bản", "Caption", "Hashtag", "Trạng thái", "QA / lý do", "Số video", "Ngày viết", "Ngày duyệt"],
      rows: contents.map((c) => [c.id, c.product.name, c.hook ?? "", c.script, c.caption ?? "", c.hashtags.join(" "), c.status, c.rejectReason ?? "", c.videos.length, d(c.createdAt), d(c.approvedAt)]) },
    { sheet: "Link", header: ["id", "Nguồn", "Sản phẩm", "Link", "Kênh", "SubID", "Ngày tạo"],
      rows: links.map((l) => [l.id, l.source, l.product.name, l.shortLink, l.platform ?? "", l.subIds.join("|"), d(l.createdAt)]) },
    { sheet: "Doanh thu", header: ["id", "Nguồn", "Ngày", "Đơn", "GMV (đ)", "Hoa hồng (đ)", "Chi phí (đ)", "Lãi (đ)"],
      rows: revenue.map((r) => [r.id, r.source, d(r.date).slice(0, 10), r.orders, r.gmvVnd, r.commissionVnd, r.expenseVnd, r.profitVnd]) },
    { sheet: "Chi phi", header: ["id", "Loại", "Ghi chú", "Số tiền (đ)", "Ngày"],
      rows: expenses.map((e) => [e.id, e.category, e.note ?? "", e.amountVnd, d(e.date).slice(0, 10)]) },
    { sheet: "Bo dam", header: ["id", "Giờ", "Phòng nói", "Nói với", "Loại", "Suy nghĩ", "Lời nói", "Liên quan"],
      rows: radio.map((m) => [m.id, d(m.createdAt), m.from, m.to ?? "", m.kind, m.think ?? "", m.text, m.refId ?? ""]) },
  ];
}

/** Đọc dòng mới CEO tự thêm vào tab Products (cột id để trống, có Link sản phẩm) và nhập vào SAC (nguồn MANUAL). */
export async function pullProducts(fetchImpl: typeof fetch = gwFetch("sheets")) {
  const u = new URL(process.env.SHEETS_WEBHOOK_URL!);
  u.searchParams.set("secret", process.env.SHEETS_SECRET ?? "");
  u.searchParams.set("sheet", "Products");
  const j = (await (await fetchImpl(u, { redirect: "follow" })).json()) as { rows?: Record<string, unknown>[]; error?: string };
  if (j.error) throw new Error(`Google Sheets lỗi: ${j.error}`);
  const { addProductFromUrl } = await import("./jobs/products.js");
  const int = (v: unknown) => (v === "" || v == null ? undefined : Number(String(v).replace(/\D/g, "")) || undefined);
  const dec = (v: unknown) => (v === "" || v == null ? undefined : Number(String(v).replace(",", ".").replace(/[^\d.]/g, "")) || undefined);
  let added = 0;
  const errors: string[] = [];
  for (const r of j.rows ?? []) {
    const url = String(r["Link sản phẩm"] ?? "").trim();
    if (String(r.id ?? "").trim() || !/^https?:/.test(url)) continue;
    try {
      await addProductFromUrl(url, { name: String(r["Tên"] ?? "") || undefined, priceVnd: int(r["Giá (đ)"]), commissionPct: dec(r["Hoa hồng %"]), rating: dec(r["Sao"]), sales: int(r["Đã bán"]) });
      added++;
    } catch (e) {
      errors.push(`${url.slice(0, 60)}: ${(e as Error).message}`);
    }
  }
  if (added) {
    const { say } = await import("./agents/radio.js");
    await say("PRODUCT", "CONTENT", "REPORT", `Nhận ${added} sản phẩm CEO thêm trong Google Sheets, đã đưa vào kho.`, undefined, `Tab Products có ${added} dòng mới chưa có id, nhập ngay.`);
  }
  return { added, errors };
}

/** sheets.sync — nhập sản phẩm mới từ tab Products, rồi đẩy toàn bộ bảng lên Google Sheets. Không cấu hình thì bỏ qua. */
export async function syncSheets(fetchImpl: typeof fetch = gwFetch("sheets")) {
  if (!sheetsConfigured()) return { skipped: "chưa có SHEETS_WEBHOOK_URL" };
  const pulled = await pullProducts(fetchImpl).catch((e) => ({ added: 0, errors: [String(e.message ?? e)] }));
  const tables = await buildTables();
  const res = await fetchImpl(process.env.SHEETS_WEBHOOK_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: process.env.SHEETS_SECRET ?? "", tables }),
    redirect: "follow",
  });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; rows?: number; error?: string };
  if (!res.ok || !j.ok) throw new Error(`Google Sheets lỗi: ${j.error ?? res.status}`);
  await log("sheets.sync", { rows: j.rows }, "FINANCE");
  return { rows: j.rows, pulled };
}
