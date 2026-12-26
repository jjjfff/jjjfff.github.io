// Peak Drift relay. A laptop and up to eight phones meet in a room named by the code in the QR code. It introduces them, so that they can
// try to link directly, and passes the phones' controls along when they can't. Nothing is stored or logged.
//
//   wss://…/room/CODE?as=laptop&id=ID      wss://…/room/CODE?as=phone&id=ID
//
// Each phone gets a channel number. Between the relay and the laptop, text is "number|text" and bytes start with a number byte.
// The relay's own notes to the laptop are {"hello": phone id} and {"bye": true}, and to a phone {"laptop": laptop id, or "" when it has gone}.
import { DurableObject } from 'cloudflare:workers';

const PAGES = [/^https:\/\/jjjfff\.github\.io$/, /^http:\/\/localhost(:\d+)?$/], PHONES = 8, BYTES = 64, TEXT = 16384;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), code = url.pathname.match(/^\/room\/([a-z0-9]{10})$/)?.[1], as = url.searchParams.get('as'), id = url.searchParams.get('id');
    if (!code) return new Response('Peak Drift relay is running.\n', { status: url.pathname === '/' ? 200 : 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for WebSockets.\n', { status: 426 });
    if (!PAGES.some(p => p.test(req.headers.get('Origin') || ''))) return new Response('Not from this page.\n', { status: 403 });
    if (!['laptop', 'phone'].includes(as) || !/^[a-z0-9]{12}$/.test(id || '')) return new Response('Bad request.\n', { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
  },
};

export class Room extends DurableObject {
  laptop() { return this.ctx.getWebSockets('laptop').find(w => w.readyState === 1 && !w.deserializeAttachment().old); }
  phones() { return this.ctx.getWebSockets('phone').filter(w => w.readyState === 1 && !w.deserializeAttachment().old); }
  // a newer socket takes the place of an older one of the same device, whose closing must then not be announced
  retire(w) { w.serializeAttachment({ ...w.deserializeAttachment(), old: true }); w.close(4000, 'replaced'); }

  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id'), [ours, theirs] = Object.values(new WebSocketPair());
    if (q.get('as') === 'laptop') {
      const was = this.laptop(); if (was) this.retire(was);
      this.ctx.acceptWebSocket(theirs, ['laptop']); theirs.serializeAttachment({ id });
      for (const p of this.phones()) { const a = p.deserializeAttachment(); theirs.send(`${a.n}|${JSON.stringify({ hello: a.id })}`); p.send(JSON.stringify({ laptop: id })); }
    } else {
      const same = this.phones().find(w => w.deserializeAttachment().id === id), others = this.phones().filter(w => w !== same);
      if (others.length >= PHONES) return new Response('Full.\n', { status: 409 });
      if (same) this.retire(same); const used = new Set(others.map(w => w.deserializeAttachment().n)); let n = same ? same.deserializeAttachment().n : 1; while (used.has(n)) n++;
      this.ctx.acceptWebSocket(theirs, ['phone']); theirs.serializeAttachment({ id, n });
      const l = this.laptop(); l?.send(`${n}|${JSON.stringify({ hello: id })}`); theirs.send(JSON.stringify({ laptop: l ? l.deserializeAttachment().id : '' }));
    }
    return new Response(null, { status: 101, webSocket: ours });
  }

  webSocketMessage(w, m) {
    const a = w.deserializeAttachment(), text = typeof m === 'string'; if (a.old) return; if ((text ? m.length : m.byteLength) > (text ? TEXT : BYTES)) return w.close(1009, 'too long');
    if (a.n) { // from a phone
      const l = this.laptop(); if (!l) return; if (text) return l.send(`${a.n}|${m}`);
      const b = new Uint8Array(m.byteLength + 1); b[0] = a.n; b.set(new Uint8Array(m), 1); return l.send(b);
    }
    const n = text ? +m.slice(0, m.indexOf('|')) : new Uint8Array(m)[0], p = this.phones().find(p => p.deserializeAttachment().n === n); p?.send(text ? m.slice(m.indexOf('|') + 1) : m.slice(1));
  }

  webSocketClose(w) { this.gone(w); }
  webSocketError(w) { this.gone(w); }
  gone(w) {
    const a = w.deserializeAttachment(); if (a.old) return; w.serializeAttachment({ ...a, old: true });
    if (a.n) this.laptop()?.send(`${a.n}|${JSON.stringify({ bye: true })}`); else for (const p of this.phones()) p.send(JSON.stringify({ laptop: '' }));
    try { w.close(1000); } catch { /* already closed */ }
  }
}
