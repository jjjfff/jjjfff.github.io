// The robot in the back of the pickup, as physics: a Unitree G1 (29 motors) simulated by MuJoCo and kept on its feet by a policy trained with reinforcement learning. No rendering here, so it also runs under Node.
// It is worked out in the load bed's own frame: x to the cab, y to the truck's left, z up, from the middle of the bed's floor. The truck's braking, cornering and bouncing are felt as the forces anything standing on it feels.
const half = h => { const s = h & 32768 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return s * (e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24); };
export const STEP = .005, EVERY = 4; // physics at 200 Hz, a decision 50 times a second, as in its training

// The policy: 100 numbers in, 110 for the first one trained in the pickup or 118 for the hard-trained one, and 29 joint targets out
export function makePolicy(meta, buf) {
  const H = new Uint16Array(buf), W = new Float32Array(H.length); for (let i = 0; i < H.length; i++) W[i] = half(H[i]);
  const L = meta.net, out = L.map(l => new Float32Array(l.m)), x0 = new Float32Array(100);
  if (meta.elu) return obs => { let x = obs; L.forEach((l, k) => { const y = out[k], n = l.n, last = k === L.length - 1; for (let i = 0, p = l.w; i < l.m; i++) { let s = W[l.b + i]; for (let j = 0; j < n; j++) s += W[p++] * x[j]; y[i] = last || s > 0 ? s : Math.expm1(s); } x = y; }); return x; };
  return obs => { let x = x0; for (let i = 0; i < 100; i++) x[i] = (obs[i] - meta.mean[i]) / meta.std[i];
    L.forEach((l, k) => { const y = out[k], n = l.n; for (let i = 0, p = l.w; i < l.m; i++) { let s = W[l.b + i]; for (let j = 0; j < n; j++) s += W[p++] * x[j]; y[i] = s; }
      if (l.g !== undefined) { let m = 0, v = 0; for (const a of y) m += a; m /= l.m; for (const a of y) v += (a - m) ** 2; v = 1 / Math.sqrt(v / l.m + 1e-5); for (let i = 0; i < l.m; i++) { const a = (y[i] - m) * v * W[l.g + i] + W[l.c + i]; y[i] = a / (1 + Math.exp(-a)); } } x = y; });
    for (let i = 0; i < 29; i++) x[i] = Math.tanh(x[i]) * meta.raw[i] + meta.bias[i]; return x; };
}

// mj: the loaded MuJoCo module. xml: g1-body.xml
export function makeSim(mj, xml, meta, buf) {
  const model = mj.MjModel.from_xml_string(xml), data = new mj.MjData(model), policy = makePolicy(meta, buf), nb = model.nbody, obs = new Float32Array(meta.net[0].n), act = new Float32Array(29), mass = Float64Array.from(model.body_mass);
  const S = { model, data, n: 0, t: 0, up: 1, want: [0, 0, 0], walk: false, phase: [Math.PI, Math.PI], limp: false, face: 0, rises: meta.net[0].n > 110, home: [-.08, 0] };
  S.reset = (x = S.home[0], y = S.home[1], yaw = 0) => { mj.mj_resetData(model, data); const q = data.qpos; q[0] = x; q[1] = y; q[2] = .765; q[3] = Math.cos(yaw / 2); q[4] = q[5] = 0; q[6] = Math.sin(yaw / 2); for (let i = 0; i < 29; i++) { q[7 + i] = meta.rest[i]; data.ctrl[i] = meta.rest[i]; } act.fill(0); S.n = 0; S.t = 0; S.limp = false; S.face = yaw; S.phase = [Math.PI, Math.PI]; mj.mj_forward(model, data); };
  // turns a vector in the bed's frame into the robot's own
  const toRobot = (q, v) => { const w = q[3], x = -q[4], y = -q[5], z = -q[6], tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
  S.toRobot = v => toRobot(data.qpos, v);
  function decide(f) {
    const q = data.qpos, v = data.qvel, down = f.down, g = toRobot(q, down), o = toRobot(q, f.o); S.up = -g[2];
    S.steer?.(f);
    const go = Math.hypot(...S.want) > .01; if (go) { if (S.phase[0] === S.phase[1]) S.phase = [0, Math.PI]; S.phase = S.phase.map(p => { p += 2 * Math.PI / 50; return p > Math.PI ? p - 2 * Math.PI : p; }); } else S.phase = [Math.PI, Math.PI];
    let k = 0; for (let i = 0; i < 29; i++) obs[k++] = act[i]; for (let i = 0; i < 3; i++) obs[k++] = (v[3 + i] + o[i]) * .25; obs[k++] = S.want[2]; obs[k++] = S.want[0]; obs[k++] = S.want[1]; obs[k++] = Math.cos(S.phase[0]); obs[k++] = Math.cos(S.phase[1]);
    for (let i = 0; i < 29; i++) obs[k++] = q[7 + i] - meta.rest[i]; for (let i = 0; i < 29; i++) obs[k++] = v[6 + i] * .05; for (let i = 0; i < 3; i++) obs[k++] = g[i]; obs[k++] = Math.sin(S.phase[0]); obs[k++] = Math.sin(S.phase[1]);
    if (obs.length > 100) { // the pull it feels, where it stands and which way it faces, and its speed over the bed
      const p = toRobot(q, f.g), s = toRobot(q, [v[0], v[1], v[2]]), y = 2 * Math.atan2(q[6], q[3]), c = Math.cos(y), h = Math.sin(y), ex = q[0] - S.home[0], ey = q[1] - S.home[1];
      for (let i = 0; i < 3; i++) obs[k++] = p[i] / 9.81; obs[k++] = c * ex + h * ey; obs[k++] = c * ey - h * ex; obs[k++] = Math.sin(y - S.face); obs[k++] = Math.cos(y - S.face) - 1; for (let i = 0; i < 3; i++) obs[k++] = s[i];
      if (S.rises) { for (let i = 0; i < 5; i++) obs[k++] = f.drive[i]; obs[k++] = h; obs[k++] = c - 1; obs[k++] = q[2] - .74; for (let i = 0; i < k; i++) obs[i] = Math.max(-20, Math.min(20, obs[i])); } } // what the driver is doing, which way it faces in the bed and how high it stands
    act.set(policy(obs)); const c = data.ctrl; for (let i = 0; i < 29; i++) c[i] = meta.rest[i] + act[i] * .25;
  }
  // One step of 5 ms. f: what the bed is doing, in its own frame: g is the pull felt at its middle (gravity less its own acceleration), o how fast it turns, al how fast that changes, down which way real gravity points, drive what the driver is doing
  S.step = f => {
    if (S.limp) for (let i = 0; i < 29; i++) data.ctrl[i] = data.qpos[7 + i]; else if (S.n % EVERY === 0) decide(f); // limp: the motors only drag
    const G = model.opt.gravity; G[0] = f.g[0]; G[1] = f.g[1]; G[2] = f.g[2];
    const F = data.xfrc_applied, P = data.xipos, V = data.cvel, C = data.subtree_com, [ox, oy, oz] = f.o, [ax, ay, az] = f.al;
    for (let b = 1; b < nb; b++) { const m = mass[b], i = b * 3, x = P[i], y = P[i + 1], z = P[i + 2], j = b * 6, wx = V[j], wy = V[j + 1], wz = V[j + 2], dx = x - C[3], dy = y - C[4], dz = z - C[5]; // MuJoCo keeps each body's speed as seen from the robot's centre of mass
      const vx = V[j + 3] + wy * dz - wz * dy, vy = V[j + 4] + wz * dx - wx * dz, vz = V[j + 5] + wx * dy - wy * dx, cx = oy * z - oz * y, cy = oz * x - ox * z, cz = ox * y - oy * x;
      F[j] = -m * (ay * z - az * y + oy * cz - oz * cy + 2 * (oy * vz - oz * vy)); F[j + 1] = -m * (az * x - ax * z + oz * cx - ox * cz + 2 * (oz * vx - ox * vz)); F[j + 2] = -m * (ax * y - ay * x + ox * cy - oy * cx + 2 * (ox * vy - oy * vx)); }
    mj.mj_step(model, data); S.n++; S.t += STEP;
  };
  S.reset(); return S;
}
export const STILL = { g: [0, 0, -9.81], o: [0, 0, 0], al: [0, 0, 0], down: [0, 0, -1], drive: [0, 0, 0, 0, 0] };

// The same robot, limp, on a road that has no truck under it. The road is a flat sheet put under wherever the robot has got to. It has to start off centre and tilted, or MuJoCo takes it as fixed to the origin
export function makeTumble(mj, xml) {
  const model = mj.MjModel.from_xml_string(xml.replace(/<geom name="(cab|gate|left|right|arch-?1)"[^>]*>/g, '').replace(/<geom name="floor"[^>]*>/, '<geom name="road" type="plane" pos="0 0 -9" euler="1 0 0" size="0 0 1" contype="2" conaffinity="1" friction=".5 .02 .002" solref=".02 2.5"/>')), data = new mj.MjData(model), B = { model, data };
  B.start = (q, v) => { mj.mj_resetData(model, data); for (let i = 0; i < 36; i++) data.qpos[i] = q[i]; for (let i = 0; i < 35; i++) data.qvel[i] = Math.max(-60, Math.min(60, v[i])); mj.mj_forward(model, data); };
  B.road = (at, n) => { const P = model.geom_pos, Q = model.geom_quat, l = Math.hypot(1 + n[2], n[0], n[1]); for (let i = 0; i < 3; i++) P[i] = at[i]; Q[0] = (1 + n[2]) / l; Q[1] = -n[1] / l; Q[2] = n[0] / l; Q[3] = 0; };
  B.step = () => { data.qvel[2] = Math.min(data.qvel[2], 4.5); for (let i = 0; i < 29; i++) data.ctrl[i] = data.qpos[7 + i]; mj.mj_step(model, data); };
  return B;
}
