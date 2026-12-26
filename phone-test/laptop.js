// The laptop: shows the QR code, gives each phone a place, and measures how quickly the phones' controls arrive.
import { COLOURS, RTC, INPUT, PING, LINK, QUIET, code, readInput, newer } from './shared.js?v=6';
import { enter, choose, NAMES } from './relay.js?v=6';
import { probe, words, allowed } from './probe.js?v=6';
const $ = i => document.getElementById(i), LOST = 500, WINDOW = 5000; // ms without news before a phone counts as lost, and how far back the numbers look
const me = code(12), phones = new Map(); // everything about each phone, by its name
let link = LINK.test(sessionStorage.link || '') ? sessionStorage.link : '', relay = null, up = false;

const seats = COLOURS.map((colour, n) => {
  const el = document.createElement('section'); el.style.setProperty('--c', colour);
  el.innerHTML = `<h2>Player ${n + 1}</h2><p class="state">Waiting for a phone</p>
    <div class="live"><div class="steer"><i></i></div><div class="bar brake"><i></i><span>Brake</span></div><div class="bar gas"><i></i><span>Gas</span></div></div>
    <dl><div><dt>Delay</dt><dd class="delay"></dd></div><div><dt>Longest wait</dt><dd class="gap"></dd></div><div><dt>Updates a second</dt><dd class="rate"></dd></div></dl>`;
  $('seats').append(el);
  return { n, el, q: s => el.querySelector(s), phone: '', link: null, heard: 0, seq: 0, in: { steer: 0, gas: 0, brake: 0 }, arrivals: [], delays: [], pings: new Map(), ping: 0, drops: 0 };
});

// ---------- the QR code
function showCode() {
  const url = new URL('pad.html', location.href); url.search = ''; url.hash = link;
  const qr = qrcode(0, 'M'); qr.addData(url.href); qr.make(); $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  $('link').textContent = url.host + url.pathname + url.hash;
}
const status = t => { $('status').textContent = t; };

// ---------- the relay, which introduces the phones and carries their controls until a direct link opens
async function open() {
  if (!link) { status('Getting ready'); const best = await choose(() => status('Waking the relay. This can take a minute')); if (best < 0) { status('Can’t reach the relay. Trying again'); setTimeout(open, 3000); return; } link = sessionStorage.link = best + code(16); }
  const [, server, room] = link.match(LINK); let fails = 0;
  relay = await enter(room, +server, 'laptop', me, {
    open() { up = true; fails = 0; showCode(); status('Scan with your phone’s camera'); relay.text({ laptop: me }); },
    close() { up = false; status('Reconnecting to the relay'); if (++fails > 3 && !seats.some(live)) { relay.close(); link = ''; open(); } }, // that server has gone: choose again, with a new QR code
    text(m, phone) { if (m.hi) return hello(phone, m.seat); const l = phones.get(phone); if (!l) return; l.heard = performance.now(); m.bye ? bye(l) : negotiate(l, m); },
    bytes(b, phone) { const l = phones.get(phone); if (!l) return; l.heard = performance.now(); if (l.seat) receive(l.seat, b); },
  });
}
const tell = (l, m) => relay.text(m, l.phone);
const direct = l => l.dc?.readyState === 'open' && l.pc.connectionState === 'connected';
const send = (l, b) => { if (direct(l)) l.dc.send(b); else relay.bytes(b, l.phone); };

function hello(phone, wish) {
  const now = performance.now(), l = phones.get(phone) || { phone, pc: null, dc: null, gone: true }; phones.set(phone, l); l.heard = now;
  const s = seats.find(s => s.phone === phone) || seats.find(s => !s.phone && String(s.n) === wish) || seats.find(s => !s.phone) || seats.find(s => s.link?.gone !== false && now - s.heard > 10000);
  if (!s) { phones.delete(phone); tell(l, { full: true }); return; }
  if (s.phone !== phone) Object.assign(s, { phone, drops: 0 }); if (l.gone) { l.gone = false; Object.assign(s, { fresh: true, arrivals: [], delays: [] }); s.pings.clear(); } l.seat = s; Object.assign(s, { link: l }); tell(l, { laptop: me, seat: s.n });
}
function bye(l) { if (l.gone) return; l.gone = true; l.pc?.close(); l.pc = l.dc = null; if (l.seat) l.seat.drops++; }
setInterval(() => { for (const l of phones.values()) if (up && !direct(l) && performance.now() - l.heard > QUIET) bye(l); }, 500);

// the phone offers, the laptop answers
async function negotiate(l, m) {
  try {
    if (m.offer) {
      l.pc?.close(); const pc = l.pc = new RTCPeerConnection(RTC); l.dc = null; l.tried = ''; l.early = []; watch(l, pc);
      pc.onicecandidate = e => { if (l.pc === pc && e.candidate) tell(l, { ice: e.candidate }); };
      pc.ondatachannel = e => { const dc = e.channel; dc.binaryType = 'arraybuffer'; l.dc = dc; dc.onmessage = e => { l.heard = performance.now(); if (l.dc === dc && l.seat) receive(l.seat, new Uint8Array(e.data)); }; };
      await pc.setRemoteDescription({ type: 'offer', sdp: m.offer }); for (const c of l.early) await pc.addIceCandidate(c); l.early = null; await pc.setLocalDescription(); tell(l, { answer: pc.localDescription.sdp });
    } else if (m.ice && l.pc) l.early ? l.early.push(m.ice) : await l.pc.addIceCandidate(m.ice);
    else if (m.tried) { l.tried = String(m.tried).slice(0, 2000); details(); }
  } catch (e) { console.warn('direct link', e); }
}

function receive(s, b) {
  const now = performance.now();
  if (b[0] === PING) { const sent = s.pings.get(b[1]); if (sent) { s.pings.delete(b[1]); s.delays.push([now, (now - sent) / 2]); } return; }
  if (b[0] !== INPUT) return;
  const i = readInput(b); s.arrivals.push([now, s.arrivals.length ? now - s.heard : 0]); s.heard = now;
  if (s.fresh || newer(i.seq, s.seq)) { s.fresh = false; s.seq = i.seq; s.in = i; } // late ones are out of date
}

// ---------- why a phone has no direct link: what both ends tried. The relay carries its controls meanwhile
const reports = new Map();
function watch(l, pc) {
  const t0 = performance.now(), timer = setInterval(async () => {
    if (l.pc !== pc || pc.connectionState === 'connected') { clearInterval(timer); if (l.pc === pc) { reports.delete(l.phone); details(); } return; }
    if (performance.now() - t0 < 8000 && pc.connectionState !== 'failed') return; clearInterval(timer);
    try { l.said = `As the laptop saw it\n${words(await probe(pc))}\nAllowed: ${await allowed()}`; reports.set(l.phone, l); details(); } catch { /* closed while we looked */ }
  }, 500);
}
const report = () => [...reports.values()].filter(l => l.seat).map(l => `Player ${l.seat.n + 1}\n${l.said}` + (l.tried ? `\nAs the phone saw it\n${l.tried}` : '')).join('\n\n');
function details() { const t = report(); $('help').hidden = !t; $('tried').textContent = t; }
$('copyTried').onclick = async () => { try { await navigator.clipboard.writeText(report() + '\nLaptop browser: ' + navigator.userAgent); $('copyTried').textContent = 'Copied'; } catch { $('copyTried').textContent = 'Could not copy'; } setTimeout(() => { $('copyTried').textContent = 'Copy details'; }, 1500); };

let tock = 0;
setInterval(() => { tock++; for (const s of seats) if (s.link && !s.link.gone) { if (!direct(s.link) && tock % 5) continue; const id = s.ping = s.ping + 1 & 255; s.pings.set(id, performance.now()); send(s.link, new Uint8Array([PING, id])); } }, 100); // less often through the relay

// ---------- the numbers
const stats = s => {
  const from = performance.now() - WINDOW; for (const k of ['arrivals', 'delays']) while (s[k].length && s[k][0][0] < from) s[k].shift();
  const d = s.delays.map(x => x[1]).sort((a, b) => a - b), span = s.arrivals.length > 1 ? s.arrivals.at(-1)[0] - s.arrivals[0][0] : 0;
  return { delay: d.length ? d[d.length >> 1] : null, gap: s.arrivals.reduce((m, x) => Math.max(m, x[1]), 0), rate: span ? (s.arrivals.length - 1) / span * 1000 : 0 };
};
const route = s => direct(s.link) ? 'directly' : `through ${NAMES[link[0]]}`, live = s => s.link && !s.link.gone && performance.now() - s.heard < LOST, ms = x => (x < 10 ? x.toFixed(1) : Math.round(x)) + ' ms';
setInterval(() => {
  for (const s of seats) {
    const on = live(s), r = stats(s); s.el.className = on ? 'on' : s.phone ? 'lost' : '';
    s.q('.state').textContent = on ? 'Linked ' + route(s) + (s.drops ? `, dropped ${s.drops} ${s.drops > 1 ? 'times' : 'time'}` : '') : s.phone ? 'Lost touch. Waiting for the phone to come back' : 'Waiting for a phone';
    s.q('.delay').textContent = on && r.delay !== null ? ms(r.delay) : '–'; s.q('.gap').textContent = on ? ms(r.gap) : '–'; s.q('.rate').textContent = on ? Math.round(r.rate) : '–';
  }
  $('copy').disabled = !seats.some(s => s.phone);
}, 250);

$('copy').onclick = async () => {
  const lines = seats.filter(s => s.phone).map(s => { const r = stats(s); return `Player ${s.n + 1}: ` + (live(s) ? `delay ${r.delay === null ? 'unknown' : ms(r.delay)}, longest wait ${ms(r.gap)}, ${Math.round(r.rate)} updates a second, linked ${route(s)}, dropped ${s.drops}` : `lost touch, dropped ${s.drops}`); });
  try { await navigator.clipboard.writeText(lines.join('\n')); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; } setTimeout(() => { $('copy').textContent = 'Copy results'; }, 1500);
};

function draw() {
  for (const s of seats) { const i = live(s) ? s.in : { steer: 0, gas: 0, brake: 0 }; s.q('.steer i').style.left = 50 + i.steer * 44 + '%'; s.q('.gas i').style.height = i.gas * 100 + '%'; s.q('.brake i').style.height = i.brake * 100 + '%'; }
  requestAnimationFrame(draw);
}
open(); draw();
window.__test = { seats, stats, live, route };
