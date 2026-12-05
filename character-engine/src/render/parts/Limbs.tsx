import type { CharacterDef, HandShape, PropId } from '../../engine/types';
import { xformToSvg, type JointName, type JointXform } from '../../engine/skeleton';
import { Capsule, shapeProps, INK_W } from '../primitives';
import { Prop } from './Props';

type Side = 'Front' | 'Back';
const lower = (s: Side) => s.toLowerCase();

export function Hand(p: { def: CharacterDef; shape: HandShape; side: Side; id: string; color: string; prop?: PropId; uprightRot?: number }) {
  const { palette: c, proportions: P } = p.def;
  const r = P.handR;
  const sp = shapeProps(p.color, c.ink);
  return (
    <g id={p.id}>
      {p.shape === 'hold' && p.prop && p.prop !== 'none' && (
        <g transform={`translate(0 ${r * 0.4}) rotate(${p.uprightRot ?? 0})`}>
          <Prop id={p.prop} ink={c.ink} />
        </g>
      )}
      {p.shape === 'point' && (
        <g>
          <line x1={0} y1={r * 0.3} x2={0} y2={r * 2.25} stroke={c.ink} strokeWidth={r * 0.62 + INK_W * 2} strokeLinecap="round" />
          <line x1={0} y1={r * 0.3} x2={0} y2={r * 2.25} stroke={p.color} strokeWidth={r * 0.62} strokeLinecap="round" />
        </g>
      )}
      <circle cx={0} cy={r * 0.35} r={p.shape === 'fist' || p.shape === 'point' ? r * 0.95 : r} {...sp} />
      {p.shape === 'open' && <ellipse cx={r * 0.75} cy={r * 0.05} rx={r * 0.38} ry={r * 0.55} transform={`rotate(-25 ${r * 0.75} 0)`} {...sp} strokeWidth={INK_W * 0.8} />}
      {p.shape === 'hold' && <path d={`M ${-r * 0.7} ${r * 0.2} Q 0 ${r * 1.1} ${r * 0.7} ${r * 0.2}`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinecap="round" />}
      {(p.shape === 'fist' || p.shape === 'point') && <path d={`M ${-r * 0.45} ${r * 0.1} L ${r * 0.45} ${r * 0.1}`} stroke={c.ink} strokeWidth={4} strokeLinecap="round" opacity={0.6} />}
    </g>
  );
}

/**
 * Cánh tay: bắp tay (tay áo khoác) → cẳng tay (xắn tay áo, lộ da) → bàn tay.
 * Cẳng tay vẽ phía sau bắp tay để khớp khuỷu liền mạch.
 */
export function Arm(p: { def: CharacterDef; local: Record<JointName, JointXform>; side: Side; hand: HandShape; prefix: string; prop?: PropId; worldRot: number }) {
  const { palette: c, proportions: P } = p.def;
  const back = p.side === 'Back';
  const sleeve = back ? c.topShade : c.top;
  const skin = back ? c.skinShade : c.skin;
  const s = lower(p.side);
  const sh = p.local[`shoulder${p.side}` as JointName];
  const el = p.local[`elbow${p.side}` as JointName];
  const wr = p.local[`wrist${p.side}` as JointName];
  const sleeveType = p.def.look.sleeve ?? 'rolled';
  const foreFill = sleeveType === 'long' ? sleeve : skin;
  const upperFill = sleeveType === 'short' ? skin : sleeve;
  return (
    <g id={`${p.prefix}-arm-${s}`} transform={xformToSvg(sh)}>
      <g id={`${p.prefix}-forearm-${s}`} transform={xformToSvg(el)}>
        <Capsule len={P.forearm} w={P.limbWidth * 0.82} fill={foreFill} ink={c.ink} />
        {sleeveType === 'long' && <rect x={-P.limbWidth * 0.55} y={P.forearm - 16} width={P.limbWidth * 1.1} height={16} rx={6} {...shapeProps(back ? c.topShade : (c.extra.cuff ?? c.topShade), c.ink, 5)} />}
        <g transform={xformToSvg(wr)}>
          <Hand def={p.def} shape={p.hand} side={p.side} id={`${p.prefix}-hand-${s}`} color={skin} prop={p.prop} uprightRot={-p.worldRot} />
        </g>
      </g>
      <Capsule id={`${p.prefix}-upperarm-${s}`} len={P.upperArm} w={P.limbWidth} fill={upperFill} ink={c.ink} />
      {sleeveType === 'short' && <Capsule len={P.upperArm * 0.42} w={P.limbWidth * 1.18} fill={sleeve} ink={c.ink} />}
      {sleeveType === 'rolled' && (
        <rect x={-P.limbWidth * 0.62} y={P.upperArm - 12} width={P.limbWidth * 1.24} height={20} rx={8} {...shapeProps(back ? c.topShade : c.top, c.ink, 5)} />
      )}
    </g>
  );
}

export function Leg(p: { def: CharacterDef; local: Record<JointName, JointXform>; side: Side; prefix: string }) {
  const { palette: c, proportions: P } = p.def;
  const back = p.side === 'Back';
  const s = lower(p.side);
  const bt = p.def.look.bottom ?? 'pants';
  const legSkin = c.extra.legs ?? c.skin;
  const pants = bt === 'skirt' ? (back ? shade(legSkin, 0.12) : legSkin) : back ? c.bottomShade : c.bottom;
  const shinFill = bt === 'pants' ? pants : back ? shade(legSkin, 0.12) : legSkin;
  const hip = p.local[`hip${p.side}` as JointName];
  const knee = p.local[`knee${p.side}` as JointName];
  const ankle = p.local[`ankle${p.side}` as JointName];
  const fl = P.footLen;
  return (
    <g id={`${p.prefix}-leg-${s}`} transform={xformToSvg(hip)}>
      <g id={`${p.prefix}-shin-${s}`} transform={xformToSvg(knee)}>
        <Capsule len={P.shin} w={P.legWidth * (bt === 'pants' ? 0.86 : 0.7)} fill={shinFill} ink={c.ink} />
        <g id={`${p.prefix}-foot-${s}`} transform={xformToSvg(ankle)}>
          <path
            d={`M ${-16} ${-4} Q ${-18} ${-18} ${0} ${-16} L ${fl * 0.55} ${-8} Q ${fl + 8} ${-4} ${fl + 4} ${10} L ${fl} ${16} L ${-14} ${16} Q ${-22} ${10} ${-16} ${-4} Z`}
            {...shapeProps(back ? shade(c.shoe) : c.shoe, c.ink, 6)}
          />
          <path d={`M ${-16} ${12} L ${fl + 2} ${12}`} stroke={c.shoeSole} strokeWidth={6} strokeLinecap="round" />
        </g>
      </g>
      <Capsule id={`${p.prefix}-thigh-${s}`} len={P.thigh} w={P.legWidth * (bt === 'skirt' ? 0.75 : 1)} fill={pants} ink={c.ink} />
    </g>
  );
}

/** Làm tối màu hex ~18% (cho chi phía sau tạo chiều sâu). */
export function shade(hex: string, k = 0.18): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * (1 - k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
