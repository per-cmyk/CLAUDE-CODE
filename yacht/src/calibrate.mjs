// Checks the resistance model against the one hard reference to hand: the
// designer's own VPP for the Alubat Cigale 15, a 15 m aluminium fast cruiser
// with a lifting keel. Weight is from the yard (13 t sailing). Beam, draft
// and sail areas are not in the yard's material and are estimated here, so
// this fixes the general level of the model, not its last few per cent.
import { readFileSync } from 'node:fs';
import { makeBoat, CAL } from '../site/core/boat.js';
import { solvePoint } from '../site/core/vpp.js';

const ref = JSON.parse(readFileSync(new URL('../data/cigale15_polar.json', import.meta.url)));
const k = 15.2 / 17.9;
const rig = { main: 74, j2: 50, staysail: 24, code0: 100, a2: 185, a4: 130, span: 22.8, zMain: 10.6, zJib: 8.4, zCode: 9.6, zAsym: 10.4 };

export function proxy(cal = CAL) {
  return makeBoat('fine', {
    hull: { L: 15.2, Bmax: 4.7, Tc: 0.55, fbFwd: 1.6, fbAft: 1.25 },
    mass: 13000, zcg: 0.05, draft: 3.0, rig, appScale: k * k, cal, heelMax: 22,
  });
}

export function compare(cal = CAL) {
  const b = proxy(cal);
  const out = [];
  for (const [twa, row] of Object.entries(ref.rows)) {
    ref.tws.forEach((tws, i) => {
      const s = solvePoint(b, +twa, tws);
      out.push({ tws, twa: +twa, ref: row[i], model: s ? +s.v.toFixed(2) : null, ratio: s ? +(s.v / row[i]).toFixed(3) : null });
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const KR of [1.0, 1.15, 1.3]) {
    const c = compare({ ...CAL, KR });
    const ok = c.filter((r) => r.ratio);
    const mean = ok.reduce((s, r) => s + r.ratio, 0) / ok.length;
    const rms = Math.sqrt(ok.reduce((s, r) => s + (r.ratio - 1) ** 2, 0) / ok.length);
    console.log(`KR ${KR}: mean model/ref ${mean.toFixed(3)}, rms error ${(rms * 100).toFixed(1)} %`);
    for (const twa of Object.keys(ref.rows)) console.log('  TWA', twa.padStart(3), c.filter((r) => r.twa === +twa).map((r) => (r.ratio ?? 0).toFixed(2)).join(' '));
  }
}
