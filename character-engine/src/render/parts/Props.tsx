import type { PropId } from '../../engine/types';
import { shapeProps } from '../primitives';

/** Đạo cụ cầm tay; điểm cầm ở (0,0), vật dựng đứng hướng lên (y âm). */
export function Prop({ id, ink }: { id: PropId; ink: string }) {
  const sp = (f: string, w = 6) => shapeProps(f, ink, w);
  switch (id) {
    case 'lightbulb':
      return (
        <g id="prop-lightbulb">
          <circle cx={0} cy={-62} r={44} fill="#fff6b0" opacity={0.45} />
          <path d="M -26 -70 A 30 30 0 1 1 26 -70 Q 18 -50 14 -34 L -14 -34 Q -18 -50 -26 -70 Z" {...sp('#ffe066')} />
          <rect x={-15} y={-34} width={30} height={22} rx={5} {...sp('#a9b4c2', 5)} />
          <path d="M -8 -62 L -2 -48 L 4 -62" fill="none" stroke="#e08a00" strokeWidth={4} strokeLinejoin="round" />
        </g>
      );
    case 'scroll':
      return (
        <g id="prop-scroll">
          <rect x={-22} y={-88} width={44} height={86} rx={6} {...sp('#f3e2b8')} />
          <rect x={-30} y={-96} width={60} height={14} rx={7} {...sp('#c9893a', 5)} />
          <rect x={-30} y={-10} width={60} height={14} rx={7} {...sp('#c9893a', 5)} />
          {[-66, -52, -38].map((y) => (
            <line key={y} x1={-12} y1={y} x2={12} y2={y} stroke="#9c7a4a" strokeWidth={4} strokeLinecap="round" />
          ))}
        </g>
      );
    case 'magnifier':
      return (
        <g id="prop-magnifier">
          <rect x={-7} y={-40} width={14} height={46} rx={6} {...sp('#7a4a2a', 5)} />
          <circle cx={0} cy={-72} r={32} {...sp('#bfe9f2')} />
          <path d="M -14 -86 Q -4 -96 10 -90" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
        </g>
      );
    case 'wrench':
      return (
        <g id="prop-wrench">
          <path d="M -8 4 L -8 -70 Q -30 -76 -26 -100 L -12 -88 L 0 -92 L 4 -106 Q 22 -96 14 -76 L 8 -70 L 8 4 Q 0 10 -8 4 Z" {...sp('#b8c2cc')} />
        </g>
      );
    case 'book':
      return (
        <g id="prop-book">
          <rect x={-34} y={-74} width={68} height={84} rx={6} {...sp('#c0392b')} />
          <rect x={-26} y={-66} width={50} height={14} rx={3} fill="#f2b632" />
          <line x1={-24} y1={-74} x2={-24} y2={10} stroke="#7d2219" strokeWidth={6} />
        </g>
      );
    case 'coin':
      return (
        <g id="prop-coin">
          <circle cx={0} cy={-34} r={30} {...sp('#f2c14e')} />
          <circle cx={0} cy={-34} r={19} fill="none" stroke="#c99520" strokeWidth={5} />
        </g>
      );
    case 'moneybag':
      // túi vải buộc dây, cầm ở cổ túi; thân túi treo bên dưới tay
      return (
        <g id="prop-moneybag">
          <path d="M -16 6 Q -70 40 -66 104 Q -60 150 0 152 Q 60 150 66 104 Q 70 40 16 6 Z" {...sp('#c9a46a')} />
          <path d="M -40 70 Q -46 110 -20 136" fill="none" stroke="#a7834c" strokeWidth={6} strokeLinecap="round" />
          <rect x={-22} y={-2} width={44} height={16} rx={8} {...sp('#8a5a36', 5)} />
          <path d="M -12 -2 L -22 -22 M 12 -2 L 22 -22" stroke={ink} strokeWidth={6} strokeLinecap="round" />
          <text x={0} y={118} textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight={900} fontSize={54} fill="#2f7d3a" stroke={ink} strokeWidth={4} paintOrder="stroke">$</text>
        </g>
      );
    case 'cash':
      return (
        <g id="prop-cash">
          <rect x={-40} y={-56} width={80} height={44} rx={5} {...sp('#8fd18b')} />
          <rect x={-40} y={-44} width={80} height={44} rx={5} {...sp('#a5dea0')} />
          <rect x={-10} y={-46} width={20} height={48} fill="#f2e4b8" stroke={ink} strokeWidth={4} />
          <circle cx={-26} cy={-22} r={8} fill="none" stroke="#4f9a4b" strokeWidth={4} />
          <circle cx={26} cy={-22} r={8} fill="none" stroke="#4f9a4b" strokeWidth={4} />
        </g>
      );
    case 'teacup':
      return (
        <g id="prop-teacup">
          <path d="M -30 -50 L 30 -50 Q 28 -8 0 -6 Q -28 -8 -30 -50 Z" {...sp('#fdf6ec')} />
          <path d="M 28 -42 Q 48 -40 42 -24 Q 38 -16 24 -18" fill="none" stroke={ink} strokeWidth={6} />
          <ellipse cx={0} cy={-4} rx={40} ry={8} {...sp('#fdf6ec', 5)} />
          <path d="M -24 -46 L 24 -46" stroke="#e98aa6" strokeWidth={6} />
          <path d="M -8 -62 Q -16 -76 -6 -88 M 8 -62 Q 0 -78 10 -92" fill="none" stroke="#c9c2b8" strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case 'badge':
      return (
        <g id="prop-badge">
          <path d="M 0 -84 L 12 -60 L 38 -58 L 18 -40 L 24 -14 L 0 -28 L -24 -14 L -18 -40 L -38 -58 L -12 -60 Z" {...sp('#f2c14e')} />
          <circle cx={0} cy={-46} r={10} fill="#c99520" />
        </g>
      );
    default:
      return null;
  }
}
