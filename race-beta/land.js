// The lie of the land around a course: surveyed heights and land cover. No rendering here.
// World axes: x east, y up, z south, in metres.
// Files ending in .bin are plain gzip. They all start downloading at once, before anything needs them.
export const unpack = async (url, seen) => { const r = await fetch(url); if (!r.ok) throw new Error(url); let n = 0; return new Response(r.body.pipeThrough(new TransformStream({ transform(c, q) { n += c.length; seen?.(n); q.enqueue(c); } })).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
function grid(b, p) { // heights are stored as the difference from what their neighbours suggest
  const v = new DataView(b), W = v.getUint32(p, true), H = v.getUint32(p + 4, true), n = W * H, d = new Uint8Array(b, p + 8, n * 3), h = new Int32Array(n);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { const z = d[k] | d[k + n] << 8; h[k] = (z & 1 ? -(z + 1) / 2 : z / 2) + (x ? h[k - 1] : 0) + (y ? h[k - W] : 0) - (x && y ? h[k - W - 1] : 0); }
  return { W, H, h, c: d.slice(n * 2), end: p + 8 + n * 3 };
}
function field({ W, H, h: q, c }, [st, x0, z0]) { // smooth height lookup over a grid
  const h = new Float32Array(W * H); for (let i = 0; i < W * H; i++) h[i] = q[i] / 64;
  const at = (x, z) => { let u = (x - x0) / st, v = (z - z0) / st; u = u < 1 ? 1 : u > W - 2.01 ? W - 2.01 : u; v = v < 1 ? 1 : v > H - 2.01 ? H - 2.01 : v; const i = Math.round(u), j = Math.round(v), a = u - i, b = v - j, ax = .5 * (.5 - a) ** 2, cx = .5 * (.5 + a) ** 2, bx = 1 - ax - cx, az = .5 * (.5 - b) ** 2, cz = .5 * (.5 + b) ** 2, bz = 1 - az - cz, k = j * W + i, l = k - W, m = k + W;
    return az * (ax * h[l - 1] + bx * h[l] + cx * h[l + 1]) + bz * (ax * h[k - 1] + bx * h[k] + cx * h[k + 1]) + cz * (ax * h[m - 1] + bx * h[m] + cx * h[m + 1]); };
  const cls = (x, z) => { const i = Math.round((x - x0) / st), j = Math.round((z - z0) / st); return i < 0 || j < 0 || i >= W || j >= H ? 0 : c[j * W + i]; };
  return { W, H, st, x0, z0, x1: x0 + (W - 1) * st, z1: z0 + (H - 1) * st, h, c, at, cls, has: (x, z, m = 0) => x > x0 + m && z > z0 + m && x < x0 + (W - 1) * st - m && z < z0 + (H - 1) * st - m };
}
// The story blockout begins further east than the survey goes. This makes the survey wider with the coarse hills beyond it and adds a stand-in road there, through the given places, in front of the sample `to`
export function lead({ D, near, far }, { to, by, wide }) {
  const { W, H, st, x0, z0 } = near, n = W + Math.ceil(wide / st), h = new Int32Array(n * H), c = new Uint8Array(n * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < n; i++) { const k = j * n + i, e = j * W + W - 1; if (i < W) { h[k] = Math.round(near.h[j * W + i] * 64); c[k] = near.c[j * W + i]; continue; } const x = x0 + i * st, z = z0 + j * st, t = Math.min(1, (i - W + 1) * st / 260), g = far.at(x, z); h[k] = Math.round((g + (near.h[e] - far.at(x0 + (W - 1) * st, z)) * (1 - t) ** 2) * 64); c[k] = near.c[j * W + Math.max(0, 2 * W - 1 - i)]; }
  const N = field({ W: n, H, h, c }, [st, x0, z0]), P = [...by, [D.x[to], D.z[to]]], X = [], Z = []; // evenly spaced, by a smooth curve through the places
  for (let q = 0; q < P.length - 1; q++) { const a = P[Math.max(0, q - 1)], b = P[q], e = P[q + 1], f = P[Math.min(P.length - 1, q + 2)], m = Math.round(Math.hypot(e[0] - b[0], e[1] - b[1]) / D.ds); for (let i = 0; i < m; i++) { const t = i / m, w = k => .5 * (2 * b[k] + (e[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * e[k] - f[k]) * t * t + (3 * b[k] - a[k] - 3 * e[k] + f[k]) * t ** 3); X.push(w(0)); Z.push(w(1)); } }
  const m = X.length, Y = X.map((x, i) => N.at(x, Z[i])), o = D.n, add = (k, v) => { D[k] = Array.from(D[k]).concat(v); }; for (let r = 0; r < 60; r++) for (let i = 1; i < m; i++) Y[i] = (Y[i - 1] + Y[i] + (i < m - 1 ? Y[i + 1] : D.y[to])) / 3;
  add('x', X); add('z', Z); add('y', Y); for (const k of ['tl', 'tr']) add(k, X.map((_, i) => i % 240 < 170 ? 1 : 0)); for (const k of ['bl', 'br']) add(k, X.map(() => 4.6)); D.net.runs.push([o, o + m]); D.net.rank.push(3); D.n += m;
  return { land: { D, near: N, far }, road: [o, o + m - 1] };
}
export async function loadLand(file = 'roads.bin') { const f = await unpack(file), a = grid(f, 0), b = grid(f, a.end), D = JSON.parse(new TextDecoder().decode(new Uint8Array(f, b.end))); return { D, near: field(a, D.grid), far: field(b, D.far) }; }
