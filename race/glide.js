// Carries the camera from wherever the film or the drone had it round to the view you drive with, while the car goes on at full speed.
// Everything is worked out around the moving car: the camera swings round it, closes in on it and keeps it in the picture, and it starts off with the speed it already had.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u, turn = a => a - Math.round(a / 6.283185) * 6.283185, TAU = .28;
const M = new T.Matrix4(), EYE = new T.Vector3(), AT = new T.Vector3(), UP = new T.Vector3(0, 1, 0), L1 = new T.Quaternion(), A1 = new T.Quaternion();
const facing = (q, x, y, z) => q.setFromRotationMatrix(M.lookAt(EYE.set(x, y, z), AT.set(0, .8, 0), UP)); // from there towards the car

// cam: the camera as it is now. v: how fast it was moving. high(x, z): how low it may go there
export function makeGlide(cam, v, high) {
  const p = cam.position.toArray(), q = cam.quaternion.clone(), f = cam.fov; let t = 0, T1 = 0, s = null, was = 0, lift = 0, up = 0; const G = { w: 1 };
  // to: the camera, already set for driving behind car c. Moves it back towards where it came from. Returns false when it has arrived
  G.step = (to, c, dt) => {
    const e = [0, 1, 2].map(k => to.position.getComponent(k) - c.p[k]), r1 = Math.hypot(e[0], e[2]);
    if (!s) { const d = p.map((x, k) => x - c.p[k]), r = Math.hypot(d[0], d[2]), u = v.map((x, k) => x - c.v[k]), m = Math.min(1, .4 * r / (TAU * Math.hypot(...u) + .01)); s = { x: d[0], z: d[2], y: d[1], vx: u[0] * m, vz: u[2] * m, vy: u[1] * m, a: facing(new T.Quaternion(), ...d).invert().multiply(q) }; was = turn(Math.atan2(e[0], e[2]) - Math.atan2(d[0], d[2])); T1 = clamp(1.25 + Math.abs(was) * .22 + Math.max(0, Math.log(r / 6)) * .3, 1.3, 2.4); }
    t += dt; if (t >= T1) { G.w = 0; return false; } const k = t / T1, u = k * k * k * (k * (k * 6 - 15) + 10), n = TAU * (1 - Math.exp(-t / TAU)); G.w = 1 - u;
    const x = s.x + s.vx * n, z = s.z + s.vz * n, r0 = Math.max(2.5, Math.hypot(x, z)), a0 = Math.atan2(x, z), a1 = r1 > .05 ? Math.atan2(e[0], e[2]) : a0; was += turn(a1 - a0 - was); // the same way round all the time
    const r = Math.exp(lerp(Math.log(r0), Math.log(Math.max(.05, r1)), u)), a = a0 + was * u, X = Math.sin(a) * r, Z = Math.cos(a) * r, y = lerp(s.y + s.vy * n, e[1], u) + Math.sin(Math.PI * u) * Math.abs(was) * .3, low = r1 > 2 ? high(c.p[0] + X, c.p[2] + Z) - c.p[1] : -99; up += ((Math.max(0, low + 1.6 * Math.min(1, t * 1.2) * (1 - u) - y) - lift) * 64 - up * 16) * dt; lift += up * dt; const Y = Math.max(y + lift * Math.min(1, (1 - u) * 4), low - .15); // it rises gently over a bank, before it gets there
    if (r1 > 2) { A1.copy(facing(L1, ...e)).invert().multiply(to.quaternion); to.quaternion.copy(facing(L1, X, Y, Z)).multiply(M_.copy(s.a).slerp(A1, u)); } else { facing(L1, X, Y, Z).multiply(s.a); to.quaternion.copy(L1.slerp(to.quaternion, u)); }
    to.position.set(c.p[0] + X, c.p[1] + Y, c.p[2] + Z); to.fov = Math.exp(lerp(Math.log(f), Math.log(to.fov), u)); return true;
  };
  return G;
}
const M_ = new T.Quaternion();
