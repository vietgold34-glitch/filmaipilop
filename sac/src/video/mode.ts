/**
 * Chế độ video (CEO chọn theo từng kịch bản, mặc định VIDEO_MODE trong .env):
 *  - hook: tiết kiệm, chỉ cảnh hook là clip AI (khung hình AI cho AI_KEYFRAMES cảnh đầu), còn lại Remotion.
 *  - half: 50/50, xen kẽ cảnh 1, 3, 5... là clip AI; cảnh còn lại Remotion.
 *  - full: 100% cảnh là clip AI chuyển động.
 * Trần chi phí/ngày vẫn áp dụng cho mọi chế độ.
 */
import { costs } from "./aiScene.js";

export type VideoMode = "hook" | "half" | "full";
export const MODES: VideoMode[] = ["hook", "half", "full"];
export const MODE_VI: Record<VideoMode, string> = { hook: "Tiết kiệm (1 clip hook)", half: "50/50", full: "100% chuyển động" };
export const asMode = (m?: string | null): VideoMode => (MODES.includes(m as VideoMode) ? (m as VideoMode) : MODES.includes(process.env.VIDEO_MODE as VideoMode) ? (process.env.VIDEO_MODE as VideoMode) : "hook");

/** Cảnh nào được làm khung hình AI / clip AI (chỉ số từ 0). */
export function aiScenes(mode: VideoMode, n: number) {
  const all = [...Array(n).keys()];
  if (mode === "full") return { keyframes: all, clips: all };
  if (mode === "half") { const odd = all.filter((i) => i % 2 === 0); return { keyframes: odd, clips: odd }; }
  return { keyframes: all.slice(0, Number(process.env.AI_KEYFRAMES ?? 2)), clips: all.slice(0, Number(process.env.AI_CLIPS ?? 1)) };
}

export function estimateVnd(mode: VideoMode, n: number) {
  const s = aiScenes(mode, n), r = Number(process.env.USD_VND ?? 26000);
  const images = Math.round(s.keyframes.length * costs.image * r), clips = Math.round(s.clips.length * costs.videoPerSec * 5 * r);
  return { mode, label: MODE_VI[mode], keyframes: s.keyframes.length, clips: s.clips.length, imagesVnd: images, clipsVnd: clips, totalVnd: images + clips };
}
