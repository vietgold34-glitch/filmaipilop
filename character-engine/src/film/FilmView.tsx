import { forwardRef } from 'react';
import type { FilmScript, Shot, CaptionWord, FilmText } from './types';
import { keyAt, rand } from './keys';
import { evaluateActor } from '../engine/timeline';
import { CharacterSVG } from '../render/CharacterSVG';
import { Background } from './backgrounds';
import { Item } from './items';
import { Fx } from './fx';
import { clamp, ease } from '../engine/math';

const INK = '#1d1a2b';
export const FILM_FONT = "'Lilita One', 'Be Vietnam Pro', 'Arial Black', sans-serif";

export function shotAt(film: FilmScript, T: number): Shot {
  let cur = film.shots[0];
  for (const s of film.shots) if (T >= s.t) cur = s;
  return cur;
}

/** Bộ lọc nhuộm mực đỏ: ám đỏ toàn thân + vệt loang (chỉ trên hình nhân vật). */
function DyeFilter({ id, k, seed }: { id: string; k: number; seed: number }) {
  const m = (a: number, b: number) => a + (b - a) * k;
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
      <feColorMatrix
        in="SourceGraphic"
        type="matrix"
        values={`${m(1, 0.75)} ${m(0, 0.2)} ${m(0, 0.1)} 0 ${m(0, 0.22)}  ${m(0, 0.08)} ${m(1, 0.3)} 0 0 0  ${m(0, 0.08)} 0 ${m(1, 0.3)} 0 0  0 0 0 1 0`}
        result="tint"
      />
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={2} seed={seed} result="noise" />
      <feColorMatrix in="noise" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${9 * k} 0 0 0 ${-4.2 * k}`} result="spots" />
      <feFlood floodColor="#b30f27" result="red" />
      <feComposite in="red" in2="spots" operator="in" result="redSpots" />
      <feComposite in="redSpots" in2="SourceAlpha" operator="in" result="stain" />
      <feMerge>
        <feMergeNode in="tint" />
        <feMergeNode in="stain" />
      </feMerge>
    </filter>
  );
}

function TextLayer({ tx, lt }: { tx: FilmText; lt: number }) {
  const e = lt - tx.t;
  if (e < 0 || e > tx.dur) return null;
  const size = tx.size ?? 110;
  let sc = 1,
    op = 1,
    text = tx.text;
  const out = clamp((tx.dur - e) / 0.18);
  if (tx.anim === 'pop' || tx.anim === undefined) sc = ease('back.out(2.6)')(clamp(e / 0.28)) * (0.85 + 0.15 * out);
  if (tx.anim === 'stamp') {
    sc = 1 + 1.4 * (1 - ease('power3.in')(clamp(e / 0.18)));
    op = clamp(e / 0.1);
  }
  if (tx.anim === 'fade') op = clamp(e / 0.25);
  if (tx.anim === 'type') text = tx.text.slice(0, Math.ceil(tx.text.length * clamp(e / Math.min(0.9, tx.dur * 0.6))));
  op *= out;
  return (
    <g transform={`translate(${tx.x} ${tx.y}) rotate(${tx.rot ?? 0}) scale(${sc})`} opacity={op}>
      {text.split('\n').map((ln, i, arr) => (
        <text
          key={i}
          x={0}
          y={(i - (arr.length - 1) / 2) * size * 1.02 + size * 0.35}
          textAnchor="middle"
          fontFamily={tx.font ?? FILM_FONT}
          fontSize={size}
          fill={tx.fill ?? '#fff'}
          stroke={tx.stroke ?? INK}
          strokeWidth={size * 0.16}
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          {ln}
        </text>
      ))}
    </g>
  );
}

/** Nhóm từ phụ đề: tối đa 3 từ, ngắt ở dấu câu hoặc khi nghỉ dài. */
export function groupWords(words: CaptionWord[]): CaptionWord[][] {
  const groups: CaptionWord[][] = [];
  let g: CaptionWord[] = [];
  words.forEach((w, i) => {
    const prev = words[i - 1];
    if (g.length && (g.length >= 3 || /[,.?!…]$/.test(prev.w) || w.t - prev.e > 0.35)) {
      groups.push(g);
      g = [];
    }
    g.push(w);
  });
  if (g.length) groups.push(g);
  return groups;
}

function Captions({ film, T }: { film: FilmScript; T: number }) {
  const words = film.words;
  if (!words?.length) return null;
  if (film.hideCaptions?.some(([a, b]) => T >= a && T < b)) return null;
  const groups = groupWords(words);
  let gi = -1;
  for (let i = 0; i < groups.length; i++) if (T >= groups[i][0].t - 0.05) gi = i;
  if (gi < 0) return null;
  const g = groups[gi];
  const last = g[g.length - 1];
  const next = groups[gi + 1];
  if (T > last.e + 0.5 && (!next || T < next[0].t - 0.05)) return null;
  const W = film.width;
  const y = film.height * (film.captionY ?? 0.7);
  const e = T - g[0].t;
  const sc = ease('back.out(2)')(clamp(e / 0.16 + 0.4));
  const clean = (w: string) => w.replace(/[.,!?…]+$/, '').toUpperCase();
  const size = 96;
  // ước lượng độ rộng (Lilita One ~0.5em/ký tự) để co nhỏ khi nhóm dài; trình duyệt tự dàn chữ bằng tspan
  const est = g.reduce((acc, w) => acc + clean(w.w).length * size * 0.5, 0) + (g.length - 1) * size * 0.3;
  const fit = Math.min(1, 940 / est);
  return (
    <g transform={`translate(${W / 2} ${y}) scale(${sc * fit})`}>
      <text x={0} y={0} textAnchor="middle" fontFamily={FILM_FONT} fontSize={size} stroke={INK} strokeWidth={size * 0.2} paintOrder="stroke" strokeLinejoin="round" xmlSpace="preserve">
        {g.map((w, i) => {
          const active = T >= w.t && (i === g.length - 1 || T < g[i + 1].t);
          return (
            <tspan key={i} fill={active ? '#ffd23f' : '#fff'}>
              {(i ? ' ' : '') + clean(w.w)}
            </tspan>
          );
        })}
      </text>
    </g>
  );
}

export const FilmView = forwardRef<SVGSVGElement, { film: FilmScript; frame: number; style?: React.CSSProperties }>(function FilmView({ film, frame, style }, ref) {
  const T = frame / film.fps;
  const shot = shotAt(film, T);
  const lt = T - shot.t;
  const W = film.width,
    H = film.height;
  const cam = shot.camera ?? {};
  const zoom = keyAt(cam.zoom, lt, 1),
    cx = keyAt(cam.x, lt, W / 2),
    cy = keyAt(cam.y, lt, H / 2),
    crot = keyAt(cam.rot, lt, 0);
  let sx = 0,
    sy = 0;
  for (const s of shot.shake ?? []) {
    const e = lt - s.t;
    if (e >= 0 && e < s.dur) {
      const amp = s.amp * (1 - e / s.dur);
      const f = Math.floor(e * 30);
      sx += (rand(f + 1) - 0.5) * 2 * amp;
      sy += (rand(f + 77) - 0.5) * 2 * amp;
    }
  }
  const camT = `translate(${W / 2 + sx} ${H / 2 + sy}) rotate(${crot}) scale(${zoom}) translate(${-cx} ${-cy})`;
  const vis = (show?: [number, number]) => !show || (lt >= show[0] && lt < show[1]);
  const actors = (shot.actors ?? [])
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => vis(a.show))
    .map(({ a, i }) => ({ a, st: evaluateActor(a, lt, i), dye: keyAt(a.dye, lt, 0) }))
    .sort((p, q) => p.st.y - q.st.y);
  const items = (front: boolean, screen: boolean) =>
    (shot.items ?? [])
      .filter((it) => !!it.front === front && !!it.screen === screen && vis(it.show))
      .map((it, i) => (
        <g
          key={`${it.kind}-${i}`}
          transform={`translate(${keyAt(it.x, lt)} ${keyAt(it.y, lt)}) rotate(${keyAt(it.rot, lt, 0)}) scale(${keyAt(it.scale, lt, 1) * (it.flip ? -1 : 1)} ${keyAt(it.scale, lt, 1)})`}
          opacity={keyAt(it.opacity, lt, 1)}
        >
          <Item kind={it.kind} k={keyAt(it.k, lt, 0)} t={lt} label={it.label} />
        </g>
      ));
  const fxs = (screen: boolean) => (shot.fx ?? []).filter((f) => !!f.screen === screen).map((f, i) => <Fx key={i} fx={f} lt={lt} W={W} H={H} />);
  const texts = (screen: boolean) => (shot.text ?? []).filter((x) => (x.screen ?? true) === screen).map((x, i) => <TextLayer key={i} tx={x} lt={lt} />);
  // chuyển cảnh vào
  let enter: React.ReactNode = null;
  if (shot.enter === 'flash' && lt < 0.25) enter = <rect width={W} height={H} fill="#fff" opacity={1 - lt / 0.25} />;
  if (shot.enter === 'iris' && lt < 0.4) {
    const r = ease('power2.out')(lt / 0.4) * 1300;
    enter = <path d={`M -10 -10 H ${W + 10} V ${H + 10} H -10 Z M ${W / 2 - r} ${H / 2} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`} fill={INK} fillRule="evenodd" />;
  }
  const whip = shot.enter === 'whip' && lt < 0.18 ? (1 - lt / 0.18) * W * 0.5 : 0;
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={style}>
      <style>{`text{font-family:${FILM_FONT};font-weight:400}`}</style>
      <defs>
        {actors
          .filter((x) => x.dye > 0.001)
          .map((x) => (
            <DyeFilter key={x.st.key} id={`dye-${x.st.key}`} k={x.dye} seed={3} />
          ))}
      </defs>
      <g transform={`translate(${whip} 0)`}>
        <g transform={camT}>
          <Background kind={shot.background} t={lt} k={keyAt(shot.bgk, lt, 0)} />
          {items(false, false)}
          {actors.map(({ st, dye }) => (
            <g key={st.key} filter={dye > 0.001 ? `url(#dye-${st.key})` : undefined}>
              <CharacterSVG state={st} />
            </g>
          ))}
          {items(true, false)}
          {fxs(false)}
          {texts(false)}
        </g>
        {items(false, true)}
        {items(true, true)}
        {fxs(true)}
        {texts(true)}
      </g>
      <Captions film={film} T={T} />
      {enter}
    </svg>
  );
});
