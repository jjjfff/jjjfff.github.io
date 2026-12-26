// Carries messages between the laptop and its phones over an ordinary secure web connection, by way of our own small server (../relay).
// If that can't be reached, a free public message server stands in, though those can be slow and full of gaps. Anyone can listen on them,
// so everything is encrypted with a key made from the code in the QR code, which no server ever sees.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname), WAKE = LOCAL ? 3000 : 75000; // the server sleeps when nobody plays, and takes up to a minute to wake
export const SERVERS = LOCAL ? [1880, 1881, 1882, 1883].map(p => `ws://localhost:${p}/mqtt`) : ['wss://peak-drift-relay.onrender.com/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
export const NAMES = ['the relay', 'HiveMQ', 'Mosquitto', 'EMQX'];
const enc = new TextEncoder(), dec = new TextDecoder(), join = (...L) => { const b = new Uint8Array(L.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return b; };

// ---------- as much MQTT 3.1.1 as this needs: connect, subscribe, publish without receipts, and stay connected
function mqtt(url, topics, on) {
  const ws = new WebSocket(url, 'mqtt'), str = s => { const b = enc.encode(s); return join([b.length >> 8, b.length & 255], b); }; let buf = new Uint8Array(0), beat = 0; ws.binaryType = 'arraybuffer';
  const packet = (head, body) => { const len = []; let n = body.length; do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); ws.send(join([head], len, body)); };
  const slow = setTimeout(() => ws.close(), 6000);
  ws.onopen = () => packet(0x10, join(str('MQTT'), [4, 2, 0, 60], str('pd' + crypto.randomUUID().slice(0, 18))));
  ws.onmessage = e => {
    buf = join(buf, new Uint8Array(e.data));
    for (;;) {
      let n = 0, k = 1, shift = 0; while (k < buf.length && buf[k] > 127) n |= (buf[k++] & 127) << shift, shift += 7; if (k >= buf.length) return; n |= buf[k++] << shift; if (buf.length < k + n) return;
      const kind = buf[0] >> 4, body = buf.slice(k, k + n); buf = buf.slice(k + n);
      if (kind === 2) { if (body[1]) return ws.close(); packet(0x82, join([0, 1], ...topics.flatMap(t => [str(t), [0]]))); }
      else if (kind === 9) { clearTimeout(slow); beat = setInterval(() => ws.readyState === 1 && packet(0xc0, []), 30000); on.open(); }
      else if (kind === 3) { const t = body[0] << 8 | body[1]; on.message(dec.decode(body.subarray(2, 2 + t)), body.slice(2 + t)); }
    }
  };
  ws.onclose = () => { clearTimeout(slow); clearInterval(beat); on.close(); };
  return { publish: (topic, bytes) => { if (ws.readyState === 1) packet(0x30, join(str(topic), bytes)); }, close: () => ws.close() };
}

// ---------- which server to use: ours if it answers, or else whichever of the others is quickest. -1 if there is none
export async function choose(onWait) {
  const until = performance.now() + WAKE, ours = () => new Promise(done => { const m = mqtt(SERVERS[0], ['pd/' + crypto.randomUUID()], { open() { done(true); m.close(); }, close() { done(false); }, message() { } }); });
  for (;;) { if (await ours()) return 0; if (performance.now() > until) break; onWait(); await new Promise(r => setTimeout(r, 1500)); }
  return new Promise(done => {
    const open = [], timer = setTimeout(() => end(-1), 5000), end = i => { clearTimeout(timer); done(i); for (const m of open) m.close(); };
    SERVERS.forEach((url, i) => { if (!i) return; const topic = 'pd/' + crypto.randomUUID(); let n = 0; const m = mqtt(url, [topic], { open: () => m.publish(topic, [1]), close() { }, message() { ++n < 6 ? m.publish(topic, [1]) : end(i); } }); open.push(m); }); // six times there and back
  });
}

// ---------- a room. To the laptop, every message starts with the 12 letters of the phone's name. A first byte tells text (0) from controls (1)
export async function enter(code, server, as, id, on) {
  const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s + code))), key = await crypto.subtle.importKey('raw', await hash('key'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const base = 'pd/' + [...(await hash('room')).slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join(''), laptop = as === 'laptop', topics = laptop ? [base + '/l'] : [base + '/a', base + '/' + id];
  let m = null, shut = false, wait = 700, line = Promise.resolve(), out = Promise.resolve();
  const open = () => { m = mqtt(SERVERS[server], topics, {
    open() { wait = 700; on.open?.(); },
    close() { if (shut) return; on.close?.(); setTimeout(() => { if (!shut) open(); }, wait); wait = Math.min(wait * 1.6, 6000); },
    message(topic, b) { line = line.then(async () => { let p; try { p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(topic) }, key, b.subarray(12))); } catch { return; } // not from someone with the code
      const from = laptop ? dec.decode(p.subarray(0, 12)) : '', q = laptop ? p.subarray(12) : p; q[0] ? on.bytes(q.slice(1), from) : on.text(JSON.parse(dec.decode(q.subarray(1))), from); }).catch(e => console.warn('relay', e)); } }); };
  const send = (kind, body, to) => { const topic = laptop ? base + '/' + (to || 'a') : base + '/l', iv = crypto.getRandomValues(new Uint8Array(12)), data = join(laptop ? [] : enc.encode(id), [kind], body); // one after another, so that they leave in order
    out = out.then(async () => m.publish(topic, join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(topic) }, key, data))))).catch(() => { }); return out; };
  open();
  return { text: (x, to) => send(0, enc.encode(JSON.stringify(x)), to), bytes: (b, to) => send(1, b, to), close() { shut = true; out.then(() => m.close()); } };
}
