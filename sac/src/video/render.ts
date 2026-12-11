import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { buildCues } from "./captions.js";
import type { ProductShortProps } from "./ProductShort.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const PUBLIC_DIR = join(ROOT, "output", "public");
export const OUT_DIR = join(ROOT, "output", "videos");

/**
 * Free local TTS. TTS_CMD gets the text on stdin and must write a WAV to {out}.
 * Default is Piper with a Vietnamese voice (Kokoro has no Vietnamese).
 */
export function tts(text: string, outWav: string, opt: { model?: string; lengthScale?: number; female?: boolean } = {}): boolean {
  const tpl = process.env.TTS_CMD ?? "piper --model voices/vi_VN-vais1000-medium.onnx --output_file {out}";
  if (tpl === "none") return false;
  try { return ttsCmd(tpl, text, outWav, opt); } catch (e) {
    // Dự phòng miễn phí: edge-tts (giọng Microsoft HoaiMy/NamMinh, pip install edge-tts) rồi ffmpeg ra WAV.
    if (edgeTts(text, outWav, opt.female ?? true, opt.lengthScale)) return true;
    // Không có giọng nào: video vẫn dựng, chỉ có phụ đề (không làm đứt dây chuyền).
    if (process.env.TTS_REQUIRED === "1") throw e;
    console.error(String((e as Error).message).slice(0, 200));
    return false;
  }
}

function edgeTts(text: string, outWav: string, female: boolean, lengthScale?: number): boolean {
  const mp3 = outWav.replace(/\.wav$/i, "") + ".edge.mp3";
  const voice = female ? process.env.EDGE_VOICE_F ?? "vi-VN-HoaiMyNeural" : process.env.EDGE_VOICE_M ?? "vi-VN-NamMinhNeural";
  const rate = lengthScale ? `${Math.round((1 / lengthScale - 1) * 100) >= 0 ? "+" : ""}${Math.round((1 / lengthScale - 1) * 100)}%` : "+0%";
  const exe = process.env.EDGE_TTS_CMD ?? "edge-tts";
  const r = spawnSync(exe, ["--voice", voice, `--rate=${rate}`, "--text", text, "--write-media", mp3], { cwd: ROOT, timeout: 60_000 });
  if (r.status !== 0 || !existsSync(mp3)) return false;
  const f = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp3, "-ar", "22050", "-ac", "1", outWav]);
  return f.status === 0 && existsSync(outWav);
}

function ttsCmd(tpl: string, text: string, outWav: string, opt: { model?: string; lengthScale?: number }): boolean {
  const [cmd, ...args] = tpl.split(" ").map((a) => a.replace("{out}", outWav));
  // Bộ đàm: mỗi phòng một giọng Piper (model khác) và tốc độ khác.
  const mi = args.indexOf("--model");
  if (opt.model && mi >= 0) args[mi + 1] = opt.model;
  if (opt.lengthScale && /piper/i.test(cmd)) args.push("--length_scale", String(opt.lengthScale));
  const r = spawnSync(cmd, args, { input: text, cwd: ROOT, shell: process.platform === "win32" });
  if (r.status !== 0 || !existsSync(outWav)) {
    throw new Error(`TTS lỗi (${tpl}): ${r.stderr?.toString().slice(0, 300) || r.error?.message}`);
  }
  return true;
}

export function mediaSeconds(file: string): number {
  const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString();
  return Number(out.trim());
}

export async function fetchImage(url: string, name: string): Promise<string> {
  mkdirSync(PUBLIC_DIR, { recursive: true });
  if (!/^https?:/.test(url)) return url;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không tải được ảnh sản phẩm ${res.status}`);
  writeFileSync(join(PUBLIC_DIR, name), Buffer.from(await res.arrayBuffer()));
  return name;
}

export function findBrowser(): string | null {
  const env = process.env.BROWSER_EXECUTABLE;
  if (env && existsSync(env)) return env;
  for (const p of [
    "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell",
    "/opt/pw-browsers/chromium_headless_shell-1243/chrome-linux/headless_shell",
  ])
    if (existsSync(p)) return p;
  return null;
}

let bundled: Promise<string> | null = null;

export interface RenderInput {
  id: string;
  hook: string;
  script: string;
  image: string; // URL or file in PUBLIC_DIR
  price: string;
  rating?: string;
  sold?: string;
  cta?: string;
  productName?: string;
  trust?: string[];
}

export async function renderProductShort(input: RenderInput) {
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(PUBLIC_DIR, { recursive: true });
  const t0 = Date.now();
  const wavName = `${input.id}.wav`;
  const hasVoice = tts(input.script, join(PUBLIC_DIR, wavName));
  const voiceSec = hasVoice ? mediaSeconds(join(PUBLIC_DIR, wavName)) : Math.max(12, input.script.split(" ").length / 2.6);
  const image = await fetchImage(input.image, `${input.id}.jpg`);
  const props: ProductShortProps = {
    hook: input.hook,
    cues: buildCues(input.script, voiceSec),
    image,
    audio: hasVoice ? wavName : undefined,
    price: input.price,
    rating: input.rating,
    sold: input.sold,
    cta: input.cta ?? "Bấm giỏ hàng để xem giá",
    durationSec: voiceSec + 2.5,
    trust: input.trust,
  };
  bundled ??= bundle({ entryPoint: join(ROOT, "src/video/Root.tsx"), publicDir: PUBLIC_DIR });
  const serveUrl = await bundled;
  const browserExecutable = findBrowser();
  const composition = await selectComposition({ serveUrl, id: "ProductShort", inputProps: props, browserExecutable });
  const file = join(OUT_DIR, `${input.id}.mp4`);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: file,
    inputProps: props,
    browserExecutable,
    pixelFormat: "yuv420p",
    crf: 20,
    concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4),
  });
  return { file, durationSec: props.durationSec, renderMs: Date.now() - t0, voice: hasVoice, aiUsd: 0 };
}

export interface SceneRender {
  voice: string;
  clip?: string;
  clipSec?: number;
  image?: string;
  ai: boolean;
}

/** Concatenate WAVs with ffmpeg (all made by the same TTS, same format). */
function concatWav(files: string[], out: string) {
  const list = out + ".txt";
  writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out]);
}

/** 60s storyboard video: one voice line per scene, scene visual = clip > keyframe > product image. */
export async function renderStoryboard(input: { id: string; hook: string; productImage: string; scenes: SceneRender[]; price: string; rating?: string; sold?: string; trust?: string[]; cta?: string }) {
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(PUBLIC_DIR, { recursive: true });
  const t0 = Date.now();
  const durs: number[] = [];
  const wavs: string[] = [];
  let voiced = true;
  for (const [i, sc] of input.scenes.entries()) {
    const w = join(PUBLIC_DIR, `${input.id}-v${i + 1}.wav`);
    const ok = tts(sc.voice, w);
    if (!ok) voiced = false;
    durs.push(ok ? mediaSeconds(w) + 0.15 : Math.max(3, sc.voice.split(" ").length / 2.6));
    if (ok) wavs.push(w);
  }
  const audio = voiced && wavs.length ? `${input.id}.wav` : undefined;
  if (audio) concatWav(wavs, join(PUBLIC_DIR, audio));
  const product = await fetchImage(input.productImage, `${input.id}.jpg`);
  let t = 0;
  const scenes = input.scenes.map((sc, i) => {
    const from = t;
    t += durs[i];
    return { from, dur: durs[i], clip: sc.clip, clipSec: sc.clipSec, image: sc.image ?? product, isProduct: !sc.image, ai: sc.ai, cues: buildCues(sc.voice, durs[i]).map((c) => ({ ...c, t: c.t + from })) };
  });
  const props = {
    hook: input.hook,
    scenes,
    audio,
    price: input.price,
    rating: input.rating,
    sold: input.sold,
    trust: input.trust ?? [],
    cta: input.cta ?? "Bấm giỏ hàng để xem giá",
    durationSec: t + 3,
  };
  bundled ??= bundle({ entryPoint: join(ROOT, "src/video/Root.tsx"), publicDir: PUBLIC_DIR });
  const serveUrl = await bundled;
  const browserExecutable = findBrowser();
  const composition = await selectComposition({ serveUrl, id: "StoryShort", inputProps: props, browserExecutable });
  const file = join(OUT_DIR, `${input.id}.mp4`);
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: file, inputProps: props, browserExecutable, pixelFormat: "yuv420p", crf: 20, concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4) });
  return { file, durationSec: props.durationSec, renderMs: Date.now() - t0, voice: voiced, ai: input.scenes.some((x) => x.ai) };
}
