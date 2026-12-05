#!/usr/bin/env bash
# Dựng trọn Short: ./shorts/dye-pack/run.sh [thư mục giọng: voices-gemini | voices-kokoro] [out.mp4]
set -euo pipefail
cd "$(dirname "$0")"
VOICES=${1:-voices-gemini}; OUT=${2:-../../out/why-banks-make-money-explode.mp4}
python3 timing.py "$VOICES"
(cd ../.. && npm run -s lipsync -- shorts/dye-pack/narration.wav shorts/dye-pack/lips.json 0 && npx tsx shorts/dye-pack/build.ts)
python3 mix.py
(cd ../.. && npm run -s film -- shorts/dye-pack/film.json out/dye-pack-video.mp4)
ffmpeg -v error -y -i ../../out/dye-pack-video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -af loudnorm=I=-14:TP=-1.5:LRA=11 -shortest "$OUT"
echo "→ $OUT"
