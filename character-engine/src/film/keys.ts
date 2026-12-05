import { clamp, ease } from '../engine/math';
import type { Key } from './types';

/** Nội suy giá trị khoá hình tại thời điểm t (giây trong shot). */
export function keyAt(k: Key | undefined, t: number, def = 0): number {
  if (k === undefined) return def;
  if (typeof k === 'number') return k;
  if (!k.length) return def;
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    const [t1, v1, e] = k[i];
    if (t <= t1) {
      const [t0, v0] = k[i - 1];
      const p = t1 === t0 ? 1 : clamp((t - t0) / (t1 - t0));
      return v0 + (v1 - v0) * ease(e ?? 'power2.inOut')(p);
    }
  }
  return k[k.length - 1][1];
}

/** Số giả ngẫu nhiên tất định theo hạt giống. */
export function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
