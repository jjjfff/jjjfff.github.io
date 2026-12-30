// The controls in words, for the settings page.
// touch: the slider and pedals are on the screen. handheld: it is a phone or tablet, with no keys
export function controls(pad, touch, two, handheld, battle) { return drive(pad, touch, two, handheld) + (battle ? ' ' + fight(pad, touch && handheld, two) : ''); }
function fight(pad, phone, two) {
  const all = ' A rocket flies straight ahead. A homing rocket needs a car in the crosshairs: when they turn red, fire. Walls and barriers stop both. A paint can leaves a slippery patch behind you. A shield keeps everything off for five seconds: put it up when you are warned of a rocket behind you. Drive into the side or the back of a car to bash it.', get = 'Drive over a weapon to pick it up, one at a time. ';
  if (pad) return `${get}Press ${pad.names.rocket} to use it.${all}`;
  if (phone) return `${get}Tap the button above Gas, or slide your thumb up to it, to use it.${all}`;
  return get + (two ? 'Player 1 uses it with F, player 2 with /.' : 'Press F to use it.') + all;
}
function drive(pad, touch, two, handheld) {
  if (pad) { const n = pad.names; return `${pad.side ? 'Hold the Joy-Con sideways. ' : ''}Steer with the stick. ${n.gas} is gas and ${n.brake} is brake; hold the brake when stopped to reverse. ${n.hand} is the handbrake, ${n.dn} and ${n.up} shift down and up, ${n.cam === 'the stick' ? 'pressing the stick changes the camera' : n.cam + ' changes the camera'}, ${n.reset} puts you back on the road and ${n.pause} pauses.${pad.kind === 'switch' ? ' For two players with one pair of Joy-Cons, choose Two players and hold one each, sideways.' : ''} If there is no sound, click or press a key once.`; }
  if (touch && handheld) return two ? 'Hold the phone upright to play face to face, one player at each end, or turn it on its side to sit side by side. Each player steers with the left thumb and has pedals on the right.' : 'Slide your left thumb to steer. Press higher on a pedal for more. Hold the brake when stopped to reverse. While watching, touch anywhere to take the wheel.';
  const slide = !touch ? '' : two ? 'Each player slides on the left of their half to steer and presses the pedals on the right. The keys work too. ' : 'Slide on the left of the screen to steer and press the pedals on the right, higher for more. With a mouse or trackpad, drag to steer and hold W or the up arrow for gas. The keys work too. ';
  return slide + (two ? 'Player 1: W A S D, Space for the handbrake, R back on the road, Q and E to shift. Player 2: arrow keys, right Shift for the handbrake, Enter back on the road, comma and full stop to shift. C camera, P pause, X screenshot. The first controller drives player 1 and the second player 2. One pair of Joy-Cons is enough for both of you.' : 'Arrows or WASD to drive, Space for the handbrake, C camera (drag in orbit view), F film, R back on the road, B look back, Q and E to shift, P pause, X screenshot. Controllers work too.');
}
