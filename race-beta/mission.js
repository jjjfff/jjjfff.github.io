// Mission 1, "Escape to the countryside": the machines have taken the city, and a friend in the village can hide you. It is quiet at first. Then a car that drives itself, with people trapped inside, comes from behind and rams you, another stands across the road, and two more box you in. Then the light helicopter shoots, and it goes quiet. You hear the Apache before it rises over the moor, with its gun first and then with rockets, which bring a wall down on the road. It leaves, and comes back behind you for the last stretch.
// Everything starts at a place on the road and not at a moment, so that a slow driver is not swamped. Distances are metres along the course, as in laid.js.
// Nothing on the screen explains what goes on: Sam, in the back, tells it in LINES, which are shown like the subtitles of a film.
// This file decides who attacks, when, and how they drive. The guns, the rockets and the damage are in battle.js, the two helicopters in sky.js and gunship.js.
import * as T from 'three';
import { EVEN } from './pack.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const ROAD = { cars: [[1150, [0]], [2550, [1, 2]]], block: [2120, 3], heli: 4200, hush: 5230, ship: 5480, rockets: 6650, wall: 6960, over: 7800, last: 8110, health: [[2480, -1.3], [4050, 1.3], [5420, -1.3], [6640, 1.3]] }; // cars: where, and which of them. block: where a car stands across the road, and which
export const RIDE = 'Crag', STAND = [1.20, 1.95]; // what you drive, and where the gun is in the back of it: up and back from the centre of gravity. Whoever shoots stands there
export const GANG = ['Sport', 'Crag', 'Tor', 'Tor']; // what they drive
const RETRY = [590, 14, 24]; // after a wreck the quiet part is shorter: metres of it that are left out, the seconds on the clock for them, and how fast you start
const CAR = { back: 95, faster: 13, boost: [2.1, 1.25], tough: .36, hurt: .85, close: 8, slip: 125, reach: 42, rush: [1.7, 1.5], push: 6 }; // how far behind you they come on to the road and how much faster than you, how much more engine and grip than an even car, what is left of your bullets against them, how much a knock from one hurts, how much faster than you they drive into your tail, how far behind they have to be before they turn up again, from how near your gun goes for them, how much quicker still they are while they are far behind, and a push in m/s2 on top of that
const HELI = { life: 210, gun: [.1, 1.5], hurt: 2, speed: 250, wide: .8 }; // what it can take, seconds between its shots and how long a burst lasts, what a shot takes
const ROCKET = [1.15, .85]; // seconds that the laser points at the road before a rocket leaves, and that it flies
const SHIP = { burst: 1.7, lag: .6, hurt: 1.7 }; // how long the Apache's bursts are and what a shot takes. lag: how late the gunners in the air follow a car that swerves, in seconds
// how much your enemies hurt you, and seconds between two bursts of the light helicopter and of the Apache, and between two volleys of rockets and how many there are in one
const LEVEL = { Club: { hurt: .19, heli: 3.2, ship: 4, salvo: 4.6, many: 2 }, Pro: { hurt: .28, heli: 2.4, ship: 3, salvo: 3.8, many: 3 }, Elite: { hurt: .42, heli: 1.8, ship: 2.3, salvo: 3.2, many: 3 } };

// What Sam says. [seconds of quiet before it, the line]; each stays for as long as it takes to read
const LINES = {
  start: [[1.6, 'Keep driving. Whatever happens, don’t stop.'], [1.2, 'Every car in that city turned on us at once.']],
  again: [[.6, 'We can still make it. Go!']],
  friend: [[0, 'My friend’s place is off the grid. Get us to the village and we’re safe.']],
  car: [[0, 'Headlights. Behind us, coming fast.']], seen: [[.2, 'Wait. There’s someone in there!'], [.3, 'They’re locked in. The car’s driving itself!'], [.3, 'I’ll go for the tyres. Hold it steady.']],
  ram: [[0, 'It’s trying to run us off the road!']], tyre: [[.5, 'Got the tyres. They’ll be all right. Keep going!']], tyre2: [[.4, 'That one’s done!']], tyre3: [[.4, 'Tyres gone. Sorry, mate!']],
  block: [[0, 'It’s blocking the road! Go round!']], two: [[0, 'Two more. They’re working together.']],
  heli: [[0, 'Helicopter. And there’s nobody flying it.'], [.3, 'Good. I can shoot that one down.']], down: [[.3, 'It’s going down!']],
  hear: [[0, 'Quiet.'], [1.4, 'Do you hear that?']], ship: [[0, 'Apache! Drive!']], armour: [[0, 'Bullets just bounce off. You’ll have to lose it!']],
  laser: [[0, 'That laser’s where the rocket lands. Stay off it!']], wall: [[0, 'The wall! Go round!']],
  over: [[.4, 'It’s backing off.'], [1.2, 'Why is it backing off?']], last: [[0, 'Behind us! Don’t brake!']], there: [[0, 'There! The village!']], low: [[0, 'We can’t take much more of this!']], safe: [[.5, 'We made it.']],
};

// tell: shows a line of Sam's, or takes it away. say: a line on the screen. kind: which car you drive. again: start from the beginning
export function makeMission({ scene, trk, pack, sky, arms, fire, audio, ear, tell, kind, again }) {
  const me = pack.me, h = sky.heli, M = { down: false, stage: '' }, GUNNER = { name: 'the helicopter', wrecks: 0 }, SHIPPER = { name: 'the gunship', wrecks: 0 }, AIR = { p: h.p, v: h.v, air: true }, ARMOUR = { p: [0, 0, 0], v: [0, 0, 0], air: true };
  let told = new Set(), life = HELI.life, late = 0, rest = 0, left = 0, shotT = 0, volley = 0, queue = [], swap = 0, w = [0, 0, 0], tough = 0;
  const L = () => LEVEL[pack.level], once = (k, f) => { if (!told.has(k)) { told.add(k); f(); } }, far = p => Math.hypot(p[0] - me.car.p[0], p[1] - me.car.p[1], p[2] - me.car.p[2]), flying = () => h.live && /rise|sweep|escort/.test(h.mode) && life > 0;
  const gone = e => { e.out = 3; e.boom = 0; }, right = () => { const g = me.car.cg; return [-g.tz, g.tx]; };
  M.retry = false; M.roll = 6; M.reset = () => { told = new Set(); life = HELI.life; rest = 2; left = shotT = volley = 0; queue = []; M.down = false; talk = []; shown = 0; tell(''); w = [0, 0, 0]; tough = 0; late = -1.7; rumble = 0; fallen = null; stones.length = 0; heap.visible = false;
    pack.cars.forEach((e, i) => { gone(e); e.leave = false; e.pass = e.prey = e.parked = null; e.ram = false; e.flat = null; tune(e, i, 1, 1); });
    const skip = M.retry ? RETRY[0] : 0, i = trk.ix(Math.round((trk.s0 + skip) / trk.ds)); pack.put(me, i, -1.7, 0); me.prog = skip; me.off = -1.7 - trk.line[i]; pack.t = M.retry ? RETRY[1] : 0; M.roll = M.retry ? RETRY[2] : 6; M.again = M.retry; M.retry = false; };

  // ---- the cars. The people in them can't stop them, and they have no guns: they drive into you. Each goes round and round through this: it rams you from behind, gets past, blocks the road in front of you and brakes, and drops back again
  function tune(e, i, a, b) { const q = EVEN[kind()][GANG[i]]; e.car.tune = [CAR.boost[0] * (q?.[0] ?? 1) * a, CAR.boost[1] * (q?.[1] ?? 1) * b]; e.trust = (q?.[2] ?? 1) * 1.15 * b; }
  const mood = (e, m) => { e.mood = m; e.moodT = 0; e.hits = 0; };
  function come(e) { const c = me.car, i = trk.ix(c.cg.i - Math.round(CAR.back / trk.ds)), lat = clamp(-c.cg.lat, -1.6, 1.6); e.out = 0; e.boom = 0; pack.put(e, i, lat, Math.min(c.speed + CAR.faster, trk.lineV[i] * 1.05)); e.prog = me.prog + trk.wrap(e.s - me.s); e.off = e.want = lat - trk.line[i]; e.done = e.stuck = 0; e.side = -Math.sign(c.cg.lat) || 1; mood(e, 'ram'); }
  const taken = (e, m) => pack.cars.some(o => o !== e && !o.out && !o.boom && !o.parked && !o.leave && o.mood === m);
  pack.chase = (e, dt) => { const g = e.prog - me.prog, v = Math.max(0, me.car.vf); e.pass = e.prey = null; e.ram = false; if (e.leave || me.boom || me.done) return [.7, g > -25 ? Math.max(6, v * .6) : 9]; e.moodT += dt; const t = e.moodT, rush = g < -25; if (rush !== e.rush) { e.rush = rush; tune(e, pack.cars.indexOf(e), ...(rush ? CAR.rush : [1, 1])); } { const c = e.car, i = c.cg.i, most = Math.min(v + 9, trk.lineV[trk.ix(i + 12)] * 1.12); if (rush && c.vf > 5 && c.vf < most && c.wh.some(w => w.contact)) for (let k = 0; k < 3; k++) c.v[k] -= c.m[[2, 5, 8][k]] * CAR.push * dt; } // even a truck can catch a sports car here: you only see it in the mirror, a long way back
    if (e.mood === 'ram') { e.prey = me; e.ram = true; if (g > 3) mood(e, 'block'); else if (e.hits > 1 || t > 14 || g > -9 && (e.by2 = (e.by2 || 0) + dt) > 7) { e.by2 = 0; mood(e, taken(e, 'block') || taken(e, 'pass') ? 'rest' : 'pass'); } return [1.12, e.hits && t < 30 && g > -7 && (e.back = (e.back || 0) + dt) < 1.4 ? v - 4 : (e.back = 0, g < -22 ? 99 : v + CAR.close)]; }
    if (e.mood === 'pass') { e.pass = me; if (g > 8) mood(e, 'block'); else if (t > 11) mood(e, 'ram'); return [1.12, 99]; }
    if (e.mood === 'block') { e.prey = me; e.ram = g < 0; if (t > 10 || e.hits > 1) mood(e, 'rest'); else if (g < -4) mood(e, 'ram'); const brake = t % 4 > 2.6 && g < 30; return [1.12, brake ? Math.max(5, v - 9) : clamp(v + (14 - g) * .5, g > 90 ? 3 : 7, 99)]; }
    if (t > 4 && g < -12) mood(e, 'ram'); e.pass = g > -6 && g < 9 ? me : null; return [1.12, Math.max(6, v - (g > -16 ? 8 : 0))]; };
  { const was = pack.onHit; pack.onHit = (a, b, v, ...q) => { was?.(a, b, v, ...q); const e = a === me ? b : b === me ? a : null; if (e && v > 1.5) { e.hits = (e.hits || 0) + 1; me.thrown = 1.2; } }; } // a knock also makes the next wall hurt less
  // one that stands across the road, and moves into your way when you get close
  function park(e, s) { const i = trk.ix(Math.round(s / trk.ds)), side = Math.random() < .5 ? -1 : 1, lat = side * 2.5, c = e.car; e.out = 0; e.boom = 0; pack.put(e, i, lat, 0); c.place(trk.at(i, lat), Math.atan2(-trk.TX[i], -trk.TZ[i]) + side * Math.PI / 2, i); e.prog = me.prog + trk.wrap(e.s - me.s); e.done = 0; e.go = 0; if (c.gear < 1) c.shift(1); e.parked = e => { const d = far(c.p), on = d < Math.max(45, me.car.speed * 1.9) && Math.abs(c.cg.lat * side) > .9 && !e.stop; if (!on && e.go) e.stop = true; if (on) e.go = 1; return { throttle: on ? .55 : 0, brake: on ? 0 : 1, steer: 0, hand: on ? 0 : 1 }; }; e.stop = false; }
  // a car whose tyres are gone: rubber, smoke and sparks where the rim runs along the road, for as long as it slides
  function rims(dt) { for (const e of pack.cars) { if (!e.flat || e.out === 3) continue; const c = e.car, n = e.flat.wheel; if (!e.flat.told) { e.flat.told = true; done++; SAY(done === 1 ? 'tyre' : done % 2 ? 'tyre3' : 'tyre2', 1); const [d, pan] = ear(c.p); audio.pop(Math.min(1, 9 / d), pan); } if (c.speed < 2 || far(c.p) > 120) continue;
      for (const k of [n, n ^ 1]) { const w = c.wh[k]; if (!w.contact) continue; const p = [w.cx, w.cy + .06, w.cz]; if (Math.random() < dt * 40) fire.spark(p, c.v, 3, 1); if (Math.random() < dt * 26) fire.puff({ p, v: [c.v[0] * .2 + rnd(-1, 1), rnd(.5, 1.6), c.v[2] * .2 + rnd(-1, 1)], s0: .3, s1: rnd(1.2, 2.2), life: rnd(.7, 1.4), a: .4, tone: .62, drag: 1.8 }); } } }
  let done = 0;
  // ---- what Sam says: one line after the other. A new moment cuts off what was still to come. low: does not interrupt
  let talk = [], shown = 0; function SAY(k, low) { if (!LINES[k] || low && (talk.length || shown > .4)) return; talk = LINES[k].map(q => [...q]); if (shown > .5) shown = .01; }
  function speak(dt) { if (shown > 0 && (shown -= dt) <= 0) tell(''); if (shown <= 0 && talk.length && (talk[0][0] -= dt) <= 0) { const q = talk.shift()[1]; tell(q); shown = 1.3 + q.length * .052; } }
  // ---- what each gun goes for. at: where the gunner thinks it is, if that is somewhere else
  M.target = e => { if (e !== me) return null;
    let best = null, by = 1e9; const see = (t, d) => { if (me.mark?.p === t.p) d *= .7; if (d < 105 && d < by) { by = d; best = t; } }; for (const o of pack.cars) if (!o.out && !o.boom && !o.leave && far(o.car.p) < CAR.reach) { const c = o.car, q = o.tyre ||= [0, 0, 0], k = c.toB(me.car.p[0] - c.p[0], 0, me.car.p[2] - c.p[2]), w = c.wh[(k[2] > 0 ? 2 : 0) + (k[0] > 0 ? 1 : 0)], z = c.toW(w.x?.[0] ?? Math.sign(k[0]) * .75, -.3, (k[2] > 0 ? 1 : -1) * 1.3); for (let j = 0; j < 3; j++) q[j] = c.p[j] + z[j]; see({ o, p: q, v: c.v }, far(c.p)); } if (flying()) { AIR.p = h.p; AIR.v = h.v; see(AIR, far(h.p)); } const a = arms.raid()?.now; if (!best && a && !a.off) { const p = arms.ship(); for (let k = 0; k < 3; k++) { ARMOUR.p[k] = p[k]; ARMOUR.v[k] = me.car.v[k]; } see(ARMOUR, far(p)); } return best; }; // the nearest one, and it does not change its mind too easily
  M.tough = CAR.tough; M.hurt = by => L().hurt * (by.car ? CAR.hurt : 1) * (me.hp < 30 ? .6 : 1); /* they ease off a little when you are nearly done for */ M.think = e => { if (e === me && e.on && e.arm) arms.launch(e); };
  // ---- bullets in the air: has one that flies from p to q hit something?
  M.air = (p, q, hurt, by) => { if (by !== me) return false; const near = (o, r) => { const d = [0, 1, 2].map(k => q[k] - p[k]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, t = clamp(((o[0] - p[0]) * d[0] + (o[1] - p[1]) * d[1] + (o[2] - p[2]) * d[2]) / l, 0, 1), at = p.map((x, k) => x + d[k] * t); return Math.hypot(at[0] - o[0], at[1] - o[1], at[2] - o[2]) < r && at; }; let at = null;
    if (flying() && (at = near(h.p, 1.9))) { fire.spark(at, h.v, 4, 1.2); const [d, pan] = ear(at); audio.ting(d * .5, pan); if ((life -= hurt) <= 0) { M.down = true; sky.hit(); SAY('down'); audio.beep(980, .09, .14); } return true; }
    const s = arms.ship(); if (s && (at = near(s, 2.6))) { fire.spark(at, me.car.v, 3, 1.2); const [d, pan] = ear(at); audio.ting(d * .5, pan); if (++tough === 14) SAY('armour', 1); return true; } return false; };
  M.bar = () => flying() ? [[h.p[0], h.p[1] + 3, h.p[2]], life / HELI.life] : null; M.health = ROAD.health;

  // ---- the light helicopter's gun. Its shots are the same as those of the Apache
  function shoot() { const c = me.car, r = right(), d = late - c.cg.lat, n = Math.sin(h.yaw), m = Math.cos(h.yaw), p = [h.p[0] - n * 2.2, h.p[1] - 1, h.p[2] - m * 2.2], t = far(p) / HELI.speed, q = [c.p[0] + w[0] * t + r[0] * d + rnd(-1, 1) * HELI.wide, 0, c.p[2] + w[2] * t + r[1] * d + rnd(-1, 1) * HELI.wide * 1.5], g = { i: c.cg.i }; trk.ground(q[0], q[2], g); q[1] = g.h + .05; arms.raid().shots.push({ p, q, t: 0, T: Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / HELI.speed, A: { e: GUNNER, to: me, hits: 0, hurt: HELI.hurt } }); const [l, pan] = ear(p); audio.gun(l, pan); fire.light?.(p, 3, .5, .05); }
  // ---- a rocket of the Apache: it lands where you would be if you kept going like this, or beside that
  function rocket([lat, more]) { const raid = arms.raid(), c = me.car, T = ROCKET[0] + ROCKET[1], i = trk.ix(c.cg.i + Math.round((Math.max(4, c.vf) * T + more) / trk.ds)); const n = volley ^= 1; arms.bomb(() => raid.pod(n), trk.at(i, lat, .05), ROCKET[1], SHIPPER, null, ROCKET[0]); }

  // ---- a rocket brings down a roadside wall, and its stones lie on that half of the road
  const NS = 54, heap = new T.InstancedMesh(new T.DodecahedronGeometry(.5, 0), new T.MeshLambertMaterial({ color: '#8b8273', flatShading: true }), NS), stones = [], X = new T.Object3D(); heap.castShadow = heap.receiveShadow = true; heap.frustumCulled = false; heap.visible = false; scene.add(heap); let fallen = null, rumble = 0;
  function breach() { const c = me.car, n = Math.round(Math.max(75, c.speed * 2.3) / trk.ds); for (let k = 0; k < 60; k++) { const i = trk.ix(c.cg.i + n + k), walls = [-1, 1].filter(s => { const t = (s < 0 ? trk.tl : trk.tr)[i], w = (s < 0 ? trk.WL : trk.WR)[i]; return (t === 1 || t === 2) && w < 9; }); if (!walls.length) continue; const side = walls.includes(Math.sign(c.cg.lat)) ? Math.sign(c.cg.lat) : walls[0], w = (side < 0 ? trk.WL : trk.WR)[i]; arms.bomb(() => arms.raid().pod(0), trk.at(i, side * w, .6), .8, SHIPPER, () => tumble(i, side, w), .7); return true; } return false; }
  function tumble(i, side, w) { fallen = { i, side, t: 0 }; stones.length = 0; for (let k = 0; k < NS; k++) { const u = Math.random() ** .8, a = trk.at(trk.ix(i + Math.round(rnd(-1.6, 1.6))), side * w, rnd(.2, 1.2)), lat = side * (w - u * (w - .5)), b = trk.at(trk.ix(i + Math.round(rnd(-2.4, 2.4) / trk.ds)), lat + rnd(-.3, .3), .12 + (1 - u) * rnd(0, .7)); b[0] += rnd(-.8, .8) * trk.TX[i]; b[2] += rnd(-.8, .8) * trk.TZ[i]; stones.push({ a, b, T: .35 + u * .6 + rnd(0, .25), up: 1 + u * rnd(1, 3), r: [rnd(0, 6), rnd(0, 6), rnd(0, 6)], s: [rnd(.5, 1.1), rnd(.35, .7), rnd(.45, .9)] }); } const p = trk.at(i, side * w, .8), [d, pan] = ear(p); audio.boom(d * .7, pan, 1.2); for (let k = 0; k < 12; k++) fire.puff({ p: [p[0] + rnd(-2, 2), p[1] + rnd(0, 1), p[2] + rnd(-2, 2)], v: [rnd(-3, 3), rnd(1, 4), rnd(-3, 3)], s0: .6, s1: rnd(2, 3.4), life: rnd(1.2, 2.4), a: .5, tone: .72, drag: 1.6 }); }
  function rubble(dt) { if (!fallen) return; if (fallen.t < 2) { fallen.t += dt; stones.forEach((s, k) => { const u = Math.min(1, fallen.t / s.T); X.position.set(...s.a.map((x, j) => x + (s.b[j] - x) * u + (j === 1 ? s.up * 4 * u * (1 - u) : 0))); X.rotation.set(s.r[0] * (1 + 2 * u), s.r[1] * (1 + u), s.r[2]); X.scale.set(...s.s); X.updateMatrix(); heap.setMatrixAt(k, X.matrix); }); heap.count = stones.length; heap.visible = true; heap.instanceMatrix.needsUpdate = true; } rumble -= dt;
    const c = me.car, g = c.cg; if (fallen.t > .5 && Math.abs((g.i - fallen.i) * trk.ds) < 3.6 && g.lat * fallen.side > -.2 && g.lat * fallen.side < 7 && rumble <= 0 && c.speed > 4) { rumble = 1; for (const k of [0, 2]) c.v[k] *= .68; c.v[1] += 2.2; c.o[0] += rnd(.3, .8); c.o[2] += rnd(-1, 1); me.thrown = 1.2; audio.hit(9); arms.hurt(me, 45, WALL); } }

  // how loud the rotor of a helicopter is that you can hear but not see: as if it were so many metres away. null: as loud as it really is
  M.rotor = () => hush > 0 && !me.boom ? 130 - 95 * clamp((7.5 - hush) / 7.5, 0, 1) : null; let hush = 0, chase = 0;
  const WALL = { name: 'the falling wall', wrecks: 0 };
  M.step = (dt, live) => { // live: the mission is going on, and you are driving
    const c = me.car, s = c.cg.s, raid = arms.raid(), k = 1 - Math.exp(-dt / SHIP.lag); late += (c.cg.lat - late) * k; for (let q = 0; q < 3; q++) w[q] += (c.v[q] - w[q]) * k; rubble(dt); rims(dt); speak(dt); hush = live && told.has('hush') ? Math.max(0, hush - dt) : 0; if (me.boom) { left = 0; queue = []; if (me.boom < .6) { M.retry = true; again(); } return; } if (!live) { left = 0; queue = []; if (me.done) once('safe', () => { raid?.leave(); SAY('safe'); }); return; }
    once('start', () => { done = 0; SAY(M.again ? 'again' : 'start'); }); if (!M.again && s > trk.s0 + 300) once('friend', () => SAY('friend')); if (me.hp < 30) once('low', () => SAY('low', 1)); if (s > trk.s1 - 190) once('there', () => SAY('there'));
    for (const e of pack.cars) if (!e.out && !e.parked && !e.leave) { const d = far(e.car.p); if (d < 17) once('inside', () => SAY('seen')); if (e.hits && told.has('inside')) once('rammed', () => SAY('ram', 1)); }
    { const e = pack.cars[ROAD.block[1]]; if (!e.out && e.parked && far(e.car.p) < 120) once('blocked', () => SAY('block')); } if (arms.bombs.length && told.has('rockets')) once('laser', () => SAY('laser'));
    ROAD.cars.forEach(([at, who], i) => { if (s > at && s < ROAD.heli) once('car' + i, () => { for (const [n, k] of who.entries()) { const e = pack.cars[k]; e.hp = 100; if (n) e.late = 3.5; else come(e); } SAY(i ? 'two' : 'car'); }); });
    for (const e of pack.cars) if (e.late > 0 && (e.late -= dt) <= 0) come(e);
    if (s > ROAD.cars[0][0]) once('block', () => { const e = pack.cars[ROAD.block[1]]; e.hp = 60; park(e, ROAD.block[0]); });
    for (const e of pack.cars) if (!e.out && !e.boom && !e.leave && !e.parked && e.prog < me.prog - CAR.slip) come(e); // it slipped and lost you: here it is again
    if (s > ROAD.heli && s < ROAD.hush - 300) once('heli', () => { sky.want = true; rest = 3; SAY('heli'); });
    if (s > ROAD.hush) once('hush', () => { sky.home = true; hush = 7.5; for (const e of pack.cars) e.leave = true; }); if (s > ROAD.hush + 60) once('hear', () => SAY('hear'));
    if (s > ROAD.ship) once('ship', () => { const q = raid.cover(c, clamp(c.speed * 5.5, 130, 290)); raid.hunt(SHIPPER, me, Math.random() < .5 ? -1 : 1, { hide: [...q, 1.2] }); rest = 7; }); if (raid?.now && !raid.now.hide) once('seen', () => SAY('ship'));
    if (s > ROAD.rockets) once('rockets', () => { rest = 1.2; });
    if (s > ROAD.wall && raid?.now && !queue.length && !told.has('wall')) { if (breach()) { told.add('wall'); rest = Math.max(rest, 3.4); SAY('wall'); } }
    if (s > ROAD.over) once('over', () => { raid?.leave(); queue = []; SAY('over'); });
    if (s > ROAD.last) once('last', () => { raid.hunt(SHIPPER, me, 1, { behind: true }); chase = 2.6; SAY('last'); });
    if (told.has('last') && raid?.now && s < trk.s1 - 12 && (chase -= dt) <= 0) { chase = .5; const u = clamp((s - ROAD.last) / (trk.s1 - ROAD.last), 0, 1), v = Math.max(0, c.vf), back = v < 9 ? 3 : 15 - 5 * u; const n = volley ^= 1; arms.bomb(() => raid.pod(n), trk.at(trk.ix(c.cg.i + Math.round((v * .95 - back) / trk.ds)), rnd(-2, 2), .05), .5, SHIPPER, null, .45); } // the rockets walk up behind you: slow down and they have you
    for (const e of pack.cars) if ((e.leave || e.parked) && !e.out && !e.boom && Math.abs(e.prog - me.prog) > (e.parked && e.prog > me.prog ? 1e4 : 140)) { gone(e); e.parked = null; }
    if (flying() && /sweep|escort/.test(h.mode) && !sky.home) { if (left > 0) { left -= dt; for (shotT -= dt; shotT <= 0; shotT += HELI.gun[0]) shoot(); } else if ((rest -= dt) <= 0 && far(h.p) < 60) { left = HELI.gun[1]; shotT = 0; rest = L().heli * rnd(.8, 1.3); } } else left = 0;
    const A = raid?.now; if (A?.war && !A.off && !A.hide && !told.has('last')) { const r = right(), d = late - c.cg.lat; A.hurt = SHIP.hurt; A.lag = [r[0] * d, r[1] * d]; if ((rest -= dt) <= 0) { if (told.has('rockets') && (swap ^= 1)) { const n = L().many; queue = Array.from({ length: n }, (_, k) => [k * .65, k ? rnd(-2.2, 2.2) : clamp(c.cg.lat, -2.2, 2.2), k ? rnd(-4, 8) : 0]); rest = L().salvo; } else { raid.shoot(.7, SHIP.burst); rest = L().ship * rnd(.85, 1.2) + SHIP.burst; } } }
    for (let k = queue.length - 1; k >= 0; k--) if ((queue[k][0] -= dt) <= 0) { const [q] = queue.splice(k, 1); rocket([q[1], q[2]]); }
  };
  arms.war = M; sky.war = true; return M;
}
