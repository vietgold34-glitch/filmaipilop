import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C08 · PIP — đứa trẻ, người quan sát ngây thơ. Nhận diện: nhỏ con đầu to, tóc vàng dựng, áo thun xanh lá, quần đùi, giày vàng. */
export const PIP: CharacterDef = {
  id: 'pip',
  code: 'C08',
  name: 'Pip',
  role: 'Đứa trẻ, người quan sát ngây thơ',
  bio: 'Nói ra điều hiển nhiên mà người lớn không thấy — thường là câu chốt hài của video.',
  status: 'ready',
  version: 1,
  defaultExpression: 'happy',
  proportions: { ...ADULT, height: 400, thigh: 58, shin: 56, footLen: 36, torso: 96, hipWidth: 60, shoulderWidth: 70, upperArm: 56, forearm: 52, handR: 15, headR: 92, neck: 14, limbWidth: 22, legWidth: 26 },
  palette: {
    ...BASE_PALETTE,
    skin: '#f9d4b4',
    skinShade: '#e2b08e',
    hair: '#f2c14e',
    hairShade: '#c99520',
    top: '#5cb85c',
    topShade: '#479447',
    accent: '#ffffff',
    accentShade: '#e6e6e6',
    bottom: '#3a5a9a',
    bottomShade: '#2c467a',
    shoe: '#f2b632',
    extra: { collar: '#479447' },
  },
  look: { hair: 'spiky', top: 'shirt', sleeve: 'short', bottom: 'shorts', nose: 'button' },
};
