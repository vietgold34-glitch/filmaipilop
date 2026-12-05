/** Đồ vật trong cảnh (vẽ bằng code). k = tham số riêng: mức nhuộm đỏ, x-quang, đèn nháy... */
import { Counter } from './backgrounds';
import { rand } from './keys';

const INK = '#1d1a2b';
const sp = (fill: string, w = 6) => ({ fill, stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const });

export function mix(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a),
    B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, k))).toString(16).padStart(2, '0')).join('');
}
const RED = '#d4172f';

/** Cọc tiền nhìn nghiêng 3/4. stain 0..1 */
export function CashBundle({ stain = 0, w = 260, h = 120 }: { stain?: number; w?: number; h?: number }) {
  const g1 = mix('#9fd89b', RED, stain),
    g2 = mix('#7fc27b', '#a3122a', stain),
    band = mix('#f2e4b8', '#f0a0a8', stain);
  return (
    <g>
      <path d={`M ${-w / 2} ${-h / 2} L ${-w / 2 + 40} ${-h / 2 - 34} L ${w / 2 + 40} ${-h / 2 - 34} L ${w / 2} ${-h / 2} Z`} {...sp(g1, 5)} />
      <path d={`M ${w / 2} ${-h / 2} L ${w / 2 + 40} ${-h / 2 - 34} L ${w / 2 + 40} ${h / 2 - 34} L ${w / 2} ${h / 2} Z`} {...sp(g2, 5)} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={6} {...sp(g1, 5)} />
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={w / 2 + 4} y1={-h / 2 + h * f - 4} x2={w / 2 + 36} y2={-h / 2 + h * f - 34} stroke={g2} strokeWidth={3} opacity={0.8} />
      ))}
      <ellipse cx={0} cy={0} rx={h * 0.32} ry={h * 0.32} fill="none" stroke={mix('#4f9a4b', '#7d0d1d', stain)} strokeWidth={5} />
      <text x={0} y={h * 0.16} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={h * 0.42} fill={mix('#4f9a4b', '#7d0d1d', stain)}>$</text>
      <rect x={-w * 0.36} y={-h / 2 - 2} width={46} height={h + 4} fill={band} stroke={INK} strokeWidth={4} />
      <path d={`M ${-w * 0.36} ${-h / 2} L ${-w * 0.36 + 40} ${-h / 2 - 34} L ${-w * 0.36 + 86} ${-h / 2 - 34} L ${-w * 0.36 + 46} ${-h / 2} Z`} fill={band} stroke={INK} strokeWidth={4} />
      {stain > 0.05 &&
        Array.from({ length: 7 }, (_, i) => (
          <circle key={i} cx={(rand(i) - 0.5) * w * 0.9} cy={(rand(i + 7) - 0.5) * h * 0.8} r={(8 + rand(i + 3) * 18) * stain} fill="#9c0b22" opacity={0.7} />
        ))}
    </g>
  );
}

/** Gói mực nhuộm: trông như cọc tiền; xray 0..1 lộ lõi bên trong (bình mực, pin, ăng-ten), đèn đỏ nháy. */
export function DyePack({ xray = 0, t }: { xray?: number; t: number }) {
  const w = 260,
    h = 120;
  const blink = Math.sin(t * 10) > 0 ? 1 : 0.25;
  return (
    <g>
      <g opacity={1 - xray * 0.78}>
        <CashBundle />
      </g>
      {xray > 0.01 && (
        <g opacity={xray}>
          <rect x={-w / 2 + 30} y={-h / 2 + 18} width={w - 60} height={h - 36} rx={14} fill="#2d2a3a" stroke="#ffffff" strokeWidth={4} strokeDasharray="12 8" />
          <rect x={-w / 2 + 44} y={-h / 2 + 28} width={110} height={h - 56} rx={18} fill={RED} stroke="#fff" strokeWidth={4} />
          <text x={-w / 2 + 99} y={6} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={24} fill="#fff">DYE</text>
          <rect x={w / 2 - 96} y={-h / 2 + 28} width={56} height={h - 56} rx={8} fill="#7fd3ff" stroke="#fff" strokeWidth={4} />
          <path d={`M ${w / 2 - 68} ${-h / 2 + 28} L ${w / 2 - 68} ${-h / 2 - 50}`} stroke="#fff" strokeWidth={5} />
          <circle cx={w / 2 - 68} cy={-h / 2 - 54} r={8} fill="#fff" />
          <circle cx={w / 2 - 110} cy={0} r={9} fill="#ff3b3b" opacity={blink} />
          <circle cx={w / 2 - 110} cy={0} r={20} fill="#ff3b3b" opacity={blink * 0.3} />
        </g>
      )}
    </g>
  );
}

/** Túi tiền lớn đứng một mình. stain 0..1 */
export function MoneyBag({ stain = 0 }: { stain?: number }) {
  const c = mix('#c9a46a', '#c4263c', stain);
  return (
    <g>
      <ellipse cx={0} cy={6} rx={170} ry={26} fill="#000" opacity={0.18} />
      <path d="M -40 -250 Q -190 -170 -180 -70 Q -170 0 0 0 Q 170 0 180 -70 Q 190 -170 40 -250 Z" {...sp(c)} />
      <path d="M -120 -150 Q -140 -80 -90 -40" fill="none" stroke={mix('#a7834c', '#8d1428', stain)} strokeWidth={8} strokeLinecap="round" />
      <rect x={-56} y={-270} width={112} height={34} rx={16} {...sp(mix('#8a5a36', '#7a1324', stain))} />
      <path d="M -40 -270 Q -60 -320 -20 -330 M 40 -270 Q 60 -320 20 -330" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      <text x={0} y={-70} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={130} fill={mix('#2f7d3a', '#5d0a17', stain)} stroke={INK} strokeWidth={6} paintOrder="stroke">$</text>
      {stain > 0.05 &&
        Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={(rand(i + 30) - 0.5) * 280} cy={-40 - rand(i + 40) * 190} r={(10 + rand(i + 50) * 22) * stain} fill="#8d0c22" opacity={0.65} />
        ))}
    </g>
  );
}

/** Miệng túi mở nhìn từ trên: nhiều cọc tiền, một cọc phát sáng đỏ (k = độ sáng nghi ngờ). */
export function BagOpen({ k = 0, t }: { k?: number; t: number }) {
  return (
    <g>
      <path d="M -430 -140 Q -470 380 0 420 Q 470 380 430 -140 Z" {...sp('#c9a46a', 8)} />
      <ellipse cx={0} cy={-140} rx={430} ry={150} {...sp('#3b2a1c', 8)} />
      <g>
        {[
          [-210, -150, -12],
          [40, -190, 8],
          [230, -120, -6],
          [-90, -60, 4],
          [150, -40, 14],
          [-260, -40, -20],
        ].map(([x, y, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(0.9)`}>
            <CashBundle />
          </g>
        ))}
        <g transform="translate(-20 -110) rotate(-4) scale(0.95)">
          {k > 0 && <ellipse cx={20} cy={-20} rx={200} ry={110} fill="#ff2a40" opacity={k * (0.35 + 0.25 * Math.sin(t * 9))} />}
          <DyePack xray={0} t={t} />
          {k > 0 && <circle cx={150} cy={-60} r={14} fill="#ff2a40" opacity={k * (Math.sin(t * 10) > 0 ? 1 : 0.2)} />}
        </g>
      </g>
      <path d="M -430 -140 Q -400 60 0 70 Q 400 60 430 -140" fill="none" stroke={INK} strokeWidth={8} />
      <path d="M -300 120 Q -320 260 -200 330" fill="none" stroke="#a7834c" strokeWidth={10} strokeLinecap="round" />
    </g>
  );
}

/** Đống tiền bị nhuộm (k = mức nhuộm). */
export function BillPile({ k = 1 }: { k?: number }) {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 6);
    const x = ((i % 6) - 2.5) * 120 + (row % 2) * 50 + (rand(i) - 0.5) * 40;
    const y = -row * 70 - rand(i + 5) * 20;
    out.push(
      <g key={i} transform={`translate(${x} ${y}) rotate(${(rand(i + 11) - 0.5) * 40}) scale(0.55)`}>
        <CashBundle stain={k * (0.75 + rand(i + 2) * 0.25)} />
      </g>,
    );
  }
  return (
    <g>
      <ellipse cx={0} cy={40} rx={420} ry={50} fill="#000" opacity={0.2} />
      {out}
    </g>
  );
}

/** Xe cảnh sát nhìn ngang, k = đèn nháy (0/1). */
export function PoliceCar({ k = 1, t }: { k?: number; t: number }) {
  const on = Math.sin(t * 14) > 0;
  return (
    <g>
      <ellipse cx={0} cy={6} rx={330} ry={26} fill="#000" opacity={0.22} />
      <path d="M -320 -40 L -320 -140 Q -300 -170 -230 -175 L -150 -270 Q -130 -290 -90 -290 L 120 -290 Q 160 -290 180 -270 L 250 -175 Q 320 -170 330 -130 L 330 -40 Z" {...sp('#f7f7f7')} />
      <path d="M -320 -140 L 330 -140 L 330 -60 L -320 -60 Z" fill="#26324a" />
      <text x={0} y={-82} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={52} fill="#fff">POLICE</text>
      <path d="M -130 -265 L -60 -265 L -60 -185 L -200 -185 Z" {...sp('#bfe9f2', 5)} />
      <path d="M -30 -265 L 110 -265 Q 140 -265 160 -240 L 205 -185 L -30 -185 Z" {...sp('#bfe9f2', 5)} />
      <rect x={-70} y={-322} width={140} height={34} rx={10} {...sp('#3d4a5c', 5)} />
      <rect x={-64} y={-318} width={62} height={26} rx={8} fill={k && on ? '#ff3344' : '#7a2630'} />
      <rect x={2} y={-318} width={62} height={26} rx={8} fill={k && !on ? '#3d8bff' : '#1f3a66'} />
      {k > 0 && <circle cx={on ? -34 : 34} cy={-305} r={90} fill={on ? '#ff3344' : '#3d8bff'} opacity={0.25} />}
      {[-200, 200].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-30} r={62} {...sp('#2b2b36')} />
          <circle cx={x} cy={-30} r={26} fill="#c9ced6" stroke={INK} strokeWidth={5} />
        </g>
      ))}
    </g>
  );
}

/** Nhãn chú thích có mũi tên. */
export function Label({ text, color = '#fff', bg = '#1d1a2b', size = 52 }: { text: string; color?: string; bg?: string; size?: number }) {
  const w = text.length * size * 0.66 + 60;
  return (
    <g>
      <rect x={-w / 2} y={-size * 0.95} width={w} height={size * 1.45} rx={18} fill={bg} stroke="#fff" strokeWidth={5} />
      <text x={0} y={0} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={size} fill={color}>
        {text}
      </text>
    </g>
  );
}

/** Thẻ chứng cứ treo. */
export function EvidenceTag({ text = 'EVIDENCE' }: { text?: string }) {
  return (
    <g>
      <path d="M 0 -40 Q 20 -120 80 -150" fill="none" stroke={INK} strokeWidth={5} />
      <path d="M -150 -40 L 150 -40 L 190 30 L 150 100 L -150 100 Z" {...sp('#fff3c4')} transform="rotate(-6)" />
      <circle cx={160} cy={30} r={12} fill="#fff" stroke={INK} strokeWidth={4} transform="rotate(-6)" />
      <text x={0} y={50} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={54} fill="#c4263c" transform="rotate(-6)">
        {text}
      </text>
    </g>
  );
}

function Arrow() {
  return <path d="M -80 -20 L 30 -20 L 30 -60 L 110 0 L 30 60 L 30 20 L -80 20 Z" {...sp('#ffd23f')} />;
}

function Question() {
  return (
    <text x={0} y={0} textAnchor="middle" fontFamily="'Arial Black', Arial" fontWeight={900} fontSize={200} fill="#ffd23f" stroke={INK} strokeWidth={10} paintOrder="stroke">
      ?
    </text>
  );
}

function Handcuffs() {
  return (
    <g>
      <circle cx={-60} cy={0} r={46} fill="none" stroke="#9aa7b5" strokeWidth={18} />
      <circle cx={60} cy={0} r={46} fill="none" stroke="#9aa7b5" strokeWidth={18} />
      <circle cx={-60} cy={0} r={46} fill="none" stroke={INK} strokeWidth={4} />
      <circle cx={60} cy={0} r={46} fill="none" stroke={INK} strokeWidth={4} />
      <path d="M -14 0 L 14 0" stroke="#9aa7b5" strokeWidth={12} />
    </g>
  );
}

function Stopwatch() {
  return null;
}

export function Item({ kind, k, t, label }: { kind: string; k: number; t: number; label?: string }) {
  switch (kind) {
    case 'cash':
      return <CashBundle stain={k} />;
    case 'dyepack':
      return <DyePack xray={k} t={t} />;
    case 'moneybag':
      return <MoneyBag stain={k} />;
    case 'bag-open':
      return <BagOpen k={k} t={t} />;
    case 'pile':
      return <BillPile k={k} />;
    case 'police-car':
      return <PoliceCar k={k} t={t} />;
    case 'counter':
      return <Counter x={0} y={0} w={k > 0 ? k : 1300} />;
    case 'label':
      return <Label text={label ?? ''} />;
    case 'label-red':
      return <Label text={label ?? ''} bg="#c4263c" />;
    case 'tag':
      return <EvidenceTag text={label} />;
    case 'arrow':
      return <Arrow />;
    case 'question':
      return <Question />;
    case 'cuffs':
      return <Handcuffs />;
    case 'stopwatch':
      return <Stopwatch />;
    default:
      return null;
  }
}
