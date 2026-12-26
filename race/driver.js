// Turns a player's -1..1 steering, or the racing line, into a road wheel angle. Shared by touch, keys and gamepad.
import { wetGrip } from './physics.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// The most steering that is any use at this speed: enough to put the front tyres just past their peak.
export function usefulLock(car) { const c = car.c, v = Math.max(car.speed, 1), g = 9.81 * c.lock[0] * (car.gmu || 1); return clamp(c.L * g / (v * v) + c.lock[1] * (car.gmu < .8 * wetGrip(v) ? 1.5 : 1), 0, c.maxSteer); }
export function steerFor(car, x, help) { // help 0..1 adds the quick opposite lock a practised driver gives as the tail steps out
  const c = car.c, lock = usefulLock(car), v = Math.max(car.speed, 1), b = clamp((v - 4) / 6, 0, 1) * help, slide = Math.abs(car.beta) > .035 ? car.beta - Math.sign(car.beta) * .035 : 0;
  const ay = 9.81 * c.help * (car.gmu || 1) / v, want = -clamp(v * Math.tan(x * lock) / (c.L * (1 + v * v / c.esc[0])), -ay, ay), e = car.o[1] - want, over = e * Math.sign(car.o[1]) > 0 ? e : 0; // rotating more than was asked for
  return clamp(x * lock + b * (slide + clamp(over, -1.2, 1.2) * STEER.k), -c.maxSteer, c.maxSteer);
}
export const STEER = { k: .25 };
// Drives a car round the racing line, or "off" metres to one side of it. cap is a top speed in metres a second.
export function follow(car, T, pace = 1, cap = 99, off = 0) {
  const g = car.cg, v = Math.max(car.speed, 3), look = 4.5 + v * .40, k = Math.round(look / T.ds), i = T.ix(g.i + k), a = T.at(i, clamp(T.line[i] + off, -2.75, 2.75));
  const b = car.toB(a[0] - car.p[0], 0, a[2] - car.p[2]), kap = 2 * b[0] / (b[0] * b[0] + b[2] * b[2]), st = Math.atan(kap * car.c.L) + kap * v * v * car.c.under;
  const pre = Math.round(v * .12 / T.ds), tv = Math.min(cap, (car.lineV || T.lineV)[T.ix(g.i + pre)] * pace), e = tv - v, d = T.C.big ? .05 * clamp((v - 28) / 14, 0, 1) : 0, slide = car.beta - clamp(car.beta, -d, d); // a fast bend always takes a little slip: that much needs no correcting
  return { steer: clamp(st + clamp(slide, -.4, .4) * .6, -.5, .5), throttle: clamp(e * .5, 0, 1), brake: clamp(-e * .28, 0, 1) };
}
