// The animals of the moor as you see them: two kinds of sheep and four kinds of bird, all moved by the graphics card.
// Every animal of one kind at one level of detail is drawn in a single go, so a flock costs little more than one sheep.
// Shapes and skins come from wildlife.bin and wildlife.webp, made by the scripts in moorland-loop-build/wildlife.
import * as T from 'three';
const pic = (u, srgb, half) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { let s = i; if (half) { s = document.createElement('canvas'); s.width = i.width / 2; s.height = i.height / 2; s.getContext('2d').drawImage(i, 0, 0, s.width, s.height); } const t = new T.Texture(s); t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.premultiplyAlpha = false; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error(u)); i.src = u; });
export async function loadBeasts(at = '', small = false) {
  const [buf, skin, bump] = await Promise.all([fetch(at + 'wildlife.bin').then(r => { if (!r.ok) throw new Error('wildlife.bin'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }), pic(at + 'wildlife.webp', true, small), pic(at + 'wildlife-n.webp', false)]);
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, shapes = {};
  for (const k in head) shapes[k] = head[k].map(s => { const p = new Uint16Array(buf, o + s.p, s.n * 4), P = new Float32Array(s.n * 3), U = new Float32Array(s.n * 2), u = new Uint16Array(buf, o + s.u, s.n * 2); for (let i = 0; i < s.n; i++) for (let c = 0; c < 3; c++) P[i * 3 + c] = s.lo[c] + p[i * 4 + c] / 65535 * s.size[c]; for (let i = 0; i < u.length; i++) U[i] = u[i] / 65535; return { P, U, N: new Int8Array(buf, o + s.m, s.n * 4), E: new Int8Array(buf, o + s.e, s.n * 4), I: new Uint16Array(buf, o + s.t, s.i) }; });
  return { shapes, skin, bump };
}

const FUR = .020; // how far the wool stands out, in metres
const COMMON = `attribute vec4 aE,iA,iB,iC;attribute float aS;varying vec3 vO;varying vec4 vI;varying float vS;
vec2 rot2(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
void hinge(inout vec3 p,inout vec3 n,vec2 at,float a){p.yz=rot2(p.yz-at,a)+at;n.yz=rot2(n.yz,a);}`;
// what each animal is told. iA: place and heading. sheep iB: how far the head is down, stride, how hard it is running, how far it has lain down; iC: head turned, size, lean with the slope, its owner's mark
const SHEEP = `void posed(inout vec3 p,inout vec3 n){
  float id=floor(aE.z*4.+.5),graze=iB.x,go=iB.z,lie=iB.w;
  if(id>.5){float hind=step(2.5,id),lf=mod(id,2.),off=mix(hind>.5?(lf>.5?0.:.5):(lf>.5?.25:.75),(hind>.5?1.-lf:lf)*.5,smoothstep(.45,.8,go));
    vec2 hip=mix(vec2(.47,-.26),vec2(.46,.28),hind),knee=mix(vec2(.262,-.268),vec2(.262,.354),hind);float a=(iB.y+off)*6.2832,up=go*.62*sin(a)+.05*hind*go,bend=go*max(0.,cos(a))*mix(1.35,-1.05,hind);
    up=mix(up,mix(1.15,1.05,hind),lie);bend=mix(bend,mix(-2.35,-2.5,hind),lie);float w=aE.w<0.?-aE.w*.55:1.,k=max(aE.w,0.);
    if(aE.w>=0.)hinge(p,n,knee,bend*k);hinge(p,n,hip,up*w);}
  hinge(p,n,vec2(.80,-.565),aE.y*(graze*.62+.10*sin(iB.y*12.6)*go));
  {float a=iC.x*aE.y;vec2 q=rot2(p.xz-vec2(0.,-.56),-a);p.xz=q+vec2(0.,-.56);n.xz=rot2(n.xz,-a);}
  float dn=-graze*1.50+.10*go*sin(iB.y*12.6)-.18*smoothstep(.5,1.,go);hinge(p,n,vec2(.60,-.30),aE.x*dn);p.z-=.05*graze*aE.x;p.y-=.02*graze*aE.x;
  p.y+=go*.035*abs(sin(iB.y*6.2832))-lie*.285;hinge(p,n,vec2(.45,.2),smoothstep(.6,1.,go)*.07*sin(iB.y*6.2832+.8));}`;
// standing birds iB: stride, how hard it runs, how far it bends to feed, lean; flying birds iB: shoulder, wrist, how far the hand is drawn in, bank. iC: nose up, size, legs, shade
const BIRD = `uniform vec4 uB[2];void posed(inout vec3 p,inout vec3 n){float id=floor(aE.z*4.+.5);
  if(uB[1].w<.5){if(id>.5){float a=(iB.x+id*.5)*6.2832;hinge(p,n,uB[0].xy,iB.y*.75*sin(a));p.y+=iB.y*max(0.,cos(a))*uB[0].x*.16*smoothstep(uB[0].x,0.,p.y);}else{hinge(p,n,uB[0].xy,-iB.z*.62-.16*iB.y);hinge(p,n,uB[0].zw,aE.w*(-iB.z*.75+.10*iB.y*sin(iB.x*12.57)));p.y+=.05*uB[0].x*iB.y*abs(sin(iB.x*6.2832));}}
  else{float sd=floor(aE.x*2.+.5);if(sd>.5){float s=sd<1.5?1.:-1.,x=p.x*s-uB[1].x,h=p.y-uB[1].y,w=uB[1].z;vec2 m=vec2(n.x*s,n.y),q;float o=max(0.,x-w),in_=min(x,w);
      p.z+=o*iB.z*.9;o*=1.-.38*iB.z;q=rot2(vec2(o,h),iB.y);if(x>w){q.x+=w;m=rot2(m,iB.y);}else q=vec2(in_,h);q=rot2(q,iB.x);m=rot2(m,iB.x);p.xy=vec2((q.x+uB[1].x)*s,q.y+uB[1].y);n.xy=vec2(m.x*s,m.y);}
    p.xy=rot2(p.xy,-iB.w);n.xy=rot2(n.xy,-iB.w);}}`;
const FLUFF = `vS=aS;p+=n*aS*${FUR}-vec3(0.,aS*aS*.012,-aS*aS*.004);`;
const PLACE = `vO=p;vI=vec4(iC.w,iC.yz,iB.x);p*=iC.y;p.yz=rot2(p.yz,iC.z);n.yz=rot2(n.yz,iC.z);{float c=cos(iA.w),s=sin(iA.w);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);}p+=iA.xyz;`;
const twist = (s, sheep, B, lit) => { if (!sheep) s.uniforms.uB = { value: B }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + (sheep ? SHEEP : BIRD)).replace('#include <beginnormal_vertex>', !lit ? '' : 'vec3 bp=position,bn=normal;{vec3 p=bp,n=bn;' + (sheep ? FLUFF : '') + 'posed(p,n);' + PLACE + 'bp=p;bn=n;}vec3 objectNormal=bn;').replace('#include <begin_vertex>', lit ? 'vec3 transformed=bp;' : 'vec3 transformed;{vec3 p=position,n=normal;posed(p,n);' + PLACE + 'transformed=p;}'); };
const MARKS = 'vec3 mk=k<1.5?vec3(.05,.13,.42):k<2.5?vec3(.50,.05,.045):vec3(.06,.26,.12);';

const fluffy = s => { // close up, the fleece is drawn again in thin layers with strands of wool showing through
  if (s.F) return s; const N = 4, on = [], map = new Map(); for (let i = 0; i < s.N.length / 4; i++) if (s.N[i * 4 + 3] > 60) { map.set(i, on.length); on.push(i); } const base = s.P.length / 3, m = on.length, tri = []; for (let i = 0; i < s.I.length; i += 3) if (map.has(s.I[i]) && map.has(s.I[i + 1]) && map.has(s.I[i + 2])) tri.push(map.get(s.I[i]), map.get(s.I[i + 1]), map.get(s.I[i + 2]));
  const grow = (A, w) => { const B = new A.constructor((base + m * N) * w); B.set(A); for (let l = 0; l < N; l++) on.forEach((i, k) => { for (let c = 0; c < w; c++) B[(base + l * m + k) * w + c] = A[i * w + c]; }); return B; }, F = new Float32Array(base + m * N), I = [...s.I]; for (let l = 0; l < N; l++) { F.fill((l + 1) / N, base + l * m, base + (l + 1) * m); for (const t of tri) I.push(base + l * m + t); }
  return { P: grow(s.P, 3), U: grow(s.U, 2), N: grow(s.N, 4), E: grow(s.E, 4), F, I: new Uint16Array(I) };
};
export function makeKind({ scene, beasts, name, max, shadow = 1 }) { // one kind of animal: put() each one every frame, then flush()
  const sheep = name === 'swale' || name === 'wood', fly = name.endsWith('Fly'), S = beasts.shapes[name], B = [new T.Vector4(), new T.Vector4(0, 0, 0, 0)];
  if (!sheep) { const h = HINGE[name.replace('Fly', '')]; fly ? B[1].set(...h[1], 1) : B[0].set(...h[0]); }
  const m = new T.MeshLambertMaterial({ name: 'beast', map: beasts.skin, alphaTest: fly ? .45 : 0, side: fly ? T.DoubleSide : T.FrontSide }); m.customProgramCacheKey = () => 'beast' + (sheep ? 's' : fly ? 'f' : 'b');
  m.onBeforeCompile = s => { twist(s, sheep, B, true); if (sheep) s.uniforms.uNm = { value: beasts.bump };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;varying vec4 vI;varying float vS;' + (sheep ? 'uniform sampler2D uNm;float strand(vec2 c){c=floor(c);return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}' : '')).replace('#include <color_fragment>', sheep ? `if(vS>.01){vec2 q=vMapUv*1150.;float h=.6*strand(q)+.4*strand(q*.43+7.);if(h<.24+vS*.60)discard;}diffuseColor.rgb*=.80+.34*vS;{float k=floor(vI.x),sh=fract(vI.x);diffuseColor.rgb*=vec3(.97,.985,1.02)*(1.22+.34*sh);if(k>.5){float d=length((vO-vec3(sign(vO.x)*.17,.66,.24))*vec3(.6,1.,1.));${MARKS}diffuseColor.rgb=mix(diffuseColor.rgb,mk*(.5+diffuseColor.g),smoothstep(.115,.07,d+.03*sin(vO.z*90.)*sin(vO.y*70.)));}}` : 'diffuseColor.rgb*=.86+.28*fract(vI.x);')
      .replace('#include <normal_fragment_maps>', sheep ? `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec2 u1=dFdx(vMapUv),u2=dFdy(vMapUv);vec3 a=cross(dy,normal),b=cross(normal,dx),t=a*u1.x+b*u2.x,q=a*u1.y+b*u2.y;float lt=dot(t,t),lq=dot(q,q);if(lt>0.&&lq>0.){vec3 nm=texture2D(uNm,vMapUv*vec2(1.,2.)).xyz*2.-1.;float near=smoothstep(26.,7.,length(vViewPosition));normal=normalize(mix(normal,normalize(t/sqrt(lt)*nm.x+q/sqrt(lq)*nm.y+normal*max(nm.z,.2)),near));}}` : '')
      .replace('#include <opaque_fragment>', `{vec3 vd=normalize(vViewPosition);float rim=pow(1.-clamp(dot(vd,normal),0.,1.),2.6);
#ifdef USE_FOG
float bk=pow(max(dot(normalize(vFogV),uSun),0.),2.);outgoingLight+=diffuseColor.rgb*vec3(1.75,1.45,.90)*rim*(.10+bk*${sheep ? '1.5' : '.8'})*sunVis*uLK[2].z;
#else
outgoingLight+=diffuseColor.rgb*rim*.25;
#endif
}
#include <opaque_fragment>`); };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: fly ? beasts.skin : null, alphaTest: fly ? .45 : 0, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'beastd' + (sheep ? 's' : fly ? 'f' : 'b'); depth.onBeforeCompile = s => twist(s, sheep, B);
  const L = S.map((s, l) => { if (sheep && !l) s = fluffy(s);  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(s.P, 3)); g.setAttribute('normal', new T.BufferAttribute(s.N, 4, true)); g.setAttribute('uv', new T.BufferAttribute(s.U, 2)); g.setAttribute('aE', new T.BufferAttribute(s.E, 4, true)); g.setAttribute('aS', new T.BufferAttribute(s.F || new Float32Array(s.P.length / 3), 1)); g.setIndex(new T.BufferAttribute(s.I, 1)); const D = [0, 1, 2].map(i => { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('i' + 'ABC'[i], a); return a; }); g.instanceCount = 0; const o = new T.Mesh(g, m); o.customDepthMaterial = depth; o.frustumCulled = false; o.castShadow = l < 2 && !!shadow; o.receiveShadow = true; o.matrixAutoUpdate = false; o.visible = false; scene.add(o); return { o, g, D, n: 0 }; });
  return { name, L, levels: L.length, put(l, x, y, z, yaw, b0, b1, b2, b3, c0, c1, c2, c3) { const q = L[l]; if (q.n >= max) return; const k = q.n++ * 4, [A, B, C] = q.D; A.array[k] = x; A.array[k + 1] = y; A.array[k + 2] = z; A.array[k + 3] = yaw; B.array[k] = b0; B.array[k + 1] = b1; B.array[k + 2] = b2; B.array[k + 3] = b3; C.array[k] = c0; C.array[k + 1] = c1; C.array[k + 2] = c2; C.array[k + 3] = c3; },
    flush() { for (const q of L) { q.o.visible = q.n > 0; q.g.instanceCount = q.n; if (q.n) for (const a of q.D) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } q.n = 0; } } };
}
// where each bird bends. standing: hip height and distance back, then the base of the neck; flying: how far out and up the shoulder is, and from there to the wrist
export const HINGE = { grouse: [[.098, .0, .175, -.075], [.020, .022, .120]], lapwing: [[.120, .0, .175, -.055], [.0135, .015, .166]], curlew: [[.205, .0, .275, -.085], [.0186, .021, .193]], pipit: [[.034, .0, .052, -.024], [.0053, .006, .047]] };
