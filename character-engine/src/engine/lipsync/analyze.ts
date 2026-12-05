/**
 * Lip-sync từ âm thanh (không cần mạng, không cần mô hình AI).
 * Mỗi khung hình: đo năng lượng (RMS), tỉ lệ năng lượng tần số cao (âm xì/răng) và tỉ lệ qua điểm 0,
 * rồi ánh xạ sang bộ hình miệng chuẩn Rhubarb (A..H, X). Chạy được trong trình duyệt (Web Audio) và Node (FFmpeg).
 * Muốn chính xác theo âm vị hơn: chạy Rhubarb Lip Sync bên ngoài rồi nhập bằng fromRhubarb().
 */
import type { LipsyncData, MouthCue, Viseme } from '../types';
import { clamp } from '../math';

export interface FrameFeature {
  rms: number;
  open: number;
  hf: number;
  zcr: number;
}

export function frameFeatures(samples: Float32Array, sampleRate: number, fps = 30): FrameFeature[] {
  const hop = sampleRate / fps;
  const win = Math.round(hop * 1.5);
  const n = Math.ceil(samples.length / hop);
  const out: FrameFeature[] = [];
  for (let f = 0; f < n; f++) {
    const c = Math.round(f * hop + hop / 2);
    const a = Math.max(1, c - (win >> 1));
    const b = Math.min(samples.length, c + (win >> 1));
    let e = 0,
      eh = 0,
      z = 0;
    for (let i = a; i < b; i++) {
      const s = samples[i];
      e += s * s;
      const d = s - samples[i - 1]; // vi phân bậc 1 ≈ lọc thông cao
      eh += d * d;
      if ((s >= 0) !== (samples[i - 1] >= 0)) z++;
    }
    const len = Math.max(1, b - a);
    const rms = Math.sqrt(e / len);
    out.push({ rms, open: 0, hf: e > 1e-9 ? eh / (e * 4) : 0, zcr: z / len });
  }
  // chuẩn hoá theo phân vị 95 để không phụ thuộc âm lượng file
  const sorted = out.map((x) => x.rms).sort((p, q) => p - q);
  const ref = sorted[Math.floor(sorted.length * 0.95)] || 1;
  const gate = ref * 0.12;
  let env = 0;
  for (const fr of out) {
    const target = fr.rms < gate ? 0 : clamp((fr.rms - gate) / (ref - gate));
    env = target > env ? env + (target - env) * 0.75 : env + (target - env) * 0.45; // tấn công nhanh, nhả chậm
    fr.open = env;
  }
  return out;
}

export function classify(f: FrameFeature, recentSpeech: boolean): Viseme {
  if (f.open < 0.1) return recentSpeech ? 'A' : 'X';
  if (f.hf > 0.42 || f.zcr > 0.28) return f.open > 0.55 ? 'C' : 'B';
  if (f.open > 0.72) return 'D';
  if (f.open > 0.42) return f.hf < 0.1 ? 'E' : 'C';
  if (f.hf < 0.06) return 'F';
  return 'B';
}

export function analyzeSamples(samples: Float32Array, sampleRate: number, fps = 30, offset = 0): LipsyncData {
  const feats = frameFeatures(samples, sampleRate, fps);
  const vis: Viseme[] = [];
  let lastSpeech = -999;
  feats.forEach((f, i) => {
    if (f.open >= 0.1) lastSpeech = i;
    vis.push(classify(f, i - lastSpeech < fps * 0.3));
  });
  // giữ mỗi hình miệng tối thiểu 2 khung để tránh giật
  for (let i = 1; i < vis.length - 1; i++) {
    if (vis[i] !== vis[i - 1] && vis[i] !== vis[i + 1]) vis[i] = vis[i - 1];
  }
  return { offset, cues: toCues(vis, fps) };
}

export function toCues(vis: Viseme[], fps: number): MouthCue[] {
  const cues: MouthCue[] = [];
  vis.forEach((v, i) => {
    const last = cues[cues.length - 1];
    if (last && last.value === v) last.end = round((i + 1) / fps);
    else cues.push({ start: round(i / fps), end: round((i + 1) / fps), value: v });
  });
  return cues;
}
const round = (v: number) => Math.round(v * 1000) / 1000;

/** Nhập JSON xuất từ Rhubarb Lip Sync (`rhubarb -f json`). */
export function fromRhubarb(json: { mouthCues: MouthCue[] }, offset = 0): LipsyncData {
  return { offset, cues: json.mouthCues.map((c) => ({ start: c.start, end: c.end, value: c.value })) };
}

/** Tra hình miệng tại thời điểm t (giây, tính từ đầu cảnh). */
export function visemeAt(data: LipsyncData | undefined, t: number): Viseme | null {
  if (!data || !data.cues.length) return null;
  const lt = t - data.offset;
  const cues = data.cues;
  if (lt < cues[0].start || lt >= cues[cues.length - 1].end) return null;
  let lo = 0,
    hi = cues.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (lt < cues[m].start) hi = m - 1;
    else if (lt >= cues[m].end) lo = m + 1;
    else return cues[m].value;
  }
  return null;
}

/** Miệng giả lập khi chưa có audio (xem trước hành động "nói" trong Studio). */
export function proceduralViseme(t: number): Viseme {
  const seq: Viseme[] = ['B', 'C', 'D', 'B', 'E', 'A', 'C', 'F', 'B', 'D', 'A', 'G', 'C', 'H'];
  const i = Math.floor(t * 9);
  const pause = Math.sin(t * 1.7) > 0.85;
  return pause ? 'A' : seq[i % seq.length];
}
