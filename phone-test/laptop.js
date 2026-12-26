// The laptop: shows the QR code, gives each phone a place, and measures how quickly the phones' controls arrive.
import { COLOURS, PREFIX, RTC, INPUT, PING, code, readInput, newer } from './shared.js';
import { probe, words, allowed } from './probe.js?v=4';
const $ = i => document.getElementById(i), LOST = 500, WINDOW = 5000; // ms without news before a phone counts as lost, and how far back the numbers look
let room = sessionStorage.room ||= code(10), peer = null, tries = 0;

const seats = COLOURS.map((colour, n) => {
  const el = document.createElement('section'); el.style.setProperty('--c', colour);
  el.innerHTML = `<h2>Player ${n + 1}</h2><p class="state">Waiting for a phone</p>
    <div class="live"><div class="steer"><i></i></div><div class="bar brake"><i></i><span>Brake</span></div><div class="bar gas"><i></i><span>Gas</span></div></div>
    <dl><div><dt>Delay</dt><dd class="delay"></dd></div><div><dt>Longest wait</dt><dd class="gap"></dd></div><div><dt>Updates a second</dt><dd class="rate"></dd></div></dl>`;
  $('seats').append(el);
  return { n, el, q: s => el.querySelector(s), phone: '', conn: null, heard: 0, seq: 0, in: { steer: 0, gas: 0, brake: 0 }, arrivals: [], delays: [], pings: new Map(), ping: 0, route: '', drops: 0 };
});

// ---------- the QR code
function showCode() {
  const url = new URL('pad.html', location.href); url.search = ''; url.hash = room;
  const qr = qrcode(0, 'M'); qr.addData(url.href); qr.make(); $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  $('link').textContent = url.host + url.pathname + url.hash;
}
const status = t => { $('status').textContent = t; };

// ---------- the introduction service. Once a phone is linked it is no longer needed
function open() {
  peer = new Peer(PREFIX + room, { config: RTC }); status('Getting ready'); const mine = peer;
  peer.on('open', () => { tries = 0; showCode(); status('Scan with your phone’s camera'); });
  peer.on('connection', join);
  peer.on('disconnected', () => { if (mine !== peer || peer.destroyed) return; status('Reconnecting. Phones already linked keep working'); setTimeout(() => { if (mine === peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
  peer.on('error', e => {
    if (mine !== peer) return;
    if (e.type === 'unavailable-id') { if (++tries > 5) { room = sessionStorage.room = code(10); tries = 0; } } // after a reload the old code can stay taken for a moment
    else if (!['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return;
    else if (seats.some(s => s.conn?.open)) return; // 'disconnected' looks after this one, without cutting off linked phones
    else status('Can’t reach the service that introduces the phones. Trying again');
    peer.destroy(); setTimeout(() => { if (mine === peer) open(); }, 1500);
  });
}

function join(conn) {
  watch(conn);
  const phone = String(conn.metadata?.phone || conn.peer), now = performance.now();
  conn.on('open', () => {
    linked();
    const s = seats.find(s => s.phone === phone) || seats.find(s => !s.phone && String(s.n) === conn.metadata?.seat) || seats.find(s => !s.phone) || seats.find(s => !s.conn && performance.now() - s.heard > 10000);
    if (!s) { conn.send(JSON.stringify({ full: true })); setTimeout(() => conn.close(), 500); return; }
    if (s.phone !== phone) Object.assign(s, { phone, drops: 0 });
    const old = s.conn; Object.assign(s, { conn, heard: performance.now(), fresh: true, arrivals: [], delays: [], route: '' }); s.pings.clear(); old?.close();
    conn.send(JSON.stringify({ seat: s.n })); setTimeout(() => findRoute(s, conn), 1500);
    conn.on('data', d => { if (s.conn === conn && d instanceof ArrayBuffer) receive(s, new Uint8Array(d)); });
    const gone = () => { if (s.conn === conn) { s.conn = null; s.drops++; } }; conn.on('close', gone); conn.on('error', gone);
  });
}

function receive(s, b) {
  const now = performance.now();
  if (b[0] === PING) { const sent = s.pings.get(b[1]); if (sent) { s.pings.delete(b[1]); s.delays.push([now, (now - sent) / 2]); } return; }
  if (b[0] !== INPUT) return;
  const i = readInput(b); s.arrivals.push([now, s.arrivals.length ? now - s.heard : 0]); s.heard = now;
  if (s.fresh || newer(i.seq, s.seq)) { s.fresh = false; s.seq = i.seq; s.in = i; } // late ones are out of date
}

// ---------- a phone that was introduced but can't get through. Browsers hide the laptop's local address behind a name that some
// networks, meshes especially, don't pass on. They show the real one to a page that may use the microphone, and one end showing it is enough
let mic = null, last = '';
function watch(conn) {
  const phoneSaid = String(conn.metadata?.tried || '').slice(0, 1500), t0 = performance.now(), timer = setInterval(async () => {
    const pc = conn.peerConnection, t = performance.now() - t0; if (conn.open || !pc || pc.signalingState === 'closed' || t > 12000) return clearInterval(timer);
    try { const r = await probe(pc); if (conn.open) return; last = `As the laptop saw it\n${words(r)}\nAllowed: ${await allowed()}` + (phoneSaid ? `\n\nAs the phone saw its last try\n${phoneSaid}` : '\n\nThe phone’s side comes with its next try'); if (conn.open) return; if (t > 6000 || r.state === 'failed') help(r); } catch { /* the link closed while we looked */ }
  }, 1000);
}
function help(r) {
  $('help').hidden = false; $('tried').textContent = last; $('allow').hidden = !r.hidden;
  const blocked = 'The network is probably keeping the two apart: look in the router’s app for device isolation or a guest network, and turn off any VPN.';
  $('why').textContent = !r.hidden ? 'The phone has this laptop’s real address and still can’t get through. ' + blocked
    : r.phoneShown && r.sent && !r.answered ? 'This laptop has the phone’s address, but nothing it sends gets an answer. ' + blocked + ' You can also let the phone try from its end. For that the browser has to show this laptop’s address, which it ties to the microphone permission. Nothing is recorded or sent.'
      : 'A phone found this laptop, but the browser is hiding the laptop’s local address and the network probably isn’t passing on its stand-in name. Showing the address usually fixes it. Browsers tie that to the microphone permission. Nothing is recorded or sent.';
}
function linked() { $('help').hidden = true; mic?.getTracks().forEach(t => t.stop()); mic = null; }
$('allow').onclick = async () => {
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); $('allow').hidden = true; $('why').textContent = 'Thanks. The phone will try again by itself within a few seconds.'; setTimeout(() => { mic?.getTracks().forEach(t => t.stop()); mic = null; }, 60000); }
  catch (e) { $('why').textContent = e.name === 'NotFoundError' ? 'This laptop has no microphone to ask about, so the browser won’t show the address.' : 'The browser said no. Allow the microphone for this page from the icon beside the address, then try again.'; }
};
$('copyTried').onclick = async () => { try { await navigator.clipboard.writeText(last + '\nLaptop browser: ' + navigator.userAgent); $('copyTried').textContent = 'Copied'; } catch { $('copyTried').textContent = 'Could not copy'; } setTimeout(() => { $('copyTried').textContent = 'Copy details'; }, 1500); };

async function findRoute(s, conn) {
  try {
    const all = await conn.peerConnection.getStats(), pair = [...all.values()].find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded'); if (!pair) return;
    const kinds = [all.get(pair.localCandidateId), all.get(pair.remoteCandidateId)].map(c => c?.candidateType);
    if (s.conn === conn) s.route = kinds.every(k => k === 'host') ? 'same network' : 'direct';
  } catch { /* only a label */ }
}

setInterval(() => { for (const s of seats) if (s.conn?.open) { const id = s.ping = s.ping + 1 & 255; s.pings.set(id, performance.now()); s.conn.send(new Uint8Array([PING, id]).buffer); } }, 100);

// ---------- the numbers
const stats = s => {
  const from = performance.now() - WINDOW; for (const k of ['arrivals', 'delays']) while (s[k].length && s[k][0][0] < from) s[k].shift();
  const d = s.delays.map(x => x[1]).sort((a, b) => a - b), span = s.arrivals.length > 1 ? s.arrivals.at(-1)[0] - s.arrivals[0][0] : 0;
  return { delay: d.length ? d[d.length >> 1] : null, gap: s.arrivals.reduce((m, x) => Math.max(m, x[1]), 0), rate: span ? (s.arrivals.length - 1) / span * 1000 : 0 };
};
const live = s => s.conn?.open && performance.now() - s.heard < LOST, ms = x => (x < 10 ? x.toFixed(1) : Math.round(x)) + ' ms';
setInterval(() => {
  for (const s of seats) {
    const on = live(s), r = stats(s); s.el.className = on ? 'on' : s.phone ? 'lost' : '';
    s.q('.state').textContent = on ? 'Linked' + (s.route ? ', ' + s.route : '') + (s.drops ? `, dropped ${s.drops} ${s.drops > 1 ? 'times' : 'time'}` : '') : s.phone ? 'Lost touch. Waiting for the phone to come back' : 'Waiting for a phone';
    s.q('.delay').textContent = on && r.delay !== null ? ms(r.delay) : '–'; s.q('.gap').textContent = on ? ms(r.gap) : '–'; s.q('.rate').textContent = on ? Math.round(r.rate) : '–';
  }
  $('copy').disabled = !seats.some(s => s.phone);
}, 250);

$('copy').onclick = async () => {
  const lines = seats.filter(s => s.phone).map(s => { const r = stats(s); return `Player ${s.n + 1}: ` + (live(s) ? `delay ${r.delay === null ? 'unknown' : ms(r.delay)}, longest wait ${ms(r.gap)}, ${Math.round(r.rate)} updates a second, ${s.route || 'route unknown'}, dropped ${s.drops}` : `lost touch, dropped ${s.drops}`); });
  try { await navigator.clipboard.writeText(lines.join('\n')); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; } setTimeout(() => { $('copy').textContent = 'Copy results'; }, 1500);
};

function draw() {
  for (const s of seats) { const i = live(s) ? s.in : { steer: 0, gas: 0, brake: 0 }; s.q('.steer i').style.left = 50 + i.steer * 44 + '%'; s.q('.gas i').style.height = i.gas * 100 + '%'; s.q('.brake i').style.height = i.brake * 100 + '%'; }
  requestAnimationFrame(draw);
}
open(); draw();
window.__test = { seats, stats, live, peer: () => peer };
