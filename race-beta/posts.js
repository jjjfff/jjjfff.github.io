// Lamp posts that go over when a car hits them hard enough: the post shears off at the foot, topples the way the car was going, and its light flickers and dies.
// As with the trees (trees.js), a fallen post is still the same entry in the group it was drawn with, so knocking one down adds nothing to what has to be drawn.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
// how fast a car must be going to bring one down (m/s), how much speed that costs it, and how tall a post is (m)
const MIN = 5, COST = 1.8, TALL = 5.75, FOOT = .085, DIE = .5; // DIE: seconds the lamp goes on flickering

// list: the posts, where nx, nz is the way the arm points. poles and heads: the groups they are drawn in, whose items end with the number of the post.
// pool(id, k) lights the ground under one lamp k times as brightly as usual.
export function makePosts({ scene, H, solid, list, poles, heads, pool }) {
  const F = { all: list.map((p, id) => ({ id, post: true, x: p.x, z: p.z, nx: p.nx, nz: p.nz, h: TALL, min: MIN, cost: COST, down: false, lit: 1, at: [], heads: [] })), live: [], onFall: null, onLand: null, onDrop: null, onStand: null };
  const M = new T.Matrix4(), O = new T.Object3D(), C = new T.Color(1, 1, 1), ax = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), r = new T.Quaternion(), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  for (const L of [poles, heads]) for (const m of L) { m.boundingSphere.radius += TALL + 3; m.items.forEach((e, i) => { const t = F.all[e[4]]; t.at.push([m, i]); if (L === heads) { t.heads.push([m, i]); m.setColorAt(i, C); } }); }
  const NS = 16, stub = new T.InstancedMesh(new T.CylinderGeometry(FOOT, FOOT, 1, 7), new T.MeshLambertMaterial({ color: '#2b302e' }), NS); let si = 0; stub.frustumCulled = false; stub.receiveShadow = true; stub.matrixAutoUpdate = false; scene.add(stub);
  const clear = () => { M.makeScale(0, 0, 0); for (let i = 0; i < NS; i++) stub.setMatrixAt(i, M); stub.instanceMatrix.needsUpdate = true; }; clear();
  const put = t => { for (const [m, i] of t.at) { m.setMatrixAt(i, M); m.instanceMatrix.addUpdateRange(i * 16, 16); m.instanceMatrix.needsUpdate = true; } };
  const light = (t, k) => { if (t.lit === k) return; t.lit = k; C.setScalar(k); for (const [m, i] of t.heads) { m.setColorAt(i, C); m.instanceColor.needsUpdate = true; } pool(t.id, k); };
  // leaning over by ang, and turning on its own length as it goes, so that the arm ends up flat on the ground and not stuck into it
  const place = (t, ang) => { const x = t.x + t.dx * t.sl, z = t.z + t.dz * t.sl, u = Math.min(1, ang / t.end); q.setFromAxisAngle(ax.set(t.dz, 0, -t.dx), ang).multiply(r.setFromAxisAngle(up, t.yaw + t.roll * u * u * (3 - 2 * u))); M.compose(pos.set(x, H(x, z) + FOOT * Math.sin(Math.min(1.57, ang)), z), q, one); put(t); };
  // how far over it can go before it lies on the ground or against a house, once it has slid s metres
  const lies = (t, s) => { const x = t.x + t.dx * s, z = t.z + t.dz * s, y = H(x, z); let a = 2; for (let d = .5; d <= TALL; d += .35) { const px = x + t.dx * d, pz = z + t.dz * d; a = Math.min(a, Math.atan2(d, H(px, pz) - y)); if (solid(px, pz).some(o => { if (o.length < 6) return false; const u = px - o[0], v = pz - o[1]; return Math.abs(o[2] * u - o[3] * v) < o[4] && Math.abs(o[3] * u + o[2] * v) < o[5]; })) { a = Math.min(a, Math.asin(d / TALL)); break; } } return Math.max(.3, a); };
  const begin = (id, dx, dz, slip) => {
    const t = F.all[id]; if (!t || t.down) return null; const l = Math.hypot(dx, dz) || 1; Object.assign(t, { down: true, dx: dx / l, dz: dz / l, yaw: Math.atan2(-t.nz, t.nx) }); t.end = lies(t, slip / 3.2);
    const s = t.nx * -t.dz + t.nz * t.dx < 0 ? -1 : 1, d = Math.atan2(-t.dx * s, -t.dz * s) - t.yaw; t.roll = Math.atan2(Math.sin(d), Math.cos(d)); // round to whichever side is nearer
    O.position.set(t.x, H(t.x, t.z) + .02, t.z); O.rotation.set(rnd(-.12, .12), 0, rnd(-.12, .12)); O.scale.set(1, .4, 1); O.updateMatrix(); stub.setMatrixAt(si = (si + 1) % NS, O.matrix); stub.instanceMatrix.needsUpdate = true; F.onDrop?.(id); return t; };
  // a car at v metres a second has just hit post id, travelling towards (dx, dz)
  F.fall = (id, dx, dz, v) => { const slip = Math.min(5, v * .16), t = begin(id, dx, dz, slip); if (!t) return; F.live.push(Object.assign(t, { ang: .02, w: clamp(v * 1.35 / TALL, .8, 4), slip, sl: 0, n: 0, age: 0, next: 0, still: false })); F.onFall?.(t, v); };
  F.flat = (id, dx, dz) => { const t = begin(id, dx, dz, 2); if (t) { t.sl = 2 / 3.2; place(t, t.end); light(t, 0); } }; // already down, for a replay that is started part of the way through
  F.stand = () => { F.live.length = 0; for (const t of F.all) if (t.down) { t.down = false; M.makeRotationY(t.yaw).setPosition(t.x, H(t.x, t.z), t.z); put(t); light(t, 1); } clear(); F.onStand?.(); };
  F.step = dt => { for (let i = F.live.length - 1; i >= 0; i--) { const t = F.live[i]; t.age += dt; if (t.age > DIE) light(t, 0); else if (t.age > t.next) { light(t, t.lit < .5 ? rnd(.6, 1) : rnd(.02, .2)); t.next = t.age + rnd(.03, .1); }
    if (!t.still) { t.w += 14 / TALL * Math.sin(Math.min(t.ang, 1.5)) * dt; t.w *= 1 - .25 * dt; t.ang += t.w * dt; if (t.ang < .02) { t.ang = .02; t.w = 0; } t.sl += t.slip * dt; t.slip *= Math.exp(-dt * 3.2); if (t.ang > t.end) { t.ang = t.end; F.onLand?.(t, t.w); t.w *= -.22; if (++t.n > 4 || Math.abs(t.w) < .06) t.still = true; } place(t, t.ang); }
    if (t.still && t.age > DIE) F.live.splice(i, 1); } };
  return F;
}
