import { ROSTER, hasCharacter, getCharacter, identityFingerprint } from '../../characters';
import { CharacterSVG } from '../../render/CharacterSVG';
import { ACTIONS } from '../../engine/actions';
import { getExpression } from '../../engine/expressions';
import { forwardKinematics } from '../../engine/skeleton';

function Avatar({ id }: { id: string }) {
  const def = getCharacter(id);
  const pose = ACTIONS.idle.fn({ def, t: 0, dur: 1, dist: 0, moving: false, seed: 0 });
  const head = forwardKinematics(def, pose).head;
  const state = { key: `avatar-${id}`, def, x: 0, y: 0, scale: 1, facing: 1 as const, pose, expression: getExpression('happy'), viseme: null, prop: 'none' as const, time: 1 };
  return (
    <svg viewBox={`${head.x - 130} ${head.y - 140} 260 260`} className="avatar">
      <CharacterSVG state={state} />
    </svg>
  );
}

export function CharacterList({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  return (
    <div className="panel chars">
      <h3>Nhân vật ({ROSTER.filter((r) => hasCharacter(r.id)).length}/10)</h3>
      <ul>
        {ROSTER.map((r) => {
          const ready = hasCharacter(r.id);
          return (
            <li key={r.id} className={`${ready ? 'ready' : 'planned'} ${selected === r.id ? 'sel' : ''}`} onClick={() => ready && onSelect(r.id)} title={ready ? identityFingerprint(getCharacter(r.id)) : 'Làm ở giai đoạn 2'}>
              {ready ? <Avatar id={r.id} /> : <div className="avatar ghost">?</div>}
              <div>
                <b>
                  {r.code} · {r.name}
                </b>
                <small>{ready ? r.role : `${r.role} — giai đoạn 2`}</small>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
