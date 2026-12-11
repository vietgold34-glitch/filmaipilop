# Luồng n8n cơ bản cho SAC

Import trong n8n (http://localhost:5678): Workflows → Import from file. n8n chạy trong Docker nên gọi SAC qua `http://host.docker.internal:3100`.
Trong mỗi node HTTP, thay `DAN_SAC_ADMIN_TOKEN`, `DAN_TELEGRAM_BOT_TOKEN`, `DAN_TELEGRAM_CHAT_ID` bằng giá trị của bạn rồi bật (Active) workflow.

| File | Làm gì |
|---|---|
| `sheets-sync.json` | 30 phút một lần: nhập sản phẩm mới từ tab Products, đẩy kết quả lên Google Sheets |
| `daily-telegram-report.json` | 21:30: lấy tóm tắt SAC, gửi Telegram cho bạn |
| `health-alert.json` | 15 phút một lần: DB/Redis/LLM lỗi hoặc có việc trong Dead Letter Queue thì nhắn Telegram |

Worker SAC đã tự chạy 07:00, 21:00 và sao lưu 03:00, nên n8n chỉ làm phần gắn kết bên ngoài.
