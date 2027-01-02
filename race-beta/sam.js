// Sam, who stands in the back of the pickup and shoots. His balance is not animated: it is the robot's (g1sim.js), which is simulated but not drawn. His feet go where its feet go, and his hips, his legs and his back lean as it leans, made bigger to fit a man.
// The aiming, the shooting and the reloading are animated on top of that, from a handful of numbers (see A below), so a replay only has to note those. When he falls, or nearly does, his arms go back to being the robot's.
// Everything here is in the axes of the load bed: x to the cab, y to the truck's left, z up.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, soft = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), v3 = (...a) => new T.Vector3(...a);
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);
const SIZE = .95; // the model is 1.83 m tall, and he is 1.74 m. The simulation is read in the model's measure, so his feet stay where the robot's are
export const SIDE = .55; // he stands turned this far to the right of what he aims at, with his left shoulder towards it, as anyone who shoots right-handed does
// What he is doing: yaw and pitch of the gun, raise 0..1 (carried low, or at the shoulder), reload 0..1, kick 0..1 (the recoil), loose 0..1 (the left arm let go of the gun to keep his balance), flash 0..1, and look, the yaw of his head when he is not aiming
export const still = () => ({ yaw: Math.PI, pitch: 0, raise: 0, reload: 0, kick: 0, loose: 0, flash: 0, look: 0 }), KEYS = Object.keys(still());

// ---- the gun, a farmer's old side-by-side: x forwards, y left, z up, from the line of the barrels above the butt. The barrels hinge down to be loaded
const GRIP = v3(.325, 0, -.040), FORE = v3(.560, 0, -.034), HINGE = v3(.475, 0, -.030), BREECH = v3(.43, 0, .012), TIP = v3(1.135, 0, 0), SIGHT = .030, OPEN = .62;
function makeGun() {
  const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  const box = (l, w, h, x, y, z, c, tilt = 0) => tint(new T.BoxGeometry(l, w, h).rotateY(tilt).translate(x, y, z), c), tube = (r, l, x, y, z, c, n = 9, r2 = r) => tint(new T.CylinderGeometry(r2, r, l, n).rotateZ(-Math.PI / 2).translate(x, y, z), c), STEEL = '#23262b', SILVER = '#6d6c68', WOOD = '#4a2a16', PALE = '#5a3620';
  // the stock: rounded slices from the butt to the wrist, [x, half width, top, bottom]
  const cut = [[0, .017, -.030, -.150], [.012, .021, -.026, -.155], [.10, .021, -.024, -.128], [.20, .019, -.021, -.096], [.27, .0165, -.016, -.066], [.33, .0160, -.008, -.050], [.385, .0185, .004, -.046], [.41, .0200, .008, -.046]], K = 10, P = [], I = []; for (const [x, w, t, b] of cut) for (let k = 0; k < K; k++) { const a = k / K * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), q = .8; P.push(x, w * Math.sign(c) * Math.abs(c) ** q, (t + b) / 2 + (t - b) / 2 * Math.sign(s) * Math.abs(s) ** q); }
  for (let i = 0; i < cut.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; I.push(a, a + K, b, b, a + K, b + K); } for (let k = 1; k < K - 1; k++) I.push(0, k, k + 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const stock = g.toNonIndexed(), col = new T.Color(WOOD), cl = new Float32Array(stock.attributes.position.count * 3); for (let i = 0; i < cl.length; i += 3) { const k = .82 + .3 * Math.sin(stock.attributes.position.array[i] * 90 + stock.attributes.position.array[i + 2] * 160) ** 2; cl.set([col.r * k, col.g * k, col.b * k], i); } stock.setAttribute('color', new T.BufferAttribute(cl, 3));
  const body = [stock, box(.008, .036, .120, -.002, 0, -.090, '#1b1512'), box(.075, .044, .052, .435, 0, -.020, SILVER), box(.030, .012, .007, .385, 0, .012, SILVER, .1), box(.075, .008, .004, .380, 0, -.078, STEEL), box(.004, .008, .030, .418, 0, -.064, STEEL, .2), box(.004, .008, .030, .342, 0, -.064, STEEL, -.3), box(.003, .005, .020, .375, 0, -.060, STEEL, .2), box(.003, .005, .020, .393, 0, -.060, STEEL, .2)];
  const pair = [-1, 1].flatMap(s => [tube(.0135, .68, .472 + .34, s * .0128, 0, STEEL, 9, .0108), tube(.0085, .01, .472 + .679, s * .0118, 0, '#050505')]), barrels = [...pair, box(.66, .007, .006, .80, 0, .0115, STEEL), tube(.0025, .006, 1.135, 0, .0165, '#c9a24a', 6), tube(.021, .17, .590, 0, -.019, PALE, 9, .015), box(.02, .030, .020, .492, 0, -.018, SILVER)]; for (const b of barrels) b.translate(-HINGE.x, -HINGE.y, -HINGE.z);
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35 }), gun = new T.Mesh(mergeGeometries(body), metal), tubes = new T.Mesh(mergeGeometries(barrels), metal), clip = new T.Mesh(mergeGeometries([-1, 1].flatMap(s => [tube(.0100, .050, .012, s * .0115, 0, '#a11a12', 8), tube(.0112, .014, -.018, s * .0115, 0, '#c9a24a', 8)])), metal); tubes.position.copy(HINGE); gun.add(tubes); // clip: the two cartridges in his hand
  const fm = new T.MeshBasicMaterial({ color: new T.Color(14, 8, 2.6), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), star = new T.BufferGeometry(), Q = [];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, s = Math.sin(a), c = Math.cos(a), at = (x, r) => [x, r * s, r * c]; Q.push(...at(0, 0), ...at(.12, .09), ...at(.55, 0), ...at(0, 0), ...at(.55, 0), ...at(.12, -.09)); } for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + .35, c = a - .35; Q.push(.03, .20 * Math.sin(a), .20 * Math.cos(a), .02, .03 * Math.sin(b), .03 * Math.cos(b), .02, .03 * Math.sin(c), .03 * Math.cos(c)); }
  star.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); const flash = new T.Mesh(star, fm); flash.position.copy(TIP).x += .02; flash.visible = false; gun.add(flash); for (const m of [gun, tubes, clip]) { m.castShadow = true; m.frustumCulled = false; } return { gun, tubes, clip, flash, metal };
}

// gltf: sam.glb. names: the robot's links, in the order of the simulation's
export function makeSam(gltf, names) {
  const top = gltf.scene.getObjectByName('sam'), B = {}, at = {}; let mesh; top.traverse(o => { if (o.isSkinnedMesh) mesh = o; else if (o.name.startsWith('s_')) { B[o.name.slice(2)] = o; at[o.name.slice(2)] = o.position.clone(); } }); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; top.removeFromParent(); top.scale.setScalar(SIZE);
  const { gun, tubes, clip, flash, metal } = makeGun(); top.add(gun, clip); const L = Object.fromEntries(names.map((n, i) => [n, i])), eye = v3(...top.userData.eye), hand = top.userData.hand;
  const need = n => { if (!(n in L)) throw new Error('no such link: ' + n); return L[n]; }, link = {}; for (const [s, w] of [['L', 'left'], ['R', 'right']]) link[s] = { hip: need(w + '_hip_pitch_link'), knee: need(w + '_knee_link'), foot: need(w + '_ankle_roll_link'), sh: need(w + '_shoulder_yaw_link'), el: need(w + '_elbow_link'), wr: need(w + '_wrist_yaw_link') }; const PEL = need('pelvis'), TOR = need('torso_link');
  const basis = (a, b) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); }; // a turn that sends x along a, and y as near to b as it can
  const ids = ['L', 'R'], leg = {}, arm = {}; for (const s of ids) {
    const H = at['thigh' + s], K = at['shin' + s], F = at['foot' + s]; leg[s] = { H, K, F, l1: H.distanceTo(K), l2: K.distanceTo(F), u: basis(K.clone().sub(H), X).invert(), d: basis(F.clone().sub(K), X).invert() };
    const S = at['up' + s], E = at['fore' + s], W = at['hand' + s], h = hand[s], u = E.clone().sub(S), f = W.clone().sub(E), d = W.clone().sub(S).normalize(), pole = u.clone().addScaledVector(d, -u.dot(d)), w = v3(...h.w), k = v3(...h.k), n = v3(...h.n);
    arm[s] = { S, E, W, l1: u.length(), l2: f.length(), u: basis(u, pole).invert(), f: basis(f, pole.clone().negate()).invert(), ax: f.clone().normalize(), q: basis(v3(...h.f), v3(...h.t)).invert(), palm: k.sub(w).multiplyScalar(.80).addScaledVector(n, -.032) }; } // palm: from the wrist to what the hand holds
  const LEG = leg.L.l1 + leg.L.l2, MIN = Math.min(leg.L.F.z, leg.R.F.z), Gs = {}; let scale = 0;
  const S = { top, mesh, gun, metal, muzzle: v3(), dir: v3(1, 0, 0), eyes: v3() };
  // ---- working room
  const V = n => Array.from({ length: n }, () => v3()), [h, hL, hR, aL, aR, P, d, e, w, p, s, c, fwd, up, left, butt, g, wl, t1, t2, hipM, footM, mid] = V(23), qs = n => Array.from({ length: n }, () => new T.Quaternion()), [qp, qt, qm, qc, qh, q, q2, q3, qg, qHead, ql, qfoot, qw] = qs(13), E = new T.Euler(), M = new T.Matrix4();
  const pos = (D, i, o) => o.set(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]).multiplyScalar(1 / SIZE), rot = (D, i, o) => o.set(D[i * 4 + 1], D[i * 4 + 2], D[i * 4 + 3], D[i * 4]), yawOf = o => { t1.copy(X).applyQuaternion(o); return Math.atan2(t1.y, t1.x); };
  const bend = (from, to, l1, l2, pole, out) => { d.copy(to).sub(from); let D = d.length(); d.normalize(); D = clamp(D, Math.abs(l1 - l2) + .02, (l1 + l2) * .9985); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)); p.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); out.copy(from).addScaledVector(d, x).addScaledVector(p, y); to.copy(from).addScaledVector(d, D); };
  const set = (n, o, r) => { B[n].position.copy(o); B[n].quaternion.copy(r); };
  const held = { R: { at: GRIP, f: v3(.86, .16, -.42), t: v3(.44, 0, .88) }, L: { at: FORE, f: v3(.42, -.82, .38), t: v3(.86, .50, .05) }, clip: { f: v3(.80, -.45, -.10), t: v3(.30, .55, .75) } }; for (const k of Object.values(held)) k.q = basis(k.f, k.t);
  const fromGun = (v, o) => o.copy(v).applyQuaternion(qg).add(butt);

  // data: the simulation. A: what he is doing. All of it is worked out afresh each time, from these alone
  S.pose = (data, A) => {
    const XP = data.xpos, XQ = data.xquat; rot(XQ, PEL, qp); rot(XQ, TOR, qt); pos(XP, link.L.hip, hL); pos(XP, link.R.hip, hR); pos(XP, link.L.foot, aL); pos(XP, link.R.foot, aR);
    if (!scale) { let l = 0; for (const [a, b] of [['hip', 'knee'], ['knee', 'foot']]) l += pos(XP, link.L[a], t1).distanceTo(pos(XP, link.L[b], t2)); scale = LEG / l; } // how much bigger his legs are than the robot's
    hipM.addVectors(hL, hR).multiplyScalar(.5); footM.addVectors(aL, aR).multiplyScalar(.5); const upright = t1.copy(Z).applyQuaternion(qp).z, on = soft(upright, .35, .75) * soft(hipM.z, .3, .5), raise = A.raise * on, rel = A.reload;
    // standing: his hips over his feet as the robot's are over its own, but higher. Lying: his hips where its hips are
    for (const [i, a] of [[link.L.foot, aL], [link.R.foot, aR]]) { rot(XQ, i, qfoot); a.addScaledVector(t1.copy(Z).applyQuaternion(qfoot), MIN - .037 / SIZE); }
    P.copy(hipM).sub(footM).multiplyScalar(scale).add(footM); P.z += MIN - .037 / SIZE; h.copy(hipM); h.z = Math.max(h.z, .14); P.lerpVectors(h, P, on);
    for (const [k, a] of [['L', aL], ['R', aR]]) { const l = leg[k]; t2.copy(l.H).sub(at.pelvis).applyQuaternion(qp).add(P); const far = t2.distanceTo(a) - LEG * .992; if (far > 0) P.addScaledVector(t1.copy(a).sub(t2).normalize(), far * on); }
    set('pelvis', P, qp);
    for (const k of ids) { const l = leg[k], J = link[k], a = k === 'L' ? aL : aR, o = k === 'L' ? hL : hR; s.copy(l.H).sub(at.pelvis).applyQuaternion(qp).add(P); t1.copy(a).sub(o).multiplyScalar(scale).add(s); w.lerpVectors(t1, a, on); w.z = Math.max(w.z, .07); rot(XQ, J.foot, qfoot);
      pos(XP, J.knee, c); pos(XP, J.hip, t2); t1.copy(pos(XP, J.foot, t1)).sub(t2).normalize(); c.sub(t2); c.addScaledVector(t1, -c.dot(t1)).multiplyScalar(5).add(t2.copy(X).applyQuaternion(qfoot).multiplyScalar(.25)).add(t2.copy(X).applyQuaternion(qp).multiplyScalar(.2)); bend(s, w, l.l1, l.l2, c, e);
      t1.copy(e).sub(s); q.copy(basis(t1, p)).multiply(l.u); set('thigh' + k, s, q); t1.copy(w).sub(e); q.copy(basis(t1, p)).multiply(l.d); set('shin' + k, e, q); set('foot' + k, w, qfoot); }
    // his back. The chest turns further than the robot's towards what he aims at, leaning into the gun
    const ty = yawOf(qt), turn = clamp(wrap(A.yaw - SIDE - ty), -.95, .95) * raise, lean = (.13 + .05 * A.kick) * raise + .05; qc.copy(qt).multiply(q.setFromEuler(E.set(0, lean - A.pitch * .4 * raise, turn, 'ZYX'))); qm.copy(qp).slerp(qc, .5);
    s.copy(at.spine).sub(at.pelvis).applyQuaternion(qp).add(P); set('spine', s, qm); s.add(t1.copy(at.chest).sub(at.spine).applyQuaternion(qm)); set('chest', s, qc); mid.copy(s); const chest = o => o.sub(at.chest).applyQuaternion(qc).add(mid);
    // his head: along the sights, or wherever he looks
    const cy = yawOf(qc), hy = cy + clamp(wrap((raise > .01 ? A.yaw : A.look) - cy), -1.15, 1.15), hp = raise * (A.pitch * .8 - .10); qh.setFromEuler(E.set(.17 * raise, -hp + .04, hy, 'ZYX')); qHead.copy(qc).slerp(qh, on); q.copy(qc).slerp(qHead, .45);
    c.copy(at.neck); chest(c); set('neck', c, q); c.add(t1.copy(at.head).sub(at.neck).applyQuaternion(q)); set('head', c, qHead); S.eyes.copy(eye).sub(at.head).applyQuaternion(qHead).add(c);
    // the gun: at his shoulder, or low across him. rel: he tips it up to see the magazine
    const low = 1 - raise, tip = soft(rel, 0, .12) * (1 - soft(rel, .86, 1)), gy = cy + wrap(A.yaw - cy) * raise + (.95 - .25 * tip) * low + .22 * tip * raise, gp = A.pitch * raise - .55 * low * (1 - tip * .6) + .10 * tip * raise + .085 * A.kick; fwd.set(Math.cos(gp) * Math.cos(gy), Math.cos(gp) * Math.sin(gy), Math.sin(gp));
    up.copy(Z).multiplyScalar(.7).add(t1.copy(Z).applyQuaternion(qc).multiplyScalar(.3)); up.addScaledVector(t1.copy(Y).applyQuaternion(qc), -.06 - .15 * tip); up.addScaledVector(fwd, -up.dot(fwd)).normalize(); left.copy(up).cross(fwd); qg.setFromRotationMatrix(M.makeBasis(fwd, left, up));
    butt.set(.135, -.130, 1.555); chest(butt); t1.copy(S.eyes).addScaledVector(up, -SIGHT).addScaledVector(fwd, -.17); butt.lerp(t1, .55); t1.set(.13, -.150, 1.33); chest(t1); butt.lerp(t1, low); butt.addScaledVector(fwd, -.045 * A.kick).addScaledVector(up, -.13 * tip * raise);
    const open = OPEN * soft(rel, .02, .15) * (1 - soft(rel, .86, .95)); tubes.rotation.y = open; // the barrels drop
    // ---- his arms
    const free = { L: Math.max(1 - on, A.loose), R: 1 - on };
    for (const k of ['R', 'L']) { const a = arm[k], J = link[k], sg = k === 'L' ? 1 : -1, C = at['clav' + k], f = free[k]; c.copy(C); chest(c); q2.copy(qc).multiply(q.setFromAxisAngle(Z, -sg * (k === 'L' ? .34 : .12) * (1 - f))).multiply(q.setFromAxisAngle(X, sg * .10 * (1 - f))); set('clav' + k, c, q2); s.copy(a.S).sub(C).applyQuaternion(q2).add(c);
      // where the robot's own arm would have it
      pos(XP, J.sh, t1); pos(XP, J.el, t2); g.copy(t2).sub(t1).normalize().multiplyScalar(a.l1); wl.copy(pos(XP, J.wr, t1)).sub(t2).normalize().multiplyScalar(a.l2); wl.add(g).add(s); const pole = h.copy(g);
      // where the gun wants it
      let H = held[k]; qw.copy(qg).multiply(q.copy(H.q).multiply(a.q)); if (k === 'L') w.copy(H.at).sub(HINGE).applyAxisAngle(Y, open).add(HINGE).applyQuaternion(qg).add(butt); else fromGun(H.at, w);
      if (k === 'L' && rel > 0) { const m = soft(rel, .15, .30) * (1 - soft(rel, .72, .84)), b = 1 - soft(rel, .42, .60); fromGun(BREECH, t1); q.copy(qg).multiply(q2.copy(held.clip.q).multiply(a.q)); t2.set(.15, .18, 1.10); chest(t2); t1.lerp(t2, b); w.lerp(t1, m); qw.slerp(q, m); }
      w.sub(t1.copy(a.palm).applyQuaternion(qw)); t2.set(k === 'L' ? .1 : -.35, sg * (k === 'L' ? .30 : .75), -1).applyQuaternion(qc); if (f > 0) { w.lerp(wl, f); t2.normalize().lerp(pole.normalize(), f); } bend(s, w, a.l1, a.l2, t2, e);
      t1.copy(e).sub(s); q.copy(basis(t1, p)).multiply(a.u); set('up' + k, s, q); t1.copy(w).sub(e); q.copy(basis(t1, t2.copy(p).negate())).multiply(a.f); if (f > 0) qw.slerp(q, f);
      q2.copy(q).invert().multiply(qw); const r = q2.x * a.ax.x + q2.y * a.ax.y + q2.z * a.ax.z; q2.set(a.ax.x * r, a.ax.y * r, a.ax.z * r, q2.w).normalize(); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); // the roll of the wrist is shared along the forearm
      q3.identity().slerp(q2, .25); set('fore' + k, e, qh.copy(q).multiply(q3)); q3.identity().slerp(q2, .65); c.copy(at['tw' + k]).sub(a.E).applyQuaternion(q).add(e); set('tw' + k, c, qh.copy(q).multiply(q3)); set('hand' + k, w, qw);
      if (k === 'R') { qg.copy(qw).multiply(q.copy(H.q).multiply(a.q).invert()); butt.copy(a.palm).applyQuaternion(qw).add(w).sub(t1.copy(H.at).applyQuaternion(qg)); } } // the gun stays in his right hand, whatever that does
    S.eyes.multiplyScalar(SIZE); gun.position.copy(butt); gun.quaternion.copy(qg); S.muzzle.copy(TIP).applyQuaternion(qg).add(butt).multiplyScalar(SIZE); S.dir.copy(X).applyQuaternion(qg); flash.visible = A.flash > 0; if (flash.visible) { const k = .7 + .5 * A.flash; flash.scale.set(k, k, k); flash.rotation.x = A.flash * 40; }
    // the cartridges: out of his pocket in his left hand, and into the barrels
    clip.visible = rel > .36 && rel < .68 && free.L < .5; if (clip.visible) { clip.quaternion.copy(qg); clip.position.copy(w).add(t1.copy(arm.L.palm).applyQuaternion(qw)).addScaledVector(t2.copy(X).applyQuaternion(qg), .03); }
  };
  return S;
}
