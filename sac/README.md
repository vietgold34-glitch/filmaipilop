# SAC — Shopee Affiliate Corporation (lõi kiếm tiền)

Dây chuyền thật: tìm sản phẩm qua Shopee Affiliate Open API → chấm điểm → viết kịch bản bằng LLM miễn phí → **bạn duyệt** → tạo link có subId → kéo đơn và hoa hồng thật → tính lãi. Kiến trúc: [ARCHITECTURE.md](ARCHITECTURE.md).

Không có dữ liệu giả: database bắt đầu trống, mọi số đến từ Shopee API (`SHOPEE_API`) hoặc file CSV bạn tải về (`MANUAL`).

## Cài lần đầu (Windows)

Cần: Node 20+, Docker Desktop, FreeLLMAPI đang chạy ở cổng 3008 (hoặc bất kỳ API chuẩn OpenAI).

```bat
cd C:\Users\Admin\filmaipilop
git pull
cd sac
copy .env.example .env
notepad .env          :: điền SHOPEE_APP_ID, SHOPEE_SECRET (affiliate.shopee.vn > Open API)
start-sac.bat         :: bật Docker (Postgres, Redis, n8n), tạo bảng, 8 phòng ban, chạy worker
```

Kiểm tra `SHOPEE_ENDPOINT` trong `.env` khớp với địa chỉ ghi trên trang Open API của bạn.

## Dùng hằng ngày (mở cửa sổ khác, trong thư mục sac)

```bat
npm run sac -- niche add "gia dung" "binh giu nhiet,hop dung com,may xay mini"
npm run sac -- run pipeline.morning      :: tìm + chấm điểm + viết kịch bản ngay (bình thường worker tự chạy 07:00)
npm run sac -- products                  :: top sản phẩm, hoa hồng mỗi đơn
npm run sac -- queue                     :: kịch bản chờ duyệt
npm run sac -- approve <id> SHOPEE_VIDEO :: duyệt + lấy link có subId
npm run sac -- reject <id> lý do
npm run sac -- report                    :: 30 ngày: đơn, hoa hồng, chi phí, lãi (chỉ số thật)
```

Chưa có Open API: tải báo cáo đơn CSV ở affiliate.shopee.vn rồi `npm run sac -- import-csv bao-cao.csv`. Nếu báo lỗi thiếu cột, gửi dòng tiêu đề để sửa ánh xạ.

## Lịch tự động (worker)

| Giờ (VN) | Job | Phòng ban |
| --- | --- | --- |
| 07:00 | `pipeline.morning`: tìm sản phẩm, chấm điểm, viết kịch bản | Product, Content |
| 21:00 | `pipeline.evening`: kéo đơn/hoa hồng 7 ngày, tính doanh thu theo ngày | Finance |

Tạm dừng một nhân viên AI = đặt `status = PAUSED` trong bảng `AiEmployee`; worker sẽ bỏ qua job của họ. n8n (http://localhost:5678) có thể gọi `npm run sac -- enqueue <job>` hoặc API ở phase sau.

## Kiểm thử

`npm test` (chữ ký API, chấm điểm, subId, CSV, JSON LLM) và `npm run typecheck`.
