// Tyre tracks pressed into the snow by the cars. All of them are one ring of flat pieces in a single drawing: a wheel adds a piece every half metre or so,
// only that piece is sent to the graphics card, and the oldest are written over. So a long run costs no more than a short one.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export function makeTracks(scene, N = 6400) { // N: how many pieces, 16000 at most
  const X = { made: 0 }, pos = new Float32Array(N * 12), dat = new Float32Array(N * 16), idx = new Uint16Array(N * 6), last = new Map(), head = { value: 0 }, from = { value: 0 }; for (let i = 0; i < N; i++) idx.set([0, 1, 2, 1, 3, 2].map(k => i * 4 + k), i * 6);
  const g = new T.BufferGeometry(), P = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), D = new T.BufferAttribute(dat, 4).setUsage(T.DynamicDrawUsage); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('position', P); g.setAttribute('d', D); g.setDrawRange(0, 0); // d: across the tyre, along the road, how deep, and the number of the piece
  // it doubles or halves what is already there: below one half presses the snow down into shadow, above it is the little ridge pushed up at each side. Bare road, being dark, hardly changes
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { head, from },
    vertexShader: `attribute vec4 d;uniform float head,from;varying vec3 v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float age=head-d.w;v=vec3(d.xy,d.z*smoothstep(${N}.,${(N * .85).toFixed(1)},age)*smoothstep(210.,90.,-m.z));if(d.w<from)gl_Position=vec4(2.);}`,
    fragmentShader: `varying vec3 v;void main(){float x=abs(v.x),w=fwidth(v.y)*2.2+1e-4,e=fwidth(v.x)+.02,in_=1.-smoothstep(.74-e,.78+e,x),rim=smoothstep(.72,.86,x)*(1.-smoothstep(.88,1.,x));float bar=smoothstep(.30,.55,abs(fract(v.y*9.+x*.9)-.5)*2.);bar=mix(.55,bar,clamp(1.-w*9.,0.,1.));
      vec3 c=mix(vec3(.5),vec3(.185,.200,.235)+bar*.05,in_*v.z)+rim*v.z*.075;gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; m.renderOrder = 0; scene.add(m);
  X.reset = () => { last.clear(); from.value = X.made; };
  X.step = cars => { let first = -1, n = 0;
    for (const c of cars) for (const w of c.wh) { const L = last.get(w); if (!w.contact || !w.g) { if (L) last.delete(w); continue; }
      const x = w.cx, z = w.cz; if (L) { const q = (x - L.x) ** 2 + (z - L.z) ** 2, step = clamp(c.speed * .025, .30, .85); if (q < step * step) continue; if (q > 16) { last.delete(w); continue; } }
      let hx = c.m[0], hz = c.m[6], turn = 0; if (L) { let mx = x - L.x, mz = z - L.z; const l = Math.hypot(mx, mz); mx /= l; mz /= l; const s = -mz * hx + mx * hz < 0 ? -1 : 1, ax = -mz * s, az = mx * s; turn = 1 - Math.min(1, Math.abs(ax * hx + az * hz)); hx = ax; hz = az; } // square to the way it is moving, so a slide scrapes a wide path
      const hw = (w.front ? .125 : .155) * (1.25 + turn * .9), sx = hx * hw, sz = hz * hw, g = w.g, sy = -(g.nx * sx + g.nz * sz) / g.ny, y = g.h + .014, deep = (g.type > 1 ? 1 : .92) * (w.front ? .55 + turn * .4 : 1), e = [x - sx, y - sy, z - sz, x + sx, y + sy, z + sz], gone = L ? L.gone + Math.hypot(x - L.x, z - L.z) : 0;
      if (L) { const i = X.made % N, k = i * 12, j = i * 16, s = X.made; if (first < 0) first = i; n++; pos.set(L.e, k); pos.set(e, k + 6); dat.set([-1, L.gone, L.deep, s, 1, L.gone, L.deep, s, -1, gone, deep, s, 1, gone, deep, s], j); X.made++; }
      last.set(w, { x, z, e, gone: gone % 1000, deep: L ? deep : 0 }); }
    if (n) { const send = (a, b) => { P.addUpdateRange(a * 12, b * 12); D.addUpdateRange(a * 16, b * 16); }; if (first + n > N) { send(first, N - first); send(0, first + n - N); } else send(first, n); P.needsUpdate = D.needsUpdate = true; head.value = X.made; g.setDrawRange(0, Math.min(X.made, N) * 6); } };
  X.mesh = m; return X;
}
