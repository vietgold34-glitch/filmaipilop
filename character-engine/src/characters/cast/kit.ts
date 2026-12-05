import type { CharacterDef } from '../../engine/types';

/**
 * C01 · KIT — nhân vật Hero (dẫn chuyện).
 * Nhận diện cố định: đầu tròn lớn, chỏm tóc xoăn hình tia chớp, kính phi công bằng đồng trên trán,
 * khăn quàng vàng mù tạt, áo khoác xanh mòng két xắn tay, dây túi đeo chéo nâu, giày đỏ.
 * Mọi thay đổi ngoại hình phải tăng `version` (test dấu vân tay sẽ báo).
 */
export const KIT: CharacterDef = {
  id: 'kit',
  code: 'C01',
  name: 'Kit',
  role: 'Hero · người dẫn chuyện tò mò',
  bio: 'Nhà thám hiểm-phát minh trẻ, luôn hỏi "Vì sao?" và đi xuyên thời gian để xem tận mắt.',
  status: 'ready',
  version: 1,
  defaultExpression: 'happy',
  proportions: {
    height: 560,
    thigh: 92,
    shin: 90,
    footLen: 46,
    torso: 140,
    hipWidth: 74,
    shoulderWidth: 96,
    upperArm: 84,
    forearm: 78,
    handR: 19,
    headR: 98,
    neck: 22,
    limbWidth: 30,
    legWidth: 36,
  },
  palette: {
    ink: '#1d1a2b',
    skin: '#f6c9a0',
    skinShade: '#dea47c',
    hair: '#3a2a4a',
    hairShade: '#2a1d36',
    top: '#2a9d8f',
    topShade: '#1f7a6f',
    accent: '#f2b632',
    accentShade: '#cf9420',
    bottom: '#2f3e66',
    bottomShade: '#24304f',
    shoe: '#e4483f',
    shoeSole: '#fbf3e4',
    eyeWhite: '#ffffff',
    iris: '#1d1a2b',
    mouth: '#5b1f2e',
    tongue: '#ef7d87',
    teeth: '#ffffff',
    blush: '#ff8f8f',
    extra: { brass: '#c9893a', brassShade: '#9c6524', lens: '#9fe3ef', strap: '#7a4a2a', shirt: '#fbf3e4' },
  },
  look: { hair: 'tuft', headwear: 'goggles', neckwear: 'scarf', top: 'jacket', strap: true, nose: 'button' },
};
