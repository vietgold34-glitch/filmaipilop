import type { CharacterDef } from '../../engine/types';
import { shapeProps } from '../primitives';

/** Thân (hệ toạ độ spine: hông ở (0,0), ngực trên ở (0,-torso)). */
export function Torso({ def, prefix }: { def: CharacterDef; prefix: string }) {
  const { palette: c, proportions: P, look } = def;
  const X = c.extra;
  const T = P.torso;
  const hw = P.hipWidth / 2 + 6;
  const sw = P.shoulderWidth / 2 - 6;
  const belly = (look.belly ?? 0) * 46;
  const long = look.top === 'coat' ? 110 : look.top === 'robe' ? 150 : 18; // độ dài vạt áo dưới hông
  const sp = (f: string, w?: number) => shapeProps(f, c.ink, w);
  const body = `M ${-hw} ${long} C ${-hw - 8} -50 ${-sw - 10} ${-T + 26} ${-sw + 8} ${-T} L ${sw - 4} ${-T} C ${sw + 16 + belly * 0.4} ${-T + 26} ${hw + 10 + belly} ${-50 + belly * 0.3} ${hw + 2 + belly * 0.4} ${long} Q 0 ${long + 12} ${-hw} ${long} Z`;
  const pid = `${prefix}-torso-clip`;
  return (
    <g id={`${prefix}-torso`}>
      {look.top === 'robe' && <path id={`${prefix}-cape`} d={`M ${-sw} ${-T + 4} Q ${-hw - 50} 0 ${-hw - 40} ${long + 20} L ${hw * 0.2} ${long + 20} Z`} {...sp(c.topShade)} />}
      <ellipse id={`${prefix}-hips`} cx={0} cy={6} rx={hw + belly * 0.3} ry={26} {...sp(c.bottom)} />
      {look.bottom === 'skirt' && <path id={`${prefix}-skirt`} d={`M ${-hw} -6 L ${-hw - 22} 96 Q 0 112 ${hw + 26} 96 L ${hw + 4} -6 Z`} {...sp(c.bottom)} />}
      <clipPath id={pid}>
        <path d={body} />
      </clipPath>
      <path id={`${prefix}-${look.top === 'jacket' ? 'jacket' : 'top'}`} d={body} {...sp(c.top)} />
      <g clipPath={`url(#${pid})`}>
        {look.pattern === 'stripes' &&
          Array.from({ length: 9 }, (_, i) => <rect key={i} x={-120} y={-T + 14 + i * 30} width={260} height={13} fill={X.stripe ?? c.topShade} />)}
        {look.pattern === 'pinstripe' &&
          Array.from({ length: 12 }, (_, i) => <line key={i} x1={-hw - 20 + i * 14} y1={-T} x2={-hw - 20 + i * 14} y2={long + 20} stroke={X.stripe ?? '#ffffff'} strokeWidth={2.5} opacity={0.45} />)}
        {look.top === 'overalls' && (
          <g id={`${prefix}-overalls`}>
            <path d={`M ${-hw - 30} -40 L ${-sw + 10} -40 L ${-sw + 14} ${-T + 60} L ${sw + 4} ${-T + 60} L ${sw + 8} -40 L ${hw + 40} -40 L ${hw + 40} 60 L ${-hw - 30} 60 Z`} {...sp(c.bottom, 6)} />
            <rect x={-6} y={-T + 76} width={30} height={22} rx={4} {...sp(c.bottomShade, 4)} />
          </g>
        )}
        {look.top === 'uniform' && (
          <g>
            <rect x={-hw - 20} y={-22} width={2 * hw + 60} height={18} fill={X.belt ?? '#26222f'} />
            <rect x={6} y={-24} width={22} height={22} rx={3} {...sp(X.gold ?? '#f2c14e', 4)} />
          </g>
        )}
        {look.top === 'robe' && <rect x={-hw - 40} y={long - 26} width={2 * hw + 100} height={50} {...sp(X.fur ?? '#fbf3e4', 6)} />}
      </g>
      {look.top === 'jacket' && (
        <g id={`${prefix}-shirt`}>
          <path d={`M 12 ${-T + 6} L 40 ${-T + 6} Q 46 -60 42 14 L 20 18 Q 16 -60 12 ${-T + 6} Z`} {...sp(X.shirt ?? '#fff', 5)} />
          <path d={`M 12 ${-T + 6} L 6 ${-T + 52} L 18 ${-T + 44}`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />
          <circle cx={30} cy={-T + 60} r={3.5} fill={c.ink} />
          <circle cx={30} cy={-T + 92} r={3.5} fill={c.ink} />
        </g>
      )}
      {(look.top === 'coat' || look.top === 'vest' || look.top === 'cardigan') && (
        <g id={`${prefix}-lapels`}>
          <path d={`M 4 ${-T + 4} L 44 ${-T + 4} L 26 ${-T + 92} Z`} {...sp(X.shirt ?? '#fff', 5)} />
          <path d={`M 4 ${-T + 4} L 16 ${-T + 70} L 0 ${-T + 40} Z M 44 ${-T + 4} L 32 ${-T + 70} L 48 ${-T + 40} Z`} {...sp(c.topShade, 5)} />
          <line x1={24} y1={-T + 92} x2={24 + belly * 0.4} y2={long} stroke={c.ink} strokeWidth={5} />
          {look.top === 'coat' && <rect x={-hw + 6} y={-50} width={34} height={28} rx={4} {...sp(c.topShade, 4)} />}
          {look.top === 'coat' && <path d={`M ${-hw + 14} -50 L ${-hw + 14} -64`} stroke={X.pen ?? '#2e6fd0'} strokeWidth={7} strokeLinecap="round" />}
          {look.top === 'cardigan' && [-T + 100, -T + 124, -T + 148].map((y) => <circle key={y} cx={30 + belly * 0.2} cy={y} r={5} {...sp(X.button ?? '#f2b632', 3)} />)}
        </g>
      )}
      {look.top === 'uniform' && (
        <g id={`${prefix}-badge`}>
          <rect x={-hw + 14} y={-T + 40} width={34} height={26} rx={4} {...sp(c.topShade, 4)} />
          <path d={`M 32 ${-T + 44} l 6 13 l 14 1 l -11 9 l 4 14 l -13 -8 l -13 8 l 4 -14 l -11 -9 l 14 -1 Z`} {...sp(X.gold ?? '#f2c14e', 4)} />
          <path d={`M 10 ${-T + 4} L 24 ${-T + 26} L 38 ${-T + 4}`} fill="none" stroke={c.ink} strokeWidth={5} />
        </g>
      )}
      {look.top === 'shirt' && <path d={`M 4 ${-T + 4} L 24 ${-T + 24} L 44 ${-T + 4}`} {...sp(X.collar ?? c.topShade, 5)} />}
      {look.top === 'overalls' && (
        <g>
          <path d={`M ${-sw + 6} ${-T + 4} L ${-sw + 14} ${-T + 64} M ${sw - 4} ${-T + 4} L ${sw + 4} ${-T + 64}`} stroke={c.bottom} strokeWidth={14} strokeLinecap="round" />
          <circle cx={-sw + 14} cy={-T + 66} r={6} {...sp(X.gold ?? '#f2c14e', 3)} />
          <circle cx={sw + 4} cy={-T + 66} r={6} {...sp(X.gold ?? '#f2c14e', 3)} />
        </g>
      )}
      {look.neckwear === 'tie' && (
        <path id={`${prefix}-tie`} d={`M 16 ${-T + 8} L 32 ${-T + 8} L 34 ${-T + 74} L 24 ${-T + 90} L 14 ${-T + 74} Z`} {...sp(X.tie ?? c.accent, 4)} />
      )}
      {look.strap && (
        <g id={`${prefix}-strap`}>
          <path d={`M ${-sw + 6} ${-T + 4} L ${hw - 6} 4`} stroke={c.ink} strokeWidth={20} strokeLinecap="round" />
          <path d={`M ${-sw + 6} ${-T + 4} L ${hw - 6} 4`} stroke={X.strap ?? '#7a4a2a'} strokeWidth={10} strokeLinecap="round" />
          <rect x={-10} y={-T / 2 - 12} width={18} height={18} rx={3} transform={`rotate(-50 0 ${-T / 2})`} {...sp(X.brass ?? '#c9893a', 4)} />
        </g>
      )}
    </g>
  );
}

/** Nơ, khăn choàng vai (hệ toạ độ chest, vẽ trên cổ). */
export function NeckPiece({ def, prefix }: { def: CharacterDef; prefix: string }) {
  const c = def.palette;
  const sp = (f: string, w?: number) => shapeProps(f, c.ink, w);
  if (def.look.neckwear === 'bowtie')
    return (
      <g id={`${prefix}-bowtie`}>
        <path d="M 22 6 L 0 -8 L 2 22 Z M 22 6 L 46 -8 L 44 22 Z" {...sp(c.extra.tie ?? c.accent, 5)} />
        <circle cx={22} cy={7} r={8} {...sp(c.extra.tie ?? c.accent, 4)} />
      </g>
    );
  if (def.look.neckwear === 'shawl')
    return (
      <path id={`${prefix}-shawl`} d={`M -58 4 Q -50 -26 4 -26 Q 56 -26 62 4 Q 56 40 30 70 L 18 30 Q -10 46 -40 40 Q -60 30 -58 4 Z`} {...sp(c.accent, 6)} />
    );
  return null;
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
