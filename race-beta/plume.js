// The snow the tyres throw up: fine powder that hangs in the air behind a car, and clods that fly out of it and drop.
// It is let go at each wheel and then left behind, so it follows the road, thickens in a slide, and comes off the front when you reverse.
import * as T from 'three';
import { LKU, BEAM, share } from './look.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export function makePlume(scene, many = 1) { // many: how much of it, for more cars than two
  const NP = 520 * many, NC = 700 * many, N = NP + NC;
  const X = {}, pos = new Float32Array(N * 3).fill(-999), dat = new Float32Array(N * 4), E = Array.from({ length: N }, () => ({ t: 1, l: 1, p: [0, -999, 0], v: [0, 0, 0], r: 0, a: 0, s: 0, g: 0 })), owe = new Map(), h = { value: 600 }; let ip = 0, ic = 0;
  const g = new T.BufferGeometry(), A = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), D = new T.BufferAttribute(dat, 4).setUsage(T.DynamicDrawUsage); g.setAttribute('position', A); g.setAttribute('d', D); // d: how wide, how thick, a number of its own, and 1 for a clod
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: share({ h }), // it leaves the lens alone, as the lights do
    vertexShader: `attribute vec4 d;uniform float h;varying vec4 v;varying vec2 q;${LKU}${BEAM}
    void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float z=max(.3,-m.z),s=h*projectionMatrix[1][1]*d.x*2./z,al=d.y*smoothstep(.6,2.6,z);if(al<.004)gl_Position=vec4(2.);float mn=mix(4.,1.6,d.w);al*=min(1.,s/mn);gl_PointSize=clamp(s,mn,h*.62);
      vec3 l=vec3(0.);if(uLK[4].w>.5)for(int i=0;i<4;i++)l+=lampAt(i,position-uHL[i*2].xyz);vec3 c=(uLK[4].xyz*.6+vec3(dot(uLK[4].xyz,vec3(.4))))*mix(4.1,5.2,d.w)+min(l*.05,vec3(1.1));v=vec4(c*al,al);q=vec2(d.z*6.283,d.w);}`,
    fragmentShader: `varying vec4 v;varying vec2 q;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p),sh=.80-.34*p.y;if(r>1.)discard;if(q.y>.5){gl_FragColor=v*(1.-r);return;}float c=cos(q.x),s=sin(q.x);p=mat2(c,-s,s,c)*p;float n=.70+.30*sin(p.x*4.3+q.x*3.)*sin(p.y*5.1+q.x)+.16*sin(p.x*11.+p.y*7.+q.x*5.);float a=min(1.,(1.-r)*(1.-r)*n*1.25);gl_FragColor=vec4(v.rgb*sh,v.a)*a;}` }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m); const R = Math.random;
  const put = (clod, p, v, r, a, l) => { const i = clod ? NP + (ic = (ic + 1) % NC) : ip = (ip + 1) % NP, e = E[i]; e.t = 0; e.l = l; e.p = p; e.v = v; e.r = r; e.a = a; e.g = clod; e.s = R(); };
  X.reset = () => { for (const e of E) e.t = 1; owe.clear(); };
  X.step = (dt, cars) => {
    if (!(dt > 0)) return; cars.forEach((c, who) => c.wh.forEach((w, i) => { if (!w.contact || !w.g) return;
      const roll = w.w * w.R, vx = w.vx || 0, slide = Math.hypot(w.vy || 0, roll - vx), sp = Math.max(Math.abs(vx), Math.abs(roll) * .7), much = clamp((sp - 2.5) / 20, 0, 1) * (w.front ? .10 : 1) + clamp((slide - 1) / 9, 0, 1) * .8; if (much < .02) return;
      const back = roll < -.5 ? -1 : 1, deep = (w.g.type > 1 ? 1.35 : 1) * (who ? .55 : 1), // less from the cars that are not yours, so that you can see past them
        k = c.wh.indexOf(w), key = owe.get(c) || owe.set(c, new Float32Array(8)).get(c); key[k] += dt * much * (48 + Math.min(36, c.speed)) * deep; key[k + 4] += dt * much * 135 * deep;
      const base = () => { const o = c.toW((R() - .5) * .30, 0, back * (.26 + R() * .25)), f = R() * dt; return [w.cx + o[0] - c.v[0] * f, w.g.h + .06 + R() * .10, w.cz + o[2] - c.v[2] * f]; }, out = i % 2 ? 1 : -1;
      for (; key[k] > 1; key[k]--) { const u = c.toW(out * R() * 1.1 + (R() - .5) * 1.2, 0, back * (.5 + R() * 1.5)), f = .74 + R() * .22; put(0, base(), [c.v[0] * f + u[0], (1.1 + R() * 2.4) * Math.min(1, .4 + much) * (.7 + Math.min(.6, c.speed / 60)), c.v[2] * f + u[2]], .15 + R() * .10, (.24 + .21 * R()) * Math.min(1, .35 + much * .8), .65 + R() * .75); }
      for (; key[k + 4] > 1; key[k + 4]--) { const u = c.toW(out * R() * 1.6 + (R() - .5) * 1.8, 0, back * (1 + R() * 3.5)), f = .55 + R() * .35; put(1, base(), [c.v[0] * f + u[0], 1.6 + R() * 3.4 * Math.min(1, .35 + much), c.v[2] * f + u[2]], .013 + .030 * R() * R(), .95, .45 + R() * .5); } }));
    for (const e of E) { if (e.t >= 1) continue; e.t += dt / e.l; const d = Math.exp(-(e.g ? .9 : 2.2) * dt); e.v[0] *= d; e.v[2] *= d; e.v[1] = e.v[1] * d - (e.g ? 9 : .9) * dt; for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt; }
  };
  X.draw = half => { h.value = half; E.forEach((e, i) => { if (e.t >= 1) { dat[i * 4 + 1] = 0; return; } pos.set(e.p, i * 3); const t = e.t; dat[i * 4] = e.g ? e.r : e.r + (.62 + .5 * e.s) * Math.sqrt(t * e.l); dat[i * 4 + 1] = e.g ? e.a * Math.min(1, (1 - t) * 5) : e.a * Math.min(1, t * 15) * (1 - t) ** 1.3; dat[i * 4 + 2] = e.s; dat[i * 4 + 3] = e.g; }); A.needsUpdate = D.needsUpdate = true; };
  X.count = () => E.filter(e => e.t < 1).length; return X;
}
