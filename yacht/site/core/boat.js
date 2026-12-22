// Assembles a boat for the VPP: hull variant + weight estimate + rig +
// appendages. One place for every assumption about mass and sail area.

import { makeVariant, VARIANTS } from './hull.js';
import { hydroTable, gzCurve, buildStations } from './hydro.js';
import { sailConfigs } from './vpp.js';

// Calibration of the resistance model, see src/calibrate.mjs.
export const CAL = { KR: 1.15, KW: 0.018 };

export const RIG = {
  P: 23.2, E: 7.7, I: 23.6, J: 7.1,
  main: 118,       // square-top main, m2
  j2: 77,          // non-overlapping blade on a furler
  staysail: 38,    // inner forestay, furling
  code0: 160,      // on the bowsprit, furling
  a2: 310,         // masthead asymmetric
  a4: 215,         // fractional heavy-air asymmetric
  span: 27.0,      // masthead above the water, m
  zMain: 12.6, zJib: 10.0, zCode: 11.4, zAsym: 12.4,
};

export const KEEL = { draftDown: 3.6, draftUp: 1.95, bulb: 4700, fin: 950 };

// Surface areas of shell and deck, for the structure weight.
function shellAreas(hull) {
  const st = buildStations(hull, 61);
  let shell = 0, deck = 0;
  for (let i = 0; i < st.length - 1; i++) {
    const g = (s) => {
      let len = 0;
      const half = hull.halfSection(s.x / hull.L, 18, 8);
      for (let k = 1; k < half.length; k++) len += Math.hypot(half[k][0] - half[k - 1][0], half[k][1] - half[k - 1][1]);
      return { len, b: half[half.length - 1][0] };
    };
    const a = g(st[i]), b = g(st[i + 1]), dx = st[i + 1].x - st[i].x;
    shell += (a.len + b.len) * dx * 1.03;
    deck += (a.b + b.b) * dx;
  }
  return { shell, deck };
}

// Weight-saving measures. Each replaces one line of the baseline weight list:
// [new description, new mass (kg, or a function of shell/deck area in m2),
//  build-cost change in thousand euro, what it means in practice].
export const MEASURES = {
  shell: ['Hull in 5059 plate, 7 mm bottom, 5 mm topsides, closer frames', (A) => A.shell * 19 * 1.55 * 0.9, 35, 'Stronger alloy lets the plate go thinner; more welding hours.'],
  deck: ['Carbon/foam deck and cockpit bonded to an aluminium sheer flange', (A) => A.deck * 10, 110, 'The biggest single saving, and it is high up. Deck gear lands on bonded pads.'],
  bulkheads: ['Composite bulkheads; aluminium kept for keel trunk and mast frame', 1050, 30, 'Sandwich panels tabbed to welded flanges.'],
  fin: ['Keel fin, hollow fabricated high-tensile steel', 850, 10, 'Thinner walls, more machining.'],
  bulb: ['Keel bulb (lead), sized to the lighter boat', 4200, -15, 'Same ballast share of a lighter boat keeps the stability curve.'],
  rudders: ['Rudders with carbon stocks', 290, 12, ''],
  rig: ['High-modulus mast, composite standing rigging', 560, 45, 'Weight saved 12 m up counts several times over for stability.'],
  sails: ['Membrane sails', 370, 25, 'Lighter aloft and they hold shape longer.'],
  gear: ['Titanium and soft-attached deck gear, four winches', 470, 10, 'Lashings instead of shackles, two winches fewer.'],
  engine: ['Engine 80 hp, saildrive, 500 L fuel tank', 500, -8, 'Range under power drops from about 1,000 to 650 miles.'],
  electric: ['Lithium 20 kWh, digital switching, lighter looms', 600, 10, 'Smaller bank, same solar.'],
  plumbing: ['Composite tanks, 600 L water with watermaker', 370, 0, ''],
  hvac: ['Diesel heating and fans, no air conditioning', 110, -25, 'The saloon opens fully; cabins get hatches and fans.'],
  interior: ['Interior in honeycomb-cored veneer panels, fabric locker fronts', 1300, 80, 'Still oak to the eye and hand. Nomex core, 0.5 mm veneer, carbon framing.'],
  linings: ['Aerogel insulation, fabric headliners, thin laminated glazing', 500, 20, ''],
  paint: ['Bare aluminium topsides, deck paint only', 60, -60, 'Shot-blasted or brushed finish. No filler to crack, nothing to repaint.'],
  anchor: ['Anchors, 60 m chain plus 60 m rope, windlass', 340, -3, ''],
  safety: ['Light tender with electric outboard, liferaft, safety gear', 310, 8, ''],
};
// The carbon boat takes every measure above and replaces the hull itself.
export const CARBON = {
  shell: ['Carbon/foam sandwich hull with ring frames', (A) => A.shell * 11.5, 520, 'Leaves the aluminium brief: needs tooling, a composite yard, and care with ice and coral.'],
  bulkheads: ['Composite bulkheads and keel structure', 800, 40, ''],
  fin: ['Keel fin, hollow fabricated high-tensile steel', 750, 10, ''],
  bulb: ['Keel bulb (lead), sized to the lighter boat', 3500, -30, ''],
};
// Third iteration: heating and air conditioning stay, the budget is allowed to
// rise for the measures that buy the most, and the offshore deck gear is counted.
export const SMART = {
  hvac: ['Reverse-cycle heat pumps on 48 V DC, hydronic diesel heating', 200, 15, 'Full air conditioning and heating. Variable-speed compressors run off the battery bank and solar, so no generator is needed at anchor.'],
  shell: ['Hull in friction-stir-welded 5059 panels with integral stringers', (A) => A.shell * 19 * 1.55 * 0.84, 75, 'Factory-welded panels are flatter and lighter than hand-welded plate and need no filler. The bottom stays 8 mm in way of the keel and forefoot.'],
  rig: ['High-modulus mast, halyard locks, structured-luff headsails', 520, 65, 'Locks and structured luffs halve the mast compression, so the tube and rigging can be lighter.'],
  linings: ['Aerogel insulation, fabric headliners, chemically strengthened glazing', 430, 55, 'Thin laminated glass of the kind used in rail and aircraft: about a third lighter for the same strength.'],
};
export const ADDED = [
  ['Deck safety: solid rails, pulpit, pushpit, granny bars, handrails, jackstays', 115, 2.3, 38],
  ['Heated forward windscreen, wipers, eyebrow', 55, 2.6, 32],
  ['Watertight saloon door with a 300 mm sill', 35, 1.9, 18],
  ['Break-away rudder tips, watertight boxes round both rudder stocks', 40, 0.2, 14],
  ['Chain locker at the mast foot, covered deck channel, windlass moved aft', 35, 0.9, 11],
  ['Recovery ladder, lifting point on the arch, transom liferaft locker', 25, 1.2, 9],
  ['Non-slip deck finish and side-deck lighting', 10, 1.7, 6],
  ['Double glazing in the saloon', 45, 2.4, 16],
];
export const SPECS = {
  base: { name: 'As first drawn', ids: [] },
  free: { name: 'Free savings only', ids: ['bulb', 'paint', 'hvac', 'engine', 'anchor', 'plumbing'] },
  lean: { name: 'Lean aluminium', ids: Object.keys(MEASURES) },
  carbon: { name: 'Carbon hull', ids: Object.keys(MEASURES), extra: CARBON },
  v3: { name: 'Third iteration', ids: Object.keys(MEASURES), extra: SMART, add: ADDED },
};

// Weight estimate, kg and height of each group above the waterline (m).
export function weights(hull, opts = {}) {
  const A = shellAreas(hull), { shell, deck } = A;
  const spec = SPECS[opts.spec || 'base'];
  const light_ = spec.ids.includes('engine');
  const base = [
    // Shell: 8 mm bottom, 6 mm topsides, 5 mm deck in 5083, frames and
    // stringers add about 55 % to the plate weight.
    ['shell', 'Aluminium hull shell and framing', shell * 19 * 1.55, 0.35],
    ['deck', 'Aluminium deck, cockpit and framing', deck * 13.5 * 1.5, 1.45],
    ['bulkheads', 'Bulkheads, keel trunk, floors, tanks', 1350, 0.1],
    ['house', 'Composite deck saloon and hardtop (carbon/foam)', 430, 2.7],
    ['fin', 'Keel fin (welded high-tensile steel)', KEEL.fin, -1.75],
    ['bulb', 'Keel bulb (lead)', KEEL.bulb, -3.32],
    ['lift', 'Keel lift hydraulics', 160, 0.3],
    ['rudders', 'Rudders, bearings, steering', 340, -0.2],
    ['rig', 'Carbon mast, boom, standing rigging', 640, 12.0],
    ['sails', 'Sails on board', 430, 4.0],
    ['gear', 'Winches, deck gear, furlers, bowsprit', 560, 2.0],
    ['engine', 'Engine 110 hp, saildrive, 800 L fuel tank', 610, -0.1],
    ['electric', 'Lithium 48 V bank 30 kWh, electrics, solar', 720, 0.3],
    ['plumbing', 'Plumbing, watermaker, heads, tanks', 430, 0.1],
    ['hvac', 'Heating and air conditioning', 240, 0.6],
    ['interior', 'Interior: foam-core panels, veneer, upholstery', 1850, 0.9],
    ['linings', 'Insulation, linings, glazing', 620, 1.3],
    ['paint', 'Fairing and paint', 310, 0.6],
    ['anchor', 'Anchors, 100 m chain, windlass', 470, 0.9],
    ['safety', 'Tender, liferaft, safety gear', 360, 1.2],
  ];
  const saved = [];
  const items = base.map(([id, n, m, z]) => {
    const r = (spec.extra && spec.extra[id]) || (spec.ids.includes(id) ? MEASURES[id] : null);
    if (!r) return [n, m, z];
    let m2 = typeof r[1] === 'function' ? r[1](A) : r[1];
    if (id === 'bulb' && opts.bulb) m2 = opts.bulb;
    saved.push({ id, from: n, to: r[0], kg: m - m2, cost: r[2], note: r[3] });
    return [r[0], m2, z];
  });
  if (opts.bulb && !saved.find((s) => s.id === 'bulb')) items[5][1] = opts.bulb;
  for (const a of spec.add || []) { items.push([a[0], a[1], a[2]]); saved.push({ id: 'add', from: '', to: a[0], kg: -a[1], cost: a[3], note: '' }); }
  if (opts.waterBallast || opts.ballastKit) items.push(['Water ballast tanks, pumps, valves (empty)', 190, 0.5]);
  const sub = items.reduce((s, i) => s + i[1], 0);
  items.push(['Margin 4 %', sub * 0.04, 0.6]);
  const light = items.reduce((s, i) => s + i[1], 0);
  const wl = light_ ? 600 : 800, fl = light_ ? 500 : 800;
  const load = [
    ['Crew of four with gear', 440, 1.4],
    ['Stores and spares', 450, 0.5],
    [`Fresh water, half of ${wl} L`, wl / 2, -0.2],
    [`Fuel, half of ${fl} L`, fl / 2 * 0.85, -0.2],
  ];
  const sailing = light + load.reduce((s, i) => s + i[1], 0);
  const all = [...items, ...load];
  const zcg = all.reduce((s, i) => s + i[1] * i[2], 0) / sailing;
  const bulb = items[5][1], fin = items[4][1];
  return { items, load, light, sailing, full: sailing + wl / 2 + fl / 2 * 0.85 + 400, zcg, shell, deck, saved, bulb, fin };
}

export function makeBoat(key, opts = {}) {
  const hull = makeVariant(key, opts.hull || {});
  const w = weights(hull, opts);
  if (opts.mass) { w.sailing = opts.mass; w.zcg = opts.zcg ?? w.zcg; } // reference boats
  const mass = w.sailing;
  const rig = opts.rig || RIG, k = opts.appScale || 1;
  const hydro = hydroTable(hull, mass, w.zcg);
  const boat = {
    key, name: VARIANTS[key].name + (opts.waterBallast ? ' + water ballast' : ''),
    hull, mass, weights: w, hydro,
    draft: opts.draft || KEEL.draftDown, zclr: 0.42 * (opts.draft || KEEL.draftDown), rig, spec: opts.spec || 'base', heelMax: opts.heelMax ?? 22,
    app: { finArea: 5.2 * k, finChord: 0.95, bulbArea: 3.7 * k, bulbLen: 3.2, rudderArea: 3.5 * k, rudderChord: 0.52 },
    windage: { front: 12 * k * (opts.windage || 1), side: 46 * k * (opts.windage || 1) },
    configs: sailConfigs(rig),
    cal: opts.cal || CAL,
    // 1.6 t a side, carried to windward at the turn of the bilge aft of midships
    waterBallast: opts.waterBallast ? { mass: opts.ballastMass || 1600, arm: hull.P.Bmax / 2 - 0.45 } : null,
  };
  if (boat.waterBallast) {
    // the windward tank is full when sailing: more weight, floated properly
    const m2 = mass + boat.waterBallast.mass;
    const z2 = (w.zcg * mass + 0.35 * boat.waterBallast.mass) / m2;
    boat.hydro = hydroTable(hull, m2, z2);
    boat.mass = m2;
    // off the wind the tanks are dumped: the VPP takes the faster of the two
    boat.dry = makeBoat(key, { ...opts, waterBallast: false, ballastKit: true });
  }
  return boat;
}

export function stability(boat) {
  return gzCurve(boat.hull, boat.weights.sailing, boat.weights.zcg, 5);
}

export function ratios(boat) {
  const up = boat.hydro.upright, vol = boat.weights.sailing / 1025;
  const sa = boat.rig.main + boat.rig.j2;
  const lwlFt = up.lwl / 0.3048, tons = boat.weights.sailing / 1016;
  return {
    lwl: up.lwl, bwl: up.bwl, tc: up.tc, cp: up.cp, wsa: up.wsa, entryDeg: up.entry * 180 / Math.PI,
    saD: sa / Math.pow(vol, 2 / 3),
    dL: tons / Math.pow(0.01 * lwlFt, 3),
    saWsa: sa / (up.wsa + 12),
    ballastRatio: (boat.weights.bulb + boat.weights.fin) / boat.weights.sailing,
    rm20: (boat.mass * 9.81 * boat.hydro.rows.find((r) => r.heel === 20).gz
      + (boat.waterBallast ? boat.waterBallast.mass * 9.81 * boat.waterBallast.arm * Math.cos(20 * Math.PI / 180) : 0)) / 1000,
  };
}
