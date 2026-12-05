import { gsap } from 'gsap';

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const DEG = Math.PI / 180;
export const deg = (rad: number) => rad / DEG;

/** Hàm easing lấy từ GSAP (thuần hàm, chạy được cả trong Remotion/Node nên kết quả khung hình là tất định). */
const easeCache = new Map<string, (p: number) => number>();
export function ease(name = 'power2.inOut'): (p: number) => number {
  let f = easeCache.get(name);
  if (!f) {
    f = (gsap.parseEase(name) as ((p: number) => number) | undefined) ?? ((p: number) => p);
    easeCache.set(name, f);
  }
  return f;
}

/** Nhiễu mượt tất định (cho chuyển động "sống": thở, lắc đầu nhẹ). */
export function wobble(t: number, seed = 0): number {
  return (
    Math.sin(t * 1.3 + seed * 1.7) * 0.5 +
    Math.sin(t * 2.1 + seed * 3.1) * 0.3 +
    Math.sin(t * 3.7 + seed * 5.3) * 0.2
  );
}

/** Băm chuỗi ổn định (FNV-1a) để tạo dấu vân tay nhận diện nhân vật. */
export function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(o[k])).join(',') + '}';
}
