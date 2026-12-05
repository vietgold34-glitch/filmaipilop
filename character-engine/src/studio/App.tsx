import { useEffect, useMemo, useRef, useState } from 'react';
import type { SceneScript } from '../engine/types';
import { parseScene } from '../engine/script';
import { analyzeSamples } from '../engine/lipsync/analyze';
import { SceneView } from '../render/SceneView';
import { getCharacter, identityFingerprint } from '../characters';
import { CharacterList } from './components/CharacterList';
import { Pickers } from './components/Pickers';
import { Timeline } from './components/Timeline';
import { useClock } from './useClock';
import { exportPNG, exportSVG } from './exporters';
import { buildQuickScene, type LoadedAudio, type QuickState } from './quickScene';
import showcase from '../../examples/hero-showcase.json';
import talkDemo from '../../examples/hero-talk.json';
import castIntro from '../../examples/cast-intro.json';

const EXAMPLES: Record<string, unknown> = { 'Showcase Kit (16s)': showcase, 'Kit nói theo audio': talkDemo, 'Dàn 10 nhân vật': castIntro };

type RenderState = { status: 'idle' } | { status: 'running'; progress: number } | { status: 'done'; url: string } | { status: 'error'; msg: string };

export function App() {
  const [q, setQ] = useState<QuickState>({ character: 'kit', expression: 'happy', action: 'idle', arms: 'none', prop: 'lightbulb', facing: 1, background: 'studio' });
  const [audio, setAudio] = useState<LoadedAudio | null>(null);
  const [mode, setMode] = useState<'quick' | 'json'>('quick');
  const [jsonScene, setJsonScene] = useState<SceneScript>(() => parseScene(showcase));
  const [jsonText, setJsonText] = useState('');
  const [jsonErr, setJsonErr] = useState('');
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [render, setRender] = useState<RenderState>({ status: 'idle' });
  const svgRef = useRef<SVGSVGElement>(null);
  const audioEl = useRef<HTMLAudioElement>(null);

  const quickScene = useMemo(() => buildQuickScene(q, audio), [q, audio]);
  const scene = mode === 'quick' ? quickScene : jsonScene;
  const { time, seek } = useClock(scene.duration, playing, loop, () => setPlaying(false));
  const frame = Math.min(Math.round(time * scene.fps), Math.round(scene.duration * scene.fps) - 1);

  // JSON trong ô soạn luôn phản ánh cảnh đang xem khi ở chế độ nhanh
  useEffect(() => {
    if (mode === 'quick') setJsonText(JSON.stringify(quickScene, null, 2));
  }, [quickScene, mode]);

  // đồng bộ âm thanh với đồng hồ preview
  const audioSrc = scene.audio ? (/^(https?:|blob:|data:)/.test(scene.audio.src) ? scene.audio.src : `/${scene.audio.src}`) : null;
  const playSrc = mode === 'quick' && audio ? audio.url : audioSrc;
  useEffect(() => {
    const el = audioEl.current;
    if (!el || !playSrc) return;
    const off = scene.audio?.offset ?? (audio ? 0.3 : 0);
    const want = time - off;
    if (!playing || want < 0 || want > el.duration) {
      if (!el.paused) el.pause();
      if (!playing && want >= 0) el.currentTime = Math.max(0, want);
      return;
    }
    if (el.paused) {
      el.currentTime = want;
      el.play().catch(() => {});
    } else if (Math.abs(el.currentTime - want) > 0.15) el.currentTime = want;
  }, [time, playing, playSrc, scene, audio]);

  const setQuick = (p: Partial<QuickState>) => {
    setMode('quick');
    setQ((o) => ({ ...o, ...p }));
    seek(0);
    setPlaying(true);
  };

  const applyJson = (text = jsonText) => {
    try {
      const s = parseScene(JSON.parse(text));
      setJsonScene(s);
      setMode('json');
      setJsonErr('');
      seek(0);
      setPlaying(true);
    } catch (e) {
      setJsonErr(String((e as Error).message));
    }
  };

  const loadAudio = async (file: File) => {
    const buf = await file.arrayBuffer();
    const ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    const ch = decoded.getChannelData(0);
    const lipsync = analyzeSamples(ch, decoded.sampleRate, 30, 0.3);
    let src: string | undefined;
    try {
      const r = await fetch(`/api/upload?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: buf });
      if (r.ok) src = (await r.json()).src;
    } catch {
      /* Studio bản tĩnh: chỉ xem trước, không render được tiếng */
    }
    setAudio({ name: file.name, url: URL.createObjectURL(file), src, duration: decoded.duration, lipsync });
    setQuick({ action: 'talk' });
  };

  const startRender = async () => {
    setRender({ status: 'running', progress: 0 });
    try {
      const r = await fetch('/api/render', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scene }) });
      if (!r.ok) throw new Error(await r.text());
      const { id } = await r.json();
      for (;;) {
        await new Promise((ok) => setTimeout(ok, 800));
        const j = await (await fetch(`/api/render/${id}`)).json();
        if (j.status === 'done') return setRender({ status: 'done', url: j.url });
        if (j.status === 'error') return setRender({ status: 'error', msg: j.log?.slice(-600) ?? 'lỗi' });
        setRender({ status: 'running', progress: j.progress });
      }
    } catch (e) {
      setRender({ status: 'error', msg: `Không gọi được máy render (chạy "npm run studio" trên máy có Node). ${String(e)}` });
    }
  };

  const def = getCharacter(scene.actors[0]?.character ?? q.character);
  const base = `${def.id}-${String(frame).padStart(4, '0')}`;

  return (
    <div className="studio">
      <header>
        <h1>🎬 Character Studio</h1>
        <span className="sub">
          {def.code} {def.name} · nhận diện <code>{identityFingerprint(def)}</code> · 1080×1920 · 30fps
        </span>
        <div className="actions">
          <button onClick={() => svgRef.current && exportPNG(svgRef.current, scene.width, scene.height, `${base}.png`)}>⬇ PNG</button>
          <button onClick={() => svgRef.current && exportSVG(svgRef.current, `${base}.svg`)}>⬇ SVG</button>
          <button className="primary" disabled={render.status === 'running'} onClick={startRender}>
            {render.status === 'running' ? `Đang render ${Math.round(render.progress * 100)}%` : '🎞 Render video thử'}
          </button>
          {render.status === 'done' && (
            <a href={render.url} target="_blank" rel="noreferrer">
              Mở MP4
            </a>
          )}
        </div>
      </header>
      {render.status === 'error' && <pre className="err">{render.msg}</pre>}
      <main>
        <CharacterList selected={q.character} onSelect={(id) => setQuick({ character: id })} />
        <section className="preview">
          <div className={`frame ${scene.background === 'transparent' ? 'checker' : ''}`}>
            <SceneView ref={svgRef} scene={scene} frame={frame} />
          </div>
          <div className="mode">
            Đang xem: <b>{mode === 'quick' ? 'bộ chọn nhanh' : scene.title ?? 'kịch bản JSON'}</b>
          </div>
        </section>
        <aside>
          <Pickers q={q} set={setQuick} />
          <div className="panel">
            <h3>Lip-sync theo audio</h3>
            <input type="file" accept="audio/*" onChange={(e) => e.target.files?.[0] && loadAudio(e.target.files[0])} />
            {audio && (
              <p className="note">
                {audio.name} · {audio.duration.toFixed(1)}s · {audio.lipsync.cues.length} hình miệng {audio.src ? '' : '(chỉ xem trước, chưa lưu để render)'}{' '}
                <button onClick={() => setAudio(null)}>Bỏ</button>
              </p>
            )}
          </div>
          <div className="panel json">
            <h3>Điều khiển bằng JSON</h3>
            <div className="row">
              {Object.keys(EXAMPLES).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    const t = JSON.stringify(EXAMPLES[k], null, 2);
                    setJsonText(t);
                    applyJson(t);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <textarea value={jsonText} spellCheck={false} onChange={(e) => setJsonText(e.target.value)} />
            <button className="primary" onClick={() => applyJson()}>
              Áp dụng JSON
            </button>
            {jsonErr && <pre className="err">{jsonErr}</pre>}
          </div>
        </aside>
      </main>
      <Timeline scene={scene} time={time} playing={playing} loop={loop} onSeek={seek} onPlay={() => setPlaying((p) => !p)} onLoop={() => setLoop((l) => !l)} />
      {playSrc && <audio ref={audioEl} src={playSrc} preload="auto" />}
    </div>
  );
}
