/**
 * "Why Banks Make Money Explode" — dựng film JSON từ timing.json (mốc từng câu) + lips.json (khẩu hình lời dẫn).
 * Chạy: npx tsx shorts/dye-pack/build.ts  → shorts/dye-pack/film.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FilmScript, Shot, FilmActor } from '../../src/film/types';
import type { LipsyncData } from '../../src/engine/types';

const DIR = dirname(fileURLToPath(import.meta.url));
const timing = JSON.parse(readFileSync(resolve(DIR, 'timing.json'), 'utf8')) as {
  total: number;
  lines: { i: number; text: string; t: number; dur: number; words: { w: string; t: number; e: number }[] }[];
};
const lips = JSON.parse(readFileSync(resolve(DIR, 'lips.json'), 'utf8')) as LipsyncData;
const L = timing.lines;
const S = (i: number) => L[i].t; // câu i bắt đầu
const E = (i: number) => L[i].t + L[i].dur; // câu i kết thúc
/** thời điểm từ (chứa chuỗi w) trong câu i */
const W = (i: number, w: string) => {
  const x = L[i].words.find((q) => q.w.toLowerCase().includes(w.toLowerCase()));
  if (!x) throw new Error(`không thấy "${w}" trong câu ${i}`);
  return x.t;
};
const TH = 0.2; // khung thumbnail

const shots: Shot[] = [];
/** thêm shot [a, b) — thời gian bên trong shot tính từ 0 */
function shot(a: number, b: number, s: Omit<Shot, 't' | 'dur'>) {
  shots.push({ t: +a.toFixed(3), dur: +(b - a).toFixed(3), ...s });
}
const r = (n: number) => +n.toFixed(3);
const narrator = (a: number): LipsyncData => ({ offset: -a, cues: lips.cues });

// ranh giới shot = đầu câu (cắt hơi sớm 0.1s cho nhịp nhanh)
const B = (i: number) => (i >= L.length ? timing.total : S(i) - 0.1);

/* 0 · Thumbnail 0.2s: túi tiền nổ mực đỏ, Slick hoảng hốt bị nhuộm đỏ */
shot(0, TH, {
  background: 'burst-red',
  camera: { zoom: 1, x: 540, y: 960 },
  actors: [
    {
      character: 'slick',
      start: { x: 360, y: 1760, scale: 1.55, facing: 1 },
      track: [{ t: 0, dur: 1, action: 'idle' }],
      expressions: [{ t: 0, name: 'shocked', blend: 0 }],
      dye: 0.55,
    },
  ],
  items: [{ kind: 'moneybag', x: 770, y: 1860, scale: 0.95, k: 0.8, rot: 8, front: true }],
  fx: [{ kind: 'burst', t: -0.1, dur: 1.2, x: 900, y: 1480, seed: 4, amount: 0.5 }],
  text: [
    { t: -1, dur: 5, text: 'WHY BANKS MAKE', x: 540, y: 300, size: 104, anim: 'fade' },
    { t: -1, dur: 5, text: 'MONEY\nEXPLODE', x: 540, y: 540, size: 170, fill: '#ffd23f', anim: 'fade', rot: -3 },
  ],
});

/* 1 · "He just stole fifty thousand dollars." — Slick chạy ra khỏi ngân hàng ôm túi tiền */
{
  const a = TH,
    b = B(1),
    d = b - a;
  shot(a, b, {
    background: 'street',
    camera: { zoom: [[0, 1.05], [d, 1.25, 'power1.inOut']], x: [[0, 560], [d, 700]], y: [[0, 1120], [d, 1180]] },
    actors: [
      {
        character: 'slick',
        start: { x: 540, y: 1420, scale: 0.95, facing: 1 },
        track: [
          { t: 0, dur: 0.35, action: 'hold', prop: 'moneybag' },
          { t: 0.35, dur: d - 0.35, action: 'run', to: { x: 860, y: 1500 }, arms: 'hold', prop: 'moneybag' },
        ],
        expressions: [{ t: 0, name: 'excited', blend: 0 }],
      },
    ],
    fx: [{ kind: 'alarm', t: 0, dur: d, screen: true, amount: 0.6 }],
    text: [{ t: r(W(0, 'fifty') - a), dur: d, text: '$50,000', x: 540, y: 420, size: 170, fill: '#9fe39a', rot: -4 }],
  });
}

/* 2 · "And he's already celebrating." — reo hò, tiền bay */
{
  const a = B(1),
    b = B(2),
    d = b - a;
  shot(a, b, {
    background: 'street-plain',
    enter: 'whip',
    camera: { zoom: 1.35, x: [[0, 560], [d, 540]], y: 1150 },
    actors: [
      {
        character: 'slick',
        start: { x: 470, y: 1480, scale: 1, facing: 1 },
        track: [
          { t: 0, dur: 0.6, action: 'jump', height: 160 },
          { t: 0.6, dur: d, action: 'cheer' },
        ],
        expressions: [{ t: 0, name: 'laugh', blend: 0 }],
      },
    ],
    items: [{ kind: 'moneybag', x: 700, y: 1490, scale: 0.55, rot: 6 }],
    fx: [{ kind: 'bills', t: 0.15, dur: d, x: 540, y: 1100, seed: 2 }, { kind: 'sparkle', t: 0, dur: d, x: 470, y: 860 }],
  });
}

/* 3 · "But there's one thing he doesn't know." — đẩy máy vào túi tiền, tối dần */
{
  const a = B(2),
    b = B(3),
    d = b - a;
  shot(a, b, {
    background: 'street-plain',
    camera: { zoom: [[0, 1.3], [d, 2.1, 'power2.in']], x: [[0, 560], [d, 650]], y: [[0, 1150], [d, 1300]] },
    actors: [
      {
        character: 'slick',
        start: { x: 470, y: 1480, scale: 1, facing: 1 },
        track: [{ t: 0, dur: d, action: 'hold', prop: 'moneybag' }],
        expressions: [{ t: 0, name: 'smug', blend: 0 }],
      },
    ],
    fx: [{ kind: 'vignette', t: 0, dur: d + 0.05, screen: true, amount: 1, seed: 3 }],
    text: [{ t: 0.5, dur: d, text: '?', x: 650, y: 1150, size: 160, fill: '#ffd23f', screen: false }],
  });
}

/* 4 · "Some of the money in his bag isn't ordinary cash." — cận miệng túi, một cọc phát sáng đỏ */
{
  const a = B(3),
    b = B(4),
    d = b - a,
    glow = W(3, "isn't") - a;
  shot(a, b, {
    background: 'closeup',
    enter: 'iris',
    camera: { zoom: [[0, 0.95], [d, 1.15, 'none']], x: 540, y: 1000 },
    items: [
      { kind: 'bag-open', x: 540, y: 1150, scale: 1, k: [[0, 0], [r(glow), 0], [r(glow + 0.3), 1]] },
      { kind: 'arrow', x: 160, y: 760, rot: 20, scale: 1.2, show: [r(glow + 0.2), 99], screen: false },
    ],
    shake: [{ t: r(glow), dur: 0.3, amp: 10 }],
  });
}

/* 5 · "You see, banks have a secret weapon called a dye pack." — Kit giải thích trong ngân hàng */
{
  const a = B(4),
    b = B(5),
    d = b - a,
    dp = W(4, 'dye') - a;
  shot(a, b, {
    background: 'bank',
    camera: { zoom: [[0, 1.15], [d, 1.25]], x: 540, y: 1100 },
    actors: [
      {
        character: 'kit',
        start: { x: 300, y: 1560, scale: 1.25, facing: 1 },
        track: [
          { t: 0, dur: r(dp - 0.3), action: 'talk' },
          { t: r(dp - 0.3), dur: d, action: 'point', target: { x: 780, y: 900 } },
        ],
        expressions: [{ t: 0, name: 'excited', blend: 0 }, { t: r(dp), name: 'smug' }],
        lipsync: narrator(a),
      },
    ],
    items: [
      { kind: 'dyepack', x: 780, y: [[0, 1000], [d, 960]], scale: [[0, 0], [0.35, 1.25, 'back.out(2)']], rot: -8 },
      { kind: 'label-red', label: 'DYE PACK', x: 780, y: 760, scale: [[r(dp), 0], [r(dp + 0.25), 1.1, 'back.out(2.5)']], show: [r(dp), 99] },
    ],
    fx: [{ kind: 'sparkle', t: 0.2, dur: d, x: 780, y: 960 }],
  });
}

/* 6 · "It looks exactly like a normal bundle of money." — hai cọc tiền giống hệt, x-quang lộ lõi */
{
  const a = B(5),
    b = B(6),
    d = b - a;
  shot(a, b, {
    background: 'blueprint',
    enter: 'whip',
    camera: { zoom: 1, x: 540, y: 960 },
    items: [
      { kind: 'cash', x: 520, y: 620, scale: 2.1, rot: -4 },
      { kind: 'dyepack', x: 520, y: 1160, scale: 2.1, rot: 3, k: [[0, 0], [r(d - 0.9), 0], [r(d - 0.5), 1]] },
      { kind: 'label', label: 'REAL', x: 520, y: 420, scale: 0.9 },
      { kind: 'label', label: 'REAL?', x: 520, y: 960, scale: 0.9, show: [0, r(d - 0.7)] },
      { kind: 'label-red', label: 'FAKE!', x: 520, y: 960, scale: [[r(d - 0.7), 0], [r(d - 0.5), 1, 'back.out(2.5)']], show: [r(d - 0.7), 99] },
    ],
    text: [{ t: 0.6, dur: d, text: '=', x: 880, y: 890, size: 200, fill: '#ffd23f' }],
  });
}

/* 7 · "And during a robbery, it can be slipped into the stolen cash." — Nana khéo léo thả gói mực vào túi */
{
  const a = B(6),
    b = B(7),
    d = b - a,
    slip = W(6, 'slipped') - a;
  shot(a, b, {
    background: 'bank',
    camera: { zoom: [[0, 1.05], [d, 1.15]], x: 560, y: 1100 },
    actors: [
      {
        character: 'nana',
        start: { x: 340, y: 1250, scale: 1.05, facing: 1 },
        track: [
          { t: 0, dur: r(slip - 0.2), action: 'hold', prop: 'cash' },
          { t: r(slip - 0.2), dur: 0.9, action: 'point', target: { x: 620, y: 1160 } },
          { t: r(slip + 0.7), dur: d, action: 'idle' },
        ],
        expressions: [{ t: 0, name: 'neutral', blend: 0 }, { t: r(slip + 0.5), name: 'smug' }],
      },
      {
        character: 'slick',
        start: { x: 900, y: 1640, scale: 1.05, facing: -1 },
        track: [{ t: 0, dur: d, action: 'idle' }],
        expressions: [{ t: 0, name: 'determined', blend: 0 }],
      },
    ],
    items: [
      { kind: 'counter', x: 360, y: 1250, k: 760, front: true },
      { kind: 'moneybag', x: 620, y: 1240, scale: 0.6, front: true },
      {
        kind: 'dyepack',
        x: [[r(slip - 0.1), 470], [r(slip + 0.5), 610, 'power2.in']],
        y: [[r(slip - 0.1), 1080], [r(slip + 0.25), 1000, 'power2.out'], [r(slip + 0.55), 1120, 'power2.in']],
        scale: 0.6,
        rot: [[r(slip), 0], [r(slip + 0.5), 40]],
        show: [r(slip - 0.1), r(slip + 0.55)],
        front: true,
      },
      { kind: 'label-red', label: 'DYE PACK', x: [[r(slip - 0.1), 470], [r(slip + 0.5), 610, 'power2.in']], y: 900, scale: 0.7, show: [r(slip - 0.1), r(slip + 0.55)], front: true },
    ],
    fx: [{ kind: 'sparkle', t: r(slip + 0.5), dur: 0.9, x: 620, y: 1080 }],
  });
}

/* 8 · "The robber grabs the bag, runs outside, and thinks he's rich." */
{
  const a = B(7),
    b = B(8),
    d = b - a,
    rich = W(7, 'rich') - a;
  shot(a, b, {
    background: 'street-plain',
    camera: { zoom: 1.1, x: [[0, 300], [d, 820, 'power1.inOut']], y: 1180 },
    actors: [
      {
        character: 'slick',
        start: { x: -100, y: 1500, scale: 0.95, facing: 1 },
        track: [
          { t: 0, dur: r(rich - 0.4), action: 'run', to: { x: 820 }, arms: 'hold', prop: 'moneybag' },
          { t: r(rich - 0.4), dur: d, action: 'hold', prop: 'moneybag' },
        ],
        expressions: [{ t: 0, name: 'excited', blend: 0 }, { t: r(rich - 0.4), name: 'laugh' }],
      },
    ],
    fx: [{ kind: 'speedlines', t: 0, dur: r(rich - 0.3), screen: true, amount: 0.8 }, { kind: 'sparkle', t: r(rich - 0.3), dur: 2, x: 820, y: 900 }],
    text: [{ t: r(rich - 0.1), dur: d, text: 'RICH!', x: 540, y: 520, size: 190, fill: '#ffd23f', rot: -6 }],
  });
}

/* 9 · "But then..." — dừng hình, đẩy máy vào túi, tối lại */
const bang = W(9, 'bang') - 0.05;
{
  const a = B(8),
    b = S(9) - 0.05,
    d = b - a;
  shot(a, b, {
    background: 'street-plain',
    camera: { zoom: [[0, 1.6], [d, 2.4, 'power2.in']], x: [[0, 700], [d, 790]], y: [[0, 1200], [d, 1300]] },
    actors: [
      {
        character: 'slick',
        start: { x: 640, y: 1500, scale: 0.95, facing: 1 },
        track: [{ t: 0, dur: d, action: 'hold', prop: 'moneybag' }],
        expressions: [{ t: 0, name: 'happy', blend: 0 }],
      },
    ],
    fx: [{ kind: 'vignette', t: 0, dur: d + 0.05, screen: true, amount: 1.2, seed: 9 }],
  });
}

/* 10 · "A sudden bang!" — nổ! */
{
  const a = S(9) - 0.05,
    b = B(10),
    d = b - a,
    k = bang - a;
  shot(a, b, {
    background: 'street-plain',
    enter: 'flash',
    camera: { zoom: [[0, 1.5], [d, 1.25, 'power2.out']], x: 640, y: 1200 },
    shake: [{ t: r(k), dur: 0.8, amp: 38 }],
    actors: [
      {
        character: 'slick',
        start: { x: 560, y: 1500, scale: 0.95, facing: 1 },
        track: [
          { t: 0, dur: r(k), action: 'hold', prop: 'moneybag' },
          { t: r(k), dur: 0.8, action: 'jump', height: 220 },
          { t: r(k + 0.8), dur: d, action: 'idle' },
        ],
        expressions: [{ t: 0, name: 'surprised', blend: 0 }, { t: r(k), name: 'shocked', blend: 0.05 }],
        dye: [[r(k), 0], [r(k + 0.4), 0.7]],
      },
    ],
    items: [{ kind: 'moneybag', x: 760, y: 1510, scale: 0.55, k: [[r(k), 0], [r(k + 0.3), 0.9]], rot: -10, show: [r(k), 99] }],
    fx: [{ kind: 'burst', t: r(k), dur: 1.6, x: 800, y: 1380, seed: 1, amount: 0.6 }, { kind: 'shockwave', t: r(k), dur: 0.6, x: 720, y: 1300, color: '#ffe066' }],
    text: [{ t: r(k), dur: d, text: 'BANG!', x: 540, y: 560, size: 260, fill: '#ff4d61', anim: 'stamp', rot: -8 }],
  });
}

/* 11 · "A cloud of bright red smoke fills the air." */
{
  const a = B(10),
    b = B(11),
    d = b - a;
  shot(a, b, {
    background: 'street',
    bgk: [[0, 0.3], [d, 1]],
    camera: { zoom: [[0, 1.05], [d, 0.95]], x: 600, y: 1050 },
    actors: [
      {
        character: 'slick',
        start: { x: 620, y: 1500, scale: 0.9, facing: -1 },
        track: [{ t: 0, dur: d, action: 'shrug' }],
        expressions: [{ t: 0, name: 'scared', blend: 0 }],
        dye: 0.75,
      },
    ],
    items: [{ kind: 'moneybag', x: 800, y: 1510, scale: 0.5, k: 0.9, rot: -14 }],
    fx: [{ kind: 'smoke', t: -0.3, dur: d + 0.6, x: 700, y: 1100, amount: 0.5, seed: 5 }],
  });
}

/* 12 · "Red dye covers the money, the bag, and even his clothes." — lia qua tiền, túi, quần áo */
{
  const a = B(11),
    b = B(12),
    d = b - a,
    tm = W(11, 'money') - a,
    tb = W(11, 'bag') - a,
    tc = W(11, 'clothes') - a;
  shot(a, b, {
    background: 'street-plain',
    bgk: 0.55,
    camera: {
      zoom: [[0, 1.8], [r(tb - 0.1), 1.8], [r(tc - 0.1), 1.35], [d, 1.35]],
      x: [[0, 840], [r(tb - 0.2), 840], [r(tb + 0.1), 650], [r(tc - 0.2), 650], [r(tc + 0.1), 470]],
      y: [[0, 1460], [r(tb - 0.2), 1460], [r(tb + 0.1), 1430], [r(tc - 0.2), 1430], [r(tc + 0.1), 1200]],
    },
    actors: [
      {
        character: 'slick',
        start: { x: 460, y: 1500, scale: 0.95, facing: 1 },
        track: [{ t: 0, dur: d, action: 'hold', prop: 'moneybag' }],
        expressions: [{ t: 0, name: 'sad', blend: 0 }],
        dye: 1,
      },
    ],
    items: [
      { kind: 'cash', x: 820, y: 1500, scale: 0.8, k: [[0, 0.3], [0.4, 1]], rot: 8 },
      { kind: 'cash', x: 900, y: 1520, scale: 0.7, k: 1, rot: -16 },
      { kind: 'moneybag', x: 650, y: 1510, scale: 0.4, k: 1, rot: 4 },
    ],
    text: [
      { t: r(tm), dur: d, text: 'MONEY ✓', x: 300, y: 380, size: 100, fill: '#ff6b7d', anim: 'pop', rot: -4 },
      { t: r(tb), dur: d, text: 'BAG ✓', x: 680, y: 520, size: 100, fill: '#ff6b7d', anim: 'pop', rot: 3 },
      { t: r(tc), dur: d, text: 'CLOTHES ✓', x: 470, y: 660, size: 100, fill: '#ff6b7d', anim: 'pop', rot: -2 },
    ],
  });
}

/* 13 · "The robber looks down in horror." — cận mặt */
{
  const a = B(12),
    b = B(13),
    d = b - a;
  shot(a, b, {
    background: 'street-plain',
    bgk: 0.55,
    enter: 'whip',
    camera: { zoom: [[0, 2.6], [d, 3.0, 'none']], x: 540, y: [[0, 960], [d, 990]] },
    shake: [{ t: 0.5, dur: 0.5, amp: 8 }],
    actors: [
      {
        character: 'slick',
        start: { x: 540, y: 1520, scale: 0.95, facing: 1 },
        track: [
          { t: 0, dur: 0.4, action: 'idle' },
          { t: 0.4, dur: d, action: 'shrug' },
        ],
        expressions: [{ t: 0, name: 'surprised', blend: 0 }, { t: 0.35, name: 'shocked', blend: 0.1 }],
        dye: 1,
      },
    ],
    fx: [{ kind: 'vignette', t: 0, dur: d + 0.05, screen: true, amount: 0.9, color: '#5a0010', seed: 13 }],
  });
}

/* 14 · "His fifty thousand dollars is now a giant pile of stained evidence." */
{
  const a = B(13),
    b = B(14),
    d = b - a,
    ev = W(13, 'evidence') - a;
  shot(a, b, {
    background: 'closeup-red',
    camera: { zoom: [[0, 1.1], [d, 0.95]], x: 540, y: 1050 },
    actors: [
      {
        character: 'slick',
        start: { x: 540, y: 1260, scale: 0.85, facing: 1 },
        track: [{ t: 0, dur: d, action: 'idle' }],
        expressions: [{ t: 0, name: 'crying', blend: 0 }],
        dye: 1,
      },
    ],
    items: [
      { kind: 'pile', x: 540, y: 1430, scale: [[0, 1.1], [d, 1.2]], k: 1, front: true },
      { kind: 'tag', label: 'EVIDENCE', x: 760, y: 1250, scale: [[r(ev), 0], [r(ev + 0.3), 1.1, 'back.out(2.5)']], show: [r(ev), 99], front: true },
    ],
    text: [
      { t: 0.15, dur: d, text: '$50,000', x: 540, y: 440, size: 170, fill: '#9fe39a' },
      { t: r(W(13, 'stained') - a), dur: d, text: 'WORTHLESS', x: 540, y: 470, size: 120, fill: '#ff4d61', anim: 'stamp', rot: -10 },
    ],
  });
}

/* 15 · "And the police have a much easier time identifying the stolen cash." — Sarge soi cọc tiền đỏ */
{
  const a = B(14),
    b = B(15),
    d = b - a,
    id = W(14, 'identifying') - a;
  shot(a, b, {
    background: 'station',
    camera: { zoom: [[0, 1.05], [d, 1.2]], x: 540, y: 1080 },
    actors: [
      {
        character: 'sarge',
        start: { x: 340, y: 1600, scale: 1.2, facing: 1 },
        track: [
          { t: 0, dur: r(id), action: 'hold', prop: 'magnifier' },
          { t: r(id), dur: d, action: 'point', target: { x: 760, y: 1200 } },
        ],
        expressions: [{ t: 0, name: 'thinking', blend: 0 }, { t: r(id), name: 'happy' }],
      },
    ],
    items: [
      { kind: 'cash', x: 780, y: 1300, scale: 1.3, k: 1, rot: -6 },
      { kind: 'label-red', label: 'STOLEN!', x: 780, y: 1120, scale: [[r(id), 0], [r(id + 0.25), 1.1, 'back.out(2.5)']], show: [r(id), 99] },
    ],
    fx: [{ kind: 'sparkle', t: r(id), dur: d, x: 780, y: 1300 }],
  });
}

/* 16 · "The funniest part?" — Kit nhếch mép */
{
  const a = B(15),
    b = B(16),
    d = b - a;
  shot(a, b, {
    background: 'burst',
    enter: 'whip',
    camera: { zoom: [[0, 1.5], [d, 1.65]], x: 540, y: 1150 },
    actors: [
      {
        character: 'kit',
        start: { x: 540, y: 1600, scale: 1.2, facing: 1 },
        track: [{ t: 0, dur: d, action: 'shrug' }],
        expressions: [{ t: 0, name: 'smug', blend: 0 }],
        lipsync: narrator(a),
      },
    ],
  });
}

/* 17 · "The bank didn't need to chase him." — Nana nhâm nhi trà */
{
  const a = B(16),
    b = B(17),
    d = b - a;
  shot(a, b, {
    background: 'bank',
    camera: { zoom: [[0, 1.3], [d, 1.4]], x: 480, y: 1060 },
    actors: [
      {
        character: 'nana',
        start: { x: 480, y: 1250, scale: 1.1, facing: 1 },
        track: [{ t: 0, dur: d, action: 'hold', prop: 'teacup' }],
        expressions: [{ t: 0, name: 'happy', blend: 0 }],
      },
    ],
    items: [{ kind: 'counter', x: 480, y: 1250, k: 1100, front: true }],
    text: [{ t: 0.3, dur: d, text: 'NO CHASE\nNEEDED', x: 540, y: 470, size: 110, fill: '#ffd23f', rot: -3 }],
  });
}

/* 18 · "It sent him away carrying the evidence himself." — Slick đỏ lững thững mang túi chứng cứ tới xe cảnh sát */
{
  const a = B(17),
    b = timing.total,
    d = b - a;
  shot(a, b, {
    background: 'street',
    bgk: 0.15,
    camera: { zoom: [[0, 1.0], [d, 1.12]], x: [[0, 520], [d, 600]], y: 1150 },
    actors: [
      {
        character: 'slick',
        start: { x: 120, y: 1520, scale: 0.9, facing: 1 },
        track: [{ t: 0, dur: d, action: 'walk', to: { x: 560 }, arms: 'hold', prop: 'moneybag' }],
        expressions: [{ t: 0, name: 'sad', blend: 0 }],
        dye: 1,
      },
      {
        character: 'sarge',
        start: { x: 900, y: 1540, scale: 0.95, facing: -1 },
        track: [
          { t: 0, dur: 1.4, action: 'idle' },
          { t: 1.4, dur: d, action: 'wave' },
        ],
        expressions: [{ t: 0, name: 'smug', blend: 0 }],
      },
    ],
    items: [
      { kind: 'police-car', x: 1060, y: 1560, scale: 0.8, k: 1 },
      { kind: 'tag', label: 'EVIDENCE', x: 330, y: 930, scale: 0.6, show: [r(W(17, 'evidence') - a), 99], front: true },
    ],
  });
}

const film: FilmScript = {
  version: 1,
  title: 'Why Banks Make Money Explode',
  width: 1080,
  height: 1920,
  fps: 30,
  duration: timing.total,
  shots,
  words: L.flatMap((l) => l.words),
  captionY: 0.74,
  hideCaptions: [[0, TH]],
};
writeFileSync(resolve(DIR, 'film.json'), JSON.stringify(film));
console.log(`film.json: ${shots.length} shot, ${film.duration}s`);
// tránh cảnh báo biến không dùng
void ({} as FilmActor);
