import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C05 · SLICK — kẻ lừa đảo / thương nhân gian. Nhận diện: mũ chóp cao, ria mép mảnh, mũi dài, vest sọc tím, nơ xanh lá, gầy cao. */
export const SLICK: CharacterDef = {
  id: 'slick',
  code: 'C05',
  name: 'Slick',
  role: 'Kẻ lừa đảo / thương nhân gian',
  bio: 'Luôn có "một món hời không thể bỏ lỡ"; là lý do rất nhiều luật lệ và phát minh ra đời.',
  status: 'ready',
  version: 1,
  defaultExpression: 'smug',
  proportions: { ...ADULT, height: 620, thigh: 104, shin: 102, torso: 150, hipWidth: 62, shoulderWidth: 86, upperArm: 90, forearm: 84, headR: 92, limbWidth: 25, legWidth: 30 },
  palette: {
    ...BASE_PALETTE,
    skin: '#e8c19a',
    skinShade: '#c99f78',
    hair: '#17141f',
    hairShade: '#0d0b12',
    top: '#5b3b8c',
    topShade: '#46296f',
    accent: '#3fbf6f',
    accentShade: '#2c9152',
    bottom: '#3b2a5c',
    bottomShade: '#2c1f45',
    shoe: '#17141f',
    extra: { hat: '#26222f', hatBand: '#3fbf6f', stripe: '#d8c8f0', shirt: '#fbf3e4', tie: '#3fbf6f', cuff: '#46296f' },
  },
  look: { hair: 'side', headwear: 'tophat', facialHair: 'thin', neckwear: 'bowtie', top: 'vest', sleeve: 'long', pattern: 'pinstripe', nose: 'long' },
};
