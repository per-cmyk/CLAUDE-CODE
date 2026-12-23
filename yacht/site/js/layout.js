// General arrangement. One list drives both the 3D interior and the 2D plans.
// Boxes are [x0, x1, y0, y1, z0, z1] in metres: x aft from the stem,
// y to starboard, z above the design waterline.

export const LEVEL = { low: -0.2, main: 0.62 }; // sole heights

export const STATIONS = {
  collision: 1.3,   // collision bulkhead
  forepeak: 3.0,    // watertight bulkhead, aft end of sail locker
  mast: 6.9,        // mast bulkhead
  saloonFwd: 9.9,   // step up to the deck saloon
  saloonAft: 13.3,  // saloon / cockpit bulkhead
  helm: 15.9,
  transom: 17.9,
};

export const ZONES = [
  { id: 'forepeak', name: 'Sail locker and crash box', x: [0, 3.0], lvl: 'low' },
  { id: 'owner', name: 'Owner’s suite', x: [3.0, 6.9], lvl: 'low' },
  { id: 'mid', name: 'Guest cabin · crew cabin', x: [6.9, 9.9], lvl: 'low' },
  { id: 'saloon', name: 'Deck saloon', x: [9.9, 13.3], lvl: 'main' },
  { id: 'cockpit', name: 'Cockpit under hardtop', x: [13.3, 16.6], lvl: 'main' },
];

const L = LEVEL.low, M = LEVEL.main;

export const ITEMS = [
  // ---- forepeak
  { n: 'Sail locker', k: 'tech', lvl: 'low', b: [1.4, 2.9, -0.7, 0.7, 0.35, 0.5], lab: 1 },
  { n: 'Second anchor, kedge and spare rode', k: 'techbox', lvl: 'low', b: [2.3, 2.9, 0.75, 1.15, 0.35, 0.75], lab: 1 },

  // ---- owner's suite
  { n: 'Owner’s berth 2.05 × 1.8', k: 'bed', lvl: 'low', b: [3.2, 5.25, -0.9, 0.9, L, 0.42], lab: 1 },
  { n: '', k: 'pillow', lvl: 'low', b: [3.25, 3.6, -0.8, -0.1, 0.42, 0.52] },
  { n: '', k: 'pillow', lvl: 'low', b: [3.25, 3.6, 0.1, 0.8, 0.42, 0.52] },
  { n: '', k: 'sofaBack', lvl: 'low', b: [3.05, 3.13, -0.95, 0.95, 0.42, 1.15] },
  { n: '', k: 'locker', lvl: 'low', b: [3.05, 3.5, -1.45, -0.95, L, 0.5] },
  { n: '', k: 'locker', lvl: 'low', b: [3.05, 3.5, 0.95, 1.45, L, 0.5] },
  { n: 'Sofa', k: 'sofa', lvl: 'low', b: [5.4, 6.25, -2.05, -1.3, L, 0.25], lab: 1 },
  { n: '', k: 'sofaBack', lvl: 'low', b: [5.4, 6.25, -2.15, -1.9, 0.25, 0.7] },
  { n: 'Wardrobe', k: 'locker', lvl: 'low', b: [6.3, 6.84, -2.2, -1.25, L, 1.7], lab: 1 },
  { n: 'Desk', k: 'counter', lvl: 'low', b: [5.45, 6.2, -1.15, -0.75, 0.5, 0.56] },
  { n: 'Owner’s head and shower', k: 'head', lvl: 'low', b: [5.35, 6.84, 0.6, 2.2, L, L + 0.04], lab: 1 },
  { n: '', k: 'wall', lvl: 'low', b: [5.33, 5.37, 0.6, 2.2, L, 1.75] },
  { n: '', k: 'wall', lvl: 'low', b: [5.35, 6.2, 0.58, 0.62, L, 1.75] },
  { n: '', k: 'wc', lvl: 'low', b: [5.5, 5.95, 1.55, 1.95, L, 0.25] },
  { n: '', k: 'counter', lvl: 'low', b: [5.45, 6.1, 0.7, 1.1, L, 0.7] },
  { n: '', k: 'glass', lvl: 'low', b: [6.22, 6.25, 0.9, 2.2, L, 1.7] },
  // chain falls from the windlass on the trunk roof into a tall, sealed locker beside the wardrobe
  { n: 'Chain locker: 60 m of chain, sealed, pumped drain', k: 'techbox', lvl: 'low', b: [6.36, 6.84, -1.2, -0.72, L, 1.0], lab: 1 },
  { n: '', k: 'bulkhead', lvl: 'low', b: [6.86, 6.94, -2.4, -0.55, L, 1.8] },
  { n: '', k: 'bulkhead', lvl: 'low', b: [6.86, 6.94, 0.1, 2.4, L, 1.8] },
  { n: '', k: 'bulkhead', lvl: 'low', b: [2.96, 3.04, -1.5, 1.5, L, 1.8] },

  // ---- midships, port: guest head and four-berth guest cabin
  { n: 'Guest and day head', k: 'head', lvl: 'low', b: [6.98, 7.9, -2.3, -1.0, L, L + 0.04], lab: 1 },
  { n: '', k: 'wc', lvl: 'low', b: [7.1, 7.5, -2.05, -1.65, L, 0.25] },
  { n: '', k: 'wall', lvl: 'low', b: [7.9, 7.94, -2.35, -0.2, L, 1.75] },
  { n: '', k: 'wall', lvl: 'low', b: [6.98, 7.9, -1.0, -0.96, L, 1.75] },
  { n: 'Guest berth', k: 'bed', lvl: 'low', b: [7.98, 9.85, -2.3, -1.62, L, 0.3], lab: 1 },
  { n: 'Guest berth', k: 'bed', lvl: 'low', b: [7.98, 9.85, -0.95, -0.25, L, 0.3] },
  { n: 'Fold-down upper', k: 'cot', lvl: 'low', b: [7.98, 9.85, -2.42, -1.75, 1.02, 1.08], lab: 1 },
  { n: 'Fold-down upper', k: 'cot', lvl: 'low', b: [7.98, 9.85, -0.95, -0.3, 1.02, 1.08] },
  { n: '', k: 'wall', lvl: 'low', b: [7.94, 9.9, -0.22, -0.18, L, 1.75] },

  { n: '', k: 'counter', lvl: 'low', b: [7.0, 7.35, -1.5, -1.04, L, 0.7] },
  { n: '', k: 'glass', lvl: 'low', b: [7.55, 7.58, -2.3, -1.6, L, 1.7] },
  { n: '', k: 'counter', lvl: 'low', b: [8.02, 8.33, 1.0, 1.4, L, 0.7] },
  { n: '', k: 'locker', lvl: 'low', b: [7.98, 8.3, -1.6, -0.97, L, 0.5] },

  // ---- midships, centre: passage, keel trunk, stair
  { n: 'Lifting-keel trunk', k: 'trunk', lvl: 'low', b: [8.5, 9.4, -0.16, 0.16, -0.6, 1.75], lab: 1 },
  { n: 'Stair to saloon', k: 'stair', lvl: 'low', b: [9.35, 9.62, 0.2, 0.95, L, 0.08] },
  { n: '', k: 'stair', lvl: 'low', b: [9.62, 9.9, 0.2, 0.95, L, 0.35] },

  // ---- midships, starboard: crew cabin with its own head and shower
  { n: 'Wet locker', k: 'locker', lvl: 'low', b: [6.98, 7.4, 1.0, 2.3, L, 1.7], lab: 1 },
  { n: 'Crew head and shower', k: 'head', lvl: 'low', b: [7.45, 8.35, 0.98, 1.62, L, L + 0.04], lab: 1 },
  { n: '', k: 'wc', lvl: 'low', b: [7.55, 7.95, 1.1, 1.5, L, 0.25] },
  { n: '', k: 'wall', lvl: 'low', b: [7.43, 8.37, 1.62, 1.66, L, 1.75] },
  { n: '', k: 'wall', lvl: 'low', b: [8.35, 8.39, 0.96, 1.64, L, 1.75] },
  { n: '', k: 'wall', lvl: 'low', b: [7.41, 7.45, 0.96, 2.4, L, 1.75] },
  { n: '', k: 'wall', lvl: 'low', b: [7.43, 8.8, 0.94, 0.98, L, 1.75] },
  { n: 'Crew berth', k: 'bed', lvl: 'low', b: [7.5, 9.5, 1.7, 2.32, L, 0.3], lab: 1 },
  { n: 'Second crew berth, folds away', k: 'cot', lvl: 'low', b: [7.5, 9.5, 1.78, 2.42, 1.02, 1.08], lab: 1 },
  { n: 'Crew locker and desk', k: 'locker', lvl: 'low', b: [9.5, 9.86, 1.3, 2.3, L, 0.9] },

  // ---- bulkhead between the cabins and the saloon, open at the stair
  { n: '', k: 'bulkhead', lvl: 'low', b: [9.9, 9.94, -2.5, 0.16, L, 1.95] },
  { n: '', k: 'bulkhead', lvl: 'low', b: [9.9, 9.94, 0.99, 2.5, L, 1.95] },
  { n: '', k: 'bulkhead', lvl: 'low', b: [9.9, 9.94, 0.16, 0.99, L, 0.62] },

  // ---- deck saloon
  { n: 'Forward-facing nav station', k: 'counter', lvl: 'main', b: [10.05, 10.6, 1.05, 2.1, M + 1.0, M + 1.05], lab: 1 },
  { n: '', k: 'screen', lvl: 'main', b: [10.03, 10.07, 1.25, 1.95, M + 1.08, M + 1.38] },
  { n: '', k: 'locker', lvl: 'main', b: [10.02, 10.2, 1.05, 2.1, M, M + 1.0] },
  // raised pilot seat: the eye has to clear the window sill and the trunk roof ahead (see the sightline section)
  { n: 'Raised pilot seat with footrest', k: 'seat', lvl: 'main', b: [10.75, 11.2, 1.25, 1.85, M + 0.3, M + 0.8], lab: 1 },
  { n: '', k: 'locker', lvl: 'main', b: [10.62, 11.2, 1.2, 1.9, M, M + 0.3] },
  { n: '', k: 'sofaBack', lvl: 'main', b: [11.1, 11.22, 1.25, 1.85, M + 0.8, M + 1.4] },
  { n: 'Watch seat, raised', k: 'seat', lvl: 'main', b: [10.1, 11.2, -2.1, -1.4, M + 0.3, M + 0.75], lab: 1 },
  { n: '', k: 'locker', lvl: 'main', b: [10.1, 11.2, -2.1, -1.4, M, M + 0.3] },
  { n: '', k: 'sofaBack', lvl: 'main', b: [11.1, 11.22, -2.1, -1.4, M + 0.75, M + 1.3] },
  { n: 'Dinette, seats four to six, on a raised platform', k: 'sofa', lvl: 'main', b: [11.45, 13.2, 1.6, 2.1, M + 0.2, M + 0.65], lab: 1 },
  { n: '', k: 'sofa', lvl: 'main', b: [11.45, 11.9, 0.75, 1.6, M + 0.2, M + 0.65] },
  { n: '', k: 'sofa', lvl: 'main', b: [12.75, 13.2, 0.75, 1.6, M + 0.2, M + 0.65] },
  { n: '', k: 'stair', lvl: 'main', b: [11.45, 13.2, 0.55, 2.1, M, M + 0.2] },
  { n: '', k: 'table', lvl: 'main', b: [12.0, 12.65, 0.6, 1.5, M + 0.9, M + 0.95] },
  { n: '', k: 'leg', lvl: 'main', b: [12.27, 12.38, 1.0, 1.1, M + 0.2, M + 0.9] },
  { n: 'Galley', k: 'counter', lvl: 'main', b: [11.5, 13.22, -2.12, -1.5, M, M + 0.9], lab: 1 },
  { n: '', k: 'hob', lvl: 'main', b: [12.1, 12.6, -2.02, -1.6, M + 0.9, M + 0.915] },
  { n: '', k: 'sink', lvl: 'main', b: [12.75, 13.1, -2.0, -1.62, M + 0.9, M + 0.915] },
  { n: '', k: 'hob', lvl: 'main', b: [12.12, 12.58, -1.5, -1.485, M + 0.25, M + 0.8] },
  { n: '', k: 'sink', lvl: 'main', b: [12.9, 12.94, -1.98, -1.94, M + 0.915, M + 1.15] },
  { n: '', k: 'screen', lvl: 'main', b: [10.03, 10.06, 1.1, 1.22, M + 1.08, M + 1.28] },
  { n: 'Galley island', k: 'counter', lvl: 'main', b: [11.7, 12.9, -0.95, -0.5, M, M + 0.9] },
  { n: 'Fridge and freezer', k: 'locker', lvl: 'main', b: [11.5, 11.95, -2.12, -1.5, M + 0.9, M + 1.5] },

  // ---- below the saloon sole: the heavy things, low and central
  { n: 'Engine 110 hp', k: 'engine', lvl: 'tech', b: [11.9, 12.9, -0.35, 0.35, -0.38, 0.4], lab: 1 },
  { n: 'Fuel 2 × 400 L', k: 'tank', lvl: 'tech', b: [10.3, 11.6, -1.25, -0.45, -0.3, 0.3], lab: 1 },
  { n: '', k: 'tank', lvl: 'tech', b: [10.3, 11.6, 0.45, 1.25, -0.3, 0.3] },
  { n: 'Water 2 × 400 L', k: 'water', lvl: 'tech', b: [10.0, 10.9, -0.4, 0.4, -0.42, 0.25], lab: 1 },
  { n: 'Lithium bank 30 kWh', k: 'battery', lvl: 'tech', b: [11.2, 11.8, -0.3, 0.3, -0.4, 0.05], lab: 1 },
  { n: 'Watermaker, heat pump', k: 'techbox', lvl: 'tech', b: [12.0, 13.1, 1.0, 1.7, -0.05, 0.4], lab: 1 },

  // ---- cockpit
  { n: 'Cockpit sofa and table', k: 'sofa', lvl: 'main', b: [13.45, 15.2, -2.0, -1.4, M, M + 0.45], lab: 1, out: 1 },
  { n: '', k: 'sofa', lvl: 'main', b: [13.45, 13.95, -1.4, -0.6, M, M + 0.45], out: 1 },
  { n: '', k: 'table', lvl: 'main', b: [14.15, 15.0, -1.3, -0.65, M + 0.68, M + 0.72], out: 1 },
  { n: '', k: 'leg', lvl: 'main', b: [14.52, 14.62, -1.02, -0.92, M, M + 0.68], out: 1 },
  { n: 'Watch bench', k: 'sofa', lvl: 'main', b: [13.45, 15.2, 1.4, 2.0, M, M + 0.45], lab: 1, out: 1 },

  // ---- under the cockpit
  { n: 'Locker for a rolled tender, boards and toys', k: 'tech', lvl: 'tech', b: [13.5, 16.6, -2.0, -0.4, -0.05, 0.02], lab: 1 },
  { n: 'Workshop and lazarette', k: 'tech', lvl: 'tech', b: [13.5, 16.6, 0.4, 2.0, -0.05, 0.02], lab: 1 },
  { n: 'Watertight rudder stock box', k: 'techbox', lvl: 'tech', b: [16.05, 16.6, 1.3, 1.8, 0.0, 0.55], lab: 1 },
  { n: 'Watertight rudder stock box', k: 'techbox', lvl: 'tech', b: [16.05, 16.6, -1.8, -1.3, 0.0, 0.55], lab: 1 },
];

export const KIND = {
  bed: { c: 0xf2efe8, plan: '#e9e4d8' }, pillow: { c: 0xffffff }, cot: { c: 0x9aa7b0, plan: '#b9c4cc' },
  sofa: { c: 0xc9b79c, plan: '#d8c9b2' }, sofaBack: { c: 0xc9b79c }, seat: { c: 0x3c4750, plan: '#6d7a84' },
  table: { c: 0xb98a5e, plan: '#c9a27a' }, leg: { c: 0x8a8f94 }, counter: { c: 0xd9d4ca, plan: '#cfc8ba' },
  locker: { c: 0xb98a5e, plan: '#c9a27a' }, wall: { c: 0xe8e4dc }, bulkhead: { c: 0xe8e4dc },
  head: { c: 0xdfe7ea, plan: '#dbe6ea' }, wc: { c: 0xffffff }, glass: { c: 0x9fc4d0, t: 0.35 },
  trunk: { c: 0x8f979d, plan: '#9aa3a9' }, stair: { c: 0xb98a5e, plan: '#c9a27a' }, screen: { c: 0x12202b },
  hob: { c: 0x1b1d1f }, sink: { c: 0x9ba3a8 }, engine: { c: 0x5b666e, plan: '#8b969d' },
  tank: { c: 0x7a6a4f, plan: '#b6a688' }, water: { c: 0x5e8fa8, plan: '#a9c7d6' }, battery: { c: 0x2f7d5b, plan: '#9cc7b3' },
  techbox: { c: 0x6f7a82, plan: '#aab3b9' }, tech: { c: 0x8f979d, plan: '#c5ccd1' },
};
