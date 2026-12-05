# Thử Blender: thế giới 3D "đồ chơi" + nhân vật 2D

Hướng lai: phông 3D dựng bằng Blender (phố mô hình, ánh nắng, xoá phông kiểu tilt-shift) + nhân vật 2D
xuất từ Character Engine thành chuỗi PNG nền trong suốt, gắn lên một tấm phẳng trong cảnh (có đổ bóng thật).

## Chạy

```bash
# 1) xuất sprite Kit (600x1000, 120 khung, nền trong suốt)
npx tsx scripts/frames.tsx blender/kit-sprite.json out/kit-sprite   (đã có sẵn bản xuất ở blender/sprites/kit)
# 2) dựng cảnh + render (Cycles; tự dùng GPU nếu có)
blender -b -P blender/toy_street.py -- --frames out/kit-sprite --out out/toy-street
#    thử nhanh 1 khung, nửa độ phân giải:
blender -b -P blender/toy_street.py -- --frames out/kit-sprite --out out/toy-street --scale 0.5 --still 40
# 3) ghép video
#    hoặc thêm --video để Blender tự xuất MP4
ffmpeg -framerate 30 -i out/toy-street/frame_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 out/toy-street.mp4
```

Windows: `"C:\Program Files\Blender Foundation\Blender 4.x\blender.exe" -b -P blender\toy_street.py -- --frames ...`.
Kết quả kèm file `toy_street.blend` để mở trong Blender chỉnh tiếp (đổi màu nhà, góc máy, ánh sáng).

Đã thử với Blender 5.3 (bản bpy). Trên CPU 4 nhân: khoảng 14 giây/khung ở 1080x1920.
