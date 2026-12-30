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
export async function loadLand(file = 'roads.bin') { const f = await unpack(file), a = grid(f, 0), b = grid(f, a.end), D = JSON.parse(new TextDecoder().decode(new Uint8Array(f, b.end))); return { D, near: field(a, D.grid), far: field(b, D.far) }; }
