// What the two ends of a link tried, in words that can be pasted into a message. Public addresses are left out, only compared.
const inSdp = d => (d?.sdp || '').split(/\r?\n/).filter(l => l.startsWith('a=candidate:')).map(l => { const p = l.slice(12).split(' '); return { proto: p[2].toLowerCase(), addr: p[4], kind: p[7] }; }).filter(c => c.proto === 'udp');
const isPrivate = a => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd]|fe80)/i.test(a);
const describe = L => { const out = new Set(); for (const c of L) out.add(c.kind === 'relay' ? 'relay' : c.kind === 'srflx' ? 'internet address' : c.addr.endsWith('.local') ? 'local address, hidden by the browser' : isPrivate(c.addr) ? 'local address ' + c.addr : 'direct internet address' + (c.addr.includes(':') ? ' (IPv6)' : '')); return [...out].join('; ') || 'nothing'; };
export async function probe(pc) {
  const mine = inSdp(pc.localDescription), theirs = inSdp(pc.remoteDescription), all = [...(await pc.getStats()).values()], pairs = all.filter(r => r.type === 'candidate-pair'), sum = k => pairs.reduce((n, p) => n + (p[k] || 0), 0);
  const v4 = L => L.filter(c => c.kind === 'srflx' && !c.addr.includes(':')).map(c => c.addr), a = v4(mine), b = v4(theirs);
  return { mine: describe(mine), theirs: describe(theirs), hidden: !mine.some(c => c.kind === 'host' && !c.addr.endsWith('.local')) && !theirs.some(c => c.kind === 'host' && !c.addr.endsWith('.local')),
    router: a.length && b.length ? a.some(x => b.includes(x)) : null, state: pc.iceConnectionState, routes: pairs.length, sent: sum('requestsSent'), answered: sum('responsesReceived'), heard: sum('requestsReceived') };
}
export const words = r => [`Laptop offered: ${r.mine}`, `Phone offered: ${r.theirs}`, `Same router: ${r.router === null ? 'unknown' : r.router ? 'yes' : 'no'}`, `Routes tried: ${r.routes}, checks sent ${r.sent}, answered ${r.answered}, heard from the phone ${r.heard}`, `State: ${r.state}`].join('\n');
