/* TechniMonk live site dashboard: simulated tablet and capsule plant (sample data, not client results). */
{
const root = document.getElementById('dash');
if (root) {
const $ = (s, r) => (r || root).querySelector(s);
const $$ = (s, r) => [...(r || root).querySelectorAll(s)];
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HOUR = 3600e3, DAY = 24 * HOUR;

/* ---------- seeded random ---------- */
let seed = 20261130;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = (m = 0, s = 1) => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const poisson = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; };
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- plant model ---------- */
const LINES = {
  A: { name: 'Line A', kind: 'Tablets', plan: 30, co: [4, 7], avail: .86, products: ['Metformin 500 mg tablets', 'Atorvastatin 20 mg tablets'], steps: ['Dispensing', 'Granulation', 'Drying', 'Blending', 'Compression', 'Packaging'], wet: true },
  B: { name: 'Line B', kind: 'Capsules', plan: 22, co: [3, 6], avail: .89, products: ['Amoxicillin 250 mg capsules', 'Omeprazole 20 mg capsules'], steps: ['Dispensing', 'Blending', 'Encapsulation', 'Packaging'], wet: false },
  C: { name: 'Line C', kind: 'Coated tablets', plan: 38, co: [7, 11], avail: .80, products: ['Paracetamol 500 mg film-coated tablets', 'Ibuprofen 400 mg film-coated tablets'], steps: ['Dispensing', 'Granulation', 'Drying', 'Blending', 'Compression', 'Coating', 'Packaging'], wet: true }
};
const LINE_KEYS = ['A', 'B', 'C'];
const CATS = ['Materials', 'Process', 'Equipment', 'Documentation', 'Environment'];
const METRICS = {
  yield: { n: 'Yield', u: '%', d: 1, good: 'up', target: 97, src: 'MES' },
  oee: { n: 'OEE', u: '%', d: 1, good: 'up', target: 65, src: 'MES · Historian' },
  cycle: { n: 'Cycle time', u: 'h', d: 1, good: 'down', src: 'MES' },
  review: { n: 'Batch record review time', s: 'Review time', u: 'h', d: 2, good: 'down', target: 1.5, src: 'MES' },
  lead: { n: 'Release lead time', s: 'Lead time', u: 'days', d: 1, good: 'down', src: 'LIMS · QMS · ERP' },
  exceptions: { n: 'EBR exceptions', s: 'Exceptions', u: '', d: 0, good: 'down', src: 'MES' },
  manual: { n: 'Manual data entries', s: 'Manual entries', u: '', d: 0, good: 'down', src: 'MES' },
  deviations: { n: 'Deviations', u: '', d: 0, good: 'down', src: 'QMS' },
  moisture: { n: 'Blend moisture', s: 'Moisture', u: '%', d: 2, good: 'down', target: 3.0, tlabel: 'Limit', src: 'Historian' },
  dryTemp: { n: 'Drying temperature', s: 'Drying temp', u: '°C', d: 1, src: 'Historian' },
  dissolution: { n: 'Dissolution', u: '%', d: 1, good: 'up', target: 80, tlabel: 'Q limit', src: 'LIMS' }
};
let seq = 400, devSeq = 1200;
const batches = [];

function makeBatch(lineKey, start) {
  const L = LINES[lineKey];
  const shift = (start.getHours() >= 7 && start.getHours() < 19) ? 'Day' : 'Night';
  const supplier = rnd() < .65 ? 'Supplier A' : 'Supplier B';
  const night = shift === 'Night';
  const moisture = clamp(2.05 + (supplier === 'Supplier B' ? .62 : 0) + gauss(0, .24), 1.3, 3.6);
  const dryTemp = L.wet ? clamp(60 + gauss(0, 1.6) + (rnd() < .06 ? 4.5 : 0), 54, 67) : null;
  const tempOff = dryTemp == null ? 0 : Math.abs(dryTemp - 60);
  const manual = Math.max(0, Math.round((lineKey === 'C' ? 3 : 5) + (night ? 5 : 1) + gauss(0, 2)));
  const exceptions = poisson(.6 + manual * .14 + (moisture > 2.8 ? 1.4 : 0));
  const rework = moisture > 3.05;
  const devCount = poisson(.05 + (moisture > 2.9 ? .55 : 0) + (tempOff > 3 ? .5 : 0) + (night ? .07 : 0));
  const devs = [];
  for (let i = 0; i < devCount; i++) {
    let cat = moisture > 2.9 && i === 0 ? 'Materials' : tempOff > 3 && i === 0 ? 'Process' : (night && rnd() < .5 ? 'Documentation' : pick(['Equipment', 'Documentation', 'Environment', 'Equipment']));
    devs.push({ id: 'DEV-' + (++devSeq), cat, frac: .2 + rnd() * .7 });
  }
  const yld = clamp(98.6 - 3.4 * Math.max(0, moisture - 2.3) - .45 * tempOff - (rework ? 1.2 : 0) + gauss(0, .55), 88, 99.9);
  const perf = clamp(.9 + gauss(0, .035) - devCount * .02, .7, .99);
  const avail = clamp(L.avail + gauss(0, .035) - (rework ? .05 : 0), .6, .97);
  const oee = avail * perf * (yld / 100) * 100;
  const cycle = L.plan / perf * (1 + gauss(.02, .03)) + (rework ? 5 : 0) + devCount * 1.5;
  const end = new Date(start.getTime() + cycle * HOUR);
  const review = clamp(.55 + exceptions * .32 + devCount * .45 + gauss(0, .15), .3, 8);
  const assay = clamp(99.8 + gauss(0, .9), 94.5, 102.5);
  const dissolution = clamp(91 - Math.max(0, moisture - 2.4) * 7 + gauss(0, 2.2), 70, 99);
  const labReady = new Date(end.getTime() + (1.4 + rnd() * 1.3) * DAY);
  const devClose = new Date(labReady.getTime() + devCount * (1.2 + rnd()) * DAY);
  const releaseAt = new Date(Math.max(labReady, devClose) + (.4 + review * .35 + rnd() * .6) * DAY);
  const rejected = yld < 91 || assay < 95 || dissolution < 75;
  const b = { id: '', line: lineKey, product: pick(L.products), shift, supplier, moisture, dryTemp, manual, exceptions, rework, devs, deviations: devCount,
    yield: yld, oee, cycle, review, assay, dissolution, start, end, labReady, devClose, releaseAt, rejected,
    lead: (releaseAt - end) / DAY, apiLot: (supplier === 'Supplier A' ? 'SA-' : 'SB-') + (24000 + Math.floor(rnd() * 900)), rft: devCount === 0 && !rework };
  b.events = buildEvents(b);
  return b;
}
function buildEvents(b) {
  const L = LINES[b.line], E = [], dur = b.end - b.start;
  L.steps.forEach((s, i) => E.push({ t: new Date(b.start.getTime() + dur * i / L.steps.length), src: 'MES', txt: `${s} started on ${L.name}`, b }));
  if (L.wet && b.moisture > 2.9) E.push({ t: new Date(b.start.getTime() + dur * .45), src: 'Historian', txt: `Blend moisture ${b.moisture.toFixed(2)}% above alert limit`, b, warn: true });
  b.devs.forEach(d => E.push({ t: new Date(b.start.getTime() + dur * d.frac), src: 'QMS', txt: `${d.id} raised (${d.cat})`, b, warn: true }));
  E.push({ t: b.end, src: 'MES', txt: `Batch completed, yield ${b.yield.toFixed(1)}%, ${b.exceptions} EBR exception${b.exceptions === 1 ? '' : 's'}`, b });
  E.push({ t: b.labReady, src: 'LIMS', txt: `Results posted: assay ${b.assay.toFixed(1)}%, dissolution ${b.dissolution.toFixed(0)}%`, b, warn: b.rejected });
  if (b.deviations) E.push({ t: b.devClose, src: 'QMS', txt: `${b.deviations} deviation${b.deviations > 1 ? 's' : ''} closed`, b });
  E.push({ t: b.releaseAt, src: 'ERP', txt: b.rejected ? 'Batch rejected by QA' : `Released to stock, lead time ${b.lead.toFixed(1)} days`, b, warn: b.rejected, good: !b.rejected });
  return E;
}
function statusOf(b, now) {
  if (now < b.start) return 'Planned';
  if (now < b.end) return 'In progress';
  if (now < b.labReady) return 'Awaiting lab results';
  if (b.rejected && now >= b.releaseAt) return 'Rejected';
  if (b.deviations && now < b.devClose) return 'Deviation open';
  if (now < b.releaseAt) return 'Awaiting QA review';
  return b.rejected ? 'Rejected' : 'Released';
}
const STATUS_CLS = { 'In progress': 'run', 'Awaiting lab results': 'wait', 'Awaiting QA review': 'wait', 'Deviation open': 'warn', 'Released': 'ok', 'Rejected': 'bad', 'Planned': 'wait' };

let now = new Date(); now.setMinutes(0, 0, 0);
const t0 = new Date(now.getTime() - 63 * DAY);
const lastByLine = {};
function extend(lineKey, until) {
  let last = lastByLine[lineKey];
  let t = last ? new Date(last.end.getTime() + (LINES[lineKey].co[0] + rnd() * (LINES[lineKey].co[1] - LINES[lineKey].co[0])) * HOUR) : new Date(t0.getTime() + rnd() * 10 * HOUR);
  while (t <= until) {
    const b = makeBatch(lineKey, t);
    b.id = 'B26-' + String(++seq).padStart(4, '0');
    batches.push(b); lastByLine[lineKey] = b;
    t = new Date(b.end.getTime() + (LINES[lineKey].co[0] + rnd() * (LINES[lineKey].co[1] - LINES[lineKey].co[0])) * HOUR);
  }
}
LINE_KEYS.forEach(k => extend(k, now));
batches.sort((a, b) => a.start - b.start);

/* ---------- state ---------- */
const F = { range: 28, line: 'all', product: 'all', shift: 'all', supplier: 'all', cat: null };
const UI = { trend: 'yield', sx: 'moisture', sy: 'yield', color: 'supplier', sort: 'end', dir: -1, rows: window.innerWidth < 640 ? 4 : 6, playing: true, speed: 1, newIds: new Set(), selected: null };

function inFilter(b) {
  return (F.line === 'all' || b.line === F.line) && (F.product === 'all' || b.product === F.product) && (F.shift === 'all' || b.shift === F.shift) &&
    (F.supplier === 'all' || b.supplier === F.supplier) && (!F.cat || b.devs.some(d => d.cat === F.cat));
}
const completedIn = (from, to) => batches.filter(b => b.end <= now && b.end > from && b.end <= to && inFilter(b));
const fmt = (v, d) => v == null || isNaN(v) ? '–' : Number(v).toFixed(d);
const fTime = d => d.toLocaleString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fShort = d => d.toLocaleString('en-IE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fClock = d => d.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' });
const fDate = d => d.toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function pearson(xs, ys) {
  const n = xs.length; if (n < 5) return NaN;
  const mx = mean(xs), my = mean(ys); let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; a += dx * dy; b += dx * dx; c += dy * dy; }
  return b && c ? a / Math.sqrt(b * c) : NaN;
}
const val = (b, k) => k === 'lead' ? (b.releaseAt <= now ? b.lead : null) : b[k];

/* ---------- helpers ---------- */
const COLORS = { line: { A: 'var(--db-c1)', B: 'var(--db-c2)', C: 'var(--db-c3)' }, shift: { Day: 'var(--db-c1)', Night: 'var(--db-c2)' }, supplier: { 'Supplier A': 'var(--db-c1)', 'Supplier B': 'var(--db-c2)' } };
const groupOf = (b, by) => by === 'line' ? b.line : by === 'shift' ? b.shift : b.supplier;
const groupLabel = (g, by) => by === 'line' ? `${LINES[g].name} · ${LINES[g].kind}` : g;
function ticks(lo, hi, n) {
  const span = hi - lo || 1, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), r = step0 / mag;
  const step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(+t.toFixed(10));
  return out;
}
function ext(a, padFrac = .08) { let lo = Math.min(...a), hi = Math.max(...a); if (lo === hi) { lo -= 1; hi += 1; } const p = (hi - lo) * padFrac; return [lo - p, hi + p]; }
const tip = $('#db-tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const r = root.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  let lx = x - r.left + 14, ly = y - r.top - h - 12;
  if (lx + w > r.width - 8) lx = x - r.left - w - 14;
  if (ly < 4) ly = y - r.top + 16;
  tip.style.left = lx + 'px'; tip.style.top = ly + 'px';
}
const hideTip = () => { tip.hidden = true; };
function legend(el, items) { el.innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join(''); }
const rangeSet = () => { const from = new Date(now - F.range * DAY); return { from, cur: completedIn(from, now), prev: completedIn(new Date(from - F.range * DAY), from) }; };
function buckets(from, n, f) { const span = (now - from) / n; return Array.from({ length: n }, (_, i) => f(completedIn(new Date(from.getTime() + i * span), new Date(from.getTime() + (i + 1) * span)))); }
function spark(vals) {
  const v = vals.filter(x => !isNaN(x)); if (v.length < 2) return '<svg class="db-spark"></svg>';
  const lo = Math.min(...v), hi = Math.max(...v), W = 100, H = 28;
  const pts = vals.map((x, i) => isNaN(x) ? null : [i / (vals.length - 1) * W, H - 4 - (hi === lo ? .5 : (x - lo) / (hi - lo)) * (H - 8)]).filter(Boolean);
  const last = pts[pts.length - 1];
  return `<svg class="db-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon class="db-spark-a" points="0,${H} ${pts.map(p => p.join(',')).join(' ')} ${W},${H}"/><polyline points="${pts.map(p => p.join(',')).join(' ')}" vector-effect="non-scaling-stroke"/><circle cx="${last[0]}" cy="${last[1]}" r="2.4"/></svg>`;
}
function delta(v, p, d, good) {
  if (isNaN(v) || isNaN(p)) return '<span class="db-delta">No prior data</span>';
  const dl = v - p, flat = Math.abs(dl) < Math.pow(10, -d) / 2, better = (dl > 0) === (good === 'up');
  return `<span class="db-delta ${flat ? '' : better ? 'good' : 'bad'}">${flat ? '■ no change' : (dl > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(dl), d)} <span>vs prior ${F.range} days</span></span>`;
}

/* ---------- speedometer gauges + lead-time tile ---------- */
const GAUGES = [
  { k: 'oee', n: 'OEE', u: '%', d: 1, min: 40, max: 90, bands: [55, 65], good: 'up', f: s => mean(s.map(b => b.oee)), src: 'MES · Historian', tgt: 'Target 65%' },
  { k: 'rft', n: 'Right first time', u: '%', d: 0, min: 50, max: 100, bands: [80, 90], good: 'up', f: s => s.length ? s.filter(b => b.rft).length / s.length * 100 : NaN, src: 'MES · QMS', tgt: 'Target 90%' },
  { k: 'yield', n: 'Average yield', u: '%', d: 1, min: 90, max: 100, bands: [95, 97], good: 'up', f: s => mean(s.map(b => b.yield)), src: 'MES', tgt: 'Target 97%' }
];
const polar = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
function arc(cx, cy, r, a0, a1) { const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
function gaugeSVG(G) {
  const cx = 100, cy = 100, r = 78, ang = v => Math.PI + (clamp(v, G.min, G.max) - G.min) / (G.max - G.min) * Math.PI;
  const [b1, b2] = G.bands;
  const zones = `<path class="gz bad" d="${arc(cx, cy, r + 13, ang(G.min), ang(b1) - .015)}"/><path class="gz warn" d="${arc(cx, cy, r + 13, ang(b1) + .015, ang(b2) - .015)}"/><path class="gz good" d="${arc(cx, cy, r + 13, ang(b2) + .015, ang(G.max))}"/>`;
  const tk = [G.min, b1, b2, G.max].map(v => { const [x, y] = polar(cx, cy, r - 22, ang(v)); return `<text class="g-tk" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${v}</text>`; }).join('');
  return `<svg viewBox="0 0 200 116" class="db-gauge" role="img" aria-label="${G.n} gauge"><path class="g-track" d="${arc(cx, cy, r, Math.PI, 2 * Math.PI)}"/><path class="g-val" d=""/>${zones}${tk}<g class="g-needle" style="transform-origin:${cx}px ${cy}px"><path d="M${cx - 4} ${cy} L${cx} ${cy - r + 6} L${cx + 4} ${cy} Z"/><circle cx="${cx}" cy="${cy}" r="7"/></g></svg>`;
}
function renderGauges() {
  const { from, cur, prev } = rangeSet();
  $('#db-count').textContent = `${cur.length} batches completed in the last ${F.range} days`;
  const wrap = $('#db-gauges');
  if (!wrap.children.length) {
    wrap.innerHTML = GAUGES.map(G => `<div class="db-gcard" data-g="${G.k}"><div class="db-kpi-top"><span>${G.n}</span><span class="db-src">${G.src}</span></div>${gaugeSVG(G)}<div class="db-gv"><b></b><span class="db-gs"></span></div><div class="db-gd"></div><div class="db-gsp"></div></div>`).join('') +
      `<div class="db-gcard db-lead"><div class="db-kpi-top"><span>Release lead time</span><span class="db-src">LIMS · QMS · ERP</span></div><div class="db-lead-v"><b></b><small>days, median</small></div><div class="db-gd"></div><div class="db-gsp tall"></div><p class="db-muted">From end of manufacture to release</p></div>`;
  }
  GAUGES.forEach(G => {
    const card = $(`[data-g="${G.k}"]`), v = G.f(cur), p = G.f(prev);
    const t = isNaN(v) ? 0 : (clamp(v, G.min, G.max) - G.min) / (G.max - G.min);
    card.querySelector('.g-needle').style.transform = `rotate(${(-90 + t * 180).toFixed(1)}deg)`;
    const a0 = Math.PI, a1 = Math.PI + Math.max(.001, t) * Math.PI;
    card.querySelector('.g-val').setAttribute('d', arc(100, 100, 78, a0, a1));
    const zone = isNaN(v) ? '' : v >= G.bands[1] ? 'good' : v >= G.bands[0] ? 'warn' : 'bad';
    card.querySelector('.db-gv b').textContent = isNaN(v) ? '–' : fmt(v, G.d) + G.u;
    const gs = card.querySelector('.db-gs'); gs.className = 'db-gs ' + zone; gs.textContent = zone === 'good' ? '● On target' : zone === 'warn' ? '● Watch' : zone === 'bad' ? '● Below target' : '';
    card.querySelector('.db-gd').innerHTML = delta(v, p, G.d, G.good) + `<span class="db-tgt">${G.tgt}</span>`;
    card.querySelector('.db-gsp').innerHTML = spark(buckets(from, 8, G.f));
  });
  const lf = s => median(s.filter(b => b.releaseAt <= now).map(b => b.lead));
  const lc = $('.db-lead'), lv = lf(cur);
  lc.querySelector('.db-lead-v b').textContent = fmt(lv, 1);
  lc.querySelector('.db-gd').innerHTML = delta(lv, lf(prev), 1, 'down');
  lc.querySelector('.db-gsp').innerHTML = spark(buckets(from, 8, lf));
}

/* ---------- stacked bar: output by line ---------- */
function renderBars() {
  const svg = $('#db-bars'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const from = new Date(now - F.range * DAY), n = F.range === 14 ? 7 : F.range === 28 ? 4 : 8, span = (now - from) / n;
  const keys = LINE_KEYS.filter(k => F.line === 'all' || F.line === k);
  legend($('#db-bars-leg'), keys.map(k => [COLORS.line[k], `${LINES[k].name} · ${LINES[k].kind}`]));
  const data = Array.from({ length: n }, (_, i) => { const a = new Date(from.getTime() + i * span), z = new Date(from.getTime() + (i + 1) * span); const set = completedIn(a, z); return { a, z, by: keys.map(k => set.filter(b => b.line === k)), y: mean(set.map(b => b.yield)) }; });
  const max = Math.max(1, ...data.map(d => d.by.reduce((s, x) => s + x.length, 0)));
  const m = { l: 34, r: 8, t: 34, b: 30 }, ih = H - m.t - m.b, bw = Math.min(56, (W - m.l - m.r) / n * .62);
  const yt = ticks(0, max, 4);
  const top = Math.max(max, yt[yt.length - 1]), y = v => H - m.b - v / top * ih;
  let g = yt.map(t => `<line class="db-gl" x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}"/><text class="db-ax" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('');
  g += `<line class="db-base" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/><text class="db-ax db-axl" x="${m.l}" y="10">Batches completed</text>`;
  data.forEach((d, i) => {
    const cx = m.l + (i + .5) * (W - m.l - m.r) / n; let acc = 0;
    const total = d.by.reduce((s, x) => s + x.length, 0);
    d.by.forEach((set, j) => {
      if (!set.length) return;
      const y0 = y(acc), y1 = y(acc + set.length), last = acc + set.length === total; acc += set.length;
      const h = Math.max(0, y0 - y1 - 2), rx = last ? 4 : 0;
      g += `<path class="db-bar" data-tip="${esc(`<b>${LINES[keys[j]].name}</b><br>${fDate(d.a)} – ${fDate(d.z)}<br>${set.length} batch${set.length > 1 ? 'es' : ''}, average yield ${fmt(mean(set.map(b => b.yield)), 1)}%`)}" fill="${COLORS.line[keys[j]]}" d="M${cx - bw / 2} ${y1 + h} V${y1 + rx} Q${cx - bw / 2} ${y1} ${cx - bw / 2 + rx} ${y1} H${cx + bw / 2 - rx} Q${cx + bw / 2} ${y1} ${cx + bw / 2} ${y1 + rx} V${y1 + h} Z"/>`;
    });
    if (total) g += `<text class="db-ax db-bart" x="${cx}" y="${y(total) - 6}" text-anchor="middle">${total}</text>`;
    g += `<text class="db-ax" x="${cx}" y="${H - m.b + 18}" text-anchor="middle">${fDate(d.a)}</text>`;
  });
  svg.innerHTML = g;
  svg.onmousemove = e => { const t = e.target.closest('.db-bar'); if (t) showTip(t.dataset.tip, e.clientX, e.clientY); else hideTip(); };
  svg.onmouseleave = hideTip;
}

/* ---------- donut: batch status ---------- */
const STATUS_ORDER = [['In progress', 'var(--db-c1)'], ['Awaiting lab results', 'var(--db-n1)'], ['Awaiting QA review', 'var(--db-n2)'], ['Deviation open', 'var(--db-warn)'], ['Released', 'var(--db-good)'], ['Rejected', 'var(--db-bad)']];
function renderDonut() {
  const from = new Date(now - F.range * DAY);
  const set = batches.filter(b => b.start <= now && b.end > from && inFilter(b));
  const cnt = {}; set.forEach(b => { const s = statusOf(b, now); cnt[s] = (cnt[s] || 0) + 1; });
  const total = set.length || 1, R = 70, w = 22, C = 2 * Math.PI * R;
  let off = 0, segs = '';
  STATUS_ORDER.forEach(([s, c]) => {
    const n = cnt[s] || 0; if (!n) return;
    const len = n / total * C, gap = Math.min(3, len * .4);
    segs += `<circle class="db-seg" r="${R}" cx="90" cy="90" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${(len - gap).toFixed(2)} ${(C - len + gap).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 90 90)" data-tip="${esc(`<b>${s}</b><br>${n} batch${n > 1 ? 'es' : ''} (${Math.round(n / total * 100)}%)`)}"/>`;
    off += len;
  });
  const pipe = (cnt['In progress'] || 0) + (cnt['Awaiting lab results'] || 0) + (cnt['Awaiting QA review'] || 0) + (cnt['Deviation open'] || 0);
  $('#db-donut').innerHTML = `<svg viewBox="0 0 180 180" role="img" aria-label="Batch status breakdown"><circle r="${R}" cx="90" cy="90" fill="none" class="db-ring" stroke-width="${w}"/>${segs}<text x="90" y="86" text-anchor="middle" class="db-dn-v">${pipe}</text><text x="90" y="106" text-anchor="middle" class="db-ax">not yet released</text></svg>`;
  $('#db-donut-leg').innerHTML = STATUS_ORDER.filter(([s]) => cnt[s]).map(([s, c]) => `<li><i style="background:${c}"></i><span>${s}</span><b>${cnt[s]}</b></li>`).join('');
  const svg = $('#db-donut svg');
  svg.onmousemove = e => { const t = e.target.closest('.db-seg'); if (t) showTip(t.dataset.tip, e.clientX, e.clientY); else hideTip(); };
  svg.onmouseleave = hideTip;
}

/* ---------- correlation explorer ---------- */
const SM = ['moisture', 'yield', 'exceptions', 'review', 'lead', 'oee'];
const PAIRS = [['moisture', 'yield'], ['exceptions', 'review'], ['moisture', 'exceptions'], ['review', 'lead'], ['exceptions', 'lead'], ['oee', 'yield']];
function strength(r) { const a = Math.abs(r); return a >= .7 ? 'strong' : a >= .45 ? 'moderate' : a >= .25 ? 'weak' : 'no clear'; }
function sentence(xk, yk, r) {
  const X = METRICS[xk], Y = METRICS[yk], s = strength(r);
  if (s === 'no clear') return `No clear link between ${X.n.toLowerCase()} and ${Y.n.toLowerCase()} in these batches.`;
  return `${s[0].toUpperCase() + s.slice(1)} link: higher ${X.n.toLowerCase()} goes with ${r > 0 ? 'higher' : 'lower'} ${Y.n.toLowerCase()}.`;
}
function scatterData(xk, yk) { const from = new Date(now - F.range * DAY); return batches.filter(b => b.end <= now && b.end > from && inFilter(b) && val(b, xk) != null && val(b, yk) != null); }
function renderInsights() {
  const res = PAIRS.map(([x, y]) => { const d = scatterData(x, y); return { x, y, n: d.length, r: pearson(d.map(b => val(b, x)), d.map(b => val(b, y))) }; })
    .filter(p => !isNaN(p.r) && p.n >= 8).sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 3);
  $('#db-insights').innerHTML = res.length ? res.map(p => `<button type="button" class="db-ins${p.x === UI.sx && p.y === UI.sy ? ' on' : ''}" data-x="${p.x}" data-y="${p.y}"><b>r = ${p.r.toFixed(2)}</b><span>${esc(METRICS[p.x].s || METRICS[p.x].n)} → ${esc(METRICS[p.y].s || METRICS[p.y].n)}</span><small>${strength(p.r)} · ${p.n} batches</small></button>`).join('') : '<p class="db-empty">Not enough batches for these filters.</p>';
}
function renderScatter() {
  const svg = $('#db-scatter'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const xk = UI.sx, yk = UI.sy, X = METRICS[xk], Y = METRICS[yk], by = UI.color, data = scatterData(xk, yk);
  const groups = [...new Set(data.map(b => groupOf(b, by)))].sort();
  legend($('#db-sc-leg'), groups.map(g => [COLORS[by][g], groupLabel(g, by)]));
  const xsV = data.map(b => val(b, xk)), ysV = data.map(b => val(b, yk)), r = pearson(xsV, ysV);
  $('#db-r').innerHTML = isNaN(r) ? '<b>r = –</b><span>Need at least 5 batches</span>' : `<b>r = ${r.toFixed(2)}</b><span>${esc(sentence(xk, yk, r))}</span>`;
  if (data.length < 2) { svg.innerHTML = `<text class="db-ax" x="${W / 2}" y="${H / 2}" text-anchor="middle">No batches match these filters</text>`; return; }
  const m = { l: 42, r: 12, t: 20, b: 34 }, [xlo, xhi] = ext(xsV), [ylo, yhi] = ext(ysV);
  const xs = v => m.l + (v - xlo) / (xhi - xlo) * (W - m.l - m.r), ys = v => H - m.b - (v - ylo) / (yhi - ylo) * (H - m.t - m.b);
  let g = '';
  ticks(ylo, yhi, 4).forEach(t => { g += `<line class="db-gl" x1="${m.l}" x2="${W - m.r}" y1="${ys(t)}" y2="${ys(t)}"/><text class="db-ax" x="${m.l - 7}" y="${ys(t) + 4}" text-anchor="end">${fmt(t, (yhi - ylo) < 5 ? 1 : 0)}</text>`; });
  ticks(xlo, xhi, W < 520 ? 3 : 5).forEach(t => { g += `<text class="db-ax" x="${xs(t)}" y="${H - m.b + 18}" text-anchor="middle">${fmt(t, (xhi - xlo) < 5 ? 1 : 0)}</text>`; });
  g += `<line class="db-base" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/><text class="db-ax db-axl" x="${m.l}" y="11">${esc(Y.n)}${Y.u ? ' (' + Y.u + ')' : ''}</text><text class="db-ax db-axl" x="${W - m.r}" y="${H - 3}" text-anchor="end">${esc(X.n)}${X.u ? ' (' + X.u + ')' : ''}</text>`;
  if (!isNaN(r)) { const mx = mean(xsV), my = mean(ysV); let a = 0, b = 0; xsV.forEach((x, i) => { a += (x - mx) * (ysV[i] - my); b += (x - mx) ** 2; }); const sl = b ? a / b : 0; g += `<line class="db-fit" x1="${xs(xlo)}" y1="${ys(my + sl * (xlo - mx))}" x2="${xs(xhi)}" y2="${ys(my + sl * (xhi - mx))}"/>`; }
  const jit = (b, k) => k === 'exceptions' ? ((parseInt(b.id.slice(-3), 10) * 37 % 11) - 5) * .9 : 0;
  const pts = data.map(b => ({ b, x: xs(val(b, xk)) + jit(b, xk), y: ys(val(b, yk)) + jit(b, yk) * .7 }));
  g += pts.map(p => `<circle class="db-pt${UI.newIds.has(p.b.id) ? ' db-new' : ''}" data-id="${p.b.id}" cx="${p.x}" cy="${p.y}" r="4.5" fill="${COLORS[by][groupOf(p.b, by)]}"/>`).join('');
  svg.innerHTML = g;
  svg.onmousemove = e => {
    const rc = svg.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top; let best = null, bd = 400;
    pts.forEach(p => { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < bd) { bd = d; best = p; } });
    $$('.db-hot', svg).forEach(c => c.classList.remove('db-hot'));
    svg._best = best;
    if (best) { svg.querySelector(`[data-id="${best.b.id}"]`).classList.add('db-hot'); svg.style.cursor = 'pointer'; showTip(`<b>${best.b.id}</b> · ${LINES[best.b.line].name}<br>${X.s || X.n}: <b>${fmt(val(best.b, xk), X.d)}</b> · ${Y.s || Y.n}: <b>${fmt(val(best.b, yk), Y.d)}</b><br>${best.b.shift} shift · ${best.b.supplier}<br><span class="db-tip-h">Click to open batch</span>`, e.clientX, e.clientY); }
    else { svg.style.cursor = 'default'; hideTip(); }
  };
  svg.onmouseleave = () => { hideTip(); $$('.db-hot', svg).forEach(c => c.classList.remove('db-hot')); };
  svg.onclick = () => { if (svg._best) openBatch(svg._best.b); };
}

/* ---------- deviation bars ---------- */
function renderPareto() {
  const from = new Date(now - F.range * DAY);
  const set = batches.filter(b => b.start <= now && b.end > from && (F.line === 'all' || b.line === F.line) && (F.shift === 'all' || b.shift === F.shift));
  const cnt = {}; CATS.forEach(c => cnt[c] = 0);
  set.forEach(b => b.devs.forEach(d => { if (b.start.getTime() + (b.end - b.start) * d.frac <= now) cnt[d.cat]++; }));
  const rows = CATS.map(c => [c, cnt[c]]).sort((a, b) => b[1] - a[1]), max = rows[0][1] || 1;
  $('#db-pareto').innerHTML = rows.map(([c, n]) => `<button type="button" class="db-par${F.cat === c ? ' on' : ''}" data-cat="${c}" aria-pressed="${F.cat === c}"><span class="db-par-t"><span>${c}</span><b>${n}</b></span><span class="db-par-track"><i style="width:${n / max * 100}%"></i></span></button>`).join('');
  $('#db-cat-chip').hidden = !F.cat; $('#db-cat-chip span').textContent = F.cat || '';
}

/* ---------- table ---------- */
const COLS = [['id', 'Batch'], ['product', 'Product'], ['yield', 'Yield %', 1], ['deviations', 'Deviations', 0], ['status', 'Status']];
function renderTable() {
  const from = new Date(now - F.range * DAY);
  let rows = batches.filter(b => b.start <= now && b.end > from && inFilter(b)).map(b => ({ b, status: statusOf(b, now) }));
  const k = UI.sort, dir = UI.dir;
  rows.sort((p, q) => { let a = k === 'status' ? p.status : p.b[k], c = k === 'status' ? q.status : q.b[k]; if (a instanceof Date) { a = +a; c = +c; } return (a > c ? 1 : a < c ? -1 : 0) * dir; });
  $('#db-thead').innerHTML = '<tr>' + COLS.map(([c, n, d]) => `<th scope="col" class="${d != null ? 'num' : ''}"><button type="button" data-sort="${c}" aria-sort="${UI.sort === c ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${n}${UI.sort === c ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('') + '</tr>';
  $('#db-tbody').innerHTML = rows.slice(0, UI.rows).map(({ b, status }) => {
    const prog = status === 'In progress' ? Math.round((now - b.start) / (b.end - b.start) * 100) : null;
    return `<tr data-id="${b.id}" tabindex="0" class="${UI.newIds.has(b.id) ? 'db-rownew' : ''}"><td data-l="Batch"><b>${b.id}</b><br><span class="db-muted">${LINES[b.line].name} · ${b.shift}</span></td><td data-l="Product">${esc(b.product)}</td>` +
      `<td class="num" data-l="Yield %">${b.end <= now ? fmt(b.yield, 1) : '–'}</td><td class="num" data-l="Deviations">${b.devs.filter(d => b.start.getTime() + (b.end - b.start) * d.frac <= now).length}</td>` +
      `<td data-l="Status"><span class="db-st ${STATUS_CLS[status]}">${status}${prog != null ? ' · ' + prog + '%' : ''}</span></td></tr>`;
  }).join('') || `<tr><td colspan="${COLS.length}" class="db-empty">No batches match these filters.</td></tr>`;
  $('#db-more').hidden = rows.length <= UI.rows;
  $('#db-more').textContent = `Show more (${rows.length - UI.rows} more)`;
}

/* ---------- lines now ---------- */
function renderLive() {
  $('#db-clock').textContent = fTime(now);
  $('#db-lines').innerHTML = LINE_KEYS.map(k => {
    const L = LINES[k], b = batches.find(x => x.line === k && x.start <= now && x.end > now);
    if (!b) { const nx = batches.find(x => x.line === k && x.start > now); return `<div class="db-line"><div class="db-line-h"><b>${L.name}</b><span class="db-st wait">Changeover</span></div><p class="db-line-p">${L.kind}${nx ? ' · next batch ' + fClock(nx.start) : ''}</p><div class="db-steps">${L.steps.map(s => `<span title="${s}"></span>`).join('')}</div></div>`; }
    const pr = (now - b.start) / (b.end - b.start), si = Math.min(L.steps.length - 1, Math.floor(pr * L.steps.length));
    return `<button type="button" class="db-line" data-id="${b.id}"><div class="db-line-h"><b>${L.name}</b><span class="db-st run">${Math.round(pr * 100)}%</span></div><p class="db-line-p">${b.id} · ${esc(b.product)}</p>` +
      `<div class="db-steps">${L.steps.map((s, i) => `<span class="${i < si ? 'done' : i === si ? 'now' : ''}" title="${s}"></span>`).join('')}</div><p class="db-line-s">${L.steps[si]} · ends ${fClock(b.end)}</p></button>`;
  }).join('');
}

/* ---------- batch drawer ---------- */
const drawer = document.getElementById('db-drawer');
let lastFocus = null;
function openBatch(b, refresh) {
  if (typeof b === 'string') b = batches.find(x => x.id === b); if (!b) return;
  if (!refresh) lastFocus = document.activeElement;
  UI.selected = b.id;
  const st = statusOf(b, now), done = b.end <= now, L = LINES[b.line], lab = now >= b.labReady, half = now > b.start.getTime() + (b.end - b.start) * .5;
  const row = (n, v, lim, ok, src) => `<tr><td>${n}</td><td class="num">${v}</td><td>${lim}</td><td>${ok == null ? '<span class="db-st wait">Pending</span>' : ok ? '<span class="db-st ok">OK</span>' : '<span class="db-st warn">Outside</span>'}</td><td><span class="db-srcchip s-${src.toLowerCase()}">${src}</span></td></tr>`;
  const devs = b.devs.filter(d => b.start.getTime() + (b.end - b.start) * d.frac <= now);
  $('.db-dr-body', drawer).innerHTML = `
   <div class="db-dr-h"><div><p class="db-k">${L.name} · ${b.shift} shift · ${esc(b.supplier)}</p><h3 id="db-dr-title">${b.id}</h3><p>${esc(b.product)}</p></div><span class="db-st ${STATUS_CLS[st]}">${st}</span></div>
   <div class="db-dr-kpis"><div><b>${done ? fmt(b.yield, 1) + '%' : '–'}</b><span>Yield</span></div><div><b>${done ? fmt(b.oee, 1) + '%' : '–'}</b><span>OEE</span></div><div><b>${now >= b.releaseAt ? fmt(b.lead, 1) + ' d' : '–'}</b><span>Release lead</span></div></div>
   <h4>Quality checks</h4>
   <table class="db-dt"><thead><tr><th>Parameter</th><th class="num">Value</th><th>Limit</th><th>Check</th><th>Source</th></tr></thead><tbody>
    ${row('Blend moisture', half ? fmt(b.moisture, 2) + ' %' : '–', '≤ 3.0 %', half ? b.moisture <= 3.0 : null, 'Historian')}
    ${row('Assay', lab ? fmt(b.assay, 1) + ' %' : '–', '95–105 %', lab ? b.assay >= 95 && b.assay <= 105 : null, 'LIMS')}
    ${row('Dissolution', lab ? fmt(b.dissolution, 0) + ' %' : '–', '≥ 80 %', lab ? b.dissolution >= 80 : null, 'LIMS')}
   </tbody></table>
   <h4>Batch record</h4>
   <ul class="db-facts"><li><span>EBR exceptions</span><b>${done ? b.exceptions : '–'}</b><span class="db-srcchip s-mes">MES</span></li><li><span>QA review time</span><b>${done ? fmt(b.review, 2) + ' h' : '–'}</b><span class="db-srcchip s-mes">MES</span></li>
   ${devs.length ? devs.map(d => `<li><span>${d.id}</span><b>${d.cat} · ${now >= b.devClose ? 'closed' : 'open'}</b><span class="db-srcchip s-qms">QMS</span></li>`).join('') : '<li><span>Deviations</span><b>None</b><span class="db-srcchip s-qms">QMS</span></li>'}</ul>
   <p class="db-muted" style="margin-top:16px">Sample data. In a connected plant each value arrives automatically from the system tagged beside it.</p>`;
  if (refresh) return;
  drawer.hidden = false; requestAnimationFrame(() => drawer.classList.add('open'));
  $('.db-dr-close', drawer).focus();
}
function closeBatch() { drawer.classList.remove('open'); UI.selected = null; setTimeout(() => { drawer.hidden = true; }, 200); if (lastFocus) lastFocus.focus(); }

/* ---------- wiring ---------- */
function renderAll() { renderLive(); renderGauges(); renderBars(); renderDonut(); renderInsights(); renderScatter(); renderPareto(); renderTable(); }
$('#db-filters').addEventListener('change', e => { const k = e.target.dataset.f; if (!k) return; F[k] = k === 'range' ? Number(e.target.value) : e.target.value; UI.rows = window.innerWidth < 640 ? 4 : 6; renderAll(); });
$('#db-reset').addEventListener('click', () => { Object.assign(F, { range: 28, line: 'all', shift: 'all', cat: null }); $$('#db-filters select').forEach(s => { s.value = s.dataset.f === 'range' ? '28' : 'all'; }); renderAll(); });
['#db-sx', '#db-sy', '#db-color'].forEach(id => $(id).addEventListener('change', () => { UI.sx = $('#db-sx').value; UI.sy = $('#db-sy').value; UI.color = $('#db-color').value; renderInsights(); renderScatter(); }));
root.addEventListener('click', e => {
  const ins = e.target.closest('.db-ins'); if (ins) { UI.sx = ins.dataset.x; UI.sy = ins.dataset.y; $('#db-sx').value = UI.sx; $('#db-sy').value = UI.sy; renderInsights(); renderScatter(); return; }
  const par = e.target.closest('.db-par'); if (par) { F.cat = F.cat === par.dataset.cat ? null : par.dataset.cat; renderAll(); return; }
  const so = e.target.closest('[data-sort]'); if (so) { const k = so.dataset.sort; UI.dir = UI.sort === k ? -UI.dir : (k === 'yield' ? -1 : 1); UI.sort = k; renderTable(); return; }
  const idEl = e.target.closest('[data-id]'); if (idEl && !e.target.closest('svg')) openBatch(idEl.dataset.id);
});
$('#db-tbody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); openBatch(e.target.dataset.id); } });
$('#db-more').addEventListener('click', () => { UI.rows += 6; renderTable(); });
$('#db-cat-chip').addEventListener('click', () => { F.cat = null; renderAll(); });
drawer.addEventListener('click', e => { if (e.target === drawer || e.target.closest('.db-dr-close')) closeBatch(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeBatch(); });

/* ---------- live loop ---------- */
const STEP_MIN = 20, TICK_MS = 3000;
let timer = null;
function tick() {
  const before = now;
  now = new Date(now.getTime() + STEP_MIN * UI.speed * 60e3);
  LINE_KEYS.forEach(k => extend(k, now));
  batches.sort((a, b) => a.start - b.start);
  UI.newIds = new Set(batches.filter(b => b.end > before && b.end <= now).map(b => b.id));
  renderAll();
  if (UI.selected && !drawer.hidden) openBatch(UI.selected, true);
}
function setPlaying(p) {
  UI.playing = p; clearInterval(timer);
  if (p) timer = setInterval(tick, TICK_MS);
  const btn = $('#db-play'); btn.setAttribute('aria-pressed', String(!p)); btn.innerHTML = p ? '<span class="db-ic">❚❚</span> Pause' : '<span class="db-ic">▶</span> Resume';
  $('#db-live').classList.toggle('paused', !p); $('#db-live-t').textContent = p ? 'Live' : 'Paused';
}
$('#db-play').addEventListener('click', () => setPlaying(!UI.playing));
$('#db-speed').addEventListener('change', e => { UI.speed = Number(e.target.value); });
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(timer); else if (UI.playing) setPlaying(true); });

let resizeT = null;
const dashRO = new ResizeObserver(() => { clearTimeout(resizeT); resizeT = setTimeout(() => { renderBars(); renderScatter(); }, 60); });
dashRO.observe($('#db-bars')); dashRO.observe($('#db-scatter'));
renderAll();
setPlaying(!reduce);
}
}
