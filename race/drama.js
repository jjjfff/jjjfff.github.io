// The spectacle: rivals whose engines let go, the helicopter's crash, flames from the exhausts, sparks off the barriers and brakes that glow.
// Nothing here touches how your own car drives.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);

export function makeDrama({ fire, sky, pack, rivals, audio, film, car, cam, lap, race, shake, say, playing, climb }) {
  const D = { plan: [] }, eye = [0, 0, 0], h = sky.heli;
  const at = (c, x, y, z) => { const w = c.toW(x, y, z); return [c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2]]; }, from = p => { const x = p[0] - cam.position.x, y = p[1] - cam.position.y, z = p[2] - cam.position.z, d = Math.hypot(x, y, z) || 1, e = cam.matrixWorld.elements; return [d, (x * e[0] + y * e[1] + z * e[2]) / d]; };
  fire.onBoom = (p, k) => { const [d, pan] = from(p); audio.boom(d, pan, k); const near = Math.hypot(p[0] - car.p[0], p[2] - car.p[2]), s = k ** .5 * 1.5 * clamp(1 - near / (75 * k ** .5), 0, 1); if (s > .05) { shake(s); if (playing() && !film.on) navigator.vibrate?.(Math.round(40 + 90 * Math.min(1, s))); } };
  D.reset = () => { fire.clear(); D.held = null; D.plan = []; D.last = -99; heat.fill(0); gears.clear(); };

  // ---- glowing brakes: a ring of light that shows through the spinning spokes, and the disc itself when the wheel turns slowly
  const heat = [0, 0, 0, 0], rm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float k;void main(){float r=length(v),a=smoothstep(.105,.135,r)*smoothstep(.190,.165,r);gl_FragColor=vec4(mix(vec3(1.,.09,.01),vec3(1.,.36,.07),k)*a*k*k*2.1,0.);}' });
  let rings, steel; const fitRings = blur => blur.discs.map((d, i) => { const m = rm.clone(), o = new T.Mesh(new T.RingGeometry(.10, .195, 40), m); o.position.copy(d.position); o.position.z += i % 2 ? .004 : -.004; o.position.z += (i % 2 ? -1 : 1) * .01; o.rotation.copy(d.rotation); o.renderOrder = 2; o.visible = false; d.parent.add(o); return o; });
  const fitSteel = parts => ['FL', 'FR', 'RL', 'RR'].map(k => { const o = parts['wheel' + k].children.find(q => q.material?.name === 'Brake steel'); if (!o) return null; o.material = o.material.clone(); o.material.emissive = new T.Color('#ff2a05'); o.material.emissiveIntensity = 0; return o.material; });

  fire.also = rings;

  // ---- exhausts
  const gears = new Map(), flame = (c, k) => { if (c.c.awd) return; /* a diesel does not spit flames */ for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const j = 2 + i * 2.6, w = c.toW((Math.random() - .5) * .8, .5, j); fire.puff({ p: at(c, s * .45, -.12, 2.0 + i * .07), v: [c.v[0] + w[0], c.v[1] + w[1], c.v[2] + w[2]], s0: .07 * k, s1: (.155 - i * .025) * k, life: rnd(.09, .16), heat: 1.7, cool: .75, a: .95, tone: .1, drag: 4, fade: .02, spin: 6 }); } fire.puff({ p: at(c, 0, -.05, 2.3), v: [c.v[0] * .5, c.v[1] + .4, c.v[2] * .5], s0: .2, s1: .8, life: .5, a: .16, tone: .35, drag: 2 }); };
  const exhaust = (c, d) => { const g = gears.get(c) || { gear: c.gear, thr: 0, pop: 0 }; gears.set(c, g); const up = c.gear > g.gear && c.gear > 1, r = c.rpm; if (up && g.rpm > 4600 && g.thr > .45) { const k = clamp((g.rpm - 3500) / 3200, .5, 1.15); flame(c, k); const [q, pan] = from(at(c, 0, 0, 2)); audio.pop(.7 * k * Math.min(1, 7 / q), pan); g.pop = 0; } else if (g.thr > .7 && c.in.throttle < .15 && r > 5200) g.pop = 3; // lifting off at high revs crackles too
    if (g.pop > 0 && Math.random() < .13) { g.pop--; flame(c, .5); const [q, pan] = from(at(c, 0, 0, 2)); audio.pop(.3 * Math.min(1, 7 / q), pan); } g.gear = c.gear; g.rpm = r; g.thr = c.in.throttle; };

  // ---- metal on metal
  const rub = (c, near, dt) => { const q = c.rub; c.rub = null; if (!q || !near) return; const p = q.slice(0, 3), v = c.v, f = Math.min(1, q[3] / 22); if (q[4]) { const n = 2 + Math.random() * 5 * f + (q[3] > 14 ? 2 : 0) | 0; fire.spark(p, v, n, 1 + .3 * f, [q[5], q[6]], dt); if (f > .35 && Math.random() < .12) fire.light(p, 2.6, .6 * f, .3); } else { if (Math.random() < .5) fire.spark(p, v, 1 + 2 * f | 0, .7, [q[5], q[6]], dt); if (Math.random() < .3) fire.puff({ p, v: [v[0] * .3 + q[5], .8, v[2] * .3 + q[6]], s0: .25, s1: 1.3, life: 1, a: .28 * f + .08, tone: .75, drag: 2 }); } };

  // ---- a rival's engine lets go in front of you
  const open = e => { for (let q = 0; q < 130; q += 6) if (pack.T.lineV[pack.T.ix(e.car.cg.i + Math.round(q / pack.T.ds))] < 23) return false; return true; }; // only where there is a clear view and room to get past
  const pick = () => { const L = pack.cars.filter(e => !e.out && !e.done && e.car.m[4] > .8 && e.car.speed > 17 && Math.abs(e.car.cg.lat) < 4).map(e => [e, e.prog - pack.me.prog]).filter(([e, g]) => g > 50 && g < 150 && open(e)).sort((a, b) => Math.abs(a[1] - 85) - Math.abs(b[1] - 85)); return L[0]?.[0]; };
  // Nothing calls this at the moment: add fractions of the race to D.plan in reset, such as [.15, .6], and a rival blows up there.
  D.blow = e => { pack.blow(e); D.held = fire.burn({ at: () => at(e.car, .1, .15, 1.75), k: .45, life: 1.3, smoke: 2.2 }); D.held.v = e.car.v; if (film.on && !lap.done) { film.look = { kind: 'chase', o: { len: 5.5 } }; film.next(); } };
  function bang(e) { const c = e.car, p = at(c, 0, .2, 1.6); const group = fire.boom(p, 1, c.v), b = fire.burn({ group, at: () => at(c, 0, .25, 1.65), k: .85, life: 34, smoke: 2.6 }); b.v = c.v; if (playing() && !film.on) say(e.name + ' is out', 1.8); }

  D.step = dt => {
    if (race.phase === 'go' && !lap.done && playing()) { const f = pack.me.prog / pack.goal(); if (D.plan.length && f > D.plan[0] && f < .86 && pack.t - D.last > 12 && !/rise|sweep|trouble|spin/.test(h.mode)) { const e = pick(); if (e) { D.plan.shift(); D.last = pack.t; D.blow(e); } } }
    if (pack.blast) { bang(pack.blast); pack.blast = null; }
    eye[0] = h.p[0]; eye[1] = h.p[2]; eye[2] = h.p[1] + 3; while (h.ev.length) { const q = h.ev.shift();
      if (q === 'smoke') { D.fall = fire.burn({ at: () => h.engine(), k: .7, flame: 0, life: 40, smoke: 6 }); D.fall.v = h.v; if (film.on && !lap.done) { film.look = { kind: 'vista', o: { to: eye, r: 9, h: .8, up: .3, len: 4.6 } }; film.next(); } } // the engine is failing: smoke, and no more than smoke until it comes down
      if (q === 'fall') { if (D.fall) D.fall.smoke = 10; if (film.on && !lap.done) { film.look = { kind: 'vista', o: { to: [h.site[0], h.site[2], h.site[1] + 14], r: 9, h: .9, up: .28, len: 5.0 } }; film.next(); D.back = 4.6; } }
      if (q === 'crash') { if (D.fall) D.fall.t = 1e9; const p = h.p.slice(); D.pyre = fire.boom([p[0], p[1] + .4, p[2]], 2.2, h.v); D.second = .75; fire.burn({ group: D.pyre, at: () => [p[0], p[1] + .5, p[2]], k: 1.7, life: 1e9, smoke: 1.7 }); }
      if (q === 'well' && D.fall) D.fall.t = 1e9; }
    if (D.second > 0 && (D.second -= dt) <= 0) { const p = h.p; fire.boom([p[0] + 1.5, p[1] + .6, p[2] - 1], 1.1, [0, 0, 0], true, D.pyre); }
    if (D.back > 0 && (D.back -= dt) <= 0 && film.on && !lap.done) { film.look = { kind: 'duel', o: { len: 4.5 } }; film.next(); }
    exhaust(car, 0); rub(car, true, dt); for (const r of rivals().list) { if (r.d < 90 && !r.e.out) exhaust(r.e.car, r.d); rub(r.e.car, r.d < 110, dt); }
    car.wh.forEach((w, i) => { const p = w.brk * Math.abs(w.w); heat[i] = clamp(heat[i] + (p / 640000 - heat[i] * (.10 + car.speed * .006)) * dt, 0, 1); });
    fire.step(dt, cam.position);
  };
  D.heat = heat;
  D.wear = w => { [rings, steel] = w.hot ||= [fitRings(w.blur), fitSteel(w.parts)]; }; // the player has changed cars
  D.draw = (dt, low) => { fire.low = low; car.wh.forEach((w, i) => { const k = clamp((heat[i] - .16) / .5, 0, 1), sp = clamp((Math.abs(w.w * w.R) - 5) / 12, 0, 1), o = rings[i]; o.visible = k > .02 && sp > .02; o.material.uniforms.k.value = k * Math.sqrt(sp); if (steel[i]) steel[i].emissiveIntensity = k * k * 5; }); cam.updateMatrixWorld(); fire.draw(cam); };
  return D;
}
