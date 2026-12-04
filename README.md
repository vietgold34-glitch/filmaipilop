# Tổng quan mã nguồn trong dự án filmaipilop

Cả hai bộ mã đã được giải nén vào `/mnt/project-files/code/`. Chưa chạy script nào của chúng.

| Thư mục | Là gì | Dung lượng |
|---|---|---|
| `lemo-opuscar-main/` | Thư viện 99 phong cách làm phim bằng code cho agent (Claude Code) | ~152 MB, ~3.950 file |
| `ai-agents-skills-master/` | Bộ 40 skill cho agent AI của Yuval Avidani (yuv.ai), thiên về video, deck, landing page | ~143 MB, ~950 file |

---

## 1. Lemo-Opuscar (lemomo-ai/lemo-opuscar, bản 2.0.0)

**Làm gì:** Bạn chọn một phong cách (màu nước, ukiyo-e, neon, ảnh vệ tinh, tháo rời sản phẩm…), nói chủ đề, và agent tự đạo diễn, vẽ, soạn nhạc, lồng tiếng và ghép thành phim. Mọi khung hình được vẽ bằng code (canvas/WebGL qua trình duyệt headless), không dùng AI tạo video hay footage có sẵn. Một phim mất khoảng 30–60 phút của agent.

**Cấu trúc chính**
- `styles/<tên>/STYLE.md`: 101 thư mục phong cách, mỗi cái có prompt và phim demo.
- `DIRECTOR.md` (cách đạo diễn), `TECHNIQUE.md` (cách dựng), `AGENTS.md` / `CLAUDE.md` (quy trình cho agent).
- `core/`: bộ công cụ chung: render từng khung (`core/render/*.mjs`, Playwright), âm thanh (`core/audio`), TTS (`core/tts`, Kokoro offline, edge-tts), font, three.js.
- `plugin/skills/lemo-opuscar/`: skill cho Claude Code.

**Công nghệ:** Node 20+ (playwright-core, three), Python 3.11+ (numpy, scipy, soundfile, pillow…), ffmpeg 7+ (Ubuntu 24.04 có ffmpeg 6.1, quá cũ). Tuỳ chọn: gói giọng nói (kokoro-onnx, faster-whisper), gói nhạc (numba). 3 phong cách cần thêm công cụ tạo ảnh.

**Cách chạy**
- Cách 1 (khuyên dùng), cài skill:
  `claude plugin marketplace add lemomo-ai/lemo-opuscar` rồi `claude plugin install lemo-opuscar@lemolab`
- Cách 2, từ thư mục mã này: mở `claude` trong `lemo-opuscar-main/`, chạy một lần `sh plugin/skills/lemo-opuscar/scripts/setup.sh deps` rồi yêu cầu, ví dụ: "Make a 45-second film in the watercolor style about …". Phim nằm trong `films/<tên>/`.
- Gợi ý: đặt `/effort high`.

**Giấy phép:** Code là MIT. Tài liệu (.md, prompt phong cách) là CC BY-NC 4.0: dùng để làm phim (kể cả phim thương mại, phim cho khách) thì được, phim làm ra là của bạn. Nhưng bán lại hoặc đưa tài liệu vào một sản phẩm/dịch vụ thương mại thì cần giấy phép thương mại từ LemoLab.

---

## 2. AI Agents Skills (hoodini/ai-agents-skills)

**Làm gì:** Bộ 40 skill dạng `skills/<tên>/SKILL.md`. Phần lõi là "kim tự tháp" sáng tạo YUV.AI: `yuv-pilot` (điều phối, đoán ý rồi chuyển skill) → `director` (đạo diễn phim, viết kịch bản), `yuv-viral-video`, `video-edit`, `yuv-decks`, `video-to-landing-page`, `parallax-landing-page`, `nano-banana-pro` (tạo ảnh AI), `mermaid-diagrams`… Ngoài ra còn các skill kỹ thuật: aws-*, cloudflare, vercel, railway, mongodb, langchain, fal-ai, figma, meta-ads, owasp-security, local-llm-router…

**Công nghệ:** chủ yếu là hướng dẫn Markdown cho agent; khi chạy cần ffmpeg, Node, Python/uv, faster-whisper, hyperframes CLI, và một số API key (ElevenLabs, Gemini cho ảnh…).

**Cách chạy:** copy các thư mục skill cần dùng vào `~/.claude/skills/`. `install.sh` cài tất cả nhưng nó tải thêm mã từ nhiều nơi (uv, browser-use/video-use, repo hyperframes), nên nên đọc trước khi chạy. Lưu ý `yuv-design-system` nằm ở repo riêng tư, không có trong gói này.

**Giấy phép:** MIT.

**Cần lưu ý:** `.claude/settings.local.json` là cấu hình cá nhân của tác giả, cho phép sẵn `git push`, `gh pr create`… Đừng copy file này vào dự án của bạn.

---

## Hai bộ này bổ sung cho nhau thế nào

- Lemo-Opuscar: làm phim hoàn toàn bằng code, chất lượng hình ảnh theo phong cách, không tốn tiền API tạo video.
- ai-agents-skills: quy trình đạo diễn, video ngắn viral, cắt dựng video có sẵn, tạo ảnh AI, landing page.
- Hướng ghép hợp lý cho filmaipilop: dùng `director` để viết kịch bản, Lemo-Opuscar để dựng phim theo phong cách, `video-edit` / `yuv-viral-video` để cắt bản ngắn cho mạng xã hội.
