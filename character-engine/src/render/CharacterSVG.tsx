import type { ActorState } from '../engine/types';
import { solveLocal } from '../engine/skeleton';
import { clamp } from '../engine/math';
import { InJoint } from './primitives';
import { Arm, Leg } from './parts/Limbs';
import { Torso, ScarfTail, ScarfWrap, NeckPiece } from './parts/Torso';
import { Head } from './parts/Head';

/**
 * Vẽ 1 nhân vật từ trạng thái đã giải. Mỗi bộ phận là một <g id="{instance}-{bộ phận}"> riêng
 * (head, eye-front, mouth, arm-front, forearm-front, hand-front, leg-back, foot-back, ...).
 */
export function CharacterSVG({ state }: { state: ActorState }) {
  const { def, pose, scale, facing } = state;
  const prefix = state.key;
  const local = solveLocal(def, pose);
  const c = def.palette;
  const air = clamp(-pose.rootY / 300);
  const motion = clamp(Math.abs(pose.thighFront - pose.thighBack) / 70 + air);
  // góc xoay thế giới của cổ tay trước, để đạo cụ luôn dựng đứng
  const wristRot = pose.lean - pose.shoulderFront - pose.elbowFront;
  return (
    <g id={prefix} data-character={def.id} data-version={def.version} transform={`translate(${state.x} ${state.y}) scale(${facing * scale} ${scale})`}>
      <ellipse id={`${prefix}-shadow`} cx={pose.rootX} cy={4} rx={def.proportions.hipWidth * 1.15 * (1 - air * 0.45)} ry={16 * (1 - air * 0.45)} fill="#000" opacity={0.22 * (1 - air * 0.5)} />
      <InJoint joint="chest" local={local}>
        <Arm def={def} local={local} side="Back" hand={pose.handBack} prefix={prefix} worldRot={0} />
      </InJoint>
      <InJoint joint="pelvis" local={local}>
        <Leg def={def} local={local} side="Back" prefix={prefix} />
        <Leg def={def} local={local} side="Front" prefix={prefix} />
      </InJoint>
      <InJoint joint="spine" local={local}>
        {def.look.neckwear === 'scarf' && <ScarfTail def={def} prefix={prefix} t={state.time} flutter={motion} />}
        <Torso def={def} prefix={prefix} />
      </InJoint>
      <InJoint joint="neck" local={local}>
        <rect id={`${prefix}-neck`} x={-16} y={-def.proportions.neck - 14} width={32} height={def.proportions.neck + 24} rx={10} fill={c.skinShade} stroke={c.ink} strokeWidth={6} />
      </InJoint>
      <InJoint joint="chest" local={local}>
        {def.look.neckwear === 'scarf' && <ScarfWrap def={def} prefix={prefix} />}
        <NeckPiece def={def} prefix={prefix} />
      </InJoint>
      <InJoint joint="head" local={local}>
        <Head def={def} prefix={prefix} expr={state.expression} viseme={state.viseme} t={state.time} motion={motion} />
      </InJoint>
      <InJoint joint="chest" local={local}>
        <Arm def={def} local={local} side="Front" hand={pose.handFront} prefix={prefix} prop={state.prop} worldRot={wristRot} />
      </InJoint>
    </g>
  );
}
