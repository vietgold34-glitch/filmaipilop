import type { ReactNode } from 'react';
import { chain, xformToSvg, type JointName, type JointXform } from '../engine/skeleton';

export const INK_W = 7;

/** Đoạn xương dạng "viên nhộng" có viền: vẽ viền mực rồi phủ màu (2 nét tròn đầu). */
export function Capsule(p: { id?: string; len: number; w: number; fill: string; ink: string; x2?: number }) {
  const x2 = p.x2 ?? 0;
  return (
    <g id={p.id}>
      <line x1={0} y1={0} x2={x2} y2={p.len} stroke={p.ink} strokeWidth={p.w + INK_W * 2} strokeLinecap="round" />
      <line x1={0} y1={0} x2={x2} y2={p.len} stroke={p.fill} strokeWidth={p.w} strokeLinecap="round" />
    </g>
  );
}

/** Lồng các <g transform> theo chuỗi khớp từ gốc → khớp, giữ đúng cấu trúc xương trong SVG xuất ra. */
export function InJoint(p: { joint: JointName; local: Record<JointName, JointXform>; id?: string; children: ReactNode }) {
  const names = chain(p.joint);
  let node: ReactNode = p.children;
  for (let i = names.length - 1; i >= 0; i--) {
    const j = names[i];
    node = (
      <g transform={xformToSvg(p.local[j])} {...(i === names.length - 1 && p.id ? { id: p.id } : {})}>
        {node}
      </g>
    );
  }
  return <>{node}</>;
}

export const shapeProps = (fill: string, ink: string, w = INK_W) => ({
  fill,
  stroke: ink,
  strokeWidth: w,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
});
