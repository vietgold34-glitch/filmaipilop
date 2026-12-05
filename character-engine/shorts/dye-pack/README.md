# Why Banks Make Money Explode (Short 9:16, 1080×1920, 30 fps)

Kịch bản của Viet (lines.txt, 18 câu, giữ nguyên chữ) dựng bằng Character Engine + lớp **film** (nhiều shot).

| Shot | Câu | Nhân vật |
|---|---|---|
| 0 (0.2s) | thumbnail: "WHY BANKS MAKE MONEY EXPLODE" | Slick bị nhuộm đỏ |
| 1–3 | cướp xong, ăn mừng, "one thing he doesn't know" | Slick |
| 4 | cận miệng túi, một cọc phát sáng | – |
| 5 | "secret weapon called a dye pack" | Kit (lip-sync lời dẫn) |
| 6 | hai cọc giống hệt, x-quang lộ lõi | – |
| 7 | giao dịch viên thả gói mực vào túi | Bà Nana, Slick |
| 8–13 | chạy, "But then...", BANG, khói đỏ, nhuộm đỏ, kinh hãi | Slick |
| 14 | đống tiền thành chứng cứ | Slick |
| 15 | cảnh sát nhận ra tiền bị cướp | Sarge |
| 16 | "The funniest part?" | Kit |
| 17 | ngân hàng không cần đuổi | Bà Nana |
| 18 | tự mang chứng cứ tới xe cảnh sát | Slick, Sarge |

```bash
GEMINI_API_KEY=... python3 shorts/dye-pack/tts_gemini.py Puck voices-gemini   # chạy trong shorts/dye-pack
./shorts/dye-pack/run.sh voices-gemini out/why-banks-make-money-explode.mp4
```

`timing.py` ghép câu + khoảng nghỉ → `narration.wav`, `timing.json` (mốc từng từ ước lượng theo độ dài chữ).
`build.ts` sinh `film.json` từ mốc câu/từ; `mix.py` tạo nhạc nền + SFX tự sinh và trộn với lời dẫn (ducking).
