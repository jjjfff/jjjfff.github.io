// Battle mode: rockets to pick up from the road, health, wrecks, and cars that bash each other off the road.
// A car carries one rocket at a time, on its roof. One press fires it, and it finds its own way: along the road to the closest car in front, or for the leader to the closest car behind. Now and then it goes past.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { L as LK } from './look.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const FULL = 100; // health
const ROCKET = { hurt: 60, near: 6.5, speed: 85, life: 12, miss: [.35, .20], wide: 3.4 }; // speed: how much faster than the car that fired it. miss: how often it goes past, for whoever is first and for whoever is last. The places between get something between. wide: by how many metres
const EVERY = 240, BACK = 3, REACH = 1.6; // metres between the places on the road with a rocket on each side, seconds before one that was taken is there again, and how close to drive
const SAFE = 2.5; // seconds during which a car that has just come back cannot be hurt
// how the rivals fight: seconds between rockets and between bashes, from how far they fire, how much their hits hurt a player, how many of their rockets may be after one player at once
const FIGHT = { Club: { rocket: 16, bash: 9, far: 60, hurt: .32, many: 1 }, Pro: { rocket: 11, bash: 6, far: 90, hurt: .5, many: 1 }, Elite: { rocket: 8, bash: 4, far: 120, hurt: .62, many: 2 } };
const HARD = 2.2; // the closing speed, in metres a second, from which a touch counts as a bash

export function makeBattle({ scene, trk, pack, fire, audio, crash, note, ear, watching, onWreck, onHurt, onTake, onShot }) {
  const B = { on: false, crates: [] }, ME = pack.all, rockets = [], M = new T.Matrix4(), M2 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), ZERO = new T.Matrix4().makeScale(0, 0, 0), met = new Map();
  let live = false, clock = 0;
  const player = e => e === pack.me || !!e.human, at = (c, x, y, z) => { const w = c.toW(x, y, z); return [c.p[0] + w[0], c.p[1] + w[1], c.p[2] + w[2]]; }, fit = e => !e.boom && !e.out && !e.done;

  // ---------------------------------------------------------------- what it looks like
  const tint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
  const tube = (r, l, x, y, z, hex, n = 10, r2 = r) => tint(new T.CylinderGeometry(r2, r, l, n).rotateX(-Math.PI / 2).translate(x, y, z), hex), block = (w, h, d, x, y, z, hex) => tint(new T.BoxGeometry(w, h, d).translate(x, y, z), hex);
  const MOUNT = { low: [.80, .25], tall: [1.17, .35] }, mount = c => c.c.roof || (c.c.awd ? MOUNT.tall : MOUNT.low), BIG = 1.05, TIP = [0, .27, -.62]; // where the launcher stands on the roof, up and back from the centre of gravity, and where the rocket leaves it
  const foot = () => [tint(new T.CylinderGeometry(.20, .25, .07, 16).translate(0, .035, 0), '#1b1e21'), block(.10, .16, .14, 0, .13, 0, '#2b3035')];
  const launcher = mergeGeometries([...foot(), tube(.115, 1.0, 0, .27, .02, '#3d4738', 14), tube(.124, .06, 0, .27, -.46, '#c8a018', 14), tube(.124, .06, 0, .27, .48, '#c8a018', 14), tube(.09, .10, 0, .27, -.54, '#b3261e', 12, .02), block(.05, .10, .16, .14, .30, -.1, '#1b1e21')]);
  const metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35, envMapIntensity: 1 }); { metal.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=0.;'); }; metal.customProgramCacheKey = () => 'arms'; } // these keep pace with the camera, so the lens must not smear them
  const kit = new T.InstancedMesh(launcher, metal, 8); kit.castShadow = true; kit.frustumCulled = false; kit.visible = false; scene.add(kit);
  const NR = 12, NC = 10, shell = mergeGeometries([tube(.07, .55, 0, 0, 0, '#e9e6dc', 12), tube(.07, .2, 0, 0, -.375, '#d3201c', 12, .004), tube(.074, .05, 0, 0, -.22, '#d3201c', 12), tube(.05, .06, 0, 0, .30, '#22262a', 10), ...[0, 1].map(k => block(k ? .015 : .30, k ? .30 : .015, .14, 0, 0, .22, '#d3201c'))]);
  const paint = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .16 }), darts = new T.InstancedMesh(shell, paint, NR + NC); darts.frustumCulled = false; darts.castShadow = true; darts.visible = false; scene.add(darts);
  const soft = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };
  const quads = (n, corners, sizes) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(corners, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = Object.entries(sizes).map(([k, s]) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }); return [g, ...A]; };
  // the flame of a rocket: a streak that always faces you
  const NT = 16, [tg, ta, tb] = quads(NT, [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], { a: 4, b: 4 }); const streaks = new T.Mesh(tg, new T.ShaderMaterial({ ...soft, side: T.DoubleSide, uniforms: { ex: { value: 1 } }, vertexShader: 'attribute vec4 a,b;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(a.xyz,1.),e=modelViewMatrix*vec4(b.xyz,1.);vec2 d=e.xy/max(.1,-e.z)-p.xy/max(.1,-p.z);d=length(d)>1e-5?normalize(d):vec2(0.,1.);vec4 m=mix(p,e,position.x);m.xy+=vec2(-d.y,d.x)*position.y*max(b.w,.0042*-m.z);v=vec3(position.xy,a.w);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 v;uniform float ex;void main(){float s=1.-v.y*v.y,k=v.z*(1.-v.x)*smoothstep(0.,.06,v.x+.03)*s;gl_FragColor=vec4(mix(vec3(5.,1.5,.25),vec3(9.,6.5,3.),s*s)*k*ex,min(1.,k));}' })); streaks.frustumCulled = false; streaks.renderOrder = 7; streaks.visible = false; scene.add(streaks);
  // health above each rival, the mark on the car that your rocket would go for, and the glow round a rocket on the road
  const NM = 32, [mg, ma, mb] = quads(NM, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], { a: 4, b: 4 }); const marks = new T.Mesh(mg, new T.ShaderMaterial({ ...soft, uniforms: { ex: { value: 1 } }, vertexShader: 'attribute vec4 a,b;varying vec2 q;varying vec4 v;varying float k;void main(){q=position.xy;k=a.w;v=b;vec4 p=viewMatrix*vec4(a.xyz,1.);float z=max(.5,-p.z);vec2 s=k<.5?vec2(.70,.085)*max(1.,z*.045):k<1.5?vec2(z*.026):vec2(1.05);p.xy+=q*s;gl_Position=projectionMatrix*p;if(k>.5&&k<1.5)gl_Position.z=-.9*gl_Position.w;}',
    fragmentShader: 'varying vec2 q;varying vec4 v;varying float k;uniform float ex;void main(){vec3 c;float a;if(k<.5){float x=q.x*.5+.5;vec2 e=vec2(.97,.62);bool in_=abs(q.x)<e.x&&abs(q.y)<e.y;vec3 f=v.y>.5?vec3(.55,.85,1.):mix(vec3(1.,.06,.03),mix(vec3(1.,.62,.05),vec3(.15,.85,.25),smoothstep(.45,.8,v.x)),smoothstep(.15,.45,v.x));c=in_?(x<v.x?f:vec3(.05)):vec3(.01);a=(in_?.95:.75)*v.z;}else if(k<1.5){float r=length(q),w=fwidth(r)*1.3;a=smoothstep(w,0.,abs(r-.62)-.05)*step(.25,min(abs(q.x),abs(q.y)))+smoothstep(w,0.,r-.09);c=mix(vec3(1.),vec3(1.,.08,.04),v.x);a=min(1.,a)*v.z;}else{float r=length(q);a=pow(max(0.,1.-r),2.)*.5*v.z;c=vec3(1.,.55,.12)*1.6;}if(a<.01)discard;gl_FragColor=vec4(c*a*ex,k>1.5?a*.3:a);}' })); marks.frustumCulled = false; marks.renderOrder = 8; marks.visible = false; scene.add(marks);
  let warm = 3;

  // ---------------------------------------------------------------- health
  const flags = e => Object.assign(e, { hp: FULL, rk: 0, to: null, turn: 0, spent: 0, by: null, byT: 0, safe: 0, wallT: 0, sore: 0, rkRest: rnd(1, 5), bashT: rnd(4, 9), prey: null, preyT: 0 });
  B.reset = on => { B.on = on; rockets.length = 0; met.clear(); clock = 0; for (const e of ME) { flags(e); e.wrecks = e.lost = 0; } B.crates.length = 0; crash.all = on; if (!on) { B.hide(); return; }
    const end = trk.open ? trk.s1 - 120 : trk.s0 + trk.L - 60; let k = 0; for (let s = trk.s0 + 120; s < end; s += EVERY, k++) { const i = trk.ix(Math.round(s / trk.ds)); for (const x of [-1.7, 1.7]) B.crates.push({ p: trk.at(i, x, .75), i, off: 0, a: k + x }); } };
  B.hide = () => { for (const o of [kit, darts, streaks, marks]) o.visible = false; };
  B.back = e => { if (!B.on) return; e.hp = FULL; e.safe = SAFE; e.by = null; e.byT = 0; };
  function hurt(e, n, by) { if (!live || !fit(e) || e.safe > 0 || !(n > 0)) return; if (player(e) && by && !player(by)) n *= FIGHT[pack.level].hurt; else if (!player(e) && by && !player(by)) n *= .6; e.hp -= n; e.sore = 1; if (by && by !== e) { e.by = by; e.byT = 4; } onHurt(e, n); if (e.hp > 0) return;
    e.hp = 0; const w = e.byT > 0 ? e.by : null; e.lost++; if (w) w.wrecks++; crash.blow(e); onWreck(e, w); }
  // two cars touch. The one that drives into the other does the damage, and takes a little itself
  pack.onHit = (a, b, v, nx, nz, into) => { if (!B.on || !live || v < HARD || !fit(a) || !fit(b)) return; const key = ME.indexOf(a) * 8 + ME.indexOf(b); if (clock - (met.get(key) ?? -9) < .4) return; met.set(key, clock);
    const by = into ? a : b, to = into ? b : a, s = into ? 1 : -1, plain = !player(a) && !player(b), n = Math.min(60, (v - 1.2) * 6.5) * (plain ? .6 : 1); if (v > 3 && !(to.safe > 0)) { const c = to.car, k = Math.min(3.5, v * .4) * (player(to) || plain ? .5 : 1); c.v[0] += nx * s * k; c.v[2] += nz * s * k; c.o[1] += (Math.random() < .5 ? -1 : 1) * k * .4; } // the shove that puts them into the wall
    hurt(to, n, by); hurt(by, n * .2, to); };

  // ---------------------------------------------------------------- rockets
  const tip = e => { const c = e.car, [y, z] = mount(c), t = TIP.map(v => v * BIG), C = Math.cos(e.turn), S = Math.sin(e.turn); return at(c, -t[2] * S, y + t[1], z + t[2] * C); };
  const gap = (e, o) => trk.wrap(o.car.cg.s - e.car.cg.s), byPlace = (e, [first, last]) => first + (last - first) * clamp(((e.pos || 1) - 1) / (ME.length - 1), 0, 1); // how far o is ahead of e along the road. And the further back you are, the more you are helped
  // the car a rocket fired now would go for: the closest in front, or for the leader the closest behind. If there is nobody that way, the closest the other way
  const lead = e => !ME.some(o => o !== e && !o.done && !o.out && o.prog > e.prog);
  function target(e) { const way = lead(e) ? -1 : 1; let best = null, far = 1e9; for (const o of ME) { if (o === e || !fit(o) || o.safe > 0) continue; const g = gap(e, o) * way, d = g > 0 ? g : 1e5 - g; if (d < far) { far = d; best = o; } } return best; }
  B.target = target;
  const spot = (s, lat) => { const f = s / trk.ds, i = Math.floor(f), t = f - i, a = trk.at(trk.ix(i), lat, .7), b = trk.at(trk.ix(i + 1), lat, .7); return a.map((v, k) => v + (b[k] - v) * t); }; // a point on the road
  // it flies along the road, so bends and walls are no trouble. miss: 0, or the side on which it goes past
  function launch(e, to, miss) { const c = e.car, way = gap(e, to) < 0 ? -1 : 1; e.turn = way < 0 ? Math.PI : 0; const p = tip(e), g = c.cg, s = g.s, lat = clamp(g.lat, -5, 5), o = spot(s, lat), d = [g.tx * way, g.tz * way]; rockets.push({ p, off: p.map((v, k) => v - o[k]), s, lat, way, v0: c.v[0] * g.tx + c.v[2] * g.tz, u: 14, d, v: [d[0], 0, d[1]], t: 0, n: 0, g: { i: g.i }, e, to, miss, past: 0 }); if (rockets.length > NR) rockets.shift(); e.spent = .8;
    const [r, pan] = ear(p); audio.launch(r, pan); fire.puff({ p: [p[0] - d[0] * 1.3, p[1], p[2] - d[1] * 1.3], v: [c.v[0] * .6 - d[0] * 3, .8, c.v[2] * .6 - d[1] * 3], s0: .12, s1: .7, life: .45, a: .22, tone: .45, drag: 2 }); }
  B.launch = e => { if (!B.on || !live || !fit(e) || !e.rk) return false; const to = target(e); if (!to) return false; const miss = Math.random() < byPlace(e, ROCKET.miss) ? Math.random() < .5 ? -1 : 1 : 0; e.rk = 0; launch(e, to, miss); note('rkt', ME.indexOf(e), ME.indexOf(to), miss); return true; };
  // does the step from p to q pass through a car? pad is how much wider than its body the car counts as
  function through(p, q, skip, pad) { let best = null, bt = 2; for (const e of ME) { if (skip(e) || e.out === 3) continue; const c = e.car, dx = p[0] - c.p[0], dz = p[2] - c.p[2]; if (dx * dx + dz * dz > 400 || Math.abs(p[1] - c.p[1]) > 1.7) continue; const a = c.toB(dx, 0, dz), b = c.toB(q[0] - c.p[0], 0, q[2] - c.p[2]); let t0 = 0, t1 = 1; for (const [s, d, lo, hi] of [[a[0], b[0] - a[0], -.93 - pad, .93 + pad], [a[2], b[2] - a[2], c.c.body[0] - pad, c.c.body[1] + pad]]) { if (Math.abs(d) < 1e-6) { if (s < lo || s > hi) t0 = 2; continue; } const u = (lo - s) / d, w = (hi - s) / d; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } if (t0 <= t1 && t0 < bt) { bt = t0; best = e; } } return best && [best, bt]; }
  function burst(r, p, hit) { // the blast throws every car that is close
    if (live) for (const e of ME) { if (!fit(e)) continue; const c = e.car, dx = c.p[0] - p[0], dz = c.p[2] - p[2], d = Math.hypot(dx, dz), k = e === hit ? 1 : clamp(1.15 - d / ROCKET.near, 0, .7) * (e === r.e ? .4 : 1); if (k <= 0) continue; const s = e.safe > 0 ? 0 : k * (player(e) ? .55 : 1); c.v[0] += (dx / (d || 1) * 2.5 + r.d[0] * 2) * s; c.v[2] += (dz / (d || 1) * 2.5 + r.d[1] * 2) * s; c.v[1] += 2.4 * s; c.o[1] += rnd(1.2, 2.2) * (Math.random() < .5 ? -1 : 1) * s; c.blows?.push([[-dx * .3, 0, -dz * .3], [r.d[0], 0, r.d[1]], 9 * k]); hurt(e, ROCKET.hurt * k, r.e); }
    if (!hit?.boom) fire.boom(p, .5, hit ? hit.car.v : [0, 0, 0]); }
  function moveRockets(dt) { for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i], o = r.to; r.t += dt; r.u = Math.min(ROCKET.speed, r.u + 130 * dt); r.s += (r.v0 + r.way * r.u) * dt; if (!r.past && !fit(o)) r.lost = true; // it was wrecked by something else on the way
      const left = trk.wrap(o.car.cg.s - r.s) * r.way, goal = r.lost ? r.lat : clamp(o.car.cg.lat + (left < 45 ? r.miss * ROCKET.wide : 0), -9, 9); r.lat += (goal - r.lat) * (1 - Math.exp(-dt * 7)); r.off = r.off.map(v => v * Math.exp(-dt * 5)); if (left < -2) r.past += dt;
      const q = spot(r.s, r.lat).map((v, k) => v + r.off[k]); trk.ground(q[0], q[2], r.g); q[1] = Math.max(q[1], r.g.h + .5); const x = q[0] - r.p[0], y = q[1] - r.p[1], z = q[2] - r.p[2], l = Math.hypot(x, z); if (l > .05 && r.t > .15 && (r.v0 + r.way * r.u) * r.way > 3) { r.d = [x / l, z / l]; r.v = [x / l, clamp(y / l, -.5, .5), z / l]; }
      const hit = through(r.p, q, e => e === r.e || r.miss && e === o, .35);
      if ((r.n += dt) > .028 && r.t > .09) { r.n = 0; fire.puff({ p: r.p, v: [rnd(-.3, .3), rnd(.1, .5), rnd(-.3, .3)], s0: .10, s1: rnd(.45, .75), life: rnd(.5, .9), a: .42, tone: .42, heat: .5, cool: 9, drag: 1 }); }
      if (hit || r.past > .25 || r.t > ROCKET.life) { rockets.splice(i, 1); if (live && player(r.e)) onShot(r.e, hit?.[0] || o, !!hit); burst(r, hit ? r.p.map((v, k) => v + (q[k] - v) * hit[1]) : q, hit?.[0]); } else r.p = q; } }

  // ---------------------------------------------------------------- how a rival fights
  function fight(e, dt) { const F = FIGHT[pack.level]; e.rkRest -= dt; e.bashT -= dt; if (e.preyT > 0 && ((e.preyT -= dt) <= 0 || !fit(e.prey))) { e.prey = null; e.preyT = 0; } if (clock < 3 || !fit(e)) return;
    if (e.rk && e.rkRest <= 0 && e.to) { const o = e.to, g = Math.abs(gap(e, o)); if (g > 8 && g < F.far && !(player(o) && rockets.filter(r => r.to === o).length >= F.many)) { e.rkRest = F.rocket * rnd(.7, 1.5); B.launch(e); } }
    if (!e.prey && e.bashT <= 0 && e.car.speed > 12) for (const o of ME) { if (o === e || !fit(o) || o.safe > 0) continue; const g = trk.wrap(o.s - e.s), d = Math.abs(o.car.cg.lat - e.car.cg.lat); if (Math.abs(g) < 3 && d > 1.9 && d < 4.2) { e.prey = o; e.preyT = 1; e.bashT = F.bash * rnd(.7, 1.5); break; } } }

  // ---------------------------------------------------------------- every moment
  // now: the race is on. again: this is the replay, so rockets are only for show
  B.step = (dt, now, again) => { if (!B.on || !dt) return; live = now && !again; if (now) clock += dt;
    for (const e of ME) { e.sore = Math.max(0, e.sore - dt * 3); e.spent = Math.max(0, e.spent - dt); if (live) { e.safe = Math.max(0, e.safe - dt); e.byT -= dt; e.wallT -= dt; const v = e.car.crash || 0; if (v > 7 && e.wallT <= 0) { e.wallT = .5; hurt(e, Math.min(70, (v - 6) * 3.2), e.byT > 0 ? e.by : null); } e.to = e.rk && fit(e) ? target(e) : null; if (e.to) e.turn += ((gap(e, e.to) < 0 ? Math.PI : 0) - e.turn) * (1 - Math.exp(-dt * 6)); if (!player(e) || watching(e)) fight(e, dt); } }
    moveRockets(dt);
    for (const k of B.crates) { k.a += dt * 1.8; if (k.off > 0) { k.off -= dt; continue; } if (!live) continue; for (const e of ME) { if (!fit(e) || e.rk) continue; const c = e.car, z = c.c.body[0] * .5, x = c.p[0] + c.m[2] * z - k.p[0], y = c.p[2] + c.m[8] * z - k.p[2]; if (x * x + y * y < REACH * REACH && Math.abs(c.p[1] - k.p[1]) < 2) { e.rk = 1; e.turn = 0; note('arm', ME.indexOf(e)); k.off = BACK; if (player(e)) onTake(e); break; } } } };
  // the replay: rockets taken and fired, as they were noted
  B.play = (kind, k, a, now) => { const e = ME[k]; if (kind === 'arm') { e.rk = 1; e.turn = 0; } else { e.rk = 0; if (now) launch(e, ME[a[0]], a[1]); } };
  B.clear = () => { rockets.length = 0; for (const e of ME) { e.rk = 0; e.to = null; e.turn = e.spent = 0; } };

  const put = (o, i, p, dir, s) => { V.set(-dir[0], -dir[1], -dir[2]).normalize(); V2.set(0, 1, 0); M2.lookAt(V, new T.Vector3(), V2); Q.setFromRotationMatrix(M2); o.setMatrixAt(i, M.compose(V.set(...p), Q, V2.set(s, s, s))); };
  // own: the car this picture is seen from, or null in the film and the replay
  B.draw = (cam, own) => { if (warm > 0) { warm--; if (!B.on) { for (const o of [kit, darts]) { for (let i = 0; i < o.count; i++) o.setMatrixAt(i, ZERO); o.instanceMatrix.needsUpdate = true; o.visible = true; } for (const o of [streaks, marks]) { o.geometry.instanceCount = 1; o.visible = true; } if (!warm) B.hide(); return; } } if (!B.on) return; const cp = cam.position; let n = 0;
    for (const e of ME) { if (e.out === 3 || e.boom || !(e.rk || e.spent > 0)) continue; const c = e.car, [y, z] = mount(c); if (Math.hypot(c.p[0] - cp.x, c.p[2] - cp.z) > 220) continue; kit.setMatrixAt(n++, M.compose(V.set(...c.p), Q.set(...c.q), V2.set(1, 1, 1)).multiply(M2.makeRotationY(-e.turn).scale(V2.set(BIG, BIG, BIG)).setPosition(0, y, z))); } kit.count = n; kit.visible = n > 0; kit.instanceMatrix.needsUpdate = true;
    let d = 0, s = 0, m = 0; const line = (p, q, a, w) => { if (s >= NT) return; ta.array.set([p[0], p[1], p[2], a], s * 4); tb.array.set([q[0], q[1], q[2], w], s++ * 4); }, mark = (p, kind, a, b, z) => { if (m >= NM) return; ma.array.set([p[0], p[1], p[2], kind], m * 4); mb.array.set([a, b, z, 0], m++ * 4); };
    for (const r of rockets) { put(darts, d++, r.p, r.v || [r.d[0], 0, r.d[1]], 1); line([r.p[0] - r.d[0] * .3, r.p[1], r.p[2] - r.d[1] * .3], [r.p[0] - r.d[0] * 1.7, r.p[1], r.p[2] - r.d[1] * 1.7], 1, .11); }
    for (const k of B.crates.filter(k => !(k.off > 0)).map(k => [Math.hypot(k.p[0] - cp.x, k.p[2] - cp.z), k]).filter(q => q[0] < 260).sort((a, b) => a[0] - b[0]).slice(0, NC)) { const p = k[1].p.slice(), a = k[1].a; p[1] += Math.sin(a * 1.3) * .08; put(darts, d++, p, [Math.sin(a), .55, Math.cos(a)], 1.9); mark(k[1].p, 2, 0, 0, clamp((260 - k[0]) / 60, 0, 1)); }
    darts.count = d; darts.visible = d > 0; darts.instanceMatrix.needsUpdate = true;
    tg.instanceCount = s; streaks.visible = s > 0; ta.needsUpdate = tb.needsUpdate = true; streaks.material.uniforms.ex.value = Math.max(.35, 1 / LK.ex);
    if (own) for (const e of ME) { if (e === own || !fit(e)) continue; const c = e.car, l = Math.hypot(c.p[0] - cp.x, c.p[2] - cp.z); if (l > 130) continue; mark([c.p[0], c.p[1] + (c.c.awd ? 1.65 : 1.35), c.p[2]], 0, e.hp / FULL, e.safe > 0 ? 1 : 0, clamp((130 - l) / 30, 0, 1)); }
    if (own?.to && live) { const c = own.to.car; if (Math.hypot(c.p[0] - cp.x, c.p[2] - cp.z) < 400) mark([c.p[0], c.p[1] + .4, c.p[2]], 1, 1, 0, .85); }
    mg.instanceCount = m; marks.visible = m > 0; ma.needsUpdate = mb.needsUpdate = true; marks.material.uniforms.ex.value = 1 / LK.ex; };
  return B;
}
