// The front of the game: the title, the course map, and the car on show while the course is built.
// It has no 3D code in it and imports almost nothing, so it is on screen and answering taps before the rest of the game has arrived.
import { COURSES, MAP, PLACES } from './courses.js';
import { sound } from './menus.js';
const $ = i => document.getElementById(i), NS = 'http://www.w3.org/2000/svg', el = (n, at = {}, kids = []) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); e.append(...kids); return e; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('moorloop-beta.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('moorloop-beta.' + k, JSON.stringify(v)); } catch { } } };
export const PAINTS = { Silver: ['#b4b8be', .88, .24], Black: ['#08080a', .3, .2], Red: ['#a80a0c', 0, .3], Blue: ['#0f3f8c', .5, .26], Green: ['#0f4a30', .45, .26], Yellow: ['#e2ac08', 0, .3], Chalk: ['#b3b1a8', 0, .32], Orange: ['#d1480a', 0, .3], White: ['#d4d4ce', 0, .28], Violet: ['#3d1a5c', .5, .26] }; // colour, metal, roughness
export const CARS = { Sport: 'Sports car', Tor: 'Varkane Tor', Merlin: 'Varkane Merlin', Crag: 'Varkane Crag' }; // the cars you can choose. Only the first comes in your colour
export const tagOf = k => k === 'Sport' ? '' : ' ' + k.toLowerCase(); // each car keeps its own times: this goes after the name of the course
export const next = (() => { try { const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('route')) return null; history.replaceState(null, '', location.pathname + location.search); return q; } catch { return null; } })(); // set when the game has just reloaded itself to change course
const saved = store.get('set', {}), fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

export const TRY = document.documentElement.dataset.try === 'sam'; // a page that is only for trying Sam out, see chase.js
export const front = { quick: !next, /* opened afresh, not reloaded for another course: straight into a battle */ onPlay() { }, onMenu() { }, onSanta() { }, onMission() { }, on: true, at: '', mode: ['xmas', 'battle'].includes(next?.get('mode')) ? next.get('mode') : '', onMode() { }, onBattle() { }, route: COURSES[next?.get('route')] ? next.get('route') : COURSES[saved.route] && !COURSES[saved.route].mission ? saved.route : COURSES[saved.home] ? saved.home : TRY ? 'Moor triangle' : 'Hill climb', paint: PAINTS[next?.get('paint')] ? next.get('paint') : PAINTS[saved.paint] ? saved.paint : 'Silver', car: CARS[next?.get('ride')] ? next.get('ride') : TRY ? 'Crag' : CARS[saved.car] ? saved.car : 'Sport', onPaint() { }, onCar() { }, onScreen() { }, onRace() { }, onTwo() { }, onParty() { }, onWatch() { }, onCourse: null, onMap() { } }; sound.on = saved.sound !== 'Off';
let from = '', picked; front.picked = new Promise(r => { picked = r; }); // settles once there is a course to build

function show(at) {
  if (front.at === at) return; front.at = at; front.on = !!at && at !== 'home' && at !== 'play'; const f = $('front'); f.hidden = !at; f.dataset.at = at; for (const s of f.querySelectorAll('section')) s.hidden = s.id !== 'f-' + (at === 'home' ? 'garage' : at === 'play' ? 'title' : at); // home is the same screen with the real course behind it
  if (at === 'map') { size(); choose(front.route, true); } front.onScreen(at);
}
front.close = () => show(''); front.show = at => { if (front.at !== at) from = front.at; show(at); }; front.up = () => show(from); // another screen over the first one, and back again
front.home = () => show('home'); front.play = () => { $('tLoad').hidden = true; $('tRow').hidden = false; show('play'); }; /* the title over a battle that is already going on */ front.map = done => { from = front.at; front.onCourse = done; show('map'); }; front.done = () => show(from); // the map again, from the first screen and back
front.about = (route, line, players) => { front.route = route; $('fCourse').textContent = COURSES[route].name || route; $('fSum').textContent = line; for (const [id, n] of [['fRace', '1'], ['fTwo', '2'], ['fParty', 'party']]) $(id).classList.toggle('main', players === n || n === '1' && !players); };
front.progress = (msg, v) => { $('lm').textContent = $('tm').textContent = msg; if (v !== undefined) $('lp').value = $('tp').value = v; };
front.fail = () => { $('lm').textContent = $('tm').textContent = 'The game did not load. Reload the page to try again.'; $('lp').hidden = $('tp').hidden = true; if (front.at !== 'garage' && front.at !== 'title') show('garage'); };
front.ready = () => { $('load').hidden = true; $('fRow').hidden = $('fChange').hidden = false; $('fArms').hidden = front.mode === 'xmas'; $('f-garage').classList.add('ready'); };

// ---------------------------------------------------------------- paint
{ const box = $('fPaint'); for (const k in PAINTS) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', k); b.dataset.v = k; b.style.setProperty('--c', PAINTS[k][0]); b.onclick = () => paint(k); box.append(b); } }
function paint(k) { front.paint = k; for (const b of $('fPaint').children) b.setAttribute('aria-checked', b.dataset.v === k); $('fName').textContent = k; store.set('set', { ...store.get('set', {}), paint: k }); front.onPaint(k); }
{ const box = $('fRide'); for (const k in CARS) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = k; b.textContent = CARS[k]; b.onclick = () => { if (front.car !== k) ride(k); }; box.append(b); } }
function ride(k, first) { front.car = k; for (const b of $('fRide').children) b.setAttribute('aria-checked', b.dataset.v === k); $('fColour').hidden = k !== 'Sport'; if (first) return; store.set('set', { ...store.get('set', {}), car: k }); front.onCar(k); }
front.ride = k => ride(k); front.wait = on => { for (const b of $('fRow').children) b.disabled = on; $('fRide').classList.toggle('busy', on); };

// ---------------------------------------------------------------- the map
const svg = $('fSvg'), roads = {}, tags = [], view = { x: MAP.x, y: MAP.y, w: MAP.w, h: MAP.h }; let run = 0, box = { w: 1, h: 1 };
{ svg.append(el('image', { href: MAP.file, x: MAP.x, y: MAP.y, width: MAP.w, height: MAP.h, preserveAspectRatio: 'none' }));
  for (const k in COURSES) { const d = COURSES[k].d, hit = el('path', { d, class: 'hit' }); hit.onclick = () => choose(k); roads[k] = el('g', { class: 'road' }, [el('path', { d, class: 'edge' }), el('path', { d, class: 'way', pathLength: 100 }), hit]); svg.append(roads[k]); }
  for (const [name, x, y, dx, dy] of PLACES) { const t = el('text', { 'text-anchor': 'middle' }); t.textContent = name; tags.push([t, x, y, dx, dy]); svg.append(t); }
  for (const k in COURSES) { const c = COURSES[k], b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), t = document.createElement('em'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = k; n.textContent = c.name || k; s.textContent = c.km.toFixed(1) + (c.oneWay ? ' km, one way' : ' km a lap'); b.append(n, s, t); b.onclick = () => choose(k); $('fList').append(b); } }
const start = el('g', { class: 'start' }, [el('circle', { r: 7 }), el('path', { d: 'M-3 -3.4h3v3.4h3v3.4h-3v-3.4h-3z' })]), car = el('circle', { class: 'car', r: 4.4 }); svg.append(car, start);
function bounds(k) { const p = COURSES[k].d.slice(1).split(' ').map(q => q.split(',').map(Number)), X = p.map(q => q[0]), Y = p.map(q => q[1]); return { p, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }
function aim(k) { // the course fills the frame, and the frame never leaves the map
  const b = bounds(k), a = box.w / box.h; let w = Math.max((b.x1 - b.x0) * 1.24, (b.y1 - b.y0) * 1.42 * a); w = Math.min(w, MAP.w, MAP.h * a); const h = w / a; return { x: clamp((b.x0 + b.x1 - w) / 2, 0, MAP.w - w), y: clamp((b.y0 + b.y1 - h) / 2, MAP.y, MAP.y + MAP.h - h), w, h };
}
function frame() { // roads and labels keep their size on screen while the map grows under them
  const k = view.w / box.w; svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`); svg.style.setProperty('--k', k);
  for (const [t, x, y, dx, dy] of tags) { t.setAttribute('x', x + dx * k); t.setAttribute('y', y + dy * k); const u = (x - view.x) / k + dx, v = (y - view.y) / k + dy; t.style.opacity = u < 48 || u > box.w - 48 || v < 20 || v > box.h - 10 || (box.w > innerWidth - 2 && u < 140 && v < 76) ? 0 : 1; } // a label that would be cut off is left out const [x, y] = start.at; start.setAttribute('transform', `translate(${x} ${y}) scale(${k * 1.25})`); car.setAttribute('r', 5 * k);
}
function size() { const r = $('fRelief').getBoundingClientRect(); if (r.width) box = { w: r.width, h: r.height }; }
function choose(k, now) {
  front.route = k; const c = COURSES[k]; for (const r in roads) roads[r].classList.toggle('on', r === k); svg.append(roads[k], car, start, ...tags.map(t => t[0])); start.at = bounds(k).p[0];
  for (const b of $('fList').children) { const on = b.dataset.v === k; b.setAttribute('aria-checked', on); if (on) b.scrollIntoView({ block: 'nearest' }); const L = store.get('laps', {}), t = COURSES[b.dataset.v].best.map(q => L[q + tagOf(front.car)]?.[0]?.t).filter(Boolean); b.lastChild.textContent = t.length ? 'Best ' + fmt(Math.min(...t)) : ''; }
  $('fText').textContent = c.text; { const n = c.e.length - 1, P = c.e.map((v, i) => `${(i / n * 300).toFixed(1)} ${(44 - v / 300 * 40).toFixed(1)}`).join('L'); $('fHill').innerHTML = `<path class="fill" d="M0 48L${P}L300 48Z"/><path class="top" d="M${P}"/>`; $('fClimb').textContent = c.up + ' m of climbing'; }
  car.replaceChildren(); if (!still) car.append(el('animateMotion', { dur: c.km * .9 + 's', repeatCount: 'indefinite', path: c.d })); else car.setAttribute('cx', -99);
  size(); const to = aim(k), from = { ...view }, t0 = performance.now(), id = ++run; if (now || still) { Object.assign(view, to); frame(); return; }
  const go = t => { if (id !== run) return; const u = clamp((t - t0) / 650, 0, 1), e = 1 - (1 - u) ** 3; for (const q in to) view[q] = from[q] + (to[q] - from[q]) * e; frame(); if (u < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
}
addEventListener('resize', () => { if (front.at === 'map') { size(); choose(front.route, true); } });

// ---------------------------------------------------------------- moving between them
function garage() { $('fCourse').textContent = COURSES[front.route].name || front.route; show('garage'); picked(front.route); }
const mode = m => { front.mode = m; document.body.classList.toggle('xmas', m === 'xmas'); document.body.classList.toggle('battle', m === 'battle'); $('fGo').textContent = m === 'xmas' ? 'Chase on this road' : m ? 'Battle on this course' : goText; $('fArms').textContent = m ? 'Normal race' : 'Battle mode'; }, goText = $('fGo').textContent; if (front.mode) mode(front.mode);
$('f-title').onclick = e => { if (front.at === 'play' && (e.target.id === 'tPlay' || !e.target.closest('button'))) front.onPlay(); }; $('tTwo').onclick = () => front.onTwo(); $('tMenu').onclick = () => front.onMenu(); $('tMission').onclick = $('fMission').onclick = () => front.onMission(); $('tBlock').onclick = () => front.onBlock('Lights out'); $('tBlock2').onclick = () => front.onBlock('Lights out 2'); $('fSanta').onclick = () => front.onSanta(); $('fMode').onclick = () => front.onMode(); $('fArms').onclick = () => { mode(front.mode ? '' : 'battle'); front.onBattle(); };
$('fGo').onclick = () => { if (front.onCourse) { front.onCourse(front.route); return; } garage(); };
$('fBack').onclick = () => { if (front.onCourse) front.done(); else show('title'); };
$('fRace').onclick = () => front.onRace(); $('fWatch').onclick = () => front.onWatch(); $('fTwo').onclick = () => front.onTwo(); $('fParty').onclick = () => front.onParty(); $('fChange').onclick = () => front.onMap(); $('fSet').onclick = () => { $('settings').hidden = false; }; $('fFull').onclick = () => $('full').click(); if (!document.fullscreenEnabled) $('fFull').hidden = true;
addEventListener('error', e => { if (/main\.js(\?|$)/.test(e.target?.src)) front.fail(); }, true);
for (const f of [(front.car === 'Sport' ? 'car' : front.car.toLowerCase()) + '.bin', ...(store.get('set', {}).animals === 'Off' ? [] : ['wildlife.bin'])]) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href: f })); // your car and the animals, ahead of the code that uses them
paint(front.paint); ride(front.car, true); if (next) garage(); else { mode('battle'); show('title'); picked(front.route); }
