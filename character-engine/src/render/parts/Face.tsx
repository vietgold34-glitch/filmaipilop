import type { CharacterDef, ExpressionParams, Viseme } from '../../engine/types';
import { clamp } from '../../engine/math';

/** Hình miệng theo viseme (Rhubarb): độ mở, độ rộng, tròn môi, răng, lưỡi. */
const VISEME_SHAPES: Record<Exclude<Viseme, 'X'>, { open: number; width: number; round?: boolean; teeth?: 'top' | 'both'; tongue?: boolean; lip?: boolean }> = {
  A: { open: 0, width: 0.8 }, // M B P: môi khép
  B: { open: 0.28, width: 1, teeth: 'both' }, // phụ âm, răng khép hờ
  C: { open: 0.52, width: 1.05, teeth: 'top' }, // E, EH
  D: { open: 0.95, width: 1.12, teeth: 'top', tongue: true }, // A rộng
  E: { open: 0.6, width: 0.72, round: true }, // O
  F: { open: 0.32, width: 0.5, round: true }, // U, W
  G: { open: 0.22, width: 0.95, teeth: 'top', lip: true }, // F, V
  H: { open: 0.55, width: 0.95, tongue: true, teeth: 'top' }, // L
};

const BLINK_EVERY = 3.4;

export function Face({ def, prefix, expr, viseme, t }: { def: CharacterDef; prefix: string; expr: ExpressionParams; viseme: Viseme | null; t: number }) {
  const { palette: c, proportions: P } = def;
  const R = P.headR;
  // chớp mắt tất định
  const bt = (t + prefix.length * 0.37) % BLINK_EVERY;
  const blink = bt < 0.14 ? 1 - Math.abs(bt - 0.07) / 0.07 : 0;
  const eyes = [
    { key: 'back', cx: R * 0.12, cy: R * 0.1, rx: 14, ry: 20, inner: 1 },
    { key: 'front', cx: R * 0.58, cy: R * 0.1, rx: 17, ry: 22, inner: -1 },
  ];
  const open = clamp(expr.eyeOpen * (1 - blink), 0, 1.4);

  return (
    <g id={`${prefix}-face`}>
      {/* má hồng */}
      <ellipse cx={R * 0.8} cy={R * 0.44} rx={16} ry={9} fill={c.blush} opacity={0.6 * expr.blush} />
      <ellipse cx={-R * 0.06} cy={R * 0.44} rx={12} ry={8} fill={c.blush} opacity={0.5 * expr.blush} />

      {eyes.map((e) => {
        const id = `${prefix}-eye-${e.key}`;
        const wide = expr.eyeShape === 'wide' ? 1.12 : 1;
        const rx = e.rx * wide,
          ry = e.ry * wide * Math.max(open, 0.06);
        const px = e.cx + expr.lookX * 6 + 2,
          py = e.cy + expr.lookY * 7;
        if (expr.eyeShape === 'happy' || (expr.eyeShape !== 'closed' && open < 0.12)) {
          const up = expr.eyeShape === 'happy' ? -1 : 0;
          return (
            <path key={id} id={id} d={`M ${e.cx - rx} ${e.cy + 4} Q ${e.cx} ${e.cy + 4 + up * 22} ${e.cx + rx} ${e.cy + 4}`} fill="none" stroke={c.ink} strokeWidth={6} strokeLinecap="round" />
          );
        }
        if (expr.eyeShape === 'closed') {
          return <path key={id} id={id} d={`M ${e.cx - rx} ${e.cy} Q ${e.cx} ${e.cy + 12} ${e.cx + rx} ${e.cy}`} fill="none" stroke={c.ink} strokeWidth={6} strokeLinecap="round" />;
        }
        // mi trên xụp chéo: phía trong (gần mũi giữa hai mắt) thấp hơn khi giận
        const slope = expr.lidDrop * ry * 1.4;
        const inX = e.cx + e.inner * rx; // mép phía trong (hướng về mắt kia)
        const outX = e.cx - e.inner * rx;
        const top = e.cy - ry - 2;
        return (
          <g key={id} id={id}>
            <clipPath id={`${id}-clip`}>
              <ellipse cx={e.cx} cy={e.cy} rx={rx} ry={ry} />
            </clipPath>
            <ellipse cx={e.cx} cy={e.cy} rx={rx} ry={ry} fill={c.eyeWhite} />
            <g clipPath={`url(#${id}-clip)`}>
              <circle cx={px} cy={py} r={9 * expr.pupil} fill={c.iris} />
              <circle cx={px + 3} cy={py - 4} r={3.2} fill="#fff" />
              {expr.sparkle > 0.4 && <path d={`M ${px - 4} ${py + 3} l 2 -5 l 2 5 l 5 2 l -5 2 l -2 5 l -2 -5 l -5 -2 Z`} fill="#fff" opacity={expr.sparkle} />}
              {expr.lidDrop > 0.02 && (
                <path d={`M ${inX + e.inner * 4} ${top - 30} L ${outX - e.inner * 4} ${top - 30} L ${outX - e.inner * 4} ${top + slope * 0.5} L ${inX + e.inner * 4} ${top + slope * 1.6} Z`} fill={c.skin} stroke={c.ink} strokeWidth={5} />
              )}
            </g>
            <ellipse cx={e.cx} cy={e.cy} rx={rx} ry={ry} fill="none" stroke={c.ink} strokeWidth={5} />
            {expr.tear > 0.05 && <path d={`M ${e.cx - 4} ${e.cy + ry + 4} q -8 18 0 26 q 8 -8 0 -26 Z`} fill="#8fd3ff" stroke={c.ink} strokeWidth={3} opacity={expr.tear} />}
          </g>
        );
      })}

      {/* lông mày: browAngle + = đầu trong hạ (giận); - = đầu ngoài hạ (buồn) */}
      {eyes.map((e) => {
        const y = e.cy - e.ry - 13 - expr.browRaise * 10;
        const half = e.rx + 4;
        const inX = e.cx + e.inner * half;
        const outX = e.cx - e.inner * half;
        const tilt = expr.browAngle * 9;
        return (
          <path
            key={`brow-${e.key}`}
            id={`${prefix}-brow-${e.key}`}
            d={`M ${outX} ${y - tilt * 0.3} Q ${e.cx} ${y - 6 - Math.abs(tilt) * 0.2} ${inX} ${y + tilt}`}
            fill="none"
            stroke={c.hair}
            strokeWidth={9}
            strokeLinecap="round"
          />
        );
      })}

      {renderMouth()}

      {expr.sweat > 0.05 && (
        <path id={`${prefix}-sweat`} transform={`translate(${-R * 0.35} ${-R * 0.25 + ((t * 40) % 18)})`} d="M 0 -16 Q 12 4 0 10 Q -12 4 0 -16 Z" fill="#8fd3ff" stroke={c.ink} strokeWidth={4} opacity={expr.sweat} />
      )}
      {expr.anger > 0.05 && (
        <g id={`${prefix}-anger`} transform={`translate(${-R * 0.28} ${-R * 0.72}) scale(${0.8 + 0.1 * Math.sin(t * 12)})`} opacity={expr.anger}>
          {[0, 90, 180, 270].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M 5 -16 Q 4 -5 16 -5" fill="none" stroke="#e23b3b" strokeWidth={6} strokeLinecap="round" />
          ))}
        </g>
      )}
    </g>
  );

  function renderMouth() {
    const low = def.look.facialHair === 'mustache' || def.look.facialHair === 'beard' ? R * 0.06 : 0;
    const mx = R * 0.44,
      my = R * 0.56 + low;
    const id = `${prefix}-mouth`;
    const s = expr.smile;
    const shape = viseme && viseme !== 'X' ? VISEME_SHAPES[viseme] : null;
    const openAmt = shape ? Math.max(shape.open, expr.mouthOpen * 0.4) : expr.mouthOpen;
    const w = 24 * expr.mouthWidth * (shape ? shape.width : 1);
    const skew = expr.mouthSkew * 7;
    const corner = -s * 9;
    if (openAmt < 0.06) {
      // miệng khép: một nét cong theo độ cười
      return (
        <path id={id} d={`M ${mx - w} ${my + corner + skew} Q ${mx} ${my + s * 16} ${mx + w} ${my + corner - skew}`} fill="none" stroke={c.ink} strokeWidth={6.5} strokeLinecap="round" />
      );
    }
    const h = 8 + 44 * openAmt;
    let d: string;
    if (shape?.round) {
      d = `M ${mx - w * 0.7} ${my + h * 0.1} C ${mx - w * 0.7} ${my - h * 0.55} ${mx + w * 0.7} ${my - h * 0.55} ${mx + w * 0.7} ${my + h * 0.1} C ${mx + w * 0.7} ${my + h * 0.85} ${mx - w * 0.7} ${my + h * 0.85} ${mx - w * 0.7} ${my + h * 0.1} Z`;
    } else {
      const top = my - h * 0.18 + Math.max(0, s) * 2;
      d = `M ${mx - w} ${my + corner * 0.6 + skew} C ${mx - w * 0.55} ${top} ${mx + w * 0.55} ${top} ${mx + w} ${my + corner * 0.6 - skew} C ${mx + w * 0.75} ${my + h} ${mx - w * 0.75} ${my + h} ${mx - w} ${my + corner * 0.6 + skew} Z`;
    }
    return (
      <g id={id}>
        <clipPath id={`${id}-clip`}>
          <path d={d} />
        </clipPath>
        <path d={d} fill={c.mouth} />
        <g clipPath={`url(#${id}-clip)`}>
          {(shape?.tongue || openAmt > 0.5) && <ellipse cx={mx + 2} cy={my + h * 0.85} rx={w * 0.6} ry={h * 0.35} fill={c.tongue} />}
          {shape?.teeth && <rect x={mx - w} y={my - h} width={w * 2} height={h * 0.45 + 6} fill={c.teeth} />}
          {shape?.teeth === 'both' && <rect x={mx - w} y={my + h * 0.55} width={w * 2} height={h} fill={c.teeth} />}
        </g>
        <path d={d} fill="none" stroke={c.ink} strokeWidth={6} strokeLinejoin="round" />
        {shape?.lip && <path d={`M ${mx - w * 0.7} ${my + h * 0.55} Q ${mx} ${my + h * 0.2} ${mx + w * 0.7} ${my + h * 0.55}`} fill="none" stroke={c.ink} strokeWidth={5} strokeLinecap="round" />}
      </g>
    );
  }
}
