import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C10 · BÀ NANA — người già, dân làng, nhân chứng. Nhận diện: tóc bob bạc, kính tròn, khăn choàng hồng, áo len xanh rêu, váy nâu, lưng hơi khom. */
export const NANA: CharacterDef = {
  id: 'nana',
  code: 'C10',
  name: 'Bà Nana',
  role: 'Người già, dân làng, nhân chứng',
  bio: '"Hồi bà còn nhỏ…" — nhân chứng sống của những chuyện kỳ lạ, hiền nhưng rất sắc sảo.',
  status: 'ready',
  version: 1,
  defaultExpression: 'happy',
  proportions: { ...ADULT, height: 500, thigh: 80, shin: 78, torso: 128, hipWidth: 80, shoulderWidth: 88, upperArm: 76, forearm: 72, headR: 94, limbWidth: 28, legWidth: 32 },
  palette: {
    ...BASE_PALETTE,
    skin: '#f2cdb0',
    skinShade: '#d8aa8a',
    hair: '#e4e2ec',
    hairShade: '#c4c1d0',
    top: '#6e8b5a',
    topShade: '#566e46',
    accent: '#e98aa4',
    accentShade: '#c46a84',
    bottom: '#8a5a3a',
    bottomShade: '#6d462c',
    shoe: '#4a2f2a',
    extra: { shirt: '#fbf3e4', frame: '#8a5a3a', button: '#f2c14e', legs: '#c9b8a8', cuff: '#566e46' },
  },
  look: { hair: 'bob', eyewear: 'round', neckwear: 'shawl', top: 'cardigan', sleeve: 'long', bottom: 'skirt', nose: 'round', stoop: 8 },
};
