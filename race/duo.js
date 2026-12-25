// Two players on one screen: the second player's controls, a camera for each, and a small display in each half.
import * as T from 'three';
import { steerFor } from './driver.js';
import { HALF } from './track.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, turn = a => ((a + 9.42478) % 6.28319) - 3.14159;
const KEYS = [{ l: ['KeyA'], r: ['KeyD'], up: ['KeyW'], dn: ['KeyS'], hand: ['Space'], gun: ['KeyF'] }, { l: ['ArrowLeft'], r: ['ArrowRight'], up: ['ArrowUp'], dn: ['ArrowDown'], hand: ['ControlRight', 'ShiftRight'], gun: ['Slash', 'Numpad0'] }];
const ARMS = '<div class="hp"><i></i></div><div class="ht"><i></i></div><div class="rs"><i></i><i></i><i></i><i></i></div>';
const SPAN = 62, IDLE = 6, BLEND = 2.2;

export function makeDuo({ crash, pack, trk, race, S, thumbs, tint, fmt, nth, say1, takeOver, rescue1, inp, tch, arms }) {
  const D = { on: false, live: false, cams: [0, 1].map(() => new T.PerspectiveCamera(55, 1, .2, 30000)), e: null, layout: 'side' }, el = document.createElement('div'); el.id = 'duo'; el.hidden = true;
  const mk = (tag, cls, up, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; up.append(e); return e; };
  // everything one player owns. The first player's controls feed the same record as in a one player race
  const P = [0, 1].map(n => { const box = mk('section', 'pane p' + (n + 1), el), who = mk('div', 'who', box), msg = mk('div', 'say', box), dial = mk('canvas', 'gauge', box), pads = mk('div', 'half', box);
    who.innerHTML = '<div class="nm"><i></i><b></b></div><div class="ps"><b>8</b><span>/8</span></div><div class="tm"><span></span><span></span></div><div class="gp"></div>';
    box.setAttribute('aria-label', 'Player ' + (n + 1)); mk('div', 'arms', who, ARMS); const reset = mk('button', 'back', box, '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/></svg>'); reset.setAttribute('aria-label', 'Put player ' + (n + 1) + ' back on the road'); reset.addEventListener('pointerdown', () => n ? D.rescue() : rescue1());
    const st = mk('div', 'st', pads, '<div class="tr"><span class="arw l"></span><span class="arw r"></span><u></u></div>'), pd = mk('div', 'pd', pads, '<div class="pedal bk"><i></i><b>Brake</b></div><div class="pedal gs"><i></i><b>Gas</b></div><div class="arm gn">Gun</div><div class="arm rk">Rocket</div>');
    return { n, box, who, msg, dial, g: dial.getContext('2d'), st, pd, cs: { yaw: 0, y: 0, d: 0, g: { i: 0 } }, snap: true, eye: { s: 1, e: 1 }, msgT: 0, i: n ? { x: 0, gas: 0, brake: 0, hand: 0, sx: 0, gasT: 0, brakeT: 0 } : inp, t: n ? { steer: null, ped: new Map() } : tch, k: '', best: 0, lap0: 0, lapN: 0, laps: [] }; });
  document.body.append(el); const p2 = P[1]; Object.assign(p2, { self: true, idle: 0, hand: 0, rev: 0 }); D.P = P;

  // ---------- touch. A half that is turned round for a player sitting opposite needs its touches turned round too
  const at = (p, e) => { const r = p.box.getBoundingClientRect(); return p.n && D.layout === 'face' ? [r.right - e.clientX, r.bottom - e.clientY] : [e.clientX - r.left, e.clientY - r.top]; };
  for (const p of P) { const tr = p.st.firstChild, home = () => { tr.style.left = '50%'; tr.style.top = 'auto'; tr.style.bottom = '18px'; }; home();
    p.st.addEventListener('pointerdown', e => { if (p.t.steer !== null) return; p.t.steer = e.pointerId; p.st.setPointerCapture(e.pointerId); p.ox = at(p, e)[0]; p.i.sx = 0; });
    p.st.addEventListener('pointermove', e => { if (e.pointerId !== p.t.steer) return; const d = at(p, e)[0] - p.ox; if (Math.abs(d) > SPAN * 1.25) p.ox += d - Math.sign(d) * SPAN * 1.25; p.i.sx = clamp(d / SPAN, -1, 1); });
    const pedal = (e, up) => { if (up) p.t.ped.delete(e.pointerId); else { const [x, y] = at(p, e), [b, g] = p.pd.children, ox = p.pd.offsetLeft, k = x > ox + (b.offsetLeft + b.offsetWidth + g.offsetLeft) / 2 ? g : b, foot = p.pd.offsetTop + k.offsetTop + k.offsetHeight, up = arms()?.on && y < foot - k.offsetHeight - 4 ? (k === g ? 'gun' : 'rocket') : ''; if (up === 'rocket' && p.t.ped.get(e.pointerId)?.[2] !== up) p.i.rocketT = 1; p.t.ped.set(e.pointerId, [k === g || !!up, clamp(.35 + (foot - y) / k.offsetHeight * .95, .35, 1), up]); } p.i.gasT = p.i.brakeT = p.i.gunT = 0; const stop = [...p.t.ped.values()].some(q => !q[0]); for (const [gas, v, up] of p.t.ped.values()) { if (up === 'gun') p.i.gunT = 1; if (up && stop) continue; gas ? p.i.gasT = Math.max(p.i.gasT, v) : p.i.brakeT = Math.max(p.i.brakeT, v); } };
    p.pd.addEventListener('pointerdown', e => { p.pd.setPointerCapture(e.pointerId); pedal(e); }); p.pd.addEventListener('pointermove', e => p.t.ped.has(e.pointerId) && pedal(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) { p.st.addEventListener(n, e => { if (e.pointerId === p.t.steer) { p.t.steer = null; p.i.sx = 0; } }); p.pd.addEventListener(n, e => pedal(e, 1)); } }

  // ---------- who is racing
  D.set = on => { D.on = on; const e = D.e = on ? pack.cars[0] : null; pack.two = e; pack.me.name = on ? 'Player 1' : 'You'; for (const c of pack.cars) { c.name = c === e ? 'Player 2' : c.name0; c.human = c === e; c.car.rate = c === e ? pack.me.car.rate : 360; } };
  for (const c of pack.cars) c.name0 = c.name;
  D.grid = () => { for (const p of P) { p.snap = true; p.laps = []; p.lap0 = 0; p.lapN = 0; p.over = false; p.pos = 0; p.msgT = 0; p.msg.classList.remove('on'); } Object.assign(p2, { self: true, idle: 0, hand: 0, rev: 0 }); Object.assign(p2.i, { x: 0, gas: 0, brake: 0, hand: 0 }); };
  D.say = (n, t, d = 2) => { const p = P[n]; p.msg.textContent = t; p.msg.classList.add('on'); p.msgT = d; };
  D.rescue = () => { const e = D.e; if (e?.boom) { if (e.boom < 3) crash().back(e); return; } if (!e || e.done || race.phase !== 'go') return; pack.put(e, e.car.cg.i, clamp(e.car.cg.lat, -2, 2), 6); p2.snap = true; };
  D.key = k => { if (k === 'KeyG') P[0].i.rocketT = 1; if (k === 'Quote' || k === 'Backslash' || k === 'NumpadDecimal') p2.i.rocketT = 1; if (k === 'Enter' || k === 'Backspace') D.rescue(); if (k === 'Period') D.e.car.shift(1); if (k === 'Comma') D.e.car.shift(-1); };
  D.held = (K, n, k) => KEYS[n][k].some(c => K[c]);
  D.clear = () => { p2.t.ped.clear(); p2.t.steer = null; p2.i.sx = p2.i.gasT = p2.i.brakeT = p2.i.gunT = p2.i.rocketT = 0; };

  // ---------- the second player's hands on the controls. Same rules as the first: the car drives itself until you touch something, and again if you leave it alone
  D.input = (dt, K, pad) => { const i = p2.i, e = D.e, c = e.car; let gas = i.gasT, brk = i.brakeT, hand = D.held(K, 1, 'hand') ? 1 : 0, x = null; if (D.held(K, 1, 'up')) gas = 1; if (D.held(K, 1, 'dn')) brk = 1;
    if (pad) { if (Math.abs(pad.x) > 0) x = pad.x; gas = Math.max(gas, pad.gas); brk = Math.max(brk, pad.brake); hand = Math.max(hand, pad.hand); const f = arms()?.on; if (f && pad.rocket) i.rocketT = 1; if (pad.up && !(f && pad.rocket)) c.shift(1); if (pad.dn && !(f && pad.gun > .5)) c.shift(-1); if (pad.reset) D.rescue(); }
    const thumb = p2.t.steer !== null, tgt = thumb ? Math.sign(i.sx) * Math.abs(i.sx) ** 1.35 : x !== null ? Math.sign(x) * Math.abs(x) ** 1.4 : (D.held(K, 1, 'r') ? 1 : 0) - (D.held(K, 1, 'l') ? 1 : 0), rate = thumb ? 11 : x !== null ? 9 : tgt === 0 || Math.sign(tgt) !== Math.sign(i.x) ? 5.5 : 2.6; i.x += clamp(tgt - i.x, -rate * dt, rate * dt);
    const used = gas > .1 || brk > .1 || hand > 0 || Math.abs(tgt) > .15 || thumb || p2.t.ped.size > 0;
    if (D.live && !e.done) { if (used) { if (p2.self) { p2.self = false; if (race.phase === 'go' && c.speed > 3) { p2.hand = BLEND; } } p2.idle = 0; } else if (race.phase === 'go' && !p2.self && (p2.idle += dt) > IDLE) { p2.self = true; p2.hand = 0; const g = c.cg; if (Math.abs(g.lat) > HALF + .5 || -c.m[2] * g.tx - c.m[8] * g.tz < .5) D.rescue(); } }
    if (p2.hand > 0) p2.hand -= dt * (used ? 3.5 : 1); i.gas += clamp(gas - i.gas, -9 * dt, 5.5 * dt); i.brake += clamp(brk - i.brake, -10 * dt, 6 * dt); i.hand = hand; i.gun = i.gunT || D.held(K, 1, 'gun') || pad?.gun > .5; };
  // called by the pack in place of a rival's own thinking. True while the car looks after itself
  pack.human = (e, dt, hold) => { const c = e.car, i = p2.i, q = c.in, a = S.aids, self = !D.live || p2.self || !!e.done; if (e.boom) { q.throttle = q.steer = 0; q.brake = .4; q.hand = 1; return false; }
    if (hold) { q.steer = self ? 0 : steerFor(c, i.x, 0); q.brake = q.hand = 1; q.throttle = self ? .3 : i.gas; return self; }
    c.as.auto = self || S.gearbox === 'Auto'; c.as.abs = c.as.tc = self || a !== 'Off'; c.as.esc = self || a === 'Full'; let gas = i.gas, brk = i.brake; const R = c.gear < 0;
    if (c.as.auto && !self) { if (!R && brk > .5 && gas < .05 && c.vf < .4) { if ((p2.rev += dt) > .35) { c.shift(-1); p2.rev = 0; } } else if (R && gas > .3 && c.vf > -1.5) c.shift(1); else p2.rev = 0; if (R) [gas, brk] = [brk * .6, gas]; }
    q.throttle = gas; q.brake = brk; q.hand = i.hand; q.steer = steerFor(c, i.x, (c.vf > 0 ? 1 : 0) * (a === 'Full' ? 1 : a === 'Sport' ? .85 : .6));
    if (self || p2.hand > 0) { if (!self) e.off = clamp(c.cg.lat - trk.line[trk.ix(c.cg.i + 8)], -2, 2); const f = pack.steer(e, dt, e.done ? .8 : .925, e.done ? 19 : self ? 99 : Math.max(12, c.speed)), w = self ? 1 : clamp(p2.hand, 0, 1); q.steer = lerp(q.steer, f.steer, w); q.throttle = lerp(q.throttle, f.throttle, w); q.brake = lerp(q.brake, f.brake, w); if (self) { q.hand = 0; if (R) c.shift(1); } }
    else c.tow = pack.me.car.tow = 0; return self; };
  // laps, places and the flag, for both players
  D.timing = () => { if (race.phase !== 'go') return; for (const p of P) { const e = p.n ? D.e : pack.me, n = Math.max(0, Math.floor(e.prog / trk.L)); if (p.over) continue;
      if (e.done) { p.laps.push(e.done - p.lap0); p.over = true; D.say(p.n, `Finished ${nth(e.pos)}, ${fmt(e.done)}`, 1e9); continue; }
      if (n > p.lapN) { const t = pack.t - p.lap0; p.laps.push(t); p.lap0 = pack.t; p.lapN = n; D.say(e === pack.me ? 0 : 1, 'Lap time ' + fmt(t) + (n === pack.laps - 1 ? ', last lap' : ''), 3); }
      if (e.pos !== p.pos) { if (p.pos && race.t > 4 && race.t - (p.posT || 0) > 2 && p.msgT <= 0) { p.posT = race.t; D.say(e === pack.me ? 0 : 1, nth(e.pos), 1.2); } p.pos = e.pos; } } return P[0].over && P[1].over; };

  // ---------- cameras
  D.start = (cam, aspect) => { D.live = true; for (const p of P) p.glide = { t: 1.7, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; el.hidden = false; document.body.classList.add('duo'); D.size(); void aspect; };
  D.stop = () => { if (!D.live && el.hidden) return; D.live = false; el.hidden = true; document.body.classList.remove('duo', 'duoside'); };
  const coarse = matchMedia('(pointer:coarse)').matches;
  D.size = () => { const w = innerWidth, h = innerHeight, tall = h > w; D.layout = coarse ? (tall ? 'face' : 'side') : tall || S.split === 'Top and bottom' ? 'stack' : 'side'; el.className = D.layout; document.body.classList.toggle('duoside', D.layout === 'side');
    const d = Math.min(devicePixelRatio || 1, 2); for (const p of P) { const s = p.dial.clientWidth || 96; p.dial.width = p.dial.height = s * d; p.ds = s * d / 100; p.k = ''; } };
  // the half of the picture each player gets, in real pixels, measured from the bottom left. The first player has the left or the lower half
  D.pane = (n, W, H) => { const s = D.layout === 'side', w = s ? W >> 1 : W, h = s ? H : H >> 1; return { id: n + 1, w, h, x: s && n ? W - w : 0, y: s ? 0 : D.layout === 'stack' ? (n ? 0 : H - h) : n ? H - h : 0, flip: D.layout === 'face' && n === 1 }; };
  const fw = new T.Vector3();
  D.look = (n, dt, t, low, back) => { const p = P[n], cam = D.cams[n], c = n ? D.e.car : pack.me.car, cs = p.cs, m = c.m, sp = c.speed, who = n ? D.e : pack.me, asp = cam.aspect, tall = clamp((1.25 - asp) / .7, 0, 1), snap = p.snap; if (D.e.jump && n) { D.e.jump = 0; p.snap = true; } if (who.boom) { crash().view(cam, who, dt); p.snap = true; return cam; } fw.set(-m[2], -m[5], -m[8]);
    const h = Math.atan2(fw.x, fw.z), vy = sp > 3 ? Math.atan2(c.v[0], c.v[2]) : h, dv = c.vf < -1 || back ? 0 : turn(vy - h), e = turn(h + clamp(dv, -1.1, 1.1) * .62 - cs.yaw); cs.yaw += snap ? e : e * (1 - Math.exp(-dt * 7.5));
    const acc = snap ? 0 : clamp(-c.acc[2] * .055, -.55, .5); cs.d += (acc - cs.d) * (1 - Math.exp(-dt * 4)); const r = (low ? 4.4 : 5.5) + tall * .9 + cs.d + sp * .008, yaw = cs.yaw + (back ? Math.PI : 0), up = (low ? .82 : 1.55) + tall * .3 + c.c.eye[low ? 1 : 0], x = c.p[0] - Math.sin(yaw) * r, z = c.p[2] - Math.cos(yaw) * r; if (snap) cs.g.i = c.cg.i; const g = trk.ground(x, z, cs.g), base = Math.max(c.p[1] - .47 + up, g.h + .45); cs.y += snap ? base - cs.y : (base - cs.y) * (1 - Math.exp(-dt * 10));
    cam.position.set(x, cs.y, z); if (sp > 25) { const k = (sp - 25) * .00022; cam.position.x += Math.sin(t * 47 + n) * k; cam.position.y += Math.sin(t * 61 + n) * k; } const hit = Math.max(c.hit, c.knock || 0); p.shake = Math.min(1.8, (p.shake || 0) * Math.exp(-dt * 5) + (hit > .8 && dt ? hit * .15 : 0)); if (p.shake > .01) { cam.position.y += Math.sin(t * 80) * p.shake * .07; cam.position.x += Math.sin(t * 93) * p.shake * .07; }
    const la = lerp(9, 6.5, tall); cam.up.set(0, 1, 0); cam.lookAt(c.p[0] + Math.sin(yaw) * la, c.p[1] + (low ? .48 : .55) + c.c.eye[2] - tall * .75 + fw.y * la * .75, c.p[2] + Math.cos(yaw) * la); let fov = lerp(lerp(50, 60, tall), lerp(66, 74, tall), clamp(sp / 75, 0, 1)); if (asp > 2.2) fov *= .8; p.snap = false;
    const G = p.glide; if (G) { G.t -= dt; if (G.t <= 0) p.glide = null; else { const k = clamp(G.t / 1.7, 0, 1), w = k * k * (3 - 2 * k); cam.position.lerp(G.p, w); cam.quaternion.slerp(G.q, w); fov = lerp(fov, G.f, w); } } if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return cam; };

  // ---------- each half's display
  D.hud = dt => { for (const p of P) { const e = p.n ? D.e : pack.me, o = p.n ? pack.me : D.e, c = e.car, g = p.g; if (p.msgT > 0 && (p.msgT -= dt) <= 0) p.msg.classList.remove('on'); const lead = (e.prog - o.prog) / Math.max(8, (e.prog > o.prog ? o : e).car.speed), gap = race.phase !== 'go' || e.done || o.done || Math.abs(e.prog - o.prog) < 3 ? '' : Math.abs(lead).toFixed(1) + (lead > 0 ? ' s ahead of ' : ' s behind ') + o.name, W = p.who.children, k = [e.pos, p.n, gap, tint(e), pack.laps, p.over].join();
      W[2].lastChild.textContent = fmt(e.done || Math.max(0, pack.t - (pack.laps > 1 ? p.lap0 : 0))); if (k !== p.k && (!p.kT || performance.now() - p.kT > 180 || p.k === '')) { p.k = k; p.kT = performance.now(); W[0].firstChild.style.background = tint(e); W[0].lastChild.textContent = e.name; W[1].firstChild.textContent = e.pos; W[2].firstChild.textContent = trk.open ? (Math.max(0, pack.goal() - Math.max(0, e.prog)) / 1000).toFixed(1) + ' km to go' : 'Lap ' + Math.min(pack.laps, Math.max(0, Math.floor(e.prog / trk.L)) + 1) + '/' + pack.laps; W[3].textContent = gap; }
      if (arms()?.on) D.arms(W[4], e);
      const X = c.c.dial, a0 = 2.4435, sw = 4.5379, ang = r => a0 + sw * r / X.max; g.setTransform(p.ds, 0, 0, p.ds, 0, 0); g.clearRect(0, 0, 100, 100); g.fillStyle = '#14171ab8'; g.beginPath(); g.arc(50, 50, 49, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffffff2e'; g.beginPath(); g.arc(50, 50, 43, a0, ang(X.max)); g.stroke(); g.strokeStyle = '#e0202b'; g.beginPath(); g.arc(50, 50, 43, ang(X.red), ang(X.max)); g.stroke(); g.strokeStyle = c.rpm > X.hot ? '#ff4a3d' : '#f6f5f1'; g.beginPath(); g.arc(50, 50, 43, a0, ang(clamp(c.rpm, 0, X.max))); g.stroke();
      g.fillStyle = '#f6f5f1'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '700 31px Saira,Arial,sans-serif'; g.fillText(Math.round(Math.abs(c.vf) * 3.6), 50, 57); g.font = '500 10px Saira,Arial,sans-serif'; g.fillText('km/h', 50, 69); g.font = '700 17px Saira,Arial,sans-serif'; g.fillText(c.gear < 0 ? 'R' : c.gear, 50, 90);
      if (thumbs()) { p.st.firstChild.lastChild.style.transform = `translateX(${(p.t.steer !== null ? p.i.sx : 0) * 48}px)`; p.pd.children[0].firstChild.style.height = p.i.brake * 100 + '%'; p.pd.children[1].firstChild.style.height = p.i.gas * 100 + '%'; } } };
  // health, the heat of the gun, and the rockets you carry. The one player display uses this too
  D.arms = (el, e) => { const [h, t, r] = el.children, hp = Math.max(0, Math.ceil(e.hp)), k = [hp, Math.round(e.heat * 25), e.hot, e.rk, e.safe > 0].join(); if (el.k === k) return; el.k = k; h.firstChild.style.width = hp + '%'; h.className = 'hp' + (e.safe > 0 ? ' safe' : hp <= 30 ? ' low' : hp <= 60 ? ' mid' : ''); t.firstChild.style.width = Math.round(e.heat * 25) * 4 + '%'; t.className = 'ht' + (e.hot ? ' hot' : ''); [...r.children].forEach((b, i) => { b.className = i < e.rk ? 'on' : ''; }); };
  void say1; void takeOver; return D;
}
