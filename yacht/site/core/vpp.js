// Concept-level velocity prediction.
//
// Force balance in three degrees of freedom: drive = resistance, side force
// carried by the keel, heeling moment = righting moment. Sail forces use
// ORC-style lift and drag coefficients; the crew depowers (flattening, then
// reefing, then a smaller headsail) to stay inside a heel limit. Hull
// resistance uses the heeled hydrostatics of the actual hull shape, so the
// bow variants differ through their real wetted surface, heeled waterline
// length, prismatic coefficient, stability and trim.
//
// This is a comparison tool. Absolute speeds carry roughly +/-8 %; differences
// between hulls run on identical assumptions are more reliable than that.

import { interp } from './hydro.js';

const RHO_W = 1025, RHO_A = 1.225, G = 9.81, NU = 1.19e-6, KN = 0.5144;
const rad = (d) => d * Math.PI / 180;

function table(xs, ys) {
  return (x) => {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) {
      if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    }
    return ys[ys.length - 1];
  };
}

// Lift / drag coefficients against apparent wind angle (degrees).
const COEF = {
  main: {
    cl: table([0, 7, 9, 12, 28, 60, 90, 120, 150, 180], [0, 0.86, 1.05, 1.19, 1.43, 1.26, 0.83, 0.54, 0.33, 0]),
    cd: table([0, 7, 9, 12, 28, 60, 90, 120, 150, 180], [0.043, 0.026, 0.023, 0.023, 0.033, 0.113, 0.383, 0.969, 1.316, 1.345]),
  },
  jib: {
    cl: table([7, 15, 20, 27, 50, 60, 100, 150, 180], [0, 1.0, 1.375, 1.45, 1.43, 1.25, 0.4, 0, -0.1]),
    cd: table([7, 15, 20, 27, 50, 60, 100, 150, 180], [0.05, 0.032, 0.031, 0.037, 0.25, 0.35, 0.73, 0.95, 0.9]),
  },
  code0: {
    cl: table([22, 30, 38, 50, 70, 100, 130, 180], [0, 0.95, 1.4, 1.5, 1.3, 0.8, 0.3, 0]),
    cd: table([22, 30, 38, 50, 70, 100, 130, 180], [0.08, 0.07, 0.1, 0.2, 0.4, 0.7, 0.85, 0.8]),
  },
  asym: {
    cl: table([28, 41, 50, 60, 67, 75, 100, 115, 130, 150, 170, 180], [0.03, 1.02, 1.28, 1.47, 1.51, 1.44, 1.14, 0.83, 0.56, 0.25, 0.12, 0]),
    cd: table([28, 41, 50, 60, 67, 75, 100, 115, 130, 150, 170, 180], [0.19, 0.28, 0.37, 0.52, 0.45, 0.56, 0.8, 0.88, 0.85, 0.75, 0.65, 0.6]),
  },
};

// Residuary resistance per unit weight (x1000) for a light hull with
// L / vol^(1/3) = 6, against Froude number. Shaped on the Delft series up to
// Fn 0.6 and on semi-planing light-displacement data above. The single
// calibration factor KR in the model is set against reference polars.
const RR_BASE = table(
  [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9, 1.0, 1.2],
  [0.1, 0.3, 0.7, 1.5, 3.2, 6.5, 13, 26, 40, 51, 59, 65, 70, 77, 83, 89, 100]);

const cfITTC = (re) => 0.075 / Math.pow(Math.log10(Math.max(re, 1e4)) - 2, 2);

export function seaState(tws) {
  // significant wave height (m) for an open-water passage, fetch-limited
  return 0.024 * Math.pow(tws, 1.45);
}

export function resistance(boat, v, heel, fy, twa, tws) {
  const H = boat.hydro.rows;
  const lwl = interp(H, heel, 'lwl'), wsa = interp(H, heel, 'wsa');
  const cp = interp(H, heel, 'cp'), bwl = interp(H, heel, 'bwl'), tc = interp(H, heel, 'tc');
  const trim = interp(H, heel, 'trimDeg'), entry = interp(H, heel, 'entry');
  const q = 0.5 * RHO_W * v * v;
  const vol = boat.hydro.vol, W = vol * RHO_W * G;
  const fn = v / Math.sqrt(G * lwl);

  // hull friction with form factor
  const rf = q * wsa * cfITTC(v * 0.7 * lwl / NU) * 1.09;

  // appendages: keel fin, bulb, rudders
  const a = boat.app;
  const rapp = q * (a.finArea * cfITTC(v * a.finChord / NU) * 1.22
    + a.bulbArea * cfITTC(v * a.bulbLen / NU) * 1.18
    + a.rudderArea * (heel > 14 ? 0.8 : 1) * cfITTC(v * a.rudderChord / NU) * 1.2);

  // residuary
  const slr = lwl / Math.cbrt(vol);
  const e = 3.0 - 1.4 * Math.min(1, Math.max(0, (fn - 0.4) / 0.2));
  const cpOpt = 0.53 + 0.1 * Math.min(1, Math.max(0, (fn - 0.3) / 0.25));
  const fCp = 1 + 12 * (cp - cpOpt) ** 2;
  const bt = bwl / tc;
  const fBt = 1 - 0.025 * (bt - 5.5) * Math.tanh((fn - 0.45) / 0.08);
  const fTrim = 1 + 0.035 * Math.abs(trim) * Math.min(1, Math.max(0, (fn - 0.3) / 0.2));
  const rr = W * 1e-3 * RR_BASE(fn) * Math.pow(6 / slr, e) * fCp * fBt * fTrim * boat.cal.KR;

  // induced drag of the keel and rudders carrying the side force
  const te = boat.draft * (0.93 - 0.006 * heel);
  const ri = v > 0.2 ? fy * fy / (Math.PI * q * te * te) : 0;

  // added resistance in waves: strongest upwind, gone by a broad reach,
  // and worse for a blunt entry
  const hs = seaState(tws);
  const fAng = Math.min(1, Math.max(0, (115 - twa) / 60));
  const blunt = 1 + 2.2 * Math.sin(entry);
  const raw = boat.cal.KW * RHO_W * G * Math.pow(hs, 1.5) * bwl * bwl / lwl * fAng * fAng * blunt;

  return { total: rf + rapp + rr + ri + raw, rf, rapp, rr, ri, raw, fn };
}

// Aerodynamic forces for one sail configuration.
function aero(boat, cfg, flat, v, twa, tws, heel) {
  const tw = tws * KN, t = rad(twa);
  const ax = tw * Math.cos(t) + v, ay = tw * Math.sin(t) * Math.cos(rad(heel));
  const aws = Math.hypot(ax, ay), awa = Math.atan2(ay, ax), awaD = awa * 180 / Math.PI;
  const qa = 0.5 * RHO_A * aws * aws;
  let area = 0, clA = 0, cdA = 0, zA = 0;
  for (const s of cfg.sails) {
    const c = COEF[s.type];
    const cl = c.cl(awaD) * flat, cd = c.cd(awaD);
    area += s.area; clA += cl * s.area; cdA += cd * s.area; zA += s.area * s.zce * (cl + cd + 0.05);
  }
  const cl = clA / area;
  const zce = zA / (clA + cdA + 0.05 * area) * (1 - 0.25 * (1 - flat));
  // induced drag: full effect close-hauled, fading out by a beam reach
  const are = Math.pow(1.1 * cfg.span, 2) / area;
  const kI = Math.min(1, Math.max(0, (95 - awaD) / 55));
  const cd = cdA / area + cl * cl * (1 / (Math.PI * are) + 0.005) * kI;
  const lift = qa * area * cl, drag = qa * area * cd;
  // windage of hull, house and rig acts along the apparent wind
  const w = boat.windage;
  const dW = qa * (w.front * Math.cos(awa) ** 2 + w.side * Math.sin(awa) ** 2);
  const fx = lift * Math.sin(awa) - (drag + dW) * Math.cos(awa);
  const fy = lift * Math.cos(awa) + (drag + dW) * Math.sin(awa);
  return { fx, fy, zce, aws: aws / KN, awa: awaD, area };
}

function rightingMoment(boat, heel) {
  const gz = interp(boat.hydro.rows, heel, 'gz');
  let rm = boat.mass * G * gz;
  if (boat.waterBallast) rm += boat.waterBallast.mass * G * boat.waterBallast.arm * Math.cos(rad(heel));
  return rm;
}

function solveHeel(boat, moment, heelMax) {
  if (rightingMoment(boat, heelMax) < moment) return null;
  let lo = 0, hi = heelMax;
  for (let i = 0; i < 22; i++) {
    const mid = 0.5 * (lo + hi);
    if (rightingMoment(boat, mid) < moment) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

function solveConfig(boat, cfg, flat, twa, tws, heelMax) {
  const net = (v) => {
    let heel = 10, a = null;
    for (let i = 0; i < 6; i++) {
      a = aero(boat, cfg, flat, v, twa, tws, heel);
      const m = a.fy * (a.zce + boat.zclr) * Math.cos(rad(heel));
      const h = solveHeel(boat, m, heelMax);
      if (h === null) return { ok: false };
      if (Math.abs(h - heel) < 0.05) { heel = h; break; }
      heel = h;
    }
    const r = resistance(boat, v, heel, a.fy * Math.cos(rad(heel)), twa, tws);
    return { ok: true, f: a.fx - r.total, heel, a, r };
  };
  // At very low speed the keel stalls (induced drag blows up), so scan up
  // for the first speed with surplus drive and bisect from there.
  let lo = null, hi = null, last = null;
  for (let v = 1; v <= 16; v += 0.75) {
    const n = net(v);
    if (n.ok && n.f > 0) { lo = v; last = n; } else if (lo !== null) { hi = v; break; }
  }
  if (lo === null || hi === null) return null;
  for (let i = 0; i < 20; i++) {
    const mid = 0.5 * (lo + hi), n = net(mid);
    // past the heel limit counts as too fast; the check below rejects the
    // configuration if the balance point itself is over the limit
    if (n.ok && n.f > 0) { lo = mid; last = n; } else hi = mid;
  }
  if (!net(hi).ok) return null;
  if (cfg.maxAws && last.a.aws > cfg.maxAws) return null;
  if (cfg.minAwa && last.a.awa < cfg.minAwa) return null;
  return { v: lo / KN, heel: last.heel, aws: last.a.aws, awa: last.a.awa, r: last.r };
}

const FLATS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4];

export function solvePoint(boat, twa, tws, heelMax = boat.heelMax) {
  let best = null;
  for (const cfg of boat.configs) {
    if (twa < cfg.minTwa || twa > cfg.maxTwa) continue;
    for (const flat of FLATS) {
      const s = solveConfig(boat, cfg, flat, twa, tws, heelMax);
      if (s && (!best || s.v > best.v)) best = { ...s, cfg: cfg.name, flat, ballast: !!boat.waterBallast };
    }
  }
  if (boat.dry) {
    const d = solvePoint(boat.dry, twa, tws, heelMax);
    if (d && (!best || d.v > best.v)) best = d;
  }
  return best;
}

export const TWS_SET = [6, 8, 10, 12, 14, 16, 18, 20, 25, 30];
export const TWA_SET = [36, 40, 45, 52, 60, 75, 90, 110, 120, 135, 140, 150, 165];

export function polar(boat, twsSet = TWS_SET, twaSet = TWA_SET) {
  const speeds = twsSet.map((tws) => twaSet.map((twa) => {
    const s = solvePoint(boat, twa, tws);
    return s ? { v: +s.v.toFixed(2), heel: +s.heel.toFixed(1), cfg: s.cfg, flat: s.flat, aws: +s.aws.toFixed(1), awa: +s.awa.toFixed(0) } : null;
  }));
  // best VMG up and down
  const vmg = twsSet.map((tws) => {
    let up = null, dn = null;
    for (let twa = 34; twa <= 60; twa += 2) {
      const s = solvePoint(boat, twa, tws);
      if (s) { const m = s.v * Math.cos(rad(twa)); if (!up || m > up.vmg) up = { twa, v: +s.v.toFixed(2), vmg: +m.toFixed(2), heel: +s.heel.toFixed(1), cfg: s.cfg }; }
    }
    for (let twa = 120; twa <= 176; twa += 4) {
      const s = solvePoint(boat, twa, tws);
      if (s) { const m = -s.v * Math.cos(rad(twa)); if (!dn || m > dn.vmg) dn = { twa, v: +s.v.toFixed(2), vmg: +m.toFixed(2), heel: +s.heel.toFixed(1), cfg: s.cfg }; }
    }
    return { tws, up, dn };
  });
  return { tws: twsSet, twa: twaSet, speeds, vmg };
}

// Sail wardrobe -> list of configurations the crew can choose from.
export function sailConfigs(rig) {
  const reefs = [
    { tag: 'full main', k: 1, dz: 0 },
    { tag: 'reef 1', k: 0.8, dz: 0.9 },
    { tag: 'reef 2', k: 0.62, dz: 1.9 },
    { tag: 'reef 3', k: 0.45, dz: 3.0 },
  ];
  const head = [
    { tag: 'J2', type: 'jib', area: rig.j2, zce: rig.zJib, minTwa: 30, maxTwa: 150 },
    { tag: 'staysail', type: 'jib', area: rig.staysail, zce: rig.zJib - 1.6, minTwa: 30, maxTwa: 165 },
    { tag: 'Code 0', type: 'code0', area: rig.code0, zce: rig.zCode, minTwa: 48, maxTwa: 135, maxAws: 20, minAwa: 34, reefMax: 1 },
    { tag: 'A2', type: 'asym', area: rig.a2, zce: rig.zAsym, minTwa: 100, maxTwa: 172, maxAws: 21, minAwa: 62, reefMax: 1 },
    { tag: 'A4 fractional', type: 'asym', area: rig.a4, zce: rig.zAsym - 1.5, minTwa: 110, maxTwa: 172, maxAws: 30, minAwa: 68 },
  ];
  const out = [];
  for (const h of head) {
    reefs.forEach((r, i) => {
      if (h.reefMax !== undefined && i > h.reefMax) return;
      out.push({
        name: `${h.tag} + ${r.tag}`, minTwa: h.minTwa, maxTwa: h.maxTwa, maxAws: h.maxAws, minAwa: h.minAwa,
        span: rig.span - r.dz * 2.2,
        sails: [
          { type: 'main', area: rig.main * r.k, zce: rig.zMain - r.dz * 1.6 },
          { type: h.type, area: h.area, zce: h.zce },
        ],
      });
    });
  }
  return out;
}

// Great-circle style passage estimates from the polar.
export function dayRuns(boat, comfort = 0.88) {
  const pts = [[15, 140], [20, 140], [20, 150], [25, 145], [15, 110], [20, 90], [16, 52]];
  return pts.map(([tws, twa]) => {
    const s = solvePoint(boat, twa, tws);
    return { tws, twa, v: s ? +s.v.toFixed(2) : null, cfg: s ? s.cfg : null, polar24: s ? Math.round(s.v * 24) : null, comfort24: s ? Math.round(s.v * 24 * comfort) : null };
  });
}
