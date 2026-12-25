// Fairy lights: bulbs on a wire wrapped round the bodywork, and loose strings that hang, swing and stream out behind.
// xmas-wrap.json says where the wire lies on each car. It was measured by shooting rays at the real bodywork (build/xmas/wrap.mjs).
import * as T from 'three';
const HUES = [[1, .045, .02], [.03, .80, .07], [.05, .16, 1], [1, .42, .03], [1, .05, .42]], GAP = 2; // colours in light, not paint. A bulb at every second point of the wire
const BLINK = 'float lit(float p){float c=floor(p*4.);return .30+.70*smoothstep(-.35,.75,sin(t*2.3+c*1.5708))+.35*pow(max(0.,sin(t*1.1+p*97.)),24.);}'; // four circuits that fade in turn, with a sparkle here and there

// at: where the bulbs are, way: which way each one points, cord: pairs of ends of the pieces of wire. All three can be rewritten every frame. show: for the car at the front of the game, which is drawn over the page
export function strings(n, pieces, { move = false, show = false, size = 1 } = {}) {
  const g = new T.Group(), use = move ? T.DynamicDrawUsage : T.StaticDrawUsage, at = new Float32Array(n * 3), way = new Float32Array(n * 3), hue = new Float32Array(n * 4), cord = new Float32Array(pieces * 6);
  for (let i = 0; i < n; i++) hue.set([...HUES[i % 5], ((i * 7) % 4 + ((i * .618) % 1)) / 4], i * 4);
  const t = { value: 0 }, k = { value: 1 }, h = { value: 600 }, mix = show ? { blendDstAlpha: T.OneFactor } : { blendDstAlpha: T.OneMinusSrcAlphaFactor }, A = show ? '1.' : '0.'; // these keep pace with the camera, and the lens reads that from the alpha channel
  const drop = new T.SphereGeometry(1, 7, 5), G = new T.InstancedBufferGeometry(); G.index = drop.index; G.attributes.position = drop.attributes.position; G.instanceCount = n;
  const O = new T.InstancedBufferAttribute(at, 3).setUsage(use), W = new T.InstancedBufferAttribute(way, 3).setUsage(use); G.setAttribute('o', O); G.setAttribute('w', W); G.setAttribute('hue', new T.InstancedBufferAttribute(hue, 4));
  const bulbs = new T.Mesh(G, new T.ShaderMaterial({ uniforms: { t, k }, vertexShader: `attribute vec3 o,w;attribute vec4 hue;uniform float t;varying vec3 v,q;varying float cap;${BLINK}void main(){vec3 z=normalize(w+1e-5),x=normalize(cross(z,abs(z.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.))),y=cross(z,x);float s=position.z>0.?1.-.35*position.z:1.;cap=position.z;vec3 p=(x*position.x*s+y*position.y*s)*${(.017 * size).toFixed(4)}+z*(position.z*.5+.5)*${(.052 * size).toFixed(4)};q=normalize((modelViewMatrix*vec4(x*position.x+y*position.y+z*position.z*.6,0.)).xyz);v=hue.rgb*lit(hue.a);gl_Position=projectionMatrix*modelViewMatrix*vec4(o+p,1.);}`,
    fragmentShader: `varying vec3 v,q;varying float cap;uniform float k;void main(){float f=max(q.z,0.);vec3 c=v*(1.2+2.6*f*f)*k+vec3(.5)*pow(f,6.)*dot(v,vec3(.5));if(cap<-.55)c=vec3(.012,.030,.018);gl_FragColor=vec4(${show ? 'min(c,1.)' : 'c'},${A});}` })); bulbs.frustumCulled = false; g.add(bulbs);
  const PG = new T.BufferGeometry(), PO = new T.BufferAttribute(at, 3).setUsage(use); PG.setAttribute('position', PO); PG.setAttribute('hue', new T.BufferAttribute(hue, 4));
  const glow = new T.Points(PG, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, ...mix, uniforms: { t, k, h }, vertexShader: `attribute vec4 hue;uniform float t,h;varying vec3 v;${BLINK}void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;vec4 n=projectionMatrix*vec4(m.xy,min(m.z+.05,-.05),1.);gl_Position.z=n.z/n.w*gl_Position.w;float s=h*projectionMatrix[1][1]*${(.30 * size).toFixed(3)}/max(.3,-m.z);gl_PointSize=clamp(s,3.,220.);v=hue.rgb*lit(hue.a)*min(1.,s/3.)*mix(.75,1.7,smoothstep(6.,40.,-m.z));}`,
    fragmentShader: `varying vec3 v;uniform float k;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.6)*.42+exp(-r*r*46.)*.9;gl_FragColor=vec4(v*a*k${show ? '*.7' : ''},a*.35);}` })); glow.frustumCulled = false; glow.renderOrder = 6; g.add(glow);
  const wire = new T.InstancedBufferGeometry(); wire.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); wire.setIndex([0, 1, 2, 0, 2, 3]); wire.instanceCount = pieces; const CB = new T.InstancedInterleavedBuffer(cord, 6).setUsage(use); wire.setAttribute('a', new T.InterleavedBufferAttribute(CB, 3, 0)); wire.setAttribute('b', new T.InterleavedBufferAttribute(CB, 3, 3));
  const wires = new T.Mesh(wire, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { h }, vertexShader: 'attribute vec3 a,b;uniform float h;void main(){vec4 p=modelViewMatrix*vec4(a,1.),q=modelViewMatrix*vec4(b,1.);vec2 d=q.xy/-min(q.z,-.05)-p.xy/-min(p.z,-.05);d=length(d)>1e-6?normalize(d):vec2(1.,0.);vec4 m=mix(p,q,position.y);m.xy+=vec2(-d.y,d.x)*position.x*max(.0045,-m.z*.55/(h*projectionMatrix[1][1]));gl_Position=projectionMatrix*m;}', fragmentShader: `void main(){gl_FragColor=vec4(.010,.026,.015,${A});}` })); wires.frustumCulled = false; g.add(wires);
  return { g, at, way, cord, t, k, h, bulbs, glow, wires, fresh() { O.needsUpdate = W.needsUpdate = PO.needsUpdate = CB.needsUpdate = true; } };
}
const clipsOn = (at, { show = false }) => { // the little plastic clips that hold the wire along the tops of the windows
  const m = new T.InstancedMesh(new T.BoxGeometry(.034, .030, .016), new T.ShaderMaterial({ vertexShader: 'varying vec3 n;void main(){n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 n;void main(){gl_FragColor=vec4(vec3(.17,.20,.25)*(.55+.45*n.y),${show ? '1.' : '0.'});}` }), at.length), M = new T.Matrix4(), Q = new T.Quaternion(), z = new T.Vector3(0, 0, 1), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  at.forEach((p, i) => m.setMatrixAt(i, M.compose(new T.Vector3(p[0], p[1], p[2]), Q.setFromUnitVectors(z, v.set(p[3], p[4], p[5])), one))); m.frustumCulled = false; return m;
};
export function wrapped(lay, o = {}, clips) { // the part that is fixed to a car, in the car's own space
  const P = [], C = []; for (const s of lay) s.forEach((p, i) => { if (i % GAP === 0) P.push(p); if (i && Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1], p[2] - s[i - 1][2]) < .3) C.push([s[i - 1], p]); });
  const L = strings(P.length, C.length, o); P.forEach((p, i) => { L.at.set(p.slice(0, 3), i * 3); const a = Math.sin(i * 12.9) * .5, b = Math.sin(i * 7.7) * .5; L.way.set([p[3] + a, p[4] + b, p[5] + a * b], i * 3); }); C.forEach(([a, b], i) => { L.cord.set(a.slice(0, 3), i * 6); L.cord.set(b.slice(0, 3), i * 6 + 3); }); if (clips) L.g.add(clipsOn(clips, o)); return L;
}

// The loose ones, tied on at the back. Each is a row of points a fixed distance apart, moved by gravity, the air and the road.
// The points carry a true speed and are moved in equal small steps, so it makes no difference if the pictures come at uneven times.
const SEG = .105, TAILS = [3.0, 3.8, 3.3], STEP = 1 / 240, R0 = .022;
export function loose(lay, spec, trk) {
  const pin = p => [-p[2], p[1] - spec.cg, p[0] - spec.L * (1 - spec.front)], R = lay.tails.map((p, i) => ({ a: pin(p), n: Math.round(TAILS[i] / SEG), seq: i * 2.4 }));
  let N = 0, C = 0; for (const r of R) { r.i0 = N; N += r.n + 1; C += r.n; r.seg = SEG; }
  const L = strings(N, C, { move: true }), P = new Float64Array(N * 3), O = new Float64Array(N * 3), V = new Float64Array(N * 3), F = new Float64Array(N * 4), S = new Float64Array(N), on = new Uint8Array(N), low = new Uint8Array(N), hint = { i: 0 }; let ready = false, was = null, time = 0;
  const Z = lay.rear.map(x => x - spec.L * (1 - spec.front)), rear = x => { const u = Math.min(2.999, Math.abs(x) / .3), i = Math.floor(u); return Z[i] + (Z[i + 1] - Z[i]) * (u - i); }; // where the back of the car is, this far from the middle
  const ends = c => R.map(r => { const w = c.toW(...r.a); return [c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2]]; });
  const nose = -spec.L * (1 - spec.front) - .95; // the front of the car
  const bk0 = c => [-c.m[2], -c.m[5], -c.m[8]];
  L.reset = () => { ready = false; };
  function hang(c, E) { const b = c.toW(0, 0, 1); hint.i = c.cg.i; R.forEach((r, k) => { for (let i = 0; i <= r.n; i++) { const j = (r.i0 + i) * 3; if (!i) P.set(E[k], j); else { const x = P[j - 3] + b[0] * SEG * .75, z = P[j - 1] + b[2] * SEG * .75, y = P[j - 2] - SEG * .66, g = trk.ground(x, z, hint).h + R0, on = y < g; P[j] = on ? P[j - 3] + b[0] * SEG : x; P[j + 1] = on ? g : y; P[j + 2] = on ? P[j - 1] + b[2] * SEG : z; } for (let q = 0; q < 3; q++) V[j + q] = c.v[q]; } }); ready = true; } // down to the road and straight back along it
  L.step = (c, dt) => {
    if (!(dt > 0)) return; const E = ends(c); if (!ready || Math.hypot(c.p[0] - was.p[0], c.p[2] - was.p[2]) > .6 + c.speed * dt * 1.6) { hang(c, E); was = { p: c.p.slice(), E }; }
    const n = Math.max(1, Math.ceil(dt / STEP - .01)), h = dt / n, side = c.toW(1, 0, 0), sway = Math.min(1.5, c.speed * .3) + Math.min(c.speed, 40) * .13, top = c.speed * 1.15 + 2.5, go = c.speed > 3 ? c.v.map(x => x / Math.hypot(...c.v)) : bk0(c), along = Math.exp(-.22 * h), across = Math.exp(-(1.2 + .09 * c.speed) * h), up = [c.m[1], c.m[4], c.m[7]], bk = [c.m[2], c.m[5], c.m[8]]; hint.i = c.cg.i;
    for (let i = 0; i < N; i++) { const j = i * 3, x = P[j] + V[j] * dt, z = P[j + 2] + V[j + 2] * dt, g = trk.ground(x, z, hint), k = i * 4; F[k] = g.h - (g.nx * x + g.nz * z) / -g.ny; F[k + 1] = -g.nx / g.ny; F[k + 2] = -g.nz / g.ny; F[k + 3] = 1; } // the slope of the road under each point
    for (let s = 1; s <= n; s++) { const f = s / n; time += h;
      for (let k = 0; k < 3; k++) { const r = R[k], a = E[k], b = was.E[k], j0 = r.i0 * 3, e0 = b[0] + (a[0] - b[0]) * f, e1 = b[1] + (a[1] - b[1]) * f, e2 = b[2] + (a[2] - b[2]) * f; O.set(P.subarray(j0, j0 + r.n * 3 + 3), j0);
        for (let i = 1; i <= r.n; i++) { const j = j0 + i * 3, free = on[r.i0 + i] ? .12 : 1, u = i / r.n, g = sway * free * u * (Math.sin(time * 3.1 + r.seq - i * .16) + .45 * Math.sin(time * 5.3 + r.seq * 2 - i * .27)), w = V[j] * go[0] + V[j + 1] * go[1] + V[j + 2] * go[2]; for (let q = 0; q < 3; q++) V[j + q] = w * go[q] * along + (V[j + q] - w * go[q]) * across + side[q] * g * h; // the air holds a wire back far more when it moves broadside
          V[j + 1] -= 9.81 * h; for (let q = 0; q < 3; q++) P[j + q] += V[j + q] * h; }
        P[j0] = e0; P[j0 + 1] = e1; P[j0 + 2] = e2;
        for (let q = 0; q < 5; q++) for (let i = 0; i < r.n; i++) { const j = j0 + i * 3, x = P[j + 3] - P[j], y = P[j + 4] - P[j + 1], z = P[j + 5] - P[j + 2], l = Math.hypot(x, y, z) || 1e-6, e = (l > SEG ? l - SEG : l < SEG * .5 ? l - SEG * .5 : (l - SEG) * .04) / l, w = i ? .5 : 0; P[j] += x * e * w; P[j + 1] += y * e * w; P[j + 2] += z * e * w; P[j + 3] -= x * e * (1 - w); P[j + 4] -= y * e * (1 - w); P[j + 5] -= z * e * (1 - w); }
        const px = was.p[0] + (c.p[0] - was.p[0]) * f, py = was.p[1] + (c.p[1] - was.p[1]) * f, pz = was.p[2] + (c.p[2] - was.p[2]) * f;
        for (let i = 1; i <= r.n; i++) { const m = r.i0 + i, j = m * 3, k4 = m * 4; let x = P[j], y = P[j + 1], z = P[j + 2]; const rx = e0 - x, ry = e1 - y, rz = e2 - z, far = Math.hypot(rx, ry, rz), t = i * SEG * 1.01; if (far > t) { const e = 1 - t / far; x += rx * e; y += ry * e; z += rz * e; } // never longer than it is
          const dx = x - px, dy = y - py, dz = z - pz, bx = side[0] * dx + side[1] * dy + side[2] * dz, by = up[0] * dx + up[1] * dy + up[2] * dz, bz = bk[0] * dx + bk[1] * dy + bk[2] * dz; const gy = F[k4] + F[k4 + 1] * x + F[k4 + 2] * z, tail = r.a[2] + (rear(bx) + .015 - r.a[2]) * Math.min(1, Math.max(0, r.a[1] - by) / .16);
          if (Math.abs(bx) > 1.02 || bz > tail || bz < nose) low[m] = 0; else if (low[m] || y - gy < .24 || tail - bz > .30) { low[m] = 1; if (y > gy + .10) y = Math.max(gy + .10, y - 4 * h); } else if (by < r.a[1] + .02) { const e = Math.min(tail - bz, (c.speed * 1.4 + 2.5) * h); x += bk[0] * e; y += bk[1] * e; z += bk[2] * e; } // not through the car
          const g = gy + R0; on[m] = y < g + .004 ? 1 : 0; if (y < g) y = g; P[j] = x; P[j + 1] = y; P[j + 2] = z; }
        for (let i = 0; i <= r.n; i++) { const j = j0 + i * 3; let v = 0; for (let q = 0; q < 3; q++) { V[j + q] = (P[j + q] - O[j + q]) / h; v += V[j + q] * V[j + q]; } v = Math.sqrt(v); if (v > top) for (let q = 0; q < 3; q++) V[j + q] *= top / v; }
        for (let i = 1; i <= r.n; i++) if (on[r.i0 + i]) { const j = j0 + i * 3, v = Math.hypot(V[j], V[j + 1], V[j + 2]), e = Math.max(0, 1 - 2.0 * h / Math.max(v, .01)); for (let q = 0; q < 3; q++) V[j + q] *= e; } // it slides on the snow
        const e = Math.min(.4, (6 + Math.min(20, c.speed * 2)) * h); for (let q = 0; q < 3; q++) { for (let i = 1; i <= r.n; i++) { const j = j0 + i * 3 + q; S[i] = i < r.n ? (V[j - 3] + V[j + 3]) / 2 : V[j - 3]; } for (let i = 1; i <= r.n; i++) { const j = j0 + i * 3 + q; V[j] += (S[i] - V[j]) * e; } } // wire is stiff: neighbours move together
      } }
    was.p = c.p.slice(); was.E = E;
  };
  L.draw = () => { let q = 0; for (const r of R) for (let i = 0; i <= r.n; i++) { const j = (r.i0 + i) * 3; L.at[j] = P[j]; L.at[j + 1] = P[j + 1]; L.at[j + 2] = P[j + 2]; const low = on[r.i0 + i]; L.way[j] = Math.sin(i * 2.4) * .8; L.way[j + 1] = low ? .15 : -.7; L.way[j + 2] = Math.cos(i * 2.4) * .8; if (i) { for (let k = 0; k < 3; k++) { L.cord[q * 6 + k] = P[j - 3 + k]; L.cord[q * 6 + 3 + k] = P[j + k]; } q++; } } L.fresh(); };
  L.points = P; L.ropes = R; return L;
}
