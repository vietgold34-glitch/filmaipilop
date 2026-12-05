import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C02 · BO — bạn đồng hành, hỏi đúng câu khán giả đang nghĩ. Nhận diện: mũ len cam có quả bông, áo sọc xanh, người tròn thấp. */
export const BO: CharacterDef = {
  id: 'bo',
  code: 'C02',
  name: 'Bo',
  role: 'Bạn đồng hành, hỏi câu của khán giả',
  bio: 'Tròn trịa, ham ăn, hay thắc mắc "Khoan, vậy là sao?" — giúp người xem theo kịp câu chuyện.',
  status: 'ready',
  version: 1,
  defaultExpression: 'neutral',
  proportions: { ...ADULT, height: 500, thigh: 76, shin: 72, torso: 132, hipWidth: 96, shoulderWidth: 104, upperArm: 76, forearm: 70, headR: 100, legWidth: 40, limbWidth: 32 },
  palette: {
    ...BASE_PALETTE,
    skin: '#a8714b',
    skinShade: '#8a5a3a',
    hair: '#2a1d16',
    hairShade: '#1c130e',
    top: '#3d7dd8',
    topShade: '#2c5fa8',
    accent: '#f28c28',
    accentShade: '#c96d14',
    bottom: '#6b5b4b',
    bottomShade: '#54463a',
    shoe: '#2f8f5b',
    extra: { hat: '#f28c28', hatShade: '#c96d14', stripe: '#cfe1fb', collar: '#2c5fa8' },
  },
  look: { hair: 'short', headwear: 'beanie', top: 'shirt', sleeve: 'short', pattern: 'stripes', nose: 'round', belly: 0.7 },
};
