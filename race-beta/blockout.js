// The new story of mission 1, blocked out on the road to try its timing and its order. Everything is a stand-in: boxes for lorries, barriers, sheep and pylons, a card for each cutscene, and the cars, Sam and the gunship that mission.js already has.
// The numbers and the places are those of the map of the story. You can't be wrecked, and a tap on the label goes to the next event. The times of a run are listed at the end.
import * as T from 'three';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, rnd = (a, b) => a + Math.random() * (b - a);
export const FIRST = 'Tor'; // what you drive until the crash. The story has an old car with a tape deck; this is the nearest there is, made slow
const PUB = [53.3499, -1.5644], ll = (a, b) => [(b - PUB[1]) * 66450, (PUB[0] - a) * 111300]; // metres east and south of the inn
const o = 'Older', y = 'Younger', f = 'Farmer', r = 'Friend (radio)';
// where: its place in the story's table. early: it begins this many metres before that. card: a cutscene behind a card, and the seconds it takes on top of what is said in it
// say: what is said, in order. A number is a pause, and a word alone is a thing that happens then (see CUE)
export const EVENTS = [
  { n: 0, name: 'City goes dark', card: 20, text: 'The city burns under an orange sky. Its lights go out, block by block, each with a low thud. The camera turns to one pair of headlights on the hill and settles behind them.' },
  { n: 1, name: 'Start driving', say: [1, [r, 'You out yet?'], [o, 'Just about. Top road, heading up.'], [r, 'Good. It’s all blacked out back there, but the village is still lit. Gates are shut, fence is live, floodlights are on. Long as we’ve got power, nothing’s getting in here.'], [y, 'Has he got food?'], [r, 'Supplies are coming up from town. Two lorries. Just get here.']] },
  { n: 2, name: 'Dead cars', where: ll(53.3506, -1.5490), say: [1, [y, 'Where is everyone?'], [o, 'Walking. It switched the cars off. All of them, same second.'], [y, 'Not ours.'], [o, 'Ours has a tape deck.']] },
  { n: 3, name: 'Roadblock at the inn', where: ll(...PUB), say: ['stop', ['Lorry driver', 'Can you shift ’em? I’ve got a village to feed!'], [y, 'There’s still dinners on the tables in there.'], [o, 'Don’t look at the pub. Look at the road.'], 'nudge', 'wake', ['Car satnav', 'Turn around when possible.'], [y, 'I thought they were dead.'], 'all', ['Every car', 'Turn around when possible.'], 'open', [y, 'Go. Go, go, go!'], 'through', [o, 'See? Fine.'], 'broken'] },
  { n: 4, name: 'Farmer overtakes', where: ll(53.3484, -1.5710), say: [[y, 'Can it go any faster?'], [o, 'It can go like this, or it can go on fire.'], 'horn', 'beside', [f, 'You want to get that looked at!'], [o, 'Know a garage?'], [f, 'Not any more!'], 'away'] },
  { n: 5, name: 'Sheep in the fog', where: ll(53.3470, -1.5790), say: [[y, 'Stop! Stop, stop... is that a sheep?'], [o, 'That’s all the sheep.'], [y, 'Fences are electric up here. No power, no fences.'], [o, 'Move! Go on! Shoo!'], [y, 'Did you just say “shoo”?'], 'clear', 'flash', 1, [y, 'That was the road.'], [o, 'That was where we’d have been.']] },
  { n: 6, name: 'Crash: take the truck', where: ll(53.3457, -1.5870), card: 6, text: 'A crumpled hatchback, nobody in it. The truck is dented but running. The farmer is on the verge.', say: [[f, 'There were no driver. I looked right at it. There were nobody in it.'], [o, 'Can you stand?'], [f, 'Can I heck.'], [y, 'Our car’s finished.'], [f, 'Then take mine. But I come with it.'], 2, [y, 'Is that loaded?'], [f, 'It’s for foxes.'], [y, 'That’s not a no.']] },
  { n: 7, name: 'Dodge the headlights', where: ll(53.3446, -1.5950), say: [[y, 'Lights. Someone’s coming.'], [o, 'Who’d be driving back to the city?']] },
  { n: 8, name: 'Shotgun', where: ll(53.3438, -1.6020), say: [[y, 'They’re turning round.'], [f, 'One of you want to come and use this? I can’t lift it.'], [y, 'Keep it steady. I’m going out the back window.'], [o, 'You’re what?'], 1.5, 'bed', [y, 'I’m in! I’m in the back!'], [f, 'That were my leg.'], [f, 'Two shots, then give it here. I’ll load.']] },
  { n: 9, name: 'Apache and the lorries', where: ll(53.3431, -1.6101), say: ['ditch', 1, [y, 'It’s the lorries from the pub. They made it.'], [f, 'Hush. Hear that?'], 'apache', 1.5, [o, 'Is that ours?'], 'fire', .8, [y, 'It’s not ours!'], [o, 'Get behind the lorry!'], 7, [y, 'It’s swinging round! Other side!'], [y, 'That’s the village’s food it’s shooting!'], [o, 'I know what it is!']] },
  { n: 10, name: 'Laser and rockets', where: ll(53.3415, -1.6200), say: [1.5, [y, 'What’s the red dot?'], [f, 'Don’t be where that is.']] },
  { n: 11, name: 'Lure it into the pylons', where: ll(53.3380, -1.6340), early: 420, say: [[f, 'Pylons. Lines hang low over the road here.'], [o, 'How low?'], [f, 'I’ve complained twice.'], [o, 'Come on, then. Follow me. Follow me...'], 'down', .6, [y, 'YES! Did you see that?']] },
  { n: 12, name: 'Blackout', where: ll(53.3340, -1.6450), say: ['slow', [r, 'I can see your headlights! You’ve done it, lads, you’re...'], 'dark', 2.5, [y, 'What did those cables go to?'], 2.5, [o, 'Uh oh.'], 1, 'end'] },
];
const SPEED = { old: 25, limp: 14, walk: 3 }; // the most the first car does, in metres a second: before the roadblock, after it, and among the sheep
const MOVED = { 5: 2950, 6: 3320, 7: 3720, 8: 4230, 11: 8870 }; // the retimed version: a shorter limp, more road for the shotgun, and the pylons 1 km nearer the village. Metres along the road
const spoken = t => .7 + t.length / 15; // how long a line takes to say, in seconds
const FOG = { from: -250, to: -4700, ease: 350, thick: .0062 }; // where it lies, east to west
// how the light changes along the road, by distance. 'out' is the same hour with every window and street lamp dark: only the village has power, and then it has not
const LIGHT = S => { const k = s => (s - S(1)) / (S(12) + 500 - S(1)); return [[0, 'duskout'], [k(S(2)), 'duskout'], [k(S(6)), 'nightmistout'], [k(S(11)), 'nightmistout'], [k(S(11) + 420), 'night'], [1, 'night']]; };
const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

export function makeBlockout({ scene, trk, pack, arms, fire, audio, ear, K, swap, snap, retimed }) {
  const me = pack.me, B = { self: 0, cap: 0, hold2: 99, turn: [[0, 'duskout'], [1, 'duskout']], hidden: false, log: [], t: 0, hits: 0, events: EVENTS };
  // ---- where each event is on the road: the nearest point to its place on the map
  const near = ([x, z]) => { let b = 0, m = 1e9; for (let i = 0; i < trk.n; i++) { const d = (trk.X[i] - x) ** 2 + (trk.Z[i] - z) ** 2; if (d < m) { m = d; b = i; } } return b * trk.ds; };
  for (const e of EVENTS) { e.at = retimed && MOVED[e.n] || (e.where ? near(e.where) : trk.s0 - 1 + e.n); e.s = e.at - (e.early || 0); e.talk = (e.say || []).reduce((a, q) => a + (typeof q === 'number' ? q : Array.isArray(q) ? spoken(q[1]) : 0), 0); } const S = n => EVENTS[n].at; B.turn = LIGHT(S);
  // ---- boxes that stand or move on the road. size: across, up, along. soft: gives way
  const boxes = [], geo = new T.BoxGeometry(1, 1, 1), mats = {}, mat = (c, glow = 0) => mats[c + glow] ||= new T.MeshStandardMaterial({ color: c, roughness: .8, emissive: c, emissiveIntensity: glow });
  function box(s, lat, size, colour, o = {}) { const m = new T.Mesh(geo, mat(colour, o.glow)); m.scale.set(...size); m.castShadow = true; scene.add(m); const b = { s, lat, s0: s, lat0: lat, size, m, off: false, yaw: 0, up: 0, v: 0, side: 0, ...o }; boxes.push(b); return b; }
  function lay(b) { const i = trk.ix(Math.round(b.s / trk.ds)), p = trk.at(i, b.lat, 0), g = { i }; trk.ground(p[0], p[2], g); b.p = [p[0], g.h + b.size[1] / 2 + b.up, p[2]]; b.a = Math.atan2(-trk.TX[i], -trk.TZ[i]) + b.yaw; b.m.position.set(...b.p); b.m.rotation.set(0, b.a, 0); b.m.visible = !b.off; }
  const lorry = lat => box(S(3) - 400, lat, [2.5, 3.1, 9], '#8d9399', { lorry: true, off: true, off0: true });
  // 2: dead cars, between the real ones. They get closer together towards the inn
  const dead = [[0, 2.4, .2, 1], [90, -2.9, .5], [180, 2.4, -.4, 2], [255, -2.6, .9], [330, 2.2, .1, 3], [400, -2.2, -.3], [465, 1.8, 1.1], [525, -2.3, .2, 4], [580, 2.0, -.5], [630, -1.9, .8], [680, 2.2, .2, 5], [730, -2.2, -.9]];
  for (const [d, lat, yaw, car] of dead) if (!car) box(S(2) + d, lat, [1.8, 1.4, 4.3], '#4c4f55', { yaw, dodge: lat });
  // 3: the jam. Solid until the talk is over, and then you can ram through it
  const jam = []; for (const [d, L] of [[46, [-4, -1.9, .2, 2.3, 4.4]], [52, [-3, -.8, 1.4, 3.6]]]) for (const lat of L) jam.push(box(S(3) + d, lat, [1.85, 1.4, 4.2], '#4c4f55', { yaw: rnd(-.3, .3), jam: true }));
  const lorries = [lorry(-1.7), lorry(-1.7)];
  // 5: the whole flock
  const sheep = []; for (let k = 0; k < 44; k++) sheep.push(box(S(5) + 34 + Math.floor(k / 4) * 4.4 + rnd(-1, 1), (k % 4 - 1.5) * 1.9 + rnd(-.5, .5), [.6, .9, 1.2], '#e9e6dc', { yaw: rnd(-3, 3), soft: true, glow: .1 }));
  const hatch = box(S(6) + 10, 2.4, [1.7, 1.3, 3.6], '#7c2f2a', { yaw: .9 }), farmer = new T.Mesh(geo, mat('#5b6b4a')); farmer.scale.set(.5, .35, 1.5); farmer.visible = false; scene.add(farmer);
  // 11: the pylons, and the wires over the road
  const P = S(11); for (const q of [-1, 1]) for (const r of [24, 120]) { box(P, q * r, [2.2, 26, 2.2], '#5d6670', { far: true }); for (const u of [17, 23]) box(P, q * r, [9, .5, .8], '#5d6670', { far: true, up: u }); } for (const u of [16.6, 22.6]) for (const d of [-3.5, 3.5]) box(P + d, 0, [240, .1, .1], '#22262b', { far: true, up: u });

  // ---- what the screen says. This is only for the test
  const css = document.createElement('style'); css.textContent = '#fade{position:fixed;inset:0;background:#000;z-index:25}#ev{position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;gap:.6em;align-items:center;max-width:34vw;padding:7px 12px;border:0;border-radius:8px;background:#0c1118d9;color:#fff;font:600 14px/1.25 inherit;font-family:inherit;text-align:left;pointer-events:auto;z-index:3}#ev b{color:#ffc46b;font-size:20px}#ev u{text-decoration:none;font-variant-numeric:tabular-nums;color:#cdd6e2}@media(orientation:portrait){#ev{top:150px;max-width:88vw;white-space:nowrap}}#evc{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;border:0;background:#05070a;color:#f2f1ec;font:500 clamp(18px,3.4vh,26px)/1.4 inherit;font-family:inherit;text-align:center}#evc[hidden],#ev[hidden]{display:none}#evc q{quotes:none;min-height:3.2em;display:flex;flex-direction:column;max-width:30em;text-wrap:balance}#evc q i{font-style:normal;color:#ffc46b;font-size:.8em}#evc b{color:#ffc46b;font-weight:600}#evc p{margin:0;max-width:30em;text-wrap:balance}#evc small{color:#9aa4b2;font-size:15px}.blockout #time,.blockout.film #ev{display:none!important}'; document.head.append(css); document.body.classList.add('blockout');
  const chip = document.createElement('button'); chip.id = 'ev'; chip.innerHTML = '<b></b><span></span><u></u>'; document.getElementById('hud').append(chip); chip.setAttribute('aria-label', 'Go to the next event'); chip.onclick = () => B.next();
  const card = document.createElement('button'); card.id = 'evc'; card.hidden = true; card.innerHTML = '<b></b><p></p><small></small><q></q>'; document.body.append(card); card.onclick = () => { left = Math.min(left, 0); skipped = true; };
  let at = -1, early = 0, left = 0, held = null, skipped = false, jumped = false, shown = '', ready = true;
  // ---- who says what. One line after the other; what an event still has to say when the next begins is said first, and counted as late
  const line = document.getElementById('line'); let queue = [], talk = 0, flags = {}, quiet = 0; const put0 = q => { const [w, t] = q || ['', '']; if (held) { card.children[3].innerHTML = '<i></i><span></span>'; card.children[3].children[0].textContent = w; card.children[3].children[1].textContent = t; } line.classList.toggle('on', !!q && !held); if (q) { line.firstElementChild.textContent = w; line.lastElementChild.textContent = t; } };
  const aside = (who, t) => { if (!flags[t] && !queue.length && talk <= .2) { flags[t] = 1; put0([who, t]); talk = spoken(t); } }; // said in the middle of things, if nobody is talking
  function speak(dt) { if (talk > 0 && (talk -= dt) <= 0) put0(null); while (talk <= 0 && queue.length) { const [q, n] = queue[0]; if (typeof q === 'number') { if ((quiet += dt) < q) return; quiet = 0; queue.shift(); } else if (typeof q === 'string') { if (CUE[q] && CUE[q]() === false) return; queue.shift(); } else { queue.shift(); put0(q); talk = spoken(q[1]); } const e = B.log.find(e => e.n === n); if (e) e.said = B.t + Math.max(0, talk); } }
  const show = () => { const e = EVENTS[Math.max(0, at)], k = e.n + clock(B.t) + e.name; if (k === shown) return; shown = k; chip.children[0].textContent = e.n; chip.children[1].textContent = e.name; chip.children[2].textContent = clock(B.t); };
  function begin(n) { const e = EVENTS[at = n]; B.log.push({ n, name: e.name, t: B.t, s: me.car.cg.s - trk.s0, jumped }); jumped = false; if (e.card) { held = e; left = e.card + e.talk; skipped = false; card.hidden = false; card.children[0].textContent = `${e.n}. ${e.name}`; card.children[1].textContent = e.text; if (n === 6) { ready = false; swap().then(() => { ready = true; }); } } for (const q of e.say || []) queue.push([q, n]); DO[n]?.(); show(); }
  // ---- what happens at each event
  const gone = k => { const e = pack.cars[k]; K.gone(e); e.parked = e.way = null; e.lane = 0; }, still = () => ({ throttle: 0, brake: 1, steer: 0, hand: 1 });
  function stand(k, s, lat, yaw, lit) { const e = pack.cars[k], i = trk.ix(Math.round(s / trk.ds)); e.out = e.boom = e.done = 0; e.leave = false; pack.put(e, i, lat, 0); e.car.place(trk.at(i, lat), Math.atan2(-trk.TX[i], -trk.TZ[i]) + yaw, i); e.prog = e.s - trk.s0; K.whole(e); e.parked = still; e.lane = 1; e.car.flash = lit ? 1 : 0; e.still = lat; }
  const limp = () => B.cap === SPEED.limp, bang = (b, k = 1.4) => { fire.boom([...b.p], k, [0, 0, 0], true); const [d, pan] = ear(b.p); audio.pop(Math.min(1, 14 / d), pan); audio.hit(Math.max(3, 11 - d * .05)); };
  const foes = [0, 2, 3], burn = b => { if (b.burnt || b.off) return; b.burnt = true; b.v = 9; b.aside = true; b.m.material = mat('#1a1614', 0); bang(b, 2); };
  const DO = {
    1: () => { B.cap = SPEED.old; for (const [d, lat, yaw, car] of dead) if (car) stand(car, S(2) + d, lat, yaw); },
    3: () => { for (const [k, b] of lorries.entries()) { b.off = false; b.s = me.car.cg.s - 60 - k * 14; b.lat = -1.7; b.follow = 13 + k * 12; b.top = 20; } },
    4: () => { for (const k of [2, 3, 4, 5]) gone(k); },
    5: () => { for (const b of lorries) { b.off = true; b.follow = 0; lay(b); } gone(1); stand(1, S(6) + 18, -.6, 1.25, true); },
    7: () => { foes.forEach((k, n) => { const e = pack.cars[k]; K.oncoming(e, [480, 690, 745][n], true); e.once = false; }); },
    9: () => { B.cap = 0; }, 10: () => { lorries.forEach(burn); if (!arms.ship()) arms.raid().hunt(K.ship, me, 1); K.rockets(true); K.rest(.5); },
    11: () => { K.rockets(false); const a = arms.raid(); a.clear(); a.hunt(K.ship, me, 1, { behind: true }); K.rest(99); },
  };
  // the things that happen between two lines. False: not yet
  const CUE = {
    stop: () => me.car.cg.s > S(3) + 62 || me.car.speed < 2 && jam[2].s - me.car.cg.s < 9, nudge: () => flags.nudged = true, wake: () => { jam[1].m.material = mat('#6a5a3a', .5); audio.beep(660, .3, .12); }, all: () => { for (const b of jam) b.m.material = mat('#6a5a3a', .5); audio.beep(660, .3, .2); audio.beep(440, .3, .2); },
    open: () => { B.open = true; }, through: () => me.car.cg.s > S(3) + 62, broken: () => { B.cap = SPEED.limp; audio.hit(6); for (const b of lorries) { b.top = 11; } },
    horn: () => { const e = pack.cars[1]; gone(1); K.come(e, 45); e.way = (e, g, v) => { const c = e.car, go = flags.away; e.pass = g < 9 ? me : null; if (c.vf < (go ? 30 : g < -4 ? 24 : 0) && c.wh.some(w => w.contact)) for (let k = 0; k < 3; k++) c.v[k] -= c.m[[2, 5, 8][k]] * 5 / 60; return [1.1, go ? 32 : g < -3 ? 26 : Math.max(3, v - g * .8)]; }; audio.honk(.8, .5, 0); },
    beside: () => { const e = pack.cars[1]; return e.out || e.prog - me.prog > -4; }, away: () => { flags.away = true; },
    clear: () => me.car.cg.s > S(5) + 76, flash: () => { const p = trk.at(trk.ix(Math.round((S(6) + 12) / trk.ds)), 0, 1); fire.boom([...p], 2, [0, 0, 0], true); flags.bang = 1; },
    bed: () => { K.bed(true); audio.hit(5); }, ditch: () => { for (const k of foes) { const e = pack.cars[k]; if (!e.out && !e.parked) pack.flat(e); else if (e.out < 2) gone(k); } for (const [k, b] of lorries.entries()) { b.off = b.burnt = b.aside = false; b.m.material = mat('#8d9399'); b.s = me.car.cg.s - 75 - k * 22; b.lat = 1.9; b.v = 31; b.pass = 16 + (1 - k) * 24; } },
    apache: () => { const a = arms.raid(); a.hunt(K.ship, me, 1); K.rest(99); }, fire: () => { K.rest(.1); B.fire = B.t; }, down: () => me.car.cg.s > S(11) + 32,
    slow: () => { B.self = 11; }, dark: () => { B.turn = [[0, 'nightout'], [1, 'nightout']]; audio.hit(8); }, end: () => { fade.hidden = false; B.over = true; me.prog = pack.goal(); },
  };
  const fade = document.createElement('div'); fade.id = 'fade'; fade.hidden = true; document.body.append(fade);
  let down = false;
  B.reset = () => { at = -1; early = left = talk = quiet = 0; queue = []; flags = {}; held = null; card.hidden = fade.hidden = true; put0(null); B.self = B.cap = B.fire = 0; B.open = B.over = false; B.hidden = false; B.log = []; B.t = B.hits = 0; down = jumped = false; farmer.visible = false; B.turn = LIGHT(S); K.bed(false); K.rockets(false); if (B.truck) { B.truck = false; ready = false; swap(FIRST).then(() => { ready = true; K.bed(false); }); } for (const e of pack.cars) { e.way = null; e.once = false; } for (const b of boxes) { b.s = b.s0; b.lat = b.lat0; b.off = !!b.off0; b.aside = b.burnt = false; b.v = b.follow = b.pass = 0; if (b.jam) b.m.material = mat('#4c4f55'); lay(b); } };
  // a cutscene stops the game behind its card. True while it does
  B.hold = dt => { if (at < 0) { if ((early += dt) < .2) return false; begin(0); } if (!held) return false; B.t += skipped ? 0 : dt; left -= dt; if (!skipped) speak(dt); card.children[2].textContent = ready ? `Cutscene, about ${Math.round(held.card + held.talk)} seconds. ${Math.max(0, Math.ceil(left))} left. Tap to skip.` : 'Loading the truck'; if (left > 0 || !ready) return true; const e = held; if (skipped) { B.log.at(-1).cut = true; B.t = B.log.at(-1).t + e.card + e.talk; queue = []; talk = 0; } put0(null); held = null; card.hidden = true;
    if (e.n === 0) begin(1); if (e.n === 6) { B.truck = true; B.cap = 0; gone(1); hatch.off = true; lay(hatch); farmer.visible = true; K.bed(false); put(S(6) + 20, 9); } return false; };
  function put(s, v) { const i = trk.ix(Math.round(s / trk.ds)); pack.put(me, i, -1.7, v); me.prog = me.s - trk.s0; me.off = -1.7 - trk.line[i]; if (me.car.gear < 1) me.car.shift(1); snap(); }
  B.next = () => { if (held || B.over) return; const n = Math.min(12, at + 1); jumped = true; B.self = 0; queue = []; talk = 0; put0(null); if (at >= 3 && at < 6) B.cap = SPEED.limp; if (at === 3) for (const b of jam) { b.off = true; lay(b); } if (at === 8) K.bed(true); put(EVENTS[n].s - 45, Math.min(20, B.cap || 20)); };
  // ---- running into a box: three circles along the car against it
  function bump(b) { const c = me.car, sn = Math.sin(b.a), cs = Math.cos(b.a), hw = b.size[0] / 2, hl = b.size[2] / 2, R = .92; for (const u of [-1.5, 0, 1.5]) { const x = c.p[0] + c.m[2] * u - b.p[0], z = c.p[2] + c.m[8] * u - b.p[2], a = x * cs - z * sn, l = x * sn + z * cs, qa = clamp(a, -hw, hw), ql = clamp(l, -hl, hl); let da = a - qa, dl = l - ql, d = Math.hypot(da, dl); if (d >= R) continue; if (b.jam && B.open) { b.off = true; lay(b); for (const k of [0, 2]) c.v[k] *= .86; fire.spark([...b.p], c.v, 20, 1.4); B.hits++; audio.hit(9); return; } if (b.soft) { b.off = true; for (const k of [0, 2]) c.v[k] *= .8; B.hits++; audio.hit(4); return; }
      if (d < 1e-3) { if (hw - Math.abs(a) < hl - Math.abs(l)) { da = Math.sign(a) || 1; dl = 0; } else { dl = Math.sign(l) || 1; da = 0; } d = 1; } const na = da / d, nl = dl / d, nx = na * cs + nl * sn, nz = -na * sn + nl * cs, i = trk.ix(Math.round(b.s / trk.ds)), pen = R - Math.hypot(a - qa, l - ql); c.p[0] += nx * pen; c.p[2] += nz * pen; const v = (c.v[0] - trk.TX[i] * b.v) * nx + (c.v[2] - trk.TZ[i] * b.v) * nz; if (v < 0) { c.v[0] -= nx * v * 1.25; c.v[2] -= nz * v * 1.25; if (v < -2 && !(b.hit > B.t - .6)) { b.hit = B.t; B.hits++; audio.hit(Math.min(12, -v)); me.sore = 1; } } } }
  B.step = (dt, s) => { B.t += dt; me.hp = Math.max(me.hp, 45); const c = me.car; if (B.over) return;
    if (at < 12 && at > 0 && s > EVENTS[at + 1].s) begin(at + 1); if (held) { show(); return; }
    speak(dt); if (limp() && Math.random() < dt * 14) { const p = c.toW(rnd(-.4, .4), .5, -1.8); fire.puff({ p: [0, 1, 2].map(k => c.p[k] + p[k]), v: [c.v[0] * .5, 1.4, c.v[2] * .5], s0: .3, s1: 1.6, life: 1.3, a: .35, tone: .7 }); }
    if (farmer.visible) { const p = c.toW(.35, .32, 1.7); farmer.position.set(c.p[0] + p[0], c.p[1] + p[1], c.p[2] + p[2]); farmer.quaternion.set(...c.q); }
    const f = clamp((FOG.from - c.p[0]) / FOG.ease, 0, 1) * clamp((c.p[0] - FOG.to) / FOG.ease, 0, 1); scene.fog.density = .00032 * (FOG.thick / .00032) ** f;
    for (const e of pack.cars) if (e.lane && e.met && (e.cold = (e.cold || 0) + dt) > 1.5) { e.cold = 0; const k = pack.cars.indexOf(e); e.once ? gone(k) : K.come(e); } // it hit you: do not let the wreck hold up the test
    let d0 = 1e9, block = null; for (const b of boxes) { if (b.off || b.far) continue; const g = b.s - s; let move = false; if (b.soft && Math.abs(g) < 13 && Math.abs(b.lat) < 6) { b.lat += (Math.sign(b.lat - c.cg.lat) || 1) * dt * 1.5; move = true; } // the sheep get out of the way, but no faster than they like
      if (b.follow) { b.v = clamp((s - b.follow - b.s) * .9, 0, b.top); } if (b.pass) { const g0 = g; if (b.v > 15 && g0 > b.pass) b.v = 14.5; if (g0 > 9) b.lat += clamp(-1.7 - b.lat, -dt * 1.6, dt * 1.6); } if (b.aside) { b.lat = Math.max(-6.5, b.lat - dt * 2.4); b.v = Math.max(0, b.v - dt * 4); }
      if (b.v) b.s += b.v * dt; if (b.v || move || b.follow) lay(b); if (Math.abs(g) < 12) bump(b); const l = b.dodge ?? b.lat; if (!b.v && g > 2 && g < 75 && g < d0 && Math.abs(b.lat) < 4.5 && !b.soft && !b.jam && !b.lorry) { d0 = g; block = { lat: l }; } }
    for (const e of pack.cars) if (e.parked === still) { const g = e.car.cg.s - s; if (g > 2 && g < 75 && g < d0) { d0 = g; block = { lat: e.still }; } } B.block = block; // what whoever drives by itself steers round
    B.hidden = at === 9 && lorries.some(b => !b.burnt && !b.off && b.s - s > 4 && b.s - s < 24 && Math.abs(c.cg.lat - b.lat) < 1.7);
    chip.children[1].style.color = B.hidden ? '#7fe08a' : '';
    // what only the computer at the wheel needs to know: when to hold back
    const flock = at === 5 && sheep.some(b => !b.off && b.s - s > -2 && b.s - s < 14 && Math.abs(b.lat - c.cg.lat) < 2.2), L = at === 9 && lorries.find(b => !b.burnt && b.v && b.s - s > 2 && b.s - s < 40); B.hold2 = flock ? SPEED.walk : L ? clamp(14.5 + (L.s - s - 14) * .5, 6, 24) : at === 9 ? 17 : 99;
    if (flags.bang && flags.bang < 9 && (flags.bang += dt) > 2) { flags.bang = 9; audio.hit(9); }
    if (at === 7) { const q = foes.map(k => pack.cars[k]); if (q[0].lane === 2) { if (!flags.hold) { flags.hold = 1; queue = []; talk = 0; aside(o, 'Nobody. Hold on!'); } } if (q[0].lane === 3 || !q[0].lane) aside(y, 'Two more!'); if (q[1].lane === 2) aside(y, 'Left! Left!'); if (q[2].lane === 3 || !q[2].lane) aside(f, 'Mind my paintwork!'); }
    if (at === 8 && me.wrecks > (flags.beat || 0)) { flags.beat = me.wrecks; flags['Got one!'] = 0; aside(y, 'Got one!'); } if (at === 8 && flags.beat) aside(o, 'Less talking, more foxes!');
    if (at === 9 && B.fire && s > (S(9) + S(10)) / 2 + 60) burn(lorries[1]); if (at === 9 && s > S(10) - 45) burn(lorries[0]);
    const raid = arms.raid(); if (at === 11 && !down && s > S(11) + 30) { down = true; const p = raid.pos(); if (p) { fire.boom([...p], 2, [0, 0, 0], false); const [d, pan] = ear(p); audio.pop(1, pan); audio.hit(10); } raid.clear(); }
    show(); };
  B.rows = () => B.log.map((e, i) => { const n = B.log[i + 1], late = n && e.said ? e.said - n.t : 0; return [`${e.n}. ${e.name}`, clock(e.t), n ? `${Math.round(n.t - e.t)} s to the next${n.jumped ? ', skipped' : ''}${late > 1 ? `. Still talking ${Math.round(late)} s into it` : ''}` : '']; });
  return B;
}
