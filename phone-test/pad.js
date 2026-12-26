// The phone: a steering slider and two pedals, sent to the laptop 60 times a second.
import { COLOURS, RTC, PING, BEAT, LINK, QUIET, code, clamp, packInput } from './shared.js?v=6';
import { enter } from './relay.js?v=6';
import { probe, words, allowed } from './probe.js?v=6';
const $ = i => document.getElementById(i), link = location.hash.slice(1).match(LINK), SPAN = 62; // px of thumb travel for full lock, as in the game
const phone = sessionStorage.phone ||= code(12), input = { steer: 0, gas: 0, brake: 0 };
let relay = null, laptop = '', pc = null, dc = null, early = [], seq = 0, sent = 0, up = false, heard = 0, stopped = false;
const say = (big, small = '') => { $('big').textContent = big; $('small').textContent = small; };
const direct = () => dc?.readyState === 'open' && pc.connectionState === 'connected', linked = () => direct() || laptop && up;

// ---------- the relay: always connected, and used for the controls whenever there is no direct link
async function connect() {
  relay = await enter(link[2], +link[1], 'phone', phone, {
    open() { up = true; awake(); hi(); },
    close() { up = false; if (!direct()) lost('Can’t connect', 'Check that this phone is online. Trying again.'); },
    text(m) { heard = performance.now(); note(m); },
    bytes(b) { heard = performance.now(); reply(b, b => relay.bytes(b)); },
  });
  setInterval(() => { // knock until the laptop answers, and again if it goes quiet
    if (stopped || !up || direct() || performance.now() - heard < (laptop ? QUIET : 800)) return; if (laptop) { laptop = ''; hang(); } if (performance.now() - heard > QUIET) lost('Can’t find the laptop', 'Keep the page with the QR code open, or scan the code again.'); hi();
  }, 800);
}
const tell = m => relay.text(m);
const hi = () => relay.text({ hi: true, seat: sessionStorage.seat });
const reply = (b, back) => { if (b[0] === PING) back(b); }; // straight back, so the laptop can time it
function lost(big, small) { document.body.className = ''; say(big, small); }
function hang() { pc?.close(); pc = dc = null; }
async function note(m) {
  if (stopped) return; if (m.full) { stopped = true; hang(); relay.close(); lost('All four places are taken', 'Close the controller on another phone, then scan again.'); }
  else if (m.laptop) { // the laptop has come or answered. A new name means that its page was loaded again
    if (!('seat' in m)) { if (m.laptop !== laptop || !direct()) hi(); return; }
    const same = m.laptop === laptop; laptop = m.laptop; document.body.style.setProperty('--c', COLOURS[m.seat]); document.body.className = 'on'; say('Player ' + (m.seat + 1)); sessionStorage.seat = m.seat; if (!same) { goes = 0; offer(); }
  } else try { if (m.answer && pc) { await pc.setRemoteDescription({ type: 'answer', sdp: m.answer }); for (const c of early) await pc.addIceCandidate(c); early = null; } else if (m.ice && pc) early ? early.push(m.ice) : await pc.addIceCandidate(m.ice); } catch (e) { console.warn('direct link', e); }
}

// ---------- the direct link, tried in the background. A lost message is never sent again, because the next one replaces it
let goes = 0;
async function offer() {
  hang(); goes++; const c = pc = new RTCPeerConnection(RTC), d = dc = c.createDataChannel('pad', { ordered: false, maxRetransmits: 0 }); early = []; d.binaryType = 'arraybuffer';
  d.onmessage = e => { heard = performance.now(); reply(new Uint8Array(e.data), b => d.send(b)); }; c.onicecandidate = e => { if (pc === c && e.candidate) tell({ ice: e.candidate }); };
  try { await c.setLocalDescription(); } catch (e) { if (pc === c) console.warn('direct link', e); return; } if (pc !== c) return; tell({ offer: c.localDescription.sdp }); // it may have been given up while it was getting ready
  setTimeout(async () => { if (pc !== c || direct()) return; try { tell({ tried: words(await probe(c), 'Phone', 'Laptop') + '\nAllowed: ' + await allowed() }); } catch { /* only for the readout */ } if (pc === c && !direct() && goes < 3) offer(); }, 9000);
}
const send = urgent => { // urgent: a pedal going down or up. It goes at once, because a press has only the one moment to be felt
  if (!linked()) return; const now = performance.now(), d = direct(); if (!urgent && now - sent < (d ? 0 : BEAT.relay - 4)) return; sent = now; const b = packInput(seq = seq + 1 & 65535, input); d ? dc.send(b) : relay.bytes(b); };
setInterval(() => { if (performance.now() - sent > (direct() ? BEAT.direct : BEAT.relay) - 4) send(); }, 8);

// ---------- the controls. A change is sent at once rather than waiting for the next beat
{ const el = $('steer'); let id = null, from = 0;
  const put = x => { input.steer = x; $('thumb').style.transform = `translateX(${x * SPAN}px)`; send(); };
  el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); from = e.clientX; put(0); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - from; if (Math.abs(d) > SPAN * 1.25) from += d - Math.sign(d) * SPAN * 1.25; put(clamp((e.clientX - from) / SPAN, -1, 1)); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; put(0); } }); }
for (const k of ['gas', 'brake']) { const el = $(k), down = new Set(), set = () => { input[k] = down.size ? 1 : 0; el.classList.toggle('down', !!down.size); send(true); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); down.add(e.pointerId); set(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (down.delete(e.pointerId)) set(); }); }
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

// keep the screen from going dark while linked
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch { /* the phone may say no, for example on low battery */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') awake(); });
addEventListener('pagehide', () => { if (!stopped && laptop) relay.text({ bye: true }); stopped = true; hang(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
addEventListener('hashchange', () => location.reload());
if (link) connect(); else say('Scan the QR code', 'Open this page from the code on the laptop.');
window.__test = { direct, input };
