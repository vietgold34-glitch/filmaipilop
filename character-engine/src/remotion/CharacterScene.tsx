import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from 'remotion';
import type { SceneScript } from '../engine/types';
import { SceneView } from '../render/SceneView';

export interface CharacterSceneProps {
  scene: SceneScript;
  [key: string]: unknown;
}

/** Composition Remotion: mỗi khung hình gọi đúng SceneView mà Studio dùng để xem trước. */
export function CharacterScene({ scene }: CharacterSceneProps) {
  const frame = useCurrentFrame();
  const a = scene.audio;
  return (
    <AbsoluteFill style={{ backgroundColor: scene.background === 'transparent' ? 'transparent' : '#fff' }}>
      <SceneView scene={scene} frame={frame} style={{ width: '100%', height: '100%' }} />
      {a && (
        <Audio
          src={/^(https?:|data:|blob:)/.test(a.src) ? a.src : staticFile(a.src)}
          volume={a.volume ?? 1}
          {...(a.offset ? { delay: Math.round(a.offset * scene.fps) } : {})}
        />
      )}
    </AbsoluteFill>
  );
}
