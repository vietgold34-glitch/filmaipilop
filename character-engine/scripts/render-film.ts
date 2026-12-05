/**
 * Render phim nhiều shot (film JSON) bằng Remotion.
 *   npm run film -- film.json out.mp4
 *   npm run film -- film.json out-dir --still 0.1,5,12.5   (xuất ảnh PNG tại các mốc giây để duyệt nhanh)
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { parseFilm } from '../src/film/schema';
import { findBrowser } from './render-lib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const [src, out = 'out/film.mp4'] = args;
const stillIdx = args.indexOf('--still');
if (!src) {
  console.error('Dùng: npm run film -- <film.json> <out.mp4 | out-dir --still t1,t2>');
  process.exit(1);
}
const film = parseFilm(JSON.parse(readFileSync(src, 'utf8')));
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: resolve(ROOT, 'src/remotion/index.ts'), publicDir: resolve(ROOT, 'public') });
const browserExecutable = findBrowser();
const inputProps = { film };
const composition = await selectComposition({ serveUrl, id: 'Film', inputProps, browserExecutable });
if (stillIdx >= 0) {
  mkdirSync(out, { recursive: true });
  for (const s of args[stillIdx + 1].split(',')) {
    const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(s) * film.fps));
    const file = `${out}/still-${s}.png`;
    await renderStill({ composition, serveUrl, inputProps, browserExecutable, frame, output: file, scale: Number(process.env.STILL_SCALE ?? 0.5) });
    console.log(file);
  }
} else {
  mkdirSync(dirname(out), { recursive: true });
  let last = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: out,
    inputProps,
    browserExecutable,
    pixelFormat: 'yuv420p',
    crf: 18,
    concurrency: Number(process.env.RENDER_CONCURRENCY ?? 4),
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct !== last) {
        last = pct;
        process.stdout.write(`${pct}% `);
      }
    },
  });
  console.log(`\nĐã render ${composition.durationInFrames} khung → ${out}`);
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
