# Character Engine + Character Studio

Engine nhân vật hoạt hình 2D bằng code cho YouTube Shorts (lịch sử, phát minh, sự thật kỳ lạ).
TypeScript · React · SVG · GSAP · Remotion · FFmpeg. Video 1080×1920, 30 FPS.

**Giai đoạn 1 (bản này):** kiến trúc, project, Hero **C01 · Kit** hoàn chỉnh, Character Studio.
**Giai đoạn 2:** 9 nhân vật còn lại (đã đặt chỗ trong `src/characters/roster.ts`), sau khi duyệt Kit.

## Chạy thử

```bash
cd character-engine
npm install
npm run studio          # mở http://localhost:5173 — Character Studio
npm test                # 16 test: khớp xương, timeline, JSON, nhận diện, lip-sync, SVG
npm run render -- examples/hero-showcase.json out/kit-showcase.mp4
npm run lipsync -- voice.mp3 out/voice-lips.json 0.3   # audio → hình miệng (FFmpeg)
npm run remotion        # (tuỳ chọn) Remotion Studio chính chủ
```

Máy không có Chrome: đặt `BROWSER_EXECUTABLE=/đường/dẫn/chrome-headless-shell` hoặc để Remotion tự tải.

## Kiến trúc

```
JSON kịch bản ──► script.ts (zod, strict) ──► timeline.ts (hàm thuần theo t)
                                                │  actions/   → Pose (góc khớp)
                                                │  expressions→ tham số mặt
                                                │  lipsync/   → viseme
                                                ▼
                                    ActorState[] tại khung hình
                                                ▼
                         render/ (React SVG, bộ phận tách rời theo khớp)
                         ┌──────────────┴──────────────┐
                  Studio (Vite, GSAP ticker)     Remotion (useCurrentFrame → MP4)
```

Nguyên tắc chính:

1. **Một nguồn vẽ duy nhất.** `SceneView(scene, frame)` dùng chung cho preview, xuất PNG/SVG và render video → xem gì ra nấy.
2. **Tất định.** Mọi thứ là hàm thuần của thời gian (kể cả chớp mắt, khăn bay, easing GSAP qua `gsap.parseEase`) nên Remotion render song song nhiều luồng không lệch.
3. **Nhận diện bất biến.** Nhân vật chỉ được gọi bằng ID; định nghĩa bị `Object.freeze`; lược đồ JSON strict từ chối mọi khoá ngoại hình (`palette`, `color`…); dấu vân tay `kit@1#bc5bcabb` được test khoá lại — đổi ngoại hình bắt buộc tăng `version`.
4. **Dữ liệu hoá nhân vật.** Nhân vật mới = 1 file khai báo tỉ lệ + bảng màu + `look` (kiểu tóc, mũ, khăn, áo); bộ phận vẽ dùng chung.

### Thư mục

| Đường dẫn | Vai trò |
|---|---|
| `src/engine/types.ts` | Kiểu dữ liệu: Pose, Expression, CharacterDef, SceneScript |
| `src/engine/skeleton.ts` | 18 khớp, FK (vị trí thế giới), IK chỉ tay |
| `src/engine/actions/` | 11 hành động: đứng, đi, chạy, nhảy, nói, chỉ tay, cầm đồ, vẫy, reo hò, suy nghĩ, nhún vai + lớp tay chồng |
| `src/engine/expressions.ts` | 15 biểu cảm, nội suy mượt giữa các biểu cảm |
| `src/engine/lipsync/analyze.ts` | Audio → hình miệng chuẩn Rhubarb (A–H, X); nhập được JSON Rhubarb |
| `src/engine/script.ts` | Lược đồ JSON + kiểm tra lỗi tiếng Việt |
| `src/engine/timeline.ts` | Giải kịch bản tại thời điểm t, hoà trộn tư thế giữa các đoạn |
| `src/characters/` | Thư viện nhân vật (`kit.ts`), danh sách 10 slot, dấu vân tay |
| `src/render/` | React SVG: `CharacterSVG`, `parts/` (Head, Face, Limbs, Torso, Props), `Stage` |
| `src/studio/` | Character Studio (Vite) |
| `src/remotion/` | Composition `CharacterScene` cho Remotion |
| `scripts/` | `render.ts`, `lipsync.ts` (FFmpeg), `snapshot.tsx` (ảnh kiểm tra) |
| `examples/` | `hero-showcase.json`, `hero-talk.json` |

### Bộ phận SVG của Kit (mỗi cái là `<g id="kit-…">`)

`head, skull, hair, hair-tuft, goggles, ear, nose, face, eye-front, eye-back, brow-front, brow-back, mouth, neck, torso, jacket, shirt, strap, scarf, scarf-tail, arm-front/back, forearm-front/back, hand-front/back, leg-front/back, shin-front/back, foot-front/back, shadow`.
Cấu trúc `<g transform>` lồng nhau đúng chuỗi khớp, nên file SVG xuất ra mở bằng Illustrator/Figma vẫn giữ nguyên rig.

## Điều khiển bằng JSON

```json
{
  "version": 1, "width": 1080, "height": 1920, "fps": 30, "duration": 6,
  "background": "studio",
  "audio": { "src": "audio/line1.mp3", "offset": 0.3 },
  "caption": [{ "t": 0.3, "dur": 2, "text": "WHY?" }],
  "actors": [{
    "character": "kit",
    "start": { "x": 540, "y": 1560, "scale": 1.75, "facing": 1 },
    "track": [
      { "t": 0,   "dur": 2,   "action": "walk", "to": { "x": 820 }, "arms": "hold", "prop": "scroll" },
      { "t": 2,   "dur": 1.1, "action": "jump", "height": 260 },
      { "t": 3.1, "dur": 2.9, "action": "point", "target": { "x": 100, "y": 600 } }
    ],
    "expressions": [{ "t": 0, "name": "happy" }, { "t": 3.1, "name": "surprised", "blend": 0.2 }],
    "lipsync": { "offset": 0.3, "cues": [{ "start": 0, "end": 0.12, "value": "B" }] }
  }]
}
```

- `action`: `idle walk run jump talk point hold wave cheer think shrug`
- `arms` (chồng lên action): `none point hold wave` · `prop`: `lightbulb scroll magnifier wrench book coin`
- `expressions[].name`: `neutral happy laugh excited surprised shocked sad crying angry scared thinking confused smug determined sleepy`
- `lipsync`: tạo bằng `npm run lipsync`, nút tải audio trong Studio, hoặc Rhubarb (`fromRhubarb`).
- Đi/chạy: bước chân tính theo quãng đường thật nên không trượt chân.

## Character Studio

Danh sách nhân vật (10 slot) · khung preview 9:16 · bộ chọn biểu cảm / hành động / lớp tay / đồ vật / hướng / phông ·
tải audio để lip-sync · ô JSON (áp dụng + báo lỗi) · timeline có thanh hành động, mốc biểu cảm, dải hình miệng, tua từng khung ·
xuất PNG (1080×1920) / SVG · nút **Render video thử** (gọi Remotion trên máy chạy `npm run studio`, trả MP4).

## Lộ trình

- [x] Giai đoạn 1: kiến trúc, project, Hero Kit, Studio, render thử
- [ ] Giai đoạn 2: thêm kiểu tóc/mũ/áo vào thư viện bộ phận, dựng C02–C10, test nhận diện cho từng nhân vật
- [ ] Giai đoạn 3: nhiều nhân vật tương tác trong một cảnh, camera (zoom/pan), phông theo chủ đề, ghép vào pipeline Shorts
