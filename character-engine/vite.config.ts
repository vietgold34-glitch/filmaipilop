import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import type { IncomingMessage } from 'node:http';

const ROOT = __dirname;
const OUT = resolve(ROOT, 'out');

function readBody(req: IncomingMessage, limit = 50 * 1024 * 1024): Promise<Buffer> {
  return new Promise((ok, fail) => {
    const chunks: Buffer[] = [];
    let n = 0;
    req.on('data', (c: Buffer) => {
      n += c.length;
      if (n > limit) fail(new Error('quá lớn'));
      else chunks.push(c);
    });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', fail);
  });
}

interface Job {
  id: string;
  progress: number;
  status: 'running' | 'done' | 'error';
  url?: string;
  log: string;
}

/**
 * API chỉ dùng khi chạy Studio cục bộ (npm run studio):
 *  POST /api/render  {scene}       → chạy Remotion ở tiến trình con, trả {id}
 *  GET  /api/render/:id            → {progress, status, url}
 *  POST /api/upload?name=x.mp3     → lưu audio vào public/uploads (để render có tiếng)
 *  GET  /out/*.mp4                 → tải video đã render
 */
function studioApi(): Plugin {
  const jobs = new Map<string, Job>();
  return {
    name: 'character-studio-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://x');
        const json = (code: number, body: unknown) => {
          res.statusCode = code;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(body));
        };
        try {
          if (req.method === 'POST' && url.pathname === '/api/render') {
            const body = JSON.parse((await readBody(req)).toString('utf8'));
            mkdirSync(OUT, { recursive: true });
            const id = `test-${Date.now()}`;
            const sceneFile = resolve(OUT, `${id}.json`);
            writeFileSync(sceneFile, JSON.stringify(body.scene));
            const job: Job = { id, progress: 0, status: 'running', log: '' };
            jobs.set(id, job);
            const child = spawn(process.execPath, [resolve(ROOT, 'node_modules/tsx/dist/cli.mjs'), resolve(ROOT, 'scripts/render.ts'), sceneFile, resolve(OUT, `${id}.mp4`)], { cwd: ROOT });
            const onData = (d: Buffer) => {
              const s = d.toString();
              job.log = (job.log + s).slice(-4000);
              const m = [...s.matchAll(/(\d+)%/g)].pop();
              if (m) job.progress = Number(m[1]) / 100;
            };
            child.stdout.on('data', onData);
            child.stderr.on('data', onData);
            child.on('close', (code) => {
              job.status = code === 0 ? 'done' : 'error';
              if (code === 0) {
                job.progress = 1;
                job.url = `/out/${id}.mp4`;
              }
            });
            return json(200, { id });
          }
          if (req.method === 'GET' && url.pathname.startsWith('/api/render/')) {
            const job = jobs.get(basename(url.pathname));
            return job ? json(200, job) : json(404, { error: 'không thấy job' });
          }
          if (req.method === 'POST' && url.pathname === '/api/upload') {
            const name = basename(url.searchParams.get('name') ?? 'audio.bin').replace(/[^\w.-]/g, '_');
            const dir = resolve(ROOT, 'public/uploads');
            mkdirSync(dir, { recursive: true });
            writeFileSync(resolve(dir, name), await readBody(req));
            return json(200, { src: `uploads/${name}` });
          }
          if (req.method === 'GET' && url.pathname.startsWith('/out/')) {
            const f = resolve(OUT, basename(url.pathname));
            if (existsSync(f)) {
              res.setHeader('content-type', f.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream');
              res.setHeader('content-length', String(statSync(f).size));
              createReadStream(f).pipe(res);
              return;
            }
          }
        } catch (e) {
          return json(500, { error: String(e) });
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), studioApi()],
  server: { port: 5173, host: true },
  test: { environment: 'node', include: ['tests/**/*.test.ts?(x)'] },
} as never);
