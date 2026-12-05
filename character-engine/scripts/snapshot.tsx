/**
 * Xuất ảnh kiểm tra (contact sheet) từ kịch bản JSON tại các thời điểm cho trước, không cần trình duyệt UI.
 * npx tsx scripts/snapshot.tsx <scene.json> <out.png> [t1,t2,...] [cols]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequire } from 'node:module';
import { parseScene } from '../src/engine/script';
import { SceneView } from '../src/render/SceneView';

// Playwright dùng bản cài sẵn của máy (không thêm vào dependencies)
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

const [src, out, times = '0,1,2,3', colsArg = '4'] = process.argv.slice(2);
const scene = parseScene(JSON.parse(readFileSync(src, 'utf8')));
const ts = times.split(',').map(Number);
const cols = Number(colsArg);
const cells = ts
  .map((t) => {
    const svg = renderToStaticMarkup(<SceneView scene={scene} frame={Math.round(t * scene.fps)} />);
    return `<div class="c">${svg}<b>t=${t}s</b></div>`;
  })
  .join('');
const W = Number(process.env.CELL_W ?? 300);
const html = `<html><body style="margin:0;background:#222"><style>.c{position:relative;display:inline-block;width:${W}px}.c svg{width:${W}px;height:auto;display:block}.c b{position:absolute;left:6px;top:4px;color:#fff;font:bold 16px sans-serif;text-shadow:0 0 3px #000}</style><div style="width:${W * cols}px;font-size:0">${cells}</div></body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W * cols, height: 400 }, deviceScaleFactor: 1 });
await page.setContent(html);
mkdirSync(dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
writeFileSync(out + '.txt', `scene=${src} times=${times}\n`);
console.log('wrote', out);
