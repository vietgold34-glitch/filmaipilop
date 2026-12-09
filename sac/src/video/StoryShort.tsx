import { AbsoluteFill, Audio, Img, Loop, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Cue } from "./captions";

export interface StoryScene {
  from: number;
  dur: number;
  clip?: string;
  clipSec?: number;
  image: string;
  isProduct: boolean;
  ai: boolean;
  cues: Cue[];
}

export interface StoryShortProps {
  hook: string;
  scenes: StoryScene[];
  audio?: string;
  price: string;
  rating?: string;
  sold?: string;
  trust: string[];
  cta: string;
  durationSec: number;
  [key: string]: unknown;
}

const ORANGE = "#ee4d2d";
const src = (s: string) => (/^(https?:|data:)/.test(s) ? s : staticFile(s));

function SceneVisual({ s }: { s: StoryScene }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = Math.max(1, Math.round(s.dur * fps));
  if (s.clip) {
    const clipFrames = Math.max(1, Math.round((s.clipSec ?? 5) * fps));
    return (
      <Loop durationInFrames={clipFrames}>
        <OffthreadVideo src={src(s.clip)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Loop>
    );
  }
  const zoom = interpolate(frame, [0, total], [1.04, 1.16]);
  if (s.isProduct) {
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 900, height: 900, borderRadius: 48, overflow: "hidden", background: "#fff", boxShadow: `0 0 80px ${ORANGE}66` }}>
          <Img src={src(s.image)} style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${zoom})` }} />
        </div>
      </AbsoluteFill>
    );
  }
  return <Img src={src(s.image)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }} />;
}

export function StoryShort({ hook, scenes, audio, price, rating, sold, trust, cta }: StoryShortProps) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const cur = scenes.find((s) => t >= s.from && t < s.from + s.dur);
  const cue = cur?.cues.find((c) => t >= c.t && t < c.t + c.dur);
  const hookIn = spring({ frame, fps, config: { damping: 12 } });
  const hookEnd = Math.min(4, Math.max(2.5, scenes[0]?.dur ?? 3));
  const hookOut = interpolate(t, [hookEnd - 0.3, hookEnd], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const inCta = cur === scenes[scenes.length - 1] && scenes.length > 1;
  const ctaPulse = 1 + 0.06 * Math.sin(frame / 4);
  const endStart = durationInFrames - fps * 3;
  const endIn = spring({ frame: frame - endStart, fps, config: { damping: 10 } });

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#0b1736 0%,#111d44 55%,#1a0f2e 100%)", fontFamily: "Be Vietnam Pro, Arial, sans-serif" }}>
      {scenes.map((s, i) => (
        <Sequence key={i} from={Math.round(s.from * fps)} durationInFrames={Math.max(1, Math.round(s.dur * fps))}>
          <AbsoluteFill>
            <SceneVisual s={s} />
          </AbsoluteFill>
        </Sequence>
      ))}
      <AbsoluteFill style={{ background: "linear-gradient(180deg,#0006 0%,transparent 22%,transparent 60%,#000a 100%)" }} />

      {cur?.ai && frame < endStart && (
        <div style={{ position: "absolute", top: 40, right: 40, background: "#000a", color: "#fff", fontSize: 30, fontWeight: 700, padding: "8px 16px", borderRadius: 12 }}>
          Hình minh họa bằng AI
        </div>
      )}

      <div style={{ position: "absolute", top: 130, left: 60, right: 60, textAlign: "center", opacity: hookOut, transform: `scale(${hookIn})` }}>
        <span style={{ background: ORANGE, color: "#fff", fontSize: 76, fontWeight: 900, padding: "18px 34px", borderRadius: 24, lineHeight: 1.35, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{hook}</span>
      </div>

      {cue && frame < endStart && !(cur === scenes[0] && t < hookEnd) && (
        <div style={{ position: "absolute", top: inCta ? 1180 : 1380, left: 70, right: 70, textAlign: "center", color: "#fff", fontSize: 66, fontWeight: 900, lineHeight: 1.25, textShadow: "0 6px 18px #000, 0 0 4px #000" }}>
          {cue.text}
        </div>
      )}

      {inCta && frame < endStart && (
        <div style={{ position: "absolute", bottom: 200, left: 0, right: 0, display: "flex", justifyContent: "center", transform: `scale(${ctaPulse})` }}>
          <div style={{ background: ORANGE, color: "#fff", fontSize: 58, fontWeight: 900, padding: "22px 48px", borderRadius: 28, boxShadow: `0 0 50px ${ORANGE}` }}>👇 {cta}</div>
        </div>
      )}

      {frame >= endStart && (
        <AbsoluteFill style={{ background: "#070d22e6" }}>
          <div style={{ position: "absolute", top: 260, left: 90, right: 90, border: `2px solid ${ORANGE}`, borderRadius: 32, padding: "36px 40px", transform: `scale(${endIn})` }}>
            {[price, ...trust].filter(Boolean).map((x) => (
              <div key={x} style={{ color: "#fff", fontSize: 50, fontWeight: 800, margin: "14px 0" }}>✓ {x}</div>
            ))}
          </div>
          <div style={{ position: "absolute", bottom: 220, left: 0, right: 0, display: "flex", justifyContent: "center", transform: `scale(${endIn})` }}>
            <div style={{ background: ORANGE, color: "#fff", fontSize: 62, fontWeight: 900, padding: "26px 56px", borderRadius: 28, boxShadow: `0 0 60px ${ORANGE}` }}>{cta}</div>
          </div>
        </AbsoluteFill>
      )}

      {audio && <Audio src={src(audio)} />}
    </AbsoluteFill>
  );
}
