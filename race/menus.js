// Menus by controller and keyboard, and the clicks they make. Works on whichever screen is in front.
import { readPads, presses } from './pads.js';
const $ = i => document.getElementById(i);

// ---------------------------------------------------------------- clicks: short sounds made on the spot, nothing to download
export const sound = { on: true }; let ac, out;
function wake() { if (ac) { if (ac.state === 'suspended') ac.resume(); return true; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); return true; } catch { return false; } }
function tone(at, type, f0, f1, len, v) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
let hiss; function noise(at, f0, f1, len, v, q = 1.2) { if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, len * .2)); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(out); s.start(t, 0, len + .02); }
const PLAY = { // like the switches and paddles of a car
  move: () => { noise(0, 3400, 2600, .022, .30, 2); tone(0, 'triangle', 1500, 1100, .025, .10); },
  pick: () => { noise(0, 2600, 1500, .03, .55, 1.4); tone(0, 'triangle', 720, 420, .05, .34); noise(.045, 3600, 3000, .018, .26, 2); },
  back: () => { noise(0, 1500, 900, .035, .5, 1.3); tone(0, 'triangle', 430, 240, .07, .34); },
  go: () => { noise(0, 2400, 1300, .035, .6, 1.2); tone(0, 'triangle', 300, 150, .12, .5); noise(.03, 500, 2600, .34, .22, .8); tone(.03, 'sawtooth', 70, 190, .30, .07); }
};
export function click(k) { if (sound.on && wake()) PLAY[k]?.(); }
const kind = b => /^(fStart|fBattle|fGo|fRace|fTwo|fParty|pGo|go|next)$/.test(b.id) ? 'go' : /^(fBack|sBack|pBack|rpX|quit)$/.test(b.id) ? 'back' : 'pick'; let quiet = false;
addEventListener('click', e => { const b = e.target.closest?.('button,.hit,a'); if (b && !b.disabled && !quiet && !b.closest('#pads,.half') && b.id !== 'bReset' && b.id !== 'bCam' && !b.classList.contains('back')) click(kind(b)); }, true);

// ---------------------------------------------------------------- the button that is picked out
export const menus = { pad: null, join: () => false, two: () => false, driving: () => false, onKind() { } }; let sel = null, held = { d: '', t: 0 }, box = null;
const front = () => { for (const id of ['settings', 'front', 'rp', 'menu']) { const e = $(id); if (e && !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none') { const s = id === 'front' ? e.querySelector('section:not([hidden])') : e; if (s) return s; } } return null; };
const all = s => [...s.querySelectorAll('button,input,a')].filter(b => !b.disabled && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
const FIRST = ['#fStart', '#fList [aria-checked=true]', '#fRow:not([hidden]) .main', '#fPaint [aria-checked=true]', '#go', '#rpP'];
function mark(b, silent) { if (sel === b) return; sel?.classList.remove('sel'); sel = b; if (!b) return; b.classList.add('sel'); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); if (!silent) click('move'); if (b.getAttribute('role') === 'radio' && b.getAttribute('aria-checked') !== 'true') { quiet = true; b.click(); quiet = false; } }
function move(d) { // the nearest button that way, straight ahead before off to the side
  const L = all(box); if (!L.length) return; if (!sel || !L.includes(sel)) { start(); return; } if (sel.type === 'range' && (d === 'left' || d === 'right')) { sel.value = +sel.value + (d === 'left' ? -5 : 5); sel.dispatchEvent(new Event('input')); return; }
  const a = sel.getBoundingClientRect(), flat = d === 'left' || d === 'right', s = d === 'left' || d === 'up' ? -1 : 1; let best = null, m = 1e9;
  for (const b of L) { if (b === sel) continue; const r = b.getBoundingClientRect(), ahead = flat ? (s > 0 ? r.left - a.right : a.left - r.right) : (s > 0 ? r.top - a.bottom : a.top - r.bottom), off = flat ? Math.max(0, Math.max(r.top, a.top) - Math.min(r.bottom, a.bottom)) : Math.max(0, Math.max(r.left, a.left) - Math.min(r.right, a.right)), mid = flat ? Math.abs(r.top + r.bottom - a.top - a.bottom) / 2 : Math.abs(r.left + r.right - a.left - a.right) / 2; if (ahead < -6) continue; const c = Math.max(0, ahead) + off * (flat ? 6 : 2.2) + mid * .25; if (flat && off > 12) continue; if (c < m) { m = c; best = b; } }
  if (best) mark(best); else if (!flat) box.scrollBy?.(0, s * 80);
}
function start() { const L = all(box); let b = null; for (const q of FIRST) { b = box.querySelector(q); if (b && L.includes(b)) break; b = null; } mark(b || L[0] || null, true); }
function choose() { if (!sel || !all(box).includes(sel)) start(); if (!sel) return; if (sel.getAttribute('role') === 'radio') { const go = box.querySelector('#fGo') || box.querySelector('#fRow:not([hidden]) .main'); if (go) go.id === 'fGo' ? go.click() : mark(go); return; } sel.click(); }
function back() { for (const id of ['sBack', 'fBack', 'pBack', 'rpX']) { const b = $(id); if (b && box.contains(b) && b.getClientRects().length) { b.click(); return true; } } if (box.id === 'menu' && $('go').textContent === 'Resume') { $('go').click(); return true; } return false; }

const press = presses(); let live = false;
function poll(t) {
  requestAnimationFrame(poll); const L = readPads(menus.two()), s = menus.driving() ? null : front(); for (const p of L) if (p.used) { if (menus.pad?.kind !== p.kind || menus.pad.key !== p.key) { menus.pad = p; tips(); menus.onKind(); } menus.pad = p; }
  if (s !== box) { box = s; mark(null); live = false; if (box && menus.pad) start(); tips(); } if (!box || !L.length) return; if (!live) { press.sync(L); live = true; return; }
  let d = ''; for (const p of L) { const h = press.read(p); for (const k in p.dir) if (p.dir[k]) d = k; if (!p.used) continue; if (box.id === 'f-party') { if (menus.join(p, h)) { d = ''; continue; } } if (h.ok) choose(); else if (h.back) back(); else if (h.pause) { const b = box.querySelector('#go,#fStart,#fGo,#fRow .main'); if (b?.getClientRects().length) b.click(); } if (h.ok || h.back || h.pause) return; }
  if (!d) { held.d = ''; return; } if (d !== held.d) { held = { d, t: t + 380 }; move(d); } else if (t > held.t) { held.t = t + 110; move(d); }
}
function tips() { // which button does what, once a controller is in use
  const e = $('tips'), p = menus.pad; e.hidden = !p || !box || box.id === 'rp' || box.id === 'f-party'; if (e.hidden) return; e.dataset.at = box.id; e.replaceChildren(); for (const [k, w] of [[p.names.ok, 'Choose'], ...(box.querySelector('#fStart') ? [] : [[p.names.back, 'Back']])]) { const b = document.createElement('b'); b.textContent = k; e.append(b, w); }
}
menus.tips = tips;
addEventListener('keydown', e => { // arrows, Enter and Escape do the same
  const s = menus.driving() ? null : front(), d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.code]; if (!s || s.id === 'rp' || !d && !/^(Enter|NumpadEnter|Escape)$/.test(e.code)) return; if (s !== box) { box = s; sel = null; } e.preventDefault(); e.stopImmediatePropagation(); wake();
  if (d) move(d); else if (e.repeat) return; else if (e.code === 'Escape') back(); else { if (!sel && all(box).includes(document.activeElement)) sel = document.activeElement; choose(); } }, true);
addEventListener('gamepadconnected', () => { tips(); }); addEventListener('gamepaddisconnected', () => { if (!readPads().length) { menus.pad = null; mark(null); tips(); } });
addEventListener('pointerdown', () => { if (sel) { sel.classList.remove('sel'); sel = null; } wake(); }, true); requestAnimationFrame(poll);
