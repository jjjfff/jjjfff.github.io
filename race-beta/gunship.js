// The Apache of battle mode. It appears in the air in front of the car it is after and off to one side, swoops in with its gun going, and is gone over the roof. One at a time: another that is called meanwhile waits its turn.
// It flies relative to its target, so it always comes from in front however fast the road goes by. The model is apache.js.
import * as T from 'three';
import { apache } from './apache.js';
import { keep } from './cars.js';
import { L as LK } from './look.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a), turn = a => a - Math.round(a / 6.283185) * 6.283185;
// The way it flies: seconds, then metres in front of the car, to the side and above it
const PATH = [[0, 50, 23, 13], [1.1, 46, 21, 11.5], [2.3, 34, 13, 9], [3.7, 18, 6, 7.5], [4.6, -14, 0, 12], [5.7, -60, -9, 28]];
export const RUN = { from: 1.45, to: 3.75, gap: .096, speed: 250, hurt: 2.8, slow: .42, walk: 11, wide: .75, end: 5.7, over: 7 }; // seconds when the gun starts and stops and between shots, metres a second, what a shot takes, how late the gunner follows a swerve, from how many metres in front of the car the shots walk in, how far they spread, when it has gone, and the least height over ground and trees
// a smooth line through the points of PATH
const along = (t, k) => { let i = 0; while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++; const A = PATH[i], B = PATH[i + 1], h = B[0] - A[0], u = clamp((t - A[0]) / h, 0, 1), m = j => { const a = PATH[Math.max(0, j - 1)], b = PATH[Math.min(PATH.length - 1, j + 1)]; return (b[k] - a[k]) / (b[0] - a[0]); }, v = u * u, w = v * u; return (2 * w - 3 * v + 1) * A[k] + (w - 2 * v + u) * h * m(i) + (3 * v - 2 * w) * B[k] + (w - v) * h * m(i + 1); };

// In mission 1 it stays: hunt() brings it from far off to a place in front of its target, where it flies backwards and keeps facing the car. shoot() is one burst of its gun, leave() sends it away. lag: how far its gunner is behind a swerve, in metres east and south.
const STAND = [52, 0, 9];
// high: the height of the ground. land(x, z, i): the height of the road there. hit(shot, attack): a shot has come down, returns true if it struck a car
export function makeGunship({ scene, high, land, road, fire, audio, ear, hit, over }) {
  const S = { now: null, next: [], shots: [], flash: 0 }, g = apache({ small: matchMedia('(pointer:coarse)').matches }), rig = g.rig, on = { value: 0 }, ex = { value: 1 }, toShip = { value: new T.Matrix4() }, mats = new Set(), casts = [];
  for (const l of g.lod.levels.slice(1)) if (l.distance > 60) l.distance = 60; rig.rotation.order = 'YXZ'; rig.visible = false; scene.add(rig);
  // it is drawn in by a bright line that runs from the nose to the tail, and wiped out again the same way
  rig.traverse(o => { if (o.castShadow) casts.push(o); if (o.material) mats.add(o.material); }); for (const m of mats) { m.onBeforeCompile = s => { Object.assign(s.uniforms, { shipOn: on, shipEx: ex, toShip }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 toShip;varying vec3 vShip;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip=(toShip*modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float shipOn,shipEx;varying vec3 vShip;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat shipD=mix(-8.,11.5,shipOn)-vShip.z;if(shipD<0.)discard;')
      .replace('#include <dithering_fragment>', 'if(shipOn<.999){vec3 q=abs(fract(vShip*2.2)-.5);float e=exp(-shipD*2.6)*1.6+exp(-shipD*.55)*.55*smoothstep(.44,.49,max(q.x,max(q.y,q.z)));gl_FragColor.rgb+=vec3(.18,1.,.82)*e*2.2*shipEx;}\n#include <dithering_fragment>'); }; m.customProgramCacheKey = () => 'ship' + m.name; keep(m); }
  const P = new T.Vector3(), Q = new T.Quaternion(), IQ = new T.Quaternion(), D = new T.Vector3(), goal = [0, 0, 0]; let p = [0, 0, 0], v = [0, 0, 0], a = [0, 0, 0], yaw = 0, pitch = 0, roll = 0, aim = [0, -.1], shotT = 0;
  const spot = A => { const w = A.war && A.o, s = w ? w[1] : A.side * along(A.t, 2), f = w ? w[0] : along(A.t, 1), [x, z] = A.d; goal[0] = A.c[0] + x * f - z * s; goal[2] = A.c[2] + z * f + x * s; let low = -1e9; for (const u of [0, .5, 1]) low = Math.max(low, high(goal[0] + (A.c[0] - goal[0]) * u * .6, goal[2] + (A.c[2] - goal[2]) * u * .6)); goal[1] = Math.max(A.c[1] + (w ? w[2] : along(A.t, 3)), low + RUN.over); return goal; };
  const lurk = A => { const [x, z, t] = A.hide, u = clamp((A.t - t) / 2.4, 0, 1); goal[0] = x; goal[2] = z; goal[1] = high(x, z) + 4 + 30 * u * u * (3 - 2 * u); return goal; };
  const front = A => { const q = road(A.to.car, 42), x = q[0] - A.c[0], z = q[2] - A.c[2], l = Math.hypot(x, z); return l > 5 ? [x / l, z / l] : [-A.to.car.m[2], -A.to.car.m[8]]; };
  function start(A) { S.now = A; A.f0 = A.war ? 1e9 : RUN.from; A.f1 = A.war ? 1e9 : RUN.to; A.t = A.hits = 0; A.c = A.to.car.p.slice(); A.v = A.to.car.v.slice(); A.w = A.v.slice(); A.d = front(A); p = (A.hide ? lurk : spot)(A).slice(); v = A.hide ? [0, 0, 0] : A.v.slice(); a = [0, 0, 0]; yaw = Math.atan2(p[0] - A.c[0], p[2] - A.c[2]); pitch = roll = 0; shotT = 0; if (A.war) return; const [d, pan] = ear(p); audio.appear?.(d, pan); }
  // behind: it comes after the car instead of in front of it. hide: [x, z, seconds]: it waits there, low over the ground, and then rises
  S.hunt = (e, to, side, { behind, hide } = {}) => { S.now = null; start({ e, to, side, war: true, hide, stand: behind ? [-32, 7, 12] : STAND, o: behind ? [-170, side * 30, 50] : [210, side * 90, 60], lag: [0, 0] }); };
  S.cover = (c, far) => { // a place about so many metres up the road where the ground hides it from the car until it rises
    let best = null, by = -1e9; for (const f of [far, far + 50, far - 50]) { const q = road(c, f), r = road(c, f + 10), e = road(c, far * .45), x = r[0] - q[0], z = r[2] - q[2], l = Math.hypot(x, z) || 1; for (const a of [-110, -75, -50, -32, 32, 50, 75, 110]) { const X = q[0] - z / l * a, Z = q[2] + x / l * a, y = high(X, Z) + 4; let d = -1e9; for (let u = .15; u < .95; u += .08) d = Math.max(d, high(e[0] + (X - e[0]) * u, e[2] + (Z - e[2]) * u) - (e[1] + 1.5 + (y - e[1] - 1.5) * u)); d = Math.min(d, 4) - Math.abs(a) * .012; if (d > by) { by = d; best = [X, Z]; } } } return best; };
  S.shoot = (wait, time) => { const A = S.now; if (A) { A.f0 = A.t + wait; A.f1 = A.f0 + time; A.hits = 0; } }; S.leave = () => { if (S.now && !S.now.off) S.now.off = S.now.t; };
  S.pod = k => { P.set(...g.pods[k]).applyQuaternion(Q); return [p[0] + P.x, p[1] + P.y, p[2] + P.z]; };
  // e calls it in against the car to. side: 1 right of the car, -1 left
  S.call = (e, to, side) => { S.next.push({ e, to, side }); if (!S.now) start(S.next.shift()); };
  S.after = o => S.now?.to === o && S.now.t < RUN.to || S.next.some(A => A.to === o);
  // what the car o should be warned of: how far off the first shots are, in seconds
  S.due = o => S.now?.war ? S.now.to === o && S.now.t < S.now.f1 && S.now.f0 < 1e9 ? Math.max(0, S.now.f0 - S.now.t) : null : S.now?.to === o && S.now.t < RUN.to ? Math.max(0, RUN.from - S.now.t) : S.next.some(A => A.to === o) ? 3 : null;
  S.eye = () => { P.set(0, -.75, -4.2).applyQuaternion(Q); return [p[0] + P.x, p[1] + P.y, p[2] + P.z]; }; S.pos = () => S.now ? p : null;
  const place = () => { rig.position.set(...p); rig.rotation.set(pitch, yaw, roll); Q.setFromEuler(rig.rotation); rig.updateMatrix(); toShip.value.copy(rig.matrix).invert(); };
  const mouth = () => { const c = Math.cos(aim[0]), s = Math.sin(aim[0]); P.set(-1.52 * s, -1.14, -2.55 - 1.52 * c).applyQuaternion(Q); return [p[0] + P.x, p[1] + P.y, p[2] + P.z]; };
  S.mouth = mouth;
  S.step = (dt, live) => {
    S.flash = Math.max(0, S.flash - dt); const A = S.now; if (A) {
      A.t += dt; const c = A.to.car, gone = A.war ? false : A.gone ||= A.to.boom || A.to.out || Math.hypot(c.p[0] - A.c[0], c.p[2] - A.c[2]) > 12 + dt * 120; // wrecked, or put back on the road somewhere else: it flies on over the place where it was
      if (!gone) { for (let k = 0; k < 3; k++) { A.c[k] = c.p[k]; A.v[k] = c.v[k]; A.w[k] += (c.v[k] - A.w[k]) * (1 - Math.exp(-dt / RUN.slow)); } const q = front(A), h = Math.atan2(A.d[1], A.d[0]), n = h + turn(Math.atan2(q[1], q[0]) - h) * (1 - Math.exp(-dt / .9)); A.d = [Math.cos(n), Math.sin(n)]; } else for (let k = 0; k < 3; k++) { A.v[k] *= Math.exp(-dt * .8); A.c[k] += A.v[k] * dt; }
      if (A.hide && A.t > A.hide[2] + 2.5) { A.hide = null; const x = p[0] - A.c[0], z = p[2] - A.c[2]; A.o = [x * A.d[0] + z * A.d[1], z * A.d[0] - x * A.d[1], p[1] - A.c[1]]; spot(A); }
      if (A.war && !A.hide) { const to = A.off ? [230, A.side * 150, 90] : [A.stand[0] + (A.stand[0] < 0 ? 3 : 9) * Math.sin(A.t * .37), A.side * (A.stand[1] || 20) * Math.sin(A.t * .45 + 1.2), A.stand[2] + 1.5 * Math.sin(A.t * .6)], e = 1 - Math.exp(-dt / (A.off ? 2.2 : 1.5)); for (let k = 0; k < 3; k++) A.o[k] += (to[k] - A.o[k]) * e; }
      const o = goal.slice(), G = (A.hide ? lurk : spot)(A), W = 3.4; for (let k = 0; k < 3; k++) { const gv = A.t <= dt * 1.5 ? A.hide ? 0 : A.v[k] : clamp((G[k] - o[k]) / dt, -95, 95), acc = clamp((G[k] - p[k]) * W * W + (gv - v[k]) * 2 * W, -42, 42); v[k] += acc * dt; p[k] += v[k] * dt; a[k] += (acc - a[k]) * (1 - Math.exp(-dt * 5)); }
      const low = high(p[0], p[2]) + (A.hide ? 2.5 : RUN.over * .7); if (p[1] < low) { p[1] = low; v[1] = Math.max(0, v[1]); }
      const want = A.war || A.t < 3.6 ? Math.atan2(p[0] - A.c[0], p[2] - A.c[2]) : Math.atan2(A.d[0], A.d[1]), sy = Math.sin(yaw), cy = Math.cos(yaw), fwd = -a[0] * sy - a[2] * cy, lat = a[0] * cy - a[2] * sy; yaw += clamp(turn(want - yaw) * 3.5, -1.5, 1.5) * dt; const ease = 1 - Math.exp(-dt * 3.5);
      pitch += (clamp(-.07 - fwd * .012 - (A.war || A.t > 1.1 && A.t < 3.7 ? .12 : 0), -.42, .25) - pitch) * ease; roll += (clamp(-lat * .018, -.5, .5) - roll) * ease; place();
      // the gun
      const firing = !gone && !A.off && A.t > A.f0 && A.t < A.f1, far = Math.hypot(A.c[0] - p[0], A.c[1] - p[1], A.c[2] - p[2]), late = far / RUN.speed, walk = RUN.walk * (1 - clamp((A.t - A.f0) / .45, 0, 1)), at = [0, 1, 2].map(k => A.c[k] + A.w[k] * late); if (A.war) { at[0] += A.lag[0]; at[2] += A.lag[1]; } at[0] += A.d[0] * walk; at[2] += A.d[1] * walk;
      D.set(at[0] - p[0], at[1] - p[1] + .9, at[2] - p[2]).applyQuaternion(IQ.copy(Q).invert()); const e = 1 - Math.exp(-dt * 12); aim[0] += (clamp(Math.atan2(-D.x, -D.z), -1.5, 1.5) - aim[0]) * e; aim[1] += (clamp(Math.atan2(D.y, Math.hypot(D.x, D.z)), -.9, .15) - aim[1]) * e;
      if (firing && Math.abs(turn(Math.atan2(-D.x, -D.z))) < 1.5) for (shotT -= dt; shotT <= 0; shotT += RUN.gap) { const q = [at[0] + rnd(-1, 1) * RUN.wide, 0, at[2] + rnd(-1, 1) * RUN.wide * 1.5], m = mouth(); q[1] = land(q[0], q[2], c.cg.i) + .05; S.shots.push({ p: m, q, t: 0, T: Math.hypot(q[0] - m[0], q[1] - m[1], q[2] - m[2]) / RUN.speed, A }); S.flash = .05; const [d, pan] = ear(m); audio.cannon?.(d, pan); }
      if (!A.war && !A.told && (A.t > RUN.to + .4 || gone)) { A.told = true; over(A); }
      g.update(dt, { rotor: 1, aim, stab: .15 }); on.value = A.war ? 1 : clamp(A.t / .95, 0, 1) * clamp((RUN.end - A.t) / .8, 0, 1); if (A.war ? A.off && A.t > A.off + 7 : A.t > RUN.end) { S.now = null; while (S.next.length && !S.now) { const N = S.next.shift(); if (!N.to.boom && !N.to.out && !N.to.done) start(N); } }
    }
    for (let i = S.shots.length - 1; i >= 0; i--) { const s = S.shots[i]; if ((s.t += dt) < s.T) continue; S.shots.splice(i, 1); const l = s.T * RUN.speed || 1, d = [0, 1, 2].map(k => (s.q[k] - s.p[k]) / l); if (hit(s, d)) continue; fire.spark(s.q, [-d[0] * 3, 0, -d[2] * 3], 3, 1.1); fire.puff({ p: s.q, v: [rnd(-.5, .5), rnd(1.6, 3), rnd(-.5, .5)], s0: .15, s1: rnd(.7, 1.2), life: rnd(.5, .9), a: .45, tone: .62, drag: 2.2 }); }
  };
  S.draw = (line, mark) => { rig.visible = !!S.now; ex.value = 1 / LK.ex; if (S.now) for (const o of casts) o.castShadow = on.value > .6; for (const s of S.shots) { const l = s.T * RUN.speed || 1, u = s.t / s.T, w = Math.max(0, u - 9 / l), m = k => [0, 1, 2].map(j => s.p[j] + (s.q[j] - s.p[j]) * k); line(m(u), m(w), 1, .085); } if (S.now && S.flash > 0) { const m = mouth(), f = P.set(-Math.sin(aim[0]), -.1, -Math.cos(aim[0])).applyQuaternion(Q); line(m, [m[0] + f.x * 1.6, m[1] + f.y * 1.6, m[2] + f.z * 1.6], 1, .3); mark(m, 3, Math.random(), 0, 1); } };
  S.warm = () => { on.value = 1; rig.visible = true; rig.position.set(0, -400, 0); rig.traverse(o => { o.frustumCulled = false; }); S.warmed = true; }; // drawn once before the race, so that its first visit does not make the game pause
  S.clear = () => { S.now = null; S.next.length = S.shots.length = 0; S.flash = 0; rig.visible = false; if (S.warmed) { S.warmed = false; rig.traverse(o => { o.frustumCulled = true; }); } };
  return S;
}
