// What Sam decides: whose tyres to shoot at, when to fire, when to reload, and when to let go of the gun to keep his balance. sam.js draws it. Nothing here moves his feet: it only asks the balance (sim.face) to turn him round
import { SIDE, still } from './sam.js';
import { BED, toBed } from './g1bed.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
export const GUN = { speed: 260, gap: [.45, .95], reload: 2.6, balls: 9, wide: .024, far: 24 }; // a double-barrelled shotgun: metres a second, seconds between its two shots, seconds to reload, how many balls in a shot and how far they spread in radians, and how far he shoots in metres
const TURN = 7, REACH = 1.35; // how fast he swings the gun, in radians a second, and how far round from the way his back faces he can aim

// hit: called with each shot, where it leaves the gun and how fast it flies, in the world
export function makeShooter({ sam, shot }) {
  const G = { A: still(), to: null, shots: 0, left: 2, steady: 1 }, A = G.A, v = [0, 0, 0]; let fire = 0, rest = .6, face = 0, kick = 0, sway = Math.random() * 9, seen = 0, glance = 0, clear = 0;
  G.reset = () => { Object.assign(A, still()); G.to = null; G.left = 2; fire = kick = 0; rest = .6; face = 0; A.yaw = 0; clear = 0; };
  // a place in the world, or a direction, in the bed's axes
  const bed = (car, p) => { const b = toBed(car.toB(p[0] - car.p[0], p[1] - car.p[1], p[2] - car.p[2]).map((x, i) => x - BED[i])); return b; };
  const world = (car, p) => { const w = car.toW(-p[1] + BED[0], p[2] + BED[1], -p[0] + BED[2]); return [car.p[0] + w[0], car.p[1] + w[1], car.p[2] + w[2]]; };
  const tyre = (car, o, from) => { let best = null, by = 1e9; for (const w of o.wh) { if (w.flat) continue; const p = [w.px, w.g.h + w.R * .8, w.pz], b = bed(car, p), l = Math.hypot(b[0] - from[0], b[1] - from[1]) * (w === G.at ? .8 : 1); if (l < by) { by = l; best = w; } } return G.at = best || o.wh[0]; }; // the nearest one that is still whole
  const aim = (car, o, from, w = tyre(car, o, from)) => { for (let i = 0; i < 3; i++) v[i] = o.v[i] - car.v[i]; const p = [w.px, w.g.h + w.R * .8, w.pz], a = bed(car, p), l = Math.hypot(a[0] - from[0], a[1] - from[1], a[2] - from[2]), t = l / GUN.speed, b = bed(car, p.map((x, i) => x + v[i] * t)); return [Math.atan2(b[1] - from[1], b[0] - from[0]), Math.atan2(b[2] - from[2], Math.hypot(b[0] - from[0], b[1] - from[1])), l]; };
  // foes: the cars he may shoot at. ok: he is on his feet
  G.step = (dt, { car, sim, ok, foes }) => {
    const q = sim.data.qpos, w = sim.data.qvel, from = [q[0], q[1], 1.56], spin = Math.hypot(w[3], w[4]), slide = Math.hypot(w[0], w[1]); sway += dt; kick = Math.max(0, kick - dt * 3.6); A.flash = Math.max(0, A.flash - dt * 16);
    // is he steady? A big wobble, and the left hand goes out for balance as the robot's does. It comes back when that is over
    const bad = !ok || sim.up < .88 || spin > 3.4 || slide > 1.5; clear = bad ? 0 : clear + dt; const want = bad ? 1 : clear > .35 ? 0 : A.loose; A.loose += clamp(want - A.loose, -dt * 3.5, dt * 7); G.steady = 1 - A.loose;
    // the nearest one, and he does not change his mind easily. What is behind comes first: it is catching up
    seen -= dt; if (seen <= 0 || G.to && !foes.includes(G.to)) { seen = .25; let best = null, by = 1e9; for (const o of foes) { const b = bed(car, o.p), l = Math.hypot(b[0], b[1]); if (l > (o.reach || GUN.far) * (o === G.to ? 1.15 : 1)) continue; const k = l * (o === G.to ? .6 : 1) * (b[0] > 2 ? 1.5 : 1); if (k < by) { by = k; best = o; } } if (best !== G.to) { G.to = best; rest = Math.max(rest, .25); } }
    let on = false; if (G.to) { const [y, p, l] = aim(car, G.to, from), near = clamp(1 - l / 60, 0, 1), py = y + Math.sin(sway * 1.7) * .006, pp = clamp(p, -.75, .7) + Math.sin(sway * 2.3) * .004; const dy = wrap(py - A.yaw), dp = pp - A.pitch, k = 1 - Math.exp(-dt * 14); A.yaw = wrap(A.yaw + clamp(dy * k, -TURN * dt, TURN * dt)); A.pitch += clamp(dp * k, -TURN * dt, TURN * dt);
      const body = 2 * Math.atan2(q[6], q[3]), round = wrap(y - SIDE - body), can = Math.abs(round) < REACH; if (Math.abs(wrap(y - SIDE - face)) > .30) face = wrap(y - SIDE); A.raise += clamp((ok && can && A.loose < .8 ? 1 : 0) - A.raise, -dt * 4, dt * 4); on = can && A.raise > .97 && !(l < 2.2) && Math.abs(dy) < .035 + .05 * near && Math.abs(dp) < .04 + .05 * near && p > -.8; A.look = A.yaw; }
    else { A.raise = Math.max(0, A.raise - dt * 3); glance -= dt; if (glance <= 0) { glance = rnd(1.5, 5); G.gaze = Math.random() < .55 ? Math.PI : rnd(-2.6, 2.6); } const g = wrap(G.gaze - A.look); A.look = wrap(A.look + clamp(g, -3 * dt, 3 * dt)); A.yaw = A.look; A.pitch *= Math.exp(-dt * 3); if (Math.abs(wrap(A.look - face)) > .9) face = A.look; }
    if (ok) sim.face = wrap(sim.face + clamp(wrap(face - sim.face), -1.8 * dt, 1.8 * dt)); // round he goes, but not all at once
    if (A.reload > 0) { if (ok && A.loose < .5) A.reload += dt / GUN.reload; if (A.reload >= 1) { A.reload = 0; G.left = 2; rest = .15; } }
    else if (kick < .25 && (G.left <= 0 || !G.to && G.left < 2 && ok)) A.reload = 1e-4;
    else if ((rest -= dt) <= 0 && on && A.loose < .2) { rest = rnd(...GUN.gap); G.left--; G.shots++; sam.pose(sim.data, A); A.kick = kick = 1; A.flash = 1; G.lit = true; const m = sam.muzzle, d = sam.dir, yw = Math.atan2(d.y, d.x), pt = Math.asin(clamp(d.z, -1, 1)), at = world(car, [m.x, m.y, m.z]), [y, p] = aim(car, G.to, [m.x, m.y, m.z], G.at); // the gun points where his arms put it. The shot goes where he means it to, which is almost the same
      for (let i = 0; i < GUN.balls; i++) { const r = GUN.wide * Math.sqrt(Math.random()), t = Math.random() * 6.283, a = yw + clamp(wrap(y - yw), -.10, .10) + r * Math.cos(t), b = pt + clamp(p - pt, -.10, .10) + r * Math.sin(t), u = car.toW(-Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)); shot([...at], u.map((x, k) => x * GUN.speed + car.v[k]), false, i); } }
    A.kick = kick;
  };
  // the same shot again, for the replay
  G.again = car => { const m = sam.muzzle, d = sam.dir, at = world(car, [m.x, m.y, m.z]); for (let i = 0; i < GUN.balls; i++) { const k = GUN.wide, u = car.toW(-d.y + rnd(-k, k), d.z + rnd(-k, k), -d.x); shot([...at], u.map((x, j) => x * GUN.speed + car.v[j]), true, i); } };
  return G;
}
