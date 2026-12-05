import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C06 · MAE — người lao động, công nhân, nông dân. Nhận diện: khăn trùm đầu đỏ chấm bi, bím tóc, quần yếm xanh, áo vàng xắn tay. */
export const MAE: CharacterDef = {
  id: 'mae',
  code: 'C06',
  name: 'Mae',
  role: 'Người lao động, công nhân, nông dân',
  bio: 'Người làm thật, chịu hậu quả thật — và thường là người nghĩ ra cách sửa đầu tiên.',
  status: 'ready',
  version: 1,
  defaultExpression: 'determined',
  proportions: { ...ADULT, height: 550, torso: 136, hipWidth: 76, shoulderWidth: 94, headR: 96 },
  palette: {
    ...BASE_PALETTE,
    skin: '#c98d62',
    skinShade: '#a8714b',
    hair: '#5a2e1a',
    hairShade: '#432212',
    top: '#f2c14e',
    topShade: '#d0a032',
    accent: '#d93a3a',
    accentShade: '#a82a2a',
    bottom: '#3d6fb6',
    bottomShade: '#2f5690',
    shoe: '#6b3b2b',
    extra: { hat: '#d93a3a', hatShade: '#a82a2a', gold: '#f2c14e', tie: '#d93a3a' },
  },
  look: { hair: 'braid', headwear: 'bandana', top: 'overalls', sleeve: 'rolled', nose: 'button' },
};
