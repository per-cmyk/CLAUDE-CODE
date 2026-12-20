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

// Weight estimate, kg and height of each group above the waterline (m).
export function weights(hull, opts = {}) {
  const { shell, deck } = shellAreas(hull);
  const items = [
    // Shell: 8 mm bottom, 6 mm topsides, 5 mm deck in 5083, frames and
    // stringers add about 55 % to the plate weight.
    ['Aluminium hull shell and framing', shell * 19 * 1.55, 0.35],
    ['Aluminium deck, cockpit and framing', deck * 13.5 * 1.5, 1.45],
    ['Bulkheads, keel trunk, floors, tanks', 1350, 0.1],
    ['Composite deck saloon and hardtop (carbon/foam)', 430, 2.7],
    ['Keel fin (welded high-tensile steel)', KEEL.fin, -1.75],
    ['Keel bulb (lead)', KEEL.bulb, -3.32],
    ['Keel lift hydraulics', 160, 0.3],
    ['Rudders, bearings, steering', 340, -0.2],
    ['Carbon mast, boom, standing rigging', 640, 12.0],
    ['Sails on board', 430, 4.0],
    ['Winches, deck gear, furlers, bowsprit', 560, 2.0],
    ['Engine 110 hp, saildrive, 800 L fuel tank', 610, -0.1],
    ['Lithium 48 V bank 30 kWh, electrics, solar', 720, 0.3],
    ['Plumbing, watermaker, heads, tanks', 430, 0.1],
    ['Heating and air conditioning', 240, 0.6],
    ['Interior: foam-core panels, veneer, upholstery', 1850, 0.9],
    ['Insulation, linings, glazing', 620, 1.3],
    ['Fairing and paint', 310, 0.6],
    ['Anchors, 100 m chain, windlass', 470, 0.9],
    ['Tender, liferaft, safety gear', 360, 1.2],
  ];
  if (opts.waterBallast || opts.ballastKit) items.push(['Water ballast tanks, pumps, valves (empty)', 190, 0.5]);
  const sub = items.reduce((s, i) => s + i[1], 0);
  items.push(['Margin 4 %', sub * 0.04, 0.6]);
  const light = items.reduce((s, i) => s + i[1], 0);
  const load = [
    ['Crew of four with gear', 440, 1.4],
    ['Stores and spares', 450, 0.5],
    ['Fresh water, half of 800 L', 400, -0.2],
    ['Fuel, half of 800 L', 340, -0.2],
  ];
  const sailing = light + load.reduce((s, i) => s + i[1], 0);
  const all = [...items, ...load];
  const zcg = all.reduce((s, i) => s + i[1] * i[2], 0) / sailing;
  return { items, load, light, sailing, full: sailing + 400 + 340 + 400, zcg, shell, deck };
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
    draft: opts.draft || KEEL.draftDown, zclr: 0.42 * (opts.draft || KEEL.draftDown), rig, heelMax: opts.heelMax ?? 22,
    app: { finArea: 5.2 * k, finChord: 0.95, bulbArea: 3.7 * k, bulbLen: 3.2, rudderArea: 3.5 * k, rudderChord: 0.52 },
    windage: { front: 12 * k, side: 46 * k },
    configs: sailConfigs(rig),
    cal: opts.cal || CAL,
    // 1.6 t a side, carried to windward at the turn of the bilge aft of midships
    waterBallast: opts.waterBallast ? { mass: 1600, arm: hull.P.Bmax / 2 - 0.45 } : null,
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
  const sa = RIG.main + RIG.j2;
  const lwlFt = up.lwl / 0.3048, tons = boat.weights.sailing / 1016;
  return {
    lwl: up.lwl, bwl: up.bwl, tc: up.tc, cp: up.cp, wsa: up.wsa, entryDeg: up.entry * 180 / Math.PI,
    saD: sa / Math.pow(vol, 2 / 3),
    dL: tons / Math.pow(0.01 * lwlFt, 3),
    saWsa: sa / (up.wsa + 12),
    ballastRatio: (KEEL.bulb + KEEL.fin) / boat.weights.sailing,
    rm20: (boat.mass * 9.81 * boat.hydro.rows.find((r) => r.heel === 20).gz
      + (boat.waterBallast ? boat.waterBallast.mass * 9.81 * boat.waterBallast.arm * Math.cos(20 * Math.PI / 180) : 0)) / 1000,
  };
}
