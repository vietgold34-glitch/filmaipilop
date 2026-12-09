import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Cue } from "./captions";

export interface ProductShortProps {
  hook: string;
  cues: Cue[];
  image: string; // file name inside publicDir or https URL
  audio?: string;
  price: string;
  rating?: string;
  sold?: string;
  cta: string;
  durationSec: number;
  aiClips?: string[]; // Video Director shots shown first, always labelled
  aiSec?: number;
  trust?: string[]; // factual trust lines for the end card
  [key: string]: unknown;
}

const ORANGE = "#ee4d2d";
const src = (s: string) => (/^(https?:|data:)/.test(s) ? s : staticFile(s));

export function ProductShort({ hook, cues, image, audio, price, rating, sold, cta, aiClips = [], aiSec = 5, trust = [] }: ProductShortProps) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const zoom = interpolate(frame, [0, durationInFrames], [1.05, 1.2]);
  const hookIn = spring({ frame, fps, config: { damping: 12 } });
  const hookOut = interpolate(t, [2.6, 3.0], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cue = cues.find((c) => t >= c.t && t < c.t + c.dur);
  const ctaStart = durationInFrames - fps * 3;
  const ctaIn = spring({ frame: frame - ctaStart, fps, config: { damping: 10 } });
  const shotFrames = Math.round(aiSec * fps);
  const aiFrames = aiClips.length * shotFrames;
  const inAi = frame < aiFrames;

  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#0b1736 0%,#111d44 55%,#1a0f2e 100%)", fontFamily: "Be Vietnam Pro, Arial, sans-serif" }}>
      {aiClips.map((clip, i) => (
        <Sequence key={clip} from={i * shotFrames} durationInFrames={shotFrames}>
          <AbsoluteFill>
            <OffthreadVideo src={src(clip)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </AbsoluteFill>
        </Sequence>
      ))}
      {inAi && (
        <div style={{ position: "absolute", top: 40, right: 40, background: "#000a", color: "#fff", fontSize: 30, fontWeight: 700, padding: "8px 16px", borderRadius: 12 }}>
          Hình minh họa bằng AI
        </div>
      )}

      {!inAi && <AbsoluteFill style={{ alignItems: "center", top: 300, height: 1080 }}>
        <div style={{ width: 900, height: 900, borderRadius: 48, overflow: "hidden", boxShadow: `0 0 80px ${ORANGE}66`, background: "#fff" }}>
          <Img src={src(image)} style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${zoom})` }} />
        </div>
      </AbsoluteFill>}

      <div style={{ position: "absolute", top: 120, left: 60, right: 60, textAlign: "center", opacity: hookOut, transform: `scale(${hookIn})` }}>
        <span style={{ background: ORANGE, color: "#fff", fontSize: 76, fontWeight: 900, padding: "18px 34px", borderRadius: 24, lineHeight: 1.35, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
          {hook}
        </span>
      </div>

      {!inAi && <div style={{ position: "absolute", top: 1250, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 24 }}>
        {[price, rating && `★ ${rating}`, sold && `Đã bán ${sold}`].filter(Boolean).map((b) => (
          <div key={b as string} style={{ background: "#ffffff18", border: "2px solid #ffffff40", color: "#fff", fontSize: 46, fontWeight: 800, padding: "12px 28px", borderRadius: 999 }}>
            {b}
          </div>
        ))}
      </div>}

      {cue && (
        <div style={{ position: "absolute", top: 1400, left: 70, right: 70, textAlign: "center", color: "#fff", fontSize: 64, fontWeight: 900, lineHeight: 1.25, textShadow: "0 6px 18px #000, 0 0 4px #000" }}>
          {cue.text}
        </div>
      )}

      {frame >= ctaStart && trust.length > 0 && (
        <div style={{ position: "absolute", top: 300, left: 90, right: 90, background: "#0b1736ee", border: "2px solid #ee4d2d", borderRadius: 32, padding: "36px 40px", transform: `scale(${ctaIn})` }}>
          {trust.map((t) => (
            <div key={t} style={{ color: "#fff", fontSize: 50, fontWeight: 800, margin: "14px 0" }}>✓ {t}</div>
          ))}
        </div>
      )}

      {frame >= ctaStart && (
        <div style={{ position: "absolute", bottom: 170, left: 0, right: 0, display: "flex", justifyContent: "center", transform: `scale(${ctaIn})` }}>
          <div style={{ background: ORANGE, color: "#fff", fontSize: 62, fontWeight: 900, padding: "26px 56px", borderRadius: 28, boxShadow: `0 0 60px ${ORANGE}` }}>{cta}</div>
        </div>
      )}

      {audio && <Audio src={src(audio)} />}
    </AbsoluteFill>
  );
}
