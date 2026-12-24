// Free drive: every road on the map at once, joined up where they meet. It answers the same questions as the single road in track.js,
// so the car, the walls and the scenery work on it as they do on a course.
// The roads are kept as runs that follow one another in the same arrays. A run carries straight on through a junction, and a lesser road ends on the middle of a greater one.
import { HALF } from './track.js';
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const EDGE = HALF + .12, RISE = 12, OPEN = 24, CORNER = 5.5, STOP = 3; // as in track.js; the radius of the tarmac where two roads meet; and how far before a closed end the barrier stands

export function makeNet({ D, near }) {
  const n = D.n, ds = D.ds, { runs, rank, join, free } = D.net, C = { bales: [], steel: [], fork: false, low: 0, ...D.course }, ix = i => i < 0 ? 0 : i > n - 1 ? n - 1 : i;
  const X = Float64Array.from(D.x), Z = Float64Array.from(D.z), Y = Float64Array.from(D.y), R = new Uint16Array(n); runs.forEach(([a, b], r) => R.fill(r, a, b));
  const A0 = runs.map(q => q[0]), B0 = runs.map(q => q[1] - 1), along = (i, k) => { const r = R[i]; i += k; return i < A0[r] ? A0[r] : i > B0[r] ? B0[r] : i; };
  const blur = (A, r, it) => { for (; it--;) { const B = new Float64Array(n); for (let u = 0; u < runs.length; u++) { const a = A0[u], b = B0[u], at = i => A[i < a ? a : i > b ? b : i]; let s = 0; for (let k = -r; k <= r; k++) s += at(a + k); for (let i = a; i <= b; i++) { B[i] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } A = B; } return A; };
  const TX = new Float64Array(n), TZ = new Float64Array(n), G = new Float64Array(n); let K = new Float64Array(n), B = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = along(i, -1), b = along(i, 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; Y[i] += .035 * Math.sin(i * .017) + .028 * Math.sin(i * .031 + 1) + .05 * Math.sin(i * .009 + 2); } // an old road is never quite flat
  const slope = (a, b) => { for (let i = a; i <= b; i++) { const p = along(i, -1), q = along(i, 1); G[i] = (Y[q] - Y[p]) / (Math.hypot(X[q] - X[p], Z[q] - Z[p]) || 1); } }; slope(0, n - 1);
  for (let i = 0; i < n; i++) { const a = along(i, -1), b = along(i, 1); K[i] = (TX[a] * TZ[b] - TZ[a] * TX[b]) / (Math.max(1, b - a) * ds); } K = blur(K, 2, 2);
  B = blur(K.map(k => Math.max(-.045, Math.min(.045, k * 3))), 6, 2);

  // ---- which roads pass close to a spot: for each square of ground, up to four of them, each by its nearest sample
  const CELL = 8, REACH = 40, SLOT = 4, gx = Math.floor(Math.min(...runs.map(([a, b]) => Math.min(...X.subarray(a, b)))) / CELL) - 7, gz = Math.floor(Math.min(...runs.map(([a, b]) => Math.min(...Z.subarray(a, b)))) / CELL) - 7;
  let gw = 0, gh = 0; for (let i = 0; i < n; i++) { gw = Math.max(gw, Math.floor(X[i] / CELL) - gx + 8); gh = Math.max(gh, Math.floor(Z[i] / CELL) - gz + 8); }
  const head = new Int32Array(gw * gh).fill(-1); let cells = 0, who = new Int32Array(4e5).fill(-1);
  { let far = new Float32Array(who.length); const step = i => { const cx = Math.floor(X[i] / CELL) - gx, cz = Math.floor(Z[i] / CELL) - gz; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const u = cx + a, v = cz + b, d = ((u + gx + .5) * CELL - X[i]) ** 2 + ((v + gz + .5) * CELL - Z[i]) ** 2; if (d > (REACH + 6) ** 2) continue; let h = head[v * gw + u]; if (h < 0) { h = head[v * gw + u] = cells++ * SLOT; if (h + SLOT > who.length) { const w = new Int32Array(who.length * 2).fill(-1), f = new Float32Array(far.length * 2); w.set(who); f.set(far); who = w; far = f; } }
      let put = -1, worst = -1, wd = d; for (let k = h; k < h + SLOT; k++) { const j = who[k]; if (j < 0) { put = k; break; } if (R[j] === R[i] && Math.abs(i - j) <= 24) { put = d < far[k] ? k : -2; break; } if (far[k] > wd) { wd = far[k]; worst = k; } } if (put === -1) put = worst; if (put >= 0) { who[put] = i; far[put] = d; } } };
    for (let r = 0; r < runs.length; r++) { for (let i = A0[r]; i < B0[r]; i += 3) step(i); step(B0[r]); } who = who.slice(0, cells * SLOT); }

  const l2 = (A, i, t) => t ? A[i] + (A[i + 1] - A[i]) * t : A[i];
  // where a spot lies beside one run: P.i, P.t, how far to the right, and how far past the end
  const P = { i: 0, t: 0, lat: 0, past: 0, tx: 0, tz: 0 }, place = (x, z, i) => { const a0 = A0[R[i]], b0 = B0[R[i]]; let a = 0, b = 0, last = 0, past = 0; if (i === b0) i--;
    for (let c = 0; c < 400; c++) { a = (x - X[i]) * TX[i] + (z - Z[i]) * TZ[i]; b = (x - X[i + 1]) * TX[i + 1] + (z - Z[i + 1]) * TZ[i + 1]; if (a < 0 && last !== 1) { if (i === a0) { past = a; break; } i--; last = -1; } else if (b >= 0 && last !== -1) { if (i + 1 === b0) { past = b; break; } i++; last = 1; } else break; }
    let t = past < 0 ? 0 : past > 0 ? 1 : Math.min(1, Math.max(0, a / (a - b || 1))); if (t === 1) { i++; t = 0; } const tx = l2(TX, i, t), tz = l2(TZ, i, t), q = Math.hypot(tx, tz); P.i = i; P.t = t; P.past = past; P.tx = tx / q; P.tz = tz / q; P.lat = (-(x - l2(X, i, t)) * tz + (z - l2(Z, i, t)) * tx) / q; return P; };
  // the roads around a spot, filled in by around(): sample, fraction, metres to the right, metres past the end, metres beyond the tarmac
  const ci = new Int32Array(SLOT), ct = new Float64Array(SLOT), cl = new Float64Array(SLOT), cp = new Float64Array(SLOT), cu = new Float64Array(SLOT), cx = new Float64Array(SLOT), cz = new Float64Array(SLOT); let cn = 0, lastX = NaN, lastZ = NaN;
  const cellAt = (x, z) => { const u = Math.floor(x / CELL) - gx, v = Math.floor(z / CELL) - gz; return u < 0 || v < 0 || u >= gw || v >= gh ? -1 : head[v * gw + u]; };
  const around = (x, z) => { if (x === lastX && z === lastZ) return cn; lastX = x; lastZ = z; cn = 0; const h = cellAt(x, z); if (h < 0) return 0; for (let k = h; k < h + SLOT && who[k] >= 0; k++) { place(x, z, who[k]); let twin = false; for (let q = 0; q < cn; q++) if (R[ci[q]] === R[P.i] && Math.abs(ci[q] - P.i) < 12) twin = true; if (twin) continue; ci[cn] = P.i; ct[cn] = P.t; cl[cn] = P.lat; cp[cn] = P.past; cx[cn] = P.tx; cz[cn] = P.tz; cu[cn] = Math.hypot(Math.max(0, Math.abs(P.lat) - EDGE), P.past); cn++; } return cn; };

  // ---- heights: each road carries its own surface and verge, and where several come together the nearest counts for most
  const own = (i, t, lat) => { const a = Math.abs(lat), q = Math.min(a, HALF + 1) * Math.sign(lat), p = l2(Y, i, t) - l2(B, i, t) * q; if (a <= EDGE) return p - .012 * lat * lat / HALF; const u = a - EDGE; return p - .045 - Math.min(.16, .05 * u) + .02 * Math.sin((i + t) * 3.1 + a * 2) * Math.min(1, u); };
  const H = (x, z) => { if (!around(x, z)) return near.at(x, z); let m = 1e9, s = 0, w = 0; for (let k = 0; k < cn; k++) if (cu[k] < m) m = cu[k]; const land = smooth(.7, RISE, m); if (land >= 1) return near.at(x, z); for (let k = 0; k < cn; k++) { if (cu[k] > RISE * 2.5) continue; const f = 1 / (cu[k] * cu[k] + .04); s += own(ci[k], ct[k], cl[k]) * f; w += f; } s /= w; return land > 0 ? s * (1 - land) + near.at(x, z) * land : s; };
  // a lesser road leans and climbs to lie flush with the greater one it meets
  const joins = join.filter(([c, p]) => c !== p).map(([c, p]) => R[c] === R[p] && (p === A0[R[p]] || p === B0[R[p]]) ? { c: p, p: c } : { c, p }).sort((a, b) => R[a.c] - R[b.c] || a.c - b.c), side = new Array(n);
  { const by = new Map(); for (const j of joins) (by.get(R[j.c]) || by.set(R[j.c], []).get(R[j.c])).push(j);
    for (const [r, L] of [...by].sort((a, b) => a[0] - b[0])) { const Y1 = new Map(), a0 = A0[r], b0 = B0[r]; L.forEach((j, k) => { for (const q of [-1, 1]) { const next = L[k + q], room = (next ? Math.abs(next.c - j.c) / 2 : 1e9) * ds; let flat = HALF + 1.5; for (let m = 1; m < 60; m++) { const i = j.c + q * m; if (i < a0 || i > b0) break; place(X[i], Z[i], j.p); if (Math.hypot(P.lat, P.past) > EDGE * 2 + 2.5) break; flat = m * ds; } /* while the two still run side by side they stay level */ const e = along(j.c, q * Math.round(flat / ds)); place(X[e], Z[e], j.p); const far = Math.min(flat + Math.max(30, Math.abs(Y[e] - l2(Y, P.i, P.t)) * 16), room); flat = Math.min(flat, far * .6); for (let m = q < 0 ? 1 : 0; m * ds <= far; m++) { const i = j.c + q * m; if (i < a0 || i > b0) break; place(X[i], Z[i], j.p); const w = 1 - smooth(flat, far, m * ds), up = l2(Y, P.i, P.t) + P.past * l2(G, P.i, P.t) - l2(B, P.i, P.t) * Math.max(-HALF - 1, Math.min(HALF + 1, P.lat)), nx = -TZ[i], nz = TX[i], tilt = l2(G, P.i, P.t) * (nx * P.tx + nz * P.tz) - l2(B, P.i, P.t) * (-nx * P.tz + nz * P.tx); Y1.set(i, [Y[i] + (up - Y[i]) * w, B[i] * (1 - w) - tilt * w]); } } }); for (const [i, [y, b]] of Y1) { Y[i] = y; B[i] = b; } slope(a0, b0); } }
  lastX = NaN;

  // ---- walls, hedges and fences, as in track.js
  const tl = D.tl.slice(), tr = D.tr.slice(), WL = Float64Array.from(D.bl), WR = Float64Array.from(D.br), room = [new Float64Array(n), new Float64Array(n)], ty = [tl, tr], W = [WL, WR];
  for (const b of D.feat.bridge) for (let i = Math.floor(Math.min(...b) / ds) - 3; i <= Math.max(...b) / ds + 3; i++) { const q = ix(i); WL[q] = WR[q] = 3.75; tl[q] = tr[q] = 1; }
  for (let i = 0; i < n; i++) for (const sd of [0, 1]) { let k = 0; for (let j = -9; j <= 9; j++) k = Math.max(k, (sd ? 1 : -1) * K[along(i, j)]); const w = W[sd]; room[sd][i] = k > 0 ? Math.min(OPEN, .78 / k) : OPEN; w[i] = w[i] > 0 ? Math.max(HALF + .6, Math.min(w[i], room[sd][i])) : room[sd][i]; }
  // the mouth of a lesser road: its walls open out in a curve to meet the walls of the greater one, and a road over open ground does not let you round the back of them
  const mouth = new Uint8Array(n), near2 = new Int32Array(n); // near2: which junction a sample belongs to, counted from 1
  joins.forEach((j, id) => { for (const q of [-1, 1]) for (let m = 0; m < 24; m++) { const i = j.c + q * m; if (i < A0[R[j.c]] || i > B0[R[j.c]]) break; place(X[i], Z[i], j.p); const s = P.lat < 0 ? 0 : 1, wp = Math.min(W[s][P.i], 9), d = Math.abs(P.lat) - wp; if (m < 13) near2[i] = id + 1; if (Math.abs(P.lat) < HALF + CORNER + .6) mouth[i] = 1; if (d > 26) break; const r = CORNER + 1, e = Math.max(0, Math.min(r, d)), arc = r - Math.sqrt(r * r - (r - e) ** 2); for (const sd of [0, 1]) { const w = W[sd]; if (ty[sd][i]) w[i] = Math.max(w[i], Math.min(HALF + 1.1 + arc, room[sd][i] + 3, w[i] + arc)); else w[i] = Math.min(w[i], HALF + 1.6 + arc + Math.max(0, d) * .9); } }
    for (let m = -13; m <= 13; m++) near2[along(j.p, m)] = id + 1; });
  const shut = new Map(free.map(i => [i, i === A0[R[i]] ? -1 : 1])); // ends where the road is closed, and which way is out
  // how much room is left on a road's own ground at a spot: below nothing is outside it
  const slack = k => { const i = ci[k], t = ct[k], l = cl[k], w = l < 0 ? WL : WR; return Math.min((t && w[i] && w[i + 1] ? l2(w, i, t) : w[i]) - Math.abs(l), cp[k] ? -Math.abs(cp[k]) : 99); };
  const T = { C, net: true, near2, open: true, runs, rank, joins, shut, R, mouth, along, n, ds, ix, length: n * ds, s0: 0, s1: n * ds, X, Y, Z, TX, TZ, G, K, B, WL, WR, tl, tr, room, feat: D.feat, H };
  T.where = (x, z, i) => { place(x, z, ix(i | 0)); const o = { i: P.i, t: P.t, lat: P.past ? Math.hypot(P.lat, P.past) * (P.lat < 0 ? -1 : 1) : P.lat, tx: P.tx, tz: P.tz }; return o; };
  T.near = (x, z) => { let m = 1e9, b = -1; around(x, z); for (let k = 0; k < cn; k++) { const d = Math.hypot(cl[k], cp[k]); if (d < m) { m = d; b = ci[k]; } } return b; };
  T.nearest = (x, z) => { const q = T.near(x, z); if (q >= 0) return q; let m = 1e18, k = 0; for (let i = 0; i < n; i += 4) { const d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < m) { m = d; k = i; } } return k; };
  T.locate = (x, z, i) => { place(x, z, ix(i | 0)); return [P.i, P.t]; };
  T.busy = (x, z) => around(x, z) > 1; // more than one road about
  // how far the hillside is lowered to make room for the strips drawn along the roads
  T.sunk = (x, z, sW) => { around(x, z); let d = 0; for (let k = 0; k < cn; k++) { const s = sW[cl[k] < 0 ? 0 : 1][ci[k]], u = Math.max(Math.abs(cl[k]), Math.abs(cp[k])); d = Math.max(d, 1.8 * smooth(s + 1, s - 6, u) + (u < s + 9 ? .12 : 0)); } return d; };
  // metres inside the tarmac, below nothing outside it, with the corners of junctions rounded off
  T.tarmac = (x, z, not = -1) => { around(x, z); let m = 1e9; const e = k => cp[k] ? Math.hypot(Math.max(0, Math.abs(cl[k]) - HALF), cp[k]) : Math.abs(cl[k]) - HALF; for (let k = 0; k < cn; k++) { if (R[ci[k]] === not) continue; const a = e(k); if (a < m) m = a; if (a < CORNER && near2[ci[k]]) for (let q = 0; q < k; q++) { if (near2[ci[q]] !== near2[ci[k]] || R[ci[q]] === not) continue; const b = e(q), u = Math.max(CORNER, Math.min(a, b)) - Math.hypot(Math.max(CORNER - a, 0), Math.max(CORNER - b, 0)); if (b < CORNER && u < m) m = u; } } return -m; };
  T.hLat = (i, lat) => { i = ix(i); return H(X[i] - TZ[i] * lat, Z[i] + TX[i] * lat); };
  T.at = (i, lat = 0, up = 0) => { i = ix(Math.round(i)); const x = X[i] - TZ[i] * lat, z = Z[i] + TX[i] * lat; return [x, H(x, z) + up, z]; };
  // is a spot on ground that belongs to some road other than the one at sample i?
  T.others = (x, z, i, by = 0) => { around(x, z); for (let k = 0; k < cn; k++) if ((R[ci[k]] !== R[i] || Math.abs(ci[k] - i) > 30) && slack(k) > by) return true; return false; };

  // ---- steel barriers on the outside of tight bends and above drops, as in track.js, but never across a junction
  { const gap = [new Uint8Array(n), new Uint8Array(n)], open = (x, z, r) => { const i = T.near(x, z); if (i < 0) return; const w = T.where(x, z, i); if (Math.abs(w.lat) > 13) return; for (const q of Math.abs(w.lat) < HALF ? [0, 1] : [w.lat < 0 ? 0 : 1]) for (let k = -r; k <= r; k++) gap[q][along(w.i, k)] = 1; };
    for (const [w, track, L] of D.side) if (w >= 1.5) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], c = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k <= c; k++) open(a[0] + (b[0] - a[0]) * k / c, a[1] + (b[1] - a[1]) * k / c, 2); }
    for (const F of D.feat.park) for (const p of F) open(p[0], p[1], 4); for (const j of joins) for (const i of [j.c, j.p]) for (let k = -7; k <= 7; k++) gap[0][along(i, k)] = gap[1][along(i, k)] = 1;
    for (const sd of [0, 1]) { const q = sd ? 1 : -1, on = new Uint8Array(n), can = i => !gap[sd][i] && (ty[sd][i] === 0 || ty[sd][i] === 3) && room[sd][i] > 6, lh = (i, l) => near.at(X[i] - TZ[i] * q * l, Z[i] + TX[i] * q * l);
      for (let i = 0; i < n; i++) { if (!can(i)) continue; let k = 0; for (let j = -9; j <= 9; j++) k = Math.max(k, -q * K[along(i, j)]); const y = own(i, 0, q * 4), d = y - Math.min(y - (y - lh(i, 13)) * .9, lh(i, 18)); on[i] = k > .0122 || d > 3 || k > .008 && d > 1.8 ? 1 : 0; }
      runs.forEach(([a, b]) => { for (let i = a; i < b; i++) if (on[i] === 1 && !on[along(i, 1)]) { let k = 1; while (k < 15 && i + k < b && !on[i + k] && can(i + k)) k++; if (i + k < b && on[i + k]) for (let j = 1; j < k; j++) on[i + j] = 1; else for (let j = 1; j < Math.min(k, 5) && i + j < b; j++) on[i + j] = 2; }
        for (let i = a; i < b; i++) if (on[i] === 1 && !on[along(i, -1)]) for (let j = 1; j < 5 && i - j >= a && can(i - j); j++) on[i - j] = 1;
        for (let i = a; i < b; i++) { if (!on[i]) continue; let l = 0; while (i + l < b && on[i + l]) l++; if (l > 8) for (let j = 0; j < l; j++) { const e = Math.min(j, l - 1 - j), u = i + j; ty[sd][u] = 6; W[sd][u] = HALF + 1.15 + (e < 5 ? (5 - e) ** 2 * .07 : 0); } i += l; } }); } }
  // nothing stands where another road passes, and nothing runs on from the end of one run into the next
  { const cut = []; for (let i = 0; i < n; i++) for (const sd of [0, 1]) if (ty[sd][i]) { const l = (sd ? 1 : -1) * (W[sd][i] + .3); if (T.others(X[i] - TZ[i] * l, Z[i] + TX[i] * l, i, -.25)) cut.push([sd, i]); } for (const [sd, i] of cut) ty[sd][i] = 0; for (const b of B0) tl[b] = tr[b] = 0; }

  T.ground = (x, z, o) => {
    if (!around(x, z)) { place(x, z, T.nearest(x, z)); lastX = NaN; ci[0] = P.i; ct[0] = P.t; cl[0] = P.lat; cp[0] = P.past; cx[0] = P.tx; cz[0] = P.tz; cu[0] = Math.hypot(Math.max(0, Math.abs(P.lat) - EDGE), P.past); cn = 1; }
    let b = 0, bs = slack(0); for (let k = 1; k < cn; k++) { const s = slack(k); if (bs < 0 ? s > bs : s >= 0 && Math.abs(cl[k]) < Math.abs(cl[b])) { b = k; bs = s; } }
    const i = ci[b], t = ct[b], lat = cl[b], tx = cx[b], tz = cz[b]; let many = 0, on = cu[b] <= 0; for (let k = 0; k < cn; k++) if (cu[k] < RISE) { many++; if (cu[k] <= 0) on = true; } if (!on && near2[i] && cn > 1) on = T.tarmac(x, z) > 0;
    o.i = i; o.t = t; o.s = (i + t) * ds; o.lat = lat; o.tx = tx; o.tz = tz; o.wl = t ? l2(WL, i, t) : WL[i]; o.wr = t ? l2(WR, i, t) : WR[i]; { const A = lat < 0 ? tl : tr, a = A[i], c = A[ix(i + 1)]; o.rail = a === 6; o.front = a === 4 || c === 4; o.seen = a > 0 && c > 0 && !o.front; }
    if (on) { o.type = 0; o.mu = 1; o.roll = .0115; } else { o.type = 2; o.mu = .55; o.roll = .05 + .10 * smooth(1, OPEN * .7 - EDGE, cu[b]); }
    let gx, gz; if (many === 1 && cu[b] <= 0) { const dl = -l2(B, i, t) - .024 * lat / HALF, g = l2(G, i, t); gx = dl * -tz + g * tx; gz = dl * tx + g * tz; o.h = own(i, t, lat); } else { o.h = H(x, z); const e = .4; gx = (H(x + e, z) - H(x - e, z)) / (2 * e); gz = (H(x, z + e) - H(x, z - e)) / (2 * e); }
    const L = Math.hypot(gx, 1, gz); o.nx = -gx / L; o.ny = 1 / L; o.nz = -gz / L;
    // the barrier across a closed end is a wall like any other, met head on
    const r = R[i]; for (const [e, q] of [[A0[r], -1], [B0[r], 1]]) if (Math.abs(i - e) < 8 && shut.get(e) === q) { const ox = TX[e] * q, oz = TZ[e] * q, p = (x - X[e]) * ox + (z - Z[e]) * oz + STOP; if (p > 0 && p > -bs - 4) { o.lat = p; o.wr = 0; o.wl = 1e3; o.tz = -ox; o.tx = oz; o.rail = o.front = false; o.seen = true; } }
    return o;
  };
  T.stop = STOP; T.L = n * ds; T.wrap = d => d; T.line = new Float64Array(n); T.LX = X; T.LZ = Z; T.lineK = K; T.V0 = T.lineV = K.map(k => Math.min(40, Math.sqrt(7 / Math.max(1e-4, Math.abs(k)))));
  T.dbg = (x, z) => { around(x, z); return Array.from({ length: cn }, (_, k) => [ci[k], +ct[k].toFixed(2), +cl[k].toFixed(2), +cp[k].toFixed(2), +cu[k].toFixed(2), +own(ci[k], ct[k], cl[k]).toFixed(2)]); };
  return T;
}
