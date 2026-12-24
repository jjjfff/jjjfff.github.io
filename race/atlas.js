// The map of free drive: a small one in the corner that moves with you, and the whole of it to look over. Tap any road there and the car can be put down on it.
import { COURSES, MAP, PLACES } from './courses.js';
const NS = 'http://www.w3.org/2000/svg', el = (n, at = {}) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); return e; }, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ux = x => (x + 7100) / 10, uy = z => (z + 1200) / 10, wx = u => u * 10 - 7100, wz = v => v * 10 - 1200; // the map counts in tens of metres
const ASK = 'Tap a road to go there', HTML = `<svg id="aSvg" role="application" aria-label="Map of every road. Tap a road to choose it."></svg><header><h2>Map</h2><button id="aClose">Close</button></header>
<div id="aZoom"><button id="aIn" aria-label="Closer">+</button><button id="aOut" aria-label="Further away">−</button><button id="aMe" aria-label="Show my car"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button></div><footer><p id="aSay"></p><button id="aGo" hidden>Drive from here</button></footer>`;

export function makeAtlas({ trk, car, go, close }) {
  const A = { on: false }, box = document.createElement('div'); box.id = 'atlas'; box.hidden = true; box.innerHTML = HTML; document.body.append(box);
  const $ = i => box.querySelector('#' + i), svg = $('aSvg'), v = { x: 0, y: 0, w: 300 }, d = COURSES['Free drive'].d; let W = 1, H = 1, pick = null;
  svg.append(el('image', { href: MAP.file, x: MAP.x, y: MAP.y, width: MAP.w, height: MAP.h, preserveAspectRatio: 'none' }), el('path', { d, class: 'e' }), el('path', { d, class: 'w' }));
  const tags = PLACES.map(([t, x, y, dx, dy]) => { const e = el('text', { 'text-anchor': 'middle' }); e.textContent = t; svg.append(e); return [e, x, y, dx, dy]; });
  const pin = el('path', { class: 'pin', d: 'M0 0C-3-6-8-9-8-15a8 8 0 0 1 16 0C8-9 3-6 0 0z' }), me = el('path', { class: 'me', d: 'M0-11 8 9 0 5-8 9z' }); svg.append(pin, me);
  const most = () => Math.max(MAP.w, MAP.h * W / H), turn = () => Math.atan2(-car.m[2], car.m[8]); // clockwise from north, in radians
  function frame() {
    v.w = clamp(v.w, 60, most()); const h = v.w * H / W, k = v.w / W; v.x = v.w > MAP.w ? (MAP.w - v.w) / 2 : clamp(v.x, 0, MAP.w - v.w); v.y = h > MAP.h ? MAP.y + (MAP.h - h) / 2 : clamp(v.y, MAP.y, MAP.y + MAP.h - h);
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${h}`); svg.style.setProperty('--k', k); for (const [e, x, y, dx, dy] of tags) { e.setAttribute('x', x + dx * k); e.setAttribute('y', y + dy * k); }
    me.setAttribute('transform', `translate(${ux(car.p[0])} ${uy(car.p[2])}) scale(${k}) rotate(${turn() * 57.2958})`); pin.style.display = pick === null ? 'none' : ''; if (pick !== null) pin.setAttribute('transform', `translate(${ux(trk.X[pick])} ${uy(trk.Z[pick])}) scale(${k * 1.25})`);
  }
  const zoom = (f, cx = W / 2, cy = H / 2) => { const w = clamp(v.w * f, 60, most()), k = (v.w - w) / W; v.x += cx * k; v.y += cy * k; v.w = w; frame(); }, centre = () => { v.x = ux(car.p[0]) - v.w / 2; v.y = uy(car.p[2]) - v.w * H / W / 2; frame(); };
  const forget = () => { pick = null; $('aGo').hidden = true; $('aSay').textContent = ASK; };
  function choose(x, y) { const k = v.w / W, X = wx(v.x + x * k), Z = wz(v.y + y * k), i = trk.nearest(X, Z); if (Math.hypot(trk.X[i] - X, trk.Z[i] - Z) / 10 / k > 60) forget(); else { pick = i; $('aGo').hidden = false; $('aSay').textContent = `${(Math.hypot(trk.X[i] - car.p[0], trk.Z[i] - car.p[2]) / 1000).toFixed(1)} km from your car`; } frame(); }
  // one finger moves the map, two pinch it, and a tap chooses a road
  const pts = new Map(), at = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let moved = 0;
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); moved = pts.size ? 99 : 0; pts.set(e.pointerId, at(e)); });
  svg.addEventListener('pointermove', e => { const a = pts.get(e.pointerId); if (!a) return; const b = at(e), k = v.w / W, n = pts.size; moved += Math.hypot(b[0] - a[0], b[1] - a[1]); if (n > 1 || moved > 8) { v.x -= (b[0] - a[0]) / n * k; v.y -= (b[1] - a[1]) / n * k; }
    if (n > 1) { const o = [...pts].find(q => q[0] !== e.pointerId)[1]; zoom(Math.hypot(a[0] - o[0], a[1] - o[1]) / Math.max(20, Math.hypot(b[0] - o[0], b[1] - o[1])), (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); } else frame(); pts.set(e.pointerId, b); });
  for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, e => { const a = pts.get(e.pointerId); pts.delete(e.pointerId); if (a && n === 'pointerup' && moved <= 8) choose(...a); });
  svg.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0015), ...at(e)); }, { passive: false });
  $('aIn').onclick = () => zoom(.6); $('aOut').onclick = () => zoom(1.7); $('aMe').onclick = centre; $('aClose').onclick = () => A.hide(); $('aGo').onclick = () => { const i = pick; A.hide(true); go(i); };
  addEventListener('keydown', e => { if (!A.on || !/^(Escape|KeyM)$/.test(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); A.hide(); }, true);
  const size = () => { const r = svg.getBoundingClientRect(); W = r.width || 1; H = r.height || 1; }; addEventListener('resize', () => { if (A.on) { size(); frame(); } });
  A.show = () => { if (A.on) return; A.on = true; box.hidden = false; forget(); size(); v.w = Math.min(420, 420 * W / H); centre(); }; A.hide = gone => { if (!A.on) return; A.on = false; box.hidden = true; if (!gone) close(); };

  // ---- the small one: about a kilometre of the roads around you, north at the top
  const parts = []; trk.runs.forEach(([a, b], r) => { for (let i = a; i < b - 1; i += 60) { const e = Math.min(b - 1, i + 60), p = new Path2D(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = i; ; q = Math.min(e, q + 4)) { const x = trk.X[q], z = trk.Z[q]; p.lineTo(x, z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); if (q === e) break; } parts.push({ p, x0, x1, z0, z1, main: trk.rank[r] > 2 }); } });
  A.small = (g, w, h, d) => {
    const k = w / 1150, x = car.p[0], z = car.p[2], u = w / 2 / k + 20, t = h / 2 / k + 20, L = parts.filter(q => q.x1 > x - u && q.x0 < x + u && q.z1 > z - t && q.z0 < z + t);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 10); g.clip(); g.fillStyle = '#14171a8c'; g.fillRect(0, 0, w, h); g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - x * k), d * (h / 2 - z * k)); g.lineCap = g.lineJoin = 'round';
    for (const [c, a, b] of [['#14171acc', 6, 7], ['#f6f5f1', 2.2, 3.4]]) { g.strokeStyle = c; for (const q of L) { g.lineWidth = (q.main ? b : a) / k; g.stroke(q.p); } }
    g.setTransform(d, 0, 0, d, d * w / 2, d * h / 2); g.rotate(turn()); g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6.5); g.lineTo(0, 3.5); g.lineTo(-5.5, 6.5); g.closePath(); g.fillStyle = '#e0202b'; g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.fill(); g.stroke(); g.restore(); };
  return A;
}
