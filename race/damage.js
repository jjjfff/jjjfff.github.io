// Damage you can see: scratches, dirt, cracked glass and dead lamps, dents where a car was hit, and panels that work loose and hang crooked. Nothing ever comes off.
// Bodywork is bent once, when the hit happens, so an undamaged car and a damaged one cost the same to draw.
// Model space: x runs from the nose (-1) to the tail (3.5), y up, z to the driver's left.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const PANEL = { // where a loose panel hangs from, how hard a knock loosens it
  1: { at: [-.35, .45, 0], hang: 34 }, 2: { at: [2.75, .5, 0], hang: 34 }, 3: { at: [.6, .86, 0], hang: 50 }, 4: { at: [2.85, .97, 0], hang: 55 }, 5: { at: [.95, .9, .8], hang: 22 }, 6: { at: [.95, .9, -.8], hang: 22 } };

// ---------------------------------------------------------------- how damaged surfaces look
const NOISE = `varying float vHurt;varying vec3 vBody;uniform float uDirt,uChar;
float dh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float dn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+1.),f.x),f.y);}
float crack(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(dh(i+g),dh(i+g+7.7)),r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}`;
export function hurtable(m, kind, u = {}) {
  const old = m.onBeforeCompile, key = m.customProgramCacheKey?.(); u.uDirt ||= { value: 0 }; u.uChar ||= { value: 0 };
  m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.uniforms.uDirt = u.uDirt; s.uniforms.uChar = u.uChar;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hurt;varying float vHurt;varying vec3 vBody;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHurt=hurt;vBody=position*length(modelMatrix[0].xyz);');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE);
    if (kind === 'paint') f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float bare=0.,mud=0.,burnt=0.;if(vHurt>.01){float q=dn(vec2(vBody.x*5.+vBody.z*5.,vBody.y*170.))*.62+dn(vec2(vBody.x*31.+vBody.z*27.,vBody.y*48.))*.55;bare=smoothstep(1.02-vHurt*.8,1.10-vHurt*.8,q);
        float deep=smoothstep(1.12-vHurt*.62,1.2-vHurt*.62,q);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.26,.27,.27),bare*.85),vec3(.42,.42,.43),deep);}
      if(uDirt>.01){float q=dn(vBody.xy*9.+vBody.z*7.)*.6+dn(vBody.xz*37.+vBody.y*31.)*.4;float tail=smoothstep(1.2,2.1,vBody.z);mud=clamp(uDirt*1.5*max(smoothstep(.30,-.42,vBody.y),tail*smoothstep(.62,-.10,vBody.y)*.8)*(.25+q*1.3)*(1.+.25*tail),0.,.93);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.085,.055),mud);}
      if(uChar>.01){float q=dn(vBody.xz*3.1+vBody.y*2.3)*.6+dn(vBody.xz*13.+vBody.y*17.)*.4;burnt=uChar*smoothstep(.12,.50,q+.18);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.012,.011,.010),vec3(.10,.085,.075),smoothstep(.55,.85,q)),burnt);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(mix(roughnessFactor,.5,bare),.95,mud),.92,burnt);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=(1.-mud)*(1.-burnt);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=(1.-bare*.9)*(1.-mud)*(1.-burnt);\n#endif');
    if (kind === 'plain') f = f.replace('#include <alphamap_fragment>', `{float q=dn(vec2(vBody.x*6.+vBody.z*6.,vBody.y*150.))*.6+dn(vBody.xz*40.+vBody.y*37.)*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17),smoothstep(1.02-vHurt*.75,1.12-vHurt*.75,q)*.8*step(.01,vHurt));}\n#include <alphamap_fragment>`);
    if (kind === 'glass') f = f.replace('#include <roughnessmap_fragment>', `float ck=0.;if(vHurt>.06){vec2 p=vec2(vBody.x+vBody.y*.7,vBody.z+vBody.y*.45);float w=fwidth(p.x)+fwidth(p.y);vec2 b=p+.03*vec2(dn(p*40.),dn(p.yx*40.+3.));ck=max((1.-smoothstep(.0,.03+w*34.,crack(b*34.)))*.55*smoothstep(.25,.6,vHurt),(1.-smoothstep(.0,.022+w*11.,crack(b*11.)))*.8)*smoothstep(.06,.3,vHurt);ck=clamp(ck+.10*smoothstep(.3,.8,vHurt),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.46,.47),ck);diffuseColor.a=max(diffuseColor.a,ck*.85);}\n#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,ck);`);
    if (kind === 'lamp') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float k=smoothstep(.28,.5,vHurt);totalEmissiveRadiance*=1.-k;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),k*.8);}');
    s.fragmentShader = f; };
  m.customProgramCacheKey = () => 'hurt' + kind + (key || ''); return u;
}

// ---------------------------------------------------------------- bending it
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
function crumple(x, y, z) { // smooth lumps about a hand's width across
  x *= 8.5; y *= 8.5; z *= 8.5; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k); let v = 0;
  for (let q = 0; q < 8; q++) { const X = q & 1, Y = q >> 1 & 1, Z = q >> 2; v += hash(i + X, j + Y, k + Z) * (X ? a : 1 - a) * (Y ? b : 1 - b) * (Z ? c : 1 - c); } return v; }

export function makeDamage({ table }) {
  const D = { cars: [], on: true };
  const kinds = k => { const r = table[k], n = r.reduce((a, x, i) => i & 1 ? a + x : a, 0), o = new Uint8Array(n); for (let i = 0, p = 0; i < r.length; i += 2) { o.fill(r[i], p, p + r[i + 1]); p += r[i + 1]; } return o; };
  const cache = new Map(), split = (geo, key) => { let s = cache.get(geo); if (s || !table[key]) return s; const k = kinds(key), I = geo.index.array, n = [0, 0, 0, 0, 0, 0, 0]; for (const x of k) n[x] += 3; const part = n.map((c, i) => c ? new I.constructor(c) : null), p = [0, 0, 0, 0, 0, 0, 0]; for (let t = 0; t < k.length; t++) { const q = k[t], o = p[q]; part[q][o] = I[t * 3]; part[q][o + 1] = I[t * 3 + 1]; part[q][o + 2] = I[t * 3 + 2]; p[q] += 3; } cache.set(geo, s = part); return s; };

  // the darkness behind the gaps round a panel that has worked loose
  const dark = new T.MeshStandardMaterial({ name: 'gd', color: '#101214', roughness: .85 }), box = (x, y, z, w, h, d) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return [g, dark]; };
  const GUTS = { 1: [box(-.36, .40, 0, .26, .32, .9)], 2: [box(2.92, .46, 0, .30, .38, .92)], 3: [box(-.1, .56, 0, 1.15, .02, 1.05)] };

  D.add = (car, model, meshes, o = {}) => { // meshes: [{ mesh, key, soft }], with each mesh's matrix already in model space
    const e = { car, model, meshes, u: o.u || {}, still: o.still, name: o.name, queue: [], t: 0 }; for (const m of meshes) { m.geo = m.mesh.geometry; m.mat0 = m.mesh.matrix.clone(); m.s = new T.Vector3().setFromMatrixScale(m.mat0).x; const p = m.mat0.elements; m.o = [p[12], p[13], p[14]]; }
    clean(e); D.cars.push(e); return e; };
  D.wear = e => { D.cars = [e, ...D.cars.filter(o => o.car !== e.car)]; clean(e); }; // the player has changed cars
  function clean(e) { for (const m of e.meshes) { if (m.mesh.geometry !== m.geo) { m.mesh.geometry.dispose(); m.mesh.geometry = m.geo; } m.bent = null; m.gone = 0; } for (const g of e.guts || []) e.model.remove(g); for (const k in e.loose || {}) e.loose[k].g.parent?.remove(e.loose[k].g); e.guts = []; e.loose = {}; e.strain = [0, 0, 0, 0, 0, 0, 0]; e.lamp = [0, 0, 0, 0]; e.knock = [0, 0, 0, 0]; e.car.broken = e.lamp; e.queue.length = 0; e.car.blows = []; e.u.uDirt && (e.u.uDirt.value = 0); e.u.uChar && (e.u.uChar.value = 0); e.total = 0; }
  const of = car => D.cars.find(e => e.car === car);
  D.char = (car, on) => { const e = of(car); if (!e) return; if (e.u.uChar) e.u.uChar.value = on ? 1 : 0; if (on) e.lamp.fill(1); }; // burnt out: black paint and no lights
  D.fix = car => { const e = of(car); if (e) clean(e); };
  D.apply = (car, b) => { const e = of(car); if (e && D.on) take(e, b); };
  D.repair = () => { for (const e of D.cars) clean(e); };

  const bendable = m => { if (m.bent) return m.bent; const g = m.geo, P = g.attributes.position, N = g.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Int16Array(n * 4), h = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { p[i * 3] = P.getX(i); p[i * 3 + 1] = P.getY(i); p[i * 3 + 2] = P.getZ(i); q[i * 4] = N.getX(i) * 32767; q[i * 4 + 1] = N.getY(i) * 32767; q[i * 4 + 2] = N.getZ(i) * 32767; }
    const G = new T.BufferGeometry(); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') G.setAttribute(k, g.attributes[k]); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(q, 4, true)); G.setAttribute('hurt', new T.BufferAttribute(h, 4, true)); G.setIndex(m.mesh.geometry.index); G.boundingSphere = g.boundingSphere; if (!G.boundingSphere) { g.computeBoundingSphere(); G.boundingSphere = g.boundingSphere; }
    m.mesh.geometry = G; return m.bent = { G, p, q, h, p0: p.slice() }; };

  // one knock: push the metal in around the point of contact, leave it lumpy, and scuff what was touched
  function dent(e, c, d, v, glass) {
    const most = Math.abs(d[2]) > .6 ? .03 : .17, depth = clamp((v - 2.5) * .014, 0, .20), R = glass ? .42 : clamp(.26 + v * .022, .26, .62), mark = glass ? .4 : clamp(.10 + v * .042, 0, .8), R2 = R * R, reach = R * 1.05;
    const amount = (x, y, z) => { const a = x - c[0], b = (y - c[1]) * .72, w = z - c[2], r = (a * a + b * b + w * w) / R2; return r >= 1 ? 0 : depth * (1 - r) * (1 - r) * (.45 + 1.0 * crumple(x, y, z)); };
    for (const m of e.meshes) { if (glass && m.soft !== .35) continue; const S = m.s, [ox, oy, oz] = m.o, bs = m.geo.boundingSphere || (m.geo.computeBoundingSphere(), m.geo.boundingSphere); if (Math.hypot(bs.center.x * S + ox - c[0], bs.center.y * S + oy - c[1], bs.center.z * S + oz - c[2]) > bs.radius * S + R * 1.4) continue;
      const B = bendable(m), { p, q, h, p0 } = B, n = p.length / 3, k = m.soft ?? 1; let lo = 1e9, hi = -1;
      for (let i = 0; i < n; i++) { const j = i * 3, x = p0[j] * S + ox, a = x - c[0]; if (a > reach || a < -reach) continue; const z = p0[j + 2] * S + oz, w = z - c[2]; if (w > reach || w < -reach) continue; const y = p0[j + 1] * S + oy, b = (y - c[1]) * .72, r = (a * a + b * b + w * w) / R2; if (r >= 1) continue;
        if (i < lo) lo = i; if (i > hi) hi = i; const f = 1 - r; h[i * 4] = Math.min(255, h[i * 4] + 255 * mark * f * (.55 + .45 * f)); if (!depth) continue;
        const A = amount(x, y, z) * k; if (A < 1e-4) continue; const dx = p[j] - p0[j], dy = p[j + 1] - p0[j + 1], dz = p[j + 2] - p0[j + 2], room = clamp(1 - Math.hypot(dx, dy, dz) * S / most, 0, 1), g = Math.min(A, most) * room / S; p[j] += d[0] * g; p[j + 1] += d[1] * g; p[j + 2] += d[2] * g;
        const E = .02, gx = (amount(x + E, y, z) * k - A) / E * room, gy = (amount(x, y + E, z) * k - A) / E * room, gz = (amount(x, y, z + E) * k - A) / E * room, l = i * 4; let nx = q[l] / 32767, ny = q[l + 1] / 32767, nz = q[l + 2] / 32767; const s = (d[0] * nx + d[1] * ny + d[2] * nz) / Math.max(.35, 1 + gx * d[0] + gy * d[1] + gz * d[2]); nx -= gx * s; ny -= gy * s; nz -= gz * s; const u = 32767 / (Math.hypot(nx, ny, nz) || 1); q[l] = nx * u; q[l + 1] = ny * u; q[l + 2] = nz * u; }
      if (hi >= 0) for (const [a, z] of [['position', 3], ['normal', 4], ['hurt', 4]]) { const t = B.G.attributes[a]; t.addUpdateRange(lo * z, (hi - lo + 1) * z); t.needsUpdate = true; } }
  }

  // the lamps: front left, front right, rear left, rear right. A hard knock close by, or enough scuffing, puts a lamp out for good, and then all of it goes dark: the glow, the flare and the light it throws
  const LAMP = /(LED white|Lamp bowl|Light bar red|(led|tail)\|\d)$/;
  function knockLamps(e, p, v) { const M = e.meshes.filter(m => LAMP.test(m.key)), dead = [0, 0, 0, 0], all = [0, 0, 0, 0], near = [9, 9, 9, 9];
    for (const m of M) { const P = m.geo.attributes.position, n = P.count, S = m.s, [ox, oy, oz] = m.o, h = m.bent?.h; m.lamp ||= Int8Array.from({ length: n }, (_, i) => (P.getX(i) * S + ox < 1 ? 0 : 2) + (P.getZ(i) * S + oz > 0 ? 0 : 1));
      for (let i = 0; i < n; i++) { const k = m.lamp[i]; near[k] = Math.min(near[k], Math.hypot(P.getX(i) * S + ox - p[0], (P.getY(i) * S + oy - p[1]) * .5, P.getZ(i) * S + oz - p[2])); all[k]++; if (h) dead[k] += clamp((h[i * 4] / 255 - .28) / .22, 0, 1); } }
    for (let k = 0; k < 4; k++) { if (!all[k] || e.lamp[k] >= 1) continue; e.knock[k] += Math.max(0, v - 3.5) * .08 * Math.max(0, 1 - near[k] / .75); if (e.knock[k] < .45 && dead[k] / all[k] < .6) continue; e.lamp[k] = 1;
      for (const m of M) { if (!m.lamp.includes(k)) continue; const B = bendable(m), t = B.G.attributes.hurt; m.lamp.forEach((q, i) => { if (q === k) B.h[i * 4] = 255; }); t.addUpdateRange(0, B.h.length); t.needsUpdate = true; } } }

  // ---- loose panels
  function loosen(e, k, side) { if (e.loose[k]) return e.loose[k]; const g = new T.Group(), P = PANEL[k], inner = new T.Group(); g.position.set(...P.at); inner.position.set(-P.at[0], -P.at[1], -P.at[2]); g.add(inner); let any = false;
    for (const m of e.meshes) { const s = split(m.geo, m.key); if (!s || !s[k]) continue; any = true; const B = bendable(m), G = new T.BufferGeometry(); for (const a in B.G.attributes) G.setAttribute(a, B.G.attributes[a]); G.setIndex(new T.BufferAttribute(s[k], 1)); G.boundingSphere = B.G.boundingSphere; const o = new T.Mesh(G, m.mesh.material); o.matrixAutoUpdate = false; o.matrix.copy(m.mat0); o.renderOrder = m.mesh.renderOrder; o.receiveShadow = m.mesh.receiveShadow; o.userData.lod = m.lod; o.visible = !m.lod; inner.add(o); m.gone |= 1 << k; let c = 0; s.forEach((a, i) => { if (a && !(m.gone >> i & 1)) c += a.length; }); const I = new (B.G.index.array.constructor)(c); let w = 0; s.forEach((a, i) => { if (a && !(m.gone >> i & 1)) { I.set(a, w); w += a.length; } }); B.G.setIndex(new T.BufferAttribute(I, 1)); }
    if (!any) return null; e.model.add(g); if (GUTS[k]) { const q = new T.Group(); for (const [a, m] of GUTS[k]) { const o = new T.Mesh(a, e.still ? e.still(m) : m); o.receiveShadow = true; q.add(o); } e.model.add(q); e.guts.push(q); }
    return e.loose[k] = { k, g, side: side || 1, t: 0, a: 0 }; }

  const model = (car, w) => { const b = car.toB(...w); return [b[2], b[1], -b[0]]; };
  D.hit = null; // called as (car, speed, part) when something breaks, for sound
  function take(e, b) { const [at, dir, v] = b, c = e.car, r = model(c, at), d = model(c, dir), l = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) d[k] /= l; const p = [r[0] + c.c.L * (1 - c.c.front) + d[0] * .06, clamp(r[1] + c.c.cg, .34, .72) + .03, r[2] + d[2] * .06]; if (b[3]) p[1] = .62; d[1] = 0;
    dent(e, p, d, v); knockLamps(e, p, v); e.total += Math.max(0, v - 2); if (v < 4) return; const s = v - 3.5, st = e.strain, front = p[0] < -.15, rear = p[0] > 2.6, sideways = Math.abs(d[2]) > .75;
    if (front && v > 13) dent(e, [.52 + Math.random() * .2, 1.02, clamp(p[2], -.4, .4) + (Math.random() - .5) * .3], [1, 0, 0], 2, true); // the shock reaches the windscreen
    if (front) { st[1] += s; st[3] += s * (Math.abs(d[0]) > .6 ? 1 : .35); } if (rear) { st[2] += s; st[4] += s * .8; } if (sideways && v > 3) { const m = p[2] > 0 ? 5 : 6; if (front || p[0] < 1.6) st[m] += s; }
    for (const k of [1, 2, 3, 4, 5, 6]) { if (e.loose[k]) { if (v > 7) { e.loose[k].bend = Math.min(1, (e.loose[k].bend || 0) + v * .02); D.hit?.(c, v, k); } } else if (st[k] > PANEL[k].hang && loosen(e, k, p[2] > 0 ? 1 : -1)) D.hit?.(c, v, k); }
  }
  D.step = dt => {
    let busy = false; for (const e of D.cars) { const c = e.car, B = c.blows; if (B?.length) { if (D.on) for (const b of B) { const same = e.queue.find(q => (q[0][0] - b[0][0]) ** 2 + (q[0][2] - b[0][2]) ** 2 < .2); if (!same) e.queue.push(b); else if (b[2] > same[2]) Object.assign(same, b); } B.length = 0; } e.t -= dt; if (e.queue.length && e.t <= 0 && !busy) { e.queue.sort((a, b) => b[2] - a[2]); for (const b of e.queue.splice(0, 3)) take(e, b); e.queue.length = 0; e.t = .1; busy = true; }
      if (D.on && e.u.uDirt) { let g = 0; for (const w of c.wh) if (w.contact && w.g.type > 1) g++; if (g && c.speed > 4) e.u.uDirt.value = Math.min(1, e.u.uDirt.value + dt * g * .035); }
      if (e.u.uDirt && c.speed > 4) { const wet = D.wet || 0, top = .34 + .42 * wet, d = e.u.uDirt; if (d.value < top) d.value = Math.min(top, d.value + dt * c.speed / 60 * (.0035 + .016 * wet)); } // road film, much faster in the wet
      for (const k in e.loose) { const l = e.loose[k], B = l.bend || 0; l.t += dt; const v = c.speed, j = Math.sin(l.t * 23) * .5 + Math.sin(l.t * 37 + 1) * .5, w = clamp(v / 40, 0, 1); if (+k === 3) { l.a += ((v > 8 ? .10 + w * .16 + j * .05 * w : .05) - l.a) * Math.min(1, dt * 9); l.g.rotation.z = -l.a; }
        else if (k < 3) { const s = l.side; l.a += (.085 + .06 * B + j * .018 * w - l.a) * Math.min(1, dt * 8); l.g.rotation.x = l.a * s; l.g.position.y = PANEL[k].at[1] - .035; l.g.rotation.z = (+k === 1 ? 1 : -1) * l.a * .35; l.g.rotation.y = l.a * .4 * s * (+k === 1 ? -1 : 1); } else if (+k === 4) l.g.rotation.z = .06 + .05 * B + j * .015 * w; else { l.g.rotation.x = (+k === 5 ? 1 : -1) * (.5 + j * .12 * w); } } }
  };
  D.lod = (e, l) => { for (const k in e.loose) for (const o of e.loose[k].g.children[0].children) o.visible = o.userData.lod === undefined || o.userData.lod === l; };
  D.prime = e => { for (const m of e.meshes) { split(m.geo, m.key); bendable(m); } };
  return D;
}
