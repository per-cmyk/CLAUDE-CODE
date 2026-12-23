// Page wiring: viewer controls, comparison tables, charts and 2D plans.
import { createViewer, AREAS } from './viewer.js';
import { makeVariant } from '../core/hull.js';
import { ITEMS, KIND, STATIONS, LEVEL } from './layout.js';

const R = await (await fetch('./data/results.json')).json();
const $ = (id) => document.getElementById(id);
const CASE = Object.fromEntries(R.cases.map((c) => [c.id, c]));
const HULLS = ['fine', 'semi', 'scow', 'slim'];
const FIRST = R.cases.filter((c) => !c.label); // first round: bow shapes at the original weight
const TIERS = ['semi', 'w-free', 'w-lean', 'v2', 'v3', 'v2-scow', 'v2-carbon'].map((id) => R.cases.find((c) => c.id === id));
const COLOR = { fine: 'var(--h-fine)', semi: 'var(--h-semi)', scow: 'var(--h-scow)', slim: 'var(--h-slim)', semi2: 'var(--h-semi)', scow2: 'var(--h-scow)' };
const SHORT = { fine: 'Fine bow', semi: 'Semi-scow', scow: 'Full scow', slim: 'Slim semi-scow', 'semi-wb': 'Semi-scow + ballast', 'scow-wb': 'Scow + ballast', 'w-free': 'Free savings', 'w-lean': 'Lean aluminium', v2: 'Second iteration', v3: 'Third iteration', 'v3-dry': 'No water ballast', 'v3-bulb': 'No ballast, heavier bulb', 'v2-scow': 'Scow bow', 'v2-carbon': 'Carbon hull', semi2: 'Current boat', scow2: 'Scow bow version' };
const TNAME = { semi: 'As first drawn', 'w-free': 'Free savings', 'w-lean': 'Lean aluminium', v2: 'Second iteration', v3: 'Third iteration', 'v2-scow': 'Second iteration, scow bow', 'v2-carbon': 'Carbon hull' };
const fmt = (n, d = 0) => n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const semi = CASE.semi, v2 = CASE.v2, v3 = CASE.v3, dry = CASE['v3-dry'], hb = CASE['v3-bulb'];
const iT = (tws) => R.tws.indexOf(tws), iA = (twa) => R.twa.indexOf(twa);
const spd = (c, tws, twa) => { const p = c.polar[iT(tws)][iA(twa)]; return p ? p[0] : null; };
const run = (c, tws, twa) => c.dayRuns.find((d) => d.tws === tws && d.twa === twa);

// ---------- header figures
const r20 = run(v3, 20, 140);
const reachAt = (c, tws) => c.reach.find((x) => x.tws === tws);
const costOf = (c) => c.saved.reduce((a, m) => a + m.cost, 0) + (c.waterBallast ? 45 : 0) + (c.tall ? 25 : 0);
const BASE_COST = 3083;
$('figs').innerHTML = [
  ['17.9 m', 'length overall (58.7 ft)'], ['5.6 m', 'beam'], ['1.95 – 3.9 m', 'draft, keel up – down'],
  [fmt(v3.light / 1000, 1) + ' t', 'light ship'], [R.tall.main + R.tall.j2 + ' m²', 'upwind sail'],
  [fmt(reachAt(v3, 18).v, 1) + ' kn', 'reaching in 18 kn wind'], [fmt(v3.vmg[iT(16)].up.vmg, 1) + ' kn', 'upwind VMG in 16 kn'], ['≈ €' + fmt((BASE_COST + costOf(v3)) / 1000, 2) + 'M', 'build estimate, ex VAT'],
].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');

// ---------- 3D viewer
const viewer = createViewer($('stage'), $('labels'));
window.viewer = viewer;
function seg(id, items, on, cur) {
  const el = $(id);
  if (items) el.innerHTML = items.map(([v, t]) => `<button data-v="${v}">${esc(t)}</button>`).join('');
  const set = (v) => el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); on(b.dataset.v); });
  if (cur !== undefined) set(cur);
  return set;
}
const VH = ['semi2', 'scow2', ...HULLS];
viewer.setVariant('semi2');
const setHullBtn = seg('c-hull', VH.map((k) => [k, SHORT[k]]), (v) => viewer.setVariant(v), 'semi2');
const setArea = seg('c-area', Object.entries(AREAS).map(([k, a]) => [k, a.name]), (v) => { viewer.setArea(v); setMode('none'); });
const setMode = seg('c-mode', null, (v) => { viewer.setMode(v); setArea('none'); if (v === 'interior') { viewer.setView('inside'); } });
seg('c-view', null, (v) => { viewer.setView(v); });
for (const [id, key] of [['t-sails', 'sails'], ['t-keel', 'keelUp'], ['t-labels', 'labels']]) {
  $(id).addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); viewer.setOption(key, on); });
}

// ---------- verdict: the third-round questions
const pct = (a, b) => (a / b - 1) * 100;
const sgn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const up16 = (c) => c.vmg[iT(16)].up.vmg;
const upv = (c, t) => c.vmg[iT(t)].up.vmg;
const FB = Object.fromEntries(R.fleet.boats.map((b) => [b.id, b]));
const COST3 = BASE_COST + costOf(v3);
const HV = (c) => c.saved.find((m) => m.id === 'hvac'), ADDS = v3.saved.filter((m) => m.id === 'add');
const ADDKG = HV(v2).kg - HV(v3).kg - ADDS.reduce((a, m) => a + m.kg, 0), ADDCOST = HV(v3).cost - HV(v2).cost + ADDS.reduce((a, m) => a + m.cost, 0);
$('verdict').innerHTML = [
  `<b>Upwind she sits with the fastest cruisers of her length.</b> ${upv(v3, 16).toFixed(1)} knots VMG in 16 knots of wind is level with a Pogo 50 and a Swan 65, about ${fmt(pct(upv(v3, 16), FB.swan58.measured.vmg[16]))}% better than a Swan 58’s rating certificate, and well over a knot better than the Garcia-type aluminium explorers at around 5. Below 10 knots of wind the Swans are quicker to windward than she is.`,
  `<b>Dropping the water ballast costs about ${Math.abs(pct(upv(dry, 16), upv(v3, 16))).toFixed(0)}% upwind and on a power reach above 14 knots of wind, and nothing in light air or downwind.</b> VMG in 16 knots falls from ${upv(v3, 16).toFixed(2)} to ${upv(dry, 16).toFixed(2)}. It saves €45k and ${fmt(v3.light - dry.light)} kg. I would build the tanks into the hull and decide on the plumbing later.`,
  `<b>Heating and air conditioning are back in</b> as reverse-cycle heat pumps on the 48 V battery bank plus diesel hydronic heating. The system weighs 200 kg and costs about €${v3.saved.find((m) => m.id === 'hvac').cost - v2.saved.find((m) => m.id === 'hvac').cost}k more than the second iteration, which had no cooling. No generator is needed.`,
  `<b>With the budget opened up she is about €${fmt(COST3 / 1000, 2)}M ex VAT</b>, €${fmt(costOf(v3) - costOf(v2))}k over the second iteration. That buys the climate system, every safety item on the list and the heated windscreen, ${fmt(ADDKG)} kg in all, and four further weight savings that take ${fmt(ADDKG - (v3.light - v2.light) / 1.04)} kg back out. Light ship is ${fmt(v3.light / 1000, 1)} t, ${fmt(Math.abs(v3.light - v2.light))} kg ${v3.light > v2.light ? 'heavier' : 'lighter'} than the second iteration.`,
  '<b>The forward-facing windows are worth it</b>, and more than any other single item they are what makes the deck saloon a watch station. About €32k and 55 kg for heated laminated glass, wipers and an eyebrow. The details that matter are below.',
  '<b>All the safety items are now in:</b> the deck structures, plus a watertight saloon door with a 300 mm sill, break-away rudder tips with watertight boxes round the stocks, a recovery ladder and lifting point, a transom liferaft locker, deck lighting and non-slip. They are in the weights, the budget and the 3D model.',
  '<b>The anchor chain lives at the foot of the mast</b>, not in the bow: about 170 kg moved 5.6 m aft. The stowage and ground-tackle section sets out what goes where.',
  '<b>From the Swans she takes the clean deck and sailing systems; from Garcia and Boréal the inside watch, the watertight bulkheads and the granny bars,</b> and now also the watertight door, the chain locker by the mast and the protected rudders. She leaves out the Swan’s tender garage and the explorers’ weight. The table below goes through each.',
].map((t) => `<li>${t}</li>`).join('');

// ---------- pictures and film
$('hd').innerHTML = [['saloon', 'Deck saloon looking forward: nav station to starboard, watch seat to port, the stair down to the cabins between them'],
  ['saloon-aft', 'Deck saloon looking aft to the cockpit: dinette to starboard, galley to port'], ['nav', 'Nav station and the view over the bow'], ['galley', 'Galley'],
  ['owner', 'Owner’s suite'], ['owner-aft', 'Owner’s suite looking aft: sofa, wardrobe, door to the head'], ['guest', 'Guest cabin, upper berths folded down'], ['crew', 'Crew cabin from its door: berth with the fold-away upper, own head to the left'],
  ['cockpit', 'Cockpit under the hardtop, from the starboard wheel, looking into the saloon'], ['ext-bow', 'From off the bow'], ['ext-stern', 'From the quarter'], ['ext-deck', 'From the masthead: solar on the hardtop, flush hatches, the rails and granny bars']]
  .map(([k, t]) => `<figure><img src="./renders/hd/${k}.jpg" alt="${esc(t)}" loading="lazy" width="1600" height="1000"><figcaption>${esc(t)}</figcaption></figure>`).join('');

// ---------- fleet comparison
{
  const me = { name: 'GARM 58, this study', kind: 'Aluminium deck saloon, water ballast', hull: 17.9, disp: v3.light, saD: v3.ratios.saD, up: Object.fromEntries([8, 12, 16, 20].map((t) => [t, v3.vmg[iT(t)].up])), reach18: reachAt(v3, 18).v, me: 1 };
  const boats = [me, ...R.fleet.boats].sort((a, b) => b.up[16].vmg - a.up[16].vmg);
  const meas = (b) => { if (!b.measured) return null; const k = Object.keys(b.measured.vmg).map(Number).sort((x, y) => Math.abs(x - 16) - Math.abs(y - 16))[0]; return [k, b.measured.vmg[k]]; };
  const W = 640, rh = 30, l = 170, H = boats.length * rh + 44, X = (v) => l + (v - 3) / 4.5 * (W - l - 16);
  let g = '';
  for (const v of [3, 4, 5, 6, 7]) g += `<line x1="${X(v)}" x2="${X(v)}" y1="4" y2="${H - 38}" stroke="var(--line)"/><text x="${X(v)}" y="${H - 22}" text-anchor="middle">${v}</text>`;
  g += `<text x="${(l + W) / 2}" y="${H - 3}" text-anchor="middle">Upwind VMG in 16 kn of wind, knots</text>`;
  boats.forEach((b, i) => {
    const y = 8 + i * rh, m = meas(b);
    g += `<text x="${l - 8}" y="${y + 13}" text-anchor="end" style="${b.me ? 'font-weight:700;fill:var(--ink)' : ''}">${esc(b.name)}</text><rect x="${X(3)}" y="${y}" width="${X(b.up[16].vmg) - X(3)}" height="16" rx="2" fill="${b.me ? 'var(--accent)' : 'var(--s3)'}" fill-opacity="${b.me ? 1 : 0.55}"><title>${esc(b.name)}: ${b.up[16].vmg.toFixed(2)} kn in this model</title></rect>`;
    if (m) g += `<path d="M${X(m[1])} ${y - 3}l6 11l-6 11l-6 -11z" fill="var(--ink)"><title>${esc(b.name)}, published: ${m[1]} kn at ${m[0]} kn of wind. ${esc(b.measured.source)}</title></path>`;
  });
  $('fleetchart').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Upwind VMG at 16 knots against reference yachts">${g}</svg>`;
  $('fleet').innerHTML = '<thead><tr><th>Boat</th><th>Hull, m</th><th>Light, t</th><th>SA/D</th><th>VMG 8 kn</th><th>12 kn</th><th>16 kn</th><th>20 kn</th><th>Speed and angle at 16 kn</th><th>Published</th><th>Reach in 18 kn</th></tr></thead><tbody>' + boats.map((b) => {
    const m = b.measured ? Object.entries(b.measured.vmg).filter(([k]) => [12, 15, 16, 20].includes(+k)).map(([k, v]) => `${v} at ${k} kn`).join(', ') : '–';
    return `<tr${b.me ? ' style="font-weight:700"' : ''}><td>${esc(b.name)}<br><span class="note" style="font-weight:400">${esc(b.kind)}</span></td><td>${b.hull.toFixed(1)}</td><td>${fmt(b.disp / 1000, 1)}</td><td>${fmt(b.saD, 1)}</td>${[8, 12, 16, 20].map((t) => `<td>${b.up[t].vmg.toFixed(2)}</td>`).join('')}<td>${b.up[16].v.toFixed(1)} kn at ${b.up[16].twa}°</td><td title="${b.measured ? esc(b.measured.source) : ''}">${m}</td><td>${b.reach18.toFixed(1)}</td></tr>`;
  }).join('') + '</tbody>';
}

// ---------- water ballast: with, without, heavier bulb
{
  const cs = [v3, dry, hb], nm = ['With water ballast', 'Without', 'Without, +800 kg bulb'];
  const d = (f, dg = 2) => (c, i) => f(c).toFixed(dg) + (i ? ` <span class="note">${sgn(pct(f(c), f(v3)))}%</span>` : '');
  const rw = [
    ['Light ship, kg', (c) => fmt(c.light)], ['Cost against the boat as drawn', (c, i) => ['–', '−€45k', '−€40k'][i]],
    ['Righting moment at 20°, kNm', (c) => fmt(c.ratios.rm20)], ['Vanishing stability', (c) => c.avs + '°'],
    ['Upwind VMG in 8 kn', d((c) => upv(c, 8))], ['Upwind VMG in 12 kn', d((c) => upv(c, 12))], ['Upwind VMG in 16 kn', d((c) => upv(c, 16))], ['Upwind VMG in 20 kn', d((c) => upv(c, 20))], ['Upwind VMG in 25 kn', d((c) => upv(c, 25))],
    ['Reach in 18 kn of wind', d((c) => reachAt(c, 18).v, 1)], ['Reach in 22 kn', d((c) => reachAt(c, 22).v, 1)], ['Reach in 25 kn', d((c) => reachAt(c, 25).v, 1)],
    ['Trades, 20 kn at 140°', d((c) => spd(c, 20, 140), 1)], ['Planes from, kn of wind', (c) => c.onset],
  ];
  $('wb').innerHTML = `<thead><tr><th></th>${nm.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody>` + rw.map(([n, f]) => `<tr><td>${n}</td>${cs.map((c, i) => `<td>${f(c, i)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  const h = (v) => 1000 / v;
  $('wbtext').innerHTML = `<p><b>What you lose.</b> About ${Math.abs(pct(upv(dry, 16), upv(v3, 16))).toFixed(0)}% of upwind VMG from 14 knots of wind up, and ${Math.abs(pct(reachAt(dry, 22).v, reachAt(v3, 22).v)).toFixed(0)}–${Math.abs(pct(reachAt(dry, 25).v, reachAt(v3, 25).v)).toFixed(0)}% on a pressed reach in 20 knots and more. On a 1,000-mile beat in 16 knots that is ${fmt(h(upv(dry, 16)) - h(upv(v3, 16)))} hours in six days. In light air and from 130° aft there is no difference, because the tanks are empty there anyway.</p>
    <p><b>What you gain.</b> €45k, ${fmt(v3.light - dry.light)} kg, two fewer through-hulls and one less thing to manage before each tack. The tanks also take 1.6 m³ a side out of the lockers outboard of the guest and crew cabins.</p>
    <p><b>The heavier bulb is a poor substitute.</b> It gets back half to three quarters of the loss in 16–20 knots, but you carry the 800 kg everywhere, so she is slower in light air, off the wind and, on these numbers, once reefed in 25 knots. Its real merit is ${hb.avs - v3.avs}° more vanishing stability.</p>
    <p><b>My recommendation:</b> keep it. For a fast cruiser the test is whether the system earns its weight, and 3% to windward for 1% of the boat’s weight does. If you want to defer the decision, have the yard weld the tank boundaries in during the hull build, which I would put at under €10k, and fit valves and transfer pipe later. A third option to price is the Bestevaer approach of larger tanks (2,000 L a side) with a lighter bulb.</p>`;
}

// ---------- smart solutions at the higher budget
{
  const old = (m) => (m.id === 'add' ? null : v2.saved.find((x) => x.id === m.id)) || { kg: 0, cost: 0 };
  const extra = v3.saved.filter((m) => old(m).kg !== m.kg);
  const row = (a, n, kg, cost) => `<tr><td><b>${esc(a)}</b>${n ? `<br><span class="note">${esc(n)}</span>` : ''}</td><td>${kg > 0 ? '+' : kg < 0 ? '−' : ''}${fmt(Math.abs(kg))}</td><td>${cost < 0 ? '−' : '+'}€${Math.abs(cost)}k</td></tr>`;
  let k = 0, c = 0;
  $('smart').innerHTML = '<thead><tr><th>Change from the second iteration</th><th>Weight, kg</th><th>Cost</th></tr></thead><tbody>' + extra.map((m) => {
    const dk = old(m).kg - m.kg, dc = m.cost - old(m).cost; k += dk; c += dc;
    return row(m.to, m.note, dk, dc);
  }).join('') + `<tr class="sum"><td>Net</td><td>${k > 0 ? '+' : '−'}${fmt(Math.abs(k))}</td><td>+€${c}k</td></tr></tbody>`;
}

// ---------- hull cards
function planform(key) {
  const h = makeVariant(key), N = 60, W = 260, s = W / h.L, H = 96, cy = H / 2;
  const side = (f, sg) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return `${((1 - u) * W).toFixed(1)},${(cy + sg * f(u) * s).toFixed(1)}`; });
  const loop = (f) => side(f, -1).concat(side(f, 1).reverse()).join(' ');
  return `<svg viewBox="-2 0 ${W + 4} ${H}" role="img" aria-label="${esc(SHORT[key])} deck outline">
    <polygon points="${loop(h.sheerHalf)}" fill="${COLOR[key]}" fill-opacity="0.14" stroke="${COLOR[key]}" stroke-width="1.6"/>
    <polygon points="${loop(h.chineHalf)}" fill="none" stroke="${COLOR[key]}" stroke-width="1" stroke-dasharray="4 3"/></svg>`;
}
$('hulls').innerHTML = HULLS.map((k) => {
  const c = CASE[k];
  return `<div class="hull" style="--c:${COLOR[k]}"><h3>${esc(SHORT[k])}${k === 'semi' ? '<span class="pick">CHOSEN</span>' : ''}</h3>${planform(k)}<p>${esc(c.blurb)}</p></div>`;
}).join('');

// ---------- comparison table
const rows = [
  ['Light ship, kg', (c) => c.light, 0, 'min'],
  ['Sailing displacement, kg', (c) => c.sailing, 0, 'min'],
  ['Waterline length, m', (c) => c.ratios.lwl, 2, 'max'],
  ['Bow entry half-angle, °', (c) => c.ratios.entryDeg, 0, null],
  ['Wetted surface, m²', (c) => c.ratios.wsa, 1, 'min'],
  ['Righting moment at 20°, kNm', (c) => c.ratios.rm20, 0, 'max'],
  ['Bow-down trim at 20° heel, °', (c) => -c.hydro.find((h) => h.heel === 20).trim, 2, 'min'],
  ['Sail area / displacement', (c) => c.ratios.saD, 1, 'max'],
  ['Upwind VMG in 10 kn, kn', (c) => c.vmg[iT(10)].up.vmg, 2, 'max'],
  ['Upwind VMG in 16 kn, kn', up16, 2, 'max'],
  ['Upwind VMG in 25 kn, kn', (c) => c.vmg[iT(25)].up.vmg, 2, 'max'],
  ['Reach, 20 kn at 110°, kn', (c) => spd(c, 20, 110), 1, 'max'],
  ['Reach, 25 kn at 120°, kn', (c) => spd(c, 25, 120), 1, 'max'],
  ['Trades, 20 kn at 140°, kn', (c) => spd(c, 20, 140), 1, 'max'],
  ['Downwind VMG in 12 kn, kn', (c) => c.vmg[iT(12)].dn.vmg, 2, 'max'],
  ['Realistic day run, 20 kn at 140°, nm', (c) => run(c, 20, 140).comfort24, 0, 'max'],
];
$('cmp').innerHTML = `<thead><tr><th></th>${FIRST.map((c) => `<th>${esc(SHORT[c.id])}</th>`).join('')}</tr></thead><tbody>` + rows.map(([name, f, d, best]) => {
  const v = FIRST.map(f), tgt = best === 'max' ? Math.max(...v) : best === 'min' ? Math.min(...v) : null;
  return `<tr><td>${name}</td>${v.map((x) => `<td class="${tgt !== null && x.toFixed(d) === tgt.toFixed(d) ? 'best' : ''}">${fmt(x, d)}</td>`).join('')}</tr>`;
}).join('') + '</tbody>';

// ---------- small SVG chart helpers
function frame({ W = 640, H = 340, l = 44, r = 16, t = 14, b = 36, x0, x1, y0, y1, xt, yt, xl, yl, xf = (v) => v, yf = (v) => v }) {
  const X = (v) => l + (v - x0) / (x1 - x0) * (W - l - r), Y = (v) => H - b - (v - y0) / (y1 - y0) * (H - t - b);
  let g = '';
  for (const v of yt) g += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${yf(v)}</text>`;
  for (const v of xt) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${H - b}" y2="${H - b + 4}" stroke="var(--muted)"/><text x="${X(v)}" y="${H - b + 17}" text-anchor="middle">${xf(v)}</text>`;
  g += `<text x="${(l + W - r) / 2}" y="${H - 4}" text-anchor="middle">${xl}</text><text x="${l}" y="${t - 3}">${yl}</text>`;
  return { X, Y, g, W, H };
}
const path = (pts, X, Y) => pts.filter((p) => p[1] !== null).map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');

// ---------- delta chart
const DSER = [['fine', COLOR.fine, 0], ['scow', COLOR.scow, 0], ['slim', COLOR.slim, 0], ['semi-wb', COLOR.semi, 1], ['scow-wb', COLOR.scow, 1]];
$('dleg').innerHTML = DSER.map(([id, c, d]) => `<span><i class="${d ? 'dash' : ''}" style="--c:${c}"></i>${esc(SHORT[id])}</span>`).join('');
function drawDelta(tws) {
  const f = frame({ x0: 36, x1: 165, y0: -8, y1: 8, xt: [40, 60, 90, 120, 150], yt: [-8, -4, 0, 4, 8], xl: 'True wind angle', yl: 'Speed vs semi-scow, %', xf: (v) => v + '°', yf: (v) => (v > 0 ? '+' : '') + v });
  let s = f.g + `<line x1="${f.X(36)}" x2="${f.X(165)}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--ink)" stroke-width="1.2"/>`;
  for (const [id, c, d] of DSER) {
    const pts = R.twa.map((a) => { const v = spd(CASE[id], tws, a), b = spd(semi, tws, a); return [a, v && b ? Math.max(-8, Math.min(8, pct(v, b))) : null]; });
    s += `<path d="${path(pts, f.X, f.Y)}" fill="none" stroke="${c}" stroke-width="2.2" ${d ? 'stroke-dasharray="6 4"' : ''} stroke-linejoin="round"/>`;
    for (const p of pts) if (p[1] !== null) s += `<circle cx="${f.X(p[0])}" cy="${f.Y(p[1])}" r="6" fill="transparent"><title>${SHORT[id]}, ${tws} kn at ${p[0]}°: ${sgn(p[1])}% (${spd(CASE[id], tws, p[0]).toFixed(1)} kn)</title></circle>`;
  }
  $('delta').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Speed difference to the semi-scow at ${tws} knots">${s}</svg>`;
}
seg('c-tws', [8, 12, 16, 20, 25].map((t) => [t, t + ' kn']), (v) => drawDelta(+v), 16);
drawDelta(16);

// ---------- polar, speed table, VMG, day runs for one configuration
const PT = [8, 12, 16, 20, 25], PC = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
$('pleg').innerHTML = PT.map((t, i) => `<span><i style="--c:${PC[i]}"></i>${t} kn</span>`).join('');
function drawCase(id) {
  const c = CASE[id], W = 430, H = 560, cx = 40, cy = H / 2, sc = 15.5;
  const P = (v, a) => [cx + v * sc * Math.sin(a * Math.PI / 180), cy - v * sc * Math.cos(a * Math.PI / 180)];
  let s = '';
  for (let v = 4; v <= 16; v += 4) { const r = v * sc; s += `<path d="M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}" fill="none" stroke="var(--line)"/><text x="${cx - 4}" y="${cy + r + 4}" text-anchor="end">${v}</text>`; }
  for (const a of [0, 30, 60, 90, 120, 150, 180]) { const [x, y] = P(17, a), [tx, ty] = P(17.9, a); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/><text x="${tx}" y="${ty + 4}" text-anchor="${a === 0 || a === 180 ? 'middle' : 'start'}">${a}°</text>`; }
  PT.forEach((t, i) => {
    const pts = R.twa.map((a) => [a, spd(c, t, a)]).filter((p) => p[1]);
    s += `<path d="${pts.map((p, j) => { const [x, y] = P(p[1], p[0]); return `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('')}" fill="none" stroke="${PC[i]}" stroke-width="2.4" stroke-linejoin="round"/>`;
    for (const p of pts) { const [x, y] = P(p[1], p[0]); s += `<circle cx="${x}" cy="${y}" r="6" fill="transparent"><title>${t} kn at ${p[0]}°: ${p[1].toFixed(1)} kn</title></circle>`; }
  });
  $('polar').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Polar diagram, ${esc(SHORT[id])}" style="max-width:460px;margin:auto">${s}</svg>`;

  const TW = [6, 8, 10, 12, 16, 18, 20, 25, 30];
  $('speeds').innerHTML = `<thead><tr><th>TWA \\ TWS</th>${TW.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>` + R.twa.map((a) =>
    `<tr><td>${a}°</td>${TW.map((t) => { const p = c.polar[iT(t)][iA(a)]; return p ? `<td title="${esc(p[2])}, heel ${p[1].toFixed(0)}°">${p[0].toFixed(1)}</td>` : '<td title="Not sailable at this angle">–</td>'; }).join('')}</tr>`).join('') + '</tbody>';
  $('vmg').innerHTML = '<thead><tr><th>TWS</th><th>Upwind</th><th>Speed</th><th>VMG</th><th>Heel</th><th>Downwind</th><th>Speed</th><th>VMG</th></tr></thead><tbody>' + c.vmg.filter((v) => TW.includes(v.tws)).map((v) =>
    `<tr><td>${v.tws} kn</td><td title="${esc(v.up.cfg)}">${v.up.twa}°</td><td>${v.up.v.toFixed(2)}</td><td>${v.up.vmg.toFixed(2)}</td><td>${v.up.heel.toFixed(0)}°</td><td title="${esc(v.dn.cfg)}">${v.dn.twa}°</td><td>${v.dn.v.toFixed(2)}</td><td>${v.dn.vmg.toFixed(2)}</td></tr>`).join('') + '</tbody>';
  $('runs').innerHTML = '<thead><tr><th>Condition</th><th>Sails</th><th>Speed, kn</th><th>Polar, nm</th><th>Realistic, nm</th></tr></thead><tbody>' + c.dayRuns.map((d) =>
    `<tr><td>${d.tws} kn at ${d.twa}°</td><td>${esc(d.cfg)}</td><td>${d.v.toFixed(1)}</td><td>${d.polar24}</td><td><b>${d.comfort24}</b></td></tr>`).join('') + '</tbody>';
}
seg('c-case', ['v3', 'v3-dry', 'v3-bulb', 'v2', 'v2-scow', 'v2-carbon', 'w-lean', ...FIRST.map((c) => c.id)].map((id) => [id, id === 'semi' ? 'First draft' : SHORT[id]]), (v) => { drawCase(v); }, 'v3');
drawCase('v3');

// ---------- stability
$('gleg').innerHTML = HULLS.map((k) => `<span><i style="--c:${COLOR[k]}"></i>${esc(SHORT[k])}</span>`).join('');
{
  const f = frame({ x0: 0, x1: 130, y0: -0.6, y1: 1.6, xt: [0, 30, 60, 90, 120], yt: [-0.4, 0, 0.4, 0.8, 1.2, 1.6], xl: 'Heel angle', yl: 'Righting arm GZ, m', xf: (v) => v + '°', yf: (v) => v.toFixed(1) });
  let s = f.g + `<line x1="${f.X(0)}" x2="${f.X(130)}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--ink)" stroke-width="1.2"/>`;
  for (const k of HULLS) s += `<path d="${path(CASE[k].gz.filter((p) => p[0] <= 130), f.X, f.Y)}" fill="none" stroke="${COLOR[k]}" stroke-width="2.2"/>`;
  $('gz').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Righting arm curves for the four hulls">${s}</svg>`;
  const gmax = v3.gz.reduce((a, p) => (p[1] > a[1] ? p : a));
  $('stabtext').innerHTML = `<p class="note">Third iteration, tanks empty. The curves are the first-round hulls.</p><dl class="spec">
    <dt>Maximum righting arm</dt><dd>${gmax[1].toFixed(2)} m at ${gmax[0]}°</dd>
    <dt>Righting moment at 20°</dt><dd>${fmt(v3.ratios.rm20)} kNm with the windward tank full</dd>
    <dt>Vanishing stability</dt><dd>${v3.avs}° (hull and deck only)</dd>
    <dt>Ballast</dt><dd>4,200 kg lead bulb at ${v3.draft} m, ${fmt(v3.ratios.ballastRatio * 100)}% of sailing weight</dd>
    <dt>Water ballast</dt><dd>1,600 L a side, gravity-transferred, dumped off the wind</dd>
    <dt>Keel raised</dt><dd>${R.keel.draftUp} m draft, for harbours and motoring only</dd></dl>
    <p style="margin-top:14px"><b>${v3.avs}° is the number to improve.</b> It counts no buoyancy from the deck saloon, which in a real inversion adds roughly 8–12°, so the true figure is likely 120–125°. That clears ISO category A, but for the Southern Ocean I would want 125°+ proven. Keeping the original 4,700 kg bulb on the lighter boat adds about 3° for 500 kg; a watertight saloon door or 150 mm more freeboard are the other routes.</p>
    <p class="note">The lighter deck and rig lower the centre of gravity, which is why the vanishing angle holds while a third of a tonne comes out of the bulb.</p>`;
}

// ---------- 2D plans
const hull = makeVariant('semi2');
function plan(host, pick, opts = {}) {
  const L = hull.L, hb = 3.0, N = 80, x = (v) => L - v;
  const side = (sg) => Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return `${x(u * L).toFixed(3)},${(sg * hull.sheerHalf(u)).toFixed(3)}`; });
  const outline = side(-1).concat(side(1).reverse()).join(' ');
  const id = 'clip-' + host;
  let s = `<defs><clipPath id="${id}"><polygon points="${outline}"/></clipPath></defs><polygon points="${outline}" fill="var(--plan-sole)" stroke="var(--plan-line)" stroke-width="0.05"/><g clip-path="url(#${id})">`;
  if (opts.fade) s += `<rect x="${x(opts.fade[1])}" y="-3" width="${opts.fade[1] - opts.fade[0]}" height="6" fill="var(--sunk)"/>`;
  const labs = [];
  for (const it of ITEMS.filter(pick)) {
    const [x0, x1, y0, y1] = it.b, k = KIND[it.k] || {};
    const thin = it.k === 'wall' || it.k === 'bulkhead' || it.k === 'glass';
    const dashed = it.lvl === 'tech';
    s += `<rect x="${x(x1)}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${thin ? 'var(--plan-line)' : dashed ? 'none' : (k.plan || '#d5d9dc')}" stroke="var(--plan-line)" stroke-width="${thin ? 0 : 0.025}" ${dashed ? 'stroke-dasharray="0.12 0.08"' : ''}/>`;
    if (it.lab) labs.push([it.n, x((x0 + x1) / 2), (y0 + y1) / 2]);
  }
  for (const st of opts.bulkheads || []) s += `<line x1="${x(st)}" x2="${x(st)}" y1="-3" y2="3" stroke="var(--plan-line)" stroke-width="0.07"/>`;
  if (opts.glazing) {
    // deck saloon glazing: raked windscreen forward, window bands each side, glazed door aft
    const G = 'var(--glass)', hw = (v) => Math.min(2.2, hull.sheerHalf(v / L) - 0.5) * 0.95, w0 = 9.47, w1 = 10.55, eye = [10.95, 1.55];
    s += `<polygon points="${x(eye[0])},${eye[1]} ${x(4.2)},${-2.6} ${x(4.2)},${2.75}" fill="${G}" fill-opacity="0.13"/>`;
    s += `<rect x="${x(w1)}" y="${-hw(w1)}" width="${w1 - w0}" height="${2 * hw(w1)}" fill="${G}" fill-opacity="0.38" stroke="${G}" stroke-width="0.05"/>`;
    for (const m of [-0.68, 0.68]) s += `<line x1="${x(w1)}" x2="${x(w0)}" y1="${m}" y2="${m}" stroke="var(--plan-line)" stroke-width="0.05"/>`;
    for (const sg of [-1, 1]) s += `<polyline points="${Array.from({ length: 12 }, (_, i) => { const v = w1 + (STATIONS.saloonAft - 0.08 - w1) * i / 11; return x(v).toFixed(3) + ',' + (sg * hw(v)).toFixed(3); }).join(' ')}" fill="none" stroke="${G}" stroke-width="0.11"/>`;
    s += `<line x1="${x(STATIONS.saloonAft)}" x2="${x(STATIONS.saloonAft)}" y1="-0.55" y2="0.55" stroke="${G}" stroke-width="0.11"/>`;
    labs.push(['Windscreen: three panes, the forward view from the nav seat', x((w0 + w1) / 2), 0], ['Side windows', x(12.2), -hw(12.2)], ['Side windows', x(12.2), hw(12.2)], ['Glazed door to the cockpit', x(STATIONS.saloonAft), 0], ['Sightline from the nav seat over the bow', x(7), 0.6]);
  }
  s += '</g>';
  // names appear on hover (or tap) instead of sitting on the drawing
  $(host).innerHTML = `<div class="planbox"><svg viewBox="-0.3 ${-hb} ${L + 0.6} ${2 * hb}" role="img" aria-label="Plan view">${s}<circle class="hl" r="0.34" fill="none" stroke="var(--accent)" stroke-width="0.07" visibility="hidden"/></svg><span class="plantip" hidden></span></div><details><summary>List of what is shown</summary><ol>${[...new Set(labs.map(([n]) => n))].map((n) => `<li>${esc(n)}</li>`).join('')}</ol></details>`;
  const box = $(host).querySelector('.planbox'), svg = box.querySelector('svg'), tip = box.querySelector('.plantip'), hl = svg.querySelector('.hl');
  const move = (e) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let best = null, bd = 1.1 * 1.1;
    for (const l of labs) { const d = (l[1] - pt.x) ** 2 + (l[2] - pt.y) ** 2; if (d < bd) { bd = d; best = l; } }
    if (!best) { tip.hidden = true; hl.setAttribute('visibility', 'hidden'); return; }
    const r = box.getBoundingClientRect();
    tip.textContent = best[0]; tip.hidden = false; tip.style.left = Math.min(r.width - 8, Math.max(8, e.clientX - r.left)) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
    hl.setAttribute('cx', best[1]); hl.setAttribute('cy', best[2]); hl.setAttribute('visibility', 'visible');
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; hl.setAttribute('visibility', 'hidden'); });
}
plan('plan-low', (it) => it.lvl === 'low' || (it.lvl === 'tech' && it.b[0] < STATIONS.saloonAft), { bulkheads: [STATIONS.collision, STATIONS.forepeak], fade: [STATIONS.saloonAft, 17.9] });
plan('plan-main', (it) => it.lvl === 'main' || (it.lvl === 'tech' && it.b[0] >= STATIONS.saloonAft), { bulkheads: [STATIONS.saloonFwd, STATIONS.saloonAft], fade: [0, STATIONS.saloonFwd], glazing: true });

// ---------- stowage and ground tackle, a cut along the boat
{
  const L = hull.L, M = LEVEL.main, ramp = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const deck = (v) => hull.sheerZ(v / L) + 0.07, trunk = (v) => deck(v) + (v >= 2.7 && v <= 10.2 ? 0.3 * ramp((v - 2.7) / 1.6) : 0);
  const hh = (v) => 0.3 + 0.9 * Math.pow(Math.min(1, Math.max(0, (v - 9.35) / 1.25)), 0.8);
  const W = 900, H = 230, X = (v) => W - 24 - (v + 1.2) / 19.6 * (W - 48), Y = (z) => H - 40 - (z + 0.75) / 3.9 * (H - 52);
  const line = (pts, st) => `<polyline points="${pts.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" ${st}/>`;
  const seq = (a, b, f, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [v, f(v)]; });
  const box = (x0, x1, z0, z1, st) => `<rect x="${X(x1).toFixed(1)}" y="${Y(z1).toFixed(1)}" width="${(X(x0) - X(x1)).toFixed(1)}" height="${(Y(z0) - Y(z1)).toFixed(1)}" rx="2" ${st}/>`;
  const dot = (n, v, z, c = 'var(--ink)') => `<circle cx="${X(v)}" cy="${Y(z)}" r="9" fill="var(--surface)" stroke="${c}" stroke-width="1.4"/><text x="${X(v)}" y="${Y(z) + 3.6}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${c}">${n}</text>`;
  const hullLine = 'stroke="var(--plan-line)" stroke-width="1.6"', red = 'var(--accent)', stowFill = 'fill="var(--glass)" fill-opacity="0.3" stroke="var(--glass)"', fixed = 'fill="none" stroke="var(--muted)" stroke-dasharray="4 3"';
  let g = `<rect x="0" y="${Y(0)}" width="${W}" height="${H - Y(0)}" fill="var(--glass)" fill-opacity="0.1"/><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--glass)"/>`;
  g += line([[0, deck(0)], ...seq(0.02, L, (v) => hull.keelZ(v / L)), [L, deck(L)]], hullLine) + line(seq(0, L, deck), hullLine) + line(seq(2.7, 9.35, trunk), hullLine);
  g += line([...seq(9.35, 10.6, (v) => deck(v) + hh(v), 8), [13.3, deck(13.3) + 1.2], [13.3, M]], hullLine) + line([[13.3, deck(13.3) + 1.25], [16.3, deck(16.3) + 1.15], [16.3, deck(16.3) + 0.1]], 'stroke="var(--muted)" stroke-width="1.2"');
  g += line([[3, LEVEL.low], [9.9, LEVEL.low], [9.9, M], [L, M]], 'stroke="var(--muted)" stroke-width="1"');
  for (const b of [0.9, 3.0, 6.9, 9.9, 13.3]) g += line([[b, b < 9 ? Math.max(hull.keelZ(b / L), -0.5) : M], [b, trunk(b) - 0.04]], 'stroke="var(--muted)" stroke-width="1"');
  g += line([[6.9, trunk(6.9)], [6.9 + 0.045 * 1.6, trunk(6.9) + 1.6]], 'stroke="var(--plan-line)" stroke-width="5"');
  // stowage
  g += box(0.95, 2.95, 0.35, deck(2) - 0.12, stowFill) + box(13.5, 16.0, 0.05, M - 0.05, stowFill) + box(17.3, 17.86, M, M + 0.34, stowFill) + box(6.98, 7.4, LEVEL.low, 1.5, stowFill);
  // fixed heavy items
  g += box(10.0, 13.1, -0.42, 0.4, fixed) + box(16.05, 16.6, 0, 0.55, fixed) + box(8.5, 9.4, -0.6, 1.55, fixed);
  // ground tackle
  g += line([[-0.6, deck(0) - 0.28], [0.5, deck(0.5) + 0.05], ...seq(0.9, 6.3, (v) => trunk(v) + 0.05, 30)], `stroke="${red}" stroke-width="2.4"`);
  g += `<path d="M${X(-0.45)},${Y(deck(0) - 0.25)} l10,14 l-18,4 z" fill="${red}"/>`;
  g += box(6.3, 6.66, trunk(6.5) + 0.03, trunk(6.5) + 0.24, `fill="${red}"`) + box(6.36, 6.84, LEVEL.low, 1.0, `fill="${red}" fill-opacity="0.25" stroke="${red}"`);
  g += line([[6.55, trunk(6.5)], [6.6, 0.25]], `stroke="${red}" stroke-width="1.6" stroke-dasharray="2 3"`) + box(2.3, 2.9, 0.35, 0.75, `fill="${red}" fill-opacity="0.25" stroke="${red}"`);
  g += line([[L + 0.03, M + 0.05], [L + 0.08, -0.55]], `stroke="${red}" stroke-width="2"`);
  g += dot(1, -0.75, deck(0) + 0.35, red) + dot(2, 3.6, trunk(3.6) + 0.5, red) + dot(3, 6.2, trunk(6.2) + 0.62, red) + dot(4, 6.05, 0.4, red) + dot(5, 2.6, 0.12, red);
  g += dot(6, 1.7, 1.05) + dot(7, 7.2, 0.6) + dot(8, 11.5, 0.0) + dot(9, 14.7, 0.33) + dot(10, 16.32, 0.28) + dot(11, 17.58, M + 0.75) + dot(12, 18.25, 0.25, red);
  $('stow').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Section along the boat showing the anchor, chain run, chain locker and stowage spaces">${g}<text x="${W - 8}" y="${H - 10}" text-anchor="end" font-size="11" fill="var(--muted)">bow</text><text x="8" y="${H - 10}" font-size="11" fill="var(--muted)">stern</text></svg>`;
  const chainKg = 60 * 2.3, moved = chainKg + 32, run = 6.3 - 0.5, fall = trunk(6.5) - LEVEL.low;
  $('stowtext').innerHTML = [
    `<b>1 · Main anchor, 40 kg</b>, a modern concave-fluke type, on a fixed roller under the bowsprit just to port of the stem. It stays in the bow; only the chain moves.`,
    `<b>2 · Chain channel.</b> The chain runs ${fmt(run, 1)} m aft in a covered, flush channel on the foredeck and trunk roof, to port of the hatches. Mud washes off on deck and drains over the side instead of into a locker.`,
    `<b>3 · Windlass, 1.5 kW on 48 V</b>, on the trunk roof beside the mast, forward of the port granny bar. You work it from the most secure spot on the foredeck.`,
    `<b>4 · Chain locker</b> directly below, a sealed aluminium box 0.48 × 0.48 × 1.2 m beside the wardrobe on the mast bulkhead. The chain falls ${fmt(fall, 1)} m, so it stows itself without piling up under the pipe. Its floor is below the waterline, so it drains to its own pump.`,
    `<b>Rode:</b> 60 m of 10 mm high-tensile chain, ${fmt(chainKg)} kg, spliced to 60 m of 18 mm nylon. That is 5:1 scope on chain alone in 10 m of water and 5:1 on the full rode in 22 m. The locker takes 100 m of chain if you prefer all chain; that adds ${fmt(40 * 2.3)} kg, and by the mast it does little harm.`,
    `<b>Why by the mast:</b> chain and windlass are about ${fmt(moved / 10, 0) * 10} kg. In a bow locker they sit 1 m from the stem, the worst place for a boat meant to surf. Here they are ${fmt(6.6 - 1.0, 1)} m further aft and lower. The performance model does not capture pitching, so there is no speed figure for this; the gain is an easier motion and a drier bow.`,
    `<b>5 · Second anchor, 25 kg,</b> with 10 m of chain and 60 m of rope, and a 10 kg aluminium kedge, both low in the sail locker against the bulkhead.`,
    `<b>What it costs:</b> a locker in the owner’s suite the size of a narrow wardrobe, a channel lid on deck to keep clear, and chain noise in the cabin when anchoring. The whole ground-tackle outfit is ${fmt(v3.weights.find((i) => /^Anchors/.test(i[0]))?.[1] ?? 340)} kg in the weights.`,
  ].map((t) => `<li>${t}</li>`).join('');
  $('stowtab').querySelector('tbody').innerHTML = [
    ['6 · Sail locker, forepeak', '≈ 5 m³', 'Gennaker, code sail, storm jib, fenders, mooring lines, second anchor. Deck hatch 0.8 × 0.7 m. Aft of the crash bulkhead, sealed from the owner’s suite.'],
    ['7 · Wet locker', '0.4 × 1.3 × 1.9 m', 'Foul-weather gear, boots, lifejackets and tethers, at the foot of the stair by the crew cabin.'],
    ['8 · Under the saloon sole', 'fixed', 'Engine, 800 L fuel, 800 L water, batteries, watermaker, heat pump. Bilge bins alongside for tins and bottles.'],
    ['9 · Port cockpit locker', '3.1 × 1.6 × 0.5 m', 'Rolled 2.7 m tender, electric outboard, paddleboards. It is 0.5 m high, so it is not a garage for an inflated tender.'],
    ['9 · Starboard lazarette', '3.1 × 1.6 × 0.5 m', 'Workshop, tools, spares, shore-power lead, gas, diving gear.'],
    ['10 · Rudder stock boxes', '2 × 0.15 m³', 'Watertight; steering gear only.'],
    ['11 · Liferaft locker', '0.65 × 0.55 × 0.34 m', 'Eight-person raft in a valise, port transom step.'],
    ['12 · Recovery ladder', '', 'Starboard transom, reaches 0.5 m below the water.'],
    ['Cabins', '≈ 2 m³', 'Under the berths and sofas, wardrobes in each cabin, galley lockers and the fridge column.'],
  ].map((r) => `<tr><td style="text-align:left"><b>${r[0]}</b></td><td>${r[1]}</td><td style="text-align:left;white-space:normal">${r[2]}</td></tr>`).join('');
  const sk = ADDS.filter((m) => !/windscreen/i.test(m.to));
  $('safenote').textContent = `All deck and safety items together: ${fmt(-sk.reduce((a, m) => a + m.kg, 0))} kg and about €${fmt(sk.reduce((a, m) => a + m.cost, 0))}k, both in the weight table and the budget.`;
}

// ---------- sightline section through the nav seat
{
  const L = hull.L, ramp = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const deck = (v) => hull.sheerZ(v / L) + 0.07, hh = (v) => 0.3 + 0.9 * Math.pow(Math.min(1, Math.max(0, (v - 9.35) / 1.25)), 0.8);
  const trunk = (v) => deck(v) + (v >= 2.7 && v <= 10.2 ? 0.3 * ramp((v - 2.7) / 1.6) : 0);
  const xAt = (g) => 9.35 + 1.25 * Math.pow((g - 0.3) / 0.9, 1.25), sill = [xAt(0.3 + 0.02), 0], top = [xAt(1.08), 0];
  sill[1] = deck(sill[0]) + 0.34; top[1] = deck(top[0]) + 1.08;
  const M = LEVEL.main, ex = 10.95, eyes = { old: M + 0.48 + 0.78, pilot: M + 0.8 + 0.78, stand: M + 1.65 };
  // highest solid thing ahead of an eye: sill, trunk roof, foredeck, stem
  const limit = (ez) => { let w = -9, wx = 0; for (let v = 0; v <= sill[0]; v += 0.05) { const z = v > sill[0] - 0.06 ? sill[1] : trunk(v), a = (z - ez) / (ex - v); if (a > w) { w = a; wx = v; } } return { a: w, x: wx, ahead: w < 0 ? ez / -w - ex : null }; };
  const lp = limit(eyes.pilot), ls = limit(eyes.stand), lo = limit(eyes.old), lr = limit(eyes.pilot + 0.25), what = (l) => (l.x < 0.3 ? 'bow' : 'trunk roof by the mast');
  const W = 900, H = 250, X = (v) => W - 30 - (v + 2.5) / 16.5 * (W - 60), Y = (z) => H - 36 - (z + 0.5) / 3.6 * (H - 50);
  const line = (pts, st) => `<polyline points="${pts.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" ${st}/>`;
  const seq = (a, b, f, n = 50) => Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [v, f(v)]; });
  const ray = (ez, a, c, dash) => { const x1 = -2.3; return `<line x1="${X(ex)}" y1="${Y(ez)}" x2="${X(x1)}" y2="${Y(ez + a * (ex - x1))}" stroke="${c}" stroke-width="1.6" ${dash ? 'stroke-dasharray="5 4"' : ''}/>`; };
  let g = `<rect x="0" y="${Y(0)}" width="${W}" height="${H - Y(0)}" fill="var(--glass)" fill-opacity="0.12"/><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--glass)"/>`;
  g += line([[0, 0], ...seq(0, 13.6, deck)], 'stroke="var(--plan-line)" stroke-width="1.6"') + line(seq(2.7, sill[0], trunk), 'stroke="var(--plan-line)" stroke-width="1.6"');
  g += line([[sill[0], sill[1]], ...seq(sill[0], top[0], (v) => deck(v) + hh(v), 8).slice(1)], 'stroke="var(--glass)" stroke-width="5" stroke-linecap="round"');
  g += line([...seq(top[0], 10.6, (v) => deck(v) + hh(v), 6), [13.3, deck(13.3) + 1.2], [13.3, M]], 'stroke="var(--plan-line)" stroke-width="1.6"');
  g += line([[3, LEVEL.low], [9.9, LEVEL.low], [9.9, M], [13.6, M]], 'stroke="var(--muted)" stroke-width="1.2"') + line([[9.9, M], [9.9, trunk(9.9) - 0.05]], 'stroke="var(--muted)" stroke-width="1.2"');
  g += `<rect x="${X(10.6)}" y="${Y(M + 1.05)}" width="${X(10.05) - X(10.6)}" height="${Y(M) - Y(M + 1.05)}" fill="var(--s3)" fill-opacity="0.35"/><rect x="${X(11.2)}" y="${Y(M + 0.8)}" width="${X(10.75) - X(11.2)}" height="${Y(M) - Y(M + 0.8)}" fill="var(--s3)" fill-opacity="0.6"/>`;
  g += ray(eyes.pilot, lp.a, 'var(--accent)') + ray(eyes.stand, ls.a, 'var(--muted)', 1) + ray(eyes.old, lo.a, 'var(--muted)', 1);
  for (const [k, c] of [['pilot', 'var(--accent)'], ['stand', 'var(--muted)'], ['old', 'var(--muted)']]) g += `<circle cx="${X(k === 'stand' ? ex + 0.25 : ex)}" cy="${Y(eyes[k])}" r="4" fill="${c}"/>`;
  g += `<text x="${X(ex) + 8}" y="${Y(eyes.pilot) + 4}" text-anchor="end" transform="translate(-16 0)"></text><text x="${X(11.5)}" y="${Y(eyes.pilot) - 2}" text-anchor="end">pilot seat</text><text x="${X(11.5)}" y="${Y(eyes.stand) - 10}" text-anchor="end">standing</text><text x="${X(11.5)}" y="${Y(eyes.old) + 12}" text-anchor="end">seat as first drawn</text>`;
  g += `<text x="${X(9.2)}" y="${Y(top[1]) - 8}" text-anchor="middle" style="fill:var(--glass);font-weight:700">windscreen</text><text x="${X(6)}" y="${Y(trunk(6)) + 22}" text-anchor="middle">trunk roof over the cabins</text><text x="${X(0.4)}" y="${Y(deck(0)) - 8}">bow</text><text x="${X(6.5)}" y="${Y(LEVEL.low) - 6}" text-anchor="middle">cabin sole</text><text x="${X(12.4)}" y="${Y(M) - 6}" text-anchor="middle">saloon sole</text>`;
  $('sight').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Section through the nav seat showing sightlines over the bow">${g}</svg>`;
  const cm = (v) => fmt(v * 100);
  $('sighttext').innerHTML = `<li><b>The seat as first drawn could not see out.</b> Its eye was ${cm(eyes.old - M)} cm above the saloon sole and the windscreen sill is at ${cm(sill[1] - M)} cm, because the roof of the cabin trunk runs into the front of the saloon at that height. From that seat the view forward was a veneer wall, which is what the pictures showed.</li>
    <li><b>Now a raised pilot seat:</b> seat at 80 cm with a footrest, desk at 105 cm, eye ${cm(eyes.pilot - M)} cm above the sole. It looks over the sill, through ${cm(top[1] - sill[1])} cm of glass, and the sightline skims the ${what(lp)} to meet the water about ${fmt(lp.ahead)} m ahead of the bow, which is ${fmt(lp.ahead / 17.9, 1)} boat lengths. Standing, it is ${fmt(ls.ahead)} m, limited by the ${what(ls)}.</li>
    <li><b>That is workable but not good.</b> The horizon and everything beyond that distance are in view, so it serves for a watch at sea; for pots, logs and close quarters you would still stand up or go outside. The bow is ${fmt(deck(0), 1)} m above the water and the trunk roof is higher still, so a low seat cannot do better.</li>
    <li><b>The side windows now start lower</b>, 28 cm above the deck, and the dinette sits on a 20 cm platform, so people at the table see the sea and not the window frame.</li>
    <li><b>The better fix, and my recommendation for the next round,</b> is raising the whole saloon sole by 25 cm. The pilot seat then sees the water ${fmt(lr.ahead)} m ahead of the bow (${fmt(lr.ahead / 17.9, 1)} boat lengths), everyone at the table sees out without platforms, and the engine space gains height. The price is standing headroom falling from 2.10 m to about 1.85 m unless the house grows, which adds windage. Trimming the trunk roof by the mast is the other lever.</li>`;
}

$('berths').innerHTML = [
  ['Owner', 'Forward suite across the full beam: 2.05 × 1.8 m island berth, sofa, desk, wardrobe, own head with separate shower. 3.9 m long, the largest space in the boat.'],
  ['Guests', 'Port cabin with two lower berths and two fold-down uppers. Uppers folded, it is a twin with a sofa back; down, it sleeps four. Shares the day head opposite.'],
  ['Crew', 'Starboard cabin with its own head and shower, a 2.0 m berth and a second that folds against the hull for a chef or extra hand. Its door opens at the foot of the saloon stair, so the captain reaches the deck without passing a guest.'],
  ['On watch', 'Forward-facing nav station to starboard with a raised pilot seat that sees over the bow through the windscreen, and a raised watch seat to port. A second, lower chart desk was not needed: the saloon sole is already 0.8 m above the cabins.'],
  ['At table', 'Four comfortably and six at a squeeze in the saloon as drawn, six more in the cockpit, both under cover. Moving the nav station to port would give a sofa and table for eight.'],
].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

// ---------- rig
$('rig').innerHTML = [
  ['Mast', 'High-modulus carbon, deck-stepped on the keel-trunk bulkhead, 27.9 m above the water (1.4 m taller than the first draft)'],
  ['Mainsail', `${R.tall.main} m² square-top, three slab reefs, lazy bag (P ${R.tall.P} m, E ${R.tall.E} m)`],
  ['J2', `${R.tall.j2} m² on the forestay, furling`],
  ['Staysail', `${R.tall.staysail} m² on a fixed inner stay, furling; the heavy-weather headsail`],
  ['Code 0', `${R.tall.code0} m², furling, 8–16 kn from 55° to 110°`],
  ['A2 / A4', `${R.tall.a2} m² and ${R.tall.a4} m², top-down furlers`],
  ['Upwind area', `${R.tall.main + R.tall.j2} m², SA/D ${fmt(v3.ratios.saD, 1)}`],
  ['Standing rigging', 'Rod or carbon, three swept spreaders, no backstay, no runners'],
].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

// ---------- weights
{
  const max = Math.max(...v3.weights.map((w) => w[1]));
  const rowsW = v3.weights.map((w) => `<div class="barrow"><span>${esc(w[0])}</span><div class="b"><i style="width:${(w[1] / max * 100).toFixed(1)}%"></i></div><b>${fmt(w[1])} kg</b></div>`).join('');
  const load = v3.load.reduce((a, l) => a + l[1], 0);
  $('weights').innerHTML = rowsW + `<div class="barrow" style="border-top:2px solid var(--ink)"><b>Light ship</b><div></div><b>${fmt(v3.light)} kg</b></div>
    <div class="barrow"><span>${v3.load.map((l) => esc(l[0]).toLowerCase()).join(', ')}</span><div></div><b>${fmt(load)} kg</b></div>
    <div class="barrow"><b>Sailing, as modelled</b><div></div><b>${fmt(v3.sailing)} kg</b></div>
    <div class="barrow" style="border:0"><span>Full tanks and stores for a crossing</span><div></div><b>${fmt(v3.full)} kg</b></div>`;
}

// ---------- budget (thousand euro)
{
  const B = [['Aluminium hull, deck and structure', 430], ['Composite deck saloon, hardtop, glazing', 170], ['Lifting keel, bulb, hydraulics', 180], ['Rudders and steering', 65],
    ['Carbon mast, boom, standing rigging', 250], ['Sails', 120], ['Deck hardware, electric winches, furlers', 160], ['Engine and propulsion', 85],
    ['Electrical, lithium, solar, electronics', 240], ['Plumbing, watermaker, heating and cooling', 120], ['Interior in foam core and veneer', 480], ['Insulation, fairing, paint', 150],
    ['Ground tackle, tender, safety', 55], ['Naval architecture, engineering, certification', 220], ['Yard project management, launch, trials', 130]];
  const sub = B.reduce((a, b) => a + b[1], 0), cont = Math.round(sub * 0.08), max = Math.max(...B.map((b) => b[1]));
  $('budget').innerHTML = B.map((b) => `<div class="barrow"><span>${b[0]}</span><div class="b"><i style="width:${(b[1] / max * 100).toFixed(1)}%"></i></div><b>€${b[1]}k</b></div>`).join('') +
    `<div class="barrow"><span>Contingency 8%</span><div></div><b>€${cont}k</b></div><div class="barrow" style="border-top:2px solid var(--ink)"><b>First draft, ex VAT</b><div></div><b>€${fmt((sub + cont) / 1000, 2)}M</b></div><div class="barrow"><span>Weight-saving measures, net</span><div></div><b>+€${costOf(CASE['w-lean'])}k</b></div><div class="barrow"><span>Water ballast system, taller rig, deeper keel</span><div></div><b>+€70k</b></div><div class="barrow" style="border-top:2px solid var(--ink)"><b>Second iteration, ex VAT</b><div></div><b>€${fmt((sub + cont + costOf(v2)) / 1000, 2)}M</b></div><div class="barrow"><span>Heating and cooling, all safety items, windscreen, double glazing</span><div></div><b>+€${ADDCOST}k</b></div><div class="barrow"><span>Welded hull panels, lighter rig, aerogel and thin glazing</span><div></div><b>+€${costOf(v3) - costOf(v2) - ADDCOST}k</b></div><div class="barrow" style="border-top:2px solid var(--ink);border-bottom:0"><b>Third iteration, ex VAT</b><div></div><b>€${fmt((sub + cont + costOf(v3)) / 1000, 2)}M</b></div>`;
  const fr = CASE['w-free'];
  $('levers').innerHTML = `<p>You asked me to let the budget rise. The third iteration is €${fmt((sub + cont + costOf(v3)) / 1000, 2)}M. If that needs to come down again, in order of how little you would miss it:</p><ul class="tight">
    <li><b>Chemically strengthened glazing and the lighter linings:</b> −€35k, +70 kg.</li>
    <li><b>Water ballast plumbing:</b> −€45k, and the losses set out above.</li>
    <li><b>Halyard locks and structured-luff headsails:</b> −€20k, +40 kg aloft, where weight hurts most.</li>
    <li><b>Fixed 3.2 m keel instead of lifting:</b> −€110k and −160 kg, at the price of shallow harbours.</li>
    <li><b>Hand-welded hull plating instead of factory-welded panels:</b> −€40k, +220 kg. At about €180 a kilo this is the best value of the new savings, so it goes last.</li></ul>
    <p>I would not take the money out of heating and cooling, the deck safety structures or the windscreen.</p>
    <p class="note">For scale, the brief puts the Stadtship 58 at €2.9–3.3M and the Axonite 69 at €3.8–4.2M, both ex VAT. A carbon-hulled version of this boat would be about €${fmt((sub + cont + costOf(CASE['v2-carbon'])) / 1000, 1)}M.</p>`;
}

// ---------- weight strategy
{
  const cols = [
    ['Light ship, t', (c) => fmt(c.light / 1000, 1)], ['Sailing, t', (c) => fmt(c.sailing / 1000, 1)], ['Cost vs first draft', (c) => (c.id === 'semi' ? '–' : (costOf(c) >= 0 ? '+' : '−') + '€' + Math.abs(costOf(c)) + 'k')],
    ['Sail area / displacement', (c) => fmt(c.ratios.saD, 1)], ['Upwind VMG 12 kn', (c) => upv(c, 12).toFixed(2)], ['Upwind VMG 16 kn', (c) => upv(c, 16).toFixed(2)], ['Upwind VMG 20 kn', (c) => upv(c, 20).toFixed(2)],
    ['Reach in 18 kn wind, kn', (c) => reachAt(c, 18).v.toFixed(1)], ['Planes from, kn wind', (c) => c.onset], ['20 kn at 140°, kn', (c) => spd(c, 20, 140).toFixed(1)], ['Realistic day run, nm', (c) => run(c, 20, 140).comfort24], ['Vanishing stability', (c) => c.avs + '°'],
  ];
  $('tiers').innerHTML = `<thead><tr><th></th>${TIERS.map((c) => `<th>${esc(TNAME[c.id])}</th>`).join('')}</tr></thead><tbody>` + cols.map(([n, f]) => `<tr><td>${n}</td>${TIERS.map((c) => `<td${c.id === 'v3' ? ' style="font-weight:700"' : ''}>${f(c)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  $('tiernote').innerHTML = [
    ['As first drawn', 'All aluminium, foam-cored interior, painted, full cruising equipment.'],
    ['Free savings', 'Only the measures that cost nothing or save money.'],
    ['Lean aluminium', 'Every measure in the table below, on the original hull and rig.'],
    ['Second iteration', 'Lean aluminium on a redrawn hull (5.6 m beam, shallower body), with 1,600 L water ballast a side, 3.9 m draft, 1.4 m more mast and a lower-windage house. No air conditioning.'],
    ['Third iteration', 'The second iteration with heating and air conditioning back in, the deck safety structures and heated windscreen added, and four more expensive weight savings to pay for them. <b>This is the boat now shown in 3D.</b>'],
    ['Second iteration, scow bow', 'The same with a full scow bow.'],
    ['Carbon hull', 'The second iteration with a carbon sandwich hull. Outside your aluminium brief; shown to mark the limit.'],
  ].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

  // measures ranked by cost per kilo saved
  const ms = CASE['w-lean'].saved.slice().sort((a, b) => a.cost / a.kg - b.cost / b.kg);
  let ck = 0, cc = 0;
  $('measures').innerHTML = '<thead><tr><th>Measure</th><th>Saves, kg</th><th>Cost</th><th>€ per kg</th><th>Running total</th></tr></thead><tbody>' + ms.map((m) => {
    ck += m.kg; cc += m.cost;
    return `<tr><td><b>${esc(m.to)}</b>${m.note ? `<br><span class="note">${esc(m.note)}</span>` : ''}</td><td>${fmt(m.kg)}</td><td>${m.cost < 0 ? '−' : m.cost > 0 ? '+' : ''}€${Math.abs(m.cost)}k</td><td>${m.cost <= 0 ? 'free' : fmt(m.cost * 1000 / m.kg)}</td><td>−${fmt(ck)} kg, ${cc < 0 ? '−' : '+'}€${Math.abs(cc)}k</td></tr>`;
  }).join('') + '</tbody>';

  // fastest reaching speed against wind strength
  const TC = { semi: ['var(--muted)', 1], 'w-lean': ['var(--h-fine)', 1], v3: ['var(--h-semi)', 0], 'v2-scow': ['var(--h-scow)', 0], 'v2-carbon': ['var(--ink)', 1] };
  $('rleg').innerHTML = Object.entries(TC).map(([id, [c, d]]) => `<span><i class="${d ? 'dash' : ''}" style="--c:${c}"></i>${esc(TNAME[id])}</span>`).join('');
  const f = frame({ x0: 12, x1: 25, y0: 10, y1: 19, xt: [12, 14, 16, 18, 20, 22, 25], yt: [10, 12, 14, 16, 18], xl: 'True wind speed, kn', yl: 'Fastest reaching speed, kn' });
  let g = f.g + `<rect x="${f.X(12)}" y="${f.Y(19)}" width="${f.X(25) - f.X(12)}" height="${f.Y(15.1) - f.Y(19)}" fill="var(--good)" fill-opacity="0.08"/><line x1="${f.X(12)}" x2="${f.X(25)}" y1="${f.Y(15.1)}" y2="${f.Y(15.1)}" stroke="var(--good)" stroke-dasharray="3 3"/><text x="${f.X(12) + 6}" y="${f.Y(15.1) - 6}" style="fill:var(--good)">planing: Froude number 0.6, about 15 kn</text><line x1="${f.X(18)}" x2="${f.X(18)}" y1="${f.Y(10)}" y2="${f.Y(19)}" stroke="var(--muted)" stroke-dasharray="2 4"/>`;
  for (const [id, [c, d]] of Object.entries(TC)) {
    const pts = CASE[id].reach.map((x) => [x.tws, x.v]);
    g += `<path d="${path(pts, f.X, f.Y)}" fill="none" stroke="${c}" stroke-width="2.3" ${d ? 'stroke-dasharray="6 4"' : ''} stroke-linejoin="round"/>`;
    for (const x of CASE[id].reach) g += `<circle cx="${f.X(x.tws)}" cy="${f.Y(x.v)}" r="6" fill="transparent"><title>${TNAME[id]}, ${x.tws} kn wind: ${x.v.toFixed(1)} kn at ${x.twa}°, ${x.cfg}</title></circle>`;
  }
  $('reach').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Fastest reaching speed against wind strength">${g}</svg>`;

  $('upwind').innerHTML = [
    ['Water ballast, 1,600 L to windward', '+2% at 12 kn, +4% at 16, +7% at 20', 'Righting moment without carrying the weight downwind. The largest single gain.'],
    ['Hull redrawn for the lighter weight', '+3% at 16 kn', 'A shallower body and 20 cm more beam put the lost form stability back and keep the waterline long.'],
    ['Lower-windage deck saloon and hardtop', '+1 to 2%', 'House 10 cm lower with more rake, slimmer hardtop edge, halyards inside the mast. Modelled as 8% less windage.'],
    ['Weight out, same hull', '+2% in breeze, +5% in light air', 'Less than you might expect: a lighter boat also has less righting moment, so she reefs earlier.'],
    ['Taller rig, 1.4 m', '+2 to 4% below 12 kn, nothing above', 'Light-air power. It is reefed away by 16 knots.'],
    ['Draft 3.9 m instead of 3.6', '+1%', 'Less induced drag and a lower bulb. The lifting keel makes it free in harbour.'],
  ].map(([a, b, c]) => `<div class="barrow" style="grid-template-columns:1fr max-content"><span><b>${a}</b><br><span class="note">${c}</span></span><b>${b}</b></div>`).join('') +
    '<p class="note" style="margin-top:12px">Each figure is upwind VMG from a run with that one change. Not in the model but real: inboard jib tracks for a narrower sheeting angle, and a jib cut for the staysail stay when reefed.</p>';
}

// ---------- renders
$('gallery').innerHTML = [['whole', 'Whole interior, deck lifted off'], ['owner', 'Owner’s suite: island berth, sofa, wardrobe, head to starboard'], ['ownerHead', 'Owner’s head with separate shower'],
  ['guest', 'Guest cabin with both uppers folded down'], ['guestHead', 'Guest and day head'], ['crew', 'Crew cabin: own head, berth, fold-away second berth'],
  ['saloon', 'Deck saloon: nav station and watch seat forward, dinette and galley aft'], ['nav', 'Forward-facing nav station'], ['galley', 'Galley with island'], ['cockpit', 'Cockpit under the hardtop']]
  .map(([k, t]) => `<figure><img src="./renders/${k}.jpg" alt="${esc(t)}" loading="lazy" width="1200" height="760"><figcaption>${esc(t)}</figcaption></figure>`).join('');

// ---------- open decisions and trust
$('open').innerHTML = [
  '<b>Lifting or fixed keel.</b> Lifting is drawn: 1.95 m gets into most of the Pacific and Patagonia anchorages. It costs about €110k, 160 kg of hydraulics and a trunk through the middle of the boat (used here as the wall between the cabins).',
  '<b>Semi-scow or scow.</b> At the lighter weight the scow planes two knots of wind earlier and gives up about 1.5% upwind. A day on a Pogo-type scow in a head sea would settle it.',
  '<b>How far down the weight table to go.</b> Each step is priced. The carbon deck is the one that matters most.',
  '<b>Water ballast.</b> Drawn in. The comparison above prices leaving it out.',
  '<b>Saloon sole height.</b> The pilot seat and dinette are raised on platforms so that seated eyes clear the window sills. Raising the whole sole 20–25 cm is cleaner but costs headroom or a taller house.',
  '<b>Windscreen rake.</b> Aft-raked is drawn; I would go near vertical. A mock-up at the nav seat, at night, would settle it.',
  '<b>Guardrail height.</b> 780 mm is drawn against the 600 mm rule minimum. Going to 900 mm with a third wire is +15 kg and a different look.',
  '<b>One engine or two.</b> A single 110 hp saildrive is drawn. Twin 57 hp, as on the Pogo 50, gives redundancy and better manoeuvring for +250 kg.',
  '<b>Stability margin.</b> Decide the target vanishing angle before the lines are frozen; it sets the bulb weight.',
  '<b>Hardtop length.</b> It covers the cockpit to just forward of the wheels, so the helm sees the sails. Extending it over the wheels is possible with roof windows.',
].map((t) => `<li>${t}</li>`).join('');
$('trust').innerHTML = [
  `The velocity model balances sail force, heel and resistance at each wind speed and angle, choosing sails and reefs under a 22° heel limit. Against the Cigale 15 polar it averages ${(R.calibration.mean * 100 - 100).toFixed(1)}% high with a ${(R.calibration.rms * 100).toFixed(1)}% spread.`,
  'It runs a little slow upwind in light air and a little fast on a beam reach. Read absolute speeds as ±8%.',
  'Differences between the hulls are more reliable than the absolute numbers, because every hull shares the same assumptions. Slamming and motion comfort are not modelled, and they count against the full scow.',
  'Planing is handled by a resistance curve fitted to light-displacement data, not by a lift model, and it is calibrated only against a displacement cruiser. Treat the wind speed where planing starts as ±2 knots. Waves help: on an ocean swell she will surf earlier than the flat-water figures.',
  'Weights and costs are estimates built from areas and reference boats, not quotes.',
  'For heavy, narrow conventional cruisers the model reads 8–17% low upwind against the published figures I could find, while it matches the Pogo 50. So the fleet chart flatters this boat against the Swans if you read model against model; read the published markers.',
  'The reference boats’ dimensions and test figures were collected from search extracts of builder pages and magazine tests. I could not open the original pages to check them.',
  'The next step that would change these numbers most is a designer’s lines plan and a yard’s structural weight estimate.',
].map((t) => `<li>${t}</li>`).join('');
{
  const pts = R.calibration.points, f = frame({ W: 520, H: 340, x0: 4, x1: 14, y0: 4, y1: 14, xt: [4, 6, 8, 10, 12, 14], yt: [4, 6, 8, 10, 12, 14], xl: 'Finot-Conq polar, kn', yl: 'This model, kn' });
  let s = f.g + `<line x1="${f.X(4)}" y1="${f.Y(4)}" x2="${f.X(14)}" y2="${f.Y(14)}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
  for (const p of pts) s += `<circle cx="${f.X(p.ref)}" cy="${f.Y(p.model)}" r="4" fill="var(--s3)" fill-opacity="0.75" stroke="var(--surface)"><title>${p.tws} kn at ${p.twa}°: polar ${p.ref}, model ${p.model}</title></circle>`;
  $('cal').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Model against reference polar">${s}</svg>`;
}
