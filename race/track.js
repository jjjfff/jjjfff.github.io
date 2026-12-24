// The loop: a closed road over the moor, down through the valley to the village and back up past the tor.
// Centre line, camber, verges, walls and the racing line. Every index wraps round, so i and i + n are the same place.
// World axes: x east, y up, z south. "lat" is metres to the right of the centre line, so the left lane is negative.
export const LOW = 3620;    // the clockwise race starts and finishes here, at the bottom of the hill in the village
export const HALF = 3.7;     // half width of the tarmac: about a metre more than the real road, so two cars can race side by side
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// straw bales where a bend tightens: [from, to, side, metres from the tarmac], side -1 is the left
export const BALES = [[8175, 8300, 1, 2.6], [8140, 8214, -1, 1.7], [3990, 4062, 1, 1.4], [5462, 5512, 1, 1.4]];
// stretches that always get a steel barrier, whatever stands behind: [from, to, side]
const STEEL = [[2416, 2526, -1]];
const EDGE = HALF + .12, RISE = 12, OPEN = 24; // the verge meets the surveyed hillside RISE metres out; open moor can be driven to OPEN

// what each course has besides its road. The first loop's is here, the other courses carry theirs in their data
const LOOP = { open: false, fork: true, low: LOW, arch: 'PEAK DRIFT', paint: [-6500, 200, 1.15, 3584, 3072, 1792, 1536], bunting: [3672, 3925], bales: BALES, steel: STEEL };
export function makeTrack({ D, near }) {
  const C = { ...LOOP, ...(D.course && { bales: [], steel: [], fork: false, low: 0 }), ...D.course }, open1 = C.open; // on an open road an index stops at either end instead of wrapping round
  const n = D.n, ds = D.ds, ix = open1 ? i => i < 0 ? 0 : i > n - 1 ? n - 1 : i : i => (i %= n) < 0 ? i + n : i, X = Float64Array.from(D.x), Z = Float64Array.from(D.z), Y = Float64Array.from(D.y);
  const blur = (A, r, it) => { for (; it--;) { let s = 0; const B = new Float64Array(n); for (let k = -r; k <= r; k++) s += A[ix(k)]; for (let i = 0; i < n; i++) { B[i] = s / (2 * r + 1); s += A[ix(i + r + 1)] - A[ix(i - r)]; } A = B; } return A; };
  const w1 = Math.round(n * .21 / 6.28319 / 4) * 4 * 6.28319 / n;
  for (let i = 0, k = C.big ? .4 : 1; i < n; i++) Y[i] += k * (.035 * Math.sin(i * w1) + .028 * Math.sin(i * w1 * 1.75 + 1) + .05 * Math.sin(i * w1 * .5 + 2)); // an old road is never quite flat, but the long loop is much faster, so its waves are lower
  const TX = new Float64Array(n), TZ = new Float64Array(n), G = new Float64Array(n); let K = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = ix(i - 1), b = ix(i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; G[i] = (Y[b] - Y[a]) / l; }
  for (let i = 0; i < n; i++) { const a = ix(i - 1), b = ix(i + 1); K[i] = (TX[a] * TZ[b] - TZ[a] * TX[b]) / (2 * ds); } // + = right hander
  K = blur(K, 2, 2);
  const B = blur(K.map(k => Math.max(-.045, Math.min(.045, k * 3))), 6, 2);
  // walls, hedges and fences beside the road. type 0 open, 1 stone wall, 2 hedge, 3 fence, 4 a house front
  const tl = D.tl.slice(), tr = D.tr.slice(), WL = Float64Array.from(D.bl), WR = Float64Array.from(D.br), room = [new Float64Array(n), new Float64Array(n)];
  for (const b of D.feat.bridge) for (let i = Math.floor(Math.min(...b) / ds) - 3; i <= Math.max(...b) / ds + 3; i++) { WL[i] = WR[i] = 3.75; tl[i] = tr[i] = 1; }
  for (let i = 0; i < n; i++) for (const sd of [0, 1]) { let k = 0; for (let j = -9; j <= 9; j++) k = Math.max(k, (sd ? 1 : -1) * K[ix(i + j)]); const w = sd ? WR : WL; room[sd][i] = k > 0 ? Math.min(OPEN, .78 / k) : OPEN; w[i] = w[i] > 0 ? Math.max(HALF + .6, Math.min(w[i], room[sd][i])) : room[sd][i]; }
  for (const [a, b, sd, off] of C.bales) for (let i = Math.round(a / ds); i <= b / ds; i++) { const q = ix(i), t = sd < 0 ? tl : tr, w = sd < 0 ? WL : WR; if (t[q] && w[q] < HALF + off) continue; t[q] = 5; w[q] = HALF + off; }
  const T = { C, open: open1, n, ds, ix, length: n * ds, s0: D.s0, s1: D.s1, X, Y, Z, TX, TZ, G, K, B, WL, WR, tl, tr, room, feat: D.feat };

  T.locate = (x, z, i) => { // find sample i and fraction t so that the point sits between cross sections i and i+1
    let a, b, last = 0; i = ix(i); if ((x - X[i]) ** 2 + (z - Z[i]) ** 2 > 14400) i = T.nearest(x, z);
    for (let c = 0; c < n; c++) {
      const j = i + 1 === n ? open1 ? i-- : 0 : i + 1; a = (x - X[i]) * TX[i] + (z - Z[i]) * TZ[i]; b = (x - X[j]) * TX[j] + (z - Z[j]) * TZ[j];
      if (open1 && (a < 0 ? !i : j === n - 1 && b >= 0)) break; if (a < 0 && last !== 1) { i = i ? i - 1 : n - 1; last = -1; } else if (b >= 0 && last !== -1) { i = j; last = 1; } else break;
    }
    return [i, Math.min(1, Math.max(0, a / (a - b || 1)))];
  };
  T.nearest = (x, z) => { let m = 1e18, k = 0; for (let i = 0; i < n; i += 4) { const d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < m) { m = d; k = i; } } for (let q = k - 4, e = k + 4; q <= e; q++) { const i = ix(q), d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < m) { m = d; k = i; } } return k; };
  // which stretch of road is nearest to a spot, for anything within 40 m
  const nm = new Map(), CELL = 8, key = (x, z) => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;
  for (let i = 0; i < n; i++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const cx = (Math.floor(X[i] / CELL) + a + .5) * CELL, cz = (Math.floor(Z[i] / CELL) + b + .5) * CELL, d = (cx - X[i]) ** 2 + (cz - Z[i]) ** 2, k = key(cx, cz), o = nm.get(k); if (!o || d < o[0]) nm.set(k, [d, i]); }
  T.near = (x, z) => { const o = nm.get(key(x, z)); return o ? o[1] : -1; };
  // inside the hairpin the two legs lie close together, so the ground between them is a smooth saddle from one to the other
  const HP = [], RI = new Float64Array(n).fill(RISE); if (C.fork) for (let i = Math.round(8085 / ds); i < n + 60; i++) { HP.push(ix(i)); RI[ix(i)] = 4.5; } const HX = -3275, HZ = 1055;
  const land = (x, z) => { const h = near.at(x, z); if (!C.fork) return h; const dx = x - HX, dz = z - HZ; if (dx * dx + dz * dz > 14400) return h; let s = 0, w = 0, m = 1e9; for (let q = 0; q < HP.length; q += 2) { const i = HP[q], d = (x - X[i]) ** 2 + (z - Z[i]) ** 2 + 1, k = 1 / (d * d); s += Y[i] * k; w += k; if (d < m) m = d; } const k = smooth(26, 8, Math.sqrt(m)); return h * (1 - k) + (s / w - .12) * k; };
  const l2 = (A, i, t) => A[i] + (A[i + 1 === n ? 0 : i + 1] - A[i]) * t;
  const hAt = (i, t, lat, x, z) => { // height of road, verge and hillside
    const a = Math.abs(lat), q = Math.min(a, HALF + 1) * Math.sign(lat), p = l2(Y, i, t) - l2(B, i, t) * q; if (a <= EDGE) return p - .012 * lat * lat / HALF; const u = a - EDGE, w = smooth(.7, RI[i], u);
    const v = p - .045 - Math.min(.16, .05 * u) + .02 * Math.sin((i + t) * 3.1 + a * 2) * Math.min(1, u); return w <= 0 ? v : v * (1 - w) + (w > 0 ? land(x, z) * w : 0);
  };
  const lt = { i: 0, t: 0, lat: 0 }, where = (x, z, i) => { const [k, t] = T.locate(x, z, i); let tx = l2(TX, k, t), tz = l2(TZ, k, t); const q = Math.hypot(tx, tz); lt.i = k; lt.t = t; lt.lat = (-(x - l2(X, k, t)) * tz + (z - l2(Z, k, t)) * tx) / q; lt.tx = tx / q; lt.tz = tz / q; return lt; };
  T.where = where;
  T.H = (x, z) => { const i = T.near(x, z); if (i < 0) return land(x, z); const w = where(x, z, i); return hAt(w.i, w.t, w.lat, x, z); };
  T.hLat = (i, lat) => { i = ix(i); const x = X[i] - TZ[i] * lat, z = Z[i] + TX[i] * lat; return hAt(i, 0, lat, x, z); };
  // steel barriers on the outside of tight bends, and wherever an open edge drops away
  { const gap = [new Uint8Array(n), new Uint8Array(n)], open = (x, z, r) => { const i = T.near(x, z); if (i < 0) return; const w = where(x, z, i); if (Math.abs(w.lat) > 13) return; const s = Math.abs(w.lat) < HALF ? [0, 1] : [w.lat < 0 ? 0 : 1], c = w.i; for (const q of s) for (let k = -r; k <= r; k++) gap[q][ix(c + k)] = 1; };
    for (const [w, track, L] of D.side) if (w >= 2.3) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], c = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k <= c; k++) open(a[0] + (b[0] - a[0]) * k / c, a[1] + (b[1] - a[1]) * k / c, track ? 2 : 5); }
    for (const P of D.feat.park) for (const p of P) open(p[0], p[1], 4);
    for (const sd of [0, 1]) { const q = sd ? 1 : -1, ty = sd ? tr : tl, W = sd ? WR : WL, on = new Uint8Array(n), can = i => !gap[sd][i] && (ty[i] === 0 || ty[i] === 3) && room[sd][i] > 6;
      for (let i = 0; i < n; i++) { if (!can(i)) continue; let k = 0; for (let j = -9; j <= 9; j++) k = Math.max(k, -q * K[ix(i + j)]); const y = T.hLat(i, q * 4), d = y - Math.min(T.hLat(i, q * 12), T.hLat(i, q * 18)); on[i] = k > .0122 || d > 3 || k > .008 && d > 1.8 ? 1 : 0; }
      for (let i = 0; i < n; i++) if (on[i] === 1 && !on[ix(i + 1)]) { let k = 1; while (k < 15 && !on[ix(i + k)] && can(ix(i + k))) k++; if (on[ix(i + k)]) for (let j = 1; j < k; j++) on[ix(i + j)] = 1; else for (let j = 1; j < Math.min(k, 5); j++) on[ix(i + j)] = 2; }
      for (let i = 0; i < n; i++) if (on[i] === 1 && !on[ix(i - 1)]) for (let j = 1; j < 5 && can(ix(i - j)); j++) on[ix(i - j)] = 1;
      for (const [a, b, s] of C.steel) if (s === q) for (let i = Math.round(a / ds); i <= b / ds; i++) if (ty[ix(i)] !== 6) { on[ix(i)] = 1; }
      if (open1) for (let j = 0; j < 4; j++) on[j] = on[n - 1 - j] = 0;
      let i0 = 0; while (on[i0]) i0++; for (let k = 0; k < n; k++) { const i = ix(i0 + k); if (!on[i]) continue; let l = 0; while (on[ix(i + l)]) l++; if (l > 8) for (let j = 0; j < l; j++) { const e = Math.min(j, l - 1 - j), u = ix(i + j); ty[u] = 6; W[u] = HALF + 1.15 + (e < 5 ? (5 - e) ** 2 * .07 : 0); } k += l; } } }
  T.ground = (x, z, o) => { // o.i is the starting guess and is updated
    const { i, t, lat, tx, tz } = where(x, z, o.i | 0), rx = -tz, rz = tx, bk = l2(B, i, t), g = l2(G, i, t), a = Math.abs(lat), h = hAt(i, t, lat, x, z); let ds_ = g, dl;
    o.i = i; o.t = t; o.s = (i + t) * ds; o.lat = lat; o.tx = tx; o.tz = tz; o.h = h; o.wl = l2(WL, i, t); o.wr = l2(WR, i, t); { const A = lat < 0 ? tl : tr, a = A[i], b = A[i + 1 === n ? 0 : i + 1]; o.rail = a === 6; o.front = a === 4 || b === 4; o.seen = a > 0 && b > 0 && !o.front; } // seen: there is a wall, hedge, fence, bales or rail to look at, not just the edge of where a car may go
    if (a <= EDGE) { dl = -bk - .024 * lat / HALF; o.type = 0; o.mu = 1; o.roll = .0115; }
    else { const e = .4, c = hAt(i, t, lat + e, x + rx * e, z + rz * e), d = hAt(i, t, lat - e, x - rx * e, z - rz * e); dl = (c - d) / (2 * e); const w = smooth(.7, RI[i], a - EDGE); if (w > 0) ds_ = g * (1 - w) + w * (land(x + tx, z + tz) - land(x - tx, z - tz)) / 2; o.type = 2; o.mu = .55; o.roll = .05 + .10 * smooth(EDGE + 1, OPEN * .7, a); }
    const ry = dl, nx = ry * tz - rz * ds_, ny = rz * tx - rx * tz, nz = rx * ds_ - ry * tx, L = Math.hypot(nx, ny, nz); o.nx = nx / L; o.ny = ny / L; o.nz = nz / L; return o;
  };
  T.at = (i, lat = 0, up = 0) => { i = ix(Math.round(i)); return [X[i] - TZ[i] * lat, T.hLat(i, lat) + up, Z[i] + TX[i] * lat]; };

  // the racing line: a springy strip let loose between the kerbs settles into the smoothest way round
  const m = Math.floor(n / 3), st = n / m, ci = Array.from({ length: m }, (_, k) => ix(Math.round(k * st))), e = new Float64Array(m), px = new Float64Array(m), pz = new Float64Array(m), LIM = HALF - 1.25, w = k => open1 ? Math.max(0, Math.min(m - 1, k)) : k < 0 ? k + m : k >= m ? k - m : k;
  for (let k = 0; k < m; k++) { px[k] = X[ci[k]]; pz[k] = Z[ci[k]]; }
  for (let it = 0; it < 900; it++) for (let q = 0; q < m; q++) { const k = it & 1 ? m - 1 - q : q, c = ci[k], a = w(k - 1), b = w(k + 1), a2 = w(k - 2), b2 = w(k + 2), nx = -TZ[c], nz = TX[c], gx = (4 * (px[a] + px[b]) - px[a2] - px[b2]) / 6 - X[c], gz = (4 * (pz[a] + pz[b]) - pz[a2] - pz[b2]) / 6 - Z[c], g = gx * nx + gz * nz, v = e[k] + (g - e[k]) * 1.5; e[k] = v > LIM ? LIM : v < -LIM ? -LIM : v; px[k] = X[c] + nx * e[k]; pz[k] = Z[c] + nz * e[k]; }
  let line = new Float64Array(n); for (let i = 0; i < n; i++) { const u = i / st, k = Math.floor(u) % m, t = u - Math.floor(u); line[i] = e[k] + (e[w(k + 1)] - e[k]) * t; } line = blur(line, 3, 2);
  const LX = X.map((x, i) => x - TZ[i] * line[i]), LZ = Z.map((z, i) => z + TX[i] * line[i]); let lk = new Float64Array(n);
  for (let i = open1 ? 2 : 0; i < (open1 ? n - 2 : n); i++) { const a = ix(i - 2), b = ix(i + 2), ux = LX[i] - LX[a], uz = LZ[i] - LZ[a], vx = LX[b] - LX[i], vz = LZ[b] - LZ[i], l = (Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2; lk[i] = Math.asin(Math.max(-1, Math.min(1, (ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz))))) / l; }
  lk = blur(lk, 2, 2); const kk = blur(lk.map(Math.abs), 2, 2), V = kk.map(k => Math.min(66, Math.sqrt(9.2 / Math.max(1e-4, k))));
  for (let i = 0; i < n; i++) { const c = (G[ix(i + 6)] - G[ix(i - 6)]) / (12 * ds); if (c < -.0005) V[i] = Math.min(V[i], Math.sqrt(6.6 / -c)); } // keep the wheels on the ground over crests
  if (C.big) for (let i = 0; i < n; i++) { const c = Math.min(0, (G[ix(i + 9)] - G[ix(i - 9)]) / (18 * ds)); const w = Math.max(1e-4, kk[i] - .9 * c); for (let q = 0; q < 8; q++) V[i] = Math.min(V[i], .5 * V[i] + .5 * Math.sqrt((9.2 - .09 * Math.max(0, V[i] - 38)) / w)); } // fast sweeps want a margin: a car needs time to change direction, and goes light over a brow
  if (open1) for (let i = Math.round(n - 50 / ds); i < n; i++) V[i] = 0; // an open road ends, so cars pull up before it does
  T.V0 = V; T.lineV = pacing(T, 1);
  T.L = n * ds; T.wrap = open1 ? d => d : d => { d %= T.L; return d > T.L / 2 ? d - T.L : d < -T.L / 2 ? d + T.L : d; }; T.LX = LX; T.LZ = LZ;
  T.line = line; T.lineK = lk; return T;
}
// The speed to aim for all along the line: as fast as each corner allows, braking in good time for the next. grip is 1 on a dry road and less on a wet one.
export function pacing(T, grip) {
  const { n, ds, ix, G } = T, q = Math.sqrt(grip), V = T.V0.map(v => v > 65.9 ? v : v * q);
  for (let r = 0; r < 3; r++) for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[ix(i + 1)] ** 2 + 2 * Math.max(1.5, 8 * grip + 9.81 * G[i]) * ds)); return V;
}
// The same road driven the other way. Every index, side and slope is turned round, and it shares all its geometry with the first.
export function reverse(F, start) {
  const { n, ds, ix, L } = F, r = i => ix(-i), turn = (A, k = 1) => { const B = new A.constructor(n); for (let i = 0; i < n; i++) B[i] = A[r(i)] * k; return B; };
  const T = { ...F, s0: L - start, s1: L - start + L, X: turn(F.X), Y: turn(F.Y), Z: turn(F.Z), TX: turn(F.TX, -1), TZ: turn(F.TZ, -1), G: turn(F.G, -1), K: turn(F.K, -1), B: turn(F.B, -1), WL: turn(F.WR), WR: turn(F.WL), tl: turn(F.tr), tr: turn(F.tl), room: [turn(F.room[1]), turn(F.room[0])], LX: turn(F.LX), LZ: turn(F.LZ), line: turn(F.line, -1), lineK: turn(F.lineK, -1) };
  T.V0 = turn(F.V0); T.lineV = pacing(T, 1);
  const flip = o => { const p = (n - o.i - o.t) % n, w = o.wl; o.i = Math.floor(p) % n; o.t = p - Math.floor(p); o.lat = -o.lat; o.tx = -o.tx; o.tz = -o.tz; o.wl = o.wr; o.wr = w; o.s = p * ds; return o; };
  T.where = (x, z, i) => flip(F.where(x, z, r(i | 0))); T.ground = (x, z, o) => { o.i = r(o.i | 0); return flip(F.ground(x, z, o)); };
  T.near = (x, z) => { const i = F.near(x, z); return i < 0 ? i : r(i); }; T.nearest = (x, z) => r(F.nearest(x, z)); T.locate = (x, z, i) => { const [a, t] = F.locate(x, z, r(i)); return [r(a + 1), 1 - t]; };
  T.hLat = (i, lat) => F.hLat(-i, -lat); T.at = (i, lat = 0, up = 0) => F.at(-Math.round(i), -lat, up); return T;
}
