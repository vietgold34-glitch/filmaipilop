import { forwardRef, useMemo } from 'react';
import type { SceneScript } from '../engine/types';
import { evaluateScene } from '../engine/timeline';
import { CharacterSVG } from './CharacterSVG';
import { Caption, Stage } from './Stage';

/**
 * Toàn cảnh tại một khung hình. Thuần theo (scene, frame) → dùng chung cho Studio (preview, xuất PNG/SVG)
 * và Remotion (render video) nên hình xem trước = hình render.
 */
export const SceneView = forwardRef<SVGSVGElement, { scene: SceneScript; frame: number; className?: string; style?: React.CSSProperties }>(
  function SceneView({ scene, frame, className, style }, ref) {
    const t = frame / scene.fps;
    const actors = useMemo(() => evaluateScene(scene, t), [scene, t]);
    const cap = scene.caption?.find((c) => t >= c.t && t < c.t + c.dur);
    // vẽ nhân vật xa (y nhỏ) trước
    const sorted = [...actors].sort((a, b) => a.y - b.y);
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${scene.width} ${scene.height}`} width={scene.width} height={scene.height} className={className} style={style}>
        <Stage kind={scene.background ?? 'studio'} width={scene.width} height={scene.height} />
        {sorted.map((s) => (
          <CharacterSVG key={s.key} state={s} />
        ))}
        {cap && <Caption text={cap.text} width={scene.width} height={scene.height} y={scene.captionY} />}
      </svg>
    );
  },
);
