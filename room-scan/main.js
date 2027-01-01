import { arSupport, scanRoom } from './ar.js';
import { Viewer, buildModel, planSvg } from './view.js';
import { shape, scaled, area, perimeter, walls, dist } from './geom.js';

const $ = id => document.getElementById(id), KEY = 'room-scan-v1';
const SAMPLE = { id: 'sample', name: 'Example room', height: 2.42, gap: 0.03, square: true,
  corners: [[0, 0], [4.82, 0.04], [4.79, 2.41], [3.02, 2.38], [3.05, 3.92], [0.02, 3.9]],
  openings: [{ type: 'window', wall: 0, u0: 1.3, u1: 3.3, v0: 0.95, v1: 2.1 }, { type: 'door', wall: 3, u0: 0.35, u1: 1.15, v0: 0, v1: 2.02 }, { type: 'window', wall: 5, u0: 1.2, u1: 2.6, v0: 0.95, v1: 2.1 }] };
const m = v => v.toFixed(2) + ' m';
let rooms = [], room = null, viewer = null;
try { rooms = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* storage unavailable: start empty */ }

function say(text) { $('notice').textContent = text; $('notice').hidden = !text; }
function save() {
  if (room?.id === 'sample') return;
  try { localStorage.setItem(KEY, JSON.stringify(rooms)); } catch { say("This browser wouldn't save the room. Copy the measurements below before you leave."); }
}

function home() {
  room = null; $('result').hidden = true; $('home').hidden = false;
  $('saved').hidden = !rooms.length;
  $('rooms').replaceChildren(...rooms.map(r => {
    const li = document.createElement('li'), b = document.createElement('button'), s = shape(r, r.square), t = document.createElement('span');
    b.innerHTML = planSvg(s, true);
    const n = document.createElement('b'), d = document.createElement('small');
    n.textContent = r.name; d.textContent = `${area(s.corners).toFixed(1)} m², ${new Date(r.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
    t.append(n, d); b.append(t); b.onclick = () => open(r); li.append(b); return li;
  }));
  scrollTo(0, 0);
}

function open(r, note = '') {
  room = r; $('home').hidden = true; $('result').hidden = false;
  $('name').value = r.name; $('name').disabled = r.id === 'sample'; $('del').hidden = r.id === 'sample'; $('del').textContent = 'Delete this room';
  $('square').checked = r.square; say(note); tab('3d');
  render(); viewer.reset(); scrollTo(0, 0);
}

function render() {
  const s = shape(room, room.square), ws = walls(s.corners).map(([a, b]) => dist(a, b));
  viewer ??= new Viewer($('view3d'));
  viewer.show(s); $('plan').innerHTML = planSvg(s);
  const facts = [['Floor area', area(s.corners).toFixed(1) + ' m²'], ['Ceiling', m(s.height)], ['All walls', perimeter(s.corners).toFixed(1) + ' m']];
  $('facts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('walls').innerHTML = ws.map(v => `<li>${m(v)}</li>`).join('');
  $('fixwall').innerHTML = ws.map((v, i) => `<option value="${i}">Wall ${i + 1}, ${m(v)}</option>`).join('');
  $('openbox').hidden = !s.openings.length;
  $('opens').replaceChildren(...s.openings.map((o, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    li.append(`${o.type === 'door' ? 'Door' : 'Window'} on wall ${o.wall + 1}, ${(o.u1 - o.u0).toFixed(2)} × ${m(o.v1 - o.v0)}`);
    b.className = 'link'; b.textContent = 'Remove';
    b.onclick = () => { room.openings = room.openings.filter((_, j) => j !== i); save(); render(); };
    li.append(b); return li;
  }));
}

function tab(t) {
  $('view3d').hidden = t !== '3d'; $('plan').hidden = t === '3d';
  $('t3d').setAttribute('aria-pressed', t === '3d'); $('tplan').setAttribute('aria-pressed', t !== '3d');
}

function drawAr(u) {
  $('a-title').textContent = u.title; $('a-help').textContent = u.help; $('a-warn').textContent = u.warn;
  $('a-value').textContent = u.value || ''; $('a-mark').textContent = u.button; $('a-mark').disabled = !u.ready; $('a-undo').disabled = !u.undo;
  // Rebuild only on change, so a button never vanishes under a finger.
  const key = JSON.stringify(u.extra || []), x = $('a-extra');
  if (x.dataset.key === key) return;
  x.dataset.key = key;
  x.replaceChildren(...(u.extra || []).map(([act, text]) => { const b = document.createElement('button'); b.dataset.act = act; b.textContent = text; return b; }));
}

const WHY = {
  browser: 'This browser has no AR. Open this page in Chrome on your Android phone.',
  insecure: 'AR only works on a secure (https) address.',
  blocked: 'AR is blocked here. Open this page in its own Chrome tab.',
  device: 'This phone isn\'t ready for AR yet. Install or update <a href="https://play.google.com/store/apps/details?id=com.google.ar.core">Google Play Services for AR</a>, then reload this page.',
};
function support(html) { $('support').innerHTML = html; $('support').hidden = !html; }

$('start').onclick = async () => {
  support(''); $('start').disabled = true; document.body.classList.add('scanning');
  let got = null;
  try {
    got = await scanRoom($('ar'), drawAr);
    if (!got) support('No room was saved, because the outline wasn\'t finished.');
  } catch (e) {
    console.error(e);
    support(e.name === 'NotAllowedError' ? 'AR needs the camera. Tap Start again and choose Allow. If nothing appears, allow Camera and AR for this site in Chrome\'s site settings.' : 'The AR view couldn\'t start. Close other camera apps and try again.');
  }
  document.body.classList.remove('scanning'); $('start').disabled = false;
  if (!got) return;
  const { early, ...r } = got;
  r.name = `Room ${rooms.length + 1}`; r.square = true; rooms.unshift(r); room = r;
  const note = early ? 'You left before finishing, so the outline was closed for you. Check it looks right.' :
    r.gap > 0.1 ? `The start and end of this scan were ${Math.round(r.gap * 100)} cm apart, so the phone lost some accuracy on the way round. Scanning again more slowly should help.` : '';
  open(r, note); save();
};
$('sample').onclick = () => open(structuredClone(SAMPLE), 'This is a made-up room, to show what a scan gives you.');
$('back').onclick = home;
$('t3d').onclick = () => tab('3d'); $('tplan').onclick = () => tab('plan');
$('name').onchange = e => { room.name = e.target.value.trim() || 'Room'; e.target.value = room.name; save(); };
$('square').onchange = e => { room.square = e.target.checked; save(); render(); };
$('fix').onclick = () => {
  const s = shape(room, room.square), now = dist(...walls(s.corners)[+$('fixwall').value]), real = parseFloat($('fixlen').value), k = real / now;
  if (!(k > 0.7 && k < 1.4)) return say('That length is too far from the scan to be the same wall. Check the wall and the number.');
  Object.assign(room, scaled(room, k)); $('fixlen').value = ''; save(); render(); say(`Scaled the whole room by ${((k - 1) * 100).toFixed(1)}%.`);
};
$('del').onclick = e => {
  if (e.target.textContent !== 'Tap again to delete for good') { e.target.textContent = 'Tap again to delete for good'; return; }
  rooms = rooms.filter(r => r !== room); save(); home();
};
const fileName = ext => (room.name.replace(/[^\w -]+/g, '').trim() || 'room') + ext;
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$('glb').onclick = async () => {
  const { GLTFExporter } = await import('./lib/GLTFExporter.js');
  const data = await new GLTFExporter().parseAsync(buildModel(shape(room, room.square)), { binary: true });
  download(new Blob([data], { type: 'model/gltf-binary' }), fileName('.glb'));
};
$('svg').onclick = () => download(new Blob([planSvg(shape(room, room.square))], { type: 'image/svg+xml' }), fileName('.svg'));
$('copy').onclick = async () => {
  const text = `Room scan (metres; corners are [x, z] on the floor in order; openings are along each wall from its first corner)\n${JSON.stringify(room)}`;
  try { await navigator.clipboard.writeText(text); say('Copied. Paste it into your chat with Claude.'); } catch { say('This browser blocked copying.'); }
};

home();
const s = await arSupport();
$('start').textContent = 'Scan a room'; $('start').disabled = s !== 'ok';
if (s !== 'ok') support(WHY[s]);
navigator.xr?.addEventListener?.('devicechange', async () => { if (await arSupport() === 'ok') { $('start').disabled = false; support(''); } });
