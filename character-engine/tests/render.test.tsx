import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getCharacter, listCharacters, identityFingerprint } from '../src/characters';
import { CharacterSVG } from '../src/render/CharacterSVG';
import { ACTIONS, ACTION_IDS } from '../src/engine/actions';
import { getExpression, EXPRESSION_IDS } from '../src/engine/expressions';
import type { ActorState } from '../src/engine/types';

const kit = getCharacter('kit');
const PARTS = ['head', 'skull', 'hair', 'hair-tuft', 'goggles', 'ear', 'nose', 'face', 'eye-front', 'eye-back', 'brow-front', 'brow-back', 'mouth', 'neck', 'torso', 'jacket', 'scarf', 'arm-front', 'forearm-front', 'hand-front', 'arm-back', 'forearm-back', 'hand-back', 'leg-front', 'shin-front', 'foot-front', 'leg-back', 'shin-back', 'foot-back'];

function state(action: keyof typeof ACTIONS, expr: string, t = 0.7, def = kit): ActorState {
  const pose = ACTIONS[action].fn({ def, t, dur: 2, dist: 100, moving: true, seed: 0, target: { x: 300, y: -500 } });
  return { key: def.id, def, x: 540, y: 1500, scale: 1, facing: 1, pose, expression: getExpression(expr), viseme: 'D', prop: 'lightbulb', time: t + 1 };
}

describe('SVG nhân vật', () => {
  it('có đủ bộ phận tách biệt với id riêng', () => {
    const svg = renderToStaticMarkup(<svg><CharacterSVG state={state('idle', 'neutral')} /></svg>);
    for (const p of PARTS) expect(svg).toContain(`id="kit-${p}"`);
  });
  it('mọi hành động × biểu cảm đều giữ nguyên bộ màu nhận diện, không NaN', () => {
    for (const a of ACTION_IDS)
      for (const e of EXPRESSION_IDS) {
        const svg = renderToStaticMarkup(<svg><CharacterSVG state={state(a, e)} /></svg>);
        expect(svg).not.toContain('NaN');
        for (const col of [kit.palette.top, kit.palette.accent, kit.palette.hair, kit.palette.shoe]) expect(svg).toContain(col);
      }
  });
});

const COMMON = ['head', 'skull', 'ear', 'nose', 'face', 'eye-front', 'eye-back', 'brow-front', 'brow-back', 'mouth', 'neck', 'torso', 'arm-front', 'forearm-front', 'hand-front', 'arm-back', 'forearm-back', 'hand-back', 'leg-front', 'shin-front', 'foot-front', 'leg-back', 'shin-back', 'foot-back'];

describe('dàn 10 nhân vật', () => {
  const all = listCharacters();
  it('đủ 10 nhân vật, ID và mã không trùng', () => {
    expect(all.length).toBe(10);
    expect(new Set(all.map((d) => d.id)).size).toBe(10);
    expect(new Set(all.map((d) => d.code)).size).toBe(10);
  });
  it('mỗi nhân vật có bộ màu riêng (không ai trùng tổ hợp áo + tóc + da)', () => {
    const keys = all.map((d) => `${d.palette.top}|${d.palette.hair}|${d.palette.skin}`);
    expect(new Set(keys).size).toBe(10);
  });
  it('mọi nhân vật × hành động × biểu cảm: đủ bộ phận, giữ màu nhận diện, không NaN', () => {
    for (const def of all)
      for (const a of ACTION_IDS)
        for (const e of EXPRESSION_IDS) {
          const svg = renderToStaticMarkup(<svg><CharacterSVG state={state(a, e, 0.7, def)} /></svg>);
          expect(svg).not.toContain('NaN');
          for (const p of COMMON) expect(svg).toContain(`id="${def.id}-${p}"`);
          for (const col of [def.palette.top, def.palette.skin]) expect(svg).toContain(col);
        }
  });
  it('dấu vân tay nhận diện cố định', () => {
    expect(Object.fromEntries(all.map((d) => [d.code, identityFingerprint(d)]))).toMatchSnapshot();
  });
});
