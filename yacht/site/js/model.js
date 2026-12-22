// Builds the yacht as three.js geometry from the parametric hull and the
// general arrangement. Naval axes (x aft from stem, y starboard, z up) map to
// three.js as X = L/2 - x (bow towards +X), Y = z, Z = y.

import * as THREE from 'three';
import { makeVariant } from '../core/hull.js';
import { ITEMS, KIND, LEVEL, STATIONS } from './layout.js';

export const RIGDIM = { mastX: 6.9, P: 23.2, E: 7.7, I: 23.6, boomZ: 1.95, rake: 0.045, sprit: 1.9 };
const COCKPIT = { x0: STATIONS.saloonAft, halfW: 1.38, sole: LEVEL.main };
const TRUNK = { x0: 2.7, x1: 10.2, h: 0.3 };
const HOUSE = { x0: 9.35, x1: STATIONS.saloonAft, h: 1.2, rake: 1.25, g0: 0.28, g1: 1.08 };
const TOP = { x1: 16.35 };

export function buildYacht(variantKey) {
  const hull = makeVariant(variantKey);
  const L = hull.L;
  const P = (x, y, z) => new THREE.Vector3(L / 2 - x, z, y);
  const groups = {};
  const root = new THREE.Group();
  const G = (name) => { const g = new THREE.Group(); g.name = name; groups[name] = g; root.add(g); return g; };

  const wlClipLow = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.05);  // keeps y < 0.05
  const wlClipHigh = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05); // keeps y > 0.05
  const stripeLow = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.13);

  const M = {
    topsides: new THREE.MeshPhysicalMaterial({ color: 0x3d4a54, metalness: 0.45, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, clippingPlanes: [wlClipHigh] }),
    stripe: new THREE.MeshStandardMaterial({ color: 0xc8372d, metalness: 0.2, roughness: 0.5, clippingPlanes: [wlClipHigh, stripeLow], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    antifoul: new THREE.MeshStandardMaterial({ color: 0x161d22, metalness: 0.1, roughness: 0.7, clippingPlanes: [wlClipLow] }),
    transom: new THREE.MeshPhysicalMaterial({ color: 0x3d4a54, metalness: 0.45, roughness: 0.42, clearcoat: 0.35, side: THREE.DoubleSide }),
    inner: new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.9, side: THREE.BackSide }),
    deck: new THREE.MeshStandardMaterial({ color: 0xb9bdbd, roughness: 0.92, side: THREE.DoubleSide }),
    house: new THREE.MeshPhysicalMaterial({ color: 0xeceae4, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0c141a, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x17191c, metalness: 0.5, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: 0.95, roughness: 0.25 }),
    solar: new THREE.MeshPhysicalMaterial({ color: 0x0d1b33, metalness: 0.7, roughness: 0.2, clearcoat: 0.8 }),
    sail: new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.75, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }),
    sailLight: new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.75, side: THREE.DoubleSide, transparent: true, opacity: 0.93 }),
    sole: new THREE.MeshStandardMaterial({ color: 0xc9a67c, roughness: 0.6, side: THREE.DoubleSide }),
    keel: new THREE.MeshStandardMaterial({ color: 0x1d2a33, metalness: 0.2, roughness: 0.6 }),
    line: new THREE.LineBasicMaterial({ color: 0x24282c }),
    rail: new THREE.LineBasicMaterial({ color: 0xaeb5ba }),
  };

  if (/2$/.test(variantKey)) for (const k of ['topsides', 'transom']) { M[k].color.set(0x8e989e); M[k].metalness = 0.7; M[k].roughness = 0.5; M[k].clearcoat = 0; }
  M.webbing = new THREE.MeshStandardMaterial({ color: 0xd9b23c, roughness: 0.9 }); M.webbing.name = 'webbing';
  M.tip = new THREE.MeshStandardMaterial({ color: 0xe0661f, roughness: 0.6 }); M.tip.name = 'tip';
  M.daylight = new THREE.MeshBasicMaterial({ color: 0xf4f8fb });
  M.hullglass = M.glass.clone();
  for (const k in M) M[k].name = k;
  function loft(rows, mat, parent, flip = false) {
    const n = rows[0].length, pos = [], idx = [];
    for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function box(b, mat, parent) {
    const [x0, x1, y0, y1, z0, z1] = b;
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), mat);
    m.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function tube(a, b, r0, r1, mat, parent, seg = 14) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true; parent.add(m); return m;
  }
  // wires and rails are thin tubes so they survive export to a ray tracer
  function lines(pairs, mat, parent, r = 0.006) {
    const m = mat === M.rail ? M.steel : mat === M.line ? M.carbon : mat;
    for (const [a, b] of pairs) tube(a, b, r, r, m, parent, 5).castShadow = false;
  }
  function rail(pts, r, mat, parent) {
    for (let i = 0; i < pts.length - 1; i++) tube(pts[i], pts[i + 1], r, r, mat, parent, 8);
    for (const p of pts) { const j = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); j.position.copy(p); parent.add(j); }
  }

  const deckZ = (x, y) => {
    const u = x / L, b = hull.sheerHalf(u) || 1e-6;
    return hull.sheerZ(u) + 0.07 * (1 - Math.min(1, (y / b) ** 2));
  };

  // ---------------------------------------------------------------- hull
  const gHull = G('hull');
  const NU = 110, NB = 18, NT = 8;
  const us = [];
  for (let i = 0; i <= NU; i++) { const t = i / NU; us.push(t < 0.2 ? 0.2 * Math.pow(t / 0.2, 1.4) : t); }
  for (const side of [1, -1]) {
    const bottom = [], tops = [];
    for (const u of us) {
      const hs = hull.halfSection(u, NB, NT);
      bottom.push(hs.slice(0, NB + 1).map(([y, z]) => P(u * L, side * y, z)));
      tops.push(hs.slice(NB).map(([y, z]) => P(u * L, side * y, z)));
    }
    for (const rows of [bottom, tops]) {
      const f = side > 0;
      loft(rows, M.topsides, gHull, f); loft(rows, M.antifoul, gHull, f); loft(rows, M.stripe, gHull, f);
      const inner = loft(rows, M.inner, gHull, f); inner.castShadow = false;
    }
  }
  // transom with a walk-through notch down to the cockpit sole
  {
    const hs = hull.halfSection(1, NB, NT), s = new THREE.Shape();
    const zs = hs[hs.length - 1][1], w = COCKPIT.halfW, zc = COCKPIT.sole;
    const pts = [];
    for (let k = hs.length - 1; k >= 0; k--) pts.push([-hs[k][0], hs[k][1]]);
    for (let k = 1; k < hs.length; k++) pts.push([hs[k][0], hs[k][1]]);
    pts.push([w, zs + 0.05], [w, zc], [-w, zc], [-w, zs + 0.05]);
    s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
    const g = new THREE.ShapeGeometry(s);
    const m = new THREE.Mesh(g, M.transom); m.rotation.y = -Math.PI / 2; m.position.set(-L / 2, 0, 0); gHull.add(m);
  }

  // ---------------------------------------------------------------- deck
  const gDeck = G('deck');
  {
    // port and starboard deck strips, leaving the cockpit well open
    for (const side of [1, -1]) {
      const rows = [];
      for (const u of us) {
        const x = u * L, b = hull.sheerHalf(u);
        // open under the deck saloon and over the cockpit well
        const inner = x > COCKPIT.x0 ? Math.min(COCKPIT.halfW, b) : x >= STATIONS.saloonFwd ? Math.min(2.2, b - 0.5) : 0;
        const row = [];
        for (let j = 0; j <= 10; j++) { const y = inner + (b - inner) * j / 10; row.push(P(x, side * y, deckZ(x, y))); }
        rows.push(row);
      }
      loft(rows, M.deck, gDeck);
      // toe rail
      const rail = us.map((u) => [P(u * L, side * hull.sheerHalf(u), hull.sheerZ(u)), P(u * L, side * hull.sheerHalf(u) * 0.995, hull.sheerZ(u) + 0.12)]);
      loft(rail, M.transom, gDeck);
    }
    // cockpit well: sole, side walls, forward face is the saloon bulkhead
    const w = COCKPIT.halfW, x0 = COCKPIT.x0, zc = COCKPIT.sole;
    box([x0, L, -w, w, zc - 0.04, zc], M.deck, gDeck);
    for (const s of [1, -1]) {
      const rows = [];
      for (let i = 0; i <= 20; i++) { const x = x0 + (L - x0) * i / 20; rows.push([P(x, s * w, zc), P(x, s * w, deckZ(x, w))]); }
      loft(rows, M.house, gDeck);
    }
    // coamings beside the helms and guest cockpit
    for (const s of [1, -1]) {
      const rows = [];
      for (let i = 0; i <= 24; i++) {
        const x = x0 + (TOP.x1 + 0.5 - x0) * i / 24, t = i / 24;
        const h = 0.22 * (1 - Math.pow(Math.max(0, (t - 0.75) / 0.25), 2));
        const zo = deckZ(x, w + 0.42), zi = deckZ(x, w);
        rows.push([P(x, s * (w + 0.42), zo), P(x, s * (w + 0.36), zo + h), P(x, s * (w + 0.04), zi + h), P(x, s * w, zi)]);
      }
      loft(rows, M.house, gDeck);
    }
  }

  // ---------------------------------------------------- trunk and saloon
  const gHouse = G('house');
  const houseHalf = (x) => Math.min(2.2, hull.sheerHalf(x / L) - 0.5);
  function house(x0, x1, hOf, halfOf, g0, g1, n = 60) {
    const walls = { low: [[], []], glass: [[], []], up: [[], []] }, roof = [], roofGlass = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, w = Math.max(0.05, halfOf(x)), h = Math.max(0.001, hOf(x));
      const zb = (y) => deckZ(x, y) - 0.02;
      const inset = (hh) => w * (1 - 0.1 * hh / 1.2);
      const hl = Math.min(h, g0), hg = Math.min(h, g1);
      [1, -1].forEach((s, k) => {
        walls.low[k].push([P(x, s * w, zb(w)), P(x, s * inset(hl), zb(w) + hl)]);
        walls.glass[k].push([P(x, s * inset(hl), zb(w) + hl), P(x, s * inset(hg), zb(w) + hg)]);
        walls.up[k].push([P(x, s * inset(hg), zb(w) + hg), P(x, s * inset(h), zb(w) + h)]);
      });
      const wt = inset(h), row = [];
      for (let j = -8; j <= 8; j++) { const y = wt * j / 8; row.push(P(x, y, zb(w) + h + 0.06 * (1 - (j / 8) ** 2) * Math.min(1, h / 0.3))); }
      (g0 !== null && h > g0 + 0.02 && h < g1 + 0.06 ? roofGlass : roof).push({ i, row });
    }
    for (const k of [0, 1]) {
      loft(walls.low[k], M.house, gHouse);
      if (g0 !== null) loft(walls.glass[k], M.glass, gHouse); else loft(walls.glass[k], M.house, gHouse);
      loft(walls.up[k], M.house, gHouse);
    }
    // roof, split where the raked windscreen is glazed
    const runs = (list) => { const out = []; let cur = []; list.forEach((r, k) => { if (k && r.i !== list[k - 1].i + 1) { out.push(cur); cur = []; } cur.push(r); }); if (cur.length) out.push(cur); return out; };
    const all = [...roof, ...roofGlass].sort((a, b) => a.i - b.i);
    const isGlass = new Set(roofGlass.map((r) => r.i));
    let cur = [all[0]];
    for (let k = 1; k < all.length; k++) {
      cur.push(all[k]);
      if (isGlass.has(all[k].i) !== isGlass.has(all[k - 1].i) || k === all.length - 1) {
        const glassRun = isGlass.has(all[k - 1].i) && cur.length > 2;
        loft(cur.map((r) => r.row), glassRun ? M.glass : M.house, gHouse);
        cur = [all[k]];
      }
    }
    void runs;
  }
  const ramp = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  // low forward trunk for headroom over the cabins
  house(TRUNK.x0, TRUNK.x1, (x) => TRUNK.h * ramp((x - TRUNK.x0) / 1.6), (x) => Math.min(1.75, hull.sheerHalf(x / L) - 0.62) * ramp((x - TRUNK.x0 + 0.3) / 1.2), null, null, 40);
  // deck saloon with wrap-around glazing and a raked windscreen
  house(HOUSE.x0, HOUSE.x1, (x) => TRUNK.h + (HOUSE.h - TRUNK.h) * Math.pow(Math.min(1, Math.max(0, (x - HOUSE.x0) / HOUSE.rake)), 0.8), houseHalf, HOUSE.g0, HOUSE.g1);
  // aft bulkhead of the saloon with a glazed sliding door
  {
    const x = HOUSE.x1, w = houseHalf(x) * 0.9, z0 = COCKPIT.sole, z1 = deckZ(x, 0) + HOUSE.h;
    box([x - 0.03, x + 0.03, -w, -0.55, z0, z1], M.house, gHouse);
    box([x - 0.03, x + 0.03, 0.55, w, z0, z1], M.house, gHouse);
    box([x - 0.02, x + 0.02, -0.55, 0.55, z0 + 0.3, z1 - 0.1], M.glass, gHouse);
    // watertight door: 300 mm sill and a heavy frame
    box([x - 0.05, x + 0.05, -0.6, 0.6, z0, z0 + 0.3], M.house, gHouse);
    for (const s of [1, -1]) box([x - 0.05, x + 0.05, s * 0.55 - 0.03, s * 0.55 + 0.03, z0, z1 - 0.1], M.steel, gHouse);
    box([x - 0.025, x + 0.035, -w * 0.92, -0.7, z0 + 1.0, z1 - 0.25], M.glass, gHouse);
    box([x - 0.025, x + 0.035, 0.7, w * 0.92, z0 + 1.0, z1 - 0.25], M.glass, gHouse);
  }
  // hardtop: the saloon roof carried aft over the cockpit
  {
    const rows = [], under = [];
    const zRoof = (x) => deckZ(HOUSE.x1, 0) + HOUSE.h + 0.05 - 0.1 * Math.max(0, (x - HOUSE.x1) / (TOP.x1 - HOUSE.x1)) ** 1.5;
    for (let i = 0; i <= 24; i++) {
      const x = HOUSE.x1 - 0.05 + (TOP.x1 - HOUSE.x1 + 0.05) * i / 24, t = i / 24;
      const w = houseHalf(HOUSE.x1) * 0.9 * (1 - 0.1 * t) * (t > 0.9 ? 1 - 0.35 * ((t - 0.9) / 0.1) ** 2 : 1);
      const row = [], row2 = [];
      for (let j = -8; j <= 8; j++) { const y = w * j / 8, c = 0.06 * (1 - (j / 8) ** 2); row.push(P(x, y, zRoof(x) + c)); row2.push(P(x, y, zRoof(x) + c - 0.06)); }
      rows.push(row); under.push(row2);
    }
    loft(rows, M.house, gHouse); loft(under, M.house, gHouse);
    for (const s of [1, -1]) {
      loft(rows.map((r, i) => [s > 0 ? r[16] : r[0], s > 0 ? under[i][16] : under[i][0]]), M.house, gHouse);
      // raked carbon legs at the aft end, on the coamings
      tube(P(15.75, s * 1.7, deckZ(15.75, 1.7) + 0.2), P(15.95, s * 1.72, zRoof(15.95) - 0.04), 0.05, 0.04, M.carbon, gHouse);
      tube(P(14.55, s * 1.72, deckZ(14.55, 1.7) + 0.2), P(14.4, s * 1.85, zRoof(14.4) - 0.04), 0.045, 0.035, M.carbon, gHouse);
    }
    // solar: on the hardtop and the saloon roof
    for (const [xa, xb] of [[13.5, 14.35], [14.5, 15.35]]) for (const [ya, yb] of [[-1.7, -0.9], [-0.8, 0], [0.1, 0.9], [1.0, 1.7]]) {
      box([xa, xb, ya * 0.95, yb * 0.95, zRoof(xa) + 0.035, zRoof(xa) + 0.075], M.solar, gHouse);
    }
    for (const [xa, xb] of [[11.0, 11.95], [12.1, 13.05]]) for (const [ya, yb] of [[-1.6, -0.85], [-0.75, 0], [0.1, 0.85], [0.95, 1.6]]) {
      box([xa, xb, ya, yb, deckZ(xa, 0) + HOUSE.h + 0.03, deckZ(xa, 0) + HOUSE.h + 0.07], M.solar, gHouse);
    }
  }

  // ----------------------------------------------------------- deck gear
  const gGear = G('gear');
  const windows = [];
  {
    for (const s of [1, -1]) {
      // helm: pedestal and wheel
      const hx = STATIONS.helm, hy = s * 1.02, hz = COCKPIT.sole;
      box([hx - 0.12, hx + 0.12, hy - 0.22, hy + 0.22, hz, hz + 0.95], M.house, gGear);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.02, 8, 40), M.carbon);
      wheel.position.copy(P(hx + 0.16, hy, hz + 0.98)); wheel.rotation.y = Math.PI / 2; gGear.add(wheel);
      for (let a = 0; a < 3; a++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.96, 6), M.carbon); sp.position.copy(wheel.position); sp.rotation.x = a * Math.PI / 3; gGear.add(sp); }
      // winches: two primaries and a pit winch each side, all under the hardtop
      for (const [wx, wy, r] of [[15.25, 1.6, 0.11], [14.75, 1.6, 0.1], [13.75, 0.75, 0.09]]) {
        tube(P(wx, s * wy, deckZ(wx, wy) + (wy > 1.4 ? 0.2 : -0.1)), P(wx, s * wy, deckZ(wx, wy) + (wy > 1.4 ? 0.42 : 0.14)), r, r * 0.8, M.steel, gGear, 20);
      }
      // stanchions and lifelines
      const pts = [];
      for (let x = 1.2; x <= 17.2; x += 1.6) {
        const b = hull.sheerHalf(x / L) - 0.06, z = hull.sheerZ(x / L);
        pts.push([P(x, s * b, z), P(x, s * b, z + 0.78)]);
        const x2 = Math.min(17.2, x + 1.6), b2 = hull.sheerHalf(x2 / L) - 0.06, z2 = hull.sheerZ(x2 / L);
        pts.push([P(x, s * b, z + 0.78), P(x2, s * b2, z2 + 0.78)], [P(x, s * b, z + 0.42), P(x2, s * b2, z2 + 0.42)]);
      }
      lines(pts, M.rail, gGear);
    }
    // ---- offshore deck safety
    {
      const zR = (x) => deckZ(HOUSE.x1, 0) + HOUSE.h + 0.05 - 0.1 * Math.max(0, (x - HOUSE.x1) / (TOP.x1 - HOUSE.x1)) ** 1.5;
      const seq = (x0, x1, n, f) => Array.from({ length: n + 1 }, (_, i) => f(x0 + (x1 - x0) * i / n));
      for (const s of [1, -1]) {
        const edge = (x, h) => { const b = hull.sheerHalf(x / L) - 0.06; return P(x, s * b, hull.sheerZ(x / L) + h); };
        // solid top rail from the shrouds aft, pushpit with an open walk-through
        rail(seq(11.6, 17.2, 14, (x) => edge(x, 0.78)), 0.016, M.steel, gGear);
        rail([edge(17.2, 0.78), P(17.82, s * 1.75, hull.sheerZ(1) + 0.78), P(17.82, s * 0.8, hull.sheerZ(1) + 0.78), P(17.82, s * 0.8, hull.sheerZ(1) + 0.05)], 0.016, M.steel, gGear);
        rail([P(17.82, s * 1.75, hull.sheerZ(1) + 0.78), P(17.82, s * 1.75, hull.sheerZ(1) + 0.05)], 0.014, M.steel, gGear);
        // pulpit
        rail([edge(1.2, 0.78), P(0.45, s * (hull.sheerHalf(0.45 / L) - 0.05), hull.sheerZ(0.03) + 0.8), P(0.1, s * 0.16, hull.sheerZ(0) + 0.82), P(0.1, 0, hull.sheerZ(0) + 0.82)], 0.016, M.steel, gGear);
        rail([P(0.45, s * (hull.sheerHalf(0.45 / L) - 0.05), hull.sheerZ(0.03) + 0.8), P(0.45, s * (hull.sheerHalf(0.45 / L) - 0.05), hull.sheerZ(0.03) + 0.05)], 0.014, M.steel, gGear);
        // handrails the length of the trunk and the saloon roof
        const th = (x) => Math.min(1.75, hull.sheerHalf(x / L) - 0.62);
        const tr = seq(4.0, 9.2, 13, (x) => P(x, s * (th(x) * 0.9 - 0.06), deckZ(x, th(x)) + TRUNK.h + 0.09));
        rail(tr, 0.014, M.steel, gGear);
        for (let i = 0; i < tr.length; i += 3) tube(tr[i], tr[i].clone().setY(tr[i].y - 0.1), 0.012, 0.012, M.steel, gGear, 6);
        const sr = seq(10.9, 13.25, 8, (x) => P(x, s * (houseHalf(x) * 0.9 - 0.16), deckZ(x, houseHalf(x)) + HOUSE.h + 0.11));
        rail(sr, 0.014, M.steel, gGear);
        for (let i = 0; i < sr.length; i += 2) tube(sr[i], sr[i].clone().setY(sr[i].y - 0.1), 0.012, 0.012, M.steel, gGear, 6);
        // grab rails under both edges of the hardtop
        rail(seq(13.5, 16.0, 6, (x) => P(x, s * 1.5, zR(x) - 0.13)), 0.014, M.steel, gGear);
        for (const x of [13.5, 14.75, 16.0]) tube(P(x, s * 1.5, zR(x) - 0.13), P(x, s * 1.5, zR(x) - 0.04), 0.01, 0.01, M.steel, gGear, 6);
        // granny bars at the mast
        const gz = deckZ(RIGDIM.mastX, 0.8) + TRUNK.h;
        rail([P(6.45, s * 0.85, gz), P(6.5, s * 0.8, gz + 0.95), P(7.3, s * 0.8, gz + 0.95), P(7.35, s * 0.85, gz)], 0.018, M.steel, gGear);
        rail([P(6.48, s * 0.82, gz + 0.5), P(7.32, s * 0.82, gz + 0.5)], 0.014, M.steel, gGear);
        // companionway grab posts and a hoop on each helm pedestal
        rail([P(13.4, s * 0.62, COCKPIT.sole + 0.15), P(13.4, s * 0.62, COCKPIT.sole + 1.6)], 0.016, M.steel, gGear);
        rail([P(STATIONS.helm - 0.14, s * 0.78, COCKPIT.sole + 0.6), P(STATIONS.helm - 0.2, s * 0.78, COCKPIT.sole + 1.12), P(STATIONS.helm - 0.2, s * 1.26, COCKPIT.sole + 1.12), P(STATIONS.helm - 0.14, s * 1.26, COCKPIT.sole + 0.6)], 0.014, M.steel, gGear);
        // jackstays: flat webbing from cockpit to bow, inboard of the shrouds
        const jk = seq(2.2, 13.2, 22, (x) => { const y = Math.min(hull.sheerHalf(x / L) - 0.45, (x > 9.4 ? houseHalf(x) : th(x)) + 0.2); return P(x, s * Math.max(0.25, y), deckZ(x, y) + 0.012); });
        for (let i = 0; i < jk.length - 1; i++) { const t = tube(jk[i], jk[i + 1], 0.012, 0.012, M.webbing, gGear, 4); t.castShadow = false; }
      }
      // eyebrow over the windscreen: shade for the glass and a handhold going forward
      rail(seq(-1.5, 1.5, 8, (y) => P(HOUSE.x0 + HOUSE.rake + 0.02, y, deckZ(HOUSE.x0 + HOUSE.rake, 0) + HOUSE.h + 0.09 + 0.04 * (1 - (y / 1.5) ** 2))), 0.016, M.steel, gGear);
    }
    // hull windows in the cabins, with their inner faces lit as daylight
    for (const [xa, xb, s] of [[3.7, 5.2, 1], [3.7, 5.2, -1], [8.1, 9.7, -1], [7.7, 9.3, 1]]) {
      for (const [off, mat, grp] of [[0.012, M.hullglass, gHull], [-0.035, M.daylight, null]]) {
        const rows = [];
        for (let i = 0; i <= 10; i++) { const x = xa + (xb - xa) * i / 10; rows.push([0.78, 1.06].map((z) => P(x, s * (hull.halfBeamAt(x / L, z) + off), z))); }
        const m = loft(rows, mat, grp || root, false); m.castShadow = false; m.material.side = THREE.DoubleSide;
        if (!grp) { m.userData.daylight = true; windows.push(m); }
      }
    }
    // foredeck hatches
    for (const [xa, xb, ya, yb] of [[1.6, 2.4, -0.35, 0.35], [3.6, 4.2, -0.3, 0.3], [5.6, 6.2, -0.3, 0.3], [7.6, 8.2, -1.1, -0.5], [7.6, 8.2, 0.5, 1.1]]) {
      const z = (xa > 2.9 ? deckZ(xa, 0) + TRUNK.h * ramp((xa - TRUNK.x0) / 1.6) + 0.045 : deckZ(xa, 0) + 0.01);
      box([xa, xb, ya, yb, z, z + 0.03], M.hullglass, gGear);
    }
    // anchor on the bow roller, chain in a covered channel to a windlass on the trunk roof by the mast
    {
      const seq = (x0, x1, n, f) => Array.from({ length: n + 1 }, (_, i) => f(x0 + (x1 - x0) * i / n));
      const zs = hull.sheerZ(0) + 0.06, cy = -0.5, wy = -0.96, tz = (x) => deckZ(x, cy) + (x > TRUNK.x0 ? TRUNK.h * ramp((x - TRUNK.x0) / 1.6) : 0) + 0.02;
      tube(P(-0.55, -0.14, zs - 0.28), P(0.5, -0.14, zs + 0.05), 0.03, 0.03, M.steel, gGear, 8);
      box([-0.75, -0.35, -0.36, 0.08, zs - 0.42, zs - 0.3], M.steel, gGear);
      rail([P(0.5, -0.14, zs + 0.05), P(0.9, -0.3, tz(0.9)), ...seq(1.3, 4.6, 11, (x) => P(x, cy, tz(x) + 0.012)), P(5.4, -0.75, tz(5.4) + 0.012), P(6.3, wy, tz(6.3) + 0.012)], 0.022, M.keel, gGear);
      box([6.3, 6.66, wy - 0.16, wy + 0.16, tz(6.5) - 0.01, tz(6.5) + 0.2], M.steel, gGear);
      // liferaft locker in the transom step and a recovery ladder that folds down to below the water
      box([L - 0.62, L - 0.06, -1.25, -0.6, COCKPIT.sole, COCKPIT.sole + 0.34], M.house, gGear);
      for (const y of [0.72, 1.06]) tube(P(L - 0.02, y, COCKPIT.sole + 0.05), P(L + 0.06, y, -0.55), 0.014, 0.014, M.steel, gGear, 6);
      for (const z of [0.3, 0.02, -0.26, -0.52]) tube(P(L + 0.03, 0.72, z), P(L + 0.03, 1.06, z), 0.011, 0.011, M.steel, gGear, 6);
    }
    // bowsprit and anchor roller
    tube(P(0.9, 0, hull.sheerZ(0.05) + 0.02), P(-RIGDIM.sprit, 0, hull.sheerZ(0) + 0.12), 0.09, 0.06, M.carbon, gGear);
    tube(P(-RIGDIM.sprit, 0, hull.sheerZ(0) + 0.1), P(0.02, 0, 0.55), 0.008, 0.008, M.steel, gGear, 6);
  }

  // ------------------------------------------------------------------ rig
  const gRig = G('rig'), gSails = G('sails');
  const mx = RIGDIM.mastX, zd = deckZ(mx, 0) + TRUNK.h;
  const mastAt = (h) => P(mx + RIGDIM.rake * h, 0, zd + h);
  const top = RIGDIM.boomZ + RIGDIM.P + 0.5;
  {
    for (let i = 0; i < 12; i++) {
      const h0 = top * i / 12, h1 = top * (i + 1) / 12;
      const m = tube(mastAt(h0), mastAt(h1), 0.15 - 0.05 * (h0 / top), 0.15 - 0.05 * (h1 / top), M.carbon, gRig, 18);
      m.scale.z = 1.7; // aerofoil section
    }
    const gooseneck = mastAt(RIGDIM.boomZ), boomEnd = P(mx + RIGDIM.rake * RIGDIM.boomZ + RIGDIM.E + 0.15, -0.55, zd + RIGDIM.boomZ + 0.25);
    const boom = tube(gooseneck, boomEnd, 0.16, 0.11, M.carbon, gRig, 16); boom.scale.x = 0.7;
    // swept spreaders (27 degrees), no backstay and no runners
    const chain = (s) => P(mx + 1.25, s * (hull.sheerHalf((mx + 1.25) / L) - 0.08), hull.sheerZ((mx + 1.25) / L) + 0.05);
    const sp = [0.30, 0.56, 0.80].map((f, k) => ({ h: top * f, len: [2.15, 1.75, 1.3][k] }));
    const rigLines = [];
    for (const s of [1, -1]) {
      let prev = chain(s);
      for (const q of sp) {
        const root = mastAt(q.h), tip = P(mx + RIGDIM.rake * q.h + q.len * 0.45, s * q.len * 0.89, zd + q.h + 0.1);
        const t = tube(root, tip, 0.045, 0.03, M.carbon, gRig, 8); t.scale.x = 2;
        rigLines.push([prev, tip]); prev = tip;
        rigLines.push([chain(s), mastAt(q.h - 0.3)]);
      }
      rigLines.push([prev, mastAt(top - 0.6)]);
    }
    const iH = RIGDIM.I - TRUNK.h;
    rigLines.push([mastAt(iH), P(0.25, 0, hull.sheerZ(0.02) + 0.05)]);       // forestay, J2 furler
    rigLines.push([mastAt(iH * 0.72), P(2.6, 0, deckZ(2.6, 0) + 0.03)]);    // inner forestay, staysail furler
    rigLines.push([mastAt(top - 0.3), P(-RIGDIM.sprit + 0.1, 0, hull.sheerZ(0) + 0.15)]); // code 0 luff
    lines(rigLines, M.line, gRig);
    // furled staysail and code 0
    tube(P(2.6, 0, deckZ(2.6, 0) + 0.2), mastAt(iH * 0.72).lerp(P(2.6, 0, deckZ(2.6, 0)), 0.06), 0.06, 0.02, M.sailLight, gRig, 8);
    tube(P(-RIGDIM.sprit + 0.1, 0, hull.sheerZ(0) + 0.35), mastAt(top - 0.3).lerp(P(-RIGDIM.sprit, 0, 2), 0.05), 0.08, 0.025, M.sailLight, gRig, 8);
    // mainsheet to a traveller across the hardtop
    const tz = deckZ(HOUSE.x1, 0) + HOUSE.h + 0.1;
    box([14.42, 14.5, -1.5, 1.5, tz - 0.02, tz + 0.03], M.carbon, gRig);
    lines([[boomEnd.clone().lerp(gooseneck, 0.08), P(14.46, -0.35, tz + 0.05)]], M.line, gRig);

    // mainsail: square top, girths taken from a modern offshore main
    const girth = (s) => { const xs = [0, 0.5, 0.75, 0.875, 1], ys = [1, 0.72, 0.52, 0.40, 0.27]; for (let i = 1; i < xs.length; i++) if (s <= xs[i]) return RIGDIM.E * (ys[i - 1] + (ys[i] - ys[i - 1]) * (s - xs[i - 1]) / (xs[i] - xs[i - 1])); return 0; };
    const main = [];
    for (let i = 0; i <= 30; i++) {
      const s = i / 30, h = RIGDIM.boomZ + 0.15 + RIGDIM.P * s, c = girth(s), ang = 0.09 + 0.16 * s, row = [];
      for (let j = 0; j <= 14; j++) {
        const t = j / 14, camber = 0.1 * c * 4 * t * (1 - t) * (1 - 0.3 * t);
        row.push(P(mx + RIGDIM.rake * h + 0.14 + c * t * Math.cos(ang), -(c * t * Math.sin(ang) + camber), zd + h + 0.25 * t * (1 - s)));
      }
      main.push(row);
    }
    loft(main, M.sail, gSails);
    // J2 blade
    const tack = P(0.3, 0, hull.sheerZ(0.02) + 0.35), head = mastAt(iH - 0.8), clew = P(mx + 0.35, -1.25, zd + 0.9);
    const jib = [];
    for (let i = 0; i <= 24; i++) {
      const s = i / 24, luff = tack.clone().lerp(head, s), leech = clew.clone().lerp(head, s), row = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10, p = luff.clone().lerp(leech, t);
        p.z -= 0.09 * luff.distanceTo(leech) * 4 * t * (1 - t) * (1 - 0.35 * t);
        row.push(p);
      }
      jib.push(row);
    }
    loft(jib, M.sailLight, gSails);
  }

  // ----------------------------------------------------------- appendages
  const gApp = G('appendages');
  const keel = new THREE.Group(); gApp.add(keel);
  {
    const kx = 8.95, zTop = hull.keelZ(kx / L) + 0.05, zBot = -3.3;
    const fin = [];
    for (let i = 0; i <= 10; i++) {
      const s = i / 10, z = zTop + (zBot - zTop) * s, c = 1.05 - 0.2 * s, row = [];
      for (let j = 0; j <= 24; j++) {
        const a = (j / 24) * 2 * Math.PI, t = 0.5 * (1 - Math.cos(a)); // 0 LE .. 1 TE .. 0
        const xx = j <= 12 ? j / 12 : 2 - j / 12;
        const th = 0.075 * c * 5 * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx * xx + 0.2843 * xx ** 3 - 0.1015 * xx ** 4);
        row.push(P(kx - 0.4 * c + xx * c, (j <= 12 ? 1 : -1) * th, z)); void t;
      }
      fin.push(row);
    }
    loft(fin, M.keel, keel);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), M.keel);
    bulb.scale.set(1.6, 0.21, 0.27); bulb.position.copy(P(kx + 0.1, 0, zBot - 0.12)); bulb.castShadow = true; keel.add(bulb);
    for (const s of [1, -1]) {
      const rx = 16.35, ry = s * 1.55, zr = hull.halfSection(rx / L, 24, 4).find((p) => p[0] >= 1.55)?.[1] ?? 0.1;
      const rud = [];
      for (let i = 0; i <= 8; i++) {
        const q = i / 8, len = 1.95 * q, c = 0.6 - 0.25 * q, row = [];
        for (let j = 0; j <= 16; j++) {
          const xx = j <= 8 ? j / 8 : 2 - j / 8;
          const th = 0.06 * c * 5 * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx * xx + 0.2843 * xx ** 3 - 0.1015 * xx ** 4);
          const off = (j <= 8 ? 1 : -1) * th;
          row.push(P(rx - 0.25 * c + xx * c, ry + s * Math.sin(0.26) * len + off * Math.cos(0.26), zr + 0.05 - Math.cos(0.26) * len + s * off * Math.sin(0.26)));
        }
        rud.push(row);
      }
      // the lowest fifth is a sacrificial tip that shears off on impact
      loft(rud.slice(0, 7), M.keel, gApp); loft(rud.slice(6), M.tip, gApp);
    }
    // saildrive leg and folding propeller
    tube(P(12.6, 0, hull.keelZ(12.6 / L)), P(12.65, 0, hull.keelZ(12.6 / L) - 0.5), 0.07, 0.05, M.keel, gApp, 8);
  }

  // ------------------------------------------------------------- interior
  const gInt = G('interior');
  const labels = [];
  for (const w of windows) gInt.add(w);
  {
    // procedural oak: grain streaks and plank joints drawn on a canvas
    const wood = (base, joint, planks, rep) => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '90,60,30' : '255,240,215'},${0.04 + rnd() * 0.07})`; g.lineWidth = 0.6 + rnd() * 1.6; const y = rnd() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd() * 6 - 3, 170, y + rnd() * 6 - 3, 256, y); g.stroke(); }
      if (planks) { g.strokeStyle = joint; g.lineWidth = 2; for (let i = 0; i <= planks; i++) { const y = i * 256 / planks; g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    };
    const canvasOk = typeof document !== 'undefined';
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
    const F = {
      veneer: std({ color: 0xffffff, map: canvasOk ? wood('#c79a68', '', 0, 1) : null, roughness: 0.55 }),
      white: std({ color: 0xf4f2ed, roughness: 0.5 }),
      linen: std({ color: 0xfbfaf6, roughness: 0.95 }),
      duvet: std({ color: 0x6d8494, roughness: 0.95 }),
      fabric: std({ color: 0xd3c7b3, roughness: 0.95 }),
      fabricDark: std({ color: 0x4a5a66, roughness: 0.95 }),
      top: std({ color: 0xe9e6df, roughness: 0.3 }),
      tile: std({ color: 0xb9c3c7, roughness: 0.4 }),
    };
    for (const k in F) F[k].name = 'int_' + k;
    M.sole.map = canvasOk ? wood('#b98c5c', 'rgba(60,40,20,0.55)', 4, 1 / 0.56) : null; M.sole.color.set(0xffffff);
    const mats = { wall: F.white, bulkhead: F.veneer, locker: F.veneer, stair: F.veneer, table: F.veneer, pillow: F.linen, sofaBack: F.fabric, head: F.tile, wc: F.white };
    const matOf = (k) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: KIND[k].c, roughness: 0.7, transparent: !!KIND[k].t, opacity: KIND[k].t || 1 }));
    // furniture with a little more than a block to it
    const furnish = (it, b, parent) => {
      const [x0, x1, y0, y1, z0, z1] = b, h = z1 - z0;
      if (it.k === 'bed') {
        box([x0, x1, y0, y1, z0, z1 - 0.14], F.veneer, parent);
        box([x0 + 0.03, x1 - 0.03, y0 + 0.03, y1 - 0.03, z1 - 0.14, z1], F.linen, parent);
        const fwdHead = /Owner/.test(it.n), len = x1 - x0;
        const d = fwdHead ? [x0 + len * 0.3, x1 - 0.02] : [x0 + 0.02, x1 - len * 0.3];
        box([d[0], d[1], y0 + 0.01, y1 - 0.01, z1, z1 + 0.05], F.duvet, parent);
        if (!fwdHead) box([x1 - 0.5, x1 - 0.12, y0 + 0.1, y1 - 0.1, z1, z1 + 0.09], F.linen, parent);
      } else if (it.k === 'cot') {
        box([x0, x1, y0, y1, z0, z1], F.white, parent);
        box([x0 + 0.03, x1 - 0.03, y0 + 0.03, y1 - 0.03, z1, z1 + 0.07], F.linen, parent);
      } else if (it.k === 'sofa' || it.k === 'seat') {
        const f = it.k === 'seat' ? F.fabricDark : F.fabric;
        box([x0, x1, y0, y1, z0, z1 - 0.14], it.out ? F.white : F.veneer, parent);
        box([x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, z1 - 0.14, z1], f, parent);
      } else if (it.k === 'counter' && h > 0.3) {
        box([x0, x1, y0, y1, z0, z1 - 0.03], F.veneer, parent);
        box([x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, z1 - 0.03, z1], F.top, parent);
      } else if (it.k === 'counter') {
        box(b, F.veneer, parent);
      } else if (it.k === 'wc') {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, h + 0.18, 20), F.white);
        m.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2, z0 + (h + 0.18) / 2)); m.castShadow = true; parent.add(m);
      } else box(b, matOf(it.k), parent);
    };
    // soles shaped to the hull
    const sole = (x0, x1, z, lim) => {
      const s = new THREE.Shape(), n = 30, pts = [];
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push([x, Math.min(lim, Math.max(0.05, hull.halfBeamAt(x / L, z) - 0.03))]); }
      s.moveTo(L / 2 - pts[0][0], pts[0][1]); for (const p of pts) s.lineTo(L / 2 - p[0], p[1]);
      for (const p of pts.slice().reverse()) s.lineTo(L / 2 - p[0], -p[1]);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), M.sole); m.rotation.x = Math.PI / 2; m.position.y = z; m.receiveShadow = true; gInt.add(m);
    };
    sole(3.0, STATIONS.saloonFwd, LEVEL.low, 9);
    sole(STATIONS.saloonFwd, STATIONS.saloonAft, LEVEL.main, 2.2);
    sole(1.3, 3.0, 0.35, 9);
    for (const it of ITEMS) {
      if (it.out) { furnish(it, it.b, gGear); continue; }
      let [x0, x1, y0, y1, z0, z1] = it.b;
      // keep furniture inside the shell
      const zm = Math.max(z0, Math.min(z1, 0.5 * (z0 + z1)));
      const lim = Math.min(hull.halfBeamAt(x0 / L, zm), hull.halfBeamAt(x1 / L, zm), hull.halfBeamAt(x0 / L, z0 + 0.05) + 0.25, hull.halfBeamAt(x1 / L, z0 + 0.05) + 0.25) - 0.05;
      if (it.lvl !== 'tech' || it.k !== 'tech') { y0 = Math.max(y0, -lim); y1 = Math.min(y1, lim); }
      if (y1 - y0 < 0.03) continue;
      furnish(it, [x0, x1, y0, y1, z0, z1], gInt);
      if (it.lab) labels.push({ text: it.n, pos: P((x0 + x1) / 2, (y0 + y1) / 2, z1 + 0.05) });
    }
    // watertight and structural bulkhead frames, drawn as hoops
    for (const x of [STATIONS.collision, STATIONS.forepeak, STATIONS.mast, STATIONS.saloonFwd, STATIONS.saloonAft, 16.6]) {
      const hs = hull.halfSection(x / L, 20, 8), pts = [];
      for (let k = hs.length - 1; k >= 0; k--) pts.push(P(x, -hs[k][0] * 0.985, hs[k][1]));
      for (let k = 1; k < hs.length; k++) pts.push(P(x, hs[k][0] * 0.985, hs[k][1]));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.035, 6, false), matOf('trunk')); m.name = 'hoop'; gInt.add(m);
    }
  }

  labels.push({ text: 'Windscreen: forward view from the nav seat', pos: P(HOUSE.x0 + 0.62, 1.0, deckZ(HOUSE.x0 + 0.62, 0) + 0.78) }, { text: 'Side windows', pos: P(11.9, 2.1, deckZ(11.9, 2.1) + 0.8) }, { text: 'Side windows', pos: P(11.9, -2.1, deckZ(11.9, 2.1) + 0.8) });
  return { root, groups, hull, keel, labels, materials: M, P };
}
