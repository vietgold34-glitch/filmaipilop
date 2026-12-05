/**
 * Xuất chuỗi PNG nền trong suốt từ kịch bản JSON (để ghép nhân vật 2D vào phần mềm khác, ví dụ Blender).
 * npx tsx scripts/frames.tsx <scene.json> <thư-mục-ra> [bước khung, mặc định 1]
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseScene } from '../src/engine/script';
import { sceneFrames } from '../src/engine/timeline';
import { SceneView } from '../src/render/SceneView';

const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const [src, outDir, stepArg = '1'] = process.argv.slice(2);
const scene = parseScene(JSON.parse(readFileSync(src, 'utf8')));
if (scene.background !== 'transparent') console.warn('Gợi ý: đặt "background": "transparent" để nền trong suốt.');
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: scene.width, height: scene.height } });
await page.setContent('<html><body style="margin:0;background:transparent"><div id="r"></div></body></html>');
const n = sceneFrames(scene);
for (let f = 0; f < n; f += Number(stepArg)) {
  const svg = renderToStaticMarkup(<SceneView scene={scene} frame={f} />);
  await page.evaluate((s: string) => (document.getElementById('r')!.innerHTML = s), svg);
  await page.screenshot({ path: `${outDir}/f${String(f).padStart(4, '0')}.png`, omitBackground: true });
}
await browser.close();
console.log(`Đã xuất ${n} khung → ${outDir}`);
