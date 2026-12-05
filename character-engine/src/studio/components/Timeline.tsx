import { useRef } from 'react';
import type { SceneScript } from '../../engine/types';
import { ACTIONS } from '../../engine/actions';
import { getExpression, EXPRESSIONS } from '../../engine/expressions';

const COLORS = ['#2a9d8f', '#e76f51', '#f4a261', '#8ab17d', '#6d597a', '#457b9d', '#e9c46a', '#b5838d'];

export function Timeline(p: {
  scene: SceneScript;
  time: number;
  playing: boolean;
  loop: boolean;
  onSeek: (t: number) => void;
  onPlay: () => void;
  onLoop: () => void;
}) {
  const { scene, time } = p;
  const bar = useRef<HTMLDivElement>(null);
  const D = scene.duration;
  const frame = Math.round(time * scene.fps);
  const seekFromEvent = (e: React.PointerEvent) => {
    const r = bar.current!.getBoundingClientRect();
    p.onSeek(((e.clientX - r.left) / r.width) * D);
  };
  const pct = (t: number) => `${(t / D) * 100}%`;
  const fmt = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;
  return (
    <div className="panel timeline">
      <div className="controls">
        <button onClick={() => p.onSeek(0)} title="Về đầu">
          ⏮
        </button>
        <button onClick={() => p.onSeek(time - 1 / scene.fps)} title="Lùi 1 khung">
          ◀
        </button>
        <button className="play" onClick={p.onPlay}>
          {p.playing ? '⏸ Dừng' : '▶ Phát'}
        </button>
        <button onClick={() => p.onSeek(time + 1 / scene.fps)} title="Tiến 1 khung">
          ▶
        </button>
        <button className={p.loop ? 'on' : ''} onClick={p.onLoop} title="Lặp">
          🔁
        </button>
        <span className="tc">
          {fmt(time)} / {fmt(D)} · khung {frame}/{Math.round(D * scene.fps)} · {scene.fps} fps
        </span>
      </div>
      <div
        className="tracks"
        ref={bar}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          seekFromEvent(e);
        }}
        onPointerMove={(e) => e.buttons && seekFromEvent(e)}
      >
        <div className="ruler">
          {Array.from({ length: Math.floor(D) + 1 }, (_, i) => (
            <span key={i} style={{ left: pct(i) }}>
              {i}s
            </span>
          ))}
        </div>
        {scene.actors.map((a, ai) => (
          <div key={ai} className="lane">
            <label>{a.instance ?? a.character}</label>
            {a.track.map((s, i) => (
              <div key={i} className="seg" style={{ left: pct(s.t), width: pct(s.dur), background: COLORS[i % COLORS.length] }} title={`${s.action} ${s.t}s → ${s.t + s.dur}s`}>
                {ACTIONS[s.action].label}
                {s.arms && s.arms !== 'none' ? ` + ${s.arms}` : ''}
              </div>
            ))}
            {(a.expressions ?? []).map((k, i) => (
              <div key={`e${i}`} className="key" style={{ left: pct(k.t) }} title={EXPRESSIONS.find((e) => e.id === k.name)?.label}>
                ◆<em>{EXPRESSIONS.find((e) => e.id === k.name)?.label ?? (getExpression(k.name), k.name)}</em>
              </div>
            ))}
            {a.lipsync && (
              <div className="lips">
                {a.lipsync.cues
                  .filter((c) => c.value !== 'X')
                  .map((c, i) => (
                    <i key={i} style={{ left: pct(c.start + a.lipsync!.offset), width: pct(c.end - c.start) }} className={`v${c.value}`} title={c.value} />
                  ))}
              </div>
            )}
          </div>
        ))}
        <div className="head" style={{ left: `calc(80px + (100% - 80px) * ${time / D})` }} />
      </div>
    </div>
  );
}
