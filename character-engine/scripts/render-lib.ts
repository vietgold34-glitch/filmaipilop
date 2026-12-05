/** Render kịch bản JSON → MP4 bằng Remotion (dùng chung cho CLI và nút "Render thử" của Studio). */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { parseScene } from '../src/engine/script';
import type { SceneScript } from '../src/engine/types';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Ưu tiên BROWSER_EXECUTABLE; trong máy cloud dùng Chromium headless shell cài sẵn; nếu không có, Remotion tự tải. */
export function findBrowser(): string | null {
  const env = process.env.BROWSER_EXECUTABLE;
  if (env && existsSync(env)) return env;
  for (const p of [
    '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell',
    '/opt/pw-browsers/chromium_headless_shell-1243/chrome-linux/headless_shell',
  ])
    if (existsSync(p)) return p;
  return null;
}

let bundled: Promise<string> | null = null;
function getBundle(): Promise<string> {
  bundled ??= bundle({ entryPoint: resolve(ROOT, 'src/remotion/index.ts'), publicDir: resolve(ROOT, 'public') });
  return bundled;
}

export async function renderScene(input: unknown, outFile: string, onProgress?: (p: number) => void): Promise<{ file: string; frames: number; seconds: number }> {
  const scene: SceneScript = parseScene(input);
  const t0 = Date.now();
  const serveUrl = await getBundle();
  const browserExecutable = findBrowser();
  const inputProps = { scene };
  const composition = await selectComposition({ serveUrl, id: 'CharacterScene', inputProps, browserExecutable });
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: outFile,
    inputProps,
    browserExecutable,
    pixelFormat: 'yuv420p',
    crf: 18,
    concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4),
    onProgress: ({ progress }) => onProgress?.(progress),
  });
  return { file: outFile, frames: composition.durationInFrames, seconds: (Date.now() - t0) / 1000 };
}
