// Game controllers: what is connected, what its buttons are called, and what the player is pressing, in one shape whatever the make.
// Joy-Cons need care. A browser joins a left and a right one into a single controller, so in a two player game that one is split again,
// half each, held sideways. A Joy-Con held sideways has no triggers under the fingers, so its face buttons are the pedals.
const NONE = { value: 0, pressed: false }, dead = v => Math.abs(v) > .12 ? Math.sign(v) * (Math.abs(v) - .12) / .88 : 0;
const NAMES = { // what is printed on the buttons
  xbox: { gas: 'RT', brake: 'LT', hand: 'A', cam: 'Y', up: 'RB', dn: 'LB', reset: 'View', pause: 'Menu', ok: 'A', back: 'B', gun: 'X', rocket: 'B' },
  play: { gas: 'R2', brake: 'L2', hand: '✕', cam: '△', up: 'R1', dn: 'L1', reset: 'Create', pause: 'Options', ok: '✕', back: '○', gun: '□', rocket: '○' },
  switch: { gas: 'ZR', brake: 'ZL', hand: 'B', cam: 'X', up: 'R', dn: 'L', reset: '−', pause: '+', ok: 'A', back: 'B', gun: 'Y', rocket: 'A' },
  left: { gas: '▼', brake: '◀', hand: 'SR', cam: 'the stick', up: '▶', dn: '▲', reset: 'L', pause: '−', ok: '▼', back: '◀', gun: 'SL', rocket: '▶' },
  right: { gas: 'X', brake: 'A', hand: 'SR', cam: 'the stick', up: 'Y', dn: 'B', reset: 'R', pause: '+', ok: 'X', back: 'A', gun: 'SL', rocket: 'Y' }
};
const FULL = { gas: [7], brake: [6], hand: [0], cam: [3], up: [5, 1], dn: [4, 2], reset: [8], pause: [9], ok: [0], back: [1], gun: [2], rocket: [1] }, SIDE = { gas: [1, 7], brake: [0], hand: [5], cam: [10], up: [3], dn: [2], reset: [8], pause: [9], ok: [1], back: [0], gun: [4], rocket: [3] };
const HALF = { left: { x: a => a[1], y: a => -a[0], b: { 0: 14, 1: 13, 2: 12, 3: 15, 4: 18, 5: 19, 8: 4, 9: 8, 10: 10 } }, right: { x: a => -a[3], y: a => a[2], b: { 0: 1, 1: 3, 2: 0, 3: 2, 4: 20, 5: 21, 7: 7, 8: 5, 9: 9, 10: 11 } } }; // turning half of a joined pair on its side
export const kindOf = g => { const id = g.id; if (/L\+R/.test(id)) return 'switch'; if (/2006/.test(id) && /57e/i.test(id) || /Joy-?Con \(L\)/i.test(id)) return 'left'; if (/2007/.test(id) && /57e/i.test(id) || /Joy-?Con \(R\)/i.test(id)) return 'right'; return /57e|nintendo|switch|joy-?con/i.test(id) ? 'switch' : /54c|sony|playstation|dual(shock|sense)/i.test(id) ? 'play' : 'xbox'; };
const paired = g => /L\+R/.test(g.id) && g.buttons.length > 20; // two Joy-Cons that the browser has joined into one controller
function view(g, kind, half) {
  const H = half && HALF[half], at = i => { const j = H ? H.b[i] : i; return j === undefined ? NONE : g.buttons[j] || NONE; }, a = g.axes, side = kind === 'left' || kind === 'right', map = side ? SIDE : kind === 'switch' ? { ...FULL, ok: [1], back: [0] } : FULL;
  const pad = { key: g.index + (half || ''), pair: !half && paired(g), whole: half ? g.index + '' : '', kind, side, names: NAMES[kind], x: dead(H ? H.x(a) : a[0] || 0), y: dead(H ? H.y(a) : a[1] || 0), ax: 0, ay: 0, v: {}, dir: { left: 0, right: 0, up: 0, down: 0 } };
  for (const k in map) pad.v[k] = Math.max(...map[k].map(i => at(i).value || (at(i).pressed ? 1 : 0)));
  { const rx = side ? 0 : dead(a[2] || 0), ry = side ? 0 : dead(a[3] || 0), r = Math.hypot(rx, ry) > Math.hypot(pad.x, pad.y); pad.ax = r ? rx : pad.x; pad.ay = r ? ry : pad.y; } // aiming: either stick will do
  const d = side ? [0, 0, 0, 0] : [12, 13, 14, 15].map(i => at(i).pressed), x = H ? pad.x : Math.abs(a[2] || 0) > Math.abs(pad.x) && !side ? a[2] : pad.x, y = H ? pad.y : Math.abs(a[3] || 0) > Math.abs(pad.y) && !side ? a[3] : pad.y, tilt = Math.max(Math.abs(x), Math.abs(y)) > .55; if (tilt) { if (Math.abs(x) > Math.abs(y)) pad.dir[x < 0 ? 'left' : 'right'] = 1; else pad.dir[y < 0 ? 'up' : 'down'] = 1; }
  if (d[0]) pad.dir.up = 1; if (d[1]) pad.dir.down = 1; if (d[2]) pad.dir.left = 1; if (d[3]) pad.dir.right = 1;
  pad.used = pad.dir.left || pad.dir.right || pad.dir.up || pad.dir.down || Object.values(pad.v).some(v => v > .3); return pad;
}
// every controller, first player's first. two: a joined pair of Joy-Cons that is the only controller becomes one for each player.
// 'each': a joined pair is given three times, as one controller and as each of its halves, and party.js knows which of them somebody is using
export function readPads(two) {
  let L = []; try { L = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected && g.buttons.length); } catch { } // some pages are not allowed to look
  if (two === 'each') return L.flatMap(g => [...(paired(g) ? ['left', 'right'].map(h => view(g, h, h)) : []), view(g, kindOf(g))]);
  if (two && L.length === 1 && paired(L[0])) return [view(L[0], 'left', 'left'), view(L[0], 'right', 'right')]; return L.map(g => view(g, kindOf(g)));
}
// remembers what was held last time, so that a press counts once
export function presses() { const was = new Map(); return { read(p) { const o = was.get(p.key) || {}, h = {}; for (const k in p.v) h[k] = p.v[k] > .5 && !o[k]; was.set(p.key, Object.fromEntries(Object.entries(p.v).map(([k, v]) => [k, v > .5]))); return h; }, sync(L) { for (const p of L) this.read(p); } }; }
