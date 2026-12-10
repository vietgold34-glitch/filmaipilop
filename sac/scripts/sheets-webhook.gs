/**
 * SAC → Google Sheets. Dán vào Google Sheet: Tiện ích mở rộng → Apps Script → dán file này → Lưu →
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
    const append = [];
    for (const row of t.rows) {
      const at = index.get(String(row[0]));
      if (at) sh.getRange(at, 1, 1, row.length).setValues([row]);
      else append.push(row);
    }
    if (append.length) sh.getRange(sh.getLastRow() + 1, 1, append.length, t.header.length).setValues(append);
    n += t.rows.length;
  }
  return out({ ok: true, rows: n });
}
const out = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
