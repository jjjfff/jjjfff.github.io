// The people trapped in the cars of mission 1. Nobody in there can steer: they bang on the glass, wave at you, press their hands against the window, tug at the door, and get thrown about by whatever the car does.
// Each one is a few rounded shapes, all drawn in four goes however many people there are. Their place is worked out in the car model's own axes: x to the back, y up, z to the left.
import * as T from 'three';
import { still } from './cars.js';
import { LKU, SUND, share } from './look.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
// the room inside each car, from its glass: front, back, bottom, top and half the width. rake: how far the windscreen and the rear window lean in. hip: where the front seats are
const ROOM = {
  Sport: { x: [.23, 2.83], y: [.87, 1.19], z: .70, rake: [.92, 1.35], hip: [1.52, .47, .36] },
  Crag: { x: [.28, 2.59], y: [1.28, 1.70], z: .77, rake: [.72, .22], hip: [1.50, .93, .38] },
  Tor: { x: [.32, 3.30], y: [1.07, 1.47], z: .75, rake: [.86, .42], hip: [1.52, .74, .38] },
  Merlin: { x: [.30, 3.2], y: [.95, 1.35], z: .68, rake: [.8, .4], hip: [1.5, .62, .36] },
};
const SKIN = ['#f0b48c', '#8a5638', '#e9a67e', '#c68658', '#f2bd98', '#6e4430'], HAIR = ['#2a1a12', '#15110f', '#8a4a22', '#c79a52', '#3a2618', '#99938c'], WEAR = ['#b9b3a6', '#8f3f3a', '#a98243', '#4a6f8c', '#5d7358', '#8a5a6c'];
const PART = { upper: .285, fore: .265, head: .118, hand: .062, chest: .40, shoulder: .185 }; // hands and heads are a touch larger than life, so that they read from another car
const FEEL = { stiff: 120, loose: 8.5, throw: .017, most: [.34, .16, .30] }; // how they are thrown: the pull back to the seat, how soon it settles, metres for each m/s2, and how far at most
const ACTS = [['bang', 3], ['wave', 2.4], ['palms', 1.4], ['pull', 1.6], ['head', .7]];

// Lights whatever stands or sits inside a car. The sun, the headlamps and the searchlight reach every material of this game by themselves. What is added here is the car: its roof keeps the sky off, the evening comes in sideways through the windows, from the red side of the sky or the blue one, and the screens of the car glow a little from below.
export function inCar(m) { still(m); const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.(s, r); share(s.uniforms); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + LKU).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float side=1.-wn.y*wn.y,west=.5+.5*dot(normalize(wn.xz+1e-4),vec2(${SUN}));reflectedLight.indirectDiffuse*=mix(.38,.62,side);reflectedLight.indirectSpecular*=.35;
reflectedLight.indirectDiffuse+=material.diffuseColor*(mix(uLK[0].xyz,uLK[1].xyz,west*west)*side*.55+vec3(.030,.046,.062)*(.6-.4*wn.y));}`); }; return m; }
const SUN = (l => [SUND[0] / l, SUND[2] / l].map(x => x.toFixed(4)).join())(Math.hypot(SUND[0], SUND[2]));

// who: for each car, how many people are in it
export function makePeople({ scene, pack, rivals, who }) {
  const NP = who.reduce((a, b) => a + b, 0), mat = inCar(new T.MeshStandardMaterial({ roughness: .78, metalness: 0 }));
  const mesh = (g, n) => { const m = new T.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.setColorAt(0, new T.Color()); m.count = 0; scene.add(m); return m; };
  const limb = new T.CylinderGeometry(.5, .5, 1, 10, 1, true), body = new T.CapsuleGeometry(.5, .55, 4, 12).scale(1, 1 / 1.55, 1), ball = new T.SphereGeometry(1, 14, 10), cap = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * .56);
  const G = { limb: mesh(limb, NP * 5), body: mesh(body, NP * 2), ball: mesh(ball, NP * 18), cap: mesh(cap, NP) };
  const people = []; who.forEach((n, c) => { for (let k = 0; k < n; k++) { const i = people.length; people.push({ c, k, i, skin: new T.Color(SKIN[i % 6]), hair: new T.Color(HAIR[(i * 5 + 1) % 6]), wear: new T.Color(WEAR[(i * 3 + 1) % 6]), long: i % 2 === 1, o: [0, 0, 0], v: [0, 0, 0], h: [0, 0, 0], hv: [0, 0, 0], yaw: 0, act: 'bang', t: rnd(0, 1), T: 1, ph: rnd(0, 6), L: [0, 0, 0], R: [0, 0, 0], new: true }); } });
  const WHITE = new T.Color('#f4f1ea'), DARK = new T.Color('#1a1012'), MOUTH = new T.Color('#3a0f10');
  const W = new T.Matrix4(), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P = new T.Vector3(), D = new T.Vector3(), S = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), R = new T.Matrix4();
  const put = (m, col) => { m.setColorAt(m.count, col); m.setMatrixAt(m.count++, M.premultiply(W)); };
  const rod = (m, a, b, r, col, r2 = r) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = D.length() || 1e-3; Q.setFromUnitVectors(UP, D.multiplyScalar(1 / l)); M.compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, S.set(r * 2, l, r2 * 2)); put(m, col); };
  const orb = (p, r, col, q = Q2.identity(), m = G.ball) => { M.compose(P.set(...p), q, S.set(...(r.length ? r : [r, r, r]))); put(m, col); };
  const last = new Map();
  // keep a point inside the glass
  const inside = (p, room, gap) => { const u = clamp((p[1] - room.y[0]) / (room.y[1] - room.y[0]), 0, 1); p[0] = clamp(p[0], room.x[0] + room.rake[0] * u + gap, room.x[1] - room.rake[1] * u - gap); p[2] = clamp(p[2], -room.z * (1 - .2 * u) + gap, room.z * (1 - .2 * u) - gap); p[1] = Math.min(p[1], room.y[1] - gap * .6); return p; };
  const H = { people };
  H.hide = () => { for (const k in G) G[k].count = 0; };
  H.draw = (dt, cam) => { H.hide(); dt = Math.min(dt, .05); const me = pack.me.car;
    for (const r of rivals().list) { const n = pack.cars.indexOf(r.e), c = r.e.car, room = ROOM[r.kind]; if (!who[n] || !room) continue; const was = last.get(c) || { v: c.v.slice(), a: [0, 0, 0] }; last.set(c, was); if (!r.rig.visible || r.d > 170) { was.v = c.v.slice(); continue; }
      const gone = Math.hypot(c.v[0] - was.v[0], c.v[2] - was.v[2]) > 12, a = dt > 0 && !gone ? [0, 1, 2].map(k => clamp((c.v[k] - was.v[k]) / dt, -45, 45)) : [0, 0, 0]; was.v = c.v.slice(); for (let k = 0; k < 3; k++) was.a[k] += (a[k] - was.a[k]) * Math.min(1, dt * 22);
      const f = c.toB(-was.a[0], -9.8 - was.a[1], -was.a[2]), pull = [f[2], f[1] + 9.8, -f[0]], rough = Math.hypot(...pull), spin = Math.hypot(...c.o), eye = c.toB(me.p[0] - c.p[0], 0, me.p[2] - c.p[2]), look = [eye[2], -eye[0]], dist = Math.hypot(...look) || 1; // the pull that they feel, and where you are, in the axes of the model
      r.rig.updateWorldMatrix(true, true); W.copy(r.rig.children[0].matrixWorld);
      for (const p of people) { if (p.c !== n) continue; if (dt > 0) move(p, dt, pull, rough + spin * 3, look, dist, room); pose(p, room); } }
    for (const k in G) { const m = G[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } };
  function move(p, dt, pull, rough, look, dist, room) {
    const n = Math.ceil(dt / .012), h = dt / n; for (let s = 0; s < n; s++) for (let k = 0; k < 3; k++) { const to = clamp(pull[k] * FEEL.throw, -FEEL.most[k], FEEL.most[k]); p.v[k] += ((to - p.o[k]) * FEEL.stiff - p.v[k] * FEEL.loose) * h; p.o[k] = clamp(p.o[k] + p.v[k] * h, -FEEL.most[k] * 1.25, FEEL.most[k] * 1.25); p.hv[k] += ((p.o[k] * 1.25 - p.h[k]) * 190 - p.hv[k] * 9) * h; p.h[k] += p.hv[k] * h; } // the head whips after the body
    p.t += dt; p.ph += dt * (1 + .2 * Math.sin(p.i)); if (p.t > p.T) { p.t = 0; p.T = rnd(1.1, 2.6); let r = Math.random() * ACTS.reduce((q, x) => q + x[1], 0); p.act = ACTS.find(x => (r -= x[1]) <= 0)?.[0] || 'bang'; } p.brace = clamp((p.brace || 0) + (rough > 13 ? 7 : -1.6) * dt, 0, 1);
    let to = Math.atan2(look[1], -look[0]); const side = Math.sign(hipZ(p, room)); if (dist > 45 && p.act !== 'wave') to = side * 1.1; if (p.act === 'pull') to = side * 1.35; to += Math.sin(p.ph * 2.3) * .22; let d = to - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * (1 - Math.exp(-dt * 5)); }
  const hipZ = (p, room) => (p.k ? -1 : 1) * room.hip[2] * (p.c === 0 ? 1 : -1); // the first car has its wheel on the left, the others on the right
  function pose(p, room) { // yaw: 0 looks to the front of the car, positive to its left
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), F = [-c, 0, s], Rt = [-s, 0, -c], back = clamp(-c, 0, 1), b = p.brace, t = p.ph, hz = hipZ(p, room), hard = p.act === 'bang' ? 1 : p.act === 'pull' ? .8 : .35;
    const at = (o, f, r, u) => [o[0] + F[0] * f + Rt[0] * r, o[1] + u, o[2] + F[2] * f + Rt[2] * r], rock = Math.sin(t * 11) * .022 * hard * (1 - b), hip = [room.hip[0] + p.o[0] * .35 + .50 * back, room.hip[1] + .10 * back + Math.max(0, p.o[1]) * .8, hz * (1 - .15 * back) + p.o[2] * .35];
    const lean = .15 + rock - .1 * b, chest = at(hip, lean, 0, PART.chest); for (const k of [0, 2]) chest[k] += p.o[k]; chest[1] += p.o[1] * .5; inside(chest, room, .17); chest[1] = Math.min(chest[1], room.y[1] - .27);
    const head = at(chest, .05 + rock, 0, .215); for (const k of [0, 2]) head[k] += (p.h[k] - p.o[k]) * .8; inside(head, room, PART.head * 1.02); const ht = Math.sin(t * 5.1) * .12 * (1 - b) + p.h[2] * .5;
    rod(G.body, at(hip, 0, 0, -.06), chest, .165, p.wear, .125); rod(G.body, at(chest, 0, -.20, -.01), at(chest, 0, .20, -.01), .082, p.wear); rod(G.limb, at(chest, 0, 0, .02), head, .047, p.skin);
    // the head and the face: it looks at you, and it is shouting
    X.set(...Rt); Z.set(-F[0], 0, -F[2]); R.makeBasis(X, UP, Z); Q2.setFromRotationMatrix(R); Q.setFromEuler(E.set(-.05 + rock * 2, Math.sin(t * 3.7) * .25 * (1 - b), ht)); const HQ = HQ0.copy(Q2).multiply(Q), r = PART.head, face = (x, y, z, s, col) => { A.set(x * r, y * r, -z * r).applyQuaternion(HQ); orb([head[0] + A.x, head[1] + A.y, head[2] + A.z], s.map(q => q * r), col, HQ); }, yell = .5 + .5 * Math.sin(t * 9) * Math.sin(t * 2.1);
    face(0, 0, 0, [.84, 1.06, .95], p.skin); face(0, -.12, .93, [.13, .2, .18], p.skin); for (const q of [-1, 1]) { face(q * .33, .10, .80, [.15, .095, .12], WHITE); face(q * .32, .10, .885, [.075, .082, .06], DARK); face(q * .34, .29, .82, [.18, .035, .10], p.hair); } face(0, -.50, .76, [.24, .10 + .20 * yell, .16], MOUTH);
    A.set(0, .16 * r, .16 * r).applyQuaternion(HQ); Q.setFromAxisAngle(Y.set(1, 0, 0), .55); orb([head[0] + A.x, head[1] + A.y, head[2] + A.z], [r * .96, r * 1.05, r * 1.06], p.hair, HQ1.copy(HQ).multiply(Q), G.cap); if (p.long) { face(0, -.25, -.62, [.86, 1.0, .46], p.hair); }
    // the arms
    for (const [q, now] of [[-1, p.L], [1, p.R]]) { const sh = at(chest, 0, q * PART.shoulder, 0), beat = Math.sin(t * 15 + (q > 0 ? Math.PI : 0)), hit = Math.max(0, beat); let to;
      if (p.act === 'bang') to = at(chest, .34 + .26 * hit, q * .24, .13 + .10 * (1 - hit)); else if (p.act === 'wave') to = q > 0 ? at(chest, .32, .30 + .16 * Math.sin(t * 9), .32) : at(chest, .5, -.24, .08); else if (p.act === 'palms') to = at(chest, .55, q * .25, .14 + .03 * Math.sin(t * 7 + q)); else if (p.act === 'pull') to = at(chest, .36 + .07 * Math.sin(t * 12), q * .08, -.10); else to = at(head, .02, q * .13, .05 + .02 * Math.sin(t * 8));
      if (b > .01) { const g = at(chest, .34, q * .36, .24 * (q > 0 ? 1 : .2)); for (let k = 0; k < 3; k++) to[k] = lerp(to[k], g[k] - p.o[k] * .4, b); } inside(to, room, PART.hand * .75); const k = p.new ? 1 : .45; for (let j = 0; j < 3; j++) now[j] += (to[j] - now[j]) * k;
      A.set(now[0] - sh[0], now[1] - sh[1], now[2] - sh[2]); let l = A.length() || .01; const reach = PART.upper + PART.fore - .005; if (l > reach) { A.multiplyScalar(reach / l); l = reach; } const hand = [sh[0] + A.x, sh[1] + A.y, sh[2] + A.z]; A.multiplyScalar(1 / l); const along = (PART.upper ** 2 - PART.fore ** 2 + l * l) / (2 * l), out = Math.sqrt(Math.max(0, PART.upper ** 2 - along * along)); B.set(Rt[0] * q * .7, -1, Rt[2] * q * .7); B.addScaledVector(A, -B.dot(A)).normalize();
      const elbow = [sh[0] + A.x * along + B.x * out, sh[1] + A.y * along + B.y * out, sh[2] + A.z * along + B.z * out]; rod(G.limb, sh, elbow, .052, p.wear); rod(G.limb, elbow, hand, .036, p.skin); orb(elbow, .051, p.wear); const open = p.act === 'bang' && b < .5 ? [.88, .88, .88] : [.85, 1.35, .55]; orb(hand, open.map(x => x * PART.hand), p.skin, Q2); if (open[1] > 1) { A.set(-q * .05, .01, 0).applyQuaternion(Q2); orb([hand[0] + A.x, hand[1] + A.y, hand[2] + A.z], [.030, .020, .020], p.skin, Q2); } }
    p.new = false; p.rig = { hip, chest, head, turn: HQ0.clone(), left: p.L, right: p.R }; } // rig: where the body is, in the axes of the car's model, for whoever draws it
  const E = new T.Euler(), HQ0 = new T.Quaternion(), HQ1 = new T.Quaternion(); return H;
}
