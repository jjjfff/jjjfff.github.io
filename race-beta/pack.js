// The race: seven rivals in a mix of cars, with the same physics as yours, how they drive, and what happens when cars touch.
import { Car } from './physics.js';
import { follow } from './driver.js';
import { HALF } from './track.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const LEVELS = { Club: .90, Pro: .985, Elite: 1.03 }, SLACK = { Club: .05, Pro: .02, Elite: 0 }; // pace, and how far a leader will ease off to keep you in the race
const TUNE = { Elite: [1.14, 1.06] }; // the quickest rivals also have a little more engine and grip than you. Your own car is never changed.
export const CHASERS = [['a driverless car', 'White'], ['a driverless truck', 'Chalk'], ['a driverless car', 'Blue'], ['the car across the road', 'Black'], ['an oncoming car', 'Green'], ['an oncoming car', 'Red'], ['an oncoming car', 'Silver']]; // who comes after you in mission 1, and who only comes the other way, see mission.js
export const RIVALS = [['Wren', 'Red'], ['Idris', 'Yellow'], ['Maeve', 'Blue'], ['Tomas', 'Green'], ['Priya', 'Orange'], ['Callum', 'White'], ['Noor', 'Violet']];
// The cars are far from equal, so a rival in another kind of car is evened up with yours: [engine, grip] by your car, then by theirs. A third number is the grip its driver counts on in a bend, where that is less, because the SUV is tall and goes up on two wheels. Yours is never changed.
export const EVEN = { Sport: { Sport: null, Merlin: [1.6, 1.18], Tor: [3.1, 1.10, 1.01], Crag: [3.3, 1.14, 1.01] }, Merlin: { Sport: [.54, .94], Merlin: null, Tor: [1.75, 1.08, 1.02], Crag: [1.7, 1.08, .98] }, Tor: { Sport: [.37, .86], Merlin: [.66, .93], Tor: null, Crag: [1.0, 1.02, .97] }, Crag: { Sport: [.36, .85], Merlin: [.62, .91], Tor: [.88, .94], Crag: null } };
const EDGE = HALF - 1.0, SIDE = 2.2; // how far out a driver will put the car, and the room left beside another
const RAD = .93; // three circles stand in for the body when cars touch

export function makePack(T, me, roster = RIVALS) {
  const P = { T, cars: [], all: [], t: 0, on: false, idle: 0, laps: 1, level: 'Pro' }, L = T.L;
  const entry = (car, name, paint, skill) => ({ car, name, paint, skill, prog: 0, s: 0, off: 0, want: 0, done: 0, lap: 0, stuck: 0, seed: skill * 97 % 1, thr: 1, out: 0 });
  P.me = entry(me, 'You', '', 0); roster.forEach(([n, p], i) => { const c = new Car((x, z, o) => T.ground(x, z, o)); c.rate = 360; P.cars.push(entry(c, n, p, i / 6)); }); P.all = [P.me, ...P.cars]; P.mates = [P.me]; // mates: everyone who is playing
  P.seat = (e, c, even) => { if (e.car.c !== c) e.car.fit(c); e.even = even; }; // which car a rival drives, and what evens it up with yours: more or less engine, grip
  P.goal = () => (P.laps - 1) * L + T.s1 - T.s0;

  const slot = k => { const s = T.s0 - 7 - k * 7.5; return [T.ix(Math.round(s / T.ds)), k % 2 ? 1.75 : -1.75]; };
  P.grid = () => { // the quickest start at the front, you start at the back
    P.t = 0; P.on = false; P.blast = null; for (const e of P.cars) { const t = P.lead ? [1.34, 1.12] : TUNE[P.level], q = e.even; e.car.tune = e.human || !t && !q ? null : [0, 1].map(k => Math.min((t?.[k] ?? 1) * (q?.[k] ?? 1), k && q && e.car.c.most || 9)); e.trust = q ? q[2] || e.car.tune[1] / (t?.[1] ?? 1) : 0; } /* trust: the grip that the speed for each bend is worked out from */ for (const e of P.all) { e.astray = null; e.out = 0; e.crashed = false; } const order = [...P.cars].sort((a, b) => b.skill - a.skill); order.push(P.me);
    order.forEach((e, k) => { const [i, lat] = slot(k); put(e, i, lat, 0); e.prog = T.wrap(e.s - T.s0); e.done = 0; e.lap = 0; e.off = e.want = lat - T.line[i]; e.stuck = 0; }); if (P.lead) { const e = P.cars[0], i = T.ix(Math.round((T.s0 + 14) / T.ds)); put(e, i, 0, 0); e.prog = T.wrap(e.s - T.s0); e.off = e.want = -T.line[i]; } /* Santa has a head start */ rank();
  };
  function put(e, i, lat, v) { e.car.place(T.at(i, lat), Math.atan2(-T.TX[i], -T.TZ[i]), i); T.ground(e.car.p[0], e.car.p[2], e.car.cg); e.s = e.car.cg.s; if (v) { const c = e.car, m = c.m; c.v = [-m[2] * v, -m[5] * v, -m[8] * v]; for (const w of c.wh) w.w = v / w.R; } }
  P.put = put; P.back = e => { const w = e.astray, g = w || e.car.cg; put(e, g.i, clamp(g.lat, -2, 2), 6); if (w) e.prog = w.prog; e.astray = null; }; // back on the road, and where it was left
  // Nothing stops a car from leaving the course, but it does not count. True once it has: then it has a few seconds to come back by itself
  P.stray = (e, dt) => { const c = e.car, g = c.cg, far = Math.hypot(c.p[0] - T.X[g.i], c.p[2] - T.Z[g.i]) - Math.abs(g.lat), off = Math.abs(g.lat) > (g.lat < 0 ? g.wl : g.wr) + 1 || far > 25; let w = e.astray;
    if (!off && !w) return 0; w = e.astray ||= { i: g.i, lat: g.lat, s: g.s, prog: e.prog, t: 0, d: 0 }; w.t += dt; w.d += c.speed * dt; if (off) return w.t;
    if (T.wrap(g.s - w.s) > w.d * 1.25 + 15) return 99; e.astray = null; return 0; }; // a short cut to another part of the road is not coming back
  P.roll = v => { for (const e of P.all) put(e, e.car.cg.i, e.car.cg.lat, v); }; // everyone already moving, for a race without start lights
  const rank = () => { P.order = [...P.all].sort((a, b) => !!a.out - !!b.out || (a.done || 1e9) - (b.done || 1e9) || b.prog - a.prog); P.order.forEach((e, i) => { e.pos = i + 1; }); };

  // what one driver decides: hold the line, pull out to pass, leave room alongside, or sit behind and wait
  function think(e, dt) {
    const c = e.car, v = c.speed, lat = c.cg.lat, i = c.cg.i, base = T.line[i]; let want = 0, cap = 99, busy = false, near = null, ng = 1e9, fire = null, fg = 0;
    const lineAt = T.line[T.ix(i + Math.round((6 + v * .5) / T.ds))];
    for (const o of P.all) { if (o === e || o.out === 3) continue; const g = T.wrap(o.s - e.s); if (o.out === 2 || o.boom) { if (g > -6 && g < 115 && (!fire || g < fg)) { fire = o; fg = g; } } else if (g > 0 && g < ng && o !== e.prey) { ng = g; near = o; } }
    c.tow = near && ng < 38 && Math.abs(near.car.cg.lat - lat) < 1.3 ? .30 * clamp((38 - ng) / 26, 0, 1) * clamp(v / 30, 0, 1) : 0; // slipstream
    if (near && !(e.ram && near === e.prey)) { const o = near.car, ov = o.speed, close = v - ov, ol = o.cg.lat, reach = 7 + v * .35 + Math.max(0, close) * 1.7;
      if (ng < reach && ng > 4.4) {
        const L1 = ol - SIDE, R1 = ol + SIDE, okL = L1 >= -EDGE, okR = R1 <= EDGE, tight = T.lineV[T.ix(i + Math.round(v * 1.1 / T.ds))] < 17, side = e.side && (e.side < 0 ? okL : okR) ? e.side : okL && okR ? (Math.abs(L1 - lineAt) < Math.abs(R1 - lineAt) ? -1 : 1) : okL ? -1 : okR ? 1 : 0;
        if (side && (!tight || ov < 5)) { e.side = side; want = (side < 0 ? L1 : R1) - lineAt; busy = true; }
        if (Math.abs(ol - lat) < 1.95) cap = Math.max(ov + clamp((ng - 6.2) * .55, -6, 9), side && ov < 3 && ng > 4.9 ? 2.5 : 0); // still lined up behind: do not run into the back
      } else if (ng >= reach) e.side = 0; }
    for (const o of P.all) { if (o === e || o.out > 1 || o === e.prey) continue; const g = T.wrap(o.s - e.s); if (Math.abs(g) > 5.4) continue; const ol = o.car.cg.lat, d = lat - ol, sg = Math.abs(d) < .3 ? (e.seed > .5 ? 1 : -1) : Math.sign(d), t = clamp(ol + sg * SIDE, -EDGE, EDGE), w = lineAt + want; if (sg > 0 ? w < t : w > t) { want = t - lineAt; busy = true; } if (Math.abs(d) < 1.9 && g > 0) cap = Math.min(cap, o.car.speed - 1.5); }
    if (fire) { const ol = fire.car.cg.lat; want = -fire.side * EDGE - lineAt; busy = true; if (Math.abs(lat - ol) < 2.5 && fg > 0) cap = Math.min(cap, Math.sqrt(12 * Math.max(1.5, fg - 9)) + fire.car.speed * .6); } // steer round a car on fire, and slow down until there is room
    if (e.dodge && !fire) { const ol = e.dodge.lat, t = ol > 0 ? ol - 3.1 : ol + 3.1; if (Math.abs(lineAt + want - ol) < 3) { want = clamp(t, -EDGE, EDGE) - lineAt; busy = true; } } // battle mode: steer round paint on the road
    if (e.fetch && !e.dodge && !fire) { want = clamp(e.fetch.lat, -EDGE, EDGE) - lineAt; busy = true; } // battle mode: hurt, so it drives over the health
    if (e.prey) { want = clamp(e.prey.car.cg.lat, -EDGE, EDGE) - lineAt; busy = true; } // battle mode: swerve into the car alongside
    if (e.pass) { const o = e.pass.car, ol = o.cg.lat, g = T.wrap(e.pass.s - e.s), to = e.side && Math.abs(ol) < 1 ? e.side : ol > 0 ? -1 : 1; e.side = to; want = to * EDGE - lineAt; busy = true; cap = g > 0 && g < 9 && Math.abs(ol - lat) < 1.9 ? Math.max(8, o.speed + (g - 5.5) * 2) : 99; } // mission 1: get past, on whichever side there is more room
    if (Math.abs(lat) > HALF + .5) want = -lineAt; // two wheels off: ease back towards the middle
    let r = (e.prey || e.pass ? 7 : busy ? 2.6 : 1.1) * dt; if (T.C.big && v > 30 && Math.abs(want) > Math.abs(e.off) - .2) { let a = 0; for (let q = 0; q < 50; q += 8) a = Math.max(a, Math.abs(T.lineK[T.ix(i + q)])); r *= clamp(1.3 - a * v * v / 6, .12, 1); } /* no swerving about in a fast bend */ e.off += clamp(want - e.off, -r, r); e.busy = busy;
    // pace: each driver's skill, a little more when behind you and a little less when well clear, so the race stays close
    const far = P.mates.map(o => o.prog), m = Math.max(...far), o = Math.min(...far), gap = e.prog > m ? e.prog - m : e.prog < o ? e.prog - o : 0, lv = LEVELS[P.level], band = gap > 0 ? -clamp((gap - 30) / 700, 0, SLACK[P.level]) : clamp((-gap - 30) / 700, 0, .06); let pace = lv + (e.skill - .5) * .055 + band + Math.sin(P.t * .13 + e.seed * 40) * .012; if (busy) pace *= .985; e.pace = pace;
    e.thr = clamp(.80 + (pace - .80) * 1.25, .72, 1); if (pace < .8) cap = Math.min(cap, 66 * (pace + .12)); return { cap, pace };
  }
  P.steer = (e, dt, pace, cap) => { const q = think(e, dt), f = follow(e.car, T, pace ?? q.pace, Math.min(cap ?? 99, q.cap), e.off); f.throttle = Math.min(f.throttle, pace ? 1 : e.thr); return f; };

  P.step = (dt, hold) => { // the rivals. your own car is stepped by the game
    if (P.on) P.t += dt;
    for (const e of P.cars) { if (e.out) { retire(e, dt); continue; } const c = e.car; c.as.auto = c.as.abs = c.as.tc = c.as.esc = true;
      const self = !e.human || P.human(e, dt, hold); if (e.human) { /* another player has the wheel */ }
      else if (e.parked) Object.assign(c.in, e.parked(e)); // mission 1: it stands across the road
      else if (e.boom) { Object.assign(c.in, { throttle: 0, steer: 0, brake: .4, hand: 1 }); aside(e, dt, 3.8 - e.boom); }
      else if (hold) { c.in.steer = 0; c.in.brake = 1; c.in.hand = 1; c.in.throttle = hold > 1 ? .35 + .3 * Math.max(0, Math.sin(P.idle * (5 + e.seed * 3) + e.seed * 9)) : 0; }
      else { const f = P.lead || P.chase ? P.steer(e, dt, ...(P.lead || P.chase)(e, dt)) : P.steer(e, dt, undefined, e.done ? 21 : 99); if (P.t < 1.2 + e.seed * .25) f.throttle *= clamp((P.t - e.seed * .22) * 3, 0, 1); Object.assign(c.in, f, { hand: 0 }); if (c.gear < 0) c.shift(1); }
      c.step(dt); T.ground(c.p[0], c.p[2], c.cg);
      if (!hold && !e.boom && !e.parked && !(T.open && e.done)) { const bad = self && c.speed < 2.2 || c.m[4] < .3 || self && Math.abs(c.cg.lat) > HALF + 5 || !isFinite(c.p[0]); e.stuck = bad ? e.stuck + dt : Math.max(0, e.stuck - dt * 2); if (e.stuck > (c.m[4] < .3 ? 1.6 : 3) && clearAt(e)) { const i = T.ix((c.cg.i | 0) + 2); put(e, i, T.line[i], 9); e.off = 0; e.stuck = 0; e.jump = 1; } else if (e.stuck > 8) for (let q = 6; q < 40; q += 3) { const i = T.ix((c.cg.i | 0) + q); if (P.all.some(o => o !== e && o.out !== 3 && Math.abs(T.wrap(o.s - i * T.ds)) < 9)) continue; put(e, i, T.line[i], 9); e.off = 0; e.stuck = 0; e.jump = 1; break; } } }
    P.idle = (P.idle || 0) + dt; P.touch(); track(dt); rank();
  };
  // the engine goes: a second of smoke and misfires, then the bang, a spin, and the car rolls to a stop at the side of the road. out: 1 failing, 2 blown, 3 left behind and forgotten
  P.blow = e => { e.out = 1; e.outT = 0; e.kick = Math.random() < .5 ? -1 : 1; };
  function aside(e, dt, t) { const c = e.car, g = c.cg; if (t < 3 && Math.abs(g.lat) > 1.2) e.side = Math.sign(g.lat); const l = g.lat * e.side, to = clamp((HALF - .55 - l) * 1.6, 0, 3.4) * (t < 9 ? 1 : 0); if (t > .35 && t < 9 && c.speed < 16) { const fx = -c.m[2], fz = -c.m[8], f = fx * g.tx + fz * g.tz, cr = fz * g.tx - fx * g.tz, er = Math.atan2(f < 0 ? -cr : cr, Math.abs(f)); c.o[1] += (clamp(-er * 3, -2.6, 2.6) - c.o[1]) * Math.min(1, dt * 5); } if (t > .35 && c.speed < 34) { c.p[0] -= g.tz * e.side * to * dt; c.p[2] += g.tx * e.side * to * dt; } } // a wreck is nudged towards the verge so the road stays open
  // mission 1: the tyres are shot. The car slews sideways, and if it is quick enough it may trip and roll. It never burns, and the people in it stay in it. wheel: the one that goes first
  P.flat = (e, i) => { const c = e.car, k = i >= 0 ? i & 1 ? 1 : -1 : Math.random() < .5 ? -1 : 1; e.out = 2; e.outT = 0; e.flat = { k, roll: c.speed > 15 && (P.rolls = !P.rolls), wheel: i ?? (k < 0 ? 2 : 3), tip: 0 }; c.wh[e.flat.wheel].flat = true; e.side = Math.sign(c.cg.lat) || 1; c.as.esc = c.as.tc = c.as.abs = false; if (c.speed > 8) c.o[1] += k * 1.1; };
  function slew(e, dt) { const c = e.car, f = e.flat, t = e.outT; c.in.throttle = 0; c.in.brake = t > 1.1 ? .5 : 0; c.in.hand = t < 1.1 || c.speed < 3 ? 1 : 0; c.in.steer = t < .8 ? f.k * -.6 : 0; if (t < .7 && c.speed > 8) c.o[1] += f.k * 2.6 * dt;
    const vb = c.toB(...c.v), side = Math.abs(vb[0]); if (f.roll && !f.tip && t > .3 && side > 6) { f.tip = t; const s = Math.sign(vb[0]); c.v[1] += 2.5; c.o[2] -= s * clamp(side * .42, 3.6, 5.6); } if (!f.tip) aside(e, dt, t); if (t > 9 && Math.abs(T.wrap(P.me.s - e.s)) > 150) e.out = 3; }
  function retire(e, dt) { const c = e.car; e.outT += dt; if (e.out === 3) return; if (e.flat && e.out === 2) { slew(e, dt); c.step(dt); T.ground(c.p[0], c.p[2], c.cg); return; }
    if (e.out === 1) { const f = P.steer(e, dt); f.throttle *= Math.sin(e.outT * 38) > .1 ? .55 : 0; Object.assign(c.in, f, { hand: 0 }); if (e.outT > 1.15) { e.out = 2; e.outT = 0; P.blast = e; const g = c.cg; e.side = Math.abs(g.lat) > .6 ? Math.sign(g.lat) : g.wr > g.wl ? 1 : -1; if (c.speed > 8) c.o[1] += e.kick * 2.5; c.v[1] += 1.5; c.as.esc = c.as.tc = false; } }
    else { c.in.throttle = 0; c.in.steer = 0; c.in.hand = e.outT < .7 || c.speed < 3 ? 1 : 0; c.in.brake = e.outT > .7 ? .38 : 0; aside(e, dt, e.outT);
      if (e.outT > 9 && Math.abs(T.wrap(P.me.s - e.s)) > 260) e.out = 3; }
    c.step(dt); T.ground(c.p[0], c.p[2], c.cg); }
  const clearAt = e => P.all.every(o => o === e || o.out === 3 || Math.abs(T.wrap(o.s - e.s)) > 12);
  function track(dt) { const goal = P.goal(); P.news = null; for (const e of P.all) { const s = e.car.cg.s; e.prog += T.wrap(s - e.s); e.s = s; if (P.on && !e.done && !e.out && e.prog >= goal) { e.done = P.t; P.news = e; } } }

  // contact between cars: push them apart and swap momentum at the point of touch, with a little rub
  P.touch = () => { const A = P.all; P.bump = 0; for (const e of A) e.car.knock = 0;
    for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { if (A[i].out === 3 || A[j].out === 3) continue; const a = A[i].car, b = A[j].car, dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2]; if (dx * dx + dz * dz > 26 || Math.abs(a.p[1] - b.p[1]) > 1.2) continue;
      let best = 0, ra, rb, nx, nz; for (const u of a.c.touch) for (const w of b.c.touch) { const ax = a.m[2] * u, az = a.m[8] * u, bx = b.m[2] * w, bz = b.m[8] * w, ex = dx + bx - ax, ez = dz + bz - az, d = Math.hypot(ex, ez) || 1e-6, pen = 2 * RAD - d; if (pen > best) { best = pen; nx = ex / d; nz = ez / d; ra = [ax + nx * RAD, az + nz * RAD]; rb = [bx - nx * RAD, bz - nz * RAD]; } }
      if (!best) continue; for (const [c, q] of [[a, -1], [b, 1]]) { c.p[0] += nx * best * .5 * q; c.p[2] += nz * best * .5 * q; }
      const wa = a.toW(...a.o)[1], wb = b.toW(...b.o)[1], vx = b.v[0] + wb * rb[1] - a.v[0] - wa * ra[1], vz = b.v[2] - wb * rb[0] - a.v[2] + wa * ra[0], vn = vx * nx + vz * nz; if (vn >= 0) continue;
      const into = a.v[0] * nx + a.v[2] * nz >= -(b.v[0] * nx + b.v[2] * nz); // which of the two is doing the pushing
      const cr = (r, x, z) => r[1] * x - r[0] * z, hit = (x, z, k) => { const ma = 1 / a.c.mass, mb = 1 / b.c.mass, Ia = 1 / (a.c.I[1] * 1.6), Ib = 1 / (b.c.I[1] * 1.6), j = k / (ma + mb + cr(ra, x, z) ** 2 * Ia + cr(rb, x, z) ** 2 * Ib); for (const [c, r, q, m, I] of [[a, ra, -1, ma, Ia], [b, rb, 1, mb, Ib]]) { c.v[0] += x * j * m * q; c.v[2] += z * j * m * q; const w = cr(r, x, z) * j * I * q; c.o[1] += w * c.m[4]; } return j; };
      hit(nx, nz, -vn * 1.18); const tx = -nz, tz = nx, vt = vx * tx + vz * tz; hit(tx, tz, clamp(-vt * .35, -1.2 * -vn * .3, 1.2 * -vn * .3));
      if (-vn > 1.8) { a.blows?.push([[ra[0], 0, ra[1]], [-nx, 0, -nz], -vn * .75]); b.blows?.push([[rb[0], 0, rb[1]], [nx, 0, nz], -vn * .75]); } a.knock = Math.max(a.knock, -vn); b.knock = Math.max(b.knock, -vn); const at = [a.p[0] + ra[0], a.p[1], a.p[2] + ra[1]]; if (i === 0) { P.bump = Math.max(P.bump, -vn); } if (-vn > 1.2) (P.sparks ||= []).push([at, -vn, a.v]); P.onHit?.(A[i], A[j], -vn, nx, nz, into); } };
  return P;
}
