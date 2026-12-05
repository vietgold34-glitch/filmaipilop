/** Phông vẽ bằng code, phong cách đồ chơi: màu pastel, viền mực dày, bóng mềm. Toạ độ thế giới 1080×1920, mặt đất y≈1500. */
import { rand } from './keys';

const INK = '#1d1a2b';
const sp = (fill: string, w = 6) => ({ fill, stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const });

function Clouds({ t, y = 260 }: { t: number; y?: number }) {
  return (
    <g opacity={0.95}>
      {[0, 1, 2, 3].map((i) => {
        const x = ((i * 520 + t * (14 + i * 4)) % 2600) - 800;
        const yy = y + i * 90 * (i % 2 ? 1 : -0.4);
        return (
          <g key={i} transform={`translate(${x} ${yy}) scale(${0.8 + (i % 3) * 0.25})`}>
            <ellipse cx={0} cy={0} rx={130} ry={54} fill="#fff" />
            <ellipse cx={-70} cy={10} rx={80} ry={44} fill="#fff" />
            <ellipse cx={60} cy={-24} rx={90} ry={60} fill="#fff" />
            <ellipse cx={10} cy={24} rx={150} ry={30} fill="#eaf4fb" />
          </g>
        );
      })}
    </g>
  );
}

function Windows({ x, y, w, h, cols, rows, color = '#fff6d8' }: { x: number; y: number; w: number; h: number; cols: number; rows: number; color?: string }) {
  const out = [];
  const cw = w / cols,
    rh = h / rows;
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      out.push(<rect key={`${c}-${r}`} x={x + c * cw + cw * 0.2} y={y + r * rh + rh * 0.18} width={cw * 0.6} height={rh * 0.6} rx={8} {...sp(color, 4)} />);
  return <g>{out}</g>;
}

/** Mặt tiền ngân hàng cổ điển: trán tường tam giác, cột trắng, bậc thềm, cửa gỗ. */
export function BankFacade({ x = 540, ground = 1380 }: { x?: number; ground?: number }) {
  const w = 680,
    left = x - w / 2,
    top = ground - 760;
  return (
    <g id="bank-facade">
      <rect x={left + 20} y={top + 150} width={w - 40} height={610} {...sp('#f3ead8')} />
      <rect x={left + 20} y={top + 150} width={w - 40} height={40} fill="#e2d5bb" />
      <path d={`M ${left - 10} ${top + 160} L ${x} ${top} L ${left + w + 10} ${top + 160} Z`} {...sp('#efe2c6')} />
      <path d={`M ${left + 60} ${top + 140} L ${x} ${top + 40} L ${left + w - 60} ${top + 140} Z`} fill="#e2d1ad" />
      <rect x={left - 20} y={top + 150} width={w + 40} height={34} rx={6} {...sp('#e6d7b8')} />
      <rect x={x - 170} y={top + 196} width={340} height={86} rx={14} {...sp('#2f5d50')} />
      <text x={x} y={top + 262} textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight={900} fontSize={66} fill="#f6d77a" letterSpacing={10}>BANK</text>
      {[0, 1, 2, 3].map((i) => {
        const cx = left + 90 + i * ((w - 180) / 3);
        if (i === 1 || i === 2) {
          return (
            <g key={i}>
              <rect x={cx - 34} y={top + 300} width={68} height={ground - top - 330} {...sp('#fbf7ee')} />
              <rect x={cx - 14} y={top + 310} width={10} height={ground - top - 350} fill="#e5dccb" />
              <rect x={cx - 46} y={top + 290} width={92} height={22} rx={5} {...sp('#efe6d3', 5)} />
            </g>
          );
        }
        return (
          <g key={i}>
            <rect x={cx - 34} y={top + 300} width={68} height={ground - top - 330} {...sp('#fbf7ee')} />
            <rect x={cx - 14} y={top + 310} width={10} height={ground - top - 350} fill="#e5dccb" />
            <rect x={cx - 46} y={top + 290} width={92} height={22} rx={5} {...sp('#efe6d3', 5)} />
          </g>
        );
      })}
      {/* cửa */}
      <path d={`M ${x - 95} ${ground - 30} L ${x - 95} ${top + 420} Q ${x} ${top + 330} ${x + 95} ${top + 420} L ${x + 95} ${ground - 30} Z`} {...sp('#7a4a2a')} />
      <line x1={x} y1={top + 380} x2={x} y2={ground - 30} stroke={INK} strokeWidth={6} />
      <circle cx={x - 22} cy={ground - 200} r={9} fill="#f2c14e" stroke={INK} strokeWidth={4} />
      <circle cx={x + 22} cy={ground - 200} r={9} fill="#f2c14e" stroke={INK} strokeWidth={4} />
      {/* bậc thềm */}
      <rect x={left - 10} y={ground - 34} width={w + 20} height={34} {...sp('#ddd2bc')} />
      <rect x={left - 40} y={ground - 4} width={w + 80} height={30} {...sp('#cfc3aa')} />
    </g>
  );
}

function Lamp({ x, ground }: { x: number; ground: number }) {
  return (
    <g>
      <rect x={x - 10} y={ground - 420} width={20} height={420} {...sp('#3d4a5c', 5)} />
      <rect x={x - 26} y={ground - 20} width={52} height={24} rx={6} {...sp('#3d4a5c', 5)} />
      <path d={`M ${x - 34} ${ground - 420} L ${x + 34} ${ground - 420} L ${x + 22} ${ground - 500} L ${x - 22} ${ground - 500} Z`} {...sp('#ffe9a8', 5)} />
      <rect x={x - 30} y={ground - 512} width={60} height={16} rx={6} {...sp('#3d4a5c', 5)} />
    </g>
  );
}

function Tree({ x, ground, s = 1 }: { x: number; ground: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${ground}) scale(${s})`}>
      <rect x={-14} y={-200} width={28} height={200} {...sp('#8a5a36', 5)} />
      <circle cx={0} cy={-250} r={110} {...sp('#7fb069')} />
      <circle cx={-60} cy={-210} r={70} {...sp('#8cc275')} />
      <circle cx={50} cy={-300} r={60} fill="#9bd083" />
    </g>
  );
}

/** Đường phố trước ngân hàng. k = mức khói/mực đỏ phủ không khí (0..1). */
export function Street({ t, k = 0, bank = true }: { t: number; k?: number; bank?: boolean }) {
  const ground = 1380;
  return (
    <g id="bg-street">
      <defs>
        <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd0ee" />
          <stop offset="0.75" stopColor="#fde6c4" />
        </linearGradient>
        <linearGradient id="st-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5d6474" />
          <stop offset="1" stopColor="#474d5b" />
        </linearGradient>
      </defs>
      <rect x={-1200} y={-400} width={3480} height={2800} fill="url(#st-sky)" />
      <Clouds t={t} />
      {/* nhà phố xa */}
      {[
        [-900, 520, '#f4b6a0'],
        [-560, 640, '#a7c7e7'],
        [-260, 560, '#f6d28b'],
        [1120, 600, '#b7d9a8'],
        [1420, 520, '#d9b8e0'],
        [1720, 640, '#f4b6a0'],
      ].map(([x, h, c], i) => (
        <g key={i}>
          <rect x={x as number} y={ground - (h as number)} width={280} height={h as number} rx={10} {...sp(c as string)} />
          <rect x={(x as number) - 10} y={ground - (h as number) - 10} width={300} height={30} rx={8} {...sp('#ffffff', 5)} opacity={0.9} />
          <Windows x={x as number} y={ground - (h as number) + 50} w={280} h={(h as number) - 120} cols={3} rows={Math.floor(((h as number) - 120) / 110)} />
        </g>
      ))}
      <Tree x={-60} ground={ground} s={0.95} />
      <Tree x={1140} ground={ground} s={0.85} />
      {bank && <BankFacade x={540} ground={ground} />}
      {/* vỉa hè */}
      <rect x={-1200} y={ground} width={3480} height={200} {...sp('#d9cdb8')} />
      {Array.from({ length: 18 }, (_, i) => (
        <line key={i} x1={-1200 + i * 200} y1={ground + 4} x2={-1240 + i * 200} y2={ground + 196} stroke="#c4b79f" strokeWidth={5} />
      ))}
      <rect x={-1200} y={ground + 200} width={3480} height={26} {...sp('#b9ad96')} />
      <rect x={-1200} y={ground + 226} width={3480} height={800} fill="url(#st-road)" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={-1200 + i * 320} y={ground + 380} width={170} height={20} rx={8} fill="#f2e6b8" />
      ))}
      <Lamp x={-160} ground={ground + 120} />
      <Lamp x={1240} ground={ground + 120} />
      {k > 0 && <rect x={-1200} y={-400} width={3480} height={2800} fill="#e0213a" opacity={0.28 * k} style={{ mixBlendMode: 'multiply' }} />}
    </g>
  );
}

/** Sảnh ngân hàng: tường kem, quầy giao dịch có song chắn, đồng hồ, cửa két tròn. */
export function BankInside({ t }: { t: number }) {
  const floor = 1440;
  const clockA = (t * 6) % 360;
  return (
    <g id="bg-bank">
      <rect x={-1200} y={-400} width={3480} height={floor + 400} fill="#f4e7cf" />
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={-1200 + i * 160} y={-400} width={80} height={floor + 400} fill="#efdfc2" />
      ))}
      <rect x={-1200} y={floor - 300} width={3480} height={300} fill="#c98b5c" />
      <rect x={-1200} y={floor - 310} width={3480} height={22} {...sp('#a86f45', 5)} />
      {/* đồng hồ */}
      <g transform="translate(250 330)">
        <circle r={92} {...sp('#fffaf0', 8)} />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1={0} y1={-74} x2={0} y2={-62} stroke={INK} strokeWidth={6} transform={`rotate(${i * 30})`} />
        ))}
        <line x1={0} y1={0} x2={0} y2={-58} stroke={INK} strokeWidth={8} strokeLinecap="round" transform={`rotate(${clockA})`} />
        <line x1={0} y1={0} x2={0} y2={-40} stroke={INK} strokeWidth={10} strokeLinecap="round" transform={`rotate(${clockA / 12 + 120})`} />
      </g>
      {/* cửa két */}
      <g transform="translate(860 700)">
        <circle r={250} {...sp('#9aa7b5', 8)} />
        <circle r={200} {...sp('#b9c4cf', 6)} />
        {Array.from({ length: 8 }, (_, i) => (
          <circle key={i} cx={Math.cos((i * Math.PI) / 4) * 226} cy={Math.sin((i * Math.PI) / 4) * 226} r={12} fill="#6f7c8a" stroke={INK} strokeWidth={4} />
        ))}
        <g transform={`rotate(${t * 4})`}>
          <circle r={70} {...sp('#d8dee5', 6)} />
          {[0, 60, 120].map((a) => (
            <rect key={a} x={-8} y={-130} width={16} height={260} rx={8} {...sp('#d8dee5', 5)} transform={`rotate(${a})`} />
          ))}
        </g>
        <text y={300} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={44} fill="#6f7c8a">VAULT</text>
      </g>
      {/* sàn caro */}
      <rect x={-1200} y={floor} width={3480} height={900} fill="#e9e1d2" />
      {Array.from({ length: 44 }, (_, i) => (
        <rect key={i} x={-1200 + i * 80 * 1} y={floor + ((i % 2) * 60)} width={80} height={60} fill="#d4c7b0" />
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={`b${i}`} x={-1200 + i * 120} y={floor + 120 + ((i % 2) * 90)} width={120} height={90} fill="#d4c7b0" />
      ))}
      <rect x={-1200} y={floor} width={3480} height={8} fill="#a89b84" />
    </g>
  );
}

/** Quầy giao dịch (vẽ phía trước nhân vật đứng sau quầy). */
export function Counter({ x, y, w = 1300 }: { x: number; y: number; w?: number }) {
  return (
    <g id="counter">
      {/* kính + song chắn phía trên quầy */}
      {Array.from({ length: Math.floor(w / 130) + 1 }, (_, i) => (
        <rect key={i} x={x - w / 2 + i * 130 - 6} y={y - 520} width={12} height={520} fill="#c9a24a" stroke={INK} strokeWidth={4} />
      ))}
      <rect x={x - w / 2 - 20} y={y - 540} width={w + 40} height={30} rx={8} {...sp('#d9b45a')} />
      <rect x={x - 140} y={y - 470} width={280} height={70} rx={10} {...sp('#2f5d50', 5)} />
      <text x={x} y={y - 420} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={40} fill="#f6d77a" letterSpacing={4}>TELLER</text>
      <rect x={x - w / 2 - 30} y={y - 20} width={w + 60} height={44} rx={10} {...sp('#8a5a36')} />
      <rect x={x - w / 2} y={y + 24} width={w} height={420} {...sp('#a86f45')} />
      {Array.from({ length: Math.floor(w / 260) }, (_, i) => (
        <rect key={i} x={x - w / 2 + 40 + i * 260} y={y + 70} width={200} height={320} rx={14} fill="none" stroke="#7a4a2a" strokeWidth={8} />
      ))}
    </g>
  );
}

/** Nền tối có đèn rọi cho cận cảnh đồ vật. */
export function Closeup({ t, color = '#3a2f4a' }: { t: number; color?: string }) {
  return (
    <g id="bg-closeup">
      <defs>
        <radialGradient id="cu-g" cx="50%" cy="45%" r="70%">
          <stop offset="0" stopColor="#6d5a86" />
          <stop offset="1" stopColor={color} />
        </radialGradient>
      </defs>
      <rect x={-1200} y={-400} width={3480} height={2800} fill="url(#cu-g)" />
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={i} cx={rand(i) * 1080} cy={((rand(i + 50) * 1920 - t * (10 + rand(i + 9) * 30)) % 1920 + 1920) % 1920} r={3 + rand(i + 3) * 6} fill="#fff" opacity={0.12} />
      ))}
    </g>
  );
}

/** Bản vẽ kỹ thuật xanh (giải thích cơ chế). */
export function Blueprint({ t }: { t: number }) {
  return (
    <g id="bg-blueprint">
      <rect x={-1200} y={-400} width={3480} height={2800} fill="#1f4f8a" />
      {Array.from({ length: 60 }, (_, i) => (
        <line key={`v${i}`} x1={-1200 + i * 60} y1={-400} x2={-1200 + i * 60} y2={2400} stroke="#3b6fae" strokeWidth={i % 5 ? 2 : 4} />
      ))}
      {Array.from({ length: 48 }, (_, i) => (
        <line key={`h${i}`} x1={-1200} y1={-400 + i * 60} x2={2280} y2={-400 + i * 60} stroke="#3b6fae" strokeWidth={i % 5 ? 2 : 4} />
      ))}
      <rect x={40} y={40} width={1000} height={1840} fill="none" stroke="#cfe3ff" strokeWidth={6} strokeDasharray="30 16" opacity={0.6 + 0.1 * Math.sin(t * 3)} />
    </g>
  );
}

/** Đồn cảnh sát: tường xanh xám, bảng chứng cứ, bàn. */
export function Station({ t }: { t: number }) {
  const floor = 1440;
  return (
    <g id="bg-station">
      <rect x={-1200} y={-400} width={3480} height={floor + 400} fill="#c9d6e2" />
      <rect x={-1200} y={floor - 360} width={3480} height={360} fill="#9fb2c6" />
      <rect x={-1200} y={floor - 370} width={3480} height={20} {...sp('#7e93a9', 5)} />
      {/* bảng chứng cứ */}
      <rect x={120} y={260} width={840} height={560} rx={18} {...sp('#c9a06a', 8)} />
      <rect x={150} y={290} width={780} height={500} rx={10} fill="#d8b47f" />
      <text x={540} y={250} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={60} fill="#2c3e57">EVIDENCE</text>
      <path d="M 250 400 L 540 560 L 820 420" fill="none" stroke="#d12b3a" strokeWidth={6} />
      {[[250, 400], [540, 560], [820, 420]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 80} y={y - 70} width={160} height={120} fill="#fffaf0" stroke={INK} strokeWidth={4} transform={`rotate(${(i - 1) * 6} ${x} ${y})`} />
          <circle cx={x} cy={y - 64} r={12} fill="#d12b3a" stroke={INK} strokeWidth={3} />
          <text x={x} y={y + 6} textAnchor="middle" fontSize={50}>{['🕶️', '💵', '👣'][i]}</text>
        </g>
      ))}
      <g transform="translate(910 120)">
        <path d="M 0 -60 L 16 -24 L 56 -20 L 26 6 L 34 46 L 0 26 L -34 46 L -26 6 L -56 -20 L -16 -24 Z" {...sp('#f2c14e', 5)} />
      </g>
      <rect x={-1200} y={floor} width={3480} height={900} fill="#8796a8" />
      <rect x={-1200} y={floor} width={3480} height={8} fill="#6b7a8c" />
      <circle cx={980} cy={140 + Math.sin(t * 2) * 4} r={0} />
    </g>
  );
}

/** Nền tia nắng (thẻ tiêu đề / thumbnail). */
export function Burst({ t, a = '#ffcf3f', b = '#ffb02e' }: { t: number; a?: string; b?: string }) {
  return (
    <g id="bg-burst">
      <rect x={-1200} y={-400} width={3480} height={2800} fill={a} />
      <g transform={`translate(540 900) rotate(${t * 8})`}>
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} d="M 0 0 L -170 -2400 L 170 -2400 Z" fill={b} transform={`rotate(${i * 20})`} />
        ))}
      </g>
    </g>
  );
}

export function Background({ kind, t, k }: { kind: string; t: number; k: number }) {
  switch (kind) {
    case 'street':
      return <Street t={t} k={k} />;
    case 'street-plain':
      return <Street t={t} k={k} bank={false} />;
    case 'bank':
      return <BankInside t={t} />;
    case 'closeup':
      return <Closeup t={t} />;
    case 'closeup-red':
      return <Closeup t={t} color="#4a1420" />;
    case 'blueprint':
      return <Blueprint t={t} />;
    case 'station':
      return <Station t={t} />;
    case 'burst':
      return <Burst t={t} />;
    case 'burst-red':
      return <Burst t={t} a="#e5304a" b="#c91d38" />;
    default:
      return <rect x={-1200} y={-400} width={3480} height={2800} fill="#f2cfa3" />;
  }
}
