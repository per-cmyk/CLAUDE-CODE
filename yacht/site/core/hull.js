// Parametric hull generator for the 58 ft deck-saloon concept.
//
// Axes (metres): x from the stem (0) aft to the transom (L), y to starboard,
// z up with the design waterline at z = 0. u = x / L.
//
// A hull is a set of half-sections. Each half-section runs from the keel
// centreline out along a curved bottom to a chine, then up the topsides to
// the sheer. Aluminium build likes this: a chined hull with gently curved
// panels, only the bow of the scow variants needs rolled plate.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const BASE = {
  L: 17.9,            // hull length, m (58.7 ft)
  Bmax: 5.4,          // maximum beam at deck, m
  umax: 0.66,         // station of maximum beam (from bow)
  transom: 0.93,      // transom beam / max beam
  bowN: 1.9,          // planform exponents: 1.45/1.0 fine ... 2.4/2.1 scow
  bowM: 1.45,
  kcAft: 0.925,       // chine half-beam / sheer half-beam, aft
  kcFwd: 0.78,        // same at the bow (low = flared V bow, high = scow)
  uf: 0.06,           // station where the keel line meets the waterline forward
  zStem: 0.7,         // height of the keel line at the stem (spoon bow rise)
  qStem: 2.0,         // curvature of that rise
  pAft: 2.8,          // bottom section exponent aft (1 = straight V, 3 = flat U)
  pFwd: 1.9,          // same forward
  Tc: 0.62,           // nominal canoe-body depth, m
  fbFwd: 1.82, fbAft: 1.42, // freeboard at stem and transom, m
  chineAft: 0.24,     // chine height above DWL aft, m
  chineFwd: 0.95,     // chine height at the stem (before spoon correction), m
};

export const VARIANTS = {
  semi2: { name: 'Semi-scow, second iteration', blurb: 'The semi-scow redrawn for a lighter boat: 20 cm more beam, a shallower canoe body and a lower stem so the waterline stays long at 19 tonnes.', p: { Bmax: 5.6, Tc: 0.54, zStem: 0.6 } },
  scow2: { name: 'Scow, second iteration', blurb: 'The full scow redrawn the same way.', p: { bowN: 2.4, bowM: 2.1, kcFwd: 0.88, uf: 0.1, zStem: 1.0, qStem: 2.2, pFwd: 2.4, Bmax: 5.6, umax: 0.62, chineFwd: 0.8, Tc: 0.54 } },
  fine: {
    name: 'A · Fine bow',
    blurb: 'Plumb, pointed bow with a wide stern. The conventional modern fast cruiser, used as the yardstick.',
    p: { bowN: 1.6, bowM: 1.05, kcFwd: 0.62, uf: 0.03, zStem: 0.15, qStem: 1.6, pFwd: 1.55, Bmax: 5.3, umax: 0.7, chineFwd: 1.05 },
  },
  semi: {
    name: 'B · Semi-scow',
    blurb: 'Rounded, full bow above the water with a fine enough entry at the waterline. Volume forward without the slamming of a full scow.',
    p: {},
  },
  scow: {
    name: 'C · Full scow',
    blurb: 'Spatulate bow in the manner of the latest Class40s. Most power and most room forward, at a cost upwind in waves.',
    p: { bowN: 2.4, bowM: 2.1, kcFwd: 0.88, uf: 0.1, zStem: 1.2, qStem: 2.2, pFwd: 2.4, Bmax: 5.45, umax: 0.62, chineFwd: 0.8 },
  },
  slim: {
    name: 'D · Slim semi-scow',
    blurb: 'The semi-scow bow on a narrower, easier-driven hull. Less wetted surface and less form stability.',
    p: { Bmax: 4.95, umax: 0.64, bowN: 1.8, bowM: 1.4 },
  },
};

export function makeHull(overrides = {}) {
  const P = { ...BASE, ...overrides };
  const { L } = P;

  const sheerHalf = (u) => {
    const h = P.Bmax / 2;
    if (u <= P.umax) {
      const t = 1 - u / P.umax;
      return h * Math.pow(Math.max(0, 1 - Math.pow(t, P.bowN)), 1 / P.bowM);
    }
    const s = (u - P.umax) / (1 - P.umax);
    return h * (1 - (1 - P.transom) * s * s);
  };
  const sheerZ = (u) => P.fbAft + (P.fbFwd - P.fbAft) * Math.pow(clamp(1 - u, 0, 1), 1.3);

  // Keel line of the canoe body: spoon rise forward of uf, rocker aft of it.
  const A = 1.25, Bx = 1.35;
  const sPeak = A / (A + Bx);
  const norm = Math.pow(sPeak, A) * Math.pow(1 - sPeak, Bx);
  const keelZ = (u) => {
    if (u < P.uf) return P.zStem * Math.pow(1 - u / P.uf, P.qStem);
    const s = (u - P.uf) / (1 - P.uf);
    return -P.Tc * Math.pow(s, A) * Math.pow(1 - s, Bx) / norm + 0.05 * s * s * s;
  };

  const kc = (u) => lerp(P.kcFwd, P.kcAft, smooth(u / 0.55));
  const chineHalf = (u) => sheerHalf(u) * kc(u);
  const chineZ = (u) => {
    const base = lerp(P.chineFwd, P.chineAft, smooth(u / 0.5));
    const zk = keelZ(u), zs = sheerZ(u);
    return clamp(Math.max(base, zk + 0.3 * (zs - zk)), zk + 0.02, zs - 0.25);
  };
  const pBottom = (u) => lerp(P.pFwd, P.pAft, smooth(u / 0.6));

  // Half-section as [y, z] points from keel to sheer.
  function halfSection(u, nb = 16, nt = 8) {
    u = clamp(u, 0, 1);
    const bs = sheerHalf(u), zs = sheerZ(u), bc = chineHalf(u);
    const zk = keelZ(u), zc = chineZ(u), p = pBottom(u);
    const pts = [];
    for (let i = 0; i <= nb; i++) {
      // cosine spacing puts more points near the turn of the bilge
      const t = 1 - Math.cos((i / nb) * Math.PI / 2);
      pts.push([bc * t, zk + (zc - zk) * Math.pow(t, p)]);
    }
    for (let i = 1; i <= nt; i++) {
      const t = i / nt;
      pts.push([bc + (bs - bc) * Math.pow(t, 0.85), zc + (zs - zc) * t]);
    }
    return pts;
  }

  // Half-breadth of the hull at height z on station u (0 if outside).
  function halfBeamAt(u, z) {
    const pts = halfSection(u, 24, 10);
    if (z <= pts[0][1] || z > pts[pts.length - 1][1]) return z > pts[pts.length - 1][1] ? pts[pts.length - 1][0] : 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][1] >= z) {
        const [y0, z0] = pts[i - 1], [y1, z1] = pts[i];
        return z1 === z0 ? y1 : y0 + (y1 - y0) * (z - z0) / (z1 - z0);
      }
    }
    return 0;
  }

  return { P, L, sheerHalf, sheerZ, keelZ, chineHalf, chineZ, halfSection, halfBeamAt };
}

export function makeVariant(key, extra = {}) {
  return makeHull({ ...VARIANTS[key].p, ...extra });
}
