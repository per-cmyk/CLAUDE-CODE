// Page wiring: viewer controls, comparison tables, charts and 2D plans.
import { createViewer } from './viewer.js';
import { makeVariant } from '../core/hull.js';
import { ITEMS, KIND, STATIONS } from './layout.js';

const R = await (await fetch('./data/results.json')).json();
const $ = (id) => document.getElementById(id);
const CASE = Object.fromEntries(R.cases.map((c) => [c.id, c]));
const HULLS = ['fine', 'semi', 'scow', 'slim'];
const COLOR = { fine: 'var(--h-fine)', semi: 'var(--h-semi)', scow: 'var(--h-scow)', slim: 'var(--h-slim)' };
const SHORT = { fine: 'Fine bow', semi: 'Semi-scow', scow: 'Full scow', slim: 'Slim semi-scow', 'semi-wb': 'Semi-scow + ballast', 'scow-wb': 'Scow + ballast' };
const fmt = (n, d = 0) => n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const semi = CASE.semi;
const iT = (tws) => R.tws.indexOf(tws), iA = (twa) => R.twa.indexOf(twa);
const spd = (c, tws, twa) => { const p = c.polar[iT(tws)][iA(twa)]; return p ? p[0] : null; };
const run = (c, tws, twa) => c.dayRuns.find((d) => d.tws === tws && d.twa === twa);

// ---------- header figures
const r20 = run(semi, 20, 140);
$('figs').innerHTML = [
  ['17.9 m', 'length overall (58.7 ft)'], ['5.4 m', 'beam'], ['1.95 – 3.6 m', 'draft, keel up – down'],
  [fmt(semi.light / 1000, 1) + ' t', 'light ship'], [R.rig.main + R.rig.j2 + ' m²', 'upwind sail'],
  [fmt(r20.v, 1) + ' kn', '20 kn wind at 140°'], [r20.comfort24 + ' nm', 'realistic day run'], ['≈ €3.1M', 'build estimate, ex VAT'],
].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');

// ---------- 3D viewer
const viewer = createViewer($('stage'), $('labels'));
function seg(id, items, on, cur) {
  const el = $(id);
  if (items) el.innerHTML = items.map(([v, t]) => `<button data-v="${v}">${esc(t)}</button>`).join('');
  const set = (v) => el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); on(b.dataset.v); });
  if (cur !== undefined) set(cur);
  return set;
}
const setHullBtn = seg('c-hull', HULLS.map((k) => [k, SHORT[k]]), (v) => viewer.setVariant(v), 'semi');
seg('c-mode', null, (v) => { viewer.setMode(v); if (v === 'interior') { viewer.setView('inside'); } });
seg('c-view', null, (v) => viewer.setView(v));
for (const [id, key] of [['t-sails', 'sails'], ['t-keel', 'keelUp'], ['t-labels', 'labels']]) {
  $(id).addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); viewer.setOption(key, on); });
}

// ---------- verdict
const pct = (a, b) => (a / b - 1) * 100;
const sgn = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const up16 = (c) => c.vmg[iT(16)].up.vmg;
$('verdict').innerHTML = [
  `<b>Bow shape moves speed by 2–5%, not more.</b> At this weight and length the four hulls stay within half a knot of each other almost everywhere. The fine bow is quickest in light air and deep downwind (${sgn(pct(spd(CASE.fine, 20, 140), spd(semi, 20, 140)))}% at 20 kn/140°); the full scow is quickest only on a hard reach (${sgn(pct(spd(CASE.scow, 25, 120), spd(semi, 25, 120)))}% at 25 kn/120°) and pays for it everywhere else.`,
  `<b>The semi-scow is the one to build.</b> It gives up about ${Math.abs(pct(spd(semi, 20, 140), spd(CASE.fine, 20, 140))).toFixed(0)}% to the fine bow in the trades and gets back ${fmt(semi.ratios.rm20 - CASE.fine.ratios.rm20)} kNm of righting moment (${sgn(pct(semi.ratios.rm20, CASE.fine.ratios.rm20), 0)}%), less bow-down trim when heeled, and the forward volume that makes the owner’s suite and sail locker work. A full scow would be slower for most of a circumnavigation and slams harder to windward at this displacement.`,
  `<b>Your 20-knot question:</b> at 140° true she makes ${fmt(r20.v, 1)} knots, ${r20.polar24} miles a day on the polar and about ${r20.comfort24} with a pilot steering. At 150° it is ${run(semi, 20, 150).comfort24}. So 225 is the honest planning figure and 250+ is a good day; in 25 knots she does ${run(semi, 25, 145).comfort24}.`,
  `<b>Water ballast earns its place only upwind in breeze.</b> 1,000 L a side adds ${sgn(pct(up16(CASE['semi-wb']), up16(semi)))}% VMG at 16 knots and ${sgn(pct(CASE['semi-wb'].vmg[iT(20)].up.vmg, semi.vmg[iT(20)].up.vmg))}% at 20, nothing off the wind. Your brief says “only if the VPP shows a gain”: it does, but a small one, for about 200 kg and €45k. I would fit the tanks as structure and leave the plumbing as an option.`,
  `<b>She is not light.</b> ${fmt(semi.light / 1000, 1)} t light ship is what an insulated aluminium boat with this interior weighs; a Pogo 50 is under half that. Sail area to displacement of ${fmt(semi.ratios.saD, 1)} keeps her lively, but every 500 kg saved is worth roughly 1% of speed reaching, so weight discipline in the interior matters more than the bow.`,
  `<b>€3M is tight.</b> My estimate is about €3.1M ex VAT with contingency. It comes under €3.0M with bare aluminium topsides and a simpler sail wardrobe; details below.`,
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
$('cmp').innerHTML = `<thead><tr><th></th>${R.cases.map((c) => `<th>${esc(SHORT[c.id])}</th>`).join('')}</tr></thead><tbody>` + rows.map(([name, f, d, best]) => {
  const v = R.cases.map(f), tgt = best === 'max' ? Math.max(...v) : best === 'min' ? Math.min(...v) : null;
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

  const TW = [6, 8, 10, 12, 16, 20, 25, 30];
  $('speeds').innerHTML = `<thead><tr><th>TWA \\ TWS</th>${TW.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>` + R.twa.map((a) =>
    `<tr><td>${a}°</td>${TW.map((t) => { const p = c.polar[iT(t)][iA(a)]; return p ? `<td title="${esc(p[2])}, heel ${p[1].toFixed(0)}°">${p[0].toFixed(1)}</td>` : '<td title="Not sailable at this angle">–</td>'; }).join('')}</tr>`).join('') + '</tbody>';
  $('vmg').innerHTML = '<thead><tr><th>TWS</th><th>Upwind</th><th>VMG</th><th>Heel</th><th>Downwind</th><th>VMG</th></tr></thead><tbody>' + c.vmg.filter((v) => TW.includes(v.tws)).map((v) =>
    `<tr><td>${v.tws} kn</td><td title="${esc(v.up.cfg)}">${v.up.twa}°</td><td>${v.up.vmg.toFixed(2)}</td><td>${v.up.heel.toFixed(0)}°</td><td title="${esc(v.dn.cfg)}">${v.dn.twa}°</td><td>${v.dn.vmg.toFixed(2)}</td></tr>`).join('') + '</tbody>';
  $('runs').innerHTML = '<thead><tr><th>Condition</th><th>Sails</th><th>Speed, kn</th><th>Polar, nm</th><th>Realistic, nm</th></tr></thead><tbody>' + c.dayRuns.map((d) =>
    `<tr><td>${d.tws} kn at ${d.twa}°</td><td>${esc(d.cfg)}</td><td>${d.v.toFixed(1)}</td><td>${d.polar24}</td><td><b>${d.comfort24}</b></td></tr>`).join('') + '</tbody>';
}
seg('c-case', R.cases.map((c) => [c.id, SHORT[c.id]]), (v) => { drawCase(v); const k = CASE[v].key; viewer.setVariant(k); setHullBtn(k); }, 'semi');
drawCase('semi');

// ---------- stability
$('gleg').innerHTML = HULLS.map((k) => `<span><i style="--c:${COLOR[k]}"></i>${esc(SHORT[k])}</span>`).join('');
{
  const f = frame({ x0: 0, x1: 130, y0: -0.6, y1: 1.6, xt: [0, 30, 60, 90, 120], yt: [-0.4, 0, 0.4, 0.8, 1.2, 1.6], xl: 'Heel angle', yl: 'Righting arm GZ, m', xf: (v) => v + '°', yf: (v) => v.toFixed(1) });
  let s = f.g + `<line x1="${f.X(0)}" x2="${f.X(130)}" y1="${f.Y(0)}" y2="${f.Y(0)}" stroke="var(--ink)" stroke-width="1.2"/>`;
  for (const k of HULLS) s += `<path d="${path(CASE[k].gz.filter((p) => p[0] <= 130), f.X, f.Y)}" fill="none" stroke="${COLOR[k]}" stroke-width="2.2"/>`;
  $('gz').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Righting arm curves for the four hulls">${s}</svg>`;
  const gmax = semi.gz.reduce((a, p) => (p[1] > a[1] ? p : a));
  $('stabtext').innerHTML = `<dl class="spec">
    <dt>Maximum righting arm</dt><dd>${gmax[1].toFixed(2)} m at ${gmax[0]}°</dd>
    <dt>Righting moment at 20°</dt><dd>${fmt(semi.ratios.rm20)} kNm</dd>
    <dt>Vanishing stability</dt><dd>${semi.avs}° (hull and deck only)</dd>
    <dt>Ballast</dt><dd>${fmt(R.keel.bulb)} kg lead bulb at ${R.keel.draftDown} m, ${fmt(semi.ratios.ballastRatio * 100)}% of sailing weight</dd>
    <dt>Keel raised</dt><dd>${R.keel.draftUp} m draft, for harbours and motoring only</dd></dl>
    <p style="margin-top:14px"><b>${semi.avs}° is the number to improve.</b> It counts no buoyancy from the deck saloon, which in a real inversion adds roughly 8–12°, so the true figure is likely 120–125°. That clears ISO category A, but for the Southern Ocean I would want 125°+ proven. The routes there: a heavier bulb (each 500 kg adds about 2° and costs about 1% of reaching speed), a watertight saloon door, or 150 mm more freeboard.</p>
    <p class="note">The fuller the bow, the more form stability and the lower the vanishing angle; the slim hull has the opposite trade.</p>`;
}

// ---------- 2D plans
const hull = makeVariant('semi');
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
  ['Mast', 'Carbon, deck-stepped on the keel-trunk bulkhead, 26.5 m above the water'],
  ['Mainsail', `${R.rig.main} m² square-top, three slab reefs, lazy bag (P ${R.rig.P} m, E ${R.rig.E} m)`],
  ['J2', `${R.rig.j2} m² on the forestay, furling`],
  ['Staysail', `${R.rig.staysail} m² on a fixed inner stay, furling; the heavy-weather headsail`],
  ['Code 0', `${R.rig.code0} m², furling, 8–16 kn from 55° to 110°`],
  ['A2 / A4', `${R.rig.a2} m² and ${R.rig.a4} m², top-down furlers`],
  ['Upwind area', `${R.rig.main + R.rig.j2} m², SA/D ${fmt(semi.ratios.saD, 1)}`],
  ['Standing rigging', 'Rod or carbon, three swept spreaders, no backstay, no runners'],
].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

// ---------- weights
{
  const max = Math.max(...semi.weights.map((w) => w[1]));
  const rowsW = semi.weights.map((w) => `<div class="barrow"><span>${esc(w[0])}</span><div class="b"><i style="width:${(w[1] / max * 100).toFixed(1)}%"></i></div><b>${fmt(w[1])} kg</b></div>`).join('');
  const load = semi.load.reduce((a, l) => a + l[1], 0);
  $('weights').innerHTML = rowsW + `<div class="barrow" style="border-top:2px solid var(--ink)"><b>Light ship</b><div></div><b>${fmt(semi.light)} kg</b></div>
    <div class="barrow"><span>${semi.load.map((l) => esc(l[0]).toLowerCase()).join(', ')}</span><div></div><b>${fmt(load)} kg</b></div>
    <div class="barrow"><b>Sailing, as modelled</b><div></div><b>${fmt(semi.sailing)} kg</b></div>
    <div class="barrow" style="border:0"><span>Full tanks and stores for a crossing</span><div></div><b>${fmt(semi.full)} kg</b></div>`;
}

// ---------- budget (thousand euro)
{
  const B = [['Aluminium hull, deck and structure', 430], ['Composite deck saloon, hardtop, glazing', 170], ['Lifting keel, bulb, hydraulics', 180], ['Rudders and steering', 65],
    ['Carbon mast, boom, standing rigging', 250], ['Sails', 120], ['Deck hardware, electric winches, furlers', 160], ['Engine and propulsion', 85],
    ['Electrical, lithium, solar, electronics', 240], ['Plumbing, watermaker, heating and cooling', 120], ['Interior in foam core and veneer', 480], ['Insulation, fairing, paint', 150],
    ['Ground tackle, tender, safety', 55], ['Naval architecture, engineering, certification', 220], ['Yard project management, launch, trials', 130]];
  const sub = B.reduce((a, b) => a + b[1], 0), cont = Math.round(sub * 0.08), max = Math.max(...B.map((b) => b[1]));
  $('budget').innerHTML = B.map((b) => `<div class="barrow"><span>${b[0]}</span><div class="b"><i style="width:${(b[1] / max * 100).toFixed(1)}%"></i></div><b>€${b[1]}k</b></div>`).join('') +
    `<div class="barrow"><span>Contingency 8%</span><div></div><b>€${cont}k</b></div><div class="barrow" style="border-top:2px solid var(--ink);border-bottom:0"><b>Total ex VAT</b><div></div><b>€${fmt((sub + cont) / 1000, 2)}M</b></div>`;
  const Lv = [['Bare aluminium topsides instead of paint', 60, 'also saves 150 kg'], ['Standardised interior modules, one veneer', 50, 'no visible loss'], ['Buy the A4 and second code sail later', 35, 'not needed for sea trials'],
    ['Fixed 2.9 m keel instead of lifting', 110, 'loses shallow harbours and some upwind VMG']];
  const first = Lv.slice(0, 3).reduce((a, l) => a + l[1], 0);
  $('levers').innerHTML = Lv.map((l) => `<div class="barrow" style="grid-template-columns:1fr max-content"><span>${l[0]}<br><span class="note">${l[2]}</span></span><b>−€${l[1]}k</b></div>`).join('') +
    `<p style="margin-top:14px">The first three bring it to <b>€${fmt((sub + cont - first) / 1000, 2)}M</b> without touching the concept. The fixed keel is the big lever, and the one your brief leaves open.</p>
     <p class="note">For scale, the brief puts the Stadtship 58 at €2.9–3.3M and the Axonite 69 at €3.8–4.2M, both ex VAT. This estimate sits where it should against them, which also means there is no hidden slack.</p>`;
}

// ---------- open decisions and trust
$('open').innerHTML = [
  '<b>Lifting or fixed keel.</b> Lifting is drawn: 1.95 m gets into most of the Pacific and Patagonia anchorages. It costs about €110k, 160 kg of hydraulics and a trunk through the middle of the boat (used here as the wall between the cabins).',
  '<b>Water ballast.</b> Small gain, upwind only. Build the tanks in, decide on the pumps after sea trials.',
  '<b>Saloon structure.</b> Carbon sandwich as drawn, or aluminium to keep the build in one trade: about +350 kg high up and −€40k.',
  '<b>One engine or two.</b> A single 110 hp saildrive is drawn. Twin 57 hp, as on the Pogo 50, gives redundancy and better manoeuvring for +250 kg.',
  '<b>Stability margin.</b> Decide the target vanishing angle before the lines are frozen; it sets the bulb weight.',
  '<b>Hardtop length.</b> It covers the cockpit to just forward of the wheels, so the helm sees the sails. Extending it over the wheels is possible with roof windows.',
].map((t) => `<li>${t}</li>`).join('');
$('trust').innerHTML = [
  `The velocity model balances sail force, heel and resistance at each wind speed and angle, choosing sails and reefs under a 22° heel limit. Against the Cigale 15 polar it averages ${(R.calibration.mean * 100 - 100).toFixed(1)}% high with a ${(R.calibration.rms * 100).toFixed(1)}% spread.`,
  'It runs a little slow upwind in light air and a little fast on a beam reach. Read absolute speeds as ±8%.',
  'Differences between the hulls are more reliable than the absolute numbers, because every hull shares the same assumptions. Slamming and motion comfort are not modelled, and they count against the full scow.',
  'No planing lift is modelled. A hull this heavy does not plane in the usual sense, but in 25+ knots with the A4 she will surf faster than shown.',
  'Weights and costs are estimates built from areas and reference boats, not quotes.',
  'The next step that would change these numbers most is a designer’s lines plan and a yard’s structural weight estimate.',
].map((t) => `<li>${t}</li>`).join('');
{
  const pts = R.calibration.points, f = frame({ W: 520, H: 340, x0: 4, x1: 14, y0: 4, y1: 14, xt: [4, 6, 8, 10, 12, 14], yt: [4, 6, 8, 10, 12, 14], xl: 'Finot-Conq polar, kn', yl: 'This model, kn' });
  let s = f.g + `<line x1="${f.X(4)}" y1="${f.Y(4)}" x2="${f.X(14)}" y2="${f.Y(14)}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
  for (const p of pts) s += `<circle cx="${f.X(p.ref)}" cy="${f.Y(p.model)}" r="4" fill="var(--s3)" fill-opacity="0.75" stroke="var(--surface)"><title>${p.tws} kn at ${p.twa}°: polar ${p.ref}, model ${p.model}</title></circle>`;
  $('cal').innerHTML = `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="Model against reference polar">${s}</svg>`;
}
