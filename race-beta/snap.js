// The screenshot button: saves what is on screen, with a strip underneath that says where the car and the camera are.
// The strip is plain key=value words, drawn into the picture so that marking it up or sending it on cannot lose them.
// To go back to the same spot, open the game with #go=shot& and the same words joined by &. See reopen() at the end.
import * as T from 'three';
import { CHANGING, oldLook } from './look.js';
const $ = i => document.getElementById(i), n1 = (v, d = 1) => String(+v.toFixed(d)), deg = 180 / Math.PI;
const VIEWS = ['chase', 'low', 'bonnet', 'cabin', 'orbit', 'drone'];
const saver = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null; // inside Claude a page may only save files through this

// ---------------------------------------------------------------- in words
const angles = q => { const e = new T.Euler().setFromQuaternion(q, 'YXZ'); return [e.y, e.x, e.z].map(a => n1(a * deg, 2)).join(); }; // turn, tilt up, lean
const spot = v => v.map(x => n1(x, 2)).join();
function device() { const u = navigator.userAgent, os = /Android [\d.]+|iPhone OS [\d_]+|Windows|Mac OS X|Linux/.exec(u)?.[0] || '', b = /(SamsungBrowser|Edg|Firefox|CriOS|Chrome|Version)\/\d+/.exec(u)?.[0] || ''; return [os, b].join('/').replace(/ /g, '_'); }
function details(g) {
  const { car, trk, cam, S, pack, race, look, lens, film, duo, sky2 } = g, me = pack.me, two = duo.live, c = two ? duo.cams[0] : cam, heli = g.sky.heli, m = g.moments, L = [];
  L.push(`route=${S.route.replace(/ /g, '+')}`, `ride=${S.car}`, `paint=${S.paint}`, `at=${n1(car.cg.s)}`, `side=${n1(car.cg.lat, 2)}`, `car=${spot(car.p)}`, `turn=${angles(new T.Quaternion(...car.q))}`, `kmh=${n1(car.vf * 3.6)}`, `gear=${car.gear}`);
  L.push(`cam=${spot(c.position.toArray())}`, `aim=${angles(c.quaternion)}`, `fov=${n1(c.fov, 2)}`, `view=${film.on ? 'film,' + film.kind : VIEWS[S.cam]}`);
  if (two) L.push(`players=${duo.n}`, ...duo.cams.slice(1, duo.n).flatMap((c, i) => [`cam${i + 2}=${spot(c.position.toArray())}`, `aim${i + 2}=${angles(c.quaternion)}`, `fov${i + 2}=${n1(c.fov, 2)}`]), `halves=${duo.layout}`);
  L.push(`time=${S.time}`, `weather=${g.weatherNow()}`); if (S.time === CHANGING || g.weatherNow() === CHANGING) L.push(`sky=${sky2.turn},${n1(sky2.p, 3)}`); L.push(`clock=${n1(g.now)}`);
  L.push(`state=${g.state}`, `phase=${race.phase},${n1(race.t)}`, `t=${n1(pack.t, 2)}`, `run=${n1(me.prog)}`, `laps=${pack.laps}`, `level=${S.level}`, `animals=${S.animals}`);
  pack.cars.forEach((e, i) => { const f = Math.atan2(-e.car.m[2], -e.car.m[8]) * deg; L.push(`${e.name}=${n1(e.car.cg.s)},${n1(e.car.cg.lat)},${n1(f, 0)},${n1(e.car.vf * 3.6, 0)}${e.out ? ',out' : ''}`); }); // the other players are in the first of these
  if (heli.live) L.push(`heli=${heli.mode},${spot([...heli.p])}`); if (m.live || m.fw?.live?.length) L.push(`event=${m.fw ? 'fireworks' : m.mode + (m.p ? ',' + spot([...m.p]) : '')}`);
  L.push(`screen=${innerWidth}x${innerHeight}x${n1(devicePixelRatio, 2)}`, `detail=${Math.round(look.px)},${look.view},${lens.q},${look.msaa}`, `fps=${g.fps}`, `on=${device()}`);
  const made = new Date(document.lastModified); if (Date.now() - made > 6e4) L.push(`version=${made.toISOString().slice(0, 16)}`); return L;
}

// ---------------------------------------------------------------- the picture
let face = null; // the typeface, carried inside the picture because a picture cannot fetch one
const font = () => face ||= (async () => {
  let css = ''; for (const l of document.querySelectorAll('link[rel=stylesheet]')) { const t = await (await fetch(l.href)).text(); for (const f of t.match(/@font-face\s*{[^}]*}/g) || []) { if (/unicode-range/.test(f) && !/U\+0+\b|U\+0000|U\+0-/i.test(f)) continue; const u = /url\((['"]?)([^'")]+)\1\)/.exec(f); if (!u) continue; const b = await (await fetch(new URL(u[2], l.href))).blob(); css += f.replace(u[0], `url(${await new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = n; r.readAsDataURL(b); })})`); } } return css; })().catch(() => '');
const within = (p, ms, or) => Promise.race([p, new Promise(r => setTimeout(r, ms, or))]);
function readings(paused) { // everything drawn over the road (dials, buttons, messages), copied as it is at this instant
  const live = document.body, copy = live.cloneNode(true), a = live.querySelectorAll('canvas'), b = copy.querySelectorAll('canvas');
  b.forEach((c, i) => { if (a[i].id === 'c' || a[i].id === 'show' || !a[i].width || !a[i].getClientRects().length) return c.remove(); const im = document.createElement('img'); im.src = a[i].toDataURL(); im.id = c.id; im.className = c.className; c.replaceWith(im); });
  { const v = live.querySelectorAll('input'); copy.querySelectorAll('input').forEach((e, i) => e.setAttribute('value', v[i].value)); } // where the replay's slider has got to
  for (const e of copy.querySelectorAll(`script,style,[hidden],#front,#snap${paused ? ',#menu' : ''}`)) e.remove(); copy.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const rules = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n').replace(/url\([^)]*\)/g, 'none'); return { rules, page: new XMLSerializer().serializeToString(copy), w: innerWidth, h: innerHeight };
}
async function over({ rules, page, w, h }) { // the same size as the screen, so that the layout for that size is used, and drawn larger afterwards without blurring
  const css = `${await within(font(), 2500, '')}${rules}\nbody{background:none!important;width:${w}px;height:${h}px}*{animation:none!important;transition:none!important}`.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><style>${css}</style><foreignObject width="${w}" height="${h}">${page}</foreignObject></svg>`); await within(im.decode(), 4000); return im;
}
async function picture(road, shown, title, words) {
  const { w, h } = shown, k = Math.max(road.width / w, 1500 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), size = Math.round(Math.max(W, H) * .0145), lead = Math.round(size * 1.4), pad = size;
  const c = document.createElement('canvas'), g = c.getContext('2d'), mono = `600 ${size}px ui-monospace,"Roboto Mono","Droid Sans Mono",Menlo,Consolas,monospace`; g.font = mono; const lines = ['']; for (const q of words) { const s = lines.at(-1), t = s ? s + '  ' + q : q; if (s && g.measureText(t).width > W - pad * 2) lines.push(q); else lines[lines.length - 1] = t; }
  c.width = W; c.height = H + pad * 2 + lead * (lines.length + 1.2) | 0; g.fillStyle = '#14171a'; g.fillRect(0, 0, W, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(road, 0, 0, W, H);
  try { g.drawImage(await over(shown), 0, 0, W, H); } catch (e) { console.warn('The dials are missing from the picture', e); }
  g.textBaseline = 'top'; g.fillStyle = '#fff'; g.font = `700 ${size * 1.1 | 0}px Saira,system-ui,sans-serif`; g.fillText(title, pad, H + pad, W - pad * 2); g.font = mono; g.fillStyle = '#dfe3e6'; lines.forEach((s, i) => g.fillText(s, pad, H + pad + lead * (i + 1.3)));
  return new Promise((y, n) => c.toBlob(b => b ? y(b) : n(new Error('no picture')), 'image/jpeg', .93));
}

// ---------------------------------------------------------------- saving it
async function save(file, pause) { // true once it is saved, null if you said no, false if this browser will not let the page do it
  if (saver) { const d = await within(saver, 3000, null); if (d) { pause(); /* Claude asks before it saves */ try { await d.save({ filename: file.name, data: file }); return true; } catch (e) { console.warn(e); return e?.code === 'declined' ? null : false; } } }
  if (window.top !== window.self) return false; const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); return true;
}
export function makeSnap(g) {
  let want = false, busy = false, timer = 0; const box = document.createElement('div'); box.id = 'snap'; box.hidden = true; box.setAttribute('role', 'status'); document.body.append(box);
  const button = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; return b; }, shut = () => { box.hidden = true; box.className = ''; const i = box.querySelector('img'); if (i) URL.revokeObjectURL(i.src); box.replaceChildren(); };
  function tell(text, file, big) { // a small note while you drive on, or the whole picture when it has to be saved by hand
    clearTimeout(timer); shut(); const p = document.createElement('p'); p.textContent = text; box.append(p); if (file) { const i = document.createElement('img'); i.alt = 'Your screenshot'; i.src = URL.createObjectURL(file); box.prepend(i); if (navigator.canShare?.({ files: [file] })) box.append(button('Share', () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') tell('This browser would not share it. Press and hold the picture to save it.', file, true); }))); }
    if (big) { box.className = 'big'; g.pause(); box.append(button('Close', shut)); } else timer = setTimeout(shut, file ? 7000 : 4000); box.hidden = false; }
  box.addEventListener('contextmenu', e => e.stopPropagation()); // so that pressing and holding the picture brings up the phone's own menu
  const S = { ask() { if (busy || want) return; want = true; if (g.state === 'pause') g.redraw(); } };
  S.grab = async () => { // called straight after a frame is drawn, the only time the picture can be read
    if (!want) return; want = false; busy = true;
    try {
      const src = g.R.domElement, road = document.createElement('canvas'); road.width = src.width; road.height = src.height; road.getContext('2d').drawImage(src, 0, 0); const words = details(g), shown = readings(g.state === 'pause'), d = new Date(), two = x => String(x).padStart(2, '0');
      const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, time = [d.getHours(), d.getMinutes(), d.getSeconds()].map(two); navigator.vibrate?.(20); tell('Taking a screenshot');
      const blob = await picture(road, shown, `Peak Drift, ${g.S.route}, ${(Math.max(0, g.pack.me.prog) / 1000).toFixed(2)} km from the start, ${day} ${time.join(':')}`, words), file = new File([blob], `peak-drift-${day}-${time.join('')}.jpg`, { type: 'image/jpeg' });
      S.last = { file, words }; const ok = await save(file, g.pause); if (ok) tell('Screenshot saved', file); else if (ok === null) tell('Not saved'); else tell('Press and hold the picture to save it', file, true);
    } catch (e) { console.error(e); tell('The screenshot did not work. Please try again.'); } finally { busy = false; }
  };
  for (const id of ['bShot', 'rpShot', 'shot']) { const b = $(id); b.addEventListener('pointerup', e => { if (e.pointerType === 'touch') { b.t = e.timeStamp; S.ask(); } }); b.addEventListener('click', e => { b.blur(); if (!(e.timeStamp - b.t < 900)) S.ask(); }); } // a second finger never makes a click, and the first is usually steering
  addEventListener('keydown', e => { if (e.code === 'KeyX' && !e.repeat && !e.ctrlKey && !e.metaKey && !g.front.on) S.ask(); });
  return S;
}

// ---------------------------------------------------------------- going back to where a screenshot was taken
// q: the words under the picture. Everything stands still, seen from the same place, until a key or the road is pressed. &from=2 looks from player 2's side.
// Not brought back: dents, fallen trees, and where the helicopter, planes and fireworks had got to.
export function reopen(g, q) {
  const { car, trk, S, pack, race, film, lap, look, lens, sky2 } = g, nums = k => q.get(k)?.split(',').map(Number), num = (k, d) => q.has(k) ? +q.get(k) : d, turned = a => new T.Quaternion().setFromEuler(new T.Euler(a[1] / deg, a[0] / deg, a[2] / deg, 'YXZ'));
  const go = (e, v) => { const c = e.car, m = c.m; c.rot(); c.v = [-m[2] * v, -m[5] * v, -m[8] * v]; for (const w of c.wh) w.w = v / w.R; c.speed = Math.abs(c.vf = v); trk.ground(c.p[0], c.p[2], c.cg); e.s = c.cg.s; }, sample = s => trk.ix(Math.round(s / trk.ds));
  S.players = '1'; if (q.has('look')) [S.time, S.weather] = oldLook(q.get('look')); for (const k of ['time', 'weather', 'level', 'laps', 'animals']) if (q.has(k)) S[k] = q.get(k); g.herd(); const view = q.get('view') || 'chase', onFilm = view.startsWith('film'), [phase, since] = (q.get('phase') || 'go,9').split(','); S.cam = Math.max(0, VIEWS.indexOf(view));
  g.toGrid(); g.start(); if (phase === 'lights') g.lights(); film.grid = phase === 'intro'; film.on = onFilm; lap.demo = onFilm; lap.self = false; if (onFilm && phase !== 'intro') film.look = { kind: 'chase' }; if (phase !== 'ready') race.phase = phase; race.t = +since; pack.on = phase === 'go'; pack.t = num('t', 0); lap.n = Math.max(0, Math.floor(num('run', 0) / trk.L)); $('cap').classList.remove('on');
  for (const e of pack.all) e.car.step(1 / 60); // so that the engine and tyres have readings to show
  const at = num('at', trk.s0), v = num('kmh', 0) / 3.6; pack.put(pack.me, sample(at), num('side', 0), 0); if (nums('car')) car.p = nums('car'); if (nums('turn')) car.q = turned(nums('turn')).toArray(); go(pack.me, v); const gear = num('gear', 1); if (gear > 0 && car.c.gears[gear - 1]) { car.gear = gear; car.ratio = car.c.gears[gear - 1] * car.c.final; car.we = Math.max(car.c.idle, v / car.wh[2].R * car.ratio * 30 / Math.PI) * Math.PI / 30; car.rpm = car.we * 30 / Math.PI; } pack.me.prog = num('run', trk.wrap(at - trk.s0));
  for (const e of pack.cars) { const name = e.name, a = nums(name); if (!a) continue; const i = sample(a[0]), c = e.car, on = a[0] - i * trk.ds; pack.put(e, i, a[1], 0); c.p[0] += trk.TX[i] * on; c.p[2] += trk.TZ[i] * on; const f = Math.atan2(-c.m[2], -c.m[8]); c.q = new T.Quaternion(...c.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a[2] / deg - f)).toArray(); go(e, a[3] / 3.6); e.prog = pack.me.prog + trk.wrap(e.s - pack.me.s); if (q.get(name).endsWith('out')) e.out = 3; }
  pack.order = [...pack.all].sort((a, b) => b.prog - a.prog); pack.order.forEach((e, i) => { e.pos = i + 1; });
  if (nums('sky')) { sky2.turn = nums('sky')[0]; sky2.names = ''; g.turn(nums('sky')[1]); } if (q.has('clock')) g.now = num('clock'); const d = nums('detail'); if (d) { look.auto = false; [look.px, look.view, lens.q, look.msaa] = d; lens.msaa(d[3]); }
  const n = q.get('from') === '2' ? '2' : ''; if (nums('cam' + n)) g.hold({ p: nums('cam' + n), q: turned(nums('aim' + n)), fov: num('fov' + n, 55) }); g.filmUi(); g.fit();
  const on = e => { if (e.type === 'pointerdown' && e.target.closest?.('button,#snap') || e.code === 'KeyX') return; g.hold(null); g.turn(undefined); for (const k of ['pointerdown', 'keydown']) removeEventListener(k, on, true); }; for (const k of ['pointerdown', 'keydown']) addEventListener(k, on, true);
}
