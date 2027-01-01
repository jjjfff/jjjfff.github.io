// How long the game took to open, as plain text that can be copied and sent to whoever is making it faster.
// The steps run one after another, so their times add up to the whole. Downloads run side by side, so theirs do not.
import { store } from './front.js';
const $ = i => document.getElementById(i), t0 = performance.now(), sec = ms => (ms / 1000).toFixed(2).padStart(6) + ' s', steps = [], side = [];
let last = 0, hid = document.hidden, text = '', gpu = ''; document.addEventListener('visibilitychange', () => { hid ||= document.hidden; });
const name = u => decodeURIComponent(new URL(u).pathname.split('/').pop() || 'page');
function add(what, t) { steps.push([what, t - last]); last = t; }
export const mark = what => add(what, performance.now()); // the step that has just ended
export const span = (what, go) => { const a = performance.now(); return Promise.resolve(go()).then(v => { side.push([what, a, performance.now()]); return v; }); }; // work that overlaps other work
const WORLD = { .1: 'light and sky', .3: 'ground textures and near land', .4: 'far hills', .5: 'road', .6: 'walls and fences', .72: 'trees', .82: 'heather and grass', .9: 'rocks', .97: 'wall tops, houses, lamps' };
export const world = v => mark('build: ' + (WORLD[v] || v));
function downloads() {
  const L = performance.getEntriesByType('resource').filter(e => e.startTime < last && !/version\.txt/.test(e.name)), kept = e => e.transferSize < e.encodedBodySize, kb = L => L.some(e => e.encodedBodySize) ? Math.round(L.reduce((a, e) => a + e.encodedBodySize, 0) / 1024) + ' KB' : 'size hidden';
  const row = (n, L) => `${sec(Math.min(...L.map(e => e.startTime)))} to ${sec(Math.max(...L.map(e => e.responseEnd)))}  ${n}, ${kb(L)}${L.every(kept) ? ', kept copy' : L.some(kept) ? ', ' + L.filter(kept).length + ' kept copies' : ''}`;
  const code = L.filter(e => /\.(js|css)$/.test(name(e.name))), rest = L.filter(e => !code.includes(e)), big = rest.filter(e => e.encodedBodySize > 60e3 || !e.encodedBodySize), small = rest.filter(e => !big.includes(e));
  const all = L.filter(e => e.encodedBodySize), n = all.filter(kept).length; return { kind: !all.length ? 'can’t tell if first or repeat' : n > all.length * .8 ? 'REPEAT load (files kept from before)' : n ? 'PARTLY kept files' : 'FIRST load (everything downloaded)', rows: [code.length && row(code.length + ' code files', code), ...big.map(e => row(name(e.name), [e])), small.length && row(small.length + ' small files', small)].filter(Boolean), size: kb(L) };
}
export function card(R) { const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); gpu = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); }
export function finish(about) { // the first pictures: the graphics card does much of its work only when it first has to draw
  const gaps = []; let was = performance.now(); const tick = () => { const t = performance.now(); gaps.push(t - was); was = t; if (gaps.length === 2) { add('first picture', t); show(); } if (gaps.length < 62) return requestAnimationFrame(tick); write(about(), gaps.slice(2)); }; requestAnimationFrame(tick);
}
function show() { const b = $('tLog'); b.innerHTML = `Loaded in ${(last / 1000).toFixed(1)} s<br><b>Copy load log</b>`; b.hidden = location.pathname.startsWith('/race/'); } // the live game keeps it in Settings only
function write(about, gaps) {
  const d = downloads(), n = navigator, nav = performance.getEntriesByType('navigation')[0], paint = performance.getEntriesByName('first-contentful-paint')[0], net = n.connection, build = document.querySelector('script[src*="main.js"]')?.src.split('v=')[1] || 'none', slow = gaps.filter(g => g > 50);
  text = [`PEAK DRIFT LOAD LOG  ${new Date().toLocaleString('en-GB')}`, `Total ${(last / 1000).toFixed(1)} s, ${d.kind}, ${d.size}${hid ? '. NOTE: the page was in the background for part of it' : ''}`,
    `${about}, version ${build}, ${location.hostname}`, `Screen ${innerWidth}x${innerHeight} at ${devicePixelRatio.toFixed(2)}, ${n.hardwareConcurrency} cores, ${n.deviceMemory || '?'} GB, ${gpu}`, `Network ${net ? [net.type, net.effectiveType, net.downlink + ' Mbit/s', net.rtt + ' ms'].filter(Boolean).join(', ') : 'unknown'}`,
    '', 'STEPS, one after another', ...steps.map(([w, t]) => `${sec(t)}  ${w}`), `After that: 60 frames in ${(gaps.reduce((a, b) => a + b, 0) / 1000).toFixed(2)} s, ${slow.length} over 50 ms, longest ${Math.round(Math.max(...gaps))} ms`,
    '', 'AT THE SAME TIME, from and to', `${sec(0)} to ${sec(nav?.responseEnd || 0)}  page`, paint && `${sec(paint.startTime)}            title on screen`, ...d.rows, ...side.map(([w, a, b]) => `${sec(a)} to ${sec(b)}  ${w}`)].filter(q => q != null).join('\n');
  const old = store.get('loads', []); store.set('loads', [text, ...old].slice(0, 3)); // the last three, so that a first load and a repeat one can be sent together
}
async function copy(b) {
  const all = store.get('loads', []), t = (text && all[0] !== text ? [text, ...all] : all).join('\n\n----------------\n\n') || 'No load has been timed yet'; let done = false;
  try { await navigator.clipboard.writeText(t); done = true; } catch { }
  const p = document.createElement('div'); p.id = 'logBox'; p.innerHTML = '<p>Press and hold the text, then choose Select all and Copy.</p><textarea readonly></textarea><button>Done</button>'; const a = p.children[1]; a.value = t;
  if (!done) { document.body.append(p); a.focus(); a.select(); try { done = document.execCommand('copy'); } catch { } if (done) p.remove(); else p.children[2].onclick = () => p.remove(); }
  if (done) { const h = b.innerHTML; if (b.dataset.said) return; b.dataset.said = 1; b.textContent = 'Copied'; setTimeout(() => { b.innerHTML = h; delete b.dataset.said; }, 1800); }
}
for (const i of ['tLog', 'sLog']) $(i).onclick = e => { e.stopPropagation(); copy($(i)); };
add('fetch and start the code', t0);
