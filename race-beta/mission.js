// Mission 1, "Escape to the countryside": from the inn over the moor to the village. It is quiet at first. Then a car comes from behind, passes and shoots back at you, then another one, then a light helicopter, then the Apache with its gun, and at last with rockets.
// Everything starts at a place on the road and not at a moment, so that a slow driver is not swamped. Distances are metres along the course, as in laid.js.
// This file decides who attacks, when, and how they drive. The guns, the rockets and the damage are in battle.js, the two helicopters in sky.js and gunship.js.
import { EVEN } from './pack.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const ROAD = { cars: [1150, 2550], heli: 4200, ship: 5650, rockets: 6850, over: 7850, health: [[2480, -1.3], [4050, 1.3], [5600, -1.3], [6800, 1.3]] };
export const GANG = ['Merlin', 'Sport']; // what the two of them drive
const CAR = { back: 95, faster: 13, boost: [2.2, 1.28], ahead: [20, 42], far: 65, shy: 20, tough: .6 }; // how far behind you they come on to the road and how much faster than you, how much more engine and grip than an even car, how far in front they stay, alone and when the other one is there too, and from how far they shoot. shy: your gun leaves a car alone until it has passed you once, or has been behind you for this many seconds. tough: what is left of your bullets against them
const HELI = { life: 210, gun: [.1, 1.5], hurt: 2.3, speed: 250, wide: .8 }; // what it can take, seconds between its shots and how long a burst lasts, what a shot takes
const SHIP = { burst: 1.7, lag: .6, hurt: 2 }; // how long the Apache's bursts are and what a shot takes. lag: how late the gunners in the air follow a car that swerves, in seconds
// how much your enemies hurt you, and seconds between two bursts of a car, of the light helicopter and of the Apache, and between two volleys of rockets and how many there are in one
const LEVEL = { Club: { hurt: .24, car: 5, heli: 3.2, ship: 4, salvo: 4.6, many: 2 }, Pro: { hurt: .36, car: 3.6, heli: 2.4, ship: 3, salvo: 3.8, many: 3 }, Elite: { hurt: .52, car: 2.6, heli: 1.8, ship: 2.3, salvo: 3.2, many: 3 } };

// say: a line on the screen. kind: which car you drive. again: start from the beginning
export function makeMission({ trk, pack, sky, arms, fire, audio, ear, say, kind, again }) {
  const me = pack.me, h = sky.heli, M = { down: false, stage: '' }, GUNNER = { name: 'the helicopter', wrecks: 0 }, SHIPPER = { name: 'the gunship', wrecks: 0 }, AIR = { p: h.p, v: h.v, air: true }, ARMOUR = { p: [0, 0, 0], v: [0, 0, 0], air: true };
  let told = new Set(), life = HELI.life, late = 0, rest = 0, left = 0, shotT = 0, volley = 0, queue = [], swap = 0, w = [0, 0, 0], tough = 0;
  const L = () => LEVEL[pack.level], once = (k, f) => { if (!told.has(k)) { told.add(k); f(); } }, far = p => Math.hypot(p[0] - me.car.p[0], p[1] - me.car.p[1], p[2] - me.car.p[2]), flying = () => h.live && /rise|sweep|escort/.test(h.mode) && life > 0;
  const gone = e => { e.out = 3; e.boom = 0; }, right = () => { const g = me.car.cg; return [-g.tz, g.tx]; };
  M.reset = () => { told = new Set(); life = HELI.life; rest = 2; left = shotT = volley = 0; queue = []; M.down = false; w = [0, 0, 0]; tough = 0; late = -1.7; pack.cars.forEach((e, i) => { gone(e); e.leave = false; e.pass = null; const q = EVEN[kind()][GANG[i]]; e.car.tune = CAR.boost.map((b, k) => b * (q?.[k] ?? 1)); e.trust = (q?.[2] ?? 1) * 1.2; }); const i = trk.ix(Math.round(trk.s0 / trk.ds)); pack.put(me, i, -1.7, 0); me.prog = 0; me.off = -1.7 - trk.line[i]; };

  // ---- the cars
  function come(e) { const c = me.car, i = trk.ix(c.cg.i - Math.round(CAR.back / trk.ds)), lat = clamp(-c.cg.lat, -1.6, 1.6); e.out = 0; e.boom = 0; pack.put(e, i, lat, Math.min(c.speed + CAR.faster, trk.lineV[i] * 1.05)); e.prog = me.prog + trk.wrap(e.s - me.s); e.off = e.want = lat - trk.line[i]; e.done = e.stuck = 0; e.rest = 1.5; e.side = -Math.sign(c.cg.lat) || 1; }
  pack.chase = e => { const g = e.prog - me.prog, v = Math.max(0, me.car.vf), other = pack.cars.some(o => o !== e && !o.out && o.prog > me.prog - 30), i = pack.cars.indexOf(e); if (e.leave) { e.pass = null; return [.7, g > -25 ? Math.max(6, v * .6) : 9]; } e.pass = g < 9 ? me : null; if (g < 9) return [1.12, 99]; const stay = CAR.ahead[other && !i ? 1 : 0]; return [1.12, clamp(v + (stay - g) * .45, g > 110 ? 3 : 7, 99)]; }; // it passes you as fast as it can, and then keeps just in front
  // ---- what each gun goes for. at: where the gunner thinks it is, if that is somewhere else
  M.target = e => { if (e !== me) { const r = right(), d = late - me.car.cg.lat; return e.leave ? null : { o: me, p: me.car.p, at: [me.car.p[0] + r[0] * d, me.car.p[1], me.car.p[2] + r[1] * d], v: me.car.v }; }
    let best = null, by = 1e9; const see = (t, d) => { if (me.mark?.p === t.p) d *= .7; if (d < 105 && d < by) { by = d; best = t; } }; for (const o of pack.cars) if (!o.out && !o.boom && (o.seen ||= o.prog > me.prog - 2 || o.since > CAR.shy)) see({ o, p: o.car.p, v: o.car.v }, far(o.car.p)); if (flying()) { AIR.p = h.p; AIR.v = h.v; see(AIR, far(h.p)); } const a = arms.raid()?.now; if (!best && a && !a.off) { const p = arms.ship(); for (let k = 0; k < 3; k++) { ARMOUR.p[k] = p[k]; ARMOUR.v[k] = me.car.v[k]; } see(ARMOUR, far(p)); } return best; }; // the nearest one, and it does not change its mind too easily
  M.tough = CAR.tough; M.hurt = by => L().hurt * (by.car && !by.seen ? .6 : 1); M.think = (e, dt) => { e.rest -= dt; e.since += dt; if (e === me) { if (e.on && e.arm) arms.launch(e); return; } if (e.out || e.boom || e.leave) return; const d = far(e.car.p); if (e.rest > 0 || !e.on || !e.arm || d > CAR.far || me.boom || me.done || pack.cars.some(o => o !== e && o.salvo > 0)) return; if (arms.launch(e)) { e.salvo = 1.1; e.rest = L().car * rnd(.8, 1.4) * (flying() || !e.seen ? 1.7 : 1) + 1.1; } };
  // ---- bullets in the air: has one that flies from p to q hit something?
  M.air = (p, q, hurt, by) => { if (by !== me) return false; const near = (o, r) => { const d = [0, 1, 2].map(k => q[k] - p[k]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, t = clamp(((o[0] - p[0]) * d[0] + (o[1] - p[1]) * d[1] + (o[2] - p[2]) * d[2]) / l, 0, 1), at = p.map((x, k) => x + d[k] * t); return Math.hypot(at[0] - o[0], at[1] - o[1], at[2] - o[2]) < r && at; }; let at = null;
    if (flying() && (at = near(h.p, 1.9))) { fire.spark(at, h.v, 4, 1.2); const [d, pan] = ear(at); audio.ting(d * .5, pan); if ((life -= hurt) <= 0) { M.down = true; sky.hit(); say('You got the helicopter', 2.4); audio.beep(980, .09, .14); } return true; }
    const s = arms.ship(); if (s && (at = near(s, 2.6))) { fire.spark(at, me.car.v, 3, 1.2); const [d, pan] = ear(at); audio.ting(d * .5, pan); if (++tough === 6) say('Your gun does nothing to it. Dodge!', 2.6); return true; } return false; };
  M.bar = () => flying() ? [[h.p[0], h.p[1] + 3, h.p[2]], life / HELI.life] : null; M.health = ROAD.health;
  M.warn = () => left > 0 && flying() ? { d: 20, side: 0, shot: true, front: true, text: '▲ Helicopter firing!' } : null;

  // ---- the light helicopter's gun. Its shots are the same as those of the Apache
  function shoot() { const c = me.car, r = right(), d = late - c.cg.lat, n = Math.sin(h.yaw), m = Math.cos(h.yaw), p = [h.p[0] - n * 2.2, h.p[1] - 1, h.p[2] - m * 2.2], t = far(p) / HELI.speed, q = [c.p[0] + w[0] * t + r[0] * d + rnd(-1, 1) * HELI.wide, 0, c.p[2] + w[2] * t + r[1] * d + rnd(-1, 1) * HELI.wide * 1.5], g = { i: c.cg.i }; trk.ground(q[0], q[2], g); q[1] = g.h + .05; arms.raid().shots.push({ p, q, t: 0, T: Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / HELI.speed, A: { e: GUNNER, to: me, hits: 0, hurt: HELI.hurt } }); const [l, pan] = ear(p); audio.gun(l, pan); fire.light?.(p, 3, .5, .05); }
  // ---- a rocket of the Apache: it lands where you would be if you kept going like this, or beside that
  function rocket([lat, more]) { const raid = arms.raid(), c = me.car, T = 1.7, i = trk.ix(c.cg.i + Math.round((Math.max(4, c.vf) * T + more) / trk.ds)); volley ^= 1; arms.bomb(raid.pod(volley), trk.at(i, lat, .05), T, SHIPPER); }

  M.step = (dt, live) => { // live: the mission is going on, and you are driving
    const c = me.car, s = c.cg.s, raid = arms.raid(), k = 1 - Math.exp(-dt / SHIP.lag); late += (c.cg.lat - late) * k; for (let q = 0; q < 3; q++) w[q] += (c.v[q] - w[q]) * k; if (me.boom) { left = 0; queue = []; if (me.boom < .6) again(); return; } if (!live) { left = 0; queue = []; return; }
    once('start', () => say('Get to the village', 3));
    ROAD.cars.forEach((at, i) => { if (s > at && s < ROAD.heli) once('car' + i, () => { const e = pack.cars[i]; e.hp = 100; e.seen = false; e.since = 0; come(e); say(i ? 'Here comes another one' : 'Somebody is after you', 2.4); }); });
    for (const e of pack.cars) if (!e.out && !e.boom && !e.leave && e.prog < me.prog - 170) come(e); // it slipped and lost you: here it is again
    if (s > ROAD.heli && s < ROAD.ship - 300) once('heli', () => { sky.want = true; rest = 3; say('Helicopter! Shoot it down', 2.6); });
    if (s > ROAD.ship) once('ship', () => { sky.home = true; for (const e of pack.cars) e.leave = true; raid.hunt(SHIPPER, me, Math.random() < .5 ? -1 : 1); rest = 3.6; say('Gunship! Keep moving', 2.6); });
    if (s > ROAD.rockets) once('rockets', () => { rest = 1.2; say('Rockets! Stay out of the red rings', 3); });
    if (s > ROAD.over) once('over', () => { raid?.leave(); queue = []; say('It is turning away. Nearly there', 2.6); });
    for (const e of pack.cars) if (e.leave && !e.out && !e.boom && Math.abs(e.prog - me.prog) > 140) gone(e);
    if (flying() && /sweep|escort/.test(h.mode) && !sky.home) { if (left > 0) { left -= dt; for (shotT -= dt; shotT <= 0; shotT += HELI.gun[0]) shoot(); } else if ((rest -= dt) <= 0 && far(h.p) < 60) { left = HELI.gun[1]; shotT = 0; rest = L().heli * rnd(.8, 1.3); } } else left = 0;
    const A = raid?.now; if (A?.war && !A.off) { const r = right(), d = late - c.cg.lat; A.hurt = SHIP.hurt; A.lag = [r[0] * d, r[1] * d]; if ((rest -= dt) <= 0) { if (told.has('rockets') && (swap ^= 1)) { const n = L().many; queue = Array.from({ length: n }, (_, k) => [k * .65, k ? rnd(-2.2, 2.2) : clamp(c.cg.lat, -2.2, 2.2), k ? rnd(-4, 8) : 0]); rest = L().salvo; } else { raid.shoot(.7, SHIP.burst); rest = L().ship * rnd(.85, 1.2) + SHIP.burst; } } }
    for (let k = queue.length - 1; k >= 0; k--) if ((queue[k][0] -= dt) <= 0) { const [q] = queue.splice(k, 1); rocket([q[1], q[2]]); }
  };
  arms.war = M; sky.war = true; return M;
}
