// The thunderstorm: lightning across the sky, the light it throws on everything, and thunder that arrives as late as it really would.
// It runs only while the weather is Thunderstorm (L.storm in look.js) and works anywhere: it needs nothing from the country but its ground heights.
import * as T from 'three';
import { L, LK, LKU, share } from './look.js';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => x < a ? a : x > b ? b : x, SEGS = 420;
const GLOW = [.62, .70, 1], SOUND = 343, GAP = 2.4; // the colour of the light, the speed of sound, and the fewest seconds between two strikes
// A strike flickers: [seconds after it begins, how bright]. Never more than three flashes, and GAP keeps two strikes apart, because faster flashing can harm people with photosensitive epilepsy
const FLICKER = [[[0, 1]], [[0, .75], [.13, 1]], [[0, 1], [.16, .6], [.34, .85]]];
export function makeStorm({ scene, H, audio, ear, shake }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), S = { t: 0, f: 0, next: 0, strike: null, thunder: [], count: 0, auto: true };
  // ---- the bolt: short straight pieces, each a strip that turns to face the camera. off moves it along with a car that it strikes. a and b are its two ends; the fourth numbers are how thick it is and how far down the bolt it lies
  const A = new Float32Array(SEGS * 4), B = new Float32Array(SEGS * 4), g = new T.InstancedBufferGeometry(), at = [A, B].map(a => new T.InstancedBufferAttribute(a, 4).setUsage(T.DynamicDrawUsage));
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', at[0]); g.setAttribute('b', at[1]); g.instanceCount = 0;
  const top = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide };
  const bolt = new T.Mesh(g, new T.ShaderMaterial({ ...top, blendEquation: T.MaxEquation, uniforms: { on: { value: 0 }, down: { value: 0 }, off: { value: new T.Vector3() }, tall: { value: new T.Vector2() } }, // the brighter of the two is kept, so that the joints do not shine
    vertexShader: `attribute vec4 a,b;uniform vec2 tall;uniform vec3 off;varying vec4 q;void main(){vec4 P=viewMatrix*vec4(a.xyz+off,1.),Q=viewMatrix*vec4(b.xyz+off,1.);vec2 d=Q.xy/max(-Q.z,1.)-P.xy/max(-P.z,1.);float l=length(d);d=l>1e-6?d/l:vec2(0.,-1.);vec4 m=mix(P,Q,position.x);
      float px=-m.z*2./(projectionMatrix[1][1]*900.),w=max(a.w,px*.7)*5.;m.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.12)*w;q=vec4(position.y,b.w,min(1.,a.w/(px*.7))*exp(max(0.,-m.z-900.)*-.00018)*smoothstep(tall.y,tall.y-(tall.y-tall.x)*.22,mix(a.y,b.y,position.x)),a.w);gl_Position=P.z>-1.||Q.z>-1.?vec4(2.):projectionMatrix*m;}`,
    fragmentShader: 'uniform float on,down;varying vec4 q;void main(){if(q.y>down)discard;float r=abs(q.x),core=smoothstep(.30,.10,r),halo=(1.-r)*(1.-r);gl_FragColor=vec4((vec3(.80,.88,1.)*core*24.+vec3(.40,.46,1.)*halo*2.4)*on*q.z,0.);}' }));
  // ---- the clouds lit from inside: over the whole sky, brightest where the bolt leaves them. Drawn only during a flash
  const glow = new T.Mesh(new T.SphereGeometry(19000, 32, 16), new T.ShaderMaterial({ ...top, side: T.BackSide, uniforms: share({ on: { value: 0 }, p: { value: new T.Vector3() } }),
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.99999;}',
    // The clouds are slopes, not heights, between the points of a grid, each layer turned from the one before and all of it pulled out of line, or the squares of the grid would show. Whole-number sums, because sin() is too coarse on many phones
    fragmentShader: `varying vec3 d;uniform float on;uniform vec3 p;vec2 g(ivec2 i){uvec2 q=uvec2(i)*uvec2(1597334673u,3812015801u);uint h=(q.x^q.y)*1597334673u;h^=h>>15;h*=2246822519u;h^=h>>13;float a=float(h>>16)*9.5875e-5;return vec2(cos(a),sin(a));}
      float n(vec2 x){vec2 e=floor(x),f=x-e,w=f*f*f*(f*(f*6.-15.)+10.);ivec2 i=ivec2(e);return mix(mix(dot(g(i),f),dot(g(i+ivec2(1,0)),f-vec2(1.,0.)),w.x),mix(dot(g(i+ivec2(0,1)),f-vec2(0.,1.)),dot(g(i+ivec2(1,1)),f-1.),w.x),w.y);}
      void main(){vec3 q=normalize(d);if(q.y<-.02)discard;vec2 u=q.xz/(max(q.y,0.)+.20)*1.9;u+=vec2(n(u*.9+5.2),n(u*.9+17.7))*.25;const mat2 M=mat2(1.6,1.2,-1.2,1.6);float c=n(u);u=M*u+3.1;c+=n(u)*.5;u=M*u+7.3;c+=n(u)*.30;u=M*u+1.9;c+=n(u)*.17;c=smoothstep(-.50,.58,c);float a=dot(q,normalize(p-cameraPosition)),k=exp((a-1.)*26.)*1.5+exp((a-1.)*5.)*.42+.05;
        gl_FragColor=vec4(vec3(.52,.58,1.)*k*mix(.10,1.7,c)*on*smoothstep(-.02,.06,q.y),0.);}` }));
  bolt.frustumCulled = glow.frustumCulled = false; glow.renderOrder = -4; bolt.renderOrder = -3; bolt.visible = glow.visible = false; scene.add(glow, bolt);
  const jag = (a, b, bend, n) => { let P = [a, b]; for (let r = 0; r < n; r++, bend *= .54) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; Q.push([(p[0] + q[0]) / 2 + rnd(-bend, bend), (p[1] + q[1]) / 2 + rnd(-bend, bend) * .4, (p[2] + q[2]) / 2 + rnd(-bend, bend)], q); } P = Q; } return P; }; // a line broken in the middle again and again
  function grow(x, y0, z, y1, close) { // close: right in front of you, so it is thinner, and finer at the bottom // main channel, then branches off it, then twigs off those
    let n = 0; const tall = y1 - y0, lay = (P, w, from, to, thin) => { for (let i = 1; i < P.length && n < SEGS; i++, n++) { const u = (i - 1) / (P.length - 1); A.set([...P[i - 1], w * (1 - thin * u)], n * 4); B.set([...P[i], from + (to - from) * u], n * 4); } };
    const low = [x + rnd(-26, 26), y0 + 130, z + rnd(-26, 26)], main = jag([x + rnd(-.3, .3) * tall, y1, z + rnd(-.3, .3) * tall], close ? low : [x, y0 - 3, z], tall * .15, 6), side = rnd(0, 6.28); if (close) { lay(main, .5, 0, .8, .3); const end = jag(low, [x, y0, z], 9, 6); lay(end, .16, .8, 1, .45); for (let k = 0; k < 4; k++) { const p = end[20 + k * 9], l = (p[1] - y0) * .5; lay(jag(p, [p[0] + rnd(-l, l), p[1] - l * rnd(.7, 1.3), p[2] + rnd(-l, l)], l * .13, 3), .06, .85, 1, .7); } } else lay(main, 1.45, 0, 1, .15);
    const fork = (P, size, w, from, deep, i) => { const p = P[i], a = side + rnd(-1.5, 1.5) + (Math.random() < .3 ? 3.14 : 0), l = size * rnd(.5, 1), q = [p[0] + Math.cos(a) * l * .75, Math.max(y0 + tall * .06, p[1] - l * rnd(.45, .9)), p[2] + Math.sin(a) * l * .75], R = jag(p, q, l * .13, deep ? 4 : 3), to = from + l / tall * .8; lay(R, w, from, to, .75); if (deep) for (let k = 0; k < 2; k++) fork(R, size * .45, w * .55, (from + to) / 2, 0, 4 + Math.random() * 9 | 0); };
    for (let k = 0, m = 4 + Math.random() * 4 | 0; k < (close ? 2 : m); k++) { const i = 6 + Math.random() * 44 | 0; fork(main, tall * .42, .6, i / 64, 1, i); }
    for (const a of at) a.needsUpdate = true; g.instanceCount = n;
  }
  // o: { x, z, sheet, car }. car: it strikes this car, and stays on it while the car drives on. sheet: it stays up in the cloud, and only the glow is seen
  S.hit = o => { const c = o.from, d = Math.hypot(o.x - c.x, o.z - c.z), h = o.car ? o.car.p[1] + .5 : H(o.x, o.z), y0 = Number.isFinite(h) ? h : c.y, y1 = Math.max(y0, c.y) + rnd(620, 860); if (!o.sheet) { grow(o.x, y0, o.z, y1, !!o.car); bolt.material.uniforms.off.value.set(0, 0, 0); bolt.material.uniforms.tall.value.set(y0, y1); }
    const p = [o.x, o.sheet ? y1 : y0 + 200, o.z]; glow.material.uniforms.p.value.set(o.x, y1, o.z); S.strike = { t: 0, car: o.car, c0: o.car?.p.slice(), d, sheet: o.sheet, p, k: (o.sheet ? .55 : 1) * clamp((1100 / Math.max(300, d)) ** .55, .45, 1.25), flicker: calm.matches ? FLICKER[0] : FLICKER[Math.random() * 3 | 0] }; S.thunder.push({ in: (o.sheet ? Math.hypot(d, y1 - y0) : d) / SOUND, p, soft: o.sheet }); S.count++; };
  const v = new T.Vector3(), fall = c => { // where the next one comes down: mostly somewhere ahead of you, now and then close
    c.getWorldDirection(v); const a = Math.random() < .72 ? Math.atan2(v.x, v.z) + rnd(-.55, .55) : rnd(0, 6.28), near = Math.random() < .14, d = near ? rnd(330, 650) : 700 + 2600 * Math.random() ** 1.4; S.hit({ from: c.position, x: c.position.x + Math.sin(a) * d, z: c.position.z + Math.cos(a) * d, sheet: !near && Math.random() < .34 }); };
  let lit = false, hemi = null, env = 1; const sun = { from: new T.Vector3(0, 1, 0), light: null };
  // What a flash adds to the light. All of it is numbers that the shaders read anyway, so a flash costs nothing extra on the ground
  function light(f, world) {
    hemi ||= scene.children.find(o => o.isHemisphereLight); sun.light ||= world.sun; if (!f && !lit) return; lit = f > 0; env = L.env;
    if (hemi) { hemi.color.setRGB(...L.hs.map((x, i) => (x * L.hi + GLOW[i] * f * 2.1) / (L.hi + f * 2.1))); hemi.intensity = L.hi + f * 2.1; } scene.environmentIntensity = env * (1 + f * 2.2);
    if (sun.light) { const n = f * 4.2; sun.light.color.setRGB(...L.sunC.map((x, i) => (x * L.sunI + GLOW[i] * n) / (L.sunI + n))); sun.light.intensity = LK[11] = L.sunI + n; world.sunFrom = lit ? sun.from : null; }
    const haze = .10 + .16 * Math.min(1, L.day * 2); // the air itself lights up less in the dark, or a night flash would turn to milk
    for (let i = 0; i < 3; i++) { LK[i] = L.far[i] + GLOW[i] * f * haze; LK[4 + i] = L.near[i] + GLOW[i] * f * haze; LK[16 + i] = L.amb[i] + GLOW[i] * f * .55; } LK[15] = L.day + f * .5; // the air, the falling rain, and the smoke
  }
  S.clear = () => { S.strike = null; S.thunder.length = 0; S.f = 0; S.next = S.t + rnd(1.5, 4); bolt.visible = glow.visible = false; };
  // once a frame, after the weather has set the light. views: the cameras in use, one or two
  S.step = (dt, world, views, going) => {
    const on = L.storm > .5; audio.downpour(on ? L.storm : 0); if (!on) { if (S.on) { S.clear(); light(0, world); } S.on = false; return; } if (!S.on) { S.on = true; S.clear(); } if (dt > 0) {
      S.t += dt; if (S.auto && going && S.t > S.next) { fall(views[Math.random() * views.length | 0]); S.next = S.t + GAP + Math.min(11, -Math.log(1 - Math.random()) * 3.6); }
      for (let i = S.thunder.length - 1; i >= 0; i--) { const q = S.thunder[i]; if ((q.in -= dt) > 0) continue; S.thunder.splice(i, 1); const [d, pan] = ear(q.p); audio.thunder(d, pan, q.soft); if (d < 750) shake(.55 * (1 - d / 750)); } }
    const s = S.strike; let f = 0, b = 0; if (s) { s.t += dt; for (const [t, k] of s.flicker) { const a = s.t - t; if (a >= 0) { f = Math.max(f, k * (calm.matches ? .4 * Math.min(1, a / .15) * Math.exp(-a / .5) : .72 * Math.exp(-a / .075) + .28 * Math.exp(-a / .30))); b = Math.max(b, k * Math.exp(-a / (calm.matches ? .5 : .16))); } } f *= s.k; if (s.t > 1.6) { S.strike = null; f = b = 0; } }
    if (s?.car) { const p = s.car.p; if (Math.hypot(p[0] - s.c0[0], p[2] - s.c0[2]) > 60) s.car = null; else bolt.material.uniforms.off.value.set(p[0] - s.c0[0], p[1] - s.c0[1], p[2] - s.c0[2]); }
    S.f = f; if (s && f) { sun.from.set(s.p[0] - views[0].position.x, 0, s.p[2] - views[0].position.z).normalize(); sun.from.y = .75; sun.from.normalize(); }
    bolt.visible = b > .02 && !s.sheet; bolt.material.uniforms.on.value = b; bolt.material.uniforms.down.value = s ? s.t / .05 + .25 : 0; glow.visible = f > .004; glow.material.uniforms.on.value = f * 1.5; light(f, world);
  };
  return S;
}
