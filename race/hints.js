// Help for a first race: one short line at a time, on the control it is about, until you have done it. Shown once.
const $ = i => document.getElementById(i);
// every control in words, for the settings page
export function controls(pad, touch, two) {
  if (pad) { const n = pad.names; return `${pad.side ? 'Hold the Joy-Con sideways. ' : ''}Steer with the stick. ${n.gas} is gas and ${n.brake} is brake; hold the brake when stopped to reverse. ${n.hand} is the handbrake, ${n.dn} and ${n.up} shift down and up, ${n.cam === 'the stick' ? 'pressing the stick changes the camera' : n.cam + ' changes the camera'}, ${n.reset} puts you back on the road and ${n.pause} pauses.${pad.kind === 'switch' ? ' For two players with one pair of Joy-Cons, choose Two players and hold one each, sideways.' : ''}`; }
  if (touch) return two ? 'Hold the phone upright to play face to face, one player at each end, or turn it on its side to sit side by side. Each player steers with the left thumb and has pedals on the right.' : 'Slide your left thumb to steer. Press higher on a pedal for more. Hold the brake when stopped to reverse. While watching, touch anywhere to take the wheel.';
  return two ? 'Player 1: W A S D, Space for the handbrake, R back on the road, Q and E to shift. Player 2: arrow keys, right Shift for the handbrake, Enter back on the road, comma and full stop to shift. C camera, P pause. The first controller drives player 1 and the second player 2. One pair of Joy-Cons is enough for both of you.' : 'Arrows or WASD to drive, Space for the handbrake, C camera (drag in orbit view), F film, R back on the road, B look back, Q and E to shift, P pause. Controllers work too.';
}
export function makeHints({ store, touch, inp, pad }) {
  const H = {}, el = $('hint'); let i = store.get('hinted', 0) ? 9 : 0, t = 0, ok = 0, kind = '', lit = null;
  const STEPS = [
    { done: () => Math.abs(inp.x) > .3, on: 'track', touch: 'Slide your left thumb here to steer', keys: ['A', ' and ', 'D', ' or the arrow keys steer'], pad: n => ['Steer with the stick'] },
    { done: () => inp.gas > .3, on: 'gas', touch: 'Hold Gas. Press higher up for more', keys: ['W', ' or the up arrow is gas'], pad: n => ['Hold ', [n.gas], ' for gas'] },
    { done: () => inp.brake > .3, on: 'brake', touch: 'Brake before the bends', keys: ['S', ' or the down arrow is the brake. Slow down before the bends'], pad: n => [[n.brake], ' is the brake. Slow down before the bends'] },
    { done: () => inp.hand > .3, on: 'hand', touch: 'Tap the handbrake to swing round tight bends', keys: ['Space', ' is the handbrake, for swinging round tight bends'], pad: n => [[n.hand], ' is the handbrake, for swinging round tight bends'] }];
  const light = id => { lit?.classList.remove('point'); lit = id ? $(id) : null; lit?.classList.add('point'); };
  function write(s) { const p = pad(), k = p ? p.kind : touch ? 'touch' : 'keys'; kind = k; const L = k === 'touch' ? [s.touch] : p ? s.pad(p.names) : s.keys.map(q => /^(A|D|W|S|Space)$/.test(q) ? [q] : q); el.replaceChildren(...L.map(q => { if (typeof q === 'string') return document.createTextNode(q); const b = document.createElement('b'); b.textContent = q[0]; return b; })); el.classList.remove('done'); el.hidden = true; void el.offsetWidth; el.hidden = false; light(k === 'touch' ? s.on : null); }
  H.busy = () => i < STEPS.length; H.hide = () => { el.hidden = true; light(null); t = 0; ok = 0; };
  H.step = (dt, on, go) => { // go: seconds since the start, or -1 while the lights are on
    if (i >= STEPS.length) return; if (!on) { if (!el.hidden) H.hide(); return; } if (i > 1 && go < 1.5) { if (!el.hidden) H.hide(); return; }
    const s = STEPS[i]; if (touch && !pad() && !$(s.on).getClientRects().length) { i++; t = 0; return; } const k = pad()?.kind || (touch ? 'touch' : 'keys'); if (el.hidden || k !== kind) write(s); t += dt; if (s.done()) ok += dt; if (ok > .15) el.classList.add('done');
    if (ok > .15 && t > 1.7 || t > (i < 2 && go < 0 ? 3 : 6.5)) { H.hide(); if (++i >= STEPS.length) store.set('hinted', 1); } };
  // two players get one line each while they wait at the lights, the first time
  H.two = (duo, L) => { const key = L.map(p => p.kind).join() || (touch ? 'touch' : 'keys'), was = store.get('hinted2', ''); if (was === key) return; store.set('hinted2', key); for (const n of [0, 1]) { const p = L[n]; duo.say(n, p ? `${p.side ? 'Joy-Con sideways. ' : ''}${p.names.gas} is gas, ${p.names.brake} is brake` : touch ? 'Left thumb steers, pedals on the right' : n ? 'Arrow keys drive, right Shift is the handbrake' : 'W A S D drive, Space is the handbrake', 5.5); } };
  return H;
}
