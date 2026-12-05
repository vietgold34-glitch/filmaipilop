/**
 * Hệ thống khớp (skeleton) 2D.
 * Mỗi khớp = dịch chuyển (offset trong hệ toạ độ khớp cha) + xoay. Renderer SVG lồng <g transform> theo
 * đúng chuỗi khớp này, còn FK/IK ở đây dùng cho gắn đạo cụ, chỉ tay vào mục tiêu và kiểm thử.
 */
import type { CharacterDef, Pose, Vec2 } from './types';
import { clamp, deg } from './math';

export type JointName =
  | 'root'
  | 'pelvis'
  | 'hipBack'
  | 'kneeBack'
  | 'ankleBack'
  | 'hipFront'
  | 'kneeFront'
  | 'ankleFront'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'shoulderBack'
  | 'elbowBack'
  | 'wristBack'
  | 'shoulderFront'
  | 'elbowFront'
  | 'wristFront';

export interface JointXform {
  tx: number;
  ty: number;
  /** độ, theo chiều SVG (dương = cùng chiều kim đồng hồ) */
  rot: number;
  sx?: number;
  sy?: number;
}

export const PARENT: Record<JointName, JointName | null> = {
  root: null,
  pelvis: 'root',
  hipBack: 'pelvis',
  kneeBack: 'hipBack',
  ankleBack: 'kneeBack',
  hipFront: 'pelvis',
  kneeFront: 'hipFront',
  ankleFront: 'kneeFront',
  spine: 'pelvis',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  shoulderBack: 'chest',
  elbowBack: 'shoulderBack',
  wristBack: 'elbowBack',
  shoulderFront: 'chest',
  elbowFront: 'shoulderFront',
  wristFront: 'elbowFront',
};

export const ANKLE_H = 14;

/** Tính transform cục bộ của mọi khớp từ tư thế. */
export function solveLocal(def: CharacterDef, p: Pose): Record<JointName, JointXform> {
  const P = def.proportions;
  const sq = clamp(p.squash, -1, 1);
  const shinWorldBack = -p.thighBack + p.kneeBack;
  const shinWorldFront = -p.thighFront + p.kneeFront;
  const sh = P.shoulderWidth / 2;
  return {
    root: { tx: p.rootX, ty: p.rootY, rot: 0, sx: 1 + sq * 0.14, sy: 1 - sq * 0.14 },
    pelvis: { tx: 0, ty: -(P.thigh + P.shin + ANKLE_H), rot: 0 },
    hipBack: { tx: -P.hipWidth * 0.18, ty: 0, rot: -p.thighBack },
    kneeBack: { tx: 0, ty: P.thigh, rot: p.kneeBack },
    ankleBack: { tx: 0, ty: P.shin, rot: -shinWorldBack * 0.75 },
    hipFront: { tx: P.hipWidth * 0.18, ty: 0, rot: -p.thighFront },
    kneeFront: { tx: 0, ty: P.thigh, rot: p.kneeFront },
    ankleFront: { tx: 0, ty: P.shin, rot: -shinWorldFront * 0.75 },
    spine: { tx: 0, ty: 0, rot: p.lean + (def.look.stoop ?? 0) },
    chest: { tx: 0, ty: -P.torso, rot: 0 },
    neck: { tx: 4, ty: -P.neck * 0.4, rot: p.headTilt * 0.4 - (def.look.stoop ?? 0) * 0.6 },
    head: { tx: 6, ty: -P.neck * 0.6 - P.headR * 0.92, rot: p.headTilt * 0.6 },
    shoulderBack: { tx: -sh * 0.55, ty: 16, rot: -p.shoulderBack },
    elbowBack: { tx: 0, ty: P.upperArm, rot: -p.elbowBack },
    wristBack: { tx: 0, ty: P.forearm, rot: 0 },
    shoulderFront: { tx: sh * 0.35, ty: 16, rot: -p.shoulderFront },
    elbowFront: { tx: 0, ty: P.upperArm, rot: -p.elbowFront },
    wristFront: { tx: 0, ty: P.forearm, rot: 0 },
  };
}

export function xformToSvg(x: JointXform): string {
  let s = `translate(${r(x.tx)} ${r(x.ty)})`;
  if (x.rot) s += ` rotate(${r(x.rot)})`;
  if ((x.sx ?? 1) !== 1 || (x.sy ?? 1) !== 1) s += ` scale(${r(x.sx ?? 1)} ${r(x.sy ?? 1)})`;
  return s;
}
const r = (v: number) => Math.round(v * 100) / 100;

/** Chuỗi khớp từ gốc tới khớp (bao gồm khớp đó). */
export function chain(j: JointName): JointName[] {
  const out: JointName[] = [];
  let c: JointName | null = j;
  while (c) {
    out.unshift(c);
    c = PARENT[c];
  }
  return out;
}

type Mat = [number, number, number, number, number, number]; // a b c d e f (SVG)
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
function toMat(x: JointXform): Mat {
  const a = x.rot * (Math.PI / 180);
  const c = Math.cos(a),
    s = Math.sin(a);
  const sx = x.sx ?? 1,
    sy = x.sy ?? 1;
  // translate * rotate * scale
  return [c * sx, s * sx, -s * sy, c * sy, x.tx, x.ty];
}

/** Forward kinematics: vị trí thế giới (hệ toạ độ nhân vật, chưa lật facing) của mọi khớp. */
export function forwardKinematics(def: CharacterDef, p: Pose): Record<JointName, Vec2> {
  const local = solveLocal(def, p);
  const world = {} as Record<JointName, Mat>;
  const out = {} as Record<JointName, Vec2>;
  for (const j of Object.keys(PARENT) as JointName[]) {
    const parent = PARENT[j];
    world[j] = parent ? mul(world[parent], toMat(local[j])) : toMat(local[j]);
    out[j] = { x: world[j][4], y: world[j][5] };
  }
  return out;
}

/**
 * IK một xương đơn giản cho tay chỉ: trả về góc vai (theo quy ước Pose) để cánh tay duỗi về phía mục tiêu.
 * target ở hệ toạ độ nhân vật (đã quy về facing +x).
 */
export function aimArm(def: CharacterDef, p: Pose, side: 'Front' | 'Back', target: Vec2): { shoulder: number; elbow: number } {
  const fk = forwardKinematics(def, p);
  const s = fk[`shoulder${side}` as JointName];
  const dx = target.x - s.x,
    dy = target.y - s.y;
  // góc từ phương thẳng xuống, dương về trước (+x); cộng độ nghiêng thân vì vai là con của spine
  const a = deg(Math.atan2(dx, dy)) + p.lean + (def.look.stoop ?? 0);
  return { shoulder: clamp(a, -60, 200), elbow: 6 };
}
