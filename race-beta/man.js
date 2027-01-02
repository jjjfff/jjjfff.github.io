// The driver: sits in the car, holds the wheel and follows it round. Works in the car model's own axes
// (x to the back, y up, z to the driver's side), so add the returned group to the same parent as the car.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, AX = new T.Vector3(.9163, .4006, 0).normalize(), HUB = new T.Vector3(.985, .792, .36);
export const SEAT = [-.07, -.065, 0]; // the driver's seat goes this far forward and down, as it would for a helmet
const SEAT_PARTS = /^(Leather bordeaux|Leather bordeaux perforated|Stitching|Soft plastic)$/;

// Moves the driver's seat, and takes away the hanging belt on that side. Call once, on the car's "interior" group.
export function fitSeat(interior) {
  const v = new T.Vector3(), inv = new T.Matrix4();
  interior.updateWorldMatrix(true, true); const root = new T.Matrix4().copy(interior.parent.matrixWorld).invert();
  interior.traverse(o => {
    if (!o.isMesh) return; const seat = SEAT_PARTS.test(o.material.name), belt = o.material.name === 'Seat belt'; if (!seat && !belt) return;
    const m = new T.Matrix4().multiplyMatrices(root, o.matrixWorld), g = o.geometry, a = g.attributes.position, n = a.count, P = new Float32Array(n * 3); inv.copy(m).invert();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); if (seat && v.x > 1.075 && v.x < 1.86 && Math.abs(v.z - .36) < .272 && v.y > .225) v.set(v.x + SEAT[0], v.y + SEAT[1], v.z); v.toArray(P, i * 3); }
    if (belt) { const I = g.index.array, k = []; for (let t = 0; t < I.length; t += 3) if (P[I[t] * 3 + 2] < 0) k.push(I[t], I[t + 1], I[t + 2]); g.setIndex(k); return; }
    for (let i = 0; i < n; i++) v.fromArray(P, i * 3).applyMatrix4(inv).toArray(P, i * 3);
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
  });
}

// gltf: the loaded driver.glb. near: the full driver, far: one still mesh for distant cars.
// It is the racing driver of driver.glb, or whoever build/folk made in the same way: you.glb wears a checked shirt, jeans and a black body warmer.
export function makeMan(gltf) {
  const near = gltf.scene.getObjectByName('driver'), far = gltf.scene.getObjectByName('driver_far'), B = {}, at = {}, ids = ['L', 'R'];
  near.traverse(o => { if (o.name.startsWith('d_')) { B[o.name.slice(2)] = o; at[o.name.slice(2)] = o.position.clone(); } if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } });
  const head = near.getObjectByName('driver_head'), visor = near.getObjectByName('driver_visor'); if (visor) { visor.renderOrder = 1; visor.material.depthWrite = false; } // no helmet, no visor
  const arm = ids.map(s => { const S = at['up' + s], E = at['fore' + s], W = at['hand' + s], d = W.clone().sub(S).normalize(), k = E.clone().sub(S); return { s, S, E, W, l1: S.distanceTo(E), l2: E.distanceTo(W), pole: k.addScaledVector(d, -k.dot(d)).normalize(), u: E.clone().sub(S).normalize(), f: W.clone().sub(E).normalize(), c: S.clone().sub(at['clav' + s]).normalize(), tw: at['tw' + s].clone().sub(E), a: 0, to: null }; });
  const q = new T.Quaternion(), q2 = new T.Quaternion(), w = new T.Vector3(), s = new T.Vector3(), e = new T.Vector3(), d = new T.Vector3(), p = new T.Vector3(), one = new T.Quaternion();
  const HOLD = 1.3, st = { wheel: null, yaw: 0, roll: 0, pitch: 0 };
  function grip(phi, dt) { // hands turn with the rim. When one runs out of reach it slides back to a fresh hold while the other keeps hold
    const dphi = st.wheel === null ? 0 : phi - st.wheel; if (st.wheel === null) for (const h of arm) h.a = clamp(phi, -HOLD, HOLD); st.wheel = phi;
    for (const h of arm) {
      const o = arm[0] === h ? arm[1] : arm[0];
      if (h.to !== null) { const r = 7.5 * dt; h.a += clamp(h.to - h.a, -r, r); if (Math.abs(h.a - h.to) < 1e-3) h.to = null; }
      else { h.a += dphi; if (Math.abs(h.a) > HOLD && o.to === null) h.to = -Math.sign(h.a) * .55; else if (Math.abs(phi) < .5 && Math.abs(dphi) < 2 * dt && Math.abs(h.a - phi) > .02) h.a += clamp(phi - h.a, -1.4 * dt, 1.4 * dt); }
      h.a = clamp(h.a, -1.75, 1.75);
    }
  }
  function reach(h) {
    q.setFromAxisAngle(AX, h.a); w.copy(h.W).sub(HUB).applyQuaternion(q).add(HUB); const hand = B['hand' + h.s]; hand.position.copy(w); hand.quaternion.copy(q);
    s.copy(h.S); d.copy(w).sub(s); let D = d.length(); const L = (h.l1 + h.l2) * .985; if (D > L) { s.addScaledVector(d, Math.min(.09, D - L) / D); } // the shoulder comes forward for a long reach
    const c = B['clav' + h.s], C = at['clav' + h.s]; p.copy(s).sub(C).normalize(); c.quaternion.setFromUnitVectors(h.c, p);
    d.copy(w).sub(s); D = Math.min(d.length(), (h.l1 + h.l2) * .9995); d.normalize(); const x = (h.l1 * h.l1 - h.l2 * h.l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, h.l1 * h.l1 - x * x));
    p.copy(h.pole).addScaledVector(d, -h.pole.dot(d)).normalize(); e.copy(s).addScaledVector(d, x).addScaledVector(p, y);
    const up = B['up' + h.s], fo = B['fore' + h.s], tw = B['tw' + h.s]; up.position.copy(s); up.quaternion.setFromUnitVectors(h.u, p.copy(e).sub(s).normalize());
    fo.position.copy(e); p.copy(w).sub(e).normalize(); fo.quaternion.setFromUnitVectors(h.f, p);
    q2.copy(fo.quaternion).invert().multiply(q); const k = q2.x * h.f.x + q2.y * h.f.y + q2.z * h.f.z; q2.set(h.f.x * k, h.f.y * k, h.f.z * k, q2.w).normalize(); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); // share the wrist's roll along the forearm
    tw.quaternion.copy(fo.quaternion).multiply(one.identity().slerp(q2, .6)); tw.position.copy(h.tw).applyQuaternion(fo.quaternion).add(e); fo.quaternion.multiply(one.identity().slerp(q2, .2));
  }
  const M = { near, far, B, arm };
  // wheel: the same angle given to the steering wheel. side and fore: cornering and braking in metres a second squared. look: radians, positive to the left
  M.update = (wheel, dt, { side = 0, fore = 0, look = null } = {}) => {
    dt = Math.min(dt, .05); grip(wheel, dt); arm.forEach(reach); const k = 1 - Math.exp(-dt * 6);
    st.yaw += ((look ?? clamp(wheel * .30, -.5, .5)) - st.yaw) * k; st.roll += (clamp(side * .012, -.14, .14) - st.roll) * k; st.pitch += (clamp(fore * .010, -.10, .07) - st.pitch) * k;
    B.head.quaternion.setFromEuler(EU.set(st.roll, st.yaw, st.pitch, 'YXZ'));
  };
  const EU = new T.Euler();
  M.inside = on => { head.visible = !on; }; // from the driver's own eyes the helmet is out of the way
  M.reset = () => { st.wheel = null; for (const h of arm) h.to = null; };
  return M;
}
