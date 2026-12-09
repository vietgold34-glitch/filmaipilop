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

## Thêm sản phẩm bằng link Shopee

Trang **Product Database** có ô dán link (shopee.vn/...-i.123.456, shopee.vn/product/123/456, hoặc link rút gọn s.shopee.vn). Có Shopee API: tự lấy tên, giá, ảnh, hoa hồng, sao, lượt bán, loại shop. Chưa có API hoặc sản phẩm không có hoa hồng: mở "Điền tay" (tên, giá, hoa hồng %, link ảnh, sao, đã bán). Bấm **Thêm & viết kịch bản** là có kịch bản 60s chờ duyệt ở Content Studio. CLI: `npm run sac -- add-url <link>`.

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

## Dashboard (Command Center)

`start-sac.bat` mở luôn http://localhost:3100 (chạy riêng: `npm run web`). 12 mục theo sidebar SAC: Command Center (hoa hồng, đơn, lãi, chi phí, biểu đồ theo ngày), CEO Office (giao nhiệm vụ cho phòng ban, nhiệm vụ có job thì worker chạy ngay), Departments và AI Employees (tạo, kích hoạt, tạm dừng), Product Database, Content Studio (duyệt kịch bản, xem video, đăng Facebook, đánh dấu đã đăng Shopee Video), Automation Center (chạy job, nhật ký), Analytics, Finance, Settings.

Số trên dashboard chỉ lấy từ đơn thật (`SHOPEE_API`, `MANUAL`); dữ liệu `SIMULATED` bị loại và có nhãn. Dashboard chỉ mở trên máy này (127.0.0.1). Muốn mở cho máy khác trong mạng: `SAC_HOST=0.0.0.0` và đặt `SAC_ADMIN_TOKEN`, rồi vào `http://<ip>:3100/?token=<token>`.

## Tự đăng Facebook Page

Điền `FB_PAGE_ID` và `FB_PAGE_TOKEN` (Page access token dài hạn, quyền `pages_manage_posts`, `pages_read_engagement`, lấy ở developers.facebook.com > Graph API Explorer). Trong Content Studio bấm "Đăng Facebook": video được tải lên Page kèm caption, link tiếp thị (ghi rõ là link tiếp thị liên kết) và bình luận link. Giới hạn 3 bài/ngày/Page, không đăng lại cùng nội dung, không đăng nội dung chưa duyệt.

## Video 9:16 (phase 6)

Sau khi duyệt, `npm run sac -- run video.render` tạo cho mỗi kịch bản: `output/videos/<id>.mp4` (1080×1920, ảnh sản phẩm, hook 3 giây đầu, giá/sao/lượt bán, phụ đề, nút kêu gọi) và `<id>.txt` (caption, hashtag, link, tên sản phẩm cần gắn giỏ). Video không có watermark nên đăng được Shopee Video.

**Kịch bản viral 60 giây + CEO duyệt:** LLM viết 8-10 cảnh; cảnh 1 luôn là HOOK (≤ 12 từ, 3 giây đầu, chữ lớn), cảnh cuối luôn là CTA (kêu gọi bấm giỏ hàng, nút nhấp nháy), sau đó 3 giây khung giá + uy tín + nút mua. Mỗi cảnh có lời đọc, bối cảnh, góc máy, hành động, chuyển động. Trong Content Studio, sau khi duyệt kịch bản, CEO chọn:

- **Duyệt tạo hình ảnh** (trả phí, ~1.000đ/cảnh) → xem khung hình từng cảnh → **Duyệt tạo video** (~9.100đ/cảnh).
- Hoặc không trả phí: **Copy ảnh / Copy video** từng cảnh hoặc **Sao chép toàn bộ cho Google Flow**, làm trong Flow, rồi **Tải clip** về đúng cảnh.
- **Ghép video 60s**: giọng đọc từng cảnh + clip (hoặc khung hình, hoặc ảnh sản phẩm nếu cảnh đó chưa có) + phụ đề + nhãn AI.

**Agent Video Director (AI, trả phí qua fal.ai):** điền `FAL_KEY` (cần nạp credit) thì video mở đầu bằng các cảnh người dẫn cầm sản phẩm thật. Quy trình:

1. **Nhân vật** cố định: tạo 1 lần (`npm run sac -- character create host "nữ 25 tuổi, tóc buộc, áo sơ mi trắng"` hoặc nút trong Content Studio), dùng lại cho mọi video để giữ cùng gương mặt.
2. **Lên cảnh quay** (miễn phí, LLM): mỗi cảnh có bối cảnh, góc máy, đồ vật xung quanh, hành động, chuyển động (`AI_SHOTS`, mặc định 2).
3. **Khung hình**: ghép ảnh nhân vật + ảnh sản phẩm Shopee vào từng cảnh (nano-banana), xem trước trên dashboard, tạo lại nếu chưa ưng.
4. **Video**: mỗi khung hình thành clip 5 giây (Kling 2.5), ghép với giọng đọc, phụ đề, thẻ uy tín.

Giá ngày 09/12/2026: nhân vật ~1.000đ (1 lần), mỗi cảnh ~1.000đ khung hình + ~9.100đ video. Video 2 cảnh ≈ 20.000đ, 1 cảnh ≈ 10.000đ. Tất cả tự ghi vào Chi phí. Các cảnh AI luôn có nhãn "Hình minh họa bằng AI"; khi đăng hãy bật nhãn nội dung AI của nền tảng. Kịch bản không được nói "tôi đã dùng": dẫn chứng bằng số sao, lượt bán, loại shop. Cuối video có thẻ uy tín (sao, đã bán, Shopee Mall/Yêu thích, giao và đổi trả qua Shopee), không ghi thời gian giao cụ thể.

Giọng đọc miễn phí bằng Piper (Kokoro không có tiếng Việt):

```bat
pip install piper-tts
mkdir voices
:: tải vi_VN-vais1000-medium.onnx và .onnx.json từ huggingface.co/rhasspy/piper-voices (thư mục vi/vi_VN/vais1000/medium) vào sac\voices
```

Dùng giọng khác: đặt `TTS_CMD` trong `.env`, lệnh nhận chữ qua stdin và ghi WAV vào `{out}`. `TTS_CMD=none` để render không giọng.

## Lịch tự động (worker)

| Giờ (VN) | Job | Phòng ban |
| --- | --- | --- |
| 07:00 | `pipeline.morning`: tìm sản phẩm, chấm điểm, viết kịch bản | Product, Content |
| 21:00 | `pipeline.evening`: kéo đơn/hoa hồng 7 ngày, tính doanh thu theo ngày | Finance |

Tạm dừng một nhân viên AI = đặt `status = PAUSED` trong bảng `AiEmployee`; worker sẽ bỏ qua job của họ. n8n (http://localhost:5678) có thể gọi `npm run sac -- enqueue <job>` hoặc API ở phase sau.

## Kiểm thử

`npm test` (chữ ký API, chấm điểm, subId, CSV, JSON LLM) và `npm run typecheck`.
