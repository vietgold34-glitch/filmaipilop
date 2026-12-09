# SAC — Shopee Affiliate Corporation · Kiến trúc (Phase 1)

> AI Powered Affiliate Business – Smarter AI. Bigger Revenue.

Mục tiêu: một trung tâm điều hành chạy trên PC Windows của chủ (sau này lên VPS), điều khiển một dây chuyền affiliate Shopee **thật**: tìm sản phẩm → tạo link có theo dõi → làm video → chủ duyệt → đăng → đo đơn/hoa hồng thật → tối ưu.

## 1. Nguyên tắc bắt buộc

1. **Không dữ liệu giả trên màn hình thật.** Mọi bản ghi có cột `source`: `SHOPEE_API`, `MANUAL`, `SIMULATED`. Dữ liệu `SIMULATED` luôn hiện nhãn "Dữ liệu giả lập" và bị loại khỏi tổng doanh thu/hoa hồng thật.
2. **Shopee chỉ qua kênh hợp lệ:** Shopee Affiliate Open API (AppID + khóa do Shopee cấp) hoặc file CSV xuất từ trang affiliate. Không scrape vượt chống bot, không click/mua bằng bot, không cookie dropping (điều khoản 08/07/2026, mục 1.5, 3.25).
3. **Con người duyệt trước khi đăng.** Không có agent nào tự đăng khi chưa có `approvedAt`.
4. **Rẻ token:** LLM gọi qua một cổng chuẩn OpenAI (`LLM_BASE_URL`). Mặc định trỏ về FreeLLMAPI local (`http://localhost:3008/v1`), đổi sang OpenAI chỉ bằng biến môi trường. Mọi lần gọi ghi vào `ApiUsage` để Finance tính chi phí.
5. **"Phòng ban" và "nhân viên AI" là lớp quản lý trên các job thật.** Mỗi AI Employee = một cấu hình (vai trò, prompt, công cụ, lịch chạy) gắn với một loại job trong hàng đợi. Không có nhân viên nào chỉ để trang trí.

## 2. Sơ đồ tổng thể

```
                   ┌──────────────────────── Next.js (apps/web) ────────────────────────┐
 Chủ (CEO người) → │ Command Center · CEO Office · Departments · AI Employees · Products  │
                   │ Campaigns · Content Studio · Social · Automation · Analytics · Finance│
                   └──────────────┬─────────────────────────────────────▲────────────────┘
                                  │ REST /api/*  (auth: Admin/Manager/Employee)
                   ┌──────────────▼─────────────────────────────────────┴────────────────┐
                   │ API (Next.js route handlers, Node)  ── Prisma ──► PostgreSQL        │
                   │   enqueue job ─► Redis (BullMQ)                                     │
                   └──────────────┬──────────────────────────────────────────────────────┘
                                  │
        ┌─────────────────────────▼─────────────────────────┐      ┌─────────────────┐
        │ Worker (apps/worker, Node)  = các AI Employee     │◄────►│ n8n (lịch, webhook,│
        │  product.discover   → Shopee Open API             │      │  Telegram, FB)   │
        │  product.score      → luật + LLM                  │      └─────────────────┘
        │  link.generate      → Shopee generateShortLink    │
        │  content.script     → LLM (FreeLLMAPI/OpenAI)     │
        │  video.render       → Remotion + character-engine │
        │  voice.tts          → Kokoro/Piper (local)        │
        │  social.publish     → FB Graph API / YouTube API  │
        │  report.sync        → Shopee conversionReport     │
        │  finance.rollup     → Revenue/Expense/ROI         │
        └───────────────────────────────────────────────────┘
```

## 3. Ánh xạ 8 phòng ban → job thật

| Phòng ban | AI Manager (vai trò) | Job do phòng này chạy | Dữ liệu chính |
| --- | --- | --- | --- |
| 01 CEO Office | AI CEO | `ceo.daily_brief`: đọc KPI các phòng, đề xuất phân bổ, gửi báo cáo cho chủ | Kpi, Task, ActivityLog |
| 02 Product Research | Product Hunter | `product.discover`, `product.score` | Product, ProductSnapshot |
| 03 Market Analysis | Market Analyst | `market.niche_report`: gom xu hướng theo ngành từ dữ liệu sản phẩm + báo cáo đơn | Niche, Product |
| 04 Affiliate Marketing | Affiliate Manager | `link.generate` (subId = campaign/channel/content), quản lý Campaign | AffiliateLink, Campaign |
| 05 Content Production | Content Director | `content.script`, `voice.tts`, `video.render`, `thumbnail.render` | Content, Video |
| 06 Social Media | Social Manager | `social.publish` (sau duyệt), `social.stats_sync` | SocialAccount, Post |
| 07 Sales & Conversion | Sales Manager | `sales.ab_review`: so sánh biến thể theo click→đơn, đề xuất CTA | ClickStat, Order |
| 08 Finance & Analytics | AI CFO | `report.sync`, `finance.rollup` (doanh thu, chi phí API, ROI) | Commission, Expense, ApiUsage |

Giao việc giữa phòng ban = bảng `Task` (fromDepartment → toDepartment, có `jobType` để worker thực thi khi giao cho AI).

## 4. Quy trình tự động (workflow mặc định)

Product Discovery → Market Analysis → Product Selection → Affiliate Link Generation → Content Creation → Video Production → **Human Approval** → Social Publishing → Performance Tracking → Optimization → Financial Reporting.

- Lưu dạng `AutomationWorkflow` (danh sách bước JSON) + `WorkflowRun` (mỗi lần chạy).
- n8n giữ phần lịch và tích hợp ngoài (cron 07:00 discover, 21:00 report, Telegram, webhook duyệt). n8n gọi `POST /api/automation/trigger` của SAC; SAC tự giữ logic để không phụ thuộc n8n.

## 5. Kênh đăng thực tế

| Kênh | Cách đăng | Ghi chú |
| --- | --- | --- |
| Shopee Video | Chủ đăng tay bằng app, SAC chuẩn bị file + caption + sản phẩm cần gắn | Không có API đăng; cần ≥5 video/30 ngày, video gốc không watermark |
| Facebook Page | Graph API sau khi duyệt | Tối đa 2–3 bài/ngày/page |
| YouTube | YouTube Data API (hoặc Composio) | Link trong mô tả Shorts không bấm được |
| TikTok | Xuất file, đăng tay | Link ngoài hạn chế |

## 6. Công nghệ

- Monorepo `sac/`: `apps/web` (Next.js 15, TypeScript, Tailwind, shadcn/ui, Framer Motion, Recharts), `apps/worker` (Node, BullMQ), `packages/db` (Prisma), `packages/shopee` (client Open API, ký SHA256), `packages/llm` (client chuẩn OpenAI).
- Hạ tầng local: `docker-compose.yml` gồm Postgres 16, Redis 7, n8n. Remotion/Kokoro chạy trực tiếp trên PC.
- Auth: Auth.js (credentials), vai trò `ADMIN | MANAGER | EMPLOYEE`. API key bên thứ ba lưu mã hóa AES-GCM bằng `SAC_SECRET` trong bảng `ApiKey`, không bao giờ trả về client.

## 7. Shopee Affiliate Open API (packages/shopee)

- Endpoint GraphQL của khu vực VN (lấy chính xác từ trang Open API trong tài khoản affiliate).
- Header ký: `SHA256 Credential={AppId}, Timestamp={ts}, Signature=sha256(AppId+ts+payload+Secret)`.
- Truy vấn dùng: `productOfferV2` (sản phẩm + tỷ lệ hoa hồng), `generateShortLink` (có `subIds`), `conversionReport` / `validatedReport` (đơn và hoa hồng).
- Nếu chưa được cấp API: nhập CSV báo cáo từ trang affiliate (`source = MANUAL`).

## 8. Các phase

| Phase | Nội dung | Kết quả kiểm chứng |
| --- | --- | --- |
| 1 | Kiến trúc + schema DB (file này, `prisma/schema.prisma`) | Review |
| 2 | Khung web + Command Center + sidebar, đọc dữ liệu thật từ DB | Chạy `npm run dev`, DB rỗng hiện 0 chứ không hiện số giả |
| 3–4 | CRUD phòng ban, AI Employee, Task | Tạo/giao/tạm dừng được |
| 5 | Backend REST + worker + hàng đợi | Job chạy và ghi ActivityLog |
| 6 | Agent thật: script, TTS, render video | Ra file MP4 9:16 |
| 7 | n8n lịch + Telegram + webhook duyệt | Báo cáo tự gửi 21:00 |
| 8 | Shopee Open API / CSV | Link có subId, đơn thật hiện trên dashboard |
| 9 | Kiểm thử, đóng gói chạy 1 lệnh trên Windows | `start-sac.bat` |

Thứ tự đề xuất để ra tiền sớm: 1 → 5 (lõi) → 8 → 6 → 2 → 7 → 3–4 → 9. Giao diện đầy đủ làm sau khi dây chuyền đã ra link và video thật.
