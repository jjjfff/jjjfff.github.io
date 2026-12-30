// The phone as a controller: a steering slider, pedals that press harder the higher the thumb is, and a few buttons, sent to the laptop 40 to 60 times a second.
import { RTC, BEAT, LINK, QUIET, code, clamp, packInput } from './wire.js';
import { enter } from './relay.js';
const $ = i => document.getElementById(i), link = location.hash.slice(1).match(LINK), SPAN = 62; // px of thumb travel for full lock, as in the game
const phone = sessionStorage.phone ||= code(12), input = { steer: 0, gas: 0, brake: 0, hand: 0, y: 0, resets: 0, uses: 0 };
let relay = null, laptop = '', pc = null, dc = null, early = [], seq = 0, sent = 0, up = false, heard = 0, stopped = false;
const say = (big, small = '') => { $('big').textContent = big; $('small').textContent = small; };
const direct = () => dc?.readyState === 'open' && pc.connectionState === 'connected', linked = () => direct() || laptop && up;

// ---------- the relay: always connected, and used for the controls whenever there is no direct link
async function connect() {
  relay = await enter(link[2], +link[1], 'phone', phone, {
    open() { up = true; awake(); hi(); },
    close() { up = false; if (!direct()) lost('Can’t connect', 'Check that this phone is online. Trying again.'); },
    text(m) { heard = performance.now(); note(m); },
    bytes() { heard = performance.now(); },
  });
  setInterval(() => { // knock until the laptop answers, and again if it goes quiet
    if (stopped || !up || direct() || performance.now() - heard < (laptop ? QUIET : 800)) return; if (laptop) { laptop = ''; hang(); } if (performance.now() - heard > QUIET) lost('Can’t find the laptop', 'Keep the game open there, or scan the code again.'); hi();
  }, 800);
}
const tell = m => relay.text(m), hi = () => tell({ hi: true, seat: sessionStorage.seat });
function lost(big, small) { document.body.classList.remove('on'); say(big, small); }
function hang() { pc?.close(); pc = dc = null; }
async function note(m) {
  if (stopped) return; if (m.full) { stopped = true; hang(); relay.close(); lost('Every place is taken', 'Close the controller on another phone, then scan again.'); }
  else if (m.laptop) { // the laptop has come or answered. A new name means that its page was loaded again
    if (!('seat' in m)) { if (m.laptop !== laptop || !direct()) hi(); return; }
    const same = m.laptop === laptop, b = document.body; laptop = m.laptop; colour(m.colour); b.classList.add('on'); b.classList.toggle('battle', !!m.battle); aim(m.mode || ''); say('Player ' + (m.seat + 1), m.wait ? 'You are in the next race' : m.stage === 'join' ? 'Waiting for the race to start' : ''); sessionStorage.seat = m.seat; if (!same) { goes = 0; offer(); }
  } else try { if (m.answer && pc) { await pc.setRemoteDescription({ type: 'answer', sdp: m.answer }); for (const c of early) await pc.addIceCandidate(c); early = null; } else if (m.ice && pc) early ? early.push(m.ice) : await pc.addIceCandidate(m.ice); } catch (e) { console.warn('direct link', e); }
}
function colour(c) { if (!/^#[0-9a-f]{6}$/i.test(c)) return; const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), s = document.body.style; s.setProperty('--c', c); s.setProperty('--ink', r * .3 + g * .59 + b * .11 > 120 ? '#14171a' : '#f6f5f1'); } // the colour of your car

// ---------- the direct link, tried in the background. A lost message is never sent again, because the next one replaces it
let goes = 0;
async function offer() {
  hang(); goes++; const c = pc = new RTCPeerConnection(RTC), d = dc = c.createDataChannel('pad', { ordered: false, maxRetransmits: 0 }); early = [];
  d.onmessage = () => { heard = performance.now(); }; c.onicecandidate = e => { if (pc === c && e.candidate) tell({ ice: e.candidate }); };
  try { await c.setLocalDescription(); } catch (e) { if (pc === c) console.warn('direct link', e); return; } if (pc !== c) return; tell({ offer: c.localDescription.sdp }); // it may have been given up while it was getting ready
  setTimeout(() => { if (pc === c && !direct() && goes < 3) offer(); }, 9000);
}
const send = urgent => { // urgent: something going down or up. It goes at once, because a press has only the one moment to be felt
  if (!linked()) return; const now = performance.now(), d = direct(); if (!urgent && now - sent < (d ? 0 : BEAT.relay - 4)) return; sent = now; const b = packInput(seq = seq + 1 & 65535, input); d ? dc.send(b) : relay.bytes(b); };
setInterval(() => { if (performance.now() - sent > (direct() ? BEAT.direct : BEAT.relay) - 4) send(); }, 8);

// ---------- the controls
// In battle mode the button above the pedals uses the weapon you carry. While you aim, the thumb moves in every direction and the pedals become the trigger
let aiming = false, recentre = () => { };
function aim(mode) { const on = mode === 'aim', b = document.body; $('arm').firstChild.textContent = on ? 'Back to driving' : mode === 'gun' ? 'Use gun' : mode === 'rocket' ? 'Use rocket' : 'No weapon'; $('arm').className = 'top ' + mode; if (on === aiming) return; aiming = on; b.classList.toggle('aim', on); $('gas').lastChild.textContent = on ? 'Fire' : 'Gas'; recentre(); navigator.vibrate?.(on ? 30 : 15); }
const UPS = ['pointerup', 'pointercancel', 'lostpointercapture'];
{ const el = $('steer'); let id = null, from = 0;
  let fromY = 0, at = [0, 0]; const put = (x, y = 0) => { input.steer = x; input.y = y; $('thumb').style.transform = `translate(${x * SPAN}px,${aiming ? y * SPAN : 0}px)`; send(); }; recentre = () => { if (id !== null) { [from, fromY] = at; put(0); } };
  el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); at = [from, fromY] = [e.clientX, e.clientY]; put(0); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - from; if (Math.abs(d) > SPAN * 1.25) from += d - Math.sign(d) * SPAN * 1.25; const v = e.clientY - fromY; if (Math.abs(v) > SPAN * 1.25) fromY += v - Math.sign(v) * SPAN * 1.25; at = [e.clientX, e.clientY]; put(clamp((e.clientX - from) / SPAN, -1, 1), clamp((e.clientY - fromY) / SPAN, -1, 1)); });
  for (const n of UPS) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; put(0); } }); }
{ // pedals. A thumb can slide from one to the other. In battle mode the weapon button is above them, and a thumb on it still holds the gas down unless another is braking
  const feet = $('feet'), on = new Map(); let was = '';
  const place = e => { const b = $('brake').getBoundingClientRect(), g = $('gas').getBoundingClientRect(), gas = aiming || e.clientX > (b.right + g.left) / 2, over = e.clientY < g.top - 6, battle = document.body.classList.contains('battle'), k = !over ? (gas ? 'gas' : 'brake') : !battle ? 'hand' : 'arm';
    if (k === 'arm' && on.get(e.pointerId)?.[0] !== k) input.uses = input.uses + 1 & 15; on.set(e.pointerId, [k, clamp(.35 + (g.bottom - e.clientY) / g.height * .95, .35, 1)]); };
  const set = () => { const L = [...on.values()], most = k => Math.max(0, ...L.filter(q => q[0] === k).map(q => q[1])), has = k => L.some(q => q[0] === k); input.brake = most('brake'); input.gas = Math.max(most('gas'), !input.brake && !aiming && has('arm') ? 1 : 0); input.hand = has('hand') ? 1 : 0;
    for (const k of ['gas', 'brake']) $(k).firstChild.style.height = input[k] * 100 + '%'; for (const k of ['hand', 'arm']) $(k).classList.toggle('down', has(k)); const now = L.map(q => q[0]).join(); send(now !== was); was = now; };
  feet.addEventListener('pointerdown', e => { feet.setPointerCapture(e.pointerId); place(e); set(); }); feet.addEventListener('pointermove', e => { if (on.has(e.pointerId)) { place(e); set(); } });
  for (const n of UPS) feet.addEventListener(n, e => { if (on.delete(e.pointerId)) set(); }); }
$('reset').addEventListener('pointerdown', () => { input.resets = input.resets + 1 & 15; send(true); });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

// keep the screen from going dark while linked
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch { /* the phone may say no, for example on low battery */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') awake(); });
addEventListener('pagehide', () => { if (!stopped && laptop) tell({ bye: true }); stopped = true; hang(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
addEventListener('hashchange', () => location.reload());
if (link) connect(); else say('Scan the QR code', 'Open this page from the code on the laptop.');
window.__pad = { direct, input };
