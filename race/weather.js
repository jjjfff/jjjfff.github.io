// Rain and the spray the cars throw up. Both are worked out by the graphics card from the time alone, so nothing is moved or uploaded per drop.
import * as T from 'three';
import { L, LKU, BEAM, share } from './look.js';
export function makeWeather({ scene, H }) {
  const W = { t: 0 };
  const seeds = n => { let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return new T.InstancedBufferAttribute(a, 4); };
  const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const lit = LKU + BEAM + 'vec3 lampsAt(vec3 w){vec3 a=vec3(0.);if(uLK[4].w>.5)for(int i=0;i<4;i++)a+=lampAt(i,w-uHL[i*2].xyz);return a+searchAt(w)*2.;}', add = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
  const NR = 3200, gr = quad(); gr.setAttribute('a', seeds(NR));
  const rain = new T.Mesh(gr, new T.ShaderMaterial({ ...add, side: T.DoubleSide, uniforms: share({ t: { value: 0 }, cv: { value: new T.Vector3() }, px: { value: .002 } }), vertexShader: `attribute vec4 a;uniform float t,px;uniform vec3 cv;varying vec4 v;varying vec2 q;${lit}
      void main(){vec3 B=vec3(26.,13.,26.),V=vec3(2.2,-9.-2.*a.w,1.1);vec3 w=mod(a.xyz*B+V*t-cameraPosition,B)-B*.5+cameraPosition;vec3 r=(V-cv)*.011;float L0=length(r);r*=min(1.,1.1/L0);vec4 p=viewMatrix*vec4(w,1.),e=viewMatrix*vec4(w+r,1.);vec2 d=e.xy/-min(e.z,-.1)-p.xy/-min(p.z,-.1);d=length(d)>1e-5?normalize(d):vec2(0.,1.);vec4 m=mix(p,e,position.y*.5+.5);float z=-m.z,wd=max(.0016,px*z*.65);m.xy+=vec2(-d.y,d.x)*position.x*wd;
      gl_Position=projectionMatrix*m;if(-p.z<.7||-e.z<.7)gl_Position=vec4(2.);q=position.xy;float f=smoothstep(13.,8.,length(w-cameraPosition))*smoothstep(.7,2.,z);v=vec4((uLK[4].xyz*1.6+lampsAt(w)*.16)*f,f*.10)*min(1.,.0016/wd*2.)*clamp(.35/L0,.25,1.);}`, fragmentShader: 'varying vec4 v;varying vec2 q;void main(){float k=(1.-q.x*q.x)*(1.-q.y*q.y);gl_FragColor=v*k;}' }));
    rain.frustumCulled = false; rain.renderOrder = 9; scene.add(rain);
  // spray: every car trails a plume of fine water, laid along the path it has just driven
  const NC = 8, NP = 52, N = NC * NP, g = quad(), sd = seeds(N), id = new Float32Array(N); for (let i = 0; i < N; i++) id[i] = i % NC; g.setAttribute('a', sd); g.setAttribute('k', new T.InstancedBufferAttribute(id, 1)); g.instanceCount = N; const PV = new Float32Array(NC * 8).fill(1e-6);
  const spray = new T.Mesh(g, new T.ShaderMaterial({ ...add, uniforms: share({ t: { value: 0 }, uC: { value: PV } }), vertexShader: `attribute vec4 a;attribute float k;uniform float t;uniform vec4 uC[16];varying vec4 v;varying vec3 q;${lit}
    void main(){int i=int(k+.5);vec4 P=uC[i*2],D=uC[i*2+1];float s=D.w,life=.85+.5*a.y,x=fract(t/life+a.x),age=x*life;vec3 f=D.xyz,sd=normalize(vec3(-f.z,0.,f.x));float side=a.z<.5?-1.:1.;
      vec3 w=P.xyz-f*(.5+s*age*(.80-.22*age))+sd*(side*(.72+age*1.5*a.w)+(a.w-.5)*.5)+vec3(0.,-.30+age*(1.9*a.w+.45)*min(1.,s/35.)-.30*age*age,0.);float R=.22+age*(2.1+.9*a.y);vec4 m=viewMatrix*vec4(w,1.);m.xy+=position.xy*R;gl_Position=projectionMatrix*m;q=vec3(position.xy,a.x*17.);
      float al=smoothstep(6.,38.,s)*pow(1.-x,1.5)*smoothstep(0.,.08,x)*mix(.14,.20,uLK[3].w)*smoothstep(.5,.95,uLK[3].x)*smoothstep(.8,3.,-m.z);vec3 c=uLK[4].xyz*1.2+min(lampsAt(w+vec3(0.,.3,0.))*.05,vec3(1.1));v=vec4(c*al,al);if(al<.003)gl_Position=vec4(2.);}`, fragmentShader: 'varying vec4 v;varying vec3 q;void main(){float r=dot(q.xy,q.xy);if(r>1.)discard;float n=.72+.28*sin(q.x*5.+q.z)*sin(q.y*6.+q.z*1.7);gl_FragColor=v*pow(1.-r,2.)*n;}' }));
  spray.frustumCulled = false; spray.renderOrder = 6; scene.add(spray); void H; const last = new T.Vector3(), cv = new T.Vector3(); let ok = false;
  W.draw = (cam, dt, cars, h) => { W.t = (W.t + dt) % 600; rain.visible = L.rain > .01; gr.instanceCount = Math.ceil(NR * L.rain); spray.visible = L.wet > .5; if (!spray.visible) return; spray.material.uniforms.t.value = W.t;
    cars.slice(0, NC).forEach((e, i) => { const c = e.car, w = c.toW(0, 0, 2.0), s = Math.hypot(c.v[0], c.v[2]) || 1e-6; PV.set([c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2], 1, c.v[0] / s, c.v[1] / s, c.v[2] / s, e.out > 1 ? 1e-6 : s], i * 8); });
    if (rain.visible) { const u = rain.material.uniforms; if (dt > .002) { cv.copy(cam.position).sub(last).divideScalar(dt); if (!ok || cv.length() > 120) cv.set(0, 0, 0); u.cv.value.copy(cv); ok = true; last.copy(cam.position); } u.t.value = W.t; u.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / h; } };
  return W;
}
