// The phone: a steering slider and two pedals, sent to the laptop 60 times a second.
import { COLOURS, PREFIX, RTC, PING, code, clamp, packInput } from './shared.js';
import { probe, words, allowed } from './probe.js?v=4';
const $ = i => document.getElementById(i), room = location.hash.slice(1), SPAN = 62; // px of thumb travel for full lock, as in the game
const phone = sessionStorage.phone ||= code(12), input = { steer: 0, gas: 0, brake: 0 };
let peer = null, conn = null, seq = 0, timer = 0, stopped = false, tried = '';
const say = (big, small = '') => { $('big').textContent = big; $('small').textContent = small; };
const again = ms => { clearTimeout(timer); timer = setTimeout(connect, ms); };

// ---------- the link
function connect() {
  clearTimeout(timer); if (stopped) return; if (conn?.open) return;
  if (!peer || peer.destroyed) {
    peer = new Peer({ config: RTC }); const mine = peer; peer.on('open', dial);
    peer.on('disconnected', () => { if (mine === peer && !conn?.open) { peer.destroy(); again(1500); } });
    peer.on('error', e => { if (mine !== peer || conn?.open) return; e.type === 'peer-unavailable' ? say('Can’t find the laptop', 'Keep the page with the QR code open, or scan the code again.') : say('Can’t connect', 'Check that this phone is online. Trying again.'); peer.destroy(); again(2000); });
  } else dial();
}
function dial() {
  if (conn && !conn.open) conn.close(); const c = conn = peer.connect(PREFIX + room, { serialization: 'raw', reliable: false, metadata: { phone, seat: sessionStorage.seat, tried } });
  // the phone's side of a failed try goes with the next introduction, because until a link opens there is no other way to tell the laptop
  setTimeout(async () => { if (conn !== c || c.open || !c.peerConnection) return; try { tried = words(await probe(c.peerConnection), 'Phone', 'Laptop') + '\nAllowed: ' + await allowed(); } catch { /* only for the readout */ } }, 9000);
  timer = setTimeout(() => { if (conn === c && !c.open) { say('Can’t get through to the laptop', 'The two found each other, but no direct link opened. Look at the laptop for what to do. Trying again.'); c.close(); peer.destroy(); again(1000); } }, 10000);
  c.on('open', () => { clearTimeout(timer); awake(); });
  c.on('data', d => {
    if (d instanceof ArrayBuffer) { if (new Uint8Array(d)[0] === PING) c.send(d); return; } // straight back, so the laptop can time it
    const m = JSON.parse(d); if (m.full) { stopped = true; say('All four places are taken', 'Close the controller on another phone, then scan again.'); return; }
    sessionStorage.seat = m.seat; document.body.style.setProperty('--c', COLOURS[m.seat]); document.body.className = 'on'; say('Player ' + (m.seat + 1));
  });
  c.on('close', () => { if (conn !== c || stopped) return; conn = null; document.body.className = ''; say('Lost the laptop', 'Trying again.'); again(500); });
}
const send = () => { if (conn?.open) conn.send(packInput(seq = seq + 1 & 65535, input)); };
setInterval(send, 1000 / 60);

// ---------- the controls. A change is sent at once rather than waiting for the next beat
{ const el = $('steer'); let id = null, from = 0;
  const put = x => { input.steer = x; $('thumb').style.transform = `translateX(${x * SPAN}px)`; send(); };
  el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; el.setPointerCapture(id); from = e.clientX; put(0); });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - from; if (Math.abs(d) > SPAN * 1.25) from += d - Math.sign(d) * SPAN * 1.25; put(clamp((e.clientX - from) / SPAN, -1, 1)); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; put(0); } }); }
for (const k of ['gas', 'brake']) { const el = $(k), down = new Set(), set = () => { input[k] = down.size ? 1 : 0; el.classList.toggle('down', !!down.size); send(); };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); down.add(e.pointerId); set(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (down.delete(e.pointerId)) set(); }); }
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

// keep the screen from going dark while linked
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch { /* the phone may say no, for example on low battery */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); if (!conn?.open) connect(); } });
addEventListener('pagehide', () => conn?.close());
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
addEventListener('hashchange', () => location.reload());
if (/^[a-z0-9]{10}$/.test(room)) connect(); else say('Scan the QR code', 'Open this page from the code on the laptop.');
window.__test = { conn: () => conn, input };
