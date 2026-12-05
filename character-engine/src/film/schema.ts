import { z } from 'zod';
import { actorSchema } from '../engine/script';
import type { FilmScript } from './types';

const key = z.union([z.number(), z.array(z.tuple([z.number(), z.number()]).or(z.tuple([z.number(), z.number(), z.string()])))]);
const span = z.tuple([z.number(), z.number()]);

const filmActor = actorSchema.extend({ dye: key.optional(), show: span.optional() }).strict();

const item = z
  .object({
    kind: z.string(),
    x: key,
    y: key,
    scale: key.optional(),
    rot: key.optional(),
    opacity: key.optional(),
    k: key.optional(),
    show: span.optional(),
    front: z.boolean().optional(),
    screen: z.boolean().optional(),
    flip: z.boolean().optional(),
    label: z.string().optional(),
  })
  .strict();

const fx = z
  .object({
    kind: z.enum(['burst', 'smoke', 'flash', 'bills', 'speedlines', 'shockwave', 'vignette', 'sparkle', 'alarm', 'dust']),
    t: z.number(),
    dur: z.number().positive(),
    x: z.number().optional(),
    y: z.number().optional(),
    amount: z.number().optional(),
    color: z.string().optional(),
    seed: z.number().optional(),
    screen: z.boolean().optional(),
  })
  .strict();

const text = z
  .object({
    t: z.number(),
    dur: z.number(),
    text: z.string(),
    x: z.number(),
    y: z.number(),
    size: z.number().optional(),
    fill: z.string().optional(),
    stroke: z.string().optional(),
    rot: z.number().optional(),
    anim: z.enum(['pop', 'type', 'fade', 'stamp']).optional(),
    screen: z.boolean().optional(),
    font: z.string().optional(),
  })
  .strict();

const shot = z
  .object({
    t: z.number().min(0),
    dur: z.number().positive(),
    background: z.string(),
    bgk: key.optional(),
    camera: z.object({ zoom: key.optional(), x: key.optional(), y: key.optional(), rot: key.optional() }).strict().optional(),
    shake: z.array(z.object({ t: z.number(), dur: z.number(), amp: z.number() }).strict()).optional(),
    actors: z.array(filmActor).optional(),
    items: z.array(item).optional(),
    fx: z.array(fx).optional(),
    text: z.array(text).optional(),
    enter: z.enum(['cut', 'flash', 'whip', 'iris']).optional(),
  })
  .strict();

export const filmSchema = z
  .object({
    version: z.literal(1),
    title: z.string().optional(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().positive(),
    duration: z.number().positive(),
    shots: z.array(shot).min(1),
    words: z.array(z.object({ w: z.string(), t: z.number(), e: z.number() }).strict()).optional(),
    captionY: z.number().optional(),
    hideCaptions: z.array(span).optional(),
    audio: z.object({ src: z.string(), volume: z.number().optional() }).strict().optional(),
  })
  .strict();

export function parseFilm(input: unknown): FilmScript {
  const r = filmSchema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues.slice(0, 12).map((i) => `• ${i.path.join('.') || '(gốc)'}: ${i.message}`).join('\n');
    throw new Error(`Film JSON không hợp lệ:\n${msg}`);
  }
  const f = r.data as FilmScript;
  f.shots.sort((a, b) => a.t - b.t);
  for (const s of f.shots) for (const a of s.actors ?? []) a.track.sort((p, q) => p.t - q.t);
  return f;
}

export const filmFrames = (f: FilmScript) => Math.max(1, Math.round(f.duration * f.fps));
