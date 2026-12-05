/** CLI: npm run render -- examples/hero-showcase.json out/hero-showcase.mp4 */
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { renderScene } from './render-lib';

const [src, out = 'out/render.mp4'] = process.argv.slice(2);
if (!src) {
  console.error('Dùng: npm run render -- <scene.json> [out.mp4]');
  process.exit(1);
}
mkdirSync(dirname(out), { recursive: true });
let last = -1;
const r = await renderScene(JSON.parse(readFileSync(src, 'utf8')), out, (p) => {
  const pct = Math.floor(p * 10) * 10;
  if (pct !== last) {
    last = pct;
    process.stdout.write(`${pct}% `);
  }
});
console.log(`\nĐã render ${r.frames} khung → ${r.file} (${r.seconds.toFixed(1)}s)`);
