// How the pickup's load bed moves, as the robot standing on it feels it. Car axes are x right, y up, z back; the bed's are x to the cab, y left, z up.
export const BED = [0, .138, 2.047]; // the middle of the bed's floor, from the truck's centre of gravity
export const toBed = v => [-v[2], -v[0], v[1]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = ([x, y, z, w], v) => { const t = cross([x, y, z], v).map(a => a * 2), u = cross([x, y, z], t); return v.map((a, i) => a + w * t[i] + u[i]); }, back = ([x, y, z, w], v) => turn([-x, -y, -z, w], v);
export function makeBed(most = 25) {
  const B = { v: null, o: null, f: { g: [0, 0, -9.81], o: [0, 0, 0], al: [0, 0, 0], down: [0, 0, -1], drive: [0, 0, 0, 0, 0] } };
  B.reset = () => { B.v = B.o = null; };
  // q: the truck's turn, v: its speed in the world, o: its spin in its own axes
  // i: what the driver is doing, and vf the truck's speed forwards
  B.feel = (q, v, o, dt, i, vf = 0) => { const w = [...o], r = BED, a = [0, 0, 0], al = [0, 0, 0]; if (B.v) for (let i = 0; i < 3; i++) { a[i] = (v[i] - B.v[i]) / dt; al[i] = (w[i] - B.o[i]) / dt; } B.v = [...v]; B.o = w;
    const c = cross(w, cross(w, r)), e = cross(al, r), p = back(q, [-a[0], -9.81 - a[1], -a[2]]).map((x, i) => x - c[i] - e[i]), l = Math.hypot(...p), k = l > most ? most / l : 1; // a crash is felt as a hard shove, not an infinite one
    B.f = { g: toBed(p).map(x => x * k), o: toBed(w), al: toBed(al).map(x => Math.max(-60, Math.min(60, x))), down: toBed(back(q, [0, -1, 0])), drive: i ? [i.steer * 2, i.throttle, i.brake, i.hand, vf / 30] : [0, 0, 0, 0, 0] }; return B.f; };
  return B;
}
