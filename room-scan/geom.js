// Pure room geometry. Points are [x, z] in metres on the floor; y is up.
export const TAU = Math.PI * 2;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Where a ray meets the level plane at height y.
export function rayLevel(o, d, y) {
  if (Math.abs(d[1]) < 1e-4) return null;
  const t = (y - o[1]) / d[1];
  return t > 0 ? [o[0] + d[0] * t, o[2] + d[2] * t] : null;
}

// Height at which a ray passes closest to the vertical line above p.
export function rayUpright(o, d, p) {
  const h2 = d[0] * d[0] + d[2] * d[2];
  if (h2 < 0.03) return null; // looking almost straight up: no useful answer
  const t = ((p[0] - o[0]) * d[0] + (p[1] - o[2]) * d[2]) / h2;
  if (t <= 0) return null;
  const miss = Math.hypot(o[0] + d[0] * t - p[0], o[2] + d[2] * t - p[1]);
  return { y: o[1] + d[1] * t, miss };
}

// Where a ray meets the upright wall a-b: u metres along from a, y world height.
export function rayWall(o, d, a, b) {
  const e = sub(b, a), L = Math.hypot(...e), D = [d[0], d[2]];
  const den = cross(D, e);
  if (L < 1e-6 || Math.abs(den) < 1e-6 * L) return null;
  const w = sub(a, [o[0], o[2]]);
  const t = cross(w, e) / den, u = (cross(w, D) / den) * L;
  return t > 0 ? { t, u, y: o[1] + d[1] * t, L } : null;
}

export const signedArea = c => c.reduce((s, p, i) => s + cross(p, c[(i + 1) % c.length]), 0) / 2;
export const area = c => Math.abs(signedArea(c));
export const walls = c => c.map((a, i) => [a, c[(i + 1) % c.length]]);
export const perimeter = c => walls(c).reduce((s, [a, b]) => s + dist(a, b), 0);

// True when two walls that are not neighbours cross each other.
export function selfCrosses(c) {
  const w = walls(c), n = w.length, side = (a, b, p) => cross(sub(b, a), sub(p, a));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [a, b] = w[i], [p, q] = w[j];
    if (side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0) return true;
  }
  return false;
}

// Turn walls that are within `tol` degrees of square to the room's main direction
// exactly square. Walls that are clearly angled (bays, slanted walls) stay as measured.
export function squareUp(c, tol = 10) {
  const n = c.length, w = walls(c);
  let sx = 0, sy = 0;
  for (const [a, b] of w) {
    const e = sub(b, a), L = Math.hypot(...e), t = 4 * Math.atan2(e[1], e[0]);
    sx += L * Math.cos(t); sy += L * Math.sin(t);
  }
  const main = Math.atan2(sy, sx) / 4, q = Math.PI / 2;
  const lines = w.map(([a, b]) => {
    const e = sub(b, a);
    let t = Math.atan2(e[1], e[0]);
    const near = main + Math.round((t - main) / q) * q;
    if (Math.abs(t - near) < tol * Math.PI / 180) t = near;
    return { m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: [Math.cos(t), Math.sin(t)] };
  });
  const out = c.map((p, i) => {
    const A = lines[(i + n - 1) % n], B = lines[i], den = cross(A.d, B.d);
    if (Math.abs(den) < 0.2) { // one straight wall marked in two parts
      const s = (p[0] - B.m[0]) * B.d[0] + (p[1] - B.m[1]) * B.d[1];
      return [B.m[0] + B.d[0] * s, B.m[1] + B.d[1] * s];
    }
    const t = cross(sub(B.m, A.m), B.d) / den;
    return [A.m[0] + A.d[0] * t, A.m[1] + A.d[1] * t];
  });
  // Never let tidying move a corner far from where it was marked.
  return out.every((p, i) => dist(p, c[i]) < 0.35) && !selfCrosses(out) ? out : c.map(p => [...p]);
}

// The room as drawn: optionally squared, with openings carried along their walls.
export function shape(room, square = true) {
  const c = square ? squareUp(room.corners) : room.corners.map(p => [...p]);
  const openings = room.openings.map(o => {
    const L0 = dist(...walls(room.corners)[o.wall]), L = dist(...walls(c)[o.wall]);
    const half = (o.u1 - o.u0) / 2, mid = (o.u0 + o.u1) / 2 * (L / L0);
    return { ...o, u0: clamp(mid - half, 0, L), u1: clamp(mid + half, 0, L), v1: Math.min(o.v1, room.height) };
  });
  return { corners: c, openings, height: room.height };
}

export function scaled(room, k) {
  return { ...room, height: room.height * k, corners: room.corners.map(p => p.map(v => v * k)),
    openings: room.openings.map(o => ({ ...o, u0: o.u0 * k, u1: o.u1 * k, v0: o.v0 * k, v1: o.v1 * k })) };
}
