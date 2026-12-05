import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C04 · VUA OTTO — vua, quan chức, người quyền lực. Nhận diện: vương miện vàng, râu trắng dài, áo choàng đỏ viền lông trắng, bụng phệ. */
export const OTTO: CharacterDef = {
  id: 'king-otto',
  code: 'C04',
  name: 'Vua Otto',
  role: 'Vua, quan chức, người quyền lực',
  bio: 'Ra những sắc lệnh kỳ quặc đã thật sự làm thay đổi lịch sử; to tiếng nhưng dễ bị lừa.',
  status: 'ready',
  version: 1,
  defaultExpression: 'smug',
  proportions: { ...ADULT, height: 590, torso: 150, hipWidth: 98, shoulderWidth: 112, headR: 102, legWidth: 40, limbWidth: 33 },
  palette: {
    ...BASE_PALETTE,
    skin: '#f4c7a6',
    skinShade: '#dba584',
    hair: '#eeeef2',
    hairShade: '#cfcfd8',
    top: '#b3263a',
    topShade: '#8a1b2c',
    accent: '#f2c14e',
    accentShade: '#c99520',
    bottom: '#3a2f5c',
    bottomShade: '#2b2347',
    shoe: '#3a2a1a',
    extra: { gold: '#f2c14e', goldShade: '#c99520', gem: '#e4483f', gem2: '#2a9d8f', beard: '#f4f4f8', fur: '#fbf3e4', nose: '#f0a98f', cuff: '#fbf3e4' },
  },
  look: { hair: 'short', headwear: 'crown', facialHair: 'beard', top: 'robe', sleeve: 'long', nose: 'big', belly: 1 },
};
