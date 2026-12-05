import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getCharacter } from '../src/characters';
import { CharacterSVG } from '../src/render/CharacterSVG';
import { ACTIONS, ACTION_IDS } from '../src/engine/actions';
import { getExpression, EXPRESSION_IDS } from '../src/engine/expressions';
import type { ActorState } from '../src/engine/types';

const kit = getCharacter('kit');
const PARTS = ['head', 'skull', 'hair', 'hair-tuft', 'goggles', 'ear', 'nose', 'face', 'eye-front', 'eye-back', 'brow-front', 'brow-back', 'mouth', 'neck', 'torso', 'jacket', 'scarf', 'arm-front', 'forearm-front', 'hand-front', 'arm-back', 'forearm-back', 'hand-back', 'leg-front', 'shin-front', 'foot-front', 'leg-back', 'shin-back', 'foot-back'];

function state(action: keyof typeof ACTIONS, expr: string, t = 0.7): ActorState {
  const pose = ACTIONS[action].fn({ def: kit, t, dur: 2, dist: 100, moving: true, seed: 0, target: { x: 300, y: -500 } });
  return { key: 'kit', def: kit, x: 540, y: 1500, scale: 1, facing: 1, pose, expression: getExpression(expr), viseme: 'D', prop: 'lightbulb', time: t + 1 };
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
