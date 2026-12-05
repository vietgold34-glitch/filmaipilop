import type { CharacterDef, ExpressionParams, Viseme } from '../../engine/types';
import { shapeProps } from '../primitives';
import { Face } from './Face';

/**
 * Đầu (hệ toạ độ head: tâm đầu ở (0,0), mặt nhìn về +x, góc nhìn 3/4).
 * Thư viện bộ phận: kiểu tóc, mũ, kính, râu, mũi — nhân vật chọn qua `look`.
 */
export function Head(p: { def: CharacterDef; prefix: string; expr: ExpressionParams; viseme: Viseme | null; t: number; motion: number }) {
  const { def, prefix } = p;
  const { palette: c, proportions: P, look } = def;
  const R = P.headR;
  const sp = (f: string, w?: number) => shapeProps(f, c.ink, w);
  const X = c.extra;
  const sway = Math.sin(p.t * 3.1) * 4 + p.motion * Math.sin(p.t * 11) * 7;
  const hw = look.headwear ?? 'none';
  const hideTopHair = hw === 'beanie' || hw === 'bandana' || hw === 'cap' || hw === 'tophat';

  // ---------- tóc phía sau đầu ----------
  const backHair = (
    <g id={`${prefix}-hair-back`}>
      {look.hair === 'bun' && <circle cx={-R * 0.55} cy={-R * 0.72} r={R * 0.34} {...sp(c.hair)} />}
      {look.hair === 'bob' && <path d={`M ${-R * 1.02} ${R * 0.1} C ${-R * 1.15} ${-R * 1.05} ${R * 0.7} ${-R * 1.2} ${R * 0.9} ${-R * 0.3} L ${R * 0.2} ${R * 0.55} L ${-R * 0.95} ${R * 0.75} Z`} {...sp(c.hair)} />}
      {look.hair === 'braid' && (
        <g transform={`rotate(${sway * 0.6} ${-R * 0.7} ${R * 0.1})`}>
          {[0, 1, 2, 3].map((i) => (
            <ellipse key={i} cx={-R * 0.8 - i * 4} cy={R * (0.25 + i * 0.32)} rx={R * 0.17} ry={R * 0.2} {...sp(c.hair, 6)} />
          ))}
          <circle cx={-R * 0.82 - 16} cy={R * 1.42} r={9} {...sp(X.tie ?? c.accent, 4)} />
        </g>
      )}
      {look.hair === 'tuft' && (
        <path
          id={`${prefix}-hair-tuft`}
          transform={`rotate(${sway} 10 ${-R * 0.92})`}
          d={`M ${-14} ${-R * 0.9} L ${12} ${-R * 1.34} L ${2} ${-R * 1.2} L ${38} ${-R * 1.52} L ${28} ${-R * 1.18} L ${46} ${-R * 1.24} L ${32} ${-R * 0.88} Z`}
          {...sp(c.hair)}
        />
      )}
      {hw === 'bandana' && (
        <path transform={`rotate(${sway * 1.5} ${-R * 0.85} ${-R * 0.2})`} d={`M ${-R * 0.85} ${-R * 0.25} L ${-R * 1.3} ${-R * 0.05} L ${-R * 1.2} ${R * 0.12} Z M ${-R * 0.85} ${-R * 0.2} L ${-R * 1.25} ${R * 0.3} L ${-R * 1.05} ${R * 0.35} Z`} {...sp(X.hat ?? c.accent, 6)} />
      )}
    </g>
  );

  // ---------- tóc phía trước (mảng tóc trên đỉnh) ----------
  const capHair = `M ${-R * 0.97} ${R * 0.25} C ${-R * 1.1} ${-R * 0.95} ${R * 0.55} ${-R * 1.2} ${R * 0.92} ${-R * 0.45} Q ${R * 0.4} ${-R * 0.62} ${-R * 0.1} ${-R * 0.45} C ${-R * 0.38} ${-R * 0.38} ${-R * 0.48} ${-R * 0.08} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.4} ${-R * 0.97} ${R * 0.25} Z`;
  let frontHair: React.ReactNode = null;
  if (look.hair === 'tuft')
    frontHair = (
      <path
        id={`${prefix}-hair`}
        d={`M ${-R * 0.97} ${R * 0.3} C ${-R * 1.12} ${-R * 0.9} ${R * 0.5} ${-R * 1.25} ${R * 0.92} ${-R * 0.5} L ${R * 0.66} ${-R * 0.46} L ${R * 0.52} ${-R * 0.6} L ${R * 0.32} ${-R * 0.44} L ${R * 0.1} ${-R * 0.58} L ${-R * 0.08} ${-R * 0.4} C ${-R * 0.36} ${-R * 0.36} ${-R * 0.48} ${-R * 0.08} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.4} ${-R * 0.97} ${R * 0.3} Z`}
        {...sp(c.hair)}
      />
    );
  else if (look.hair === 'short' || look.hair === 'braid' || look.hair === 'bun') frontHair = <path id={`${prefix}-hair`} d={capHair} {...sp(c.hair)} />;
  else if (look.hair === 'spiky')
    frontHair = (
      <path
        id={`${prefix}-hair`}
        d={`M ${-R * 0.97} ${R * 0.25} L ${-R * 1.12} ${-R * 0.35} L ${-R * 0.86} ${-R * 0.42} L ${-R * 0.92} ${-R * 0.95} L ${-R * 0.55} ${-R * 0.82} L ${-R * 0.4} ${-R * 1.3} L ${-R * 0.12} ${-R * 0.98} L ${R * 0.15} ${-R * 1.35} L ${R * 0.35} ${-R * 0.96} L ${R * 0.75} ${-R * 1.12} L ${R * 0.7} ${-R * 0.72} L ${R * 1.05} ${-R * 0.62} L ${R * 0.85} ${-R * 0.42} Q ${R * 0.4} ${-R * 0.6} ${-R * 0.1} ${-R * 0.45} C ${-R * 0.38} ${-R * 0.38} ${-R * 0.48} ${-R * 0.08} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.4} ${-R * 0.97} ${R * 0.25} Z`}
        {...sp(c.hair)}
      />
    );
  else if (look.hair === 'side')
    frontHair = (
      <path
        id={`${prefix}-hair`}
        d={`M ${-R * 0.97} ${R * 0.22} C ${-R * 1.12} ${-R * 1.0} ${R * 0.6} ${-R * 1.22} ${R * 0.98} ${-R * 0.42} C ${R * 0.6} ${-R * 0.78} ${R * 0.1} ${-R * 0.7} ${-R * 0.25} ${-R * 0.62} L ${-R * 0.32} ${-R * 0.7} C ${-R * 0.42} ${-R * 0.4} ${-R * 0.5} ${-R * 0.1} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.38} ${-R * 0.97} ${R * 0.22} Z`}
        {...sp(c.hair)}
      />
    );
  else if (look.hair === 'bald')
    frontHair = <path id={`${prefix}-hair`} d={`M ${-R * 0.98} ${R * 0.28} C ${-R * 1.04} ${-R * 0.3} ${-R * 0.78} ${-R * 0.52} ${-R * 0.52} ${-R * 0.46} Q ${-R * 0.58} ${-R * 0.1} ${-R * 0.44} ${R * 0.22} Q ${-R * 0.72} ${R * 0.42} ${-R * 0.98} ${R * 0.28} Z`} {...sp(c.hair)} />;
  else if (look.hair === 'bob')
    frontHair = (
      <path id={`${prefix}-hair`} d={`M ${-R * 0.95} ${R * 0.2} C ${-R * 1.1} ${-R * 1.0} ${R * 0.6} ${-R * 1.2} ${R * 0.95} ${-R * 0.35} Q ${R * 0.5} ${-R * 0.35} ${R * 0.3} ${-R * 0.62} Q ${0} ${-R * 0.3} ${-R * 0.45} ${-R * 0.5} Q ${-R * 0.55} ${0} ${-R * 0.95} ${R * 0.2} Z`} {...sp(c.hair)} />
    );

  // ---------- mũ / phụ kiện đầu ----------
  let headwear: React.ReactNode = null;
  if (hw === 'goggles')
    headwear = (
      <g id={`${prefix}-goggles`}>
        <path d={`M ${-R * 0.97} ${-R * 0.34} Q ${0} ${-R * 0.98} ${R * 0.9} ${-R * 0.6}`} fill="none" stroke={c.ink} strokeWidth={22} strokeLinecap="round" />
        <path d={`M ${-R * 0.97} ${-R * 0.34} Q ${0} ${-R * 0.98} ${R * 0.9} ${-R * 0.6}`} fill="none" stroke={X.strap ?? '#5a3a22'} strokeWidth={10} strokeLinecap="round" />
        <rect x={R * 0.26} y={-R * 0.86} width={R * 0.2} height={14} rx={6} {...sp(X.brassShade ?? '#9c6524', 5)} />
        <circle cx={R * 0.12} cy={-R * 0.8} r={26} {...sp(X.brass ?? '#c9893a')} />
        <circle cx={R * 0.12} cy={-R * 0.8} r={15} {...sp(X.lens ?? '#9fe3ef', 5)} />
        <circle cx={R * 0.62} cy={-R * 0.75} r={23} {...sp(X.brass ?? '#c9893a')} />
        <circle cx={R * 0.62} cy={-R * 0.75} r={13} {...sp(X.lens ?? '#9fe3ef', 5)} />
        <path d={`M ${R * 0.06} ${-R * 0.86} q 6 -6 12 -4`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
        <path d={`M ${R * 0.57} ${-R * 0.81} q 5 -5 10 -3`} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
      </g>
    );
  else if (hw === 'beanie')
    headwear = (
      <g id={`${prefix}-beanie`}>
        <circle cx={-R * 0.05} cy={-R * 1.22} r={R * 0.2} transform={`rotate(${sway} 0 ${-R})`} {...sp(X.hatShade ?? c.accentShade)} />
        <path d={`M ${-R * 1.0} ${-R * 0.25} C ${-R * 1.05} ${-R * 1.25} ${R * 0.95} ${-R * 1.25} ${R * 0.98} ${-R * 0.35} Z`} {...sp(X.hat ?? c.accent)} />
        <path d={`M ${-R * 1.04} ${-R * 0.18} Q ${0} ${-R * 0.62} ${R * 1.02} ${-R * 0.3} L ${R * 0.98} ${-R * 0.55} Q ${0} ${-R * 0.85} ${-R * 1.0} ${-R * 0.42} Z`} {...sp(X.hatShade ?? c.accentShade)} />
        {[-0.6, -0.2, 0.2, 0.6].map((k) => (
          <line key={k} x1={R * k} y1={-R * 0.42 - (1 - Math.abs(k)) * R * 0.2} x2={R * k} y2={-R * 0.62 - (1 - Math.abs(k)) * R * 0.18} stroke={c.ink} strokeWidth={4} opacity={0.35} />
        ))}
      </g>
    );
  else if (hw === 'crown')
    headwear = (
      <g id={`${prefix}-crown`} transform={`rotate(-6 0 ${-R})`}>
        <path d={`M ${-R * 0.62} ${-R * 0.78} L ${-R * 0.7} ${-R * 1.32} L ${-R * 0.36} ${-R * 1.05} L ${0} ${-R * 1.45} L ${R * 0.36} ${-R * 1.05} L ${R * 0.7} ${-R * 1.32} L ${R * 0.62} ${-R * 0.78} Q 0 ${-R * 0.66} ${-R * 0.62} ${-R * 0.78} Z`} {...sp(X.gold ?? '#f2c14e')} />
        <path d={`M ${-R * 0.64} ${-R * 0.9} Q 0 ${-R * 0.8} ${R * 0.64} ${-R * 0.9}`} fill="none" stroke={X.goldShade ?? '#c99520'} strokeWidth={8} />
        <circle cx={0} cy={-R * 0.95} r={11} {...sp(X.gem ?? '#e4483f', 4)} />
        <circle cx={-R * 0.4} cy={-R * 0.92} r={8} {...sp(X.gem2 ?? '#2a9d8f', 4)} />
        <circle cx={R * 0.4} cy={-R * 0.92} r={8} {...sp(X.gem2 ?? '#2a9d8f', 4)} />
        {[-0.7, 0, 0.7].map((k) => (
          <circle key={k} cx={R * k} cy={k === 0 ? -R * 1.47 : -R * 1.34} r={8} {...sp('#fff7d6', 4)} />
        ))}
      </g>
    );
  else if (hw === 'tophat')
    headwear = (
      <g id={`${prefix}-tophat`} transform={`rotate(-8 0 ${-R * 0.8})`}>
        <path d={`M ${-R * 0.62} ${-R * 0.75} L ${-R * 0.55} ${-R * 1.65} Q 0 ${-R * 1.75} ${R * 0.55} ${-R * 1.65} L ${R * 0.62} ${-R * 0.75} Z`} {...sp(X.hat ?? '#26222f')} />
        <rect x={-R * 0.62} y={-R * 0.98} width={R * 1.24} height={R * 0.2} {...sp(X.hatBand ?? '#8e3b46', 5)} />
        <ellipse cx={0} cy={-R * 0.74} rx={R * 0.98} ry={R * 0.13} {...sp(X.hat ?? '#26222f')} />
      </g>
    );
  else if (hw === 'bandana')
    headwear = (
      <g id={`${prefix}-bandana`}>
        <path d={`M ${-R * 0.98} ${-R * 0.12} C ${-R * 1.05} ${-R * 1.2} ${R * 0.95} ${-R * 1.22} ${R * 0.97} ${-R * 0.42} Q ${0} ${-R * 0.62} ${-R * 0.98} ${-R * 0.12} Z`} {...sp(X.hat ?? c.accent)} />
        {[[-0.4, -0.8], [0.1, -0.95], [0.5, -0.7], [-0.7, -0.45], [0.05, -0.62]].map(([x, y], i) => (
          <circle key={i} cx={R * x} cy={R * y} r={6} fill="#fff" opacity={0.85} />
        ))}
        <circle cx={-R * 0.88} cy={-R * 0.22} r={14} {...sp(X.hatShade ?? c.accentShade, 5)} />
      </g>
    );
  else if (hw === 'cap')
    headwear = (
      <g id={`${prefix}-cap`}>
        <path d={`M ${-R * 0.95} ${-R * 0.3} C ${-R * 1.0} ${-R * 1.15} ${R * 0.85} ${-R * 1.2} ${R * 0.92} ${-R * 0.45} Z`} {...sp(X.hat ?? c.top)} />
        <path d={`M ${-R * 0.98} ${-R * 0.28} Q 0 ${-R * 0.62} ${R * 0.96} ${-R * 0.42} L ${R * 0.96} ${-R * 0.6} Q 0 ${-R * 0.82} ${-R * 0.98} ${-R * 0.46} Z`} {...sp(X.hatShade ?? c.topShade)} />
        <path d={`M ${R * 0.55} ${-R * 0.48} Q ${R * 1.15} ${-R * 0.5} ${R * 1.32} ${-R * 0.32} Q ${R * 0.95} ${-R * 0.28} ${R * 0.6} ${-R * 0.34} Z`} {...sp(c.ink, 4)} />
        <path d={`M ${R * 0.3} ${-R * 0.9} l 9 -18 l 9 18 l -9 9 Z`} {...sp(X.gold ?? '#f2c14e', 4)} />
      </g>
    );

  // ---------- râu ----------
  const fh = look.facialHair ?? 'none';
  const beard = fh === 'beard' && (
    <path id={`${prefix}-beard`} d={`M ${-R * 0.45} ${R * 0.15} Q ${-R * 0.5} ${R * 0.9} ${-R * 0.05} ${R * 1.25} Q ${R * 0.35} ${R * 1.5} ${R * 0.7} ${R * 1.05} Q ${R * 1.0} ${R * 0.7} ${R * 0.95} ${R * 0.32} Q ${R * 0.45} ${R * 0.42} ${-R * 0.45} ${R * 0.15} Z`} {...sp(X.beard ?? c.hair)} />
  );
  const mustache =
    fh === 'mustache' || fh === 'beard' ? (
      <path id={`${prefix}-mustache`} d={`M ${R * 0.4} ${R * 0.4} Q ${R * 0.55} ${R * 0.3} ${R * 0.75} ${R * 0.37} Q ${R * 0.95} ${R * 0.3} ${R * 1.04} ${R * 0.44} Q ${R * 0.86} ${R * 0.5} ${R * 0.72} ${R * 0.45} Q ${R * 0.55} ${R * 0.52} ${R * 0.4} ${R * 0.4} Z`} {...sp(X.beard ?? c.hair, 5)} />
    ) : fh === 'thin' ? (
      <path id={`${prefix}-mustache`} d={`M ${R * 0.38} ${R * 0.38} Q ${R * 0.6} ${R * 0.4} ${R * 0.78} ${R * 0.43} Q ${R * 0.95} ${R * 0.4} ${R * 1.06} ${R * 0.3}`} fill="none" stroke={c.hair} strokeWidth={6} strokeLinecap="round" />
    ) : null;

  // ---------- kính ----------
  const ew = look.eyewear ?? 'none';
  const eyewear =
    ew === 'round' ? (
      <g id={`${prefix}-glasses`} fill="none" stroke={X.frame ?? c.ink} strokeWidth={6}>
        <circle cx={R * 0.12} cy={R * 0.1} r={25} fill="#ffffff" fillOpacity={0.12} />
        <circle cx={R * 0.58} cy={R * 0.1} r={27} fill="#ffffff" fillOpacity={0.12} />
        <path d={`M ${R * 0.12 + 25} ${R * 0.08} Q ${R * 0.35} ${R * 0.0} ${R * 0.58 - 27} ${R * 0.08}`} />
        <path d={`M ${R * 0.12 - 25} ${R * 0.08} L ${-R * 0.5} ${R * 0.02}`} />
      </g>
    ) : ew === 'monocle' ? (
      <g id={`${prefix}-monocle`}>
        <circle cx={R * 0.58} cy={R * 0.1} r={28} fill="#ffffff" fillOpacity={0.15} stroke={X.gold ?? '#c9893a'} strokeWidth={7} />
        <path d={`M ${R * 0.58} ${R * 0.1 + 28} Q ${R * 0.5} ${R * 0.9} ${R * 0.2} ${R * 1.1}`} fill="none" stroke={X.gold ?? '#c9893a'} strokeWidth={3} />
      </g>
    ) : null;

  // ---------- mũi ----------
  const nose =
    look.nose === 'long' ? (
      <path id={`${prefix}-nose`} d={`M ${R * 0.86} ${R * 0.08} Q ${R * 1.3} ${R * 0.3} ${R * 1.28} ${R * 0.36} Q ${R * 1.1} ${R * 0.4} ${R * 0.88} ${R * 0.38}`} {...sp(c.skin, 6)} />
    ) : look.nose === 'round' ? (
      <ellipse id={`${prefix}-nose`} cx={R * 0.95} cy={R * 0.3} rx={19} ry={17} {...sp(c.skin, 6)} />
    ) : look.nose === 'big' ? (
      <ellipse id={`${prefix}-nose`} cx={R * 0.98} cy={R * 0.28} rx={25} ry={21} {...sp(X.nose ?? c.skin, 6)} />
    ) : (
      <ellipse id={`${prefix}-nose`} cx={R * 0.93} cy={R * 0.3} rx={15} ry={13} {...sp(c.skin, 6)} />
    );

  return (
    <g id={`${prefix}-head`}>
      {backHair}
      <path
        id={`${prefix}-skull`}
        d={`M ${-R * 0.95} ${-R * 0.1} C ${-R} ${-R * 1.05} ${R * 0.95} ${-R * 1.08} ${R * 0.98} ${-R * 0.08} C ${R * 1.02} ${R * 0.6} ${R * 0.55} ${R * 0.95} ${R * 0.05} ${R * 0.95} C ${-R * 0.55} ${R * 0.95} ${-R * 0.95} ${R * 0.55} ${-R * 0.95} ${-R * 0.1} Z`}
        {...sp(c.skin)}
      />
      {look.hair === 'bob' && <g id={`${prefix}-ear`} />}
      {(!hideTopHair || look.hair === 'braid') && frontHair}
      {hideTopHair && look.hair !== 'none' && look.hair !== 'bald' && <path d={`M ${-R * 0.97} ${R * 0.25} Q ${-R * 1.02} ${-R * 0.15} ${-R * 0.75} ${-R * 0.25} Q ${-R * 0.5} ${0} ${-R * 0.42} ${R * 0.2} Q ${-R * 0.7} ${R * 0.4} ${-R * 0.97} ${R * 0.25} Z`} {...sp(c.hair)} />}
      {look.hair !== 'bob' && (
        <g id={`${prefix}-ear`}>
          <ellipse cx={-R * 0.6} cy={R * 0.14} rx={17} ry={23} {...sp(c.skin, 6)} />
          <path d={`M ${-R * 0.6 + 6} ${R * 0.14 - 10} Q ${-R * 0.6 - 6} ${R * 0.14} ${-R * 0.6 + 4} ${R * 0.14 + 10}`} fill="none" stroke={c.skinShade} strokeWidth={5} strokeLinecap="round" />
        </g>
      )}
      {look.hair === 'bob' && frontHair}
      {headwear}
      {beard}
      <Face def={def} prefix={prefix} expr={p.expr} viseme={p.viseme} t={p.t} />
      {mustache}
      {eyewear}
      {nose}
    </g>
  );
}
