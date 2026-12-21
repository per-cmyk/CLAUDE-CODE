// Captures the walk-around film frame by frame from the three.js model and
// encodes it with ffmpeg.   node scripts/film.mjs [out.mp4] [--test]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../site', import.meta.url).pathname;
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : root + '/renders/walkaround.mp4';
const test = process.argv.includes('--test');
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? +a.split('=')[1] : d; };
const FROM = opt('from', 0), TO = opt('to', 99), PORT = 8768 + FROM; // --from/--to capture a range of scenes, to split the work
const FPS = 25, W = 1280, H = 720;
const N = (x, y, z) => [8.95 - x, z, y]; // naval (x aft, y starboard, z up) -> scene

// Scenes: each is a camera path through keyframes [seconds, position, look-at], in naval coordinates.
const orbit = (t, a0, a1, r0, r1, h0, h1) => { const a = (a0 + (a1 - a0) * t) * Math.PI / 180, r = r0 + (r1 - r0) * t; return [9 - r * Math.cos(a), r * Math.sin(a), h0 + (h1 - h0) * t]; };
const SCENES = [
  { cap: 'Under sail', mode: 'exterior', fov: 32, keys: Array.from({ length: 9 }, (_, i) => [i * 2.25, orbit(i / 8, 25, 205, 34, 27, 5, 7), [9, 0, 5.5 - 2 * i / 8]]) },
  { cap: 'Deck and cockpit', mode: 'exterior', fov: 40, sails: false, keys: [[0, [-3, 6, 6], [5, 0, 1.5]], [4, [6, 6.5, 5.5], [9, 0, 1.6]], [8, [15, 6, 5], [13, 0, 1.6]], [11, [20.5, 1.5, 3.4], [14, 0, 1.6]], [14, [17.2, 0.2, 2.5], [12, 0, 1.9]]] },
  { cap: 'Deck saloon', mode: 'walk', fov: 62, sails: false, keys: [[0, [15.6, 0.1, 2.3], [11, 0, 2.0]], [3, [13.1, 0, 2.25], [10, 0.4, 1.9]], [6, [12.3, -0.1, 2.25], [10, 1.7, 1.7]], [9, [12.0, 0, 2.25], [12.3, 2.2, 1.3]], [12, [11.6, 0.3, 2.25], [12.8, -2.1, 1.4]], [15, [11.0, 0.4, 2.25], [9, 0.5, 1.5]]] },
  { cap: 'Owner’s suite', mode: 'walk', fov: 66, sails: false, keys: [[0, [10.9, 0.5, 2.15], [8.5, 0.5, 1.0]], [2, [10.0, 0.55, 1.62], [7, 0.4, 1.0]], [4, [9.0, 0.5, 1.4], [5, 0.1, 0.9]], [6, [7.4, -0.15, 1.35], [4, 0, 0.9]], [7.5, [6.5, -0.4, 1.35], [3.4, 0.2, 0.6]], [10, [5.6, -0.6, 1.35], [3.3, 0.6, 0.5]], [12.5, [5.2, -0.8, 1.35], [6.6, -1.9, 0.6]]] },
  { cap: 'Guest cabin', area: 'guest', spin: [-18, 18], secs: 5 },
  { cap: 'Crew cabin', area: 'crew', spin: [18, -18], secs: 5 },
  { cap: 'General arrangement', area: 'whole', spin: [-25, 25], secs: 7 },
  { cap: '', mode: 'exterior', fov: 32, keys: [[0, orbit(0, 215, 215, 20, 20, 3.5, 3.5), [9, 0, 4]], [6, orbit(1, 215, 150, 20, 46, 3.5, 9), [9, 0, 8]]] },
];

const cr = (p0, p1, p2, p3, t) => p1.map((_, i) => 0.5 * (2 * p1[i] + (p2[i] - p0[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t + (3 * p1[i] - 3 * p0[i] - p2[i] + p3[i]) * t * t * t));
function along(keys, time) {
  let i = 0; while (i < keys.length - 2 && time > keys[i + 1][0]) i++;
  const k = (j) => keys[Math.max(0, Math.min(keys.length - 1, j))];
  const t = Math.min(1, Math.max(0, (time - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  return [1, 2].map((c) => cr(k(i - 1)[c], k(i)[c], k(i + 1)[c], k(i + 2)[c], t));
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((req, res) => { const f = path.join(root, decodeURIComponent(req.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); res.end(d); } }); }).listen(PORT);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
pg.on('pageerror', (e) => console.log('PAGEERR', e.message));
await pg.goto(`http://localhost:${PORT}/render.html?h=semi2`); await pg.waitForTimeout(3000);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
let n = 0;
for (const [si, sc] of SCENES.entries()) {
  if (si < FROM || si > TO) continue;
  const secs = sc.secs ?? sc.keys[sc.keys.length - 1][0];
  await pg.evaluate(({ sc }) => {
    const v = window.viewer; document.getElementById('cap').textContent = sc.cap;
    v.setOption('labels', false); v.setOption('sails', sc.sails !== false);
    if (sc.area) { v.setArea(sc.area); v.snap(); window.base = v.cameraState(); } else v.setMode(sc.mode);
  }, { sc });
  const frames = test ? [0, Math.floor(secs * FPS / 2)] : Array.from({ length: Math.round(secs * FPS) }, (_, i) => i);
  for (const f of frames) {
    const t = f / FPS;
    if (sc.area) await pg.evaluate(({ a }) => window.viewer.spin(window.base, a, 1.0), { a: sc.spin[0] + (sc.spin[1] - sc.spin[0]) * t / secs });
    else { const [p, l] = along(sc.keys, t); await pg.evaluate(({ p, l, fov }) => window.viewer.pose(p, l, fov), { p: N(...p), l: N(...l), fov: sc.fov }); }
    await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await pg.screenshot({ path: path.join(dir, test ? `t${si}_${f}.jpg` : `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  console.log('scene', si, sc.cap, frames.length, 'frames');
}
await b.close(); srv.close();
if (test) console.log('test frames in', dir);
else {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-preset', 'slow', '-movflags', '+faststart', out]);
  console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB', n, 'frames');
  fs.rmSync(dir, { recursive: true });
}
