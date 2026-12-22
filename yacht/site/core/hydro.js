// Hydrostatics by station integration of the parametric hull.
//
// The hull is heeled about its centreline (starboard side down), then sunk
// and trimmed until buoyancy equals weight and the centre of buoyancy sits
// under the centre of gravity. Everything the VPP needs comes out of the
// immersed sections: volume, righting arm, wetted surface, heeled waterline.

const RHO = 1025;

// Clip a closed polygon to the half-plane f(p) <= 0. Returns the clipped
// polygon and the points where the boundary was crossed.
function clip(poly, f) {
  const out = [], cuts = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa <= 0) !== (fb <= 0)) {
      const t = fa / (fa - fb);
      const c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(c); cuts.push(c);
    }
  }
  return { out, cuts };
}

function areaCentroid(poly) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    const w = x0 * y1 - x1 * y0;
    a += w; cx += (x0 + x1) * w; cy += (y0 + y1) * w;
  }
  a /= 2;
  if (Math.abs(a) < 1e-9) return { a: 0, cy: 0, cz: 0 };
  return { a: Math.abs(a), cy: cx / (6 * a), cz: cy / (6 * a) };
}

export function buildStations(hull, n = 61) {
  const st = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const half = hull.halfSection(u, 18, 8);
    // closed section: port sheer -> keel -> starboard sheer, deck closes it
    const poly = [];
    for (let k = half.length - 1; k >= 1; k--) poly.push([-half[k][0], half[k][1]]);
    for (let k = 0; k < half.length; k++) poly.push([half[k][0], half[k][1]]);
    st.push({ x: u * hull.L, poly, nHull: poly.length });
  }
  return st;
}

// Immersed properties for heel phi (rad), waterline height h at x = xRef and
// trim slope tr (waterline rises tr metres per metre aft).
export function immersed(stations, phi, h, tr, xRef) {
  const c = Math.cos(phi), s = Math.sin(phi);
  let vol = 0, mx = 0, my = 0, mz = 0, wsa = 0, awp = 0;
  let xFwd = null, xAft = null, bwlMax = 0, aMax = 0, tMax = 0;
  const rows = [];
  for (const stn of stations) {
    const hx = h + tr * (stn.x - xRef);
    const f = (p) => p[1] * c - p[0] * s - hx; // earth height above the water
    const { out, cuts } = clip(stn.poly, f);
    const { a, cy, cz } = areaCentroid(out);
    // wetted girth: hull edges only (skip the closing deck edge and the cut)
    let girth = 0, deep = 0;
    for (let i = 0; i < stn.poly.length - 1; i++) {
      const p = stn.poly[i], q = stn.poly[i + 1];
      const fp = f(p), fq = f(q);
      if (fp < deep) deep = fp;
      if (fp > 0 && fq > 0) continue;
      let t0 = 0, t1 = 1;
      if (fp > 0) t0 = fp / (fp - fq);
      if (fq > 0) t1 = fp / (fp - fq);
      girth += Math.hypot(q[0] - p[0], q[1] - p[1]) * (t1 - t0);
    }
    let bw = 0;
    if (cuts.length >= 2) {
      const e = cuts.map((p) => p[0] * c + p[1] * s);
      bw = Math.max(...e) - Math.min(...e);
    }
    rows.push({ x: stn.x, a, cy, cz, girth, bw, deep: -deep });
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const r0 = rows[i], r1 = rows[i + 1], dx = r1.x - r0.x;
    vol += 0.5 * (r0.a + r1.a) * dx;
    mx += 0.5 * (r0.a * r0.x + r1.a * r1.x) * dx;
    my += 0.5 * (r0.a * r0.cy + r1.a * r1.cy) * dx;
    mz += 0.5 * (r0.a * r0.cz + r1.a * r1.cz) * dx;
    wsa += 0.5 * (r0.girth + r1.girth) * dx;
    awp += 0.5 * (r0.bw + r1.bw) * dx;
    // waterline ends, interpolated on section area
    if (r0.a <= 1e-6 && r1.a > 1e-6 && xFwd === null) xFwd = r1.x - dx * Math.min(1, Math.sqrt(r1.a) / (Math.sqrt(r1.a) + 0.35));
    if (r0.a > 1e-6 && r1.a <= 1e-6) xAft = r0.x + dx * 0.5;
  }
  for (const r of rows) { bwlMax = Math.max(bwlMax, r.bw); aMax = Math.max(aMax, r.a); tMax = Math.max(tMax, r.deep); }
  if (xFwd === null) xFwd = rows[0].x;
  if (xAft === null) xAft = rows[rows.length - 1].x;
  const lwl = xAft - xFwd;
  // mean waterline entry half-angle over the first 12 % of the waterline
  const xe = xFwd + 0.12 * lwl;
  let bwE = 0;
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].x <= xe && rows[i + 1].x >= xe) {
      const t = (xe - rows[i].x) / (rows[i + 1].x - rows[i].x);
      bwE = rows[i].bw + (rows[i + 1].bw - rows[i].bw) * t;
    }
  }
  const entry = Math.atan2(bwE / 2, 0.12 * lwl);
  const xb = vol ? mx / vol : 0, yb = vol ? my / vol : 0, zb = vol ? mz / vol : 0;
  return {
    vol, xb, yb, zb, wsa: wsa * 1.02, awp, lwl, bwl: bwlMax, tc: tMax, aMax,
    cp: aMax && lwl ? vol / (aMax * lwl) : 0, entry, xFwd, xAft,
    // earth-frame transverse position and height of the centre of buoyancy
    ybE: yb * c + zb * s, zbE: zb * c - yb * s,
  };
}

// Float the hull: find h and trim so that volume and LCB match.
export function equilibrium(stations, phi, volTarget, xcg, zcg, ycg = 0, freeTrim = true) {
  const L = stations[stations.length - 1].x;
  let h = 0, tr = 0;
  for (let it = 0; it < 40; it++) {
    const r = immersed(stations, phi, h, tr, xcg);
    // LCB must sit under the CG along the heeled waterline. For a small trim
    // the lever of G above B is second order, so match x directly.
    const e1 = r.vol - volTarget;
    const e2 = freeTrim ? r.xb - xcg : 0;
    if (Math.abs(e1) < 1e-4 * volTarget && Math.abs(e2) < 2e-3) break;
    const dh = 0.01, dt = 0.0005;
    const rh = immersed(stations, phi, h + dh, tr, xcg);
    const a11 = (rh.vol - r.vol) / dh;
    if (!freeTrim) { h -= e1 / a11; continue; }
    const rt = immersed(stations, phi, h, tr + dt, xcg);
    const a12 = (rt.vol - r.vol) / dt, a21 = (rh.xb - r.xb) / dh, a22 = (rt.xb - r.xb) / dt;
    const det = a11 * a22 - a12 * a21;
    if (Math.abs(det) < 1e-12) { h -= e1 / a11; continue; }
    let d1 = (e1 * a22 - a12 * e2) / det, d2 = (a11 * e2 - e1 * a21) / det;
    d1 = Math.max(-0.15, Math.min(0.15, d1)); d2 = Math.max(-0.01, Math.min(0.01, d2));
    h -= d1; tr -= d2;
  }
  const r = immersed(stations, phi, h, tr, xcg);
  const c = Math.cos(phi), s = Math.sin(phi);
  const ygE = ycg * c + zcg * s;
  return { ...r, h, trim: tr, trimDeg: Math.atan(tr) * 180 / Math.PI, gz: r.ybE - ygE, L };
}

// Table of heeled hydrostatics for the VPP.
export function hydroTable(hull, massKg, zcg, heelsDeg = [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35]) {
  const stations = buildStations(hull);
  const vol = massKg / RHO;
  // LCG: designed so the boat floats level upright
  const up0 = equilibrium(stations, 0, vol, hull.L * 0.57, zcg, 0, false);
  const xcg = up0.xb;
  const rows = heelsDeg.map((d) => {
    const e = equilibrium(stations, d * Math.PI / 180, vol, xcg, zcg);
    return { heel: d, gz: e.gz, wsa: e.wsa, lwl: e.lwl, bwl: e.bwl, tc: e.tc, cp: e.cp, entry: e.entry, trimDeg: e.trimDeg, awp: e.awp };
  });
  return { vol, xcg, zcg, rows, stations, upright: rows[0] };
}

// Large-angle righting-arm curve (hull and flat deck only, no coachroof).
export function gzCurve(hull, massKg, zcg, step = 5) {
  const stations = buildStations(hull);
  const vol = massKg / RHO;
  const xcg = equilibrium(stations, 0, vol, hull.L * 0.57, zcg, 0, false).xb;
  const out = [];
  for (let d = 0; d <= 180; d += step) {
    const e = equilibrium(stations, d * Math.PI / 180, vol, xcg, zcg, 0, d <= 60);
    out.push({ heel: d, gz: d === 0 || d === 180 ? 0 : e.gz });
  }
  let avs = null;
  for (let i = 1; i < out.length; i++) {
    if (out[i - 1].gz > 0 && out[i].gz <= 0 && out[i].heel > 60) {
      avs = out[i - 1].heel + step * out[i - 1].gz / (out[i - 1].gz - out[i].gz);
      break;
    }
  }
  return { curve: out, avs };
}

export function interp(rows, heel, key) {
  if (heel <= rows[0].heel) return rows[0][key];
  for (let i = 1; i < rows.length; i++) {
    if (heel <= rows[i].heel) {
      const t = (heel - rows[i - 1].heel) / (rows[i].heel - rows[i - 1].heel);
      return rows[i - 1][key] + (rows[i][key] - rows[i - 1][key]) * t;
    }
  }
  return rows[rows.length - 1][key];
}
