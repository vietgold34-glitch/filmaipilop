import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C07 · BÁC SĨ IVO — chuyên gia hay chế giễu (authority). Nhận diện: hói có viền tóc nâu, ria mép rậm, kính một mắt, vest nâu, cà vạt xanh. */
export const IVO: CharacterDef = {
  id: 'doc-ivo',
  code: 'C07',
  name: 'Bác sĩ Ivo',
  role: 'Chuyên gia hay chế giễu (authority)',
  bio: '"Hoàn toàn vô lý!" — người cười nhạo ý tưởng mới, rồi cuối cùng bị chứng minh là sai.',
  status: 'ready',
  version: 1,
  defaultExpression: 'smug',
  proportions: { ...ADULT, height: 580, torso: 148, hipWidth: 80, shoulderWidth: 100, headR: 100 },
  palette: {
    ...BASE_PALETTE,
    skin: '#f0c49a',
    skinShade: '#d39d70',
    hair: '#7a4e2e',
    hairShade: '#5e3a20',
    top: '#8a6240',
    topShade: '#6d4b2f',
    accent: '#2f6fa8',
    accentShade: '#24557f',
    bottom: '#4a3a2c',
    bottomShade: '#392c21',
    shoe: '#1d1a2b',
    extra: { shirt: '#fbf3e4', tie: '#2f6fa8', gold: '#c9893a', beard: '#7a4e2e', cuff: '#6d4b2f' },
  },
  look: { hair: 'bald', eyewear: 'monocle', facialHair: 'mustache', neckwear: 'tie', top: 'vest', sleeve: 'long', nose: 'big', belly: 0.35 },
};
