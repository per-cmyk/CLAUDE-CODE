// Page wiring: viewer controls, comparison tables, charts and 2D plans.
import { createViewer, AREAS } from './viewer.js';
import { makeVariant } from '../core/hull.js';
import { ITEMS, KIND, STATIONS } from './layout.js';

const R = await (await fetch('./data/results.json')).json();
const $ = (id) => document.getElementById(id);
const CASE = Object.fromEntries(R.cases.map((c) => [c.id, c]));
const HULLS = ['fine', 'semi', 'scow', 'slim'];
const FIRST = R.cases.filter((c) => !c.label); // first round: bow shapes at the original weight
const TIERS = ['semi', 'w-free', 'w-lean', 'v2', 'v2-scow', 'v2-carbon'].map((id) => R.cases.find((c) => c.id === id));
const COLOR = { fine: 'var(--h-fine)', semi: 'var(--h-semi)', scow: 'var(--h-scow)', slim: 'var(--h-slim)', semi2: 'var(--h-semi)', scow2: 'var(--h-scow)' };
const SHORT = { fine: 'Fine bow', semi: 'Semi-scow', scow: 'Full scow', slim: 'Slim semi-scow', 'semi-wb': 'Semi-scow + ballast', 'scow-wb': 'Scow + ballast', 'w-free': 'Free savings', 'w-lean': 'Lean aluminium', v2: 'Second iteration', 'v2-scow': 'Second iteration, scow', 'v2-carbon': 'Carbon hull', semi2: 'Second iteration', scow2: 'Second iteration, scow' };
const TNAME = { semi: 'As first drawn', 'w-free': 'Free savings', 'w-lean': 'Lean aluminium', v2: 'Second iteration', 'v2-scow': 'Second iteration, scow bow', 'v2-carbon': 'Carbon hull' };
const fmt = (n, d = 0) => n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const semi = CASE.semi, v2 = CASE.v2;
const iT = (tws) => R.tws.indexOf(tws), iA = (twa) => R.twa.indexOf(twa);
const spd = (c, tws, twa) => { const p = c.polar[iT(tws)][iA(twa)]; return p ? p[0] : null; };
const run = (c, tws, twa) => c.dayRuns.find((d) => d.tws === tws && d.twa === twa);

// ---------- header figures
const r20 = run(v2, 20, 140);
const reachAt = (c, tws) => c.reach.find((x) => x.tws === tws);
const costOf = (c) => c.saved.reduce((a, m) => a + m.cost, 0) + (c.waterBallast ? 45 : 0) + (c.tall ? 25 : 0);
const BASE_COST = 3083;
$('figs').innerHTML = [
  ['17.9 m', 'length overall (58.7 ft)'], ['5.6 m', 'beam'], ['1.95 – 3.9 m', 'draft, keel up – down'],
  [fmt(v2.light / 1000, 1) + ' t', 'light ship, was ' + fmt(semi.light / 1000, 1)], [R.tall.main + R.tall.j2 + ' m²', 'upwind sail'],
  [fmt(reachAt(v2, 18).v, 1) + ' kn', 'reaching in 18 kn wind'], [fmt(v2.vmg[iT(16)].up.vmg, 1) + ' kn', 'upwind VMG in 16 kn'], ['≈ €' + fmt((BASE_COST + costOf(v2)) / 1000, 1) + 'M', 'build estimate, ex VAT'],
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

// ---------- verdict
const pct = (a, b) => (a / b - 1) * 100;
const sgn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const up16 = (c) => c.vmg[iT(16)].up.vmg;
const upv = (c, t) => c.vmg[iT(t)].up.vmg;
$('verdict').innerHTML = [
  `<b>The boat has been redrawn lighter.</b> Light ship drops from ${fmt(semi.light / 1000, 1)} to ${fmt(v2.light / 1000, 1)} t while the hull stays aluminium. The deck goes to carbon sandwich, the interior to honeycomb-cored veneer, and a long list of smaller items is trimmed. It costs about €${fmt(costOf(v2))}k more.`,
  `<b>Upwind is ${sgn(pct(upv(v2, 16), upv(semi, 16)), 0)}% better.</b> VMG in 16 knots goes from ${upv(semi, 16).toFixed(2)} to ${upv(v2, 16).toFixed(2)} knots, and from ${upv(semi, 20).toFixed(2)} to ${upv(v2, 20).toFixed(2)} in 20. Most of that comes from water ballast, 30 cm more draft and a lower-windage house, not from the weight itself.`,
  `<b>In 18 knots on flat water she reaches at ${fmt(reachAt(v2, 18).v, 1)} knots</b> (was ${fmt(reachAt(semi, 18).v, 1)}). That is 1.9 times the square root of her waterline in feet: well past hull speed and lifting, but short of a clean plane, which for this length starts near ${v2.vFn6.toFixed(0)} knots of boat speed. The model puts that at ${v2.onset} knots of wind for this boat, ${CASE['v2-scow'].onset} with a scow bow, ${CASE['v2-carbon'].onset} with a carbon hull.`,
  `<b>Planing at 18 knots of wind is out of reach in aluminium.</b> Even the carbon version at ${fmt(CASE['v2-carbon'].light / 1000, 1)} t gets to ${fmt(reachAt(CASE['v2-carbon'], 18).v, 1)} knots there. Extrapolating the model, a boat that planes in 18 would have to be near 12 t at this length, which means no deck saloon interior. What this boat does instead is surf early on any swell and average high: ${r20.comfort24} miles a day in 20 knots at 140°.`,
  `<b>Semi-scow still, by a small margin.</b> With the lighter boat the scow bow planes about two knots of wind earlier and is ${Math.abs(pct(upv(CASE['v2-scow'], 16), upv(v2, 16))).toFixed(1)}% slower upwind in flat water, more in a seaway. If reaching speed matters more to you than windward comfort, the scow is now a defensible choice; the first round below was run at the old weight, where it was not.`,
  `<b>Budget.</b> The lighter boat is about €${fmt((BASE_COST + costOf(v2)) / 1000, 2)}M ex VAT. The savings that cost nothing take 1.2 t off and bring the original to €${fmt((BASE_COST + costOf(CASE['w-free'])) / 1000, 2)}M; every tonne after that costs roughly €100–150k.`,
].map((t) => `<li>${t}</li>`).join('');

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
  $('vmg').innerHTML = '<thead><tr><th>TWS</th><th>Upwind</th><th>VMG</th><th>Heel</th><th>Downwind</th><th>VMG</th></tr></thead><tbody>' + c.vmg.filter((v) => TW.includes(v.tws)).map((v) =>
    `<tr><td>${v.tws} kn</td><td title="${esc(v.up.cfg)}">${v.up.twa}°</td><td>${v.up.vmg.toFixed(2)}</td><td>${v.up.heel.toFixed(0)}°</td><td title="${esc(v.dn.cfg)}">${v.dn.twa}°</td><td>${v.dn.vmg.toFixed(2)}</td></tr>`).join('') + '</tbody>';
  $('runs').innerHTML = '<thead><tr><th>Condition</th><th>Sails</th><th>Speed, kn</th><th>Polar, nm</th><th>Realistic, nm</th></tr></thead><tbody>' + c.dayRuns.map((d) =>
    `<tr><td>${d.tws} kn at ${d.twa}°</td><td>${esc(d.cfg)}</td><td>${d.v.toFixed(1)}</td><td>${d.polar24}</td><td><b>${d.comfort24}</b></td></tr>`).join('') + '</tbody>';
}
seg('c-case', ['v2', 'v2-scow', 'v2-carbon', 'w-lean', ...FIRST.map((c) => c.id)].map((id) => [id, id === 'semi' ? 'First draft' : SHORT[id]]), (v) => { drawCase(v); }, 'v2');
drawCase('v2');

// ---------- stability
$('gleg').innerHTML = HULLS.map((k) => `<span><i style="--c:${COLOR[k]}"></i>${esc(SHORT[k])}</span>`).join('');
{
  const f = frame({ x0: 0, x1: 130, y0: -0.6, y1: 1.6, xt: [0, 30, 60, 90, 120], yt: [-0.4, 0, 0.4, 0.8, 1.2, 1.6], xl: 'Heel angle', yl: 'Righting arm GZ, m', xf: (v) => v + '°', yf: (v) => v.toFixed(1) });
  let s = f.g + `<line x1="${f.X(0)}" x2="${f.X(130)}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--ink)" stroke-width="1.2"/>`;
  for (const k of HULLS) s += `<path d="${path(CASE[k].gz.filter((p) => p[0] <= 130), f.X, f.Y)}" fill="none" stroke="${COLOR[k]}" stroke-width="2.2"/>`;
  $('gz').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Righting arm curves for the four hulls">${s}</svg>`;
  const gmax = v2.gz.reduce((a, p) => (p[1] > a[1] ? p : a));
  $('stabtext').innerHTML = `<p class="note">Second iteration, tanks empty. The curves are the first-round hulls.</p><dl class="spec">
    <dt>Maximum righting arm</dt><dd>${gmax[1].toFixed(2)} m at ${gmax[0]}°</dd>
    <dt>Righting moment at 20°</dt><dd>${fmt(v2.ratios.rm20)} kNm with the windward tank full</dd>
    <dt>Vanishing stability</dt><dd>${v2.avs}° (hull and deck only)</dd>
    <dt>Ballast</dt><dd>4,200 kg lead bulb at ${v2.draft} m, ${fmt(v2.ratios.ballastRatio * 100)}% of sailing weight</dd>
    <dt>Water ballast</dt><dd>1,600 L a side, gravity-transferred, dumped off the wind</dd>
    <dt>Keel raised</dt><dd>${R.keel.draftUp} m draft, for harbours and motoring only</dd></dl>
    <p style="margin-top:14px"><b>${v2.avs}° is the number to improve.</b> It counts no buoyancy from the deck saloon, which in a real inversion adds roughly 8–12°, so the true figure is likely 120–125°. That clears ISO category A, but for the Southern Ocean I would want 125°+ proven. Keeping the original 4,700 kg bulb on the lighter boat adds about 3° for 500 kg; a watertight saloon door or 150 mm more freeboard are the other routes.</p>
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
  s += '</g>';
  labs.forEach(([, lx, ly], i) => { s += `<circle cx="${lx}" cy="${ly}" r="0.3" fill="var(--ink)"/><text x="${lx}" y="${ly + 0.12}" text-anchor="middle" fill="var(--bg)">${i + 1}</text>`; });
  $(host).innerHTML = `<svg viewBox="-0.3 ${-hb} ${L + 0.6} ${2 * hb}" role="img" aria-label="Plan view">${s}</svg><ol>${labs.map(([n]) => `<li>${esc(n)}</li>`).join('')}</ol>`;
}
plan('plan-low', (it) => it.lvl === 'low' || (it.lvl === 'tech' && it.b[0] < STATIONS.saloonAft), { bulkheads: [STATIONS.collision, STATIONS.forepeak], fade: [STATIONS.saloonAft, 17.9] });
plan('plan-main', (it) => it.lvl === 'main' || (it.lvl === 'tech' && it.b[0] >= STATIONS.saloonAft), { bulkheads: [STATIONS.saloonFwd, STATIONS.saloonAft], fade: [0, STATIONS.saloonFwd] });

$('berths').innerHTML = [
  ['Owner', 'Forward suite across the full beam: 2.05 × 1.8 m island berth, sofa, desk, wardrobe, own head with separate shower. 3.9 m long, the largest space in the boat.'],
  ['Guests', 'Port cabin with two lower berths and two fold-down uppers. Uppers folded, it is a twin with a sofa back; down, it sleeps four. Shares the day head opposite.'],
  ['Crew', 'Starboard cabin with its own head and shower, a 2.0 m berth and a second that folds against the hull for a chef or extra hand. Its door opens at the foot of the saloon stair, so the captain reaches the deck without passing a guest.'],
  ['On watch', 'Forward-facing nav station to starboard at saloon level with sightlines over the bow, and a watch seat to port. A second, lower chart desk was not needed: the saloon sole is already 0.8 m above the cabins.'],
  ['At table', 'Eight in the saloon, six more in the cockpit, both under cover.'],
].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

// ---------- rig
$('rig').innerHTML = [
  ['Mast', 'High-modulus carbon, deck-stepped on the keel-trunk bulkhead, 27.9 m above the water (1.4 m taller than the first draft)'],
  ['Mainsail', `${R.tall.main} m² square-top, three slab reefs, lazy bag (P ${R.tall.P} m, E ${R.tall.E} m)`],
  ['J2', `${R.tall.j2} m² on the forestay, furling`],
  ['Staysail', `${R.tall.staysail} m² on a fixed inner stay, furling; the heavy-weather headsail`],
  ['Code 0', `${R.tall.code0} m², furling, 8–16 kn from 55° to 110°`],
  ['A2 / A4', `${R.tall.a2} m² and ${R.tall.a4} m², top-down furlers`],
  ['Upwind area', `${R.tall.main + R.tall.j2} m², SA/D ${fmt(v2.ratios.saD, 1)}`],
  ['Standing rigging', 'Rod or carbon, three swept spreaders, no backstay, no runners'],
].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

// ---------- weights
{
  const max = Math.max(...v2.weights.map((w) => w[1]));
  const rowsW = v2.weights.map((w) => `<div class="barrow"><span>${esc(w[0])}</span><div class="b"><i style="width:${(w[1] / max * 100).toFixed(1)}%"></i></div><b>${fmt(w[1])} kg</b></div>`).join('');
  const load = v2.load.reduce((a, l) => a + l[1], 0);
  $('weights').innerHTML = rowsW + `<div class="barrow" style="border-top:2px solid var(--ink)"><b>Light ship</b><div></div><b>${fmt(v2.light)} kg</b></div>
    <div class="barrow"><span>${v2.load.map((l) => esc(l[0]).toLowerCase()).join(', ')}</span><div></div><b>${fmt(load)} kg</b></div>
    <div class="barrow"><b>Sailing, as modelled</b><div></div><b>${fmt(v2.sailing)} kg</b></div>
    <div class="barrow" style="border:0"><span>Full tanks and stores for a crossing</span><div></div><b>${fmt(v2.full)} kg</b></div>`;
}

// ---------- budget (thousand euro)
{
  const B = [['Aluminium hull, deck and structure', 430], ['Composite deck saloon, hardtop, glazing', 170], ['Lifting keel, bulb, hydraulics', 180], ['Rudders and steering', 65],
    ['Carbon mast, boom, standing rigging', 250], ['Sails', 120], ['Deck hardware, electric winches, furlers', 160], ['Engine and propulsion', 85],
    ['Electrical, lithium, solar, electronics', 240], ['Plumbing, watermaker, heating and cooling', 120], ['Interior in foam core and veneer', 480], ['Insulation, fairing, paint', 150],
    ['Ground tackle, tender, safety', 55], ['Naval architecture, engineering, certification', 220], ['Yard project management, launch, trials', 130]];
  const sub = B.reduce((a, b) => a + b[1], 0), cont = Math.round(sub * 0.08), max = Math.max(...B.map((b) => b[1]));
  $('budget').innerHTML = B.map((b) => `<div class="barrow"><span>${b[0]}</span><div class="b"><i style="width:${(b[1] / max * 100).toFixed(1)}%"></i></div><b>€${b[1]}k</b></div>`).join('') +
    `<div class="barrow"><span>Contingency 8%</span><div></div><b>€${cont}k</b></div><div class="barrow" style="border-top:2px solid var(--ink)"><b>First draft, ex VAT</b><div></div><b>€${fmt((sub + cont) / 1000, 2)}M</b></div><div class="barrow"><span>Weight-saving measures, net</span><div></div><b>+€${costOf(CASE['w-lean'])}k</b></div><div class="barrow"><span>Water ballast system, taller rig, deeper keel</span><div></div><b>+€70k</b></div><div class="barrow" style="border-top:2px solid var(--ink);border-bottom:0"><b>Second iteration, ex VAT</b><div></div><b>€${fmt((sub + cont + costOf(v2)) / 1000, 2)}M</b></div>`;
  const fr = CASE['w-free'];
  $('levers').innerHTML = `<p>The second iteration does not fit €3.0M. Three ways to get there:</p><ul class="tight">
    <li><b>Take only the free savings.</b> Bare topsides, no air conditioning, smaller engine and tanks, shorter chain, lighter bulb: ${fmt(fr.light / 1000, 1)} t for about €${fmt((sub + cont + costOf(fr)) / 1000, 2)}M. Add water ballast (€45k) and she gains most of the upwind improvement.</li>
    <li><b>Buy weight in order of value.</b> The table above ranks every measure by euros per kilo. Stopping after the carbon deck gives three quarters of the saving for a third of the cost.</li>
    <li><b>Fixed 3.2 m keel instead of lifting:</b> −€110k and −160 kg, at the price of shallow harbours.</li></ul>
    <p class="note">For scale, the brief puts the Stadtship 58 at €2.9–3.3M and the Axonite 69 at €3.8–4.2M, both ex VAT. A carbon-hulled version of this boat would be about €${fmt((sub + cont + costOf(CASE['v2-carbon'])) / 1000, 1)}M.</p>`;
}

// ---------- weight strategy
{
  const cols = [
    ['Light ship, t', (c) => fmt(c.light / 1000, 1)], ['Sailing, t', (c) => fmt(c.sailing / 1000, 1)], ['Cost vs first draft', (c) => (c.id === 'semi' ? '–' : (costOf(c) >= 0 ? '+' : '−') + '€' + Math.abs(costOf(c)) + 'k')],
    ['Sail area / displacement', (c) => fmt(c.ratios.saD, 1)], ['Upwind VMG 12 kn', (c) => upv(c, 12).toFixed(2)], ['Upwind VMG 16 kn', (c) => upv(c, 16).toFixed(2)], ['Upwind VMG 20 kn', (c) => upv(c, 20).toFixed(2)],
    ['Reach in 18 kn wind, kn', (c) => reachAt(c, 18).v.toFixed(1)], ['Planes from, kn wind', (c) => c.onset], ['20 kn at 140°, kn', (c) => spd(c, 20, 140).toFixed(1)], ['Realistic day run, nm', (c) => run(c, 20, 140).comfort24], ['Vanishing stability', (c) => c.avs + '°'],
  ];
  $('tiers').innerHTML = `<thead><tr><th></th>${TIERS.map((c) => `<th>${esc(TNAME[c.id])}</th>`).join('')}</tr></thead><tbody>` + cols.map(([n, f]) => `<tr><td>${n}</td>${TIERS.map((c) => `<td${c.id === 'v2' ? ' style="font-weight:700"' : ''}>${f(c)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  $('tiernote').innerHTML = [
    ['As first drawn', 'All aluminium, foam-cored interior, painted, full cruising equipment.'],
    ['Free savings', 'Only the measures that cost nothing or save money.'],
    ['Lean aluminium', 'Every measure in the table below, on the original hull and rig.'],
    ['Second iteration', 'Lean aluminium on a redrawn hull (5.6 m beam, shallower body), with 1,600 L water ballast a side, 3.9 m draft, 1.4 m more mast and a lower-windage house. <b>This is the boat now shown in 3D.</b>'],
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
  const TC = { semi: ['var(--muted)', 1], 'w-lean': ['var(--h-fine)', 1], v2: ['var(--h-semi)', 0], 'v2-scow': ['var(--h-scow)', 0], 'v2-carbon': ['var(--ink)', 1] };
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
  '<b>How far down the weight table to go.</b> Each step is priced above. The carbon deck is the one that matters most.',
  '<b>Air conditioning.</b> Removed in the second iteration. If you want it back for the tropics it is 130 kg and €25k.',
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
  'The next step that would change these numbers most is a designer’s lines plan and a yard’s structural weight estimate.',
].map((t) => `<li>${t}</li>`).join('');
{
  const pts = R.calibration.points, f = frame({ W: 520, H: 340, x0: 4, x1: 14, y0: 4, y1: 14, xt: [4, 6, 8, 10, 12, 14], yt: [4, 6, 8, 10, 12, 14], xl: 'Finot-Conq polar, kn', yl: 'This model, kn' });
  let s = f.g + `<line x1="${f.X(4)}" y1="${f.Y(4)}" x2="${f.X(14)}" y2="${f.Y(14)}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
  for (const p of pts) s += `<circle cx="${f.X(p.ref)}" cy="${f.Y(p.model)}" r="4" fill="var(--s3)" fill-opacity="0.75" stroke="var(--surface)"><title>${p.tws} kn at ${p.twa}°: polar ${p.ref}, model ${p.model}</title></circle>`;
  $('cal').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Model against reference polar">${s}</svg>`;
}
