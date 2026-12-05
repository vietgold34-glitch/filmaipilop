import type { CharacterDef } from '../../engine/types';
import { ADULT, BASE_PALETTE } from '../base';

/** C09 · SARGE — lính gác, cảnh sát, quân nhân. Nhận diện: mũ kê-pi xanh huy hiệu vàng, ria mép đen, đồng phục xanh có sao, vai rộng. */
export const SARGE: CharacterDef = {
  id: 'sarge',
  code: 'C09',
  name: 'Sarge',
  role: 'Lính gác, cảnh sát, quân nhân',
  bio: 'Làm đúng luật từng chữ một — kể cả khi luật đó vô lý đến buồn cười.',
  status: 'ready',
  version: 1,
  defaultExpression: 'determined',
  proportions: { ...ADULT, height: 590, torso: 146, hipWidth: 80, shoulderWidth: 116, upperArm: 86, forearm: 80, limbWidth: 34, legWidth: 38 },
  palette: {
    ...BASE_PALETTE,
    skin: '#8d5b3e',
    skinShade: '#6e442c',
    hair: '#151515',
    hairShade: '#0a0a0a',
    top: '#2f5aa8',
    topShade: '#244687',
    accent: '#f2c14e',
    accentShade: '#c99520',
    bottom: '#1f3060',
    bottomShade: '#17244a',
    shoe: '#111111',
    extra: { hat: '#1f3060', hatShade: '#17244a', gold: '#f2c14e', belt: '#26222f', beard: '#151515', cuff: '#244687' },
  },
  look: { hair: 'short', headwear: 'cap', facialHair: 'mustache', top: 'uniform', sleeve: 'long', nose: 'round' },
};
