import type { CharacterDef } from '../../engine/types';
import { shapeProps } from '../primitives';

/** Thân (hệ toạ độ spine: hông ở (0,0), ngực trên ở (0,-torso)). */
export function Torso({ def, prefix }: { def: CharacterDef; prefix: string }) {
  const { palette: c, proportions: P, look } = def;
  const T = P.torso;
  const hw = P.hipWidth / 2 + 6;
  const sw = P.shoulderWidth / 2 - 6;
  return (
    <g id={`${prefix}-torso`}>
      <ellipse id={`${prefix}-hips`} cx={0} cy={6} rx={hw} ry={26} {...shapeProps(c.bottom, c.ink)} />
      <path
        id={`${prefix}-jacket`}
        d={`M ${-hw} 18 C ${-hw - 8} -50 ${-sw - 10} ${-T + 26} ${-sw + 8} ${-T} L ${sw - 4} ${-T} C ${sw + 16} ${-T + 26} ${hw + 10} -50 ${hw + 2} 18 Q 0 30 ${-hw} 18 Z`}
        {...shapeProps(c.top, c.ink)}
      />
      {look.top === 'jacket' && (
        <g id={`${prefix}-shirt`}>
          <path d={`M 12 ${-T + 6} L 40 ${-T + 6} Q 46 -60 42 14 L 20 18 Q 16 -60 12 ${-T + 6} Z`} {...shapeProps(c.extra.shirt ?? '#fff', c.ink, 5)} />
          <path d={`M 12 ${-T + 6} L 6 ${-T + 52} L 18 ${-T + 44}`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />
          <circle cx={30} cy={-T + 60} r={3.5} fill={c.ink} />
          <circle cx={30} cy={-T + 92} r={3.5} fill={c.ink} />
        </g>
      )}
      {look.strap && (
        <g id={`${prefix}-strap`}>
          <path d={`M ${-sw + 6} ${-T + 4} L ${hw - 6} 4`} stroke={c.ink} strokeWidth={20} strokeLinecap="round" />
          <path d={`M ${-sw + 6} ${-T + 4} L ${hw - 6} 4`} stroke={c.extra.strap ?? '#7a4a2a'} strokeWidth={10} strokeLinecap="round" />
          <rect x={-10} y={-T / 2 - 12} width={18} height={18} rx={3} transform={`rotate(-50 0 ${-T / 2})`} {...shapeProps(c.extra.brass ?? '#c9893a', c.ink, 4)} />
        </g>
      )}
    </g>
  );
}

/** Đuôi khăn bay phía sau (vẽ trước thân). flutter: 0..1 theo tốc độ di chuyển. */
export function ScarfTail({ def, prefix, t, flutter }: { def: CharacterDef; prefix: string; t: number; flutter: number }) {
  const { palette: c, proportions: P } = def;
  const T = P.torso;
  const f = flutter;
  const w = Math.sin(t * 10) * (4 + 12 * f);
  const w2 = Math.sin(t * 10 + 1.3) * (6 + 16 * f);
  // đứng yên: buông rủ sau lưng; di chuyển: bay ngang ra sau
  const ex = -34 - 80 * f + w2 * 0.3;
  const ey = -T + 96 - 70 * f + w2;
  const mx = -30 - 30 * f;
  const my = -T + 40 - 20 * f + w;
  return (
    <path
      id={`${prefix}-scarf-tail`}
      d={`M -12 ${-T + 4} Q ${mx - 6} ${my - 10} ${ex - 8} ${ey - 6} L ${ex + 10} ${ey + 8} Q ${mx + 18} ${my + 14} 8 ${-T + 18} Z`}
      {...shapeProps(c.accentShade, c.ink, 6)}
    />
  );
}

/** Vòng khăn quanh cổ + nút thắt (hệ toạ độ chest). */
export function ScarfWrap({ def, prefix }: { def: CharacterDef; prefix: string }) {
  const c = def.palette;
  return (
    <g id={`${prefix}-scarf`}>
      <path d="M -42 -2 Q -40 -26 4 -26 Q 48 -26 50 -2 Q 46 20 4 20 Q -40 20 -42 -2 Z" {...shapeProps(c.accent, c.ink, 6)} />
      <path d="M -20 6 Q 4 12 30 6" fill="none" stroke={c.accentShade} strokeWidth={5} strokeLinecap="round" />
      <path d="M 30 8 L 48 52 L 30 58 L 22 14 Z" {...shapeProps(c.accent, c.ink, 6)} />
      <circle cx={30} cy={8} r={11} {...shapeProps(c.accentShade, c.ink, 5)} />
    </g>
  );
}
