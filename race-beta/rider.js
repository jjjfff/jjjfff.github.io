// Sam, or the robot, in the back of the pickup. Sam is drawn by sam.js and aims by shooter.js, but it is the robot that balances either way. This loads its physics (g1sim.js) only when it is wanted, moves it with the truck, and draws it.
// It has three ways to be: on its feet and balancing, lying in the bed after a fall until things are calm enough to get up, and thrown out on to the road.
import * as T from 'three';
import { unpack } from './land.js';
import { makeSim, makeTumble, STEP } from './g1sim.js';
import { makeBed, BED, toBed } from './g1bed.js';
import { makeLook } from './g1look.js';
import { makeSam, KEYS, still } from './sam.js';
import { makeShooter } from './shooter.js';
const FLOOR = [3.404, .778, 0], N = 36, F = N + 5 + KEYS.length, BLOCK = 450; // the middle of the bed's floor in the truck model's axes. What the replay keeps for each moment: how it is, where the road frame began, its pose, and what Sam is doing
const get = (f, as) => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r[as](); }), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const spin = ([x, y, z, w], v) => { const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };

export async function makeRider({ scene, parse, keep, ground, shot }) {
  const [{ default: load }, wasm, xml, meta, buf] = await Promise.all([import('./mujoco/mujoco.js'), unpack('mujoco/mujoco.bin'), get('g1-body.xml', 'text'), get('g1-policy.json', 'json'), get('g1-policy.bin', 'arrayBuffer')]);
  const mj = await load({ wasmBinary: wasm }), sim = makeSim(mj, xml, meta, buf), out = makeTumble(mj, xml), feel = makeBed(), names = Array.from({ length: sim.model.nbody }, (_, i) => mj.mj_id2name(sim.model, mj.mjtObj.mjOBJ_BODY.value, i));
  const looks = {}; let top = new T.Group(), bones = [], sam = null, gun = null; // what is drawn, and for Sam what he does with his arms
  const inBed = new T.Group(), onRoad = new T.Group(), M = new T.Matrix4(); inBed.position.set(...FLOOR); inBed.quaternion.setFromRotationMatrix(M.set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1)); onRoad.quaternion.setFromRotationMatrix(M.set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1)); scene.add(onRoad);
  const R = { mode: 'stand', t: 0, up: 0, best: 0, falls: 0, on: true, sim, mesh: null, who: '', tape: { n: 0, at: [], B: [] } }, was = [0, 0, 0], g = { i: 0 }; let acc = 0, rise = null, seated = false;
  const from = [0, 0, 0]; // where the road's frame begins in the world. Its axes are x north, y west, z up
  const toRoad = p => [-(p[2] - from[2]), -(p[0] - from[0]), p[1] - from[1]];
  // who stands there: 'Sam' or 'Robot'. Each is fetched the first time it is wanted
  let busy = null; R.dress = who => who === R.who ? busy : busy = dress(who); // the same promise for whoever asks again
  const dress = async who => { R.who = who; const L = await (looks[who] ||= (who === 'Sam' ? parse(get('sam.glb', 'arrayBuffer'), 'sam.glb').then(g => { const s = makeSam(g, names); keep(s.mesh.material); keep(s.gun.material); return { top: s.top, bones: [], mesh: s.mesh, sam: s, gun: makeShooter({ sam: s, shot: (...a) => shot?.(...a) }) }; }) : parse(get('g1-look.glb', 'arrayBuffer'), 'g1-look.glb').then(g => { const l = makeLook(g, names); keep(l.mesh.material); return l; }))); if (R.who !== who) return; top.removeFromParent(); ({ top, bones } = L); R.mesh = L.mesh; R.sam = sam = L.sam || null; R.gun = gun = L.gun || null; gun?.reset(); };
  R.stay = 0; // a mission needs him: he never leaves the truck, and no push that he feels is stronger than this, in metres a second squared, as if he held on. 0: he takes what comes
  R.wear = model => model.add(inBed);
  R.reset = () => { sim.reset(); gun?.reset(); feel.reset(); R.mode = 'stand'; R.t = R.up = 0; seated = false; };
  R.clear = () => { R.reset(); R.tape.n = 0; R.tape.at.length = R.tape.B.length = 0; };
  // out of the truck, with the speed it had. up: a blast throws it higher
  R.throw = (car, up = 0) => {
    const q = sim.data.qpos, v = sim.data.qvel, b2c = p => [-p[1], p[2], -p[0]], at = b2c([q[0], q[1], q[2]]).map((x, i) => x + BED[i]), o = car.o, w = spin(car.q, at), rel = b2c([v[0], v[1], v[2]]), c = [o[1] * at[2] - o[2] * at[1], o[2] * at[0] - o[0] * at[2], o[0] * at[1] - o[1] * at[0]], s = spin(car.q, rel.map((x, i) => x + c[i])), Q = [...q], U = [...v];
    from[0] = car.p[0] + w[0]; from[1] = car.p[1] + w[1]; from[2] = car.p[2] + w[2]; g.i = car.cg.i; Q[0] = Q[1] = Q[2] = 0; const V = [-(car.v[2] + s[2]), -(car.v[0] + s[0]), car.v[1] + s[1] + up]; U[0] = V[0]; U[1] = V[1]; U[2] = V[2];
    // its turn in the road's axes: bed axes to the truck's, the truck's turn, then the world's to the road's
    const A = new T.Quaternion(...car.q), bq = new T.Quaternion().setFromRotationMatrix(M.set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1)), r = bq.clone().invert().multiply(A).multiply(bq).multiply(new T.Quaternion(q[4], q[5], q[6], q[3])); Q[3] = r.w; Q[4] = r.x; Q[5] = r.y; Q[6] = r.z;
    out.start(Q, U); R.mode = 'road'; R.t = 0; acc = 0; };
  // it turns to face the nearest car, if there is one close by, or else the road, with a look round now and then
  let glance = 0, gaze = 0, held = 0; const look = (dt, car, others) => { glance -= dt; held -= dt; if (held > 0) return; let best = 16, at = null; for (const o of others) { const d = Math.hypot(o.p[0] - car.p[0], o.p[2] - car.p[2]); if (o !== car && d < best) { best = d; at = o; } } let to; if (at) { const b = toBed(car.toB(at.p[0] - car.p[0], 0, at.p[2] - car.p[2])); to = Math.atan2(b[1], b[0] + BED[2]); held = 1.5; } else { if (glance <= 0) { glance = 5 + Math.random() * 9; gaze = Math.random() < .6 ? 0 : (Math.random() * 2 - 1) * Math.PI; } to = gaze; } sim.face = to; };
  // others: the cars near by. foes: those he may shoot at
  R.step = (dt, car, calm, others = [], foes = []) => { truck = car; if (gun && R.mode !== 'road') gun.step(Math.min(dt, .05), { car, sim, ok: R.mode === 'stand', foes }); move(dt, car, calm, others); };
  const move = (dt, car, calm, others) => {
    const jump = Math.hypot(car.p[0] - was[0], car.p[1] - was[1], car.p[2] - was[2]) > 2 + 110 * dt; for (let i = 0; i < 3; i++) was[i] = car.p[i]; if (jump) R.reset(); // the truck has been put somewhere else
    const f = feel.feel(car.q, car.v, car.o, dt, car.in, car.vf), q = sim.data.qpos; R.t += dt; acc += dt; let n = 0; if (R.stay) { const p = Math.hypot(f.g[0], f.g[1]); if (p > R.stay) { f.g[0] *= R.stay / p; f.g[1] *= R.stay / p; } } while (acc >= STEP) { acc -= STEP; n++; }
    if (R.mode === 'road') { const p = out.data.qpos, x = from[0] - p[1], z = from[2] - p[0]; ground(x, z, g); out.road(toRoad([x, g.h, z]), [-g.nz, -g.nx, g.ny]); for (let i = 0; i < n; i++) out.step(); if (!(Math.abs(p[2]) < 1e3)) R.t = 99; if (R.t > 4 && calm) R.reset(); return; }
    if (R.mode === 'rise') { const u = clamp(R.t / 1.1, 0, 1), k = u * u * (3 - 2 * u); for (let i = 0; i < N; i++) q[i] = rise[0][i] + (rise[1][i] - rise[0][i]) * k; const l = Math.hypot(q[3], q[4], q[5], q[6]); for (let i = 3; i < 7; i++) q[i] /= l; sim.data.qvel.fill(0); if (u === 1) R.reset(); else mj.mj_forward(sim.model, sim.data); return; }
    if (sim.rises && !gun) look(dt, car, others); for (let i = 0; i < n; i++) sim.step(f);
    if (!isFinite(q[0] + q[2] + q[7])) { R.reset(); return; }
    if (R.stay && q[2] > 0) for (const [i, m] of [[0, .9], [1, .86]]) if (Math.abs(q[i]) > m) { const v = sim.data.qvel; q[i] = Math.sign(q[i]) * m; if (v[i] * q[i] > 0) v[i] = 0; }
    if (R.stay && q[2] <= 0) { R.reset(); return; }
    if (Math.abs(q[0]) > .95 || Math.abs(q[1]) > .92 || q[2] < 0) { if (R.mode === 'stand') R.falls++; R.throw(car); return; }
    if (R.mode === 'stand') { R.up += dt; R.best = Math.max(R.best, R.up); if (q[2] < .5 || sim.up < .45) { R.mode = 'down'; R.t = 0; R.falls++; R.up = 0; sim.limp = !sim.rises; seated = false; } }
    else if (sim.rises && q[2] > .6 && sim.up > .8) { R.mode = 'stand'; R.t = 0; } // it got up by itself
    else { const push = Math.hypot(f.g[0], f.g[1]); seated = push < 2.2 ? (seated || 0) + dt : 0; if (R.t > (sim.rises ? 14 : 1.5) && seated > .8) { const a = [...q], y = 2 * Math.atan2(q[6], q[3]), b = [...sim.home, .765, 1, 0, 0, 0, ...meta.rest]; if (a[3] < 0) for (let i = 3; i < 7; i++) a[i] *= -1; rise = [a, b]; R.mode = 'rise'; R.t = 0; } }
  };
  // ---- the replay is led through what was noted at the same moments as the cars
  R.note = t => { const K = R.tape; if (t === K.at[K.n - 1]) return; if (K.n % BLOCK === 0) K.B.push(new Float32Array(BLOCK * F)); const B = K.B[K.n / BLOCK | 0], o = K.n % BLOCK * F, road = R.mode === 'road'; B[o] = R.on ? road ? 2 : 1 : 0; B[o + 1] = from[0]; B[o + 2] = from[1]; B[o + 3] = from[2]; B.set(road ? out.data.qpos : sim.data.qpos, o + 5); if (gun) { KEYS.forEach((k, i) => { B[o + 5 + N + i] = k === 'flash' && gun.lit ? 1 : gun.A[k]; }); gun.lit = false; } K.at[K.n++] = t; };
  const lay = (d, model, q) => { for (let i = 0; i < N; i++) d.qpos[i] = q[i]; mj.mj_kinematics(model, d); }, mix = new Float32Array(N); let shown = -1;
  R.play = t => { const K = R.tape; if (!K.n) { shown = 0; return; } let a = 0, b = K.n - 1; while (b - a > 1) { const m = a + b >> 1; K.at[m] <= t ? a = m : b = m; } const X = K.B[a / BLOCK | 0], x = a % BLOCK * F, Y = K.B[b / BLOCK | 0], y = b % BLOCK * F, same = X[x] === Y[y] && Math.hypot(X[x + 5] - Y[y + 5], X[x + 6] - Y[y + 6]) < 6, u = same ? clamp((t - K.at[a]) / Math.max(1e-6, K.at[b] - K.at[a]), 0, 1) : 0; let d = 0; for (let i = 3; i < 7; i++) d += X[x + 5 + i] * Y[y + 5 + i]; for (let i = 0; i < N; i++) { const s = d < 0 && i > 2 && i < 7 ? -1 : 1; mix[i] = X[x + 5 + i] * (1 - u) + Y[y + 5 + i] * s * u; } shown = X[x]; const lit = gun?.A.flash; if (gun) KEYS.forEach((k, i) => { const p = X[x + 5 + N + i], n = Y[y + 5 + N + i]; gun.A[k] = k === 'yaw' || k === 'look' ? p + Math.atan2(Math.sin(n - p), Math.cos(n - p)) * u : p + (n - p) * u; }); if (gun && gun.A.flash > .5 && lit < .3 && X[x] === 1) again = true; for (let i = 0; i < 3; i++) from[i] = X[x + 1 + i]; if (shown === 2) lay(out.data, out.model, mix); else if (shown) lay(sim.data, sim.model, mix); };
  let again = false, truck = null;
  R.live = () => { shown = -1; R.reset(); };
  R.draw = eye => { const road = shown < 0 ? R.mode === 'road' : shown === 2, d = road ? out.data : sim.data, home = road ? onRoad : inBed; if (top.parent !== home) home.add(top); if (road) onRoad.position.set(...from); top.visible = R.on && shown !== 0; if (!top.visible) return; if (sam) { sam.pose(d, road ? { ...still(), loose: 1 } : gun.A); if (again && truck) gun.again(truck); again = false; } const X = d.xpos, Q = d.xquat; bones.forEach((b, i) => { b.position.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); b.quaternion.set(Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3], Q[i * 4]); }); top.updateMatrixWorld(true); if (eye) top.visible = eye.distanceToSquared(top.getWorldPosition(new T.Vector3())) < 40000; };
  return R;
}
