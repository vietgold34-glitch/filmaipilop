import type { ExpressionDef, ExpressionParams } from './types';
import { lerp } from './math';

export const NEUTRAL: ExpressionParams = {
  browRaise: 0,
  browAngle: 0,
  eyeOpen: 1,
  eyeShape: 'normal',
  pupil: 1,
  lookX: 0,
  lookY: 0,
  lidDrop: 0,
  smile: 0.25,
  mouthOpen: 0,
  mouthWidth: 1,
  mouthSkew: 0,
  blush: 0.25,
  sweat: 0,
  tear: 0,
  anger: 0,
  sparkle: 0,
};

const ex = (id: string, label: string, p: Partial<ExpressionParams>): ExpressionDef => ({
  id,
  label,
  params: { ...NEUTRAL, ...p },
});

/** Thư viện biểu cảm dùng chung cho mọi nhân vật. */
export const EXPRESSIONS: readonly ExpressionDef[] = [
  ex('neutral', 'Bình thường', {}),
  ex('happy', 'Vui', { smile: 0.9, browRaise: 0.3, blush: 0.5, eyeOpen: 1 }),
  ex('laugh', 'Cười lớn', { smile: 1, eyeShape: 'happy', mouthOpen: 0.75, browRaise: 0.5, blush: 0.7 }),
  ex('excited', 'Phấn khích', { smile: 1, eyeOpen: 1.2, pupil: 1.2, browRaise: 0.8, mouthOpen: 0.5, sparkle: 1, blush: 0.6 }),
  ex('surprised', 'Ngạc nhiên', { eyeShape: 'wide', eyeOpen: 1.25, pupil: 0.7, browRaise: 1, smile: 0, mouthOpen: 0.6, mouthWidth: 0.7 }),
  ex('shocked', 'Sốc', { eyeShape: 'wide', eyeOpen: 1.3, pupil: 0.5, browRaise: 1, smile: -0.3, mouthOpen: 0.9, mouthWidth: 0.8, sweat: 1 }),
  ex('sad', 'Buồn', { browAngle: -1, browRaise: 0.2, eyeOpen: 0.8, lookY: 0.5, smile: -0.8, blush: 0 }),
  ex('crying', 'Khóc', { browAngle: -1, browRaise: 0.4, eyeShape: 'closed', smile: -1, mouthOpen: 0.35, tear: 1 }),
  ex('angry', 'Giận', { browAngle: 1, browRaise: -0.6, lidDrop: 0.45, smile: -0.6, mouthWidth: 1.1, anger: 1, blush: 0 }),
  ex('scared', 'Sợ hãi', { browAngle: -0.8, browRaise: 0.9, eyeOpen: 1.2, pupil: 0.55, smile: -0.5, mouthOpen: 0.3, mouthWidth: 1.2, sweat: 1, blush: 0 }),
  ex('thinking', 'Suy nghĩ', { browAngle: 0.3, browRaise: 0.1, lookX: 0.6, lookY: -0.7, smile: 0, mouthSkew: 0.6, mouthWidth: 0.7 }),
  ex('confused', 'Bối rối', { browAngle: -0.4, browRaise: 0.5, lookX: -0.3, smile: -0.2, mouthSkew: -0.8, mouthWidth: 0.8, sweat: 0.6 }),
  ex('smug', 'Đắc ý', { lidDrop: 0.4, smile: 0.7, mouthSkew: 0.9, browRaise: 0.2, browAngle: 0.2, lookX: 0.4 }),
  ex('determined', 'Quyết tâm', { browAngle: 0.7, browRaise: -0.3, lidDrop: 0.2, smile: 0.2, mouthWidth: 1.05, sparkle: 0.6 }),
  ex('sleepy', 'Buồn ngủ', { eyeOpen: 0.35, lidDrop: 0.2, browRaise: -0.2, smile: 0.05, mouthOpen: 0.15, mouthWidth: 0.6 }),
];

export const EXPRESSION_IDS = EXPRESSIONS.map((e) => e.id);

export function getExpression(id: string): ExpressionParams {
  const e = EXPRESSIONS.find((x) => x.id === id);
  if (!e) throw new Error(`Biểu cảm không tồn tại: "${id}". Có: ${EXPRESSION_IDS.join(', ')}`);
  return e.params;
}

export function blendExpression(a: ExpressionParams, b: ExpressionParams, p: number): ExpressionParams {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof ExpressionParams)[]) {
    if (k === 'eyeShape') continue;
    (out[k] as number) = lerp(a[k] as number, b[k] as number, p);
  }
  out.eyeShape = p < 0.5 ? a.eyeShape : b.eyeShape;
  return out;
}
