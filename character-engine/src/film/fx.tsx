/** Hiệu ứng tất định theo thời gian: nổ mực, khói đỏ, loé sáng, tiền bay, vạch tốc độ... */
import type { FilmFx } from './types';
import { rand } from './keys';
import { clamp, ease } from '../engine/math';

const INK = '#1d1a2b';

function Puff({ x, y, r, fill, o }: { x: number; y: number; r: number; fill: string; o: number }) {
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill={fill} />
      <circle cx={x - r * 0.55} cy={y + r * 0.2} r={r * 0.7} fill={fill} />
      <circle cx={x + r * 0.5} cy={y - r * 0.25} r={r * 0.75} fill={fill} />
      <circle cx={x + r * 0.2} cy={y + r * 0.35} r={r * 0.6} fill={fill} opacity={0.8} />
    </g>
  );
}

export function Fx({ fx, lt, W, H }: { fx: FilmFx; lt: number; W: number; H: number }) {
  const p = (lt - fx.t) / fx.dur;
  if (p < 0 || p > 1) return null;
  const x = fx.x ?? W / 2,
    y = fx.y ?? H / 2,
    a = fx.amount ?? 1,
    s = fx.seed ?? 1,
    e = lt - fx.t;
  switch (fx.kind) {
    case 'flash':
      return <rect x={-2000} y={-2000} width={6000} height={6000} fill={fx.color ?? '#fff'} opacity={a * (1 - ease('power2.out')(p))} />;
    case 'burst': {
      // loé trắng → vòng nổ → mây mực đỏ bung ra + giọt mực văng
      const g = ease('expo.out')(clamp(e / 0.5));
      const fade = 1 - clamp((p - 0.7) / 0.3);
      return (
        <g>
          {e < 0.25 && <circle cx={x} cy={y} r={60 + 900 * (e / 0.25)} fill="#fff7d6" opacity={1 - e / 0.25} />}
          <circle cx={x} cy={y} r={40 + 520 * g} fill="none" stroke="#ffe066" strokeWidth={40 * (1 - g)} opacity={1 - g} />
          {Array.from({ length: 14 }, (_, i) => {
            const ang = rand(i + s) * Math.PI * 2;
            const d = (120 + rand(i + 20 + s) * 360) * g * a;
            const r = (90 + rand(i + 40 + s) * 120) * (0.4 + 0.6 * g);
            return <Puff key={i} x={x + Math.cos(ang) * d} y={y + Math.sin(ang) * d * 0.8 - e * 40} r={r} fill={i % 3 ? '#e0213a' : '#ff4d61'} o={0.92 * fade} />;
          })}
          {Array.from({ length: 22 }, (_, i) => {
            const ang = rand(i + 70 + s) * Math.PI * 2;
            const v = 700 + rand(i + 90 + s) * 900;
            const px = x + Math.cos(ang) * v * e;
            const py = y + Math.sin(ang) * v * e + 900 * e * e;
            return <circle key={`d${i}`} cx={px} cy={py} r={10 + rand(i + 5) * 16} fill="#b30f27" stroke={INK} strokeWidth={3} opacity={fade} />;
          })}
        </g>
      );
    }
    case 'smoke': {
      const g = ease('power2.out')(clamp(p * 2.2));
      const fade = 1 - clamp((p - 0.85) / 0.15);
      return (
        <g>
          {Array.from({ length: 18 }, (_, i) => {
            const ang = rand(i * 3 + s) * Math.PI * 2;
            const d = (200 + rand(i + 200 + s) * 800) * g;
            const r = (180 + rand(i + 300 + s) * 220) * (0.5 + g * 0.8);
            const drift = Math.sin(e * 0.8 + i) * 30;
            return <Puff key={i} x={x + Math.cos(ang) * d + drift} y={y + Math.sin(ang) * d * 0.9 - e * 30} r={r} fill={i % 2 ? '#e5304a' : '#f2566a'} o={0.55 * a * fade} />;
          })}
        </g>
      );
    }
    case 'bills': {
      return (
        <g>
          {Array.from({ length: 16 }, (_, i) => {
            const st = rand(i + s) * 0.4;
            const q = e - st;
            if (q < 0) return null;
            const bx = x + (rand(i + 10 + s) - 0.5) * 700 + Math.sin(q * 4 + i) * 60;
            const by = y - (500 + rand(i + 30) * 500) * q + 260 * q * q;
            const r = q * (200 + rand(i) * 300) * (i % 2 ? 1 : -1);
            return (
              <g key={i} transform={`translate(${bx} ${by}) rotate(${r}) scale(${0.8 + 0.3 * Math.sin(q * 9 + i)} 1)`} opacity={1 - clamp((p - 0.8) / 0.2)}>
                <rect x={-50} y={-24} width={100} height={48} rx={5} fill={fx.color ?? '#9fd89b'} stroke={INK} strokeWidth={4} />
                <circle cx={0} cy={0} r={13} fill="none" stroke="#4f9a4b" strokeWidth={4} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'speedlines':
      return (
        <g opacity={a * (1 - clamp((p - 0.8) / 0.2))}>
          {Array.from({ length: 14 }, (_, i) => {
            const yy = rand(i + s) * H;
            const len = 200 + rand(i + 9) * 400;
            const xx = ((rand(i + 3) * W * 2 - e * 2600 * (0.6 + rand(i))) % (W * 2) + W * 2) % (W * 2) - W / 2;
            return <rect key={i} x={xx} y={yy} width={len} height={8 + rand(i) * 8} rx={6} fill="#fff" opacity={0.6} />;
          })}
        </g>
      );
    case 'shockwave': {
      const g = ease('power2.out')(p);
      return <circle cx={x} cy={y} r={50 + 1200 * g} fill="none" stroke={fx.color ?? '#fff'} strokeWidth={60 * (1 - g)} opacity={0.8 * (1 - g)} />;
    }
    case 'vignette':
      return (
        <g>
          <defs>
            <radialGradient id={`vig-${s}`} cx="50%" cy="45%" r="70%">
              <stop offset="0.45" stopColor="#000" stopOpacity={0} />
              <stop offset="1" stopColor={fx.color ?? '#000'} stopOpacity={0.75 * a} />
            </radialGradient>
          </defs>
          <rect x={0} y={0} width={W} height={H} fill={`url(#vig-${s})`} opacity={clamp(p * 6) * (1 - clamp((p - 0.92) / 0.08))} />
        </g>
      );
    case 'alarm':
      return <rect x={0} y={0} width={W} height={H} fill="none" stroke="#ff2a40" strokeWidth={80} opacity={0.5 * a * (0.5 + 0.5 * Math.sin(e * 12))} />;
    case 'sparkle':
      return (
        <g>
          {Array.from({ length: 8 }, (_, i) => {
            const ang = (i / 8) * Math.PI * 2 + e;
            const d = 120 + 80 * Math.sin(e * 3 + i);
            const sc = 0.5 + 0.5 * Math.sin(e * 8 + i * 2);
            return (
              <path key={i} d="M 0 -30 L 8 -8 L 30 0 L 8 8 L 0 30 L -8 8 L -30 0 L -8 -8 Z" fill={fx.color ?? '#fff3a0'} stroke={INK} strokeWidth={3} transform={`translate(${x + Math.cos(ang) * d} ${y + Math.sin(ang) * d}) scale(${sc})`} />
            );
          })}
        </g>
      );
    case 'dust':
      return (
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} cx={x + (i - 2.5) * 30 - e * 200 * (i % 2 ? 1 : -1)} cy={y - e * 80 - rand(i) * 20} r={20 + e * 90} fill="#e8dcc8" opacity={0.7 * (1 - p)} />
          ))}
        </g>
      );
    default:
      return null;
  }
}
