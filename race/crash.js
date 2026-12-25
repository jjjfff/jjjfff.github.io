// Really hard crashes: the car blows up. A rival is out of the race; a player watches it burn for a few seconds and then gets a new car back on the road. Switched off for now: with C.on false a hard hit only dents the car, for everyone and in every mode; set it to true to bring explosions back.
import { HALF } from './track.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const HARD = 28, REST = 3.8; // how hard the car must hit, straight on, in metres a second (100 km/h into a wall), and how long a player waits
export function makeCrash({ pack, trk, fire, damage, onBoom, onBack }) {
  const C = { on: false, all: false, hard: HARD }, burns = new Map(), at = (c, x, y, z) => { const w = c.toW(x, y, z); return [c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2]]; };
  const mine = e => C.all || e === pack.me || e.human; // in battle mode every car comes back
  C.reset = () => { for (const e of pack.all) { e.boom = 0; e.crashed = false; e.view = null; } burns.clear(); };
  C.show = (e, life = 34) => { const c = e.car, group = fire.boom(at(c, 0, .1, -.2), 1.6, c.v), b = fire.burn({ group, at: () => at(c, 0, .30, .2), k: 1.0, life, smoke: 2.6 }); b.v = c.v; burns.set(e, b); damage.char(c, true); }; // the look of it, which the replay uses too
  C.blow = e => { const c = e.car; e.crashed = true; C.show(e); c.v[1] += rnd(3.2, 4.6); for (const k of [0, 2]) c.v[k] *= .75; c.o[0] += rnd(-1.6, 1.6); c.o[1] += rnd(1, 2.4) * (Math.random() < .5 ? -1 : 1); c.o[2] += rnd(1.2, 2.6) * (Math.random() < .5 ? -1 : 1);
    if (mine(e)) { e.boom = REST; e.view = null; e.side = Math.sign(c.cg.lat) || 1; } else { e.out = 2; e.outT = 0; e.side = Math.sign(c.cg.lat) || 1; c.as.esc = c.as.tc = false; } onBoom?.(e); };
  C.off = e => { const b = burns.get(e); if (b) { const p = b.at(); b.at = () => p; b.v = null; b.life = b.t + 4; b.flame = .4; burns.delete(e); } damage.fix(e.car); };
  C.back = e => { if (!e.boom) return; e.boom = 0; e.crashed = false; e.view = null; C.off(e); let i = trk.ix((e.car.cg.i | 0) + 2); for (let q = 0; q < 14; q++) { const j = trk.ix(i + Math.round(q * 4 / trk.ds)); if (pack.all.every(o => o === e || o.out === 3 || Math.abs(trk.wrap(o.s - j * trk.ds)) > 8 || Math.abs(o.car.cg.lat - trk.line[j]) > 2.4 && o.out < 2)) { i = j; break; } } pack.put(e, i, clamp(trk.line[i], -2, 2), 14); onBack?.(e); };
  C.step = (dt, live) => { for (const e of pack.all) { const c = e.car, v = Math.max(c.crash || 0, (c.knock || 0) * .6); if (e.boom) { if ((e.boom -= dt) <= 0) { e.boom = 1e-6; C.back(e); } } else if (C.on && live && v > C.hard && !e.out && !e.done) C.blow(e); } };
  // the camera stands on the road a little way back, where nothing can hide the car, and follows it as it goes
  C.view = (cam, e, dt) => { const c = e.car, g = c.cg, tall = cam.aspect < 1; let V = e.view; if (!V) { const sd = Math.abs(g.lat) > .5 ? -Math.sign(g.lat) : 1; V = e.view = { t: 0, i: g.i, l: sd * 1.6, p: cam.position.toArray(), a: c.p.slice(), f: cam.fov }; } V.t += dt;
    const off = Math.max(0, Math.abs(g.lat) - HALF), dx = trk.ix(V.i - Math.round((10 + V.t * .8) / trk.ds)), to = trk.at(dx, V.l, 2.3 + V.t * .25 + off * .32), k = 1 - Math.exp(-dt * 4.5); for (let q = 0; q < 3; q++) { V.p[q] += (to[q] - V.p[q]) * k; V.a[q] += (c.p[q] - V.a[q]) * (1 - Math.exp(-dt * 11)); }
    const d = Math.hypot(V.a[0] - V.p[0], V.a[1] - V.p[1], V.a[2] - V.p[2]), f = clamp(2 * Math.atan((tall ? 6.4 : 4.4) / Math.max(4, d)) * 57.3, 16, tall ? 72 : 56); V.f += (f - V.f) * k; cam.position.set(...V.p); cam.up.set(0, 1, 0); cam.lookAt(V.a[0], V.a[1] + .5, V.a[2]); cam.fov = V.f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  return C;
}
