import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getCharacter, identityFingerprint } from '../src/characters';
import { forwardKinematics, aimArm, ANKLE_H } from '../src/engine/skeleton';
import { REST, ACTIONS, ACTION_IDS } from '../src/engine/actions';
import { parseScene } from '../src/engine/script';
import { evaluateActor, placeTrack } from '../src/engine/timeline';
import { analyzeSamples, visemeAt, fromRhubarb } from '../src/engine/lipsync/analyze';
import { EXPRESSION_IDS } from '../src/engine/expressions';

const kit = getCharacter('kit');
const load = (f: string) => JSON.parse(readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8'));

describe('skeleton', () => {
  it('tư thế nghỉ: chân chạm đất, đầu ở trên cùng', () => {
    const fk = forwardKinematics(kit, REST);
    expect(Math.abs(fk.ankleFront.y + ANKLE_H)).toBeLessThan(3);
    expect(fk.head.y).toBeLessThan(fk.chest.y);
    expect(fk.chest.y).toBeLessThan(fk.pelvis.y);
  });
  it('IK chỉ tay: cổ tay nằm trên đường từ vai tới mục tiêu', () => {
    const target = { x: 400, y: -700 };
    const a = aimArm(kit, REST, 'Front', target);
    const fk = forwardKinematics(kit, { ...REST, shoulderFront: a.shoulder, elbowFront: 0 });
    const s = fk.shoulderFront,
      w = fk.wristFront;
    const ang = (x: number, y: number) => Math.atan2(y, x);
    expect(Math.abs(ang(w.x - s.x, w.y - s.y) - ang(target.x - s.x, target.y - s.y))).toBeLessThan(0.02);
  });
});

describe('timeline', () => {
  const scene = parseScene(load('hero-showcase.json'));
  const actor = scene.actors[0];
  it('đi bộ tới đúng điểm đích và quay mặt theo hướng đi', () => {
    const end = evaluateActor(actor, 1.7 + 2.2 - 0.001);
    expect(end.x).toBeCloseTo(860, 0);
    expect(end.facing).toBe(1);
    const run = evaluateActor(actor, 4.5);
    expect(run.facing).toBe(-1);
  });
  it('nhảy: bay lên rồi tiếp đất', () => {
    const mid = evaluateActor(actor, 5.5 + 1.3 * 0.55);
    const land = evaluateActor(actor, 5.5 + 1.3 + 0.3);
    expect(mid.pose.rootY).toBeLessThan(-150);
    expect(Math.abs(land.pose.rootY)).toBeLessThan(10);
  });
  it('tất định: cùng thời điểm → cùng trạng thái (render song song an toàn)', () => {
    const placed = placeTrack(actor);
    for (const t of [0, 3.3, 7.77, 12.01]) expect(evaluateActor(actor, t, 0, placed)).toEqual(evaluateActor(actor, t));
  });
  it('mọi hành động cho ra số hữu hạn', () => {
    for (const id of ACTION_IDS)
      for (const t of [0, 0.3, 1, 2.5]) {
        const p = ACTIONS[id].fn({ def: kit, t, dur: 2, dist: t * 200, moving: true, seed: 1, target: { x: 300, y: -600 } });
        for (const v of Object.values(p)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      }
  });
});

describe('JSON & nhận diện nhân vật', () => {
  it('các ví dụ hợp lệ', () => {
    expect(() => parseScene(load('hero-showcase.json'))).not.toThrow();
    expect(() => parseScene(load('hero-talk.json'))).not.toThrow();
  });
  it('từ chối ghi đè ngoại hình trong kịch bản', () => {
    const s = load('hero-showcase.json');
    s.actors[0].palette = { top: '#ff0000' };
    expect(() => parseScene(s)).toThrow(/palette/);
  });
  it('từ chối nhân vật / biểu cảm không tồn tại', () => {
    const s = load('hero-showcase.json');
    s.actors[0].character = 'nobody';
    expect(() => parseScene(s)).toThrow(/nobody/);
    const s2 = load('hero-showcase.json');
    s2.actors[0].expressions[0].name = 'grumpy';
    expect(() => parseScene(s2)).toThrow();
  });
  it('định nghĩa nhân vật bị đóng băng', () => {
    expect(() => {
      (kit.palette as { top: string }).top = '#000';
    }).toThrow();
  });
  it('dấu vân tay Kit cố định (đổi ngoại hình phải tăng version + cập nhật test)', () => {
    expect(identityFingerprint(kit)).toMatchInlineSnapshot(`"kit@1#bc5bcabb"`);
  });
  it('có đủ 15 biểu cảm', () => expect(EXPRESSION_IDS.length).toBe(15));
});

describe('lip-sync', () => {
  it('im lặng → X, tiếng to → miệng mở', () => {
    const sr = 16000;
    const s = new Float32Array(sr * 2);
    for (let i = sr * 0.5; i < sr * 1.5; i++) s[i] = 0.6 * Math.sin((2 * Math.PI * 180 * i) / sr) * (0.6 + 0.4 * Math.sin(i / 900));
    const d = analyzeSamples(s, sr, 30);
    expect(visemeAt(d, 0.1)).toBe('X');
    expect(['C', 'D', 'E', 'F', 'B']).toContain(visemeAt(d, 1.0));
    expect(visemeAt(d, 1.9)).toBe('X');
  });
  it('nhập được JSON Rhubarb', () => {
    const d = fromRhubarb({ mouthCues: [{ start: 0, end: 0.2, value: 'D' }, { start: 0.2, end: 0.5, value: 'A' }] }, 1);
    expect(visemeAt(d, 1.1)).toBe('D');
    expect(visemeAt(d, 1.3)).toBe('A');
    expect(visemeAt(d, 0.5)).toBe(null);
  });
});
