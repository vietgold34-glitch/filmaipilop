/**
 * SAC ↔ Google Sheets. Muốn thêm sản phẩm: ở tab Products để trống cột id, điền Link sản phẩm (+ Tên, Giá, Hoa hồng % nếu có); SAC tự nhập sau mỗi việc.
 * Dán vào Google Sheet: Tiện ích mở rộng → Apps Script → dán file này → Lưu →
 * Triển khai → Triển khai mới → Loại: Ứng dụng web, Thực thi bằng: Tôi, Ai có quyền: Bất kỳ ai → copy URL /exec
 * vào sac/.env: SHEETS_WEBHOOK_URL=<url>  và  SHEETS_SECRET=<chuỗi bí mật giống dòng dưới>.
 */
const SECRET = "doi-chuoi-nay"; // phải trùng SHEETS_SECRET trong .env

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (body.secret !== SECRET) return out({ error: "sai secret" });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let n = 0;
  for (const t of body.tables) {
    const sh = ss.getSheetByName(t.sheet) || ss.insertSheet(t.sheet);
    sh.getRange(1, 1, 1, t.header.length).setValues([t.header]).setFontWeight("bold");
    sh.setFrozenRows(1);
    // Upsert theo cột đầu (id): dòng có sẵn thì ghi đè, chưa có thì thêm cuối.
    const last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0])) : [];
    const index = new Map(ids.map((id, i) => [id, i + 2]));
    // Dòng CEO tự thêm (id trống) được khớp theo cột "Link sản phẩm" để không bị nhân đôi.
    const urlCol = t.header.indexOf("Link sản phẩm");
    if (urlCol >= 0 && last > 1) sh.getRange(2, urlCol + 1, last - 1, 1).getValues().forEach((r, i) => { if (!ids[i] && r[0]) index.set("url:" + r[0], i + 2); });
    const append = [];
    for (const row of t.rows) {
      const at = index.get(String(row[0])) || (urlCol >= 0 ? index.get("url:" + row[urlCol]) : undefined);
      if (at) sh.getRange(at, 1, 1, row.length).setValues([row]);
      else append.push(row);
    }
    if (append.length) sh.getRange(sh.getLastRow() + 1, 1, append.length, t.header.length).setValues(append);
    n += t.rows.length;
  }
  return out({ ok: true, rows: n });
}
/** SAC đọc tab (vd Products) để nhập sản phẩm CEO tự thêm. */
function doGet(e) {
  if (e.parameter.secret !== SECRET) return out({ error: "sai secret" });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(e.parameter.sheet || "Products");
  if (!sh || sh.getLastRow() < 2) return out({ rows: [] });
  const [header, ...data] = sh.getDataRange().getValues();
  return out({ rows: data.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]]))) });
}
const out = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
