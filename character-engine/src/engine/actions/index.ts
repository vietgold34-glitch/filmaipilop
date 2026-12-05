/**
 * Thư viện hành động. Mỗi hành động là hàm thuần (thời gian, tham số) → Pose, nên có thể tua tới
 * bất kỳ khung hình nào (bắt buộc với Remotion) và dùng lại cho mọi nhân vật.
 */
import type { ActionId, ArmsOverlay, CharacterDef, Pose, Vec2 } from '../types';
import { clamp, ease, lerp, seg, wobble } from '../math';
import { aimArm } from '../skeleton';

export const REST: Pose = {
  rootX: 0,
  rootY: 0,
  squash: 0,
  lean: 0,
  headTilt: 0,
  thighBack: -3,
  kneeBack: 2,
  thighFront: 4,
  kneeFront: 2,
  shoulderBack: 6,
  elbowBack: 14,
  shoulderFront: 8,
  elbowFront: 16,
  handBack: 'open',
  handFront: 'open',
};

export interface ActionCtx {
  def: CharacterDef;
  /** giây kể từ đầu đoạn */
  t: number;
  dur: number;
  /** quãng đường đã đi trong đoạn (px không gian nhân vật) — để bước chân không trượt */
  dist: number;
  moving: boolean;
  /** mục tiêu chỉ tay trong không gian nhân vật (đã quy về facing +x) */
  target?: Vec2;
  height?: number;
  seed: number;
}

export interface ActionInfo {
  id: ActionId;
  label: string;
  /** độ dài mặc định (giây) */
  defaultDur: number;
  /** có di chuyển gốc khi có `to` không */
  locomotion: boolean;
  fn: (c: ActionCtx) => Pose;
}

const P = (o: Partial<Pose>): Pose => ({ ...REST, ...o });
const legLen = (d: CharacterDef) => d.proportions.thigh + d.proportions.shin;

/** Chiều dài 1 chu kỳ bước (2 bước) tương ứng biên độ đùi, để khớp tốc độ chân với tốc độ di chuyển. */
export function cycleLength(def: CharacterDef, run: boolean): number {
  const amp = (run ? 40 : 24) * (Math.PI / 180);
  return 4 * legLen(def) * Math.sin(amp) * (run ? 1.25 : 1);
}

function gait(c: ActionCtx, run: boolean): Pose {
  const phase = c.moving ? (c.dist / cycleLength(c.def, run)) * Math.PI * 2 : c.t * Math.PI * 2 * (run ? 2.6 : 1.7);
  const s = Math.sin(phase);
  const amp = run ? 40 : 24;
  const kneeAmp = run ? 88 : 42;
  const k = (ph: number) => (run ? 12 : 5) + kneeAmp * Math.max(0, Math.cos(ph));
  return P({
    thighFront: amp * s,
    kneeFront: k(phase),
    thighBack: -amp * s,
    kneeBack: k(phase + Math.PI),
    shoulderFront: -(run ? 48 : 22) * s + (run ? 12 : 0),
    elbowFront: (run ? 85 : 18) + (run ? 10 : 12) * Math.max(0, -s),
    shoulderBack: (run ? 48 : 22) * s + (run ? 12 : 0),
    elbowBack: (run ? 85 : 18) + (run ? 10 : 12) * Math.max(0, s),
    rootY: run ? -18 * Math.abs(Math.sin(phase)) : -7 * (0.5 + 0.5 * Math.cos(2 * phase)),
    lean: run ? 13 : 4 + 1.5 * Math.sin(2 * phase),
    headTilt: run ? -4 : 2 * Math.sin(2 * phase + 0.7),
    handFront: run ? 'fist' : 'open',
    handBack: run ? 'fist' : 'open',
  });
}

function idle(c: ActionCtx): Pose {
  const b = Math.sin(c.t * 2.2);
  return P({
    rootY: -2 * b,
    lean: 1.2 * wobble(c.t * 0.6, c.seed),
    headTilt: 3 * wobble(c.t * 0.5, c.seed + 2),
    shoulderFront: 8 + 2 * b,
    shoulderBack: 6 - 2 * b,
    elbowFront: 16 + 3 * b,
  });
}

function jump(c: ActionCtx): Pose {
  const u = clamp(c.t / c.dur);
  const h = c.height ?? legLen(c.def) * 1.1;
  const crouch = ease('power2.out')(seg(u, 0, 0.22)) * (1 - seg(u, 0.22, 0.3));
  const air = seg(u, 0.28, 0.8);
  const inAir = u > 0.28 && u < 0.8;
  const land = seg(u, 0.8, 0.88) * (1 - ease('power2.out')(seg(u, 0.88, 1)));
  const lift = inAir ? Math.sin(Math.PI * air) * h : 0;
  const stretch = seg(u, 0.24, 0.32) * (1 - seg(u, 0.36, 0.55));
  const tuck = inAir ? Math.sin(Math.PI * air) : 0;
  const bend = Math.max(crouch, land);
  return P({
    rootY: -lift + bend * 34,
    squash: bend * 0.7 - stretch * 0.6,
    thighFront: bend * 38 + tuck * 50,
    kneeFront: bend * 70 + tuck * 75,
    thighBack: bend * 30 + tuck * 20,
    kneeBack: bend * 70 + tuck * 90,
    lean: bend * 14 - stretch * 4,
    shoulderFront: lerp(-35 * crouch, 165, Math.max(stretch, tuck * 0.8)),
    shoulderBack: lerp(-30 * crouch, 150, Math.max(stretch, tuck * 0.8)),
    elbowFront: 20 + tuck * 20,
    elbowBack: 20 + tuck * 25,
    headTilt: bend * 8 - tuck * 6,
    handFront: inAir ? 'open' : 'fist',
    handBack: inAir ? 'open' : 'fist',
  });
}

function talk(c: ActionCtx): Pose {
  const base = idle(c);
  const g = wobble(c.t * 1.6, c.seed + 4);
  const beat = Math.max(0, Math.sin(c.t * 5.2)) * 0.6 + 0.4 * Math.max(0, Math.sin(c.t * 3.1 + 1));
  return {
    ...base,
    shoulderFront: 28 + 14 * g + 8 * beat,
    elbowFront: 70 + 22 * g,
    shoulderBack: 10 + 6 * wobble(c.t, c.seed + 9),
    elbowBack: 30 + 10 * beat,
    headTilt: base.headTilt + 4 * beat - 2,
    lean: base.lean + 2 * g,
    handFront: 'open',
  };
}

function wave(c: ActionCtx): Pose {
  const up = ease('back.out(2)')(seg(c.t, 0, 0.3));
  const base = idle(c);
  return { ...base, ...waveArm(c.t, up), headTilt: base.headTilt - 4 * up };
}
function waveArm(t: number, up: number): Partial<Pose> {
  return { shoulderFront: lerp(8, 100, up), elbowFront: lerp(16, 38 + 30 * Math.sin(t * 11), up), handFront: 'open' };
}

function point(c: ActionCtx): Pose {
  const base = idle(c);
  return { ...base, ...pointArm(c, base), lean: base.lean + 4, handBack: 'fist', shoulderBack: -8, elbowBack: 60 };
}
function pointArm(c: ActionCtx, base: Pose): Partial<Pose> {
  const up = ease('back.out(1.6)')(seg(c.t, 0, 0.35));
  const aim = c.target ? aimArm(c.def, base, 'Front', c.target) : { shoulder: 90, elbow: 4 };
  return {
    shoulderFront: lerp(base.shoulderFront, aim.shoulder + 2 * Math.sin(c.t * 3), up),
    elbowFront: lerp(base.elbowFront, aim.elbow, up),
    handFront: up > 0.4 ? 'point' : base.handFront,
  };
}

function hold(c: ActionCtx): Pose {
  const base = idle(c);
  return { ...base, ...holdArm(c.t) };
}
function holdArm(t: number): Partial<Pose> {
  return { shoulderFront: 34 + 2 * Math.sin(t * 2.2), elbowFront: 74, handFront: 'hold' };
}

function cheer(c: ActionCtx): Pose {
  const hop = Math.abs(Math.sin(c.t * Math.PI * 2.2));
  const up = ease('back.out(2)')(seg(c.t, 0, 0.25));
  return P({
    rootY: -hop * 26 * up,
    squash: (0.2 - hop * 0.4) * up,
    shoulderFront: 125 * up + 8 * Math.sin(c.t * 9),
    shoulderBack: -150 * up - 8 * Math.sin(c.t * 9),
    elbowFront: 28 * up,
    elbowBack: -10 * up,
    handFront: 'fist',
    handBack: 'fist',
    headTilt: -8 * up,
    thighFront: 6 + hop * 10,
    kneeFront: 4 + hop * 16,
    thighBack: hop * 8,
    kneeBack: 4 + hop * 16,
  });
}

function think(c: ActionCtx): Pose {
  const base = idle(c);
  const up = ease('power3.out')(seg(c.t, 0, 0.4));
  return {
    ...base,
    shoulderFront: lerp(8, 22, up),
    elbowFront: lerp(16, 148, up),
    handFront: up > 0.5 ? 'fist' : 'open',
    shoulderBack: lerp(6, 24, up),
    elbowBack: lerp(14, 92, up),
    headTilt: base.headTilt - 8 * up,
    lean: base.lean - 3 * up,
  };
}

function shrug(c: ActionCtx): Pose {
  const base = idle(c);
  const up = ease('back.out(2.2)')(seg(c.t, 0, 0.3)) * (1 - ease('power2.in')(seg(c.t, c.dur - 0.25, c.dur)));
  return {
    ...base,
    shoulderFront: lerp(8, 38, up),
    elbowFront: lerp(16, 105, up),
    shoulderBack: lerp(6, -30, up),
    elbowBack: lerp(14, 70, up),
    rootY: base.rootY - 8 * up,
    headTilt: base.headTilt - 10 * up,
    handFront: 'open',
    handBack: 'open',
  };
}

export const ACTIONS: Record<ActionId, ActionInfo> = {
  idle: { id: 'idle', label: 'Đứng yên', defaultDur: 2, locomotion: false, fn: idle },
  walk: { id: 'walk', label: 'Đi bộ', defaultDur: 2, locomotion: true, fn: (c) => gait(c, false) },
  run: { id: 'run', label: 'Chạy', defaultDur: 1.5, locomotion: true, fn: (c) => gait(c, true) },
  jump: { id: 'jump', label: 'Nhảy', defaultDur: 1.1, locomotion: true, fn: jump },
  talk: { id: 'talk', label: 'Nói', defaultDur: 2.5, locomotion: false, fn: talk },
  point: { id: 'point', label: 'Chỉ tay', defaultDur: 1.8, locomotion: false, fn: point },
  hold: { id: 'hold', label: 'Cầm đồ vật', defaultDur: 2, locomotion: false, fn: hold },
  wave: { id: 'wave', label: 'Vẫy tay', defaultDur: 1.6, locomotion: false, fn: wave },
  cheer: { id: 'cheer', label: 'Reo hò', defaultDur: 1.6, locomotion: false, fn: cheer },
  think: { id: 'think', label: 'Suy nghĩ', defaultDur: 2, locomotion: false, fn: think },
  shrug: { id: 'shrug', label: 'Nhún vai', defaultDur: 1.4, locomotion: false, fn: shrug },
};
export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];

/** Lớp tay chồng lên hành động nền (tay trước). */
export function applyArms(pose: Pose, arms: ArmsOverlay | undefined, c: ActionCtx): Pose {
  if (!arms || arms === 'none') return pose;
  if (arms === 'hold') return { ...pose, ...holdArm(c.t) };
  if (arms === 'wave') return { ...pose, ...waveArm(c.t, ease('back.out(2)')(seg(c.t, 0, 0.3))) };
  return { ...pose, ...pointArm(c, pose) };
}

export function blendPose(a: Pose, b: Pose, p: number): Pose {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    const va = a[k];
    if (typeof va === 'number') (out[k] as number) = lerp(va, b[k] as number, p);
    else (out[k] as string) = p < 0.5 ? (va as string) : (b[k] as string);
  }
  return out;
}
