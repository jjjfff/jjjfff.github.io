// Fireworks. Where every star is at any moment is worked out by the graphics chip from one small table, so a sky full of them is a single thing to draw and costs the processor nothing.
import * as T from 'three';
import { LKU, share } from './look.js';
const rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
export const KINDS = { peony: 0, willow: 1, ring: 2, palm: 3, crackle: 4, fountain: 5 };
const RED = [1, .07, .05], WHITE = [1, .88, .72], GOLD = [1, .52, .12], BLUE = [.10, .32, 1], GREEN = [.12, 1, .28], VIOLET = [.62, .16, 1];
export const COLOURS = { RED, WHITE, GOLD, BLUE, GREEN, VIOLET };
export function makeFireworks({ scene, fire, touch }) {
  const SH = 32, STARS = touch ? 120 : 170, N = SH * STARS, g = new T.InstancedBufferGeometry(), d = new Float32Array(N * 4), k = new Float32Array(N * 2); // stars go round the shells in turn, so drawing fewer of them thins every shell evenly
  for (let i = 0; i < N; i++) { const s = Math.floor(i / SH), y = 1 - 2 * (s * 7 % STARS + .5) / STARS, a = s * 7 % STARS * 2.39996 + rnd(-.12, .12), r = Math.sqrt(1 - y * y); d.set([Math.cos(a) * r, y, Math.sin(a) * r, Math.random()], i * 4); k.set([i % SH, Math.random()], i * 2); }
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('d', new T.InstancedBufferAttribute(d, 4)); g.setAttribute('k', new T.InstancedBufferAttribute(k, 2)); g.instanceCount = N;
  const A = Array.from({ length: SH }, () => new T.Vector4(0, -999, 0, -999)), C = Array.from({ length: SH }, () => new T.Vector4()), E = Array.from({ length: SH }, () => new T.Vector4()), F = Array.from({ length: SH }, () => new T.Vector4());
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, uniforms: share({ t: { value: 0 }, A: { value: A }, C: { value: C }, E: { value: E }, F: { value: F }, px: { value: .002 } }),
    // A: where it bursts and when. C: colour and kind. E: second colour and speed. F: where it was fired from, and how long it climbs
    vertexShader: `attribute vec4 d;attribute vec2 k;uniform float t,px;uniform vec4 A[${SH}],C[${SH}],E[${SH}],F[${SH}];varying vec3 col;varying vec3 q;
      vec3 fly(vec3 v,float a,float drag,float g){float e=(1.-exp(-drag*a))/drag;return v*e-vec3(0.,g*(a-e)/drag,0.);}
      void main(){int s=int(k.x+.5);vec4 A0=A[s],C0=C[s],E0=E[s],F0=F[s];float kind=C0.w,a=t-A0.w,r=d.w,on=1.,w=.20,b=1.;vec3 p,o;col=C0.rgb;
        if(kind>4.5){ // a fountain at the roadside: gold rain, thrown up again and again for as long as it burns
          float life=mix(.9,1.5,k.y),x=a/life+r,n=floor(x),f=fract(x);if(a<0.||a>F0.w+1.5||(n-r)*life>F0.w||x<1.)on=0.;float h=fract(sin(n*12.9+r*78.2)*43758.5);vec3 v=vec3((h-.5)*2.6+d.x*1.1,E0.w*mix(.72,1.,k.y),(fract(h*17.)-.5)*2.6+d.z*1.1);float T0=f*life;p=fly(v,T0,.55,9.);o=fly(v,max(0.,T0-.10),.55,9.);b=(1.-f*f)*(.16+.26*fract(h*31.+f*9.));w=.05;col=mix(vec3(1.,.80,.46),C0.rgb,smoothstep(.05,.6,f));p+=A0.xyz;o+=A0.xyz;}
        else if(a<0.){ // still climbing: a short comet
          float u=1.+a/F0.w;if(u<0.||k.y>.16)on=0.;float e=u-r*.13;vec3 q0=mix(F0.xyz,A0.xyz,1.-pow(1.-clamp(e,0.,1.),1.8)),q1=mix(F0.xyz,A0.xyz,1.-pow(1.-clamp(e-.025,0.,1.),1.8));p=q0+d.xyz*r*.35;o=q1+d.xyz*r*.3;b=(1.-r)*.8*step(0.,e);w=.09;col=vec3(1.,.62,.28);}
        else{float life=2.0,drag=1.55,gr=3.2,tr=.16,j=mix(.93,1.05,k.y);vec3 v=d.xyz;
          if(kind<.5){if(r>.62){col=E0.rgb;j*=.62;}}
          else if(kind<1.5){life=3.6;drag=1.05;gr=4.4;tr=.55;j=mix(.55,1.,sqrt(k.y));v.y=abs(v.y)*.8+.12;w=.10;}
          else if(kind<2.5){if(r<.72){float g0=k.y*6.2832;v=vec3(cos(g0),0.,sin(g0));j=1.12;float c=cos(E0.x),z=sin(E0.x);v=vec3(v.x,v.z*z,v.z*c);float c2=cos(E0.y),z2=sin(E0.y);v=vec3(v.x*c2-v.y*z2,v.x*z2+v.y*c2,v.z);}else{j=.42;col=vec3(1.,.86,.62);}}
          else if(kind<3.5){float g0=floor(r*9.);v=normalize(vec3(cos(g0*.698),.55+.35*sin(g0*2.4),sin(g0*.698)));j=mix(.45,1.12,k.y);v+=d.xyz*.05;life=2.6;drag=1.1;gr=4.;tr=.35;w=.18;}
          float x=a/(life*mix(.78,1.,r));if(x>1.)on=0.;v*=E0.w*j;p=A0.xyz+fly(v,a,drag,gr);o=A0.xyz+fly(v,max(0.,a-tr*(.4+.6*min(1.,a*2.))),drag,gr);
          b=pow(1.-min(x,1.),.8);col=mix(vec3(1.,.92,.8),col,smoothstep(.0,.16,a));b*=1.+2.2*exp(-a*7.);if(kind<1.5&&kind>.5){col=mix(col,vec3(1.,.30,.05),x);b*=.62+.5*step(.5,fract(t*7.+r*13.));}else if(x>.55)b*=.35+1.1*step(.45,fract(t*11.*(.7+r)+r*17.));
          if(kind>3.5&&kind<4.5&&x>.42){float f=step(.72,fract(sin(floor(t*22.)*3.1+r*91.)*4375.5));b=f*2.4*(1.-x);col=vec3(1.,.93,.80);w=.34;o=p;}}
        vec4 P=viewMatrix*vec4(p,1.),O=viewMatrix*vec4(o,1.);vec2 e=P.xy/max(.1,-P.z)-O.xy/max(.1,-O.z);float L=length(e);e=L>1e-6?e/L:vec2(0.,1.);float W=max(w,px*-P.z);b*=min(1.,w/(px*-P.z)*1.4+.25);
        vec4 M=mix(P,O,position.x);M.xy+=(vec2(-e.y,e.x)*position.y+e*(1.-2.*position.x))*W;q=vec3(position.xy,b);gl_Position=on*b>.004&&P.z<-.5&&O.z<-.5?projectionMatrix*M:vec4(0.,0.,-9.,1.);}`,
    fragmentShader: LKU + 'varying vec3 col,q;void main(){float s=1.-q.y*q.y,h=smoothstep(.0,.10,q.x)*(1.-q.x);h*=h;float a=s*h*min(q.z,1.4);float day=uLK[3].w;vec3 c=col*a*mix(8.5,7.4,day)+vec3(1.,.9,.75)*s*s*smoothstep(.22,.06,q.x)*q.z*mix(2.6,1.2,day);gl_FragColor=vec4(c,clamp(a*mix(1.6,3.2,day),0.,.96));}' });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; scene.add(mesh);
  const X = { t: 0, live: [], shells: 0, onBurst: null, onFire: null }; let si = 0, fi = 0; const SKY = 22; // twenty-two shells and ten fountains can burn at once
  X.clear = () => { for (const a of A) a.w = -999; X.live.length = 0; mesh.visible = false; };
  X.shell = (from, at, kind, c1, c2 = WHITE, speed = 34, climb = 1.15) => { const i = si = (si + 1) % SKY, k = KINDS[kind], t = X.t + climb; A[i].set(...at, t); C[i].set(...c1, k); E[i].set(...(k === 2 ? [rnd(.5, 1.2), rnd(-.5, .5), 0] : c2), speed); F[i].set(...from, climb); X.live.push({ t, at, c1, kind: k, end: t + 4, puff: true }); X.onFire?.(from); };
  X.fountain = (at, secs = 5, c = GOLD, speed = 10.5) => { const i = SKY + (fi = (fi + 1) % (SH - SKY)); A[i].set(...at, X.t); C[i].set(...c, 5); E[i].set(0, 0, 0, speed); F[i].set(0, 0, 0, secs); X.live.push({ t: X.t, at, kind: 5, end: X.t + secs + 1.6, stop: X.t + secs, next: X.t }); };
  X.step = dt => { X.t += dt; for (let i = X.live.length - 1; i >= 0; i--) { const e = X.live[i]; if (X.t > e.end) { X.live.splice(i, 1); continue; } if (e.puff && X.t >= e.t) { e.puff = false; for (let k = 0; k < 2; k++) fire.puff({ p: [e.at[0] + rnd(-4, 4), e.at[1] + rnd(-3, 3), e.at[2] + rnd(-4, 4)], v: [rnd(-1, 1) + 1.2, .2, rnd(-1, 1) + .8], s0: 4, s1: 15, life: 4.5, a: .16, tone: .6, drag: .4, fade: .15 }); X.onBurst?.(e.at, e.c1, e.kind); }
      if (e.kind === 5 && X.t < e.stop && X.t >= e.next) { e.next = X.t + .5; fire.light(e.at, 7, .55 + .25 * Math.random(), .7); fire.puff({ p: [e.at[0], e.at[1] + 3, e.at[2]], v: [1.4, 1.8, .9], s0: .8, s1: 4, life: 2.6, a: .22, tone: .7, drag: .5, fade: .2 }); } } mesh.visible = X.live.length > 0; };
  X.draw = (cam, h, low) => { m.uniforms.t.value = X.t; m.uniforms.px.value = 1.1 / (h * cam.projectionMatrix.elements[5] / 2); g.instanceCount = low ? N >> 1 : N; };
  return X;
}
