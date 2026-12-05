import type { ActionId, ArmsOverlay, LipsyncData, PropId, SceneScript } from '../engine/types';
import { ACTIONS } from '../engine/actions';

export interface QuickState {
  character: string;
  expression: string;
  action: ActionId;
  arms: ArmsOverlay;
  prop: PropId;
  facing: 1 | -1;
  background: 'studio' | 'lab' | 'transparent';
}

export interface LoadedAudio {
  name: string;
  url: string;
  src?: string;
  duration: number;
  lipsync: LipsyncData;
}

/** Kịch bản 1 nhân vật dựng từ các bộ chọn của Studio. */
export function buildQuickScene(q: QuickState, audio?: LoadedAudio | null): SceneScript {
  const info = ACTIONS[q.action];
  const lead = 0.3;
  const dur = audio ? Math.max(info.defaultDur, audio.duration + lead + 0.4) : Math.max(info.defaultDur, 2.4);
  const moving = q.action === 'walk' || q.action === 'run';
  const startX = moving ? (q.facing === 1 ? 260 : 820) : 520;
  const endX = moving ? (q.facing === 1 ? 820 : 260) : startX;
  return {
    version: 1,
    title: `Studio – ${q.character} / ${q.action} / ${q.expression}`,
    width: 1080,
    height: 1920,
    fps: 30,
    duration: Math.round(dur * 10) / 10,
    background: q.background,
    ...(audio?.src ? { audio: { src: audio.src, offset: lead } } : {}),
    actors: [
      {
        character: q.character,
        instance: q.character,
        start: { x: startX, y: 1560, scale: 1.75, facing: q.facing },
        track: [
          {
            t: 0,
            dur: Math.round(dur * 10) / 10,
            action: q.action,
            ...(q.arms !== 'none' ? { arms: q.arms } : {}),
            ...(q.action === 'hold' || q.arms === 'hold' ? { prop: q.prop } : {}),
            ...(moving ? { to: { x: endX } } : {}),
            ...(q.action === 'point' || q.arms === 'point' ? { target: { x: q.facing === 1 ? 1000 : 80, y: 640 } } : {}),
          },
        ],
        expressions: [{ t: 0, name: q.expression, blend: 0 }],
        ...(audio ? { lipsync: { offset: lead, cues: audio.lipsync.cues } } : {}),
      },
    ],
  };
}
