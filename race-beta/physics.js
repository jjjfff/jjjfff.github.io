// Vehicle dynamics. CAR is the rear-engined sports car, TOR the SUV, MERLIN the rally car and CRAG the pickup. No rendering here, so it also runs under Node for testing.
// Body axes: x right, y up, -z forward. Origin at the centre of gravity.
// Figures marked * are published ones for a car of this kind; the rest are estimates.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const CAR = {
  mass: 1534 + 75,                  // * kerb weight (US spec 3,382 lb) plus a driver
  L: 2.45, front: .388,             // * wheelbase; share of weight on the front axle
  cg: .47, tf: 1.589, tr: 1.557,    // cg height; * track widths
  I: [2050, 2250, 560],             // pitch, yaw, roll inertia
  Rf: .342, Rr: .356,               // rolling radius as modelled (245/35 ZR20*, 305/30 ZR21*)
  gears: [4.89, 3.17, 2.15, 1.56, 1.18, .94, .76, .61], rev: 3.96, final: 3.39 * .92, // *
  idle: 780, redline: 7500,         // *
  CdA: .31 * 2.12, liftR: .06, liftF: .02,
  steer: 14.1,                      // * steering ratio
  maxSteer: .56,
  tq: [[0, 0], [600, 180], [1000, 300], [1500, 410], [2000, 505], [2300, 530], [5000, 530], [5500, 524], [6000, 510], [6500, 487], [7000, 448], [7500, 395], [7700, 0]], power: 530, // * 530 Nm 2300-5000, 331 kW at 6500
  awd: false, eff: .92, shift: .11, lag: [1200, .06, 380], drag: [14, .0072], stall: [1050, 3500], sync: 850,
  auto: { up: [1900, 5450], lat: [7, 7000], dn: [5000, 4250], low: 1050 }, over: 7450, // when the gearbox changes up and down
  k: [39000, 68000], db: [3600, 6000], dr: [5600, 9000], bar: [19000, 14000], bump: [.055, 260000], // springs, dampers, anti-roll bars, bump stops; front then rear
  wI: [1.35, 1.9], mu: [1.27, 1.25], F0: [3060, 4830], ap: [.128, .118], kp: .095, brake: [3500, 2050], hand: 2600,
  esc: [2800, 1.0], lock: [1.12, .118], help: 1.05, under: .0022, // what the stability control and the steering help expect of it
  body: [-2.48, 1.95], sill: -.36, pts: [[-.88, -.0, -2.35], [.88, 0, -2.35], [-.93, 0, 1.75], [.93, 0, 1.75], [0, 0, -2.52], [0, 0, 1.95]], touch: [-1.42, -.2, 1.02],
  lamps: [[-.68, .22, -2.12], [.68, .22, -2.12], [-.60, .30, 1.80], [.60, .30, 1.80]], beam: [.10, -2.15], tall: [-.43, 1.1], // lamps, headlamp beam, and the height of the body for the lens
  dial: { max: 8000, red: 7500, hot: 7000 }, hum: [600, 1], pipes: [[-.45, -.12, 2], [.45, -.12, 2]], pace: 1, eye: [0, 0, 0],
  // the outline above the sills, measured from the model: roof, windscreen and window tops, bonnet, tail and flanks. It only matters once the car has tipped over
  shell: [[.52, .81, -.35], [.52, .80, .2], [.70, .66, -.3], [.62, .60, .6], [.55, .60, 1.0], [.70, .40, 1.55], [.45, .33, 1.95], [.88, .39, 1.0], [.90, .39, -.4], [.80, .37, -1.6], [.85, .30, -2.0], [.62, .24, -2.35], [.93, -.05, -1.3], [.93, -.05, 1.35], [.93, -.30, -1.3], [.93, -.30, 1.35]].flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]])
};
// The Varkane Tor: a family SUV with a turbo diesel, a seven-speed twin-clutch gearbox and part-time four-wheel drive, carrying a roof rack and four bike carriers.
export const TOR = {
  mass: 1589 + 26,                  // * weight in running order with a driver, plus bars and four bike carriers
  L: 2.638, front: .58,             // * wheelbase; share of weight on the front axle
  cg: .63, tf: 1.572, tr: 1.544,    // cg height with the racks on; * track widths
  I: [2450, 2650, 640],             // pitch, yaw, roll inertia
  Rf: .3395, Rr: .3395,             // rolling radius as modelled (18 inch wheels*)
  gears: [3.579 * 4.471, 2.750 * 3.304, 1.677 * 3.304, .889 * 4.471, .677 * 4.471, .722 * 3.304, .561 * 3.304], rev: 2.900 * 4.471, final: 1, // * each gear with its own final drive
  idle: 830, redline: 4650,
  CdA: .875, liftR: .10, liftF: .10, // the racks add a good deal of drag
  steer: 14.6,
  maxSteer: .58,
  tq: [[0, 0], [600, 110], [1000, 215], [1400, 330], [1750, 400], [3250, 400], [3500, 382], [4000, 334], [4400, 262], [4600, 190], [4750, 0]], power: 400, // * 400 Nm 1750-3250, 140 kW at 3500-4000
  awd: true, eff: .875, shift: .24, lag: [1100, .12, 760], drag: [16, .012], stall: [1000, 1100], sync: 800,
  auto: { up: [1650, 2650], lat: [5.5, 4300], dn: [2250, 1750], low: 1000 }, over: 4600,
  k: [33000, 28500], db: [2100, 1700], dr: [3300, 2700], bar: [11500, 8500], bump: [.085, 190000],
  wI: [1.25, 1.25], mu: [1.06, 1.07], F0: [4590, 3330], ap: [.140, .128], kp: .10, brake: [2500, 1150], hand: 1900,
  esc: [1500, .92], lock: [.95, .125], help: .90, under: .0034,
  body: [-1.98, 2.34], sill: -.47, pts: [[-.84, 0, -1.80], [.84, 0, -1.80], [-.88, 0, 2.10], [.88, 0, 2.10], [0, 0, -2.0], [0, 0, 2.36]], touch: [-1.02, .18, 1.38],
  lamps: [[-.70, .24, -1.62], [.70, .24, -1.62], [-.66, .33, 2.13], [.66, .33, 2.13]], beam: [.22, -1.75], tall: [-.60, 1.25],
  dial: { max: 5000, red: 4600, hot: 4300 }, hum: [560, .74], pipes: [], // a diesel does not spit flames; four cylinders fire less often than six
  most: 1.10, // a rival is never given more grip than this times its own, or it would roll over in the bends
  pace: .74, eye: [.95, 1.15, .35], // the grip the speed guide allows for; how much higher the camera sits behind it, far and near, and how much higher it looks
  shell: [[.52, 1.14, -.2], [.52, 1.14, 1.2], [.50, .96, .0], [.52, .95, 1.75], [.68, .62, .2], [.72, .60, 1.6], [.60, .48, -.75], [.70, .40, -1.5], [.80, .42, 2.0], [.62, .10, 2.3], [.72, .10, -1.85], [.90, .10, -1.1], [.90, .10, 1.5], [.90, -.36, -1.1], [.90, -.36, 1.5]].flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]])
};
// The Varkane Merlin: a 1970s rally saloon. Light, with a two-litre engine that wants revs, five close gears, drive to the back wheels and soft springs, so it leans and slides sooner than the others and is easy to catch.
export const MERLIN = {
  mass: 1065 + 75,                  // * dry weight of a rally car of this kind, plus fuel and a driver
  L: 2.407, front: .52,             // * wheelbase
  roof: [.87, .25],                 // where a weapon stands in battle mode, up and back from the centre of gravity
  cg: .50, tf: 1.439, tr: 1.439,    // track as modelled
  I: [1400, 1480, 390],
  Rf: .29, Rr: .29,                 // rolling radius as modelled (13 inch wheels*)
  gears: [2.60, 1.92, 1.46, 1.18, 1.00], rev: 2.80, final: 4.65,
  idle: 1050, redline: 8800,
  CdA: .78, liftR: .08, liftF: .07,
  steer: 11.5,
  maxSteer: .62,
  tq: [[0, 0], [800, 70], [1500, 118], [2500, 152], [3500, 178], [4500, 198], [5500, 212], [6500, 217], [7500, 214], [8250, 208], [8750, 196], [9050, 140], [9250, 0]], power: 217, // * about 250 hp from 1,993 cc
  awd: false, eff: .90, shift: .10, lag: [600, .03, 60], drag: [9, .0045], stall: [2600, 4200], sync: 1300,
  auto: { up: [2700, 5700], lat: [6.5, 8200], dn: [5300, 4700], low: 1600 }, over: 8900,
  k: [31000, 29500], db: [2900, 2700], dr: [4500, 4200], bar: [11000, 7500], bump: [.075, 210000],
  wI: [.95, 1.0], mu: [1.16, 1.13], F0: [2908, 2684], ap: [.138, .142], kp: .10, brake: [2250, 1250], hand: 1900,
  esc: [2300, 1.06], lock: [1.08, .128], help: 1.05, under: .0024,
  body: [-1.81, 2.21], sill: -.34, pts: [[-.76, 0, -1.66], [.76, 0, -1.66], [-.82, 0, 1.95], [.82, 0, 1.95], [0, 0, -1.83], [0, 0, 2.22]], touch: [-.86, .20, 1.26],
  lamps: [[-.64, .21, -1.63], [.64, .21, -1.63], [-.62, .16, 2.16], [.62, .16, 2.16]], beam: [.18, -1.76], glow: 1.35, tall: [-.45, .95], // glow: four spotlights as well as the headlamps
  dial: { max: 10000, red: 8600, hot: 8100 }, hum: [600, .80], pipes: [[-.225, -.17, 2.13]],
  pace: .86, eye: [.06, .10, .04],
  shell: [[.46, .88, -.1], [.46, .89, .3], [.44, .88, .9], [.60, .66, -.35], [.62, .60, 1.4], [.60, .46, -.7], [.62, .40, -1.35], [.66, .52, 1.6], [.70, .44, 2.1], [.77, .24, .3], [.78, .10, -1.6], [.85, .13, -1.1], [.86, .16, 1.2], [.76, -.25, -1.6], [.80, -.26, -.7], [.80, -.26, .7], [.76, -.18, 2.0]].flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]])
};
// The Varkane Crag: a double-cab pickup with a big turbo diesel, a six-speed automatic and four-wheel drive. Tall, long and heavy, so it pulls hard from low revs but needs its braking done early.
export const CRAG = {
  mass: 2110 + 75,                  // * kerb weight of a truck of this kind plus a driver
  L: 3.085, front: .56,             // * wheelbase; share of weight on the front axle with an empty bed
  cg: .64, tf: 1.50, tr: 1.50,      // cg height, a little lower than a real one so that it leans rather than falls over; track
  I: [3900, 4100, 860],
  Rf: .383, Rr: .383,               // rolling radius as modelled (265/60 R18*)
  gears: [3.600, 2.090, 1.488, 1.000, .687, .580], rev: 3.732, final: 3.909, // *
  idle: 800, redline: 4400,
  CdA: 1.10, liftR: .10, liftF: .10,
  steer: 14.8,
  maxSteer: .60,
  tq: [[0, 0], [600, 150], [1000, 300], [1300, 420], [1600, 500], [2800, 500], [3000, 477], [3400, 421], [3900, 340], [4200, 250], [4500, 0]], power: 500, // * 500 Nm 1600-2800, 150 kW at 3400
  awd: true, eff: .86, shift: .28, lag: [1100, .12, 700], drag: [18, .013], stall: [1000, 1200], sync: 800,
  auto: { up: [1600, 2400], lat: [5.5, 4000], dn: [2100, 1600], low: 950 }, over: 4300,
  k: [44000, 37000], db: [3000, 2500], dr: [4700, 3900], bar: [19000, 12000], bump: [.10, 230000],
  wI: [1.9, 1.9], mu: [.96, .97], F0: [6000, 4715], ap: [.142, .132], kp: .10, brake: [3400, 1750], hand: 2700,
  esc: [1500, .88], lock: [.95, .128], help: .88, under: .0036,
  body: [-2.39, 2.97], sill: -.32, pts: [[-.84, 0, -2.10], [.84, 0, -2.10], [-.90, 0, 2.70], [.90, 0, 2.70], [0, 0, -2.40], [0, 0, 2.98]], touch: [-1.42, .29, 2.00],
  lamps: [[-.64, .405, -2.02], [.64, .405, -2.02], [-.76, .415, 2.86], [.76, .415, 2.86]], beam: [.405, -2.20], tall: [-.60, 1.30],
  dial: { max: 5000, red: 4400, hot: 4100 }, hum: [560, .70], pipes: [],
  most: 1.08,
  pace: .72, eye: [1.10, 1.25, .15], room: 1.2, // room: how much further back the camera sits, because it is long
  shell: [[0.56, 1.15, -0.2], [0.58, 1.16, 0.9], [0.62, 1.08, 1.35], [0.58, 1.04, -0.45], [0.76, 0.6, -0.9], [0.8, 0.58, 1.3], [0.6, 0.56, -1.2], [0.72, 0.48, -1.9], [0.86, 0.52, 2.2], [0.8, 0.54, 2.85], [0.62, 0.16, 2.95], [0.76, 0.14, -2.25], [0.95, 0.18, -1.35], [0.95, 0.18, 1.72], [0.93, -0.3, -0.8], [0.93, -0.3, 1.1]].flatMap(([x, y, z]) => [[-x, y, z], [x, y, z]])
};
// How wet the road is, 0 dry to 1 streaming. Damp costs a little grip, rain about a quarter, and more at high speed as the tyres start to ride up on the water. Wet grass is worse still.
export const ROAD = { wet: 0 };
export const wetGrip = (v = 20) => 1 - ROAD.wet ** 1.5 * (.23 + .07 * clamp((v - 28) / 30, 0, 1));
export const torqueAt = (r, TQ = CAR.tq) => { for (let i = 1; i < TQ.length; i++) if (r < TQ[i][0]) { const a = TQ[i - 1], b = TQ[i]; return a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]); } return 0; };
const G = 9.81;
const TC = 1.36, TB = Math.tan(Math.PI / (2 * TC)); // magic formula shape: peak at normalised slip 1, about 84% of grip when sliding
const mf = s => Math.sin(TC * Math.atan(TB * s));

export const WALL = { mu: .4, drag: 6, hold: .15 }; // sliding along a wall: extra friction for how hard the car leans on it, a steady drag in m/s2, and how long a touch lasts in seconds
export class Car {
  constructor(ground, spec = CAR) {
    this.groundFn = ground; this.rate = 600; this.tow = 0; this.fit(spec);
    this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.o = [0, 0, 0];
    this.in = { steer: 0, throttle: 0, brake: 0, hand: 0 };
    this.as = { abs: true, tc: true, esc: true, auto: true };
    this.boost = 0; this.shiftT = 0; this.sinceShift = 9; this.steer = 0; this.sport = 0;
    this.tcCut = 0; this.acc = [0, 0, 0]; this.speed = 0; this.vf = 0; this.beta = 0; this.hit = 0; this.scrape = 0; this.touch = 0; this.wallN = [0, 0]; this.cg = { i: 0 }; this.m = new Float64Array(9); this.lights = {}; this.cp = Array.from({ length: 6 }, () => ({ i: 0 }));
  }
  fit(c) { // which car this is: its weights, springs, tyres, engine and shape
    this.c = c; const a = c.L * (1 - c.front), b = c.L * c.front;
    const W = (x, z, R, f) => ({ x, z, R, front: f, w: 0, ang: 0, comp: 0, vel: 0, load: 0, k: c.k[f ? 0 : 1], db: c.db[f ? 0 : 1], dr: c.dr[f ? 0 : 1], st: (f ? c.front : 1 - c.front) * c.mass * G / 2,
      I: c.wI[f ? 0 : 1], mu: c.mu[f ? 0 : 1], F0: c.F0[f ? 0 : 1], ap: c.ap[f ? 0 : 1], kp: c.kp, sk: 0, sa: 0, fx: 0, fy: 0, slip: 0, brk: 0, absOn: false, steer: 0, g: { i: 0, type: 0 }, contact: true, d: c.cg, cx: 0, cy: 0, cz: 0 });
    this.wh = [W(-c.tf / 2, -a, c.Rf, true), W(c.tf / 2, -a, c.Rf, true), W(-c.tr / 2, b, c.Rr, false), W(c.tr / 2, b, c.Rr, false)]; // FL FR RL RR
    this.share = 0; this.gear = 1; this.ratio = c.gears[0] * c.final; this.rpm = c.idle; this.we = c.idle * Math.PI / 30;
  }
  place(p, yaw, hint) { // yaw 0 faces -z
    const o = { i: hint }, c = this.c; this.groundFn(p[0], p[2], o); this.p = [p[0], o.h + c.cg, p[2]]; this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
    this.v = [0, 0, 0]; this.o = [0, 0, 0]; for (const w of this.wh) { w.w = w.sk = w.sa = 0; w.g.i = hint; w.comp = w.st / w.k; w.brk = 0; } for (const g of this.cp) { g.i = hint; g.free = true; } this.cg.i = hint; this.gear = 1; this.ratio = c.gears[0] * c.final; this.we = c.idle * Math.PI / 30; this.boost = 0; this.shiftT = 0; this.steer = 0; this.rot();
    // settle on slopes: align to the surface normal
    const m = this.m, f = [-m[2], -m[5], -m[8]], n = [o.nx, o.ny, o.nz], d = f[0] * n[0] + f[1] * n[1] + f[2] * n[2]; let F = f.map((x, i) => x - n[i] * d); const l = Math.hypot(...F); F = F.map(x => x / l);
    const R = [F[1] * n[2] - F[2] * n[1], F[2] * n[0] - F[0] * n[2], F[0] * n[1] - F[1] * n[0]]; this.setBasis(R, n, F.map(x => -x)); this.p[1] = o.h + c.cg / o.ny; this.rot();
  }
  setBasis(X, Y, Z) { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = .5 / Math.sqrt(t + 1); q = [(Y[2] - Z[1]) * s, (Z[0] - X[2]) * s, (X[1] - Y[0]) * s, .25 / s]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = 2 * Math.sqrt(1 + X[0] - Y[1] - Z[2]); q = [.25 * s, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = 2 * Math.sqrt(1 + Y[1] - X[0] - Z[2]); q = [(Y[0] + X[1]) / s, .25 * s, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = 2 * Math.sqrt(1 + Z[2] - X[0] - Y[1]); q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, .25 * s, (X[1] - Y[0]) / s]; } this.q = q; }
  rot() { const [x, y, z, w] = this.q, m = this.m; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[3] = 2 * (x * y + z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * w); m[6] = 2 * (x * z - y * w); m[7] = 2 * (y * z + x * w); m[8] = 1 - 2 * (x * x + y * y); }
  toW(x, y, z) { const m = this.m; return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]; }
  toB(x, y, z) { const m = this.m; return [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z]; }

  shift(d) { // twin-clutch shift. d = +1 / -1
    const c = this.c; let g = this.gear + d; if (g === 0) g = d > 0 ? 1 : -1; if (g > c.gears.length || g < -1 || this.shiftT > 0) return false;
    if (g === -1 && this.vf > 2 || g === 1 && this.gear === -1 && this.vf < -2) return false;
    const r = (g < 0 ? c.rev : c.gears[g - 1]) * c.final; if (d < 0 && g > 0 && Math.abs(this.vf) / c.Rr * r * 9.549 > c.over) return false; // refuses a money shift, as the real gearbox does
    this.from = this.ratio; this.to = g < 0 ? -r : r; this.gear = g; this.shiftT = c.shift; this.sinceShift = 0; this.shiftDir = d; return true;
  }
  auto(dt) {
    const c = this.c, n = c.gears.length, q = c.auto, i = this.in, th = Math.max(i.throttle, 0); this.sport += (Math.max(th, i.brake * 1.0) - this.sport) * dt * (Math.max(th, i.brake) > this.sport ? 7 : .35);
    if (this.gear < 1 || this.shiftT > 0) return; const g = this.gear, w = Math.abs(this.vf) / c.Rr * c.final * 9.549, r = w * c.gears[g - 1], s = this.sport;
    const up = q.up[0] + s * s * q.up[1], lat = Math.abs(this.acc[0]);
    if (g < n && Math.max(r, this.rpm * .985) > up && this.sinceShift > .35 && i.brake < .05 && !(lat > q.lat[0] && r < q.lat[1]) && (th > .02 || lat < 3)) this.shift(1);
    else if (g > 1 && this.sinceShift > .22) { const rd = w * c.gears[g - 2], dn = 1150 + s * s * (i.brake > .2 ? q.dn[0] : q.dn[1]); if (rd < dn || r < q.low) this.shift(-1); }
  }

  step(dt) { // dt about 1/60; subdivided
    const n = Math.max(1, Math.ceil(dt * this.rate)), h = dt / n; this.hit = 0; this.scrape = 0; this.crash = 0; if (this.as.auto) this.auto(dt);
    for (let k = 0; k < n; k++) { if (k % 4 === 0) for (const w of this.wh) this.query(w); this.sub(h); if (k % 5 === 0) { this.walls(); if (this.touch > 0) this.drag(h * 5); } }
    const b = this.toB(...this.v); this.vf = -b[2]; this.speed = Math.hypot(...this.v); this.beta = this.speed > 2 ? Math.atan2(b[0], Math.abs(b[2])) : 0; this.rpm = this.we * 30 / Math.PI;
  }
  query(w) { const a = this.toW(w.x, 0, w.z); w.px = this.p[0] + a[0]; w.pz = this.p[2] + a[2]; this.groundFn(w.px - this.m[1] * .4, w.pz - this.m[7] * .4, w.g); if (this.oil < 1) w.g.mu *= this.oil; /* paint on the tyres, in battle mode */ if (w.flat) { w.g.mu *= .5; w.g.roll += .16; } /* shot, see chase.js */ if (ROAD.wet > .01) { w.g.mu *= w.g.type > 1 ? 1 - ROAD.wet ** 1.5 * .30 : wetGrip(this.speed); w.g.roll *= 1 + .15 * ROAD.wet; } w.gx = w.px - this.m[1] * .4; w.gz = w.pz - this.m[7] * .4; }

  sub(dt) {
    const c = this.c, m = this.m, v = this.v, o = this.o, F = [0, -c.mass * G, 0], M = [0, 0, 0], inp = this.in, W = this.wh;
    const ow = this.toW(...o), up = [m[1], m[4], m[7]], vb = this.toB(...v), vf = -vb[2], spd = Math.abs(vf);
    // ---- steering
    const tgt = clamp(inp.steer, -c.maxSteer, c.maxSteer), ds = tgt - this.steer; this.steer += clamp(ds, -1.5 * dt, 1.5 * dt);
    const st = this.steer; for (const i of [0, 1]) { const k = Math.tan(st) / c.L, sgn = i ? 1 : -1; W[i].steer = Math.atan(k * c.L / (1 - k * sgn * c.tf / 2 * .6)); } // positive = right
    // ---- suspension
    for (const w of W) {
      const r = this.toW(w.x, 0, w.z), g = w.g, nx = g.nx, ny = g.ny, nz = g.nz; w.r = r;
      const Px = this.p[0] + r[0], Py = this.p[1] + r[1], Pz = this.p[2] + r[2], un = up[0] * nx + up[1] * ny + up[2] * nz;
      const d = ((Px - w.gx) * nx + (Py - g.h) * ny + (Pz - w.gz) * nz) / Math.max(.3, un); // distance down the strut to the ground
      const x = w.st / w.k + (c.cg - d); w.pv = w.vel; w.vel = (x - w.comp) / dt; if (Math.abs(w.vel) > 6) w.vel = 6 * Math.sign(w.vel); w.comp = x; w.contact = x > 0;
      const pvx = v[0] + ow[1] * r[2] - ow[2] * r[1], pvy = v[1] + ow[2] * r[0] - ow[0] * r[2], pvz = v[2] + ow[0] * r[1] - ow[1] * r[0]; w.vn = -(pvx * nx + pvy * ny + pvz * nz); w.d = d;
    }
    for (let i = 0; i < 4; i++) {
      const w = W[i], q = W[i ^ 1]; if (!w.contact) { w.load = 0; continue; }
      let f = w.k * w.comp + (w.vn > 0 ? w.db : w.dr) * w.vn + (w.front ? c.bar[0] : c.bar[1]) * (w.comp - Math.max(0, q.comp)); // spring, damper, anti-roll bar
      const bump = w.comp - w.st / w.k - c.bump[0]; if (bump > 0) f += bump * c.bump[1]; w.load = clamp(f, 0, 26000);
    }
    // ---- engine, clutch, gearbox
    if (this.shiftT > 0) { this.shiftT -= dt; const t = clamp(1 - this.shiftT / c.shift, 0, 1); this.ratio = Math.sign(this.from) !== Math.sign(this.to) ? this.to : this.from + (this.to - this.from) * t; if (this.shiftT <= 0) this.ratio = this.to; } this.sinceShift += dt;
    // drive goes to the back wheels, or on a four-wheel drive to the front ones with a clutch that sends some to the back: more on the throttle, and up to half when the front wheels spin
    const share = c.awd ? this.share = clamp(this.share + clamp(clamp(.08 + .34 * inp.throttle + 1.6 * Math.max(0, (W[0].w + W[1].w - W[2].w - W[3].w) * c.Rf / 2 / Math.max(4, spd) - .01), 0, .5) - this.share, -6 * dt, 6 * dt), 0, .5) : 1;
    const R = this.ratio, wr = c.awd ? (W[0].w + W[1].w) / 2 * (1 - share) + (W[2].w + W[3].w) / 2 * share : (W[2].w + W[3].w) / 2, wg = wr * R; let rpm = this.we * 9.5493, th = clamp(inp.throttle, 0, 1);
    this.boost += ((rpm > c.lag[0] ? th : 0) - this.boost) * dt / (th > this.boost ? c.lag[1] + c.lag[2] / Math.max(rpm, 1000) : .12);
    // traction control
    if (this.as.tc) { const s = c.awd ? Math.max(...W.map(w => w.sk > 0 ? w.slip : 0)) : Math.max(W[2].slip, W[3].slip) * (W[2].sk + W[3].sk > 0 ? 1 : 0), lim = this.as.esc ? 1.0 : 1.7; this.tcCut = s > lim * .8 ? s / lim : 0; } else this.tcCut = 0;
    let te = torqueAt(Math.max(rpm, 700), c.tq) * (this.tune ? this.tune[0] : 1) * th * (.5 + .5 * Math.max(this.boost, 0) / Math.max(th, .05) * (this.boost > th ? th / this.boost : 1)) * (1 - (this.escCut || 0));
    if (this.tcCut) { const hold = (c.awd ? Math.max(0, W[0].fx + W[1].fx + W[2].fx + W[3].fx) : Math.abs(W[2].fx + W[3].fx)) * c.Rr / Math.abs(R * .92); te = Math.min(te, Math.max(0, hold * (1 + 1.6 * (1 - this.tcCut)) + 12)); this.tcOn = this.tcCut > .95 && th > .1; } else this.tcOn = false; // hold the driven tyres at their peak
    if (rpm > c.redline) te = 0; const drag = (c.drag[0] + rpm * c.drag[1]) * (1 - th * .999) * clamp(rpm / c.idle - .85, 0, 1); if (rpm < c.idle + 150) te = Math.max(te, clamp((c.idle - rpm) * .9 + 12, 0, 200));
    // clutch: slips from rest, then locks. Full throttle from rest holds revs up, as launch control does
    const stall = c.stall[0] + c.stall[1] * th * th, wrpm = Math.abs(wg) * 9.549, synced = Math.abs(rpm - wrpm) < 180 && wrpm > c.sync || this.sinceShift < .5 || wrpm > Math.max(stall, 1250);
    let cap = synced ? 1100 : th > .02 ? clamp(te + (rpm - stall) * .35, 0, 900) : wrpm > 1000 ? 1100 : inp.brake > .05 || inp.hand ? 0 : 24;
    if (inp.brake > .05 && th > .3 && spd < 1) cap = 0; if (this.shiftT > 0) cap = Math.min(cap, 750);
    const tc = clamp((this.we - wg) * 38, -cap, cap); this.we = Math.max(20, this.we + (te - drag - tc) / .16 * dt); this.te = te; this.load01 = clamp(te / c.power, 0, 1);
    const Td = tc * R * c.eff, TF = Td * (1 - share), TR = Td * share, dw = W[2].w - W[3].w, // a limited slip differential, or plain ones with the brakes nipping a spinning wheel
      lock = c.awd ? clamp(dw * 40, -1, 1) * (15 + .10 * Math.abs(TR)) : clamp(dw * 90, -1, 1) * (45 + .32 * Math.abs(Td)), lockF = c.awd ? clamp((W[0].w - W[1].w) * 40, -1, 1) * (15 + .16 * Math.abs(TF)) : 0;
    // ---- stability control: compares yaw rate with what the steering asks for
    let escM = 0; this.escOn = false; this.escCut = 0;
    if (this.as.esc && spd > 7 && vf > 0) {
      const ref0 = vf * Math.tan(st) / (c.L * (1 + vf * vf / c.esc[0])), lim = c.esc[1] * G * (this.gmu || 1) / vf, ref = -clamp(ref0, -lim, lim), e = o[1] - ref, b = Math.atan2(vb[0], vf), dead = .12 + 1.4 / Math.max(vf, 10);
      if (Math.abs(e) > dead && Math.abs(o[1]) > Math.abs(ref) || Math.abs(b) > .12) { const s = Math.abs(b) > .12 ? Math.sign(b) * (Math.abs(b) - .10) * 5 + o[1] * .0 : 0; escM = clamp((Math.sign(e) * Math.max(0, Math.abs(e) - dead)) * 9000 + s * 9000, -7000, 7000); this.escOn = Math.abs(escM) > 300; this.escCut = clamp(Math.abs(escM) / 5000, 0, .85); }
    }
    // ---- tyres
    let mug = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], g = w.g, r = w.r, N = w.load; mug += g.mu / 4;
      // contact point velocity
      const ry = r[1] - up[1] * w.d, rx = r[0] - up[0] * w.d, rz = r[2] - up[2] * w.d;
      const cvx = v[0] + ow[1] * rz - ow[2] * ry, cvy = v[1] + ow[2] * rx - ow[0] * rz, cvz = v[2] + ow[0] * ry - ow[1] * rx;
      const cs = Math.cos(w.steer), sn = Math.sin(w.steer); let fx = -m[2] * cs + m[0] * sn, fy = -m[5] * cs + m[3] * sn, fz = -m[8] * cs + m[6] * sn; // wheel heading
      const dn = fx * g.nx + fy * g.ny + fz * g.nz; fx -= g.nx * dn; fy -= g.ny * dn; fz -= g.nz * dn; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      const sx = fy * g.nz - fz * g.ny, sy = fz * g.nx - fx * g.nz, sz = fx * g.ny - fy * g.nx; // right of the wheel
      const vx = cvx * fx + cvy * fy + cvz * fz, vy = cvx * sx + cvy * sy + cvz * sz, av = Math.abs(vx), kp = w.kp * (g.type > 1 ? 1.9 : 1), ap = w.ap * (g.type > 1 ? 1.9 : 1);
      // slip builds up over a rolling distance (relaxation length), which also makes standstill behave
      const sg = .22, ss = .34, e1 = Math.exp(-(av + .5) * dt / sg), e2 = Math.exp(-(av + .5) * dt / ss), slipv = w.w * w.R - vx;
      w.sk = clamp(w.sk * e1 + slipv / (av + .5) * (1 - e1), -4 * kp - 1, 4 * kp + 3); w.sa = clamp(w.sa * e2 - vy / (av + .5) * (1 - e2), -1.6, 1.6);
      const a = w.sk / kp, b = Math.tan(Math.atan(w.sa)) / ap, s = Math.hypot(a, b), mu = w.mu * g.mu * (this.tune ? this.tune[1] : 1) * (1 - .11 * (N / w.F0 - 1)); let f = s > 1e-6 ? mu * N * mf(s) / s : 0;
      let X = f * a, Y = f * b; if (av < 7) { const q = 1 - av / 7, lm = mu * N; X += clamp(slipv * 4500, -N, N) * q; Y += clamp(-vy * 4000, -N * .6, N * .6) * q; const t = Math.hypot(X, Y); if (t > lm) { X *= lm / t; Y *= lm / t; } } // sidewall damping at low speed
      w.fx = X; w.fy = Y; w.slip = s; w.vx = vx; w.vy = vy; w.util = Math.hypot(X, Y) / Math.max(1, mu * N);
      // brakes with ABS
      let bt = inp.brake * (w.front ? c.brake[0] : c.brake[1]); w.absOn = false; if (this.as.abs && inp.brake > 0 && av > 1.2 && a < -.05 && s > .85) { const lim = Math.max(0, Math.abs(X) * w.R * (1 + 2.2 * (1.0 - s))); if (bt > lim) { bt = lim; w.absOn = true; } }
      if (escM && (i === (escM > 0 ? 1 : 0))) bt += Math.abs(escM) / (c.tf / 2) * w.R; if (escM && (i === (escM > 0 ? 3 : 2))) bt += Math.abs(escM) * .25; // positive moment error is a left yaw: brake the outside right
      if (inp.hand && !w.front) bt += inp.hand * c.hand;
      // spin
      const Tq = (w.front ? c.awd ? TF / 2 + (i ? lockF : -lockF) : 0 : TR / 2 + (i === 2 ? -lock : lock)) - X * w.R - Math.sign(w.w) * Math.min(1, Math.abs(w.w)) * g.roll * N * w.R; w.w += Tq / w.I * dt; const lb = bt / w.I * dt; w.w = Math.abs(w.w) <= lb ? 0 : w.w - Math.sign(w.w) * lb; w.ang += w.w * dt; w.brk = bt;
      if (!w.contact) { w.fx = w.fy = 0; w.slip = 0; continue; }
      const ax = X * fx + Y * sx + N * g.nx, ay = X * fy + Y * sy + N * g.ny, az = X * fz + Y * sz + N * g.nz; F[0] += ax; F[1] += ay; F[2] += az;
      M[0] += ry * az - rz * ay; M[1] += rz * ax - rx * az; M[2] += rx * ay - ry * ax; w.cx = this.p[0] + rx; w.cy = this.p[1] + ry; w.cz = this.p[2] + rz;
    }
    this.gmu = mug;
    // ---- aero, and rolling drag of soft ground
    const V = Math.hypot(...v), q = .5 * 1.2 * V; F[0] -= q * c.CdA * (1 - this.tow) * v[0]; F[1] -= q * c.CdA * (1 - this.tow) * v[1]; F[2] -= q * c.CdA * (1 - this.tow) * v[2]; const dfr = q * V * c.liftR, dff = q * V * c.liftF; for (let k = 0; k < 3; k++) F[k] -= up[k] * (dfr + dff); const am = this.toW((dfr * W[2].z + dff * W[0].z), 0, 0); M[0] += am[0]; M[1] += am[1]; M[2] += am[2];
    for (const w of W) if (w.g.type > 1 && w.contact && V > .5) { const k = (w.g.roll - .012) * w.load / V * clamp(V / 4, 0, 1); F[0] -= v[0] * k; F[2] -= v[2] * k; }
    // ---- integrate
    const im = 1 / c.mass; const A = this.toB(F[0] * im, F[1] * im + G, F[2] * im), z = 1 - Math.exp(-dt * 14); for (let k = 0; k < 3; k++) { this.acc[k] += (A[k] - this.acc[k]) * z; v[k] += F[k] * im * dt; this.p[k] += v[k] * dt; }
    const T = this.toB(...M), I = c.I; o[0] += (T[0] - (I[2] - I[1]) * o[1] * o[2]) / I[0] * dt; o[1] += (T[1] - (I[0] - I[2]) * o[2] * o[0]) / I[1] * dt; o[2] += (T[2] - (I[1] - I[0]) * o[0] * o[1]) / I[2] * dt;
    const Q = this.q, hx = o[0] * dt / 2, hy = o[1] * dt / 2, hz = o[2] * dt / 2, [x, y, zq, wq] = Q; Q[0] = x + wq * hx + y * hz - zq * hy; Q[1] = y + wq * hy + zq * hx - x * hz; Q[2] = zq + wq * hz + x * hy - y * hx; Q[3] = wq - x * hx - y * hy - zq * hz; const ql = Math.hypot(...Q); for (let k = 0; k < 4; k++) Q[k] /= ql; this.rot();
  }

  drag(dt) { // scraping along a wall holds the whole car back for as long as it is touching, on top of the friction at the corner that hits
    const v = this.v, [nx, nz] = this.wallN, vn = v[0] * nx + v[2] * nz, tx = v[0] - vn * nx, tz = v[2] - vn * nz, l = Math.hypot(tx, tz), k = clamp((l - 4) / 14, 0, 1); this.touch -= dt; if (!k) return; // none at a crawl, so that you can always pull away
    const d = Math.min(l, WALL.drag * k * dt) / l; v[0] -= tx * d; v[2] -= tz * d;
  }
  walls() { // body corners against the barriers, and the underside against the ground
    const c = this.c, pts = c.pts;
    for (let k = 0; k < 6; k++) {
      const a = pts[k], r = this.toW(...a), g = this.cp[k]; this.groundFn(this.p[0] + r[0], this.p[2] + r[2], g); let nx = 0, nz = 0, pen = 0;
      // only what can be seen stops a car, and from either side. Where nothing stands beside the road it may drive on, and it can come up to a wall from behind
      if (!g.seen && !g.rail) g.free = true;
      else { const q = g.lat < 0 ? -1 : 1, lim = q < 0 ? g.wl : g.wr, a = g.lat * q; if (g.free) { g.free = false; g.out = this.cg.lat * q > lim; } /* past the end of a wall the whole car goes to the side that its middle is on */
        pen = g.out ? lim - a : a - lim; if (pen > 1.9) { g.out = !g.out; pen = 0; } /* right over the barrier: it is behind you now */ const w = g.out ? -q : q; nx = g.tz * w; nz = -g.tx * w; }
      if (pen > 0) { this.metal = g.rail; this.impulse(r, [nx, 0, nz], pen, .12, .22, .5); this.metal = false; }
      const low = g.h + .015 - (this.p[1] + this.toW(a[0], c.sill, a[2])[1]); if (low > 0) this.impulse(this.toW(a[0], c.sill, a[2]), [g.nx, g.ny, g.nz], low, .05, .3, .25);
    }
    if (this.m[4] < .75) { const g = this.sg ||= {}; g.i = this.cg.i; // on its side or its roof: the bodywork carries the car, and grinds along
      for (const a of c.shell) { const r = this.toW(...a), x = this.p[0] + r[0], y = this.p[1] + r[1], z = this.p[2] + r[2]; if (r[1] > -.1) continue; this.groundFn(x, z, g); const low = (g.h + .01 - y) * g.ny; if (low <= 0) continue; const s = this.speed; this.impulse(r, [g.nx, g.ny, g.nz], Math.min(low, .5), .08, g.type > 1 ? .55 : .38, .35); if (s > 4 && g.type < 2) this.rub = [x, y + .03, z, s, true, g.nx, g.nz]; } }
    if (this.fences) for (const o of this.fences(this.p[0], this.p[2])) this.fence(o, pts);
    if (this.solid) for (const o of this.solid(this.p[0], this.p[2])) o.length > 5 ? this.block(o, pts) : this.trunk(o[0], o[1], o[2], o[3], o[4]);
  }
  fence([x, z, tx, tz, len], pts) { // a wall, hedge or fence out in the fields, a straight piece of it from x, z: corners that have gone through it come back to the side the car is on
    const at = (a, b) => (a - x) * tz - (b - z) * tx, side = at(this.p[0], this.p[2]) < 0 ? -1 : 1;
    for (let k = 0; k < 6; k++) { const r = this.toW(...pts[k]), px = this.p[0] + r[0], pz = this.p[2] + r[2], u = (px - x) * tx + (pz - z) * tz; if (u < 0 || u > len) continue; const pen = .2 - at(px, pz) * side; if (pen > 0 && pen < 2.2 && this.p[1] + r[1] < this.cp[k].h + 1.5) this.impulse(r, [tz * side, 0, -tx * side], Math.min(pen, .8), .12, .25, .5); }
  }
  trunk(x, z, rad, top, tree) { // a tree, a post or the corner of a building: a circle against the outline of the car
    if (tree?.down) return; const m = this.m, [nose, back] = this.c.body, dx = x - this.p[0], dz = z - this.p[2]; if (dx * dx + dz * dz > 10 || top < this.p[1]) return;
    const lx = dx * m[0] + dz * m[6], lz = dx * m[2] + dz * m[8], cx = clamp(lx, -.93, .93), cz = clamp(lz, nose, back); let nx = cx - lx, nz = cz - lz, d = Math.hypot(nx, nz), pen, ax = cx, az = cz; if (d >= rad) return;
    if (d > 1e-5) { pen = rad - d; nx /= d; nz /= d; } else { const ex = .93 - Math.abs(lx), ef = lz - nose, er = back - lz; nx = nz = 0; if (ex < ef && ex < er) { nx = -Math.sign(lx) || 1; pen = ex + rad; ax = Math.sign(lx) * .93; } else if (ef < er) { nz = 1; pen = ef + rad; az = nose; } else { nz = -1; pen = er + rad; az = back; } }
    const X = m[0] * nx + m[2] * nz, Z = m[6] * nx + m[8] * nz, l = Math.hypot(X, Z) || 1, r = this.toW(ax, 0, az), n = [X / l, 0, Z / l]; if (tree && this.fell && this.snap(tree, r, n)) return; this.impulse(r, n, Math.min(pen, .6), .10, .3, .5);
  }
  snap(tree, r, n) { // hit hard enough, a tree gives way: the car loses some speed, takes a knock and carries on
    const v = this.v, vn = -(v[0] * n[0] + v[2] * n[2]); if (vn < tree.min) return false; const dv = Math.min(tree.cost, vn * .6), c = this.c; for (const k of [0, 2]) v[k] += n[k] * dv; this.o[1] += clamp((r[2] * n[0] - r[0] * n[2]) * dv * c.mass / c.I[1], -.9, .9) * .5; v[1] += .12 * dv;
    this.blows?.push([r.slice(), n.slice(), Math.min(vn, 3.5 + tree.cost * 1.9)]); this.hit = Math.max(this.hit, 1.6 + tree.cost); const l = Math.hypot(v[0], v[2]) || 1, fx = v[0] / l, fz = v[2] / l, sd = (tree.x - this.p[0]) * -fz + (tree.z - this.p[2]) * fx > 0 ? 1.1 : -1.1; this.fell(tree, fx - fz * sd, fz + fx * sd, vn);
     return true;
  }
  block(o, pts) { // the walls of a building: each corner of the car against the side it came in through
    const [x, z, c, s, hw, hd, top] = o; if (top < this.p[1]) return; const loc = (a, b) => { const dx = a - x, dz = b - z; return [c * dx - s * dz, s * dx + c * dz]; }, [mu, mv] = loc(this.p[0], this.p[2]); if (Math.abs(mu) > hw + 3 || Math.abs(mv) > hd + 3) return; const side = Math.abs(mu) - hw > Math.abs(mv) - hd;
    for (const a of pts) { const r = this.toW(...a), [u, v] = loc(this.p[0] + r[0], this.p[2] + r[2]), pu = hw - Math.abs(u), pv = hd - Math.abs(v); if (pu <= 0 || pv <= 0) continue; const g = Math.sign(side ? mu : mv) || 1; this.impulse(r, side ? [c * g, 0, -s * g] : [s * g, 0, c * g], Math.min(.8, side ? hw - u * g : hd - v * g), .10, .25, .5); }
    for (const a of [-hw, hw]) for (const b of [-hd, hd]) this.trunk(x + c * a + s * b, z - s * a + c * b, .04, top);
  }
  impulse(r, n, pen, e, mu, corr) { // push, below: how fast the whole car is going into it, whatever a spin adds at the corner
    const c = this.c, ow = this.toW(...this.o), v = this.v, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], iI = a => { const b = this.toB(...a); return this.toW(b[0] / c.I[0], b[1] / c.I[1], b[2] / c.I[2]); };
    const wr = X(ow, r), cv = [v[0] + wr[0], v[1] + wr[1], v[2] + wr[2]], vn = dot(cv, n), push = Math.max(0, -dot(v, n)); for (let k = 0; k < 3; k++) this.p[k] += n[k] * pen * corr; if (vn >= 0) return;
    const apply = (d, j) => { for (let k = 0; k < 3; k++) v[k] += d[k] * j / c.mass; const t = X(r, d.map(x => x * j)), b = this.toB(...t); for (let k = 0; k < 3; k++) this.o[k] += b[k] / c.I[k]; };
    const den = d => 1 / c.mass + dot(X(iI(X(r, d)), r), d), j = -(1 + e) * vn / den(n); apply(n, j); const t = cv.map((x, k) => x - n[k] * vn), tl = Math.hypot(...t); if (tl > .05) { const d = t.map(x => -x / tl); apply(d, Math.min(mu * j, tl / den(d))); }
    if (corr === .5) { this.touch = WALL.hold; this.wallN = [n[0], n[2]]; const l = Math.hypot(v[0], v[2]), k = clamp((l - 4) / 14, 0, 1) * Math.min(1, tl / (l || 1)); if (k) { const d = Math.min(.5, WALL.mu * k * j / c.mass / l); v[0] -= v[0] * d; v[2] -= v[2] * d; } } // taken at the middle of the car, so it slows down without being swung round into the wall
    if (this.blows && corr === .5 && this.blows.length < 12 && (vn < -1.6 || tl > 5 && Math.random() < .05)) this.blows.push([r.slice(), n.slice(), Math.max(-vn, 1)]);
    if (corr === .5 && (tl > 4 || vn < -2)) this.rub = [this.p[0] + r[0], this.p[1] + r[1], this.p[2] + r[2], Math.max(tl, -vn * 2), this.metal, n[0], n[2]];
    this.hit = Math.max(this.hit, -vn); this.crash = Math.max(this.crash, Math.min(-vn, push + 3) * (corr === .5 ? 1 : .7)); this.scrape = Math.max(this.scrape, tl);
  }
}
