// The scan itself, step by step, with no knowledge of AR or drawing.
// Feed it the phone's aim every frame with update(); it says what to show.
import { rayLevel, rayUpright, rayWall, dist, walls, selfCrosses, signedArea } from './geom.js';

const m = v => v.toFixed(2) + ' m';
const SNAP = 0.25; // metres: how close to corner 1 counts as closing the room
let ids = 0;

export class Scanner {
  constructor() {
    this.s = { step: 'floor', floor: 0, corners: [], height: 0, aim: 'floor', openings: [], kind: null, first: null, gap: null };
    this.past = []; this.recent = []; this.target = null; this.tracking = false; this.note = '';
  }

  // ray: {o:[x,y,z], d:[x,y,z]} or null when tracking is lost. hit: [x,y,z] on a level surface, or null.
  update(ray, hit, now) {
    this.tracking = !!ray;
    this.target = ray ? this.#aim(ray, hit) : null;
    const key = t => `${this.s.step}|${this.s.aim}|${t.wall ?? ''}`;
    if (!this.target?.ok) { this.recent = []; return; }
    this.recent = this.recent.filter(r => now - r.now < 250 && r.key === key(this.target));
    this.recent.push({ now, key: key(this.target), p: this.target.p });
  }

  #aim({ o, d }, hit) {
    const s = this.s;
    if (s.step === 'floor') {
      if (!hit) return { ok: false, why: 'Move the phone slowly from side to side' };
      const drop = o[1] - hit[1];
      if (drop < 0.5) return { ok: false, why: 'Too high up to be the floor' };
      return { ok: true, p: hit, warn: drop < 1 ? 'Is that furniture? Aim at the floor itself' : '' };
    }
    if (s.step === 'corner') {
      const up = s.aim === 'ceiling', y = s.floor + (up ? s.height : 0), q = rayLevel(o, d, y);
      if (!q) return { ok: false, why: up ? 'Aim up at the ceiling corner' : 'Aim down at the floor corner' };
      const away = dist(q, [o[0], o[2]]);
      if (away > 10) return { ok: false, why: 'Too far away, move closer' };
      const first = s.corners[0], close = s.corners.length > 2 && dist(q, [first.x, first.z]) < SNAP;
      return { ok: true, p: [q[0], y, q[1]], close, warn: away > (up ? 2 : 3) ? 'Step closer for a better measurement' : '' };
    }
    if (s.step === 'height') {
      const c = s.corners[0], r = rayUpright(o, d, [c.x, c.z]);
      if (!r || r.miss > 0.6) return { ok: false, why: 'Aim up the yellow line at corner 1' };
      const h = r.y - s.floor;
      if (h < 1.2 || h > 8) return { ok: false, why: h < 1.2 ? 'Aim higher, where the wall meets the ceiling' : 'Aim lower' };
      return { ok: true, p: [c.x, r.y, c.z] };
    }
    if (!s.kind) return null;
    // Openings: the nearest wall in front of the phone, or the wall the first tap was on.
    const ws = this.walls(); let best = null;
    ws.forEach(([a, b], i) => {
      if (s.first && s.first.wall !== i) return;
      const r = rayWall(o, d, a, b);
      if (r && (s.first || (r.u > -0.05 && r.u < r.L + 0.05)) && (!best || r.t < best.t)) best = { ...r, wall: i, a, b };
    });
    if (!best) return { ok: false, why: 'Aim at a wall' };
    const u = Math.min(best.L, Math.max(0, best.u)), door = s.kind === 'door' && !s.first;
    const v = door ? 0 : Math.min(s.height, Math.max(0, best.y - s.floor)), k = u / best.L;
    return { ok: true, wall: best.wall, u, v,
      p: [best.a[0] + (best.b[0] - best.a[0]) * k, s.floor + v, best.a[1] + (best.b[1] - best.a[1]) * k] };
  }

  // Tapping shakes the phone, so use the average of the last quarter second if it was steady.
  #steady() {
    const r = this.recent, last = this.target.p;
    const mean = [0, 1, 2].map(i => r.reduce((a, q) => a + q.p[i], 0) / r.length);
    return r.every(q => Math.hypot(...q.p.map((v, i) => v - mean[i])) < 0.05) ? mean : last;
  }

  #save() { this.past.push(JSON.stringify(this.s)); this.recent = []; this.note = ''; }
  undo() {
    if (this.past.length) { this.s = JSON.parse(this.past.pop()); this.recent = []; this.note = ''; }
  }

  walls() { return walls(this.s.corners.map(c => [c.x, c.z])); }

  // Returns what was placed, so the AR side can pin it to the real world.
  mark() {
    const t = this.target;
    if (!t?.ok) return null;
    const p = this.#steady(), s = this.s;
    if (s.step === 'floor') {
      this.#save(); this.s.floor = p[1]; this.s.step = 'corner';
      return { type: 'floor', p };
    }
    if (s.step === 'corner') {
      if (t.close) return this.close(dist([p[0], p[2]], [s.corners[0].x, s.corners[0].z]));
      const last = s.corners.at(-1);
      if (last && dist([p[0], p[2]], [last.x, last.z]) < 0.05) { this.note = 'That corner is already marked'; return null; }
      this.#save();
      const c = { x: p[0], z: p[2], id: ++ids };
      this.s.corners.push(c);
      if (this.s.corners.length === 1) this.s.step = 'height';
      return { type: 'corner', id: c.id, p: [c.x, this.s.floor, c.z] };
    }
    if (s.step === 'height') {
      this.#save(); this.s.height = p[1] - s.floor; this.s.step = 'corner';
      return { type: 'height' };
    }
    const [a, b] = this.walls()[t.wall], L = dist(a, b);
    const u = Math.min(L, dist(a, [p[0], p[2]])), v = p[1] - s.floor;
    if (!s.first) { this.#save(); this.s.first = { wall: t.wall, u, v }; return { type: 'opening' }; }
    const f = s.first;
    if (Math.abs(u - f.u) < 0.1 || Math.abs(v - f.v) < 0.1) { this.note = 'Aim at the opposite top corner'; return null; }
    this.#save();
    this.s.openings.push({ type: s.kind, wall: f.wall, u0: Math.min(u, f.u), u1: Math.max(u, f.u), v0: s.kind === 'door' ? 0 : Math.min(v, f.v), v1: Math.max(v, f.v) });
    this.s.kind = this.s.first = null;
    return { type: 'opening' };
  }

  close(gap = null) {
    const c = this.s.corners.map(c => [c.x, c.z]);
    if (c.length < 3) return null;
    if (selfCrosses(c) || Math.abs(signedArea(c)) < 0.2) { this.note = 'The walls cross over. Undo and mark corners in order'; return null; }
    this.#save(); this.s.gap = gap; this.s.step = 'openings'; this.s.aim = 'floor';
    return { type: 'closed' };
  }

  setHeight(h) { this.#save(); this.s.height = h; this.s.step = 'corner'; }
  toggleAim() { this.s.aim = this.s.aim === 'floor' ? 'ceiling' : 'floor'; this.recent = []; }
  startOpening(kind) { this.#save(); this.s.kind = kind; }

  // Called when AR refines where a pinned point really is.
  moved(id, x, y, z) {
    if (id === 'floor') this.s.floor = y;
    else { const c = this.s.corners.find(c => c.id === id); if (c) { c.x = x; c.z = z; } }
  }

  get complete() { return this.s.step === 'openings'; }

  ui() {
    const s = this.s, t = this.target, n = s.corners.length;
    const live = t?.ok && n && s.step === 'corner' ? m(dist([t.p[0], t.p[2]], [s.corners[n - 1].x, s.corners[n - 1].z])) : '';
    let u;
    if (s.step === 'floor') u = { title: 'Find the floor', help: 'Aim at a clear patch of floor. When the ring lies flat on it, tap.', button: 'This is the floor' };
    else if (s.step === 'height') u = { title: 'Ceiling height', help: 'Stand back a little, aim up the yellow line to where the walls meet the ceiling, and tap.',
      button: 'Mark ceiling', value: t?.ok ? m(t.p[1] - s.floor) : '', extra: [['skip', 'Skip, use 2.40 m']] };
    else if (s.step === 'corner') u = { title: t?.close ? 'Back at corner 1' : `Corner ${n + 1}`,
      help: !n ? 'Aim at the bottom of any corner, where the walls meet the floor.' :
        n < 3 ? 'Go round the room in order, marking every corner, including small ones.' : 'Keep going round. Finish by marking corner 1 again.',
      button: t?.close ? 'Close the room' : `Mark corner ${n + 1}`, value: live,
      extra: [...(n ? [['aim', s.aim === 'floor' ? 'Blocked? Use ceiling' : 'Back to floor']] : []), ...(n > 2 ? [['close', 'Close room']] : [])] };
    else if (s.kind) {
      const w = s.first && t?.ok ? `${Math.abs(t.u - s.first.u).toFixed(2)} × ${m(Math.abs(t.v - s.first.v))}` : '';
      u = { title: s.kind === 'door' ? 'Door' : 'Window', help: s.first ? 'Now aim at the opposite top corner.' : 'Aim at one of its bottom corners.',
        button: s.first ? 'Mark top corner' : 'Mark bottom corner', value: w };
    } else u = { title: 'Doors and windows', help: s.openings.length ? `${s.openings.length} added. Add more, or finish.` : 'Add each one, or finish now.',
      button: 'Finish', finish: true, extra: [['door', 'Add door'], ['window', 'Add window']] };
    u.warn = !this.tracking ? 'Lost track. Point at something with detail and move slowly' : this.note || t?.why || t?.warn || '';
    u.ready = u.finish || !!t?.ok;
    u.undo = this.past.length > 0;
    return u;
  }

  toRoom() {
    const s = this.s, o = s.corners[0], r = v => Math.round(v * 1000) / 1000;
    return { v: 1, id: Date.now().toString(36), created: new Date().toISOString(), height: r(s.height), gap: s.gap == null ? null : r(s.gap),
      corners: s.corners.map(c => [r(c.x - o.x), r(c.z - o.z)]),
      openings: s.openings.map(q => ({ type: q.type, wall: q.wall, u0: r(q.u0), u1: r(q.u1), v0: r(q.v0), v1: r(q.v1) })) };
  }
}
