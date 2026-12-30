// The drone: a real quadcopter's worth of physics with a pilot and a stabilised camera on board. Nothing here places the camera. The pilot decides where the drone ought to be,
// the motors get it there as well as tilt, drag and wind allow, and the camera head turns after the car a moment late, as a person does it. That is why it swings wide in bends,
// drops back when the car pulls away and closes in when it brakes.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, turn = a => { a %= 6.283185; return a > 3.141593 ? a - 6.283185 : a < -3.141593 ? a + 6.283185 : a; };
const G = 9.81, DRAG = .003, TILT = 17, STEP = 1 / 120; // DRAG: flat out it does about 75 m/s, like the drones that chase race cars. TILT: the most it can push sideways, leaning over 60 degrees
// Where the pilot likes to be, in metres: along the road (behind is less than nothing), to the side, up, and for how many seconds. The first list is for driving with, so it stays behind the car
const EASY = [[-9.5, 1.2, 3.1, 9], [-8.2, -1.5, 2.6, 8], [-11.5, .8, 4.6, 8], [-9, 2.2, 3.4, 9], [-12, -1.8, 5.4, 7]];
const BOLD = [[-8, 1, 2.3, 6], [-7, 5.5, 3.2, 6], [-1, 8, 3.4, 5], [9.5, 5, 2.9, 6], [2, -7.5, 3.8, 4], [-9, -4, 3, 6], [-15, 3, 10, 6], [-7, 4, 16, 5], [-3, 15, 9, 7], [10, 7, 7, 5], [-6, 6.5, 2.6, 6], [-12, -2, 4.5, 6]];
const calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches ? .3 : 1;

// H: height of the ground. solid: what stands near a spot. cars: everyone on the road. air: how rough the weather is, 0 to 1. sun: where it is, and how strong
// trees: every tree, as trees.js keeps them
export function makeDrone({ trk, H, solid, trees, cars, air, sun }) {
  const D = { live: false, dist: 0, ex: 1, p: [0, 0, 0], v: [0, 0, 0] }, plan = [0, 0, 0], go = [0, 0, 0], a = [0, 0, 0], ff = [0, 0, 0], goal = [0, 0, 0], was = [0, 0, 0], gust = [0, 0, 0], seen = [0, 0, 0], head = { yaw: 0, pitch: 0, wy: 0, wp: 0, roll: 0, ly: 0, lp: 0 };
  let k = 0, left = 0, tuck = 0, need = 0, side = 1, t = 0, bold = false, room = 0, lift = 0, look = 0, spare = 0, cut = false;
  // a spot on the road, i samples along and lat metres to the right, with the way it runs there
  const spot = (i, lat, o) => { const f = Math.floor(i), w = i - f, m = trk.ix(f), n = trk.ix(f + 1), x = lerp(trk.TX[m], trk.TX[n], w), z = lerp(trk.TZ[m], trk.TZ[n], w), l = Math.hypot(x, z) || 1; o.tx = x / l; o.tz = z / l; o.x = lerp(trk.X[m], trk.X[n], w) - o.tz * lat; o.z = lerp(trk.Z[m], trk.Z[n], w) + o.tx * lat; o.y = lerp(trk.Y[m], trk.Y[n], w); return o; }, A = {}, B = {}, C = {};
  // how wide each kind of tree is at each height, measured from its own leaves and branches, and which trees reach over each square of ground
  const shapes = new Map(), wood = new Map(), Q = 8, cell = (x, z) => (Math.floor(x / Q) + 4096) * 8192 + Math.floor(z / Q) + 4096; let planted = false;
  const shape = g => { let s = shapes.get(g); if (s) return s; const P = g.attributes.position, L = Array.from({ length: 20 }, () => []); let top = 0; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i)); for (let i = 0; i < P.count; i++) L[clamp(P.getY(i) / top * 20 | 0, 0, 19)].push(Math.hypot(P.getX(i), P.getZ(i))); shapes.set(g, s = { top, r: L.map(q => q.length ? q.sort((a, b) => a - b)[q.length * .97 | 0] : 0) }); return s; };
  function plant() { planted = true; for (const t of trees()) { const S = t.at.map(([m, i]) => { const a = m.instanceMatrix.array, k = i * 16, s = shape(m.geometry); return { y: Math.hypot(a[k + 4], a[k + 5], a[k + 6]) * s.top, r: s.r, w: Math.hypot(a[k], a[k + 1], a[k + 2]) }; }), y = Math.max(...S.map(s => s.y)), r = Array.from({ length: 20 }, (_, i) => Math.max(...S.map(s => { const j = (i + .5) / 20 * y / s.y * 20 | 0; return j < 20 ? s.r[j] * s.w : 0; }))), o = { t, x: t.x, z: t.z, g: H(t.x, t.z), y, r, R: Math.max(...r) }, R = o.R + 2; for (let i = Math.floor((o.x - R) / Q); i <= (o.x + R) / Q; i++) for (let j = Math.floor((o.z - R) / Q); j <= (o.z + R) / Q; j++) { const k = cell(i * Q + 1, j * Q + 1); (wood.get(k) || wood.set(k, []).get(k)).push(o); } } }
  const none = [], leaves = (x, y, z, pad) => { if (!planted) plant(); for (const o of wood.get(cell(x, z)) || none) { const h = y - o.g, d = Math.hypot(x - o.x, z - o.z); if (o.t.down || h > o.y + pad || d > o.R + pad) continue; for (const u of [-pad, 0, pad]) if (d < o.r[clamp((h + u) / o.y * 20 | 0, 0, 19)] + pad) return o; } return null; };
  D.leaves = leaves;
  // is there a tree, a house or a post here? pad: how much room to leave
  const blocked = (x, y, z, pad) => { for (const o of solid(x, z)) {
    if (o.length > 5) { const dx = x - o[0], dz = z - o[1], u = Math.abs(dx * o[2] - dz * o[3]) - o[4], v = Math.abs(dx * o[3] + dz * o[2]) - o[5]; if (u < pad && v < pad && y < Math.min(o[6], H(o[0], o[1]) + 22) + pad) return true; continue; }
    if (!o[4]?.down && !(o[4]?.k >= 0) && Math.hypot(x - o[0], z - o[1]) < o[2] + pad && y < o[3] + pad) return true; } return !!leaves(x, y, z, pad); };
  const hidden = (x, y, z, c) => { for (const u of [.2, .4, .6, .8]) { const X = lerp(x, c[0], u), Y = lerp(y, c[1] + .4, u), Z = lerp(z, c[2], u); if (H(X, Z) > Y || blocked(X, Y, Z, 0)) return true; } return false; };
  const lane = (car, dl, i) => { const m = trk.ix(Math.round(i)), bend = Math.abs(trk.K[m]); return car.cg.lat * .7 + clamp(dl, -.6 / Math.max(.01, bend), .6 / Math.max(.01, bend)); };
  // the pilot looks a second and a half down the road and comes in over the tarmac when something is in the way
  function scout(car, vs) { const ds = trk.ds, i0 = car.cg.i + car.cg.t; let best = 1, far = -1; for (const q of [0, .3, .6, .8, 1]) { let ok = true, j = 0; for (; ok && j < 9; j++) { const i = i0 + (plan[0] + vs * j * .2) / ds; spot(i, lane(car, plan[1], i) * (1 - q), A); const y = Math.max(A.y, H(A.x, A.z)) + lerp(plan[2], Math.min(plan[2], 2.7), q); if (blocked(A.x, y, A.z, .9) || !j && hidden(A.x, y, A.z, car.p)) ok = false; } if (ok) return q; if (j > far) { far = j; best = q; } } return best; } // no clear way: whichever stays clear for longest
  function next(list) { const o = list[k++ % list.length]; if (k % list.length === 0) side = -side; go[0] = o[0] + Math.sign(o[0]) * room; go[1] = o[1] * side; go[2] = o[2] + lift; left = o[3] * (.8 + Math.random() * .5); }
  D.stop = () => { D.live = false; }; D.fresh = () => { D.live = false; spare = 0; };
  // take off from wherever the last camera stood, so the picture never jumps, or start in place if that was inside the car or far away
  function launch(cam, car, far, list) {
    next(list); const c = car.p, d = far ? 1e9 : Math.hypot(cam.position.x - c[0], cam.position.y - c[1], cam.position.z - c[2]); plan.splice(0, 3, ...go); tuck = 0; left += 2; const i = car.cg.i + car.cg.t + plan[0] / trk.ds;
    if (d > 3 && d < 45) { D.p = cam.position.toArray(); const e = cam.matrixWorld.elements; head.yaw = Math.atan2(-e[8], -e[10]); head.pitch = Math.asin(clamp(-e[9], -1, 1)); } else { cut = true; tuck = scout(car, 0); spot(i, lane(car, plan[1], i) * (1 - tuck), A); D.p = [A.x, Math.max(A.y, H(A.x, A.z)) + lerp(plan[2], Math.min(plan[2], 3), tuck), A.z]; const dx = c[0] - D.p[0], dy = c[1] - D.p[1], dz = c[2] - D.p[2]; head.yaw = Math.atan2(dx, dz); head.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }
    D.v = car.v.slice(); for (const o of [a, ff, gust]) o.fill(0); goal.fill(NaN); seen.splice(0, 3, ...c); head.wy = head.wp = head.roll = 0; head.ly = NaN; look = need = tuck; D.live = true; spare = 0;
  }
  function pilot(car, dt) { // where the drone ought to be now
    const list = bold ? BOLD : EASY, w = bold ? .85 : .6, vs = car.v[0] * car.cg.tx + car.v[2] * car.cg.tz; if ((left -= dt) < 0) next(list); if (need > .5) go[0] = plan[0] < 3 ? Math.min(go[0], -9) : Math.max(go[0], 10); // over the road there is no room to be level with the car
    for (let q = 0; q < 3; q++) { look = 1 - Math.exp(-dt * w); plan[q] += (go[q] - plan[q]) * look; }
    if ((scout.t = (scout.t || 0) + dt) > .1) { scout.t = 0; need = scout(car, Math.max(0, vs)); } tuck += clamp(need - tuck, -dt * .3, dt * 1.8);
    const i = car.cg.i + car.cg.t + plan[0] / trk.ds; spot(i, lane(car, plan[1], i) * (1 - tuck), A); let up = lerp(plan[2], Math.min(plan[2], 2.7), tuck), y = 0; for (const q of [-8, 0, 8]) y += spot(i + q / trk.ds, 0, B).y / 3; y = Math.max(y, H(A.x, A.z) - .4) + up;
    for (const e of cars()) { if (e.out === 3) continue; const c = e.car, d = Math.hypot(c.p[0] - D.p[0], c.p[2] - D.p[2]); if (d < 17) y = Math.max(y, c.p[1] + (2.5 + (c.c.eye[0] || 0) * .5) * clamp((17 - d) / 8, 0, 1)); } // never through anybody's roof
    for (const q of [0, .25, .5, .8, 1.1]) y = Math.max(y, H(D.p[0] + D.v[0] * q, D.p[2] + D.v[2] * q) + 1.4 - q * 2); // hills in the way
    was.splice(0, 3, ...goal); goal[0] = A.x; goal[1] = y; goal[2] = A.z; for (let q = 0; q < 3; q++) { const v = isNaN(was[q]) ? car.v[q] : clamp((goal[q] - was[q]) / dt, -90, 90); ff[q] += (v - ff[q]) * (isNaN(was[q]) ? 1 : 1 - Math.exp(-dt / (q === 1 ? .35 : .22))); } // a fifth of a second to see what the car has done
    spot(i + vs * .12 / trk.ds, 0, B); spot(i + vs * .36 / trk.ds + .01, 0, C); const l = Math.max(.24, .01); pilot.x = (C.tx - B.tx) / l * vs * .8; pilot.z = (C.tz - B.tz) / l * vs * .8; // the bend is there to be seen, so the lean starts early
  }
  function motors(dt) { // one small step of flight
    const p = D.p, v = D.v, rough = air(), s = Math.sqrt(dt); for (let q = 0; q < 3; q++) gust[q] += -gust[q] * dt * .8 + (Math.random() - .5) * 3.46 * s * (q === 1 ? 1 : 2.2) * (1 + rough * 2.2);
    const rx = v[0] - gust[0] - rough * 5, ry = v[1] - gust[1], rz = v[2] - gust[2] - rough * 3, r = Math.hypot(rx, ry, rz) * DRAG, sp = Math.hypot(...v) * DRAG;
    let x = (goal[0] - p[0]) * 2.9 + (ff[0] - v[0]) * 3.1 + pilot.x + v[0] * sp, y = (goal[1] - p[1]) * 3.4 + (ff[1] - v[1]) * 3.4, z = (goal[2] - p[2]) * 2.9 + (ff[2] - v[2]) * 3.1 + pilot.z + v[2] * sp;
    for (const o of solid(p[0], p[2])) if (o.length <= 5 && !o[4]?.down) { const dx = p[0] - o[0], dz = p[2] - o[1], d = Math.hypot(dx, dz) || 1; if (d < 2.6 && p[1] < o[3] + 2) { const f = (2.6 - d) * 14 / d; x += dx * f; z += dz * f; } }
    { const o = leaves(p[0], p[1], p[2], .8); if (o) { const dx = p[0] - o.x, dz = p[2] - o.z, d = Math.hypot(dx, dz) || 1; x += dx / d * 12; z += dz / d * 12; y -= 4; } }
    { const c = seen, dx = p[0] - c[0], dz = p[2] - c[2], d = Math.hypot(dx, dz) || 1, near = (bold ? 6.5 : 7.5) - d; if (near > 0) { x += dx / d * near * 7; z += dz / d * near * 7; y += near * 2; } } // don't crowd the car
    const l = Math.hypot(x, z), m = l > TILT ? TILT / l : 1, lag = 1 - Math.exp(-dt / .13); a[0] += (x * m - a[0]) * lag; a[2] += (z * m - a[2]) * lag; a[1] += (clamp(y, -7.5, 14) - a[1]) * (1 - Math.exp(-dt / .07)); // it has to lean before it can go anywhere
    v[0] += (a[0] - rx * r) * dt; v[1] += (a[1] - ry * r) * dt; v[2] += (a[2] - rz * r) * dt; for (let q = 0; q < 3; q++) p[q] += v[q] * dt; const g = H(p[0], p[2]) + .7; if (p[1] < g) { p[1] = g; if (v[1] < 0) v[1] = 0; }
  }
  // the camera head. It leads the turn, but lags and overshoots a little, and leaves the car low in the picture with the road ahead of it
  function gimbal(car, dt, tall) {
    const p = D.p, c = car.p, h = head, dx0 = c[0] - p[0], dz0 = c[2] - p[2], n = Math.hypot(dx0, dz0) || 1, b = clamp((dx0 * car.cg.tx + dz0 * car.cg.tz) / n, 0, 1), ahead = (bold ? 5 : 8.5) * b * b; spot(car.cg.i + car.cg.t + ahead / trk.ds, car.cg.lat * .8, C); const w = clamp(ahead / 4, 0, 1), away = Math.abs(car.cg.lat) > 9 ? 0 : w * clamp((n - 4) / 4, 0, 1);
    const x = lerp(c[0], C.x, away) - p[0], z = lerp(c[2], C.z, away) - p[2], y = lerp(c[1], C.y + .5, away) + .35 - (tall ? .17 * n : 0) - p[1], l = Math.hypot(x, z), yaw = Math.atan2(x, z), pitch = Math.atan2(y, l);
    const vy = isNaN(h.ly) ? 0 : clamp(turn(yaw - h.ly) / dt, -4, 4), vp = isNaN(h.ly) ? 0 : clamp((pitch - h.lp) / dt, -3, 3); h.ly = yaw; h.lp = pitch; const W = bold ? 5 : 6.5, Z = 1.6; h.wy += (turn(yaw - h.yaw) * W * W + (vy * .84 - h.wy) * Z * W) * dt; h.wp += ((pitch - h.pitch) * W * W + (vp * .84 - h.wp) * Z * W) * dt; h.yaw = turn(h.yaw + h.wy * dt); h.pitch = clamp(h.pitch + h.wp * dt, -1.45, .6);
    const v = D.v, f = Math.hypot(...v) * DRAG, side = -(a[0] - v[0] * f) * Math.cos(h.yaw) + (a[2] - v[2] * f) * Math.sin(h.yaw), lean = Math.atan2(side, G + Math.max(-4, a[1])); h.roll += (Math.tanh(lean * (bold ? 1.5 : 1.3)) * (bold ? .17 : .12) * calm - h.roll) * (1 - Math.exp(-dt / .16)); // the camera head takes out most of the lean, and all of what it takes just to hold a steady speed, so the horizon only tips in bends
  }
  // one frame. Returns true when the picture has jumped to a new place
  D.fly = (cam, car, dt, o = {}) => {
    bold = !!o.bold; cut = false; room = car.c.room || 0; lift = (car.c.eye[0] || 0) * .6; // more room for the bigger cars
    const list = bold ? BOLD : EASY, c = car.p, hop = Math.hypot(c[0] - seen[0], c[1] - seen[1], c[2] - seen[2]); if (!D.live || o.fresh || hop > 12 + dt * 110 || !isFinite(D.p[0] + head.yaw) || Math.hypot(D.p[0] - c[0], D.p[2] - c[2]) > 130) launch(cam, car, o.fresh || D.live, list);
    if (dt > 0) { const n = Math.max(1, Math.round((spare + dt) / STEP)), w = dt / n; pilot(car, dt); const g = goal.slice(), f = isNaN(was[0]) ? ff : [0, 1, 2].map(q => (g[q] - was[q]) / dt); for (let q = 1; q <= n; q++) { for (let m = 0; m < 3; m++) goal[m] = g[m] - f[m] * dt * (1 - q / n); motors(w); } goal.splice(0, 3, ...g); gimbal(car, dt, o.tall); t += dt; } seen.splice(0, 3, ...c);
    // what the motors and the wind leave in the picture: a slow wander, a quicker tremble, and a fine buzz when it is working hard
    const v = Math.hypot(...D.v), r = 1 + air() * 1.6, s = .0016 * r, q = (.0004 + v * .000016) * r * calm, Y = Math.sin(t * 1.9) * s + Math.sin(t * 4.3 + 1) * s * .5 + Math.sin(t * 19.7) * q + Math.sin(t * 31.3 + 2) * q * .6, P = Math.sin(t * 1.4 + 2) * s + Math.sin(t * 5.1) * s * .5 + Math.sin(t * 23.1 + 1) * q + Math.sin(t * 37.9) * q * .6;
    cam.position.set(...D.p); cam.rotation.order = 'YXZ'; cam.rotation.set(head.pitch + P, head.yaw + Y + Math.PI, -head.roll + Math.sin(t * 1.1) * s); cam.up.set(0, 1, 0); cam.fov = o.tall ? 68 : 47; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); D.dist = Math.hypot(D.p[0] - c[0], D.p[1] - c[1], D.p[2] - c[2]);
    { const e = cam.matrixWorld.elements, [S, k] = sun(), f = clamp((-(e[8] * S.x + e[9] * S.y + e[10] * S.z) - .45) / .5, 0, 1); D.ex = cut ? 1 - .24 * f * k : D.ex + (1 - .24 * f * k - D.ex) * (1 - Math.exp(-dt * 1.8)); } // automatic exposure: it turns itself down facing the sun, a moment late
    return cut;
  };
  return D;
}
