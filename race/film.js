// The director: picks cinematic camera positions along the road while the car drives itself.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const PLACES1 = [ // metres round the loop
  [70, 'The Fork', 'The top of the moor'], [880, 'The Edge', 'Gritstone cliffs above the valley'], [1900, 'The Valley', 'Down between dry stone walls'], [3640, 'The Village', 'Down the main street and hard left'], [5380, 'The Crossroads', 'Left again, and the climb begins'], [7080, 'The Tor', 'Back up onto the moor'],
];
// moments worth a particular shot: [from, to, kind, options]
const CUES1 = [[640, 800, 'vista', { to: [-4560, 420, 440], r: 11, h: 1.5 }], [1000, 1160, 'far'], [1560, 1700, 'pack', { r: 26, h: 11, a: 3.3, da: -.5 }], [2400, 2500, 'crane'], [3890, 4000, 'corner', { at: 4021, sd: 1, l: 5.6, h: 1.3 }], [5360, 5470, 'corner', { at: 5488, sd: 1, l: 6, h: 1.5 }], [6260, 6420, 'pack', { r: 24, h: 10, a: 2.6, da: .5 }], [6560, 6720, 'far'], [7150, 7310, 'vista', { to: [-3383, 1802, 432], r: 10, h: 2 }], [8080, 8180, 'corner', { at: 8240, sd: 1, l: 7.5, h: 2.2 }]];
const MIX = ['tele', 'chase', 'wheel', 'pack', 'front', 'tele', 'duel', 'side', 'heli', 'nose', 'low', 'tele', 'drone', 'rear'];
const PLACES2 = L => [[L - 7900, 'The Tor', 'Down off the moor'], [L - 5600, 'The Crossroads', 'Hard right, back towards the village'], [L - 4260, 'The Village', 'Down the main street to the start'], [L - 3150, 'The Valley', 'The climb, between dry stone walls'], [L - 1500, 'The Edge', 'Gritstone cliffs above the valley'], [L - 90, 'The Fork', 'The top of the moor, and sharp right']];
const HW = 3.55, END = ['front', 'rear', 'low', 'chase', 'nose']; // the shots used once the race is over ride on the car, so nothing can stand in the way
export const SWOOP = 7.4; // seconds of drone flight before the start lights
export function makeFilm(trk, H, trees) {
  let PLACES = PLACES1, CUES = CUES1; const f = { on: false }, S = s => trk.ix(Math.round(s / trk.ds)); let k = 0, shot = null, t = 0, used = new Set(), sm = null, side = 1, seen = -1;
  f.route = back => { const L = trk.L; PLACES = back ? PLACES2(L) : PLACES1; CUES = back ? CUES1.map(([a, b, k, o]) => [L - b, L - a, k, o && o.at ? { ...o, at: L - o.at, sd: -o.sd } : o]) : CUES1; };
  f.reset = () => { shot = null; used = new Set(); seen = -1; k = 0; f.gk = 0; f.look = null; f.news = f.end = false; };
  f.gk = 0; f.shot = () => shot; f.next = () => { shot = null; };
  const post = (s, sd, want, up) => { const i = S(s), b = sd < 0 ? trk.WL[i] : trk.WR[i], ty = (sd < 0 ? trk.tl : trk.tr)[i], l = sd * Math.min(want, ty === 6 ? (want > b - .55 && want < b + 1 ? b - .55 : trk.room[sd < 0 ? 0 : 1][i] - 1) : ty ? b - .55 : b - 1); return trk.at(i, l, up); };
  const clear = (a, c) => { if (trees(a[0], a[2], 6)) return false; for (let q = .12; q < .9; q += .08) { const x = lerp(a[0], c[0], q), y = lerp(a[1], c[1] + .4, q), z = lerp(a[2], c[2], q); if (H(x, z) > y - .15) return false; } return true; };
  const due = s => f.end ? null : CUES.find((c, i) => s >= c[0] && s < c[1] && !used.has(i));
  function pick(car, s) {
    t = 0; sm = null; f.cut = true; const cue = due(s); let kind, o = {}; if (f.force) kind = f.force; else if (f.look) { kind = f.look.kind; o = f.look.o || {}; f.look = null; } else if (f.news) { kind = 'vista'; const q = f.sky.heli.p; o = { to: [q[0], q[2], q[1] + 22], r: 9, h: .7, up: .42 }; f.news = false; } else if (f.grid) kind = 'swoop'; else if (f.end) kind = END[k++ % END.length]; else if (cue) { used.add(CUES.indexOf(cue)); kind = cue[2]; o = cue[3] || {}; } else { kind = MIX[k++ % MIX.length]; if (f.alone && /pack|duel/.test(kind)) kind = 'tele'; } side = -side; if (/^(pack|drone)$/.test(kind)) for (let q = -20; q < 300; q += 12) { const i = S(s + q); if (trees(trk.X[i], trk.Z[i], q < 40 ? 20 : 11)) { kind = f.alone ? 'rear' : 'chase'; o = {}; break; } } if (kind === 'side') { const w = q => { const i = S(s + q); return (side < 0 ? trk.WL : trk.WR)[i] - side * car.cg.lat; }, ok = () => Math.min(w(0), w(30), w(70), w(120), w(170)) > 6.4; if (!ok()) { side = -side; if (!ok()) kind = 'rear'; } } if (kind === 'heli' && f.sky.heli.mode !== 'escort') kind = 'chase'; if (kind === 'heli' && Math.hypot(f.sky.heli.p[0] - car.p[0], f.sky.heli.p[2] - car.p[2]) > 150) kind = 'chase'; shot = { kind, side, len: 6, ...o };
    const v = Math.max(car.speed, 8), P = shot, own = o.len;
    if (kind === 'corner') { P.p = trk.at(S(P.at), P.sd * P.l, P.h); P.p[1] = Math.max(P.p[1], H(P.p[0], P.p[2]) + 1.1); P.s = P.at; P.len = 11; }
    else if (kind === 'swoop') P.len = 60;
    else if (kind === 'finish') { // stand in the road where the whole line of sight is over tarmac, so no tree or house can come between
      const v2 = clamp(car.speed, 14, 60); let at = null; for (const w of [2.3, 1.8, 1.35, 1]) { for (const l of [side * 3.3, -side * 3.3, 0]) { const i = S(s + v2 * w), q = trk.at(i, l, 1.05); let ok = !trees(q[0], q[2], 2.2); for (let u = .06; ok && u < 1; u += .06) { const x = lerp(q[0], car.p[0], u), z = lerp(q[2], car.p[2], u), g = trk.ground(x, z, { i }); ok = Math.abs(g.lat) < 4.4 && g.h < lerp(q[1], car.p[1] + .4, u) - .12 && !trees(x, z, 1.6); } if (ok) { at = [q, s + v2 * w]; break; } } if (at) break; }
      if (at) { P.p = at[0]; P.s = at[1]; P.len = 6; } else { P.kind = kind = 'front'; P.len = 5; } }
    else if (kind === 'tele') { P.s = s + v * 4.6; P.p = post(P.s, side, 6.5, .8 + (k % 3) * .7); P.len = 9; if (!clear(P.p, car.p)) { P.p = post(P.s, side, 6.5, 3.4); if (!clear(P.p, car.p)) { P.s = s + v * 2.6; P.p = post(P.s, -side, 5, 2.2); if (!clear(P.p, car.p)) P.p = post(P.s, side, 3.5, 1.5); } } }
    else if (kind === 'far') { P.s = s + 150; P.p = post(P.s, side, 20, 8); P.len = 9; }
    else if (kind === 'crane') { P.s = s + v * 3.2; P.p = post(P.s, side, 7, 1); P.len = 8; }
    else if (own) P.len = own; else if (kind === 'vista') P.len = 8;
    else if (kind === 'drone' || kind === 'pack') { P.r ??= 13 + (k % 3) * 5; P.h ??= 4 + (k % 4) * 2; P.a ??= Math.PI + side * .7; P.da ??= -side * .16; P.len = 8.5; if (kind === 'pack') { P.r += 6; P.h += 3; } }
    else P.len = { heli: 7.5, wheel: 4.5, nose: 4, low: 5.5, duel: 5.5, chase: 6 }[kind] || 6;
  }
  // moves the camera. returns a caption when a new place comes up
  f.shoot = (cam, car, dt) => {
    const s = car.cg.s, m = car.m, tall = cam.aspect < 1; if (!shot || t > shot.len || shot.past || t > 2.6 && due(s) && !f.grid) pick(car, s); t += dt; const P = shot, u = clamp(t / P.len, 0, 1), fx = -m[2], fz = -m[8], h = Math.atan2(fx, fz), c = car.p; let p, a = [c[0], c[1] + .05, c[2]], fov = 42, hard = false, roll = 0;
    const rel = (x, y, z) => { const w = car.toW(x, y, z); return [c[0] + w[0], c[1] + w[1], c[2] + w[2]]; };
    if (P.p) { p = P.p.slice(); const d = Math.hypot(c[0] - p[0], c[2] - p[2]); if (P.kind === 'crane') p[1] += ease(u) * 7.5; fov = clamp(2 * Math.atan((P.kind === 'far' ? 17 : P.kind === 'crane' ? 8 : P.kind === 'corner' ? 7.5 : 5.2) / d) * 57.3, 9, 62); P.past = P.s !== undefined && trk.wrap(s - P.s) > (P.kind === 'far' ? 40 : 24); }
    else if (P.kind === 'swoop') { // one flight: in from ahead of the front row, low over every car, then round and down behind yours
      const e = clamp(t / SWOOP, 0, 1), go = lerp(e, 1 - (1 - e) ** 2.4, .75), s0 = trk.wrap(f.gridAt.i * trk.ds - s), d = lerp(s0 + 64, -6.3, go), i = car.cg.i + d / trk.ds, i0 = Math.floor(i), w = i - i0, sw = car.cg.lat < 0 ? 1 : -1, lat = lerp(-2.0 * sw, car.cg.lat, ease(clamp((e - .1) / .6, 0, 1))) + sw * (3.3 * Math.exp(-(((d - .5) / 6.5) ** 2)) + 1.1 * Math.sin(Math.min(1, e / .55) * Math.PI)), hh = lerp(lerp(7.2, 2.7, ease(clamp(e / .4, 0, 1))), 1.62, ease(clamp((e - .72) / .28, 0, 1)));
      const at = (k, l, h) => { const n = Math.floor(k), A = trk.at(n, l, h), B = trk.at(n + 1, l, h); return [0, 1, 2].map(q => lerp(A[q], B[q], k - n)); }; p = at(i, lat, hh); const back = at(i - 15 / trk.ds, lerp(0, car.cg.lat, .5), .2), here = [c[0], c[1] + .1, c[2]], on = at(car.cg.i + 9 / trk.ds, car.cg.lat * .6, .75), b1 = ease(clamp((14 - d) / 12, 0, 1)), b2 = ease(clamp((e - .74) / .26, 0, 1)); a = [0, 1, 2].map(k => lerp(lerp(back[k], here[k], b1), on[k], b2)); roll = -.20 * sw * Math.sin(Math.PI * clamp((e - .4) / .55, 0, 1)); fov = 58; hard = true; }
    else if (P.kind === 'follow') { p = rel(0, 1.15 + u * .4, 6.2); a = rel(0, .5, -9); fov = 50; }
    else if (P.kind === 'drone' || P.kind === 'pack') { const q = h + P.a + P.da * t * (P.da > .3 || P.da < -.3 ? .22 : 1); p = [c[0] + Math.sin(q) * P.r, c[1] + P.h + u * 1.5, c[2] + Math.cos(q) * P.r]; fov = 46; a[0] += fx * 4; a[2] += fz * 4; }
    else if (P.kind === 'vista') { const dx = P.to[0] - c[0], dz = P.to[1] - c[2], l = Math.hypot(dx, dz), r = P.r + u * 3, q = (u - .5) * .5, ux = (dx * Math.cos(q) - dz * Math.sin(q)) / l, uz = (dz * Math.cos(q) + dx * Math.sin(q)) / l; p = [c[0] - ux * r, c[1] + P.h + u * .8, c[2] - uz * r]; a = [c[0] + ux * 8, c[1] + .8 + 8 * clamp((P.to[2] - c[1]) / l, -.1, P.up || .3), c[2] + uz * 8]; fov = 38; } // the car in front, a landmark behind it
    else if (P.kind === 'heli') { const q = f.sky.heli.p; p = [q[0], q[1] - 1.3, q[2]]; const d = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]); fov = clamp(2 * Math.atan(lerp(15, 8, ease(u)) / d) * 57.3, 10, 50); hard = true; } // the view from the helicopter, zooming in
    else if (P.kind === 'wheel') { const x = 1.62 * P.side; p = rel(x, -.12, 2.2 - u * .5); a = rel(.72 * P.side, -.12, -.6); fov = 52; hard = true; }
    else if (P.kind === 'duel') { p = rel(P.side * 1.15, .62, -4.6); a = rel(-P.side * .5, .1, 7); fov = 42; } // over the bonnet to whoever is behind
    else if (P.kind === 'chase') { p = rel(P.side * lerp(1.6, -.4, ease(u)), .95 + u * .5, 6.4 - u * .6); a = rel(0, .35, -14); fov = 44; }
    else if (P.kind === 'nose') { p = rel(1.35 * P.side, .02, -3.1 + u * .5); a = rel(.5 * P.side, -.05, 1); fov = 50; hard = true; }
    else if (P.kind === 'front') { p = rel(P.side * lerp(2.1, .6, ease(u)), .25, -5.4 - u); a = rel(0, .05, 0); fov = 44; }
    else if (P.kind === 'rear') { p = rel(P.side * .9, .5, 5.0 + u); a = rel(0, .3, -6); fov = 46; }
    else if (P.kind === 'low') { p = rel(P.side * lerp(1.8, 2.6, u), -.22, 4.2 - u * 1.2); a = rel(-.2 * P.side, .05, -2); fov = 40; }
    else { p = rel(P.side * 5.6, .35 + u * .5, lerp(2.4, -2.2, ease(u))); a = rel(0, -.02, lerp(.4, -.2, u)); fov = 40; } // tracking alongside
    if (!P.p) { const g = H(p[0], p[2]) + (hard ? .16 : .45); if (p[1] < g) p[1] = g; const q = trk.ground(p[0], p[2], { i: car.cg.i }); if (q && Math.abs(q.lat) > (q.lat < 0 ? trk.WL : trk.WR)[q.i | 0] - .5) p[1] = Math.max(p[1], g + 1.9); }
    if (!sm) sm = { p: p.slice(), a: a.slice() }; else { const kp = hard ? 1 : 1 - Math.exp(-dt * 6), ka = hard ? 1 : 1 - Math.exp(-dt * 14); if (P.p) sm.p = p; else { const mv = [car.v[0] * dt, car.v[1] * dt, car.v[2] * dt]; for (let i = 0; i < 3; i++) { sm.p[i] += mv[i]; sm.p[i] += (p[i] - sm.p[i]) * kp; } } for (let i = 0; i < 3; i++) { sm.a[i] += car.v[i] * dt; sm.a[i] += (a[i] - sm.a[i]) * ka; } }
    const w = P.p ? .010 : .006; f.w = (f.w || 0) + dt; cam.position.set(...sm.p); cam.up.set(0, 1, 0); cam.lookAt(sm.a[0] + Math.sin(f.w * 1.3) * w * 3, sm.a[1] + Math.sin(f.w * 1.9 + 1) * w * 3, sm.a[2]); fov = tall ? Math.min(78, fov * 1.55) : fov; if (roll) cam.rotateZ(roll); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; } f.dist = Math.hypot(sm.p[0] - c[0], sm.p[1] - c[1], sm.p[2] - c[2]); f.kind = P.kind; f.t = t;
    let j = -1; PLACES.forEach((q, i) => { if (s >= q[0] - 12) j = i; }); if (j !== seen) { seen = j; if (j >= 0 && s - PLACES[j][0] < 200 && !f.grid) return PLACES[j]; } return null;
  };
  return f;
}
