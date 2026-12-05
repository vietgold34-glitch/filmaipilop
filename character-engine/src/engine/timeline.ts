/**
 * Bộ giải timeline: (kịch bản JSON, thời điểm t) → trạng thái từng diễn viên.
 * Hàm thuần, không có trạng thái ẩn → khung hình nào cũng tính lại được (Remotion render song song).
 */
import type { ActorScript, ActorState, Facing, Pose, SceneScript, TrackSegment, Vec2 } from './types';
import { ACTIONS, applyArms, blendPose, type ActionCtx } from './actions';
import { blendExpression, getExpression } from './expressions';
import { proceduralViseme, visemeAt } from './lipsync/analyze';
import { getCharacter } from '../characters';
import { clamp, ease, seg } from './math';

const POSE_BLEND = 0.22;

interface Placed {
  seg: TrackSegment;
  from: Vec2;
  to: Vec2;
  facing: Facing;
}

/** Tính trước vị trí đầu/cuối + hướng nhìn của mọi đoạn. */
export function placeTrack(actor: ActorScript): Placed[] {
  let pos: Vec2 = { x: actor.start.x, y: actor.start.y };
  let facing: Facing = actor.start.facing ?? 1;
  return actor.track.map((s) => {
    const info = ACTIONS[s.action];
    const to: Vec2 = info.locomotion && s.to ? { x: s.to.x ?? pos.x, y: s.to.y ?? pos.y } : { ...pos };
    if (s.facing) facing = s.facing;
    else if (Math.abs(to.x - pos.x) > 1) facing = to.x > pos.x ? 1 : -1;
    else if (s.target && Math.abs(s.target.x - pos.x) > 40) facing = s.target.x > pos.x ? 1 : -1; // tự quay về phía mục tiêu chỉ tay
    const p = { seg: s, from: pos, to, facing };
    pos = to;
    return p;
  });
}

function moveProgress(s: TrackSegment, u: number): number {
  if (s.action === 'jump') return ease('power1.inOut')(seg(u, 0.26, 0.82));
  if (s.ease) return ease(s.ease)(u);
  return u; // đi/chạy đều tốc để bước chân khớp quãng đường
}

function poseAt(actor: ActorScript, pl: Placed, lt: number, scale: number, x: number, y: number, seed: number): Pose {
  const def = getCharacter(actor.character);
  const s = pl.seg;
  const u = clamp(lt / s.dur);
  const dx = pl.to.x - pl.from.x,
    dy = pl.to.y - pl.from.y;
  const total = Math.hypot(dx, dy) / scale;
  const ctx: ActionCtx = {
    def,
    t: lt,
    dur: s.dur,
    dist: total * moveProgress(s, u),
    moving: total > 1,
    height: s.height,
    seed,
    target: s.target ? { x: ((s.target.x - x) / scale) * pl.facing, y: (s.target.y - y) / scale } : undefined,
  };
  return applyArms(ACTIONS[s.action].fn(ctx), s.arms, ctx);
}

export function evaluateActor(actor: ActorScript, t: number, index = 0, placed = placeTrack(actor)): ActorState {
  const def = getCharacter(actor.character);
  const scale = actor.start.scale ?? 1;
  const seed = index * 7.13 + 1;

  // đoạn đang chạy (hoặc khoảng trống sau đoạn cuối → đứng yên)
  let i = placed.findIndex((p, k) => t >= p.seg.t && (k === placed.length - 1 || t < placed[k + 1].seg.t));
  if (i < 0) i = 0;
  const cur = placed[i];
  const lt = Math.max(0, t - cur.seg.t);
  const inside = lt <= cur.seg.dur;
  const u = clamp(lt / cur.seg.dur);
  const mp = moveProgress(cur.seg, u);
  const x = cur.from.x + (cur.to.x - cur.from.x) * mp;
  const y = cur.from.y + (cur.to.y - cur.from.y) * mp;

  let pose: Pose;
  if (inside) pose = poseAt(actor, cur, lt, scale, x, y, seed);
  else {
    const idle = ACTIONS.idle.fn({ def, t, dur: 1, dist: 0, moving: false, seed });
    const end = poseAt(actor, cur, cur.seg.dur, scale, x, y, seed);
    pose = blendPose(end, idle, ease('power2.out')(clamp((lt - cur.seg.dur) / POSE_BLEND)));
  }
  // hoà trộn từ tư thế cuối của đoạn trước để chuyển cảnh không giật
  if (i > 0 && lt < POSE_BLEND) {
    const prev = placed[i - 1];
    const gap = cur.seg.t - (prev.seg.t + prev.seg.dur);
    const prevPose =
      gap > POSE_BLEND
        ? ACTIONS.idle.fn({ def, t, dur: 1, dist: 0, moving: false, seed })
        : poseAt(actor, prev, Math.min(t - prev.seg.t, prev.seg.dur), scale, prev.to.x, prev.to.y, seed);
    pose = blendPose(prevPose, pose, ease('power2.out')(lt / POSE_BLEND));
  }

  // biểu cảm
  const keys = (actor.expressions ?? []).slice().sort((a, b) => a.t - b.t);
  let expression = getExpression(def.defaultExpression);
  for (let k = 0; k < keys.length; k++) {
    if (keys[k].t > t) break;
    const prev = k > 0 ? getExpression(keys[k - 1].name) : getExpression(def.defaultExpression);
    const b = keys[k].blend ?? 0.25;
    const p = b <= 0 ? 1 : ease('power2.out')(clamp((t - keys[k].t) / b));
    expression = blendExpression(prev, getExpression(keys[k].name), p);
  }

  // khẩu hình
  let viseme = visemeAt(actor.lipsync, t);
  if (!viseme && !actor.lipsync && inside && cur.seg.action === 'talk') viseme = proceduralViseme(lt + seed);

  const holding = inside && (cur.seg.action === 'hold' || cur.seg.arms === 'hold');
  return {
    key: actor.instance ?? `${actor.character}-${index}`,
    def,
    x,
    y,
    scale,
    facing: cur.facing,
    pose,
    expression,
    viseme,
    prop: holding ? cur.seg.prop ?? 'lightbulb' : 'none',
    time: t,
  };
}

export function evaluateScene(scene: SceneScript, t: number): ActorState[] {
  return scene.actors.map((a, i) => evaluateActor(a, t, i));
}

export function sceneFrames(scene: SceneScript): number {
  return Math.max(1, Math.round(scene.duration * scene.fps));
}
