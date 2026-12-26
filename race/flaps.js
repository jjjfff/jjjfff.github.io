// The rally car's mudflaps. Each is a sheet of rubber hung from its top edge: it streams back in the wind, swings when the car brakes, pulls away or hits a bump, curls at the tip and flicks back off the tyre and the road.
// The sums are done once a frame for each flap, and the graphics card bends the rubber, so moving flaps cost no more to draw than stiff ones.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, G = 9.81;
// Model space: x runs from the nose to the tail, y up, z to the driver's left. x: the top edge. top and foot: heights. side: how far out it starts and ends. rake: how far back the foot hangs. stop: how far forward it can swing before it meets the tyre
const FRONT = { x: .402, top: .360, foot: .085, side: [.600, .842], rake: .060, stop: -.30 }, REAR = { x: 2.800, top: .405, foot: .075, side: [.555, .848], rake: .075, stop: -.24 };
const FLAPS = [[FRONT, 1], [FRONT, -1], [REAR, 1], [REAR, -1]]; // in the order of the wheels: front left, front right, rear left, rear right

// Finds the flaps in a mesh and notes, for each corner, which flap it is on, how far down, how far across and how far behind the sheet it stands. mat takes the mesh to model space. True if there were any
export function markFlaps(geo, mat, slack = .014) {
  const P = geo.attributes.position, I = geo.index.array, n = P.count, up = new Int32Array(n).map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, v = new T.Vector3(), at = new Uint8Array(n * 4), bad = new Uint8Array(n), low = new Uint8Array(n); let any = false;
  for (let t = 0; t < I.length; t += 3) { const a = top(I[t]); up[top(I[t + 1])] = a; up[top(I[t + 2])] = a; }
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mat); const r = top(i), k = (v.x < 1.5 ? 0 : 2) + (v.z > 0 ? 0 : 1), f = FLAPS[k][0], d = (f.top - v.y) / (f.top - f.foot), z = Math.abs(v.z), off = v.x - f.x - f.rake * Math.max(0, d) ** 1.7;
    if (d < -.05 || d > 1.08 || z < f.side[0] - slack || z > f.side[1] + slack || off < -slack || off > slack + .012) { bad[r] = 1; continue; } if (d > .4) low[r] = 1;
    at.set([clamp(d, 0, 1) * 255, k + 1, clamp((z - f.side[0]) / (f.side[1] - f.side[0]), 0, 1) * 255, clamp(off * 2000 + 100, 0, 255)], i * 4); }
  // only a piece that lies wholly on a flap belongs to it, so the bodywork round it stays still
  for (let i = 0; i < n; i++) { const r = top(i); if (bad[r] || !low[r]) at.fill(0, i * 4, i * 4 + 4); else any = true; }
  for (let t = 0; t < I.length; t += 3) if ([0, 1, 2].every(k => at[I[t + k] * 4 + 1] && Math.abs(at[I[t + k] * 4 + 3] - 100) < 4)) I[t + 1] = I[t + 2] = I[t]; // the front skin goes, because it would poke through the back one when the rubber curls. The back one is drawn from both sides
  if (any) geo.setAttribute('flap', new T.BufferAttribute(at, 4)); return any;
}
// Takes the flaps out of the plain shape that casts the car's shadow. They would be left behind there when the real ones swing
export function cutFlaps(geo, mat) {
  const P = geo.attributes.position, I = geo.index.array, J = [], v = new T.Vector3(), on = i => { v.fromBufferAttribute(P, i).applyMatrix4(mat); return FLAPS.some(([f, s]) => v.x > f.x - .03 && v.x < f.x + f.rake + .04 && v.y < f.top + .02 && v.z * s > f.side[0] - .03 && v.z * s < f.side[1] + .03); };
  for (let t = 0; t < I.length; t += 3) if (!(on(I[t]) && on(I[t + 1]) && on(I[t + 2]))) J.push(I[t], I[t + 1], I[t + 2]); geo.setIndex(J);
}
// Lets a material bend the corners marked above. u: the flaps of one car, from makeFlaps
export function flappy(m, u) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.uFlap = u;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 flap;uniform vec4 uFlap[4];
float flapTurn(out float l){int k=int(flap.y+.5)-1;vec4 q=uFlap[k];float t=flap.x/255.;l=t*(k<2?${(FRONT.top - FRONT.foot).toFixed(3)}:${(REAR.top - REAR.foot).toFixed(3)});return q.x*(.55+.45*t)+q.y*(1.9*t*t-.6*t)+q.z*(flap.z/127.5-1.)*t;}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(flap.y>.5){float l,a=flapTurn(l),c=cos(a),n=sin(a);objectNormal.xy=mat2(c,n,-n,c)*objectNormal.xy;}')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif(flap.y>.5){float l,a=flapTurn(l);float o=(flap.w-100.)/2000.,c=cos(a),n=sin(a);transformed.xy+=vec2(n*l+(c-1.)*o,(1.-c)*l+n*o)/length(modelMatrix[0].xyz);if(o>.009)transformed.xy+=vec2(c,n)*(.009*abs(a)+.11*abs(uFlap[int(flap.y+.5)-1].z))/length(modelMatrix[0].xyz);}'); };
  m.customProgramCacheKey = () => 'flap' + key; m.needsUpdate = true; return m;
}
export function makeFlaps() {
  const u = { value: FLAPS.map(() => new T.Vector4()) }, S = FLAPS.map(([f, s], k) => ({ f, s, k, a: 0, w: 0, b: 0, wb: 0, c: 0, wc: 0, v: null, seed: k * 2.39 + Math.random() * 40 })), F = { u, t: 0 };
  F.still = () => { for (const q of S) { q.a = q.w = q.b = q.wb = q.c = q.wc = 0; q.v = null; u.value[q.k].set(0, 0, 0, 0); } };
  F.step = (dt, c) => { if (!(dt > 0)) return; dt = Math.min(dt, .05); F.t += dt; const nose = c.c.L * (1 - c.c.front), sp = c.vf, off = c.wh.some(w => w.contact && w.g.type > 1);
    for (const q of S) { const { f, k } = q, L = f.top - f.foot, r = [-q.s * .7, f.top - c.c.cg, f.x - nose], o = c.o, p = c.toW(o[1] * r[2] - o[2] * r[1], o[2] * r[0] - o[0] * r[2], o[0] * r[1] - o[1] * r[0]).map((x, i) => x + c.v[i]); // how fast its top edge is moving
      const was = q.v || p, g = c.toB(...p.map((x, i) => -clamp((x - was[i]) / dt, -45, 45) - (i === 1 ? G : 0))); q.v = p; // the pull it feels: its weight, and the car moving away under it
      const T1 = F.t + q.seed, gust = Math.sin(T1 * 31) * .4 + Math.sin(T1 * 19.3 + 1) * .35 + Math.sin(T1 * 47.7 + 2) * .25, slow = Math.sin(T1 * 5.1) * .5 + Math.sin(T1 * 8.7 + 3) * .5, air = Math.min(Math.abs(sp), 48), wind = .075 * sp * Math.abs(sp) * (air < 48 ? 1 : 48 / Math.abs(sp)) ** 2, rough = (off ? 34 : 9) * clamp(air / 12, 0, 1) + 1.2 * Math.min(1, c.rpm / 900), wh = c.wh[k];
      const room = f.top + (wh.contact ? clamp(wh.d - c.c.cg, -.14, .1) : .1), up = room < L ? Math.acos(clamp(room / L, .3, 1)) : 0, n = Math.max(1, Math.ceil(dt * 150)), h = dt / n;
      for (let i = 0; i < n; i++) { const ca = Math.cos(q.a), tilt = Math.sin(q.a + .2), press = wind * ca * ca * (1 + .30 * slow + .22 * gust);
        const acc = 1.5 / L * (g[2] * ca + g[1] * tilt + G * .1987) - 105 * q.a + press + rough * gust - q.w * (3.1 + .05 * air); q.w += acc * h; q.a += q.w * h;
        if (q.a < f.stop) { q.a = f.stop; q.w = Math.abs(q.w) * .45; } if (up && Math.abs(q.a) < up) { const d = sp < -1 ? -1 : 1; q.a += (d * up - q.a) * Math.min(1, h * 60); if (q.w * d < 0) q.w *= -.3; } if (q.a > 1.15) { q.a = 1.15; q.w *= -.2; }
        q.wb += (-1300 * q.b - 9 * q.wb - acc * .55 + gust * (rough * .8 + air * 1.5)) * h; q.b = clamp(q.b + q.wb * h, -.45, .45); // the tip follows late, so the rubber curls
        q.wc += (-560 * q.c - 5 * q.wc + g[0] * q.s * 1.6 + Math.sin(T1 * 23.1 + 4) * (rough * .5 + air * .9)) * h; q.c = clamp(q.c + q.wc * h, -.12, .12); } // and one side swings further than the other
      u.value[k].set(q.a, q.b, q.c, 0); } };
  return F;
}
