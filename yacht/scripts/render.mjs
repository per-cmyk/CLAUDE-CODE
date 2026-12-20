import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = new URL('../site', import.meta.url).pathname, outDir = process.argv[3] || root + '/renders';
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((req, res) => { const p = path.join(root, decodeURIComponent(req.url.split('?')[0])); const f = p.endsWith('/') ? p + 'index.html' : p; fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); res.end(d); } }); }).listen(8766);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const scale = +(process.argv[4] || 1);
const pg = await b.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: scale });
pg.on('pageerror', (e) => console.log('PAGEERR', e.message)); pg.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); });
await pg.goto('http://localhost:8766/render.html?h=' + (process.argv[5] || 'semi2')); await pg.waitForTimeout(3000);
for (const k of process.argv[2].split(',')) {
  await pg.evaluate((k) => { const v = window.viewer; if (k === 'cockpit') { v.setMode('exterior'); v.setOption('sails', false); v.setView('cockpit', true); } else if (k === 'saloonEye') { v.setEye(); } else { v.setArea(k); v.snap(); } }, k);
  await pg.waitForTimeout(1500);
  await pg.locator('canvas').screenshot({ path: `${outDir}/${k}.jpg`, type: 'jpeg', quality: 86 });
}
await b.close(); srv.close();
