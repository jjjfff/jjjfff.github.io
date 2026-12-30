// Who has joined the race on this screen: each player with a phone or a game controller, in any mix.
// Phones scan a QR code and send their controls through relay.js, or over a direct link when one opens. Controllers join by pressing a button.
import { RTC, INPUT, PING, LINK, QUIET, code, readInput, newer } from './wire.js';
import { enter, choose } from './relay.js';
import { qrcode } from './qrcode.js';
const STILL = { steer: 0, gas: 0, brake: 0, hand: 0, y: 0 }, LOST = 500, FREE = 8000; // ms without news before a phone counts as lost, and before its place can go to someone else while everyone is still joining

export function makeParty({ tell: news, places = 4 }) { // tell(): what a phone should show, such as { battle, stage }. places: how many can play
  const me = code(12), phones = new Map(), seats = [0, 1, 2, 3].slice(0, places).map(n => ({ n, kind: '', phone: '', link: null, pad: '', padName: '', names: null, live: false, heard: 0, seq: 0, in: STILL, resets: 0, uses: 0, mode: '' }));
  let link = LINK.test(sessionStorage.link || '') ? sessionStorage.link : '', relay = null, up = false, begun = false, racing = 0, art = ''; // racing: how many are in the race that is on, or 0 while people join
  const Q = { seats, status: 'Getting ready', link: '', onChange() { } }, say = t => { Q.status = t; Q.onChange(); };
  const empty = s => Object.assign(s, { kind: '', phone: '', link: null, pad: '', padName: '', names: null, pair: false, live: false, in: STILL });

  // ---------- the QR code
  function show() {
    const url = new URL('pad.html', location.href); url.search = ''; url.hash = link; Q.link = url.href;
    const qr = qrcode(0, 'M'); qr.addData(url.href); qr.make(); art = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  }
  Q.qr = () => art;

  // ---------- the relay, which introduces the phones and carries their controls until a direct link opens
  Q.open = async () => {
    if (begun) return; begun = true;
    if (!link) { say('Getting ready'); const best = await choose(() => say('Waking the phone server. This can take a minute')); if (best < 0) { say('Can’t reach the phone server. Trying again'); begun = false; setTimeout(Q.open, 3000); return; } link = sessionStorage.link = best + code(16); }
    const [, server, room] = link.match(LINK); let fails = 0;
    const mine = await enter(room, +server, 'laptop', me, {
      open() { up = true; fails = 0; show(); say('Scan with a phone camera'); relay.text({ laptop: me }); },
      close() { up = false; say('Reconnecting to the phone server'); if (++fails > 3 && !seats.some(s => s.kind === 'phone' && live(s))) { mine.close(); link = art = ''; begun = false; Q.open(); } }, // that server has gone: choose again, with a new QR code
      text(m, phone) { if (m.hi) return hello(phone, m.seat); const l = phones.get(phone); if (!l) return; l.heard = performance.now(); m.bye ? bye(l) : negotiate(l, m); },
      bytes(b, phone) { const l = phones.get(phone); if (!l) return; l.heard = performance.now(); receive(l, b); },
    }); relay = mine;
  };
  const direct = l => l.dc?.readyState === 'open' && l.pc.connectionState === 'connected', live = s => !!s.link && !s.link.gone && performance.now() - s.heard < LOST;
  const greet = l => { const s = l.seat; relay.text({ laptop: me, seat: s.n, colour: Q.colour(s.n), wait: !!racing && s.n >= racing, mode: s.mode, ...news() }, l.phone); };
  Q.colour = () => '#fff'; // the colour of each player's car, set by the game
  Q.greetAll = () => { if (up) for (const s of seats) if (s.link && !s.link.gone) greet(s.link); };

  // a phone keeps its place. A new one gets the place it asks for if that is free, then any free one, then one whose phone or controller has gone
  function hello(phone, wish) {
    const now = performance.now(), l = phones.get(phone) || { phone, pc: null, dc: null, gone: true, seat: null }; l.heard = now;
    const s = seats.find(s => s.phone === phone) || racing && seats.find(s => s.n < racing && away(s)) || seats.find(s => !s.kind && String(s.n) === String(wish)) || seats.find(s => !s.kind) || seats.find(away);
    if (!s) { relay.text({ full: true }, phone); return; } phones.set(phone, l);
    if (s.phone !== phone) { if (s.link) { phones.delete(s.phone); s.link.seat = null; } empty(s); Object.assign(s, { kind: 'phone', phone, heard: 0 }); } if (l.gone) { l.gone = false; s.fresh = true; } l.seat = s; s.link = l; greet(l); Q.onChange();
  }
  const away = s => s.kind === 'phone' ? s.link.gone || !live(s) && performance.now() - s.link.heard > QUIET : s.kind === 'pad' && !s.live;
  function bye(l) { if (l.gone) return; l.gone = true; l.pc?.close(); l.pc = l.dc = null; l.since = performance.now(); Q.onChange(); }
  function drop(l) { phones.delete(l.phone); if (l.seat) empty(l.seat); l.seat = null; }
  setInterval(() => { const now = performance.now(); for (const l of phones.values()) { if (up && !direct(l) && now - l.heard > QUIET) bye(l); if (l.gone && now - l.since > FREE && (!racing || l.seat?.n >= racing)) { drop(l); Q.onChange(); } } }, 500);

  // the phone offers a direct link, the laptop answers
  async function negotiate(l, m) {
    try {
      if (m.offer) {
        l.pc?.close(); const pc = l.pc = new RTCPeerConnection(RTC); l.dc = null; l.early = [];
        pc.onicecandidate = e => { if (l.pc === pc && e.candidate) relay.text({ ice: e.candidate }, l.phone); };
        pc.ondatachannel = e => { const dc = e.channel; dc.binaryType = 'arraybuffer'; l.dc = dc; dc.onmessage = e => { l.heard = performance.now(); if (l.dc === dc) receive(l, new Uint8Array(e.data)); }; };
        await pc.setRemoteDescription({ type: 'offer', sdp: m.offer }); for (const c of l.early) await pc.addIceCandidate(c); l.early = null; await pc.setLocalDescription(); relay.text({ answer: pc.localDescription.sdp }, l.phone);
      } else if (m.ice && l.pc) l.early ? l.early.push(m.ice) : await l.pc.addIceCandidate(m.ice);
    } catch (e) { console.warn('direct link', e); }
  }
  function receive(l, b) {
    const s = l.seat; if (!s || b[0] !== INPUT) return; s.heard = performance.now(); const i = readInput(b);
    if (s.fresh) Object.assign(s, { resets: i.resets, uses: i.uses }); if (s.fresh || newer(i.seq, s.seq)) { s.fresh = false; s.seq = i.seq; s.in = i; } // late ones are out of date
  }
  setInterval(() => { if (up) for (const l of phones.values()) if (!l.gone) { const b = new Uint8Array([PING, 0]); direct(l) ? l.dc.send(b) : relay.bytes(b, l.phone); } }, 1000); // so that a phone knows we are still here

  // ---------- controllers. L: every one that is connected, from pads.js. A pair of Joy-Cons is one player's if they press anything on it, and two players' once somebody presses SL or SR,
  // which can only be reached on a Joy-Con that is out of the grip and held sideways
  const on = key => seats.find(s => s.kind === 'pad' && s.pad === key), born = new Map(), rail = p => p.v.hand > .5 || p.v.gun > .5;
  const take = (s, p) => { if (s.link) drop(s.link); empty(s); Object.assign(s, { kind: 'pad', pad: p.key, padName: p.kind, names: p.names, pair: p.pair, live: true }); Q.onChange(); };
  const split = p => p.pair && seats.some(s => s.kind === 'pad' && (s.pad === p.key + 'left' || s.pad === p.key + 'right')), spare = p => !on(p.key) && !(p.whole && on(p.whole)) && !split(p);
  function join(p) { // a controller on which something is pressed and that nobody is using yet
    if (p.whole && on(p.whole)) { if (!racing && rail(p)) take(on(p.whole), p); return; } if (!spare(p)) return;
    if (p.whole && !rail(p) && !on(p.whole + (p.kind === 'left' ? 'right' : 'left'))) return; // the pair is still whole
    const s = seats.find(s => s.kind === 'pad' && !s.live && (!racing || s.n < racing)) || seats.find(s => !s.kind) || !racing && seats.find(away); if (s) take(s, p); }
  Q.look = L => { // a controller that switches off keeps its place during a race. It may come back under another number, or as half of a pair
    const now = performance.now(); for (const k of born.keys()) if (!L.some(p => p.key === k)) born.delete(k); for (const p of L) if (!born.has(p.key)) born.set(p.key, now); // since when each has been here
    for (const s of seats) if (s.kind === 'pad') { const live = L.some(p => p.key === s.pad), back = !live && L.find(p => p.kind === s.padName && spare(p) && born.get(p.key) >= s.last); if (live) s.last = now; if (back) take(s, back); else if (live !== s.live) { s.live = live; s.since = performance.now(); Q.onChange(); } else if (!live && !racing && performance.now() - s.since > FREE) { empty(s); Q.onChange(); } }
    for (const p of L) if (p.used) join(p); };
  Q.padOf = (n, L) => seats[n].kind === 'pad' ? L.find(p => p.key === seats[n].pad) : undefined;

  Q.names = n => seats[n].names; // what is printed on this player's buttons

  // ---------- for the game
  Q.count = () => seats.filter(s => s.kind).length; Q.live = n => seats[n].kind === 'pad' ? seats[n].live : live(seats[n]); Q.onPhone = n => seats[n].kind === 'phone';
  // everyone moves up to fill the gaps, and the places are fixed until the race is over. Returns how many there are
  Q.seal = () => { racing = 0; const L = seats.filter(s => s.kind).map(s => ({ ...s })); seats.forEach((s, n) => { empty(s); if (L[n]) { Object.assign(s, L[n], { n }); if (s.link) s.link.seat = s; } }); return L.length; };
  Q.mode = (n, m) => { const s = seats[n]; if (s.mode === m) return; s.mode = m; if (up && s.link && !s.link.gone) greet(s.link); }; // the weapon this player carries, or 'aim' while they use it: their phone shows it
  Q.race = n => { racing = n; for (const s of seats) s.mode = ''; Q.greetAll(); };
  // what a phone says now. reset and use are true once for every press
  Q.input = n => { const s = seats[n]; if (s.kind === 'pad') return s.live ? null : { ...STILL, gone: true }; if (!s.kind) return { ...STILL, gone: true }; if (!live(s)) return { ...STILL, gone: true };
    const i = s.in, reset = i.resets !== s.resets, use = i.uses !== s.uses; s.resets = i.resets; s.uses = i.uses; return { ...i, reset, use }; };
  return Q;
}
