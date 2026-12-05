import { EXPRESSIONS } from '../../engine/expressions';
import { ACTIONS, ACTION_IDS } from '../../engine/actions';
import type { ArmsOverlay, PropId } from '../../engine/types';
import type { QuickState } from '../quickScene';

const ARMS: { id: ArmsOverlay; label: string }[] = [
  { id: 'none', label: 'Không' },
  { id: 'point', label: 'Chỉ tay' },
  { id: 'hold', label: 'Cầm đồ' },
  { id: 'wave', label: 'Vẫy' },
];
const PROPS: { id: PropId; label: string }[] = [
  { id: 'lightbulb', label: '💡 Bóng đèn' },
  { id: 'scroll', label: '📜 Cuộn giấy' },
  { id: 'magnifier', label: '🔍 Kính lúp' },
  { id: 'wrench', label: '🔧 Cờ lê' },
  { id: 'book', label: '📕 Sách' },
  { id: 'coin', label: '🪙 Đồng xu' },
  { id: 'moneybag', label: '💰 Túi tiền' },
  { id: 'cash', label: '💵 Cọc tiền' },
  { id: 'teacup', label: '☕ Tách trà' },
  { id: 'badge', label: '⭐ Phù hiệu' },
];

export function Pickers({ q, set }: { q: QuickState; set: (p: Partial<QuickState>) => void }) {
  return (
    <div className="panel pickers">
      <h3>Biểu cảm</h3>
      <div className="grid">
        {EXPRESSIONS.map((e) => (
          <button key={e.id} className={q.expression === e.id ? 'on' : ''} onClick={() => set({ expression: e.id })}>
            {e.label}
          </button>
        ))}
      </div>
      <h3>Hành động</h3>
      <div className="grid">
        {ACTION_IDS.map((a) => (
          <button key={a} className={q.action === a ? 'on' : ''} onClick={() => set({ action: a })}>
            {ACTIONS[a].label}
          </button>
        ))}
      </div>
      <h3>Lớp tay (chồng lên hành động)</h3>
      <div className="grid g4">
        {ARMS.map((a) => (
          <button key={a.id} className={q.arms === a.id ? 'on' : ''} onClick={() => set({ arms: a.id })}>
            {a.label}
          </button>
        ))}
      </div>
      <h3>Đồ vật cầm tay</h3>
      <div className="grid">
        {PROPS.map((p) => (
          <button key={p.id} className={q.prop === p.id ? 'on' : ''} onClick={() => set({ prop: p.id })}>
            {p.label}
          </button>
        ))}
      </div>
      <h3>Hướng & phông</h3>
      <div className="grid g4">
        <button className={q.facing === 1 ? 'on' : ''} onClick={() => set({ facing: 1 })}>
          → Phải
        </button>
        <button className={q.facing === -1 ? 'on' : ''} onClick={() => set({ facing: -1 })}>
          ← Trái
        </button>
        {(['studio', 'lab', 'transparent'] as const).map((b) => (
          <button key={b} className={q.background === b ? 'on' : ''} onClick={() => set({ background: b })}>
            {b === 'studio' ? 'Studio' : b === 'lab' ? 'Phòng lab' : 'Trong suốt'}
          </button>
        ))}
      </div>
    </div>
  );
}
