// render.mjs: draws the asked pictures of one shot in a headless browser. film.py calls it; several copies run side by side.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const arg = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return [a.slice(2, i), a.slice(i + 1)]; }));
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HOME = process.env.FILM_HOME, project = path.resolve(arg.project), out = path.resolve(arg.out), [W, H] = arg.size.split('x').map(Number);
const { chromium } = createRequire(path.join(HOME, 'package.json'))('playwright-core'); fs.mkdirSync(out, { recursive: true });
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream' };
const page0 = `<!doctype html><body style="margin:0;background:#000"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/","film/":"/engine/"}}</script></body>`;
const roots = [['/three/', path.join(HOME, 'node_modules/three')], ['/engine/', path.join(SKILL, 'engine')], ['/project/', project]];
let failed = null;
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]); if (url === '/') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(page0); }
  if (url === '/favicon.ico') { s.writeHead(204); return s.end(); }
  const hit = roots.find(([p]) => url.startsWith(p)), f = hit && path.join(hit[1], url.slice(hit[0].length)); if (!hit || !f.startsWith(hit[1] + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { failed ??= `file not found: ${url} (scenes.js can load ./files in its own folder, three, three/addons/..., film/studio.js and film/kit.js)`; s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const gpu = process.env.FILM_GPU === '1' || (process.env.FILM_GPU !== '0' && process.platform !== 'linux');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--ignore-gpu-blocklist', ...(gpu ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
const done = async (code) => { await browser.close(); server.close(); process.exit(code); };
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => { failed ??= String(e.stack || e); }); page.on('console', (m) => { const s = m.text(); if (m.type() === 'error' && !/favicon/.test(s)) { failed ??= s; } });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(async (o) => {
    const { Stage } = await import('film/studio.js'), scenes = await import('/project/scenes.js'), make = scenes[o.shot] ?? scenes.default?.[o.shot];
    if (!make) throw new Error(`scenes.js does not export a shot called "${o.shot}"`);
    const stage = new Stage(o), shot = await make(stage, { seconds: o.seconds, lines: o.lines, width: o.width, height: o.height }); if (typeof shot?.camera !== 'function') throw new Error(`shot "${o.shot}" must return { camera(t, u) }`);
    stage.begin(shot); window.stage = stage;
  }, { shot: arg.shot, width: W, height: H, fps: +arg.fps, seconds: +arg.seconds, samples: +arg.samples, lines: JSON.parse(arg.lines || '[]') });
  if (failed) throw new Error(failed);
  for (const n of arg.frames.split(',').map(Number)) {
    const t = Date.now(), b64 = await page.evaluate((k) => { window.stage.draw(k); return window.stage.renderer.domElement.toDataURL('image/jpeg', 0.96).split(',')[1]; }, n); if (failed) throw new Error(failed);
    const f = path.join(out, String(n).padStart(6, '0') + '.jpg'); fs.writeFileSync(f + '.part', Buffer.from(b64, 'base64')); fs.renameSync(f + '.part', f); console.log(`FRAME ${arg.shot} ${n} ${((Date.now() - t) / 1000).toFixed(2)}`);
  }
  await done(0);
} catch (e) { console.error(`ERROR in shot "${arg.shot}": ${failed || e.message}`); await done(1); }
