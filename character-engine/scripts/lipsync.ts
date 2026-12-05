/**
 * Tạo dữ liệu lip-sync từ file âm thanh bằng FFmpeg (giải mã → PCM mono 16 kHz) + bộ phân tích của engine.
 * npm run lipsync -- <audio.wav|mp3> [out.json] [offset giây]
 * Kết quả dán vào "lipsync" của một actor trong kịch bản JSON.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { analyzeSamples } from '../src/engine/lipsync/analyze';

export function decodeAudio(file: string, sampleRate = 16000): Float32Array {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(sampleRate), '-f', 'f32le', '-'], {
    maxBuffer: 1 << 30,
  });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

const [src, out, offset = '0'] = process.argv.slice(2);
if (!src) {
  console.error('Dùng: npm run lipsync -- <audio> [out.json] [offset]');
  process.exit(1);
}
const samples = decodeAudio(src);
const data = analyzeSamples(samples, 16000, 30, Number(offset));
const json = JSON.stringify(data);
if (out) writeFileSync(out, json);
else console.log(json);
const dur = samples.length / 16000;
const counts: Record<string, number> = {};
for (const c of data.cues) counts[c.value] = (counts[c.value] ?? 0) + 1;
console.error(`Âm thanh ${dur.toFixed(2)}s → ${data.cues.length} cue hình miệng`, counts);
