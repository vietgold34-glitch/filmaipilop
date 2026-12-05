import type { Palette, Proportions } from '../engine/types';

/** Tỉ lệ người lớn chuẩn (Kit). Nhân vật khác ghi đè vài số để có vóc dáng riêng. */
export const ADULT: Proportions = {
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
};

export const BASE_PALETTE: Omit<Palette, 'skin' | 'skinShade' | 'hair' | 'hairShade' | 'top' | 'topShade' | 'accent' | 'accentShade' | 'bottom' | 'bottomShade' | 'shoe' | 'extra'> = {
  ink: '#1d1a2b',
  shoeSole: '#fbf3e4',
  eyeWhite: '#ffffff',
  iris: '#1d1a2b',
  mouth: '#5b1f2e',
  tongue: '#ef7d87',
  teeth: '#ffffff',
  blush: '#ff8f8f',
};
