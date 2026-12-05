/**
 * Lược đồ JSON điều khiển nhân vật (kiểm tra bằng zod).
 * Lược đồ ở chế độ strict: kịch bản chỉ được tham chiếu nhân vật bằng ID, mọi khoá lạ (vd. "palette",
 * "color", "hair") đều bị từ chối → nhận diện nhân vật không thể bị đổi giữa các cảnh.
 */
import { z } from 'zod';
import type { SceneScript } from './types';
import { ACTION_IDS } from './actions';
import { EXPRESSION_IDS } from './expressions';
import { VISEMES } from './types';
import { hasCharacter } from '../characters';

const vec = z.object({ x: z.number(), y: z.number() }).strict();
const facing = z.union([z.literal(1), z.literal(-1)]);

const segment = z
  .object({
    t: z.number().min(0),
    dur: z.number().positive(),
    action: z.enum(ACTION_IDS as [string, ...string[]]),
    arms: z.enum(['none', 'point', 'hold', 'wave']).optional(),
    prop: z.enum(['none', 'lightbulb', 'scroll', 'magnifier', 'wrench', 'book', 'coin', 'moneybag', 'cash', 'teacup', 'badge']).optional(),
    to: z.object({ x: z.number().optional(), y: z.number().optional() }).strict().optional(),
    target: vec.optional(),
    facing: facing.optional(),
    ease: z.string().optional(),
    height: z.number().positive().optional(),
  })
  .strict();

export const actorSchema = z
  .object({
    character: z.string().refine(hasCharacter, (id) => ({ message: `Nhân vật "${id}" không có trong thư viện` })),
    instance: z.string().optional(),
    start: z.object({ x: z.number(), y: z.number(), scale: z.number().positive().optional(), facing: facing.optional() }).strict(),
    track: z.array(segment).min(1),
    expressions: z
      .array(
        z
          .object({
            t: z.number().min(0),
            name: z.enum(EXPRESSION_IDS as [string, ...string[]]),
            blend: z.number().min(0).optional(),
          })
          .strict(),
      )
      .optional(),
    lipsync: z
      .object({
        offset: z.number(),
        cues: z.array(z.object({ start: z.number(), end: z.number(), value: z.enum(VISEMES as [string, ...string[]]) }).strict()),
      })
      .strict()
      .optional(),
  })
  .strict();

export const sceneSchema = z
  .object({
    version: z.literal(1),
    title: z.string().optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().positive(),
    duration: z.number().positive(),
    background: z.enum(['studio', 'lab', 'transparent']).optional(),
    caption: z.array(z.object({ t: z.number(), dur: z.number(), text: z.string() }).strict()).optional(),
    captionY: z.number().min(0).max(1).optional(),
    audio: z.object({ src: z.string(), offset: z.number().optional(), volume: z.number().optional() }).strict().optional(),
    actors: z.array(actorSchema),
  })
  .strict();

export function parseScene(input: unknown): SceneScript {
  const r = sceneSchema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `• ${i.path.join('.') || '(gốc)'}: ${i.message}`).join('\n');
    throw new Error(`Kịch bản JSON không hợp lệ:\n${msg}`);
  }
  const s = r.data as SceneScript;
  for (const a of s.actors) a.track.sort((p, q) => p.t - q.t);
  return s;
}
