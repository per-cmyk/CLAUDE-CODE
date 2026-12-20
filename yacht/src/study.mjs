// Runs every hull variant through hydrostatics and the VPP and writes the
// results the page reads: site/data/results.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import { VARIANTS } from '../site/core/hull.js';
import { makeBoat, ratios, stability, RIG, KEEL, CAL } from '../site/core/boat.js';
import { polar, dayRuns, TWS_SET, TWA_SET } from '../site/core/vpp.js';
import { compare } from './calibrate.mjs';

const cases = [
  { id: 'fine', key: 'fine' },
  { id: 'semi', key: 'semi' },
  { id: 'scow', key: 'scow' },
  { id: 'slim', key: 'slim' },
  { id: 'semi-wb', key: 'semi', waterBallast: true },
  { id: 'scow-wb', key: 'scow', waterBallast: true },
];

const round = (v, n = 2) => (v == null ? null : +v.toFixed(n));
const out = { generated: new Date().toISOString().slice(0, 10), rig: RIG, keel: KEEL, cal: CAL, tws: TWS_SET, twa: TWA_SET, cases: [] };

for (const c of cases) {
  const t0 = Date.now();
  const b = makeBoat(c.key, { waterBallast: c.waterBallast });
  const r = ratios(b), st = stability(b), p = polar(b), d = dayRuns(b);
  // forward bottom deadrise at 20 % of length: a proxy for slamming
  const hs = b.hull.halfSection(0.2, 24, 8);
  const i = 12, dead = Math.atan2(hs[i][1] - hs[0][1], hs[i][0]) * 180 / Math.PI;
  out.cases.push({
    id: c.id, key: c.key, name: b.name, blurb: VARIANTS[c.key].blurb, waterBallast: !!c.waterBallast,
    light: Math.round(b.weights.light), sailing: Math.round(b.weights.sailing), full: Math.round(b.weights.full),
    zcg: round(b.weights.zcg), shell: round(b.weights.shell, 1), deck: round(b.weights.deck, 1),
    weights: b.weights.items.map(([n, m, z]) => [n, Math.round(m), z]), load: b.weights.load.map(([n, m, z]) => [n, Math.round(m), z]),
    ratios: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, round(v, 3)])),
    deadrise20: round(dead, 1),
    hydro: b.hydro.rows.map((h) => ({ heel: h.heel, gz: round(h.gz, 3), wsa: round(h.wsa, 1), lwl: round(h.lwl), bwl: round(h.bwl), cp: round(h.cp, 3), trim: round(h.trimDeg) })),
    gz: st.curve.map((g) => [g.heel, round(g.gz, 3)]), avs: round(st.avs, 0),
    polar: p.speeds.map((row) => row.map((s) => (s ? [s.v, s.heel, s.cfg, s.flat] : null))),
    vmg: p.vmg, dayRuns: d,
  });
  console.log(c.id.padEnd(8), `${((Date.now() - t0) / 1000).toFixed(0)} s`, 'sailing', Math.round(b.weights.sailing), 'RM20', r.rm20.toFixed(0), 'AVS', st.avs?.toFixed(0),
    '| 16kn up VMG', p.vmg[5].up?.vmg, '@', p.vmg[5].up?.twa, '| 20/140', d[1].v, '| 25/145', d[3].v, '| 12/90', p.speeds[3][6]?.[0]);
}

const cal = compare();
const ok = cal.filter((r) => r.ratio);
out.calibration = {
  note: 'Model run on a proxy of the Alubat Cigale 15 against the Finot-Conq VPP supplied by the yard.',
  mean: round(ok.reduce((s, r) => s + r.ratio, 0) / ok.length, 3),
  rms: round(Math.sqrt(ok.reduce((s, r) => s + (r.ratio - 1) ** 2, 0) / ok.length), 3),
  points: cal,
};
mkdirSync(new URL('../site/data/', import.meta.url), { recursive: true });
writeFileSync(new URL('../site/data/results.json', import.meta.url), JSON.stringify(out));
console.log('calibration mean', out.calibration.mean, 'rms', out.calibration.rms);
