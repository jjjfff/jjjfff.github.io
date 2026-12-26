// Peak Drift relay: passes messages between a laptop and the phones steering its cars, when the two can't link directly.
// It speaks the small part of MQTT that the page's relay.js uses, so the page can use this or a public message server.
// Everything it carries is encrypted by the pages. It can't read it, and keeps and logs none of it.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 1883, PAGES = [/^https:\/\/jjjfff\.github\.io$/, /^http:\/\/localhost(:\d+)?$/];
const MOST = { clients: 200, topics: 4, bytes: 16384, waiting: 65536, second: 200 }; // waiting: bytes held for a slow listener before controls are dropped. second: messages from one client
const TOPIC = /^pd\/[\w/-]{8,80}$/, listeners = new Map(), dec = new TextDecoder();

const web = http.createServer((q, a) => { a.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' }); a.end(q.url === '/' ? 'Peak Drift relay is running.\n' : 'Not found.\n'); });
const wss = new WebSocketServer({
  server: web, maxPayload: MOST.bytes, perMessageDeflate: false, handleProtocols: p => p.has('mqtt') ? 'mqtt' : false,
  verifyClient: ({ origin }, ok) => PAGES.some(p => p.test(origin || '')) ? wss.clients.size < MOST.clients ? ok(true) : ok(false, 503) : ok(false, 403),
});

// one packet from the front of a buffer: [kind, body, rest], or null if it isn't all here
function take(b) {
  let n = 0, k = 1, shift = 0; do { if (k >= b.length) return null; if (shift > 21) throw new Error('bad length'); n |= (b[k] & 127) << shift; shift += 7; } while (b[k++] & 128);
  if (n > MOST.bytes) throw new Error('too long'); return b.length < k + n ? null : [b[0] >> 4, b.subarray(k, k + n), b.subarray(k + n), b.subarray(0, k + n)];
}

wss.on('connection', ws => {
  let buf = Buffer.alloc(0), known = false; ws.alive = true; ws.topics = new Set(); ws.count = 0;
  ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { });
  ws.on('close', () => { for (const t of ws.topics) { const L = listeners.get(t); L.delete(ws); if (!L.size) listeners.delete(t); } });
  ws.on('message', data => {
    ws.alive = true;
    try {
      buf = buf.length ? Buffer.concat([buf, data]) : data;
      for (let p; buf.length && (p = take(buf));) {
        const [kind, body, rest, whole] = p; buf = rest;
        if (kind === 1) { known = true; ws.send(Buffer.from([0x20, 2, 0, 0])); } else if (!known) throw new Error('not connected');
        else if (kind === 3) { if (++ws.count > MOST.second) continue; pass(dec.decode(body.subarray(2, 2 + body.readUInt16BE(0))), whole); }
        else if (kind === 8) {
          const codes = []; for (let i = 2; i < body.length;) { const n = body.readUInt16BE(i), t = dec.decode(body.subarray(i + 2, i + 2 + n)); i += n + 3; const ok = TOPIC.test(t) && ws.topics.size < MOST.topics; if (ok) { ws.topics.add(t); if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(ws); } codes.push(ok ? 0 : 0x80); }
          ws.send(Buffer.from([0x90, 2 + codes.length, body[0], body[1], ...codes]));
        } else if (kind === 12) ws.send(Buffer.from([0xd0, 0])); else if (kind === 14) ws.close();
      }
    } catch { ws.close(1002); }
  });
});
// controls are out of date almost at once, so a listener that falls behind misses some rather than getting them late
const pass = (topic, packet) => { for (const ws of listeners.get(topic) || []) if (ws.readyState === 1 && (ws.bufferedAmount < MOST.waiting || packet.length > 200)) ws.send(packet); };

setInterval(() => { for (const ws of wss.clients) ws.count = 0; }, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000);
process.on('SIGTERM', () => { for (const ws of wss.clients) ws.close(1001); web.close(() => process.exit()); setTimeout(() => process.exit(), 3000); });
web.listen(PORT, () => console.log('Relay on port ' + PORT));
