// Runs every hull variant through hydrostatics and the VPP and writes the
// results the page reads: site/data/results.json.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { VARIANTS } from '../site/core/hull.js';
import { makeBoat, ratios, stability, RIG, KEEL, CAL, SPECS } from '../site/core/boat.js';
import { polar, dayRuns, solvePoint, TWS_SET, TWA_SET } from '../site/core/vpp.js';
import { compare } from './calibrate.mjs';

const cases = [
  { id: 'fine', key: 'fine' },
  { id: 'semi', key: 'semi' },
  { id: 'scow', key: 'scow' },
  { id: 'slim', key: 'slim' },
  { id: 'semi-wb', key: 'semi', waterBallast: true },
  { id: 'scow-wb', key: 'scow', waterBallast: true },
  // weight study, all on the semi-scow
  { id: 'w-free', key: 'semi', spec: 'free', label: 'Free savings' },
  { id: 'w-lean', key: 'semi', spec: 'lean', label: 'Lean aluminium' },
  { id: 'v2', key: 'semi2', spec: 'lean', waterBallast: true, draft: 3.9, rig: 'tall', windage: 0.92, label: 'Second iteration' },
  { id: 'v2-scow', key: 'scow2', spec: 'lean', waterBallast: true, draft: 3.9, rig: 'tall', windage: 0.92, label: 'Second iteration, scow' },
  { id: 'v3', key: 'semi2', spec: 'v3', waterBallast: true, draft: 3.9, rig: 'tall', windage: 0.94, label: 'Third iteration' },
  { id: 'v3-dry', key: 'semi2', spec: 'v3', draft: 3.9, rig: 'tall', windage: 0.94, label: 'Third iteration, no water ballast' },
  { id: 'v3-bulb', key: 'semi2', spec: 'v3', bulb: 5000, draft: 3.9, rig: 'tall', windage: 0.94, label: 'No water ballast, 800 kg more bulb' },
  { id: 'v2-carbon', key: 'semi2', spec: 'carbon', hull: { Tc: 0.47, zStem: 0.5 }, waterBallast: true, draft: 3.9, rig: 'tall', windage: 0.92, label: 'Carbon hull' },
];
// Taller rig for the second iteration: 1.4 m more mast.
export const TALL = { ...RIG, P: 24.6, I: 25.0, main: 126, j2: 82, a2: 330, code0: 170, span: 28.4, zMain: 13.2, zJib: 10.5, zCode: 12.0, zAsym: 13.0 };

const round = (v, n = 2) => (v == null ? null : +v.toFixed(n));
const out = { generated: new Date().toISOString().slice(0, 10), rig: RIG, tall: TALL, keel: KEEL, cal: CAL, tws: TWS_SET, twa: TWA_SET, cases: [] };

for (const c of cases) {
  const t0 = Date.now();
  const b = makeBoat(c.key, { waterBallast: c.waterBallast, bulb: c.bulb, spec: c.spec, draft: c.draft, hull: c.hull, windage: c.windage, rig: c.rig === 'tall' ? TALL : undefined });
  // fastest reaching speed against wind strength, and where sustained
  // semi-planing (Froude number 0.6 on the waterline) begins
  const reach = [12, 14, 16, 18, 20, 22, 25].map((tws) => {
    let best = null;
    for (let a = 100; a <= 150; a += 5) { const s = solvePoint(b, a, tws); if (s && (!best || s.v > best.v)) best = { tws, twa: a, v: +s.v.toFixed(2), cfg: s.cfg, heel: +s.heel.toFixed(0) }; }
    return best;
  });
  const lwl0 = b.hydro.upright.lwl, vFn6 = 0.6 * Math.sqrt(9.81 * lwl0) / 0.5144;
  let onset = null;
  for (let t = 14; t <= 32 && onset === null; t++) for (let a = 105; a <= 150; a += 5) { const s = solvePoint(b, a, t); if (s && s.v >= vFn6) { onset = t; break; } }
  const r = ratios(b), st = stability(b), p = polar(b), d = dayRuns(b);
  // forward bottom deadrise at 20 % of length: a proxy for slamming
  const hs = b.hull.halfSection(0.2, 24, 8);
  const i = 12, dead = Math.atan2(hs[i][1] - hs[0][1], hs[i][0]) * 180 / Math.PI;
  out.cases.push({
    id: c.id, key: c.key, name: b.name, label: c.label || null, spec: c.spec || 'base', specName: SPECS[c.spec || 'base'].name, draft: b.draft, tall: c.rig === 'tall',
    reach, onset, vFn6: round(vFn6, 1), saved: b.weights.saved.map((m) => ({ ...m, kg: Math.round(m.kg) })), blurb: VARIANTS[c.key].blurb, waterBallast: !!c.waterBallast,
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
    '| 16kn up VMG', p.vmg[5].up?.vmg, '@', p.vmg[5].up?.twa, '| 20/140', d[1].v, '| 25/145', d[3].v, '| peak18', reach[3]?.v, 'onset', onset);
}

// ---- reference fleet: published particulars run through the same model
{
  const fleet = JSON.parse(readFileSync(new URL('../data/fleet.json', import.meta.url)));
  const rad = Math.PI / 180;
  const quick = (b) => {
    const up = {};
    for (const t of [8, 12, 16, 20]) { let m = null; for (let a = 36; a <= 54; a += 2) { const s = solvePoint(b, a, t); if (s && (!m || s.v * Math.cos(a * rad) > m.vmg)) m = { vmg: s.v * Math.cos(a * rad), twa: a, v: s.v }; } up[t] = m && { vmg: round(m.vmg), twa: m.twa, v: round(m.v) }; }
    let r18 = 0; for (let a = 100; a <= 150; a += 10) { const s = solvePoint(b, a, 18); if (s && s.v > r18) r18 = s.v; }
    const d = solvePoint(b, 140, 20);
    return { up, reach18: round(r18, 1), run20: d ? round(d.v, 1) : null };
  };
  out.fleet = { note: fleet.note, boats: [] };
  for (const f of fleet.boats) {
    const k = f.hull / 17.9, mass = f.disp + (f.dispNote ? 0 : 1500 * k * k), br = f.ballast / mass;
    const zb = f.zb ?? -0.82 * f.draft, sa = f.sa, q = Math.sqrt(sa / 195), a2 = f.gennaker || 1.55 * sa;
    const b = makeBoat('fine', {
      hull: { L: f.hull, Bmax: f.beam, Tc: 0.62 * Math.sqrt(mass / 22900 / (f.hull * f.beam / (17.9 * 5.4))), fbFwd: 1.82 * k, fbAft: 1.42 * k },
      mass, zcg: br * zb + (1 - br) * 1.2, draft: f.draft, appScale: k * k * Math.sqrt(mass / 22900 / (k * k * k)), heelMax: 22,
      rig: { main: 0.55 * sa, j2: 0.45 * sa, staysail: 0.2 * sa, code0: 0.82 * sa, a2, a4: 0.7 * a2, span: 27 * q, zMain: 12.6 * q, zJib: 10 * q, zCode: 11.4 * q, zAsym: 12.4 * q },
    });
    const r = quick(b);
    out.fleet.boats.push({ ...f, sailing: Math.round(mass), saD: round(sa / Math.pow(mass / 1025, 2 / 3), 1), ...r });
    console.log(f.id.padEnd(12), 'VMG 12/16/20', r.up[12]?.vmg, r.up[16]?.vmg, r.up[20]?.vmg, '@', r.up[16]?.twa, '| reach18', r.reach18, '| 20/140', r.run20, f.measured ? JSON.stringify(f.measured.vmg) : '');
  }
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
