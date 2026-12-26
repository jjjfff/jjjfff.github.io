// Carries messages between the laptop and its phones by way of a free public MQTT message server, over an ordinary secure web connection.
// Anyone can listen on such a server, so everything is encrypted with a key made from the code in the QR code, which the server never sees.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
export const SERVERS = LOCAL ? ['ws://localhost:1881/mqtt', 'ws://localhost:1882/mqtt', 'ws://localhost:1883/mqtt'] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
export const NAMES = LOCAL ? ['one', 'two', 'three'] : ['HiveMQ', 'Mosquitto', 'EMQX'];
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

// ---------- which server answers this laptop quickest? Resolves with the places of those that work, best first
export const rank = () => new Promise(done => {
  const times = SERVERS.map(() => []), open = []; let timer = setTimeout(finish, 4000);
  function finish() { clearTimeout(timer); for (const m of open) m.close(); done(times.map((t, i) => [t.length ? t.sort((a, b) => a - b)[t.length >> 1] : 1e9, i]).filter(x => x[0] < 1e9).sort((a, b) => a[0] - b[0]).map(([ms, i]) => ({ i, ms }))); }
  SERVERS.forEach((url, i) => { const topic = 'pd/' + crypto.randomUUID(); let t0 = 0; const ask = () => { t0 = performance.now(); m.publish(topic, [1]); }, m = mqtt(url, [topic], { open: ask, close() { }, message() { times[i].push(performance.now() - t0); if (times[i].length < 6) ask(); else if (times.filter(t => t.length >= 6).length === 1) { clearTimeout(timer); timer = setTimeout(finish, 500); } } }); open.push(m); }); // half a second for the others once one has finished
});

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
