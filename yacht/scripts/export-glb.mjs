// Exports the three.js model as a GLB for ray-traced rendering in Blender.
//   node scripts/export-glb.mjs [variant] [out.glb]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const variant = process.argv[2] || 'semi2', out = process.argv[3] || root + 'build/yacht.glb';
fs.mkdirSync(path.dirname(out), { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); res.end(d); } });
}).listen(8767);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage();
pg.on('pageerror', (e) => console.log('PAGEERR', e.message)); pg.on('console', (m) => console.log(m.text()));
await pg.goto('http://localhost:8767/site/render.html?h=' + variant); await pg.waitForTimeout(3000);
const b64 = await pg.evaluate(async () => {
  const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const y = window.viewer.yacht;
  y.root.traverse((o) => { o.visible = true; if (o.isMesh && !o.name) o.name = (o.parent.name || 'x') + '_' + o.material.name; });
  // drop degenerate meshes (zero-length tubes and the like), which are not valid glTF
  const bad = [];
  y.root.updateMatrixWorld(true);
  y.root.traverse((o) => { if (o.isMesh) { let nan = !o.matrixWorld.elements.every(Number.isFinite); for (const k of ['position', 'normal']) { const p = o.geometry.attributes[k].array; for (let i = 0; i < p.length && !nan; i++) if (!Number.isFinite(p[i])) nan = true; } if (nan) bad.push(o); } });
  for (const o of bad) o.parent.remove(o);
  console.log('dropped', bad.length, bad.slice(0, 6).map((o) => o.name).join(' '));
  const buf = await new Promise((ok, no) => new GLTFExporter().parse(y.root, ok, no, { binary: true, onlyVisible: false }));
  let s = ''; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
});
fs.writeFileSync(out, Buffer.from(b64, 'base64'));
console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
await b.close(); srv.close();
