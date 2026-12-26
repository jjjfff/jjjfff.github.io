// The screen where players join: a QR code for phones, a button press for controllers, and a card for each place that shows what its player is doing.
import { readPads } from './pads.js';
const $ = i => document.getElementById(i), NAMES = { xbox: 'Bluetooth controller', play: 'PlayStation controller', switch: 'Switch controller', left: 'Left Joy-Con', right: 'Right Joy-Con' };
const BUTTONS = [['gas', 'Gas'], ['brake', 'Brake'], ['hand', 'Handbrake'], ['reset', 'Back on road'], ['pause', 'Pause']], FIGHT = [['gun', 'Gun'], ['rocket', 'Rocket']];

export function lobby({ party, front, battle, go, back }) {
  let on = true, fresh = false; const cards = party.seats.map((s, n) => { const e = document.createElement('div'); e.className = 'seat'; e.innerHTML = `<h3>Player ${n + 1}</h3><p></p><div class="try"><div class="wheel"><i></i></div><div class="brk"><i></i></div><div class="acc"><i></i></div></div><div class="keys"></div><small></small>`; return e; });
  $('pSeats').replaceChildren(...cards); front.show('party');
  const paint = () => {
    $('pCode').innerHTML = party.qr(); $('pCode').hidden = !party.qr(); $('pStatus').textContent = party.status; $('pLink').textContent = party.link.replace(/^https?:\/\//, '');
    party.seats.forEach((s, n) => { const e = cards[n], live = party.live(n); e.className = 'seat' + (live ? ' on' : s.kind ? ' away' : ''); e.style.setProperty('--c', party.colour(n)); e.children[3].innerHTML = s.names ? [...BUTTONS, ...(battle ? FIGHT : [])].map(([k, t]) => `<span data-k="${k}"><b>${s.names[k]}</b>${t}</span>`).join('') : ''; e.lastChild.textContent = /left|right/.test(s.padName) ? 'Hold it sideways with the stick on the left. SL and SR are then along the top edge.' : ''; e.children[1].textContent = !s.kind ? 'Scan the code, or press a button on a Bluetooth controller' : (s.kind === 'pad' ? NAMES[s.padName] : 'Phone') + (live ? '' : ', lost touch'); });
    const n = party.count(); $('pGo').disabled = !n; $('pGo').textContent = n > 1 ? `Race, ${n} players` : 'Race'; const pad = party.seats.map((s, n) => s.kind === 'pad' && party.live(n) && readPads().find(p => p.key === s.pad)).find(Boolean); $('pTip').textContent = pad ? `${pad.names.pause} on the controller starts the race too.` : ''; };
  const frame = () => { if (!on) return; requestAnimationFrame(frame); const L = readPads(); party.look(L);
    party.seats.forEach((s, n) => { const p = party.padOf(n, L), i = p ? { steer: p.x, gas: p.v.gas, brake: p.v.brake } : party.onPhone(n) && party.live(n) ? s.in : { steer: 0, gas: 0, brake: 0 }, q = cards[n].children[2].children; for (const b of cards[n].children[3].children) b.classList.toggle('down', p?.v[b.dataset.k] > .5); q[0].firstChild.style.left = 50 + i.steer * 40 + '%'; q[1].firstChild.style.height = i.brake * 100 + '%'; q[2].firstChild.style.height = i.gas * 100 + '%';
      const live = party.live(n); if (live !== s.shown) { s.shown = live; fresh = true; } }); if (fresh) { fresh = false; paint(); } };
  party.onChange = () => { fresh = true; }; $('pGo').onclick = go; $('pBack').onclick = back; paint(); frame(); party.greetAll();
  return { close() { on = false; party.onChange = () => { }; },
    // a controller's button. The first one takes a place, and after that only Menu and Back do anything here. True if it has been dealt with
    press(p, h) { if (party.join(p)) return true; if (h.pause) { if (!$('pGo').disabled) go(); return true; } return !h.back; } };
}
