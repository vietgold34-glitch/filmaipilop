import type { CharacterDef, ExpressionParams, Viseme } from '../../engine/types';
import { shapeProps } from '../primitives';
import { Face } from './Face';

/** Đầu (hệ toạ độ head: tâm đầu ở (0,0), mặt nhìn về +x, góc nhìn 3/4). */
export function Head(p: { def: CharacterDef; prefix: string; expr: ExpressionParams; viseme: Viseme | null; t: number; motion: number }) {
  const { def, prefix } = p;
  const { palette: c, proportions: P, look } = def;
  const R = P.headR;
  const sp = (f: string, w?: number) => shapeProps(f, c.ink, w);
  const tuftSway = Math.sin(p.t * 3.1) * 4 + p.motion * Math.sin(p.t * 11) * 7;
  return (
    <g id={`${prefix}-head`}>
      {look.hair === 'tuft' && (
        <path
          id={`${prefix}-hair-tuft`}
          transform={`rotate(${tuftSway} 10 ${-R * 0.92})`}
          d={`M ${-14} ${-R * 0.9} L ${12} ${-R * 1.34} L ${2} ${-R * 1.2} L ${38} ${-R * 1.52} L ${28} ${-R * 1.18} L ${46} ${-R * 1.24} L ${32} ${-R * 0.88} Z`}
          {...sp(c.hair)}
        />
      )}
      <path
        id={`${prefix}-skull`}
        d={`M ${-R * 0.95} ${-R * 0.1} C ${-R} ${-R * 1.05} ${R * 0.95} ${-R * 1.08} ${R * 0.98} ${-R * 0.08} C ${R * 1.02} ${R * 0.6} ${R * 0.55} ${R * 0.95} ${R * 0.05} ${R * 0.95} C ${-R * 0.55} ${R * 0.95} ${-R * 0.95} ${R * 0.55} ${-R * 0.95} ${-R * 0.1} Z`}
        {...sp(c.skin)}
      />
      {look.hair === 'tuft' && (
        <path
          id={`${prefix}-hair`}
          d={`M ${-R * 0.97} ${R * 0.3} C ${-R * 1.12} ${-R * 0.9} ${R * 0.5} ${-R * 1.25} ${R * 0.92} ${-R * 0.5} L ${R * 0.66} ${-R * 0.46} L ${R * 0.52} ${-R * 0.6} L ${R * 0.32} ${-R * 0.44} L ${R * 0.1} ${-R * 0.58} L ${-R * 0.08} ${-R * 0.4} C ${-R * 0.36} ${-R * 0.36} ${-R * 0.48} ${-R * 0.08} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.4} ${-R * 0.97} ${R * 0.3} Z`}
          {...sp(c.hair)}
        />
      )}
      <g id={`${prefix}-ear`}>
        <ellipse cx={-R * 0.6} cy={R * 0.14} rx={17} ry={23} {...sp(c.skin, 6)} />
        <path d={`M ${-R * 0.6 + 6} ${R * 0.14 - 10} Q ${-R * 0.6 - 6} ${R * 0.14} ${-R * 0.6 + 4} ${R * 0.14 + 10}`} fill="none" stroke={c.skinShade} strokeWidth={5} strokeLinecap="round" />
      </g>
      {look.headwear === 'goggles' && (
        <g id={`${prefix}-goggles`}>
          <path d={`M ${-R * 0.97} ${-R * 0.34} Q ${0} ${-R * 0.98} ${R * 0.9} ${-R * 0.6}`} fill="none" stroke={c.ink} strokeWidth={22} strokeLinecap="round" />
          <path d={`M ${-R * 0.97} ${-R * 0.34} Q ${0} ${-R * 0.98} ${R * 0.9} ${-R * 0.6}`} fill="none" stroke={c.extra.strap ?? '#5a3a22'} strokeWidth={10} strokeLinecap="round" />
          <rect x={R * 0.26} y={-R * 0.86} width={R * 0.2} height={14} rx={6} {...sp(c.extra.brassShade ?? '#9c6524', 5)} />
          <circle cx={R * 0.12} cy={-R * 0.8} r={26} {...sp(c.extra.brass ?? '#c9893a')} />
          <circle cx={R * 0.12} cy={-R * 0.8} r={15} {...sp(c.extra.lens ?? '#9fe3ef', 5)} />
          <circle cx={R * 0.62} cy={-R * 0.75} r={23} {...sp(c.extra.brass ?? '#c9893a')} />
          <circle cx={R * 0.62} cy={-R * 0.75} r={13} {...sp(c.extra.lens ?? '#9fe3ef', 5)} />
          <path d={`M ${R * 0.06} ${-R * 0.86} q 6 -6 12 -4`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
          <path d={`M ${R * 0.57} ${-R * 0.81} q 5 -5 10 -3`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
        </g>
      )}
      <Face def={def} prefix={prefix} expr={p.expr} viseme={p.viseme} t={p.t} />
      <ellipse id={`${prefix}-nose`} cx={R * 0.93} cy={R * 0.3} rx={15} ry={13} {...sp(c.skin, 6)} />
    </g>
  );
}
