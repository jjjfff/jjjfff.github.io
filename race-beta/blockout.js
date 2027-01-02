// The new story of mission 1, blocked out on the road to try its timing and its order. Everything is a stand-in: boxes for lorries, barriers, sheep and pylons, a card for each cutscene, and the cars, Sam and the gunship that mission.js already has.
// The numbers and the places are those of the map of the story. You can't be wrecked, and a tap on the label goes to the next event. The times of a run are listed at the end.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const FIRST = 'Sport'; // what you drive until the crash
// at: where, in metres east and south of the inn. card: a cutscene, and how many seconds it is thought to take
export const EVENTS = [
  { n: 0, name: 'City burns, lights go out', card: 20, text: 'The city burns behind you. Its lights go out, block by block.' },
  { n: 1, name: 'Start driving' },
  { n: 2, name: 'Dead cars along the climb', at: [995, -100] },
  { n: 3, name: 'Roadblock at the inn, lorries wait', at: [0, 0] },
  { n: 4, name: 'Farmer overtakes', at: [-492, 74], live: 9 },
  { n: 5, name: 'Sheep in the fog', at: [-974, 169] },
  { n: 6, name: 'Crash: take the truck and the farmer', at: [-1460, 286], card: 15, text: 'You hit the farmer’s truck in the fog. Your car is finished. You take the wheel of the truck, and the farmer climbs in the back with a shotgun.' },
  { n: 7, name: 'Dodge the oncoming headlights', at: [-1942, 418] },
  { n: 8, name: 'Shotgun from the truck bed', at: [-2423, 566] },
  { n: 9, name: 'Apache: hide behind the lorries', at: [-2942, 730] },
  { n: 10, name: 'Laser dot and rockets', at: [-3693, 1016] },
  { n: 11, name: 'Lure the Apache into the pylons', at: [-4418, 1344] },
  { n: 12, name: 'Blackout in the village', at: [-5143, 1725], card: 12, text: 'Every light in the village goes out. Uh oh.' },
];
const FOG = { from: 420, to: -3500, ease: 300, thick: .0052 }; // where it lies, east to west
const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

export function makeBlockout({ scene, trk, pack, arms, fire, audio, ear, K, swap, snap }) {
  const me = pack.me, B = { self: 0, hidden: false, log: [], t: 0, hits: 0, events: EVENTS };
  // ---- where each event is on the road: the nearest point to its place on the map
  const near = ([x, z], from = 0) => { let b = 0, m = 1e9; for (let i = from; i < trk.n; i++) { const d = (trk.X[i] - x) ** 2 + (trk.Z[i] - z) ** 2; if (d < m) { m = d; b = i; } } return b * trk.ds; };
  for (const e of EVENTS) e.s = e.at ? near(e.at) : trk.s0 - 1 + e.n; const S = n => EVENTS[n].s;
  // ---- boxes that stand or move on the road. size: across, up, along. soft: gives way
  const boxes = [], geo = new T.BoxGeometry(1, 1, 1), mats = {}, mat = (c, glow = 0) => mats[c + glow] ||= new T.MeshStandardMaterial({ color: c, roughness: .8, emissive: c, emissiveIntensity: glow });
  function box(s, lat, size, colour, o = {}) { const m = new T.Mesh(geo, mat(colour, o.glow)); m.scale.set(...size); m.castShadow = true; scene.add(m); const b = { s, lat, s0: s, lat0: lat, size, m, yaw: 0, up: 0, v: 0, side: 0, ...o }; boxes.push(b); return b; }
  function lay(b) { const i = trk.ix(Math.round(b.s / trk.ds)), p = trk.at(i, b.lat, 0), g = { i }; trk.ground(p[0], p[2], g); b.p = [p[0], g.h + b.size[1] / 2 + b.up, p[2]]; b.a = Math.atan2(-trk.TX[i], -trk.TZ[i]) + b.yaw; b.m.position.set(...b.p); b.m.rotation.set(0, b.a, 0); b.m.visible = !b.off; }
  const lorry = (s, lat, o = {}) => { const k = { lorry: true, ...o }, b = box(s, lat, [2.5, 3.1, 9], '#8d9399', k); return b; };
  // 2: dead cars, between the real ones
  const dead = [[0, 1.9, .2, 2], [75, -2.3, .5], [150, 2.2, -.4, 3], [215, -1.5, 1.3], [290, 2.4, .1], [360, -2.2, -.3, 4], [440, 1.4, 1.1], [520, -2.4, .2, 5], [590, 2.1, -.5]];
  for (const [d, lat, yaw, car] of dead) if (!car) box(S(2) + d, lat, [1.8, 1.4, 4.3], '#4c4f55', { yaw, dodge: lat });
  // 3: two rows of barriers, each with a way through on the other side, and the lorries that wait behind them
  for (const [d, a, b, gap] of [[0, -4.4, .1, -1.5], [34, -.1, 4.4, 1.5]]) for (let l = a + .7; l < b; l += 1.5) box(S(3) + d, l, [1.4, 1, .6], '#d8572a', { dodge: gap, glow: .25 });
  const waits = [lorry(S(3) + 62, 5.6), lorry(S(3) + 78, -5.6)];
  // 5: four lots of sheep that cross the road as you come
  const sheep = []; for (const [d, q] of [[20, 1], [110, -1], [190, 1], [290, -1]]) for (let k = 0; k < 4; k++) sheep.push(box(S(5) + d + k * 2.1, q * (5.2 + k * 1.1), [.6, .9, 1.2], '#e9e6dc', { yaw: Math.PI / 2, soft: true, side: -q * 1.15, glow: .12 }));
  // 9: the lorries you hide behind
  const lorries = [lorry(S(9) + 150, -1.7, { road: true }), lorry(S(9) + 215, -1.7, { road: true })];
  // 11: the pylons, and the wires over the road
  const P = S(11); for (const q of [-1, 1]) for (const r of [24, 120]) { box(P, q * r, [2.2, 26, 2.2], '#5d6670', { far: true }); for (const u of [17, 23]) box(P, q * r, [9, .5, .8], '#5d6670', { far: true, up: u }); } for (const u of [16.6, 22.6]) for (const d of [-3.5, 3.5]) box(P + d, 0, [240, .1, .1], '#22262b', { far: true, up: u });

  // ---- what the screen says. This is only for the test
  const css = document.createElement('style'); css.textContent = '#ev{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;gap:.6em;align-items:center;max-width:34vw;padding:7px 12px;border:0;border-radius:8px;background:#0c1118d9;color:#fff;font:600 14px/1.25 inherit;font-family:inherit;text-align:left;pointer-events:auto;z-index:3}#ev b{color:#ffc46b;font-size:20px}#ev u{text-decoration:none;font-variant-numeric:tabular-nums;color:#cdd6e2}@media(orientation:portrait){#ev{top:150px;max-width:88vw;white-space:nowrap}}#evc{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;border:0;background:#05070a;color:#f2f1ec;font:500 clamp(18px,3.4vh,26px)/1.4 inherit;font-family:inherit;text-align:center}#evc[hidden],#ev[hidden]{display:none}#evc b{color:#ffc46b;font-weight:600}#evc p{margin:0;max-width:30em;text-wrap:balance}#evc small{color:#9aa4b2;font-size:15px}.blockout #time,.blockout #line,.blockout.film #ev{display:none!important}'; document.head.append(css); document.body.classList.add('blockout');
  const chip = document.createElement('button'); chip.id = 'ev'; chip.innerHTML = '<b></b><span></span><u></u>'; document.getElementById('hud').append(chip); chip.setAttribute('aria-label', 'Go to the next event'); chip.onclick = () => B.next();
  const card = document.createElement('button'); card.id = 'evc'; card.hidden = true; card.innerHTML = '<b></b><p></p><small></small>'; document.body.append(card); card.onclick = () => { left = Math.min(left, 0); skipped = true; };
  let at = -1, early = 0, left = 0, held = null, skipped = false, jumped = false, shown = '', ready = true;
  const show = () => { const e = EVENTS[Math.max(0, at)], k = e.n + clock(B.t) + e.name; if (k === shown) return; shown = k; chip.children[0].textContent = e.n; chip.children[1].textContent = e.name; chip.children[2].textContent = clock(B.t); };
  function begin(n) { const e = EVENTS[at = n]; B.log.push({ n, name: e.name, t: B.t, s: me.car.cg.s - trk.s0, jumped }); jumped = false; if (e.card) { held = e; left = e.card; skipped = false; card.hidden = false; card.children[0].textContent = `${e.n}. ${e.name}`; card.children[1].textContent = e.text; if (n === 6) { ready = false; swap().then(() => { ready = true; }); } } DO[n]?.(); show(); }
  // ---- what happens at each event
  const gone = k => { const e = pack.cars[k]; K.gone(e); e.parked = null; e.lane = 0; }, still = () => ({ throttle: 0, brake: 1, steer: 0, hand: 1 });
  function stand(k, s, lat, yaw, lit) { const e = pack.cars[k], i = trk.ix(Math.round(s / trk.ds)); e.out = e.boom = e.done = 0; e.leave = false; pack.put(e, i, lat, 0); e.car.place(trk.at(i, lat), Math.atan2(-trk.TX[i], -trk.TZ[i]) + yaw, i); e.prog = e.s - trk.s0; K.whole(e); e.parked = still; e.lane = 1; e.car.flash = lit ? 1 : 0; e.still = lat; }
  const DO = {
    1: () => { for (const [d, lat, yaw, car] of dead) if (car) stand(car, S(2) + d, lat, yaw); },
    4: () => { B.self = 21; live = EVENTS[4].live; const e = pack.cars[1]; gone(2); gone(3); gone(4); gone(5); K.come(e, 55); e.way = (e, g, v) => { const c = e.car; e.pass = g < 9 ? me : null; if (c.vf < 31 && c.wh.some(w => w.contact)) for (let k = 0; k < 3; k++) c.v[k] -= c.m[[2, 5, 8][k]] * 6 / 60; return [1.1, 32]; }; },
    5: () => { const e = pack.cars[1]; e.way = null; stand(1, S(6) + 14, -.6, 1.25, true); },
    7: () => { for (const [k, d] of [[4, 330], [5, 520], [0, 710]]) { K.oncoming(pack.cars[k], d, true); pack.cars[k].once = k > 0; } },
    8: () => { gone(4); gone(5); for (const [n, k] of [0, 2, 3].entries()) { const e = pack.cars[k]; e.hp = 100; if (k && e.out) e.late = .2 + n * 2.5; else if (e.out) K.come(e); } },
    9: () => { for (const e of pack.cars) { e.leave = true; e.late = 0; } for (const b of lorries) { b.v = 13; b.lat = -1.7; } arms.raid().hunt(K.ship, me, 1); K.rest(5); },
    10: () => { K.rockets(true); K.rest(1); for (const b of lorries) b.aside = true; },
    11: () => { K.rest(99); }, 12: () => { arms.raid().leave(); },
  };
  let live = 0, lure = false, down = false;
  B.reset = () => { at = -1; early = left = live = 0; held = null; card.hidden = true; B.self = 0; B.hidden = false; B.log = []; B.t = B.hits = 0; lure = down = false; jumped = false; if (B.truck) { B.truck = false; ready = false; swap(FIRST).then(() => { ready = true; }); } for (const e of pack.cars) { e.way = null; e.once = false; } for (const b of boxes) { b.s = b.s0; b.lat = b.lat0; b.off = b.aside = b.go = false; if (b.road) b.v = 0; lay(b); } };
  // a cutscene stops the game behind its card. True while it does
  B.hold = dt => { if (at < 0) { if ((early += dt) < .2) return false; begin(0); } if (!held) return false; B.t += skipped ? 0 : dt; left -= dt; card.children[2].textContent = ready ? `Cutscene, about ${held.card} seconds. ${Math.max(0, Math.ceil(left))} left. Tap to skip.` : 'Loading the truck'; if (left > 0 || !ready) return true; const e = held; if (skipped) { B.log.at(-1).cut = true; B.t = B.log.at(-1).t + e.card; } held = null; card.hidden = true;
    if (e.n === 0) begin(1); if (e.n === 6) { B.truck = true; gone(1); put(S(6) + 20, 9); } if (e.n === 12) { B.over = true; me.prog = pack.goal(); } return false; };
  function put(s, v) { const i = trk.ix(Math.round(s / trk.ds)); pack.put(me, i, -1.7, v); me.prog = me.s - trk.s0; me.off = -1.7 - trk.line[i]; if (me.car.gear < 1) me.car.shift(1); snap(); }
  B.next = () => { if (held) return; const n = Math.min(12, at + 1); jumped = true; B.self = live = 0; put(S(n) - (n === 3 ? 110 : 45), 20); };
  // ---- running into a box: three circles along the car against it
  function bump(b) { const c = me.car, sn = Math.sin(b.a), cs = Math.cos(b.a), hw = b.size[0] / 2, hl = b.size[2] / 2, R = .92; for (const u of [-1.5, 0, 1.5]) { const x = c.p[0] + c.m[2] * u - b.p[0], z = c.p[2] + c.m[8] * u - b.p[2], a = x * cs - z * sn, l = x * sn + z * cs, qa = clamp(a, -hw, hw), ql = clamp(l, -hl, hl); let da = a - qa, dl = l - ql, d = Math.hypot(da, dl); if (d >= R) continue; if (b.soft) { b.off = true; for (const k of [0, 2]) c.v[k] *= .8; B.hits++; audio.hit(4); return; }
      if (d < 1e-3) { if (hw - Math.abs(a) < hl - Math.abs(l)) { da = Math.sign(a) || 1; dl = 0; } else { dl = Math.sign(l) || 1; da = 0; } d = 1; } const na = da / d, nl = dl / d, nx = na * cs + nl * sn, nz = -na * sn + nl * cs, i = trk.ix(Math.round(b.s / trk.ds)), pen = R - Math.hypot(a - qa, l - ql); c.p[0] += nx * pen; c.p[2] += nz * pen; const v = (c.v[0] - trk.TX[i] * b.v) * nx + (c.v[2] - trk.TZ[i] * b.v) * nz; if (v < 0) { c.v[0] -= nx * v * 1.25; c.v[2] -= nz * v * 1.25; if (v < -2 && !(b.hit > B.t - .6)) { b.hit = B.t; B.hits++; audio.hit(Math.min(12, -v)); me.sore = 1; } } } }
  B.step = (dt, s) => { B.t += dt; me.hp = Math.max(me.hp, 45); const c = me.car; if (B.over) return;
    if (at < 12 && at > 0 && s > EVENTS[at + 1].s) begin(at + 1); if (held) { show(); return; }
    if (live > 0 && (live -= dt) <= 0) B.self = 0;
    const f = clamp((FOG.from - c.p[0]) / FOG.ease, 0, 1) * clamp((c.p[0] - FOG.to) / FOG.ease, 0, 1); scene.fog.density = .0003 * (FOG.thick / .0003) ** f;
    for (const e of pack.cars) if (e.lane && e.met && (e.cold = (e.cold || 0) + dt) > 1.5) { e.cold = 0; const k = pack.cars.indexOf(e); e.once ? gone(k) : K.come(e); } // it hit you: do not let the wreck hold up the test
    let d0 = 1e9, block = null; for (const b of boxes) { if (b.off || b.far) continue; const g = b.s - s; if (b.side && g < 130 && g > -5) b.go = true; if (b.side && b.go && Math.abs(b.lat - b.lat0) < 13) b.lat += b.side * dt * 1.6; if (b.v) { b.s += b.v * dt; if (b.aside) b.lat = Math.max(-5.4, b.lat - dt * 1.5); } if (b.v || b.go) lay(b); if (Math.abs(g) < 12) bump(b); const l = b.dodge ?? b.lat; if (!b.v && g > 2 && g < 75 && g < d0 && Math.abs(b.lat) < 4.5) { d0 = g; block = { lat: l }; } }
    for (const e of pack.cars) if (e.parked === still) { const g = e.car.cg.s - s; if (g > 2 && g < 75 && g < d0) { d0 = g; block = { lat: e.still }; } } B.block = block; // what whoever drives by itself steers round
    B.hidden = at === 9 && lorries.some(b => b.s - s > 4 && b.s - s < 24 && Math.abs(c.cg.lat - b.lat) < 1.7);
    chip.children[1].style.color = B.hidden ? '#7fe08a' : '';
    const raid = arms.raid(); if (at >= 10 && !lure && s > P - 330) { lure = true; K.rockets(false); raid.clear(); raid.hunt(K.ship, me, 1, { behind: true }); K.rest(99); } if (lure && !down && s > P + 30) { down = true; const p = raid.pos(); if (p) { fire.boom([...p], 2, [0, 0, 0], false); const [d, pan] = ear(p); audio.pop(1, pan); audio.hit(10); } raid.clear(); }
    show(); };
  B.rows = () => B.log.map((e, i) => [`${e.n}. ${e.name}`, clock(e.t), B.log[i + 1] ? `${Math.round(B.log[i + 1].t - e.t)} s to the next${B.log[i + 1].jumped ? ', skipped' : ''}` : '']);
  return B;
}
