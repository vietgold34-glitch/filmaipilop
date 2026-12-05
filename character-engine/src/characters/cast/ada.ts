import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C03 · GIÁO SƯ ADA — nhà khoa học / nhà phát minh. Nhận diện: búi tóc bạc, kính tròn, áo blouse trắng, áo trong tím, nơ đỏ. */
export const ADA: CharacterDef = {
  id: 'prof-ada',
  code: 'C03',
  name: 'Giáo sư Ada',
  role: 'Nhà khoa học / nhà phát minh',
  bio: 'Giải thích cơ chế "vì sao nó chạy được" bằng phấn và bảng đen; hơi đãng trí, cực kỳ chính xác.',
  status: 'ready',
  version: 1,
  defaultExpression: 'neutral',
  proportions: { ...ADULT, height: 570, torso: 146, hipWidth: 70, shoulderWidth: 88, limbWidth: 27, legWidth: 32 },
  palette: {
    ...BASE_PALETTE,
    skin: '#f3d2b5',
    skinShade: '#d9ae8f',
    hair: '#c9c6d3',
    hairShade: '#a7a3b4',
    top: '#fbfbfd',
    topShade: '#d9dce6',
    accent: '#d6334a',
    accentShade: '#a8243a',
    bottom: '#4b3f6b',
    bottomShade: '#3a3054',
    shoe: '#5a3a2a',
    extra: { shirt: '#8e6cc4', tie: '#d6334a', frame: '#3a2a4a', pen: '#2e6fd0', cuff: '#d9dce6' },
  },
  look: { hair: 'bun', eyewear: 'round', neckwear: 'bowtie', top: 'coat', sleeve: 'long', nose: 'button' },
};
