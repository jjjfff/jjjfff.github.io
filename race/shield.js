// The shield of battle mode, on the bodywork itself: a see-through skin that glows, with fine lines and a bright band that scans from the nose to the tail.
// Every panel of the car is drawn once more on top of itself, dents and all, so it costs nothing while no shield is up.
import * as T from 'three';
import { L as LK } from './look.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const VERT = 'uniform mat4 toCar;varying vec3 n,e,b;void main(){vec4 w=modelMatrix*vec4(position,1.),p=viewMatrix*w;b=(toCar*w).xyz;n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}';
// on: how solid it is. up: how much of the car it has reached, as it runs from the nose to the tail. hit: how hard it has just been hit
const FRAG = `uniform float on,up,hit,t,ex;varying vec3 n,e,b;
float lines(float x,float w){float f=fwidth(x),d=abs(fract(x)-.5);return (1.-smoothstep(w,w+f*1.4,.5-d))*clamp(1.4-f*2.4,0.,1.);}
void main(){float z=(b.z+2.4)/4.8;if(z>up)discard;float f=1.-abs(dot(normalize(n),normalize(e)));
float s=fract(z*.8-t*.85),band=exp(-pow((s-.5)*22.,2.)),trail=smoothstep(.98,.5,s)*step(.5,s);
float fine=lines(b.y*26.-t*1.5,.16),grid=max(lines(b.z*7.,.035),lines(b.x*7.,.035)),edge=exp(-abs(up-z)*26.)*step(up,1.15);
float a=.09+.46*f*f+fine*(.09+.33*trail)+grid*(.11+.5*trail)+trail*.16+band*.75+edge+hit*(.35+.5*fine);a=clamp(a,0.,1.)*on;
vec3 c=mix(vec3(.10,1.,.76),vec3(.86,1.,.97),clamp(band*.75+edge*.8+hit*.5+f*f*.2,0.,1.));gl_FragColor=vec4(c*(1.25+band*1.4+edge*1.4+hit)*a*ex,a*.62);}`;
const make = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // the alpha of the picture says what the lens must not smear, and stays as it is
  uniforms: { toCar: { value: new T.Matrix4() }, on: { value: 0 }, up: { value: 0 }, hit: { value: 0 }, t: { value: 0 }, ex: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG });
// body(e): the model of a car, and the parts of it to leave out, such as the inside. See main.js
export function makeShields({ scene, body, time }) {
  const S = {}, made = new Map(), one = new T.Vector3(1, 1, 1), P = new T.Vector3(), Q = new T.Quaternion();
  const probe = new T.Mesh(new T.BoxGeometry(1e-4, 1e-4, 1e-4), make()); probe.frustumCulled = false; probe.visible = false; scene.add(probe);
  S.warm = on => { probe.visible = on; }; // drawn once before the race, so that the first shield does not make the game pause
  function dress(root, skip) { const mat = make(), skins = [], walk = o => { if (skip.includes(o)) return; const kids = o.children.slice(), m = o.material; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.attributes.normal && !Array.isArray(m) && m.colorWrite !== false && !m.isShaderMaterial && (!m.transparent || /glass|lens/i.test(m.name) || m.name === 'rg')) { const k = new T.Mesh(o.geometry, mat); k.matrixAutoUpdate = false; k.renderOrder = 6; k.visible = false; k.name = 'shield'; k.raycast = () => {}; o.add(k); skins.push([o, k]); } for (const c of kids) walk(c); }; walk(root); return { mat, skins, on: false }; }
  const show = (d, on) => { if (d.on !== on) { d.on = on; for (const [, k] of d.skins) k.visible = on; } };
  // left: the seconds it still has. age: the seconds it has been up
  S.draw = L => { const used = new Set(); for (const { e, left, age, hit } of L) { const b = body(e); if (!b) continue; let d = made.get(b.root); if (!d) made.set(b.root, d = dress(b.root, b.skip)); used.add(d); show(d, true); for (const [o, k] of d.skins) if (k.geometry !== o.geometry) k.geometry = o.geometry; // a dent gives a panel a new shape
      const u = d.mat.uniforms, c = e.car; u.toCar.value.compose(P.set(...c.p), Q.set(...c.q), one).invert(); u.up.value = Math.min(1.3, age * 3.6); u.on.value = (left < 1.2 ? .4 + .6 * Math.abs(Math.cos(left * 9)) : 1) * clamp(left * 5, 0, 1); u.hit.value = hit; u.t.value = time(); u.ex.value = 1 / LK.ex; } for (const d of made.values()) if (!used.has(d)) show(d, false); };
  return S;
}
