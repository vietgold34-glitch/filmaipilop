import type { CharacterDef } from '../engine/types';
import { fnv1a, stableStringify } from '../engine/math';
import { KIT } from './kit';
import { ROSTER } from './roster';

export { ROSTER };

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

/** Thư viện nhân vật đã hoàn thiện. Định nghĩa bị đóng băng: kịch bản không thể sửa ngoại hình lúc chạy. */
const LIBRARY: Record<string, CharacterDef> = {};
for (const def of [KIT]) LIBRARY[def.id] = deepFreeze(def);

export function getCharacter(id: string): CharacterDef {
  const d = LIBRARY[id];
  if (!d) throw new Error(`Nhân vật không tồn tại hoặc chưa hoàn thiện: "${id}". Có: ${Object.keys(LIBRARY).join(', ')}`);
  return d;
}
export const listCharacters = (): CharacterDef[] => Object.values(LIBRARY);
export const hasCharacter = (id: string) => id in LIBRARY;

/** Dấu vân tay nhận diện: đổi bất kỳ màu/tỉ lệ/bộ phận nào cũng đổi dấu này. */
export function identityFingerprint(def: CharacterDef): string {
  const { proportions, palette, look, id, version } = def;
  return `${id}@${version}#${fnv1a(stableStringify({ proportions, palette, look }))}`;
}
