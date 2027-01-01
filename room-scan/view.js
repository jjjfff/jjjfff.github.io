// Draws a finished room: a 3D model you can spin, and a measured floor plan.
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { signedArea, walls, dist, sub } from './geom.js';

const THICK = 0.1;

// Builds the room as real geometry, centred on the floor. Also used for the exported file.
export function buildModel({ corners, openings, height }) {
  const root = new THREE.Group(), n = corners.length, out = signedArea(corners) > 0 ? 1 : -1;
  const xs = corners.map(p => p[0]), zs = corners.map(p => p[1]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const c = corners.map(p => sub(p, mid));
  const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more });
  const wallMat = mat(0xf4f1ea), floorMat = mat(0xc9a27a, { side: THREE.DoubleSide }), doorMat = mat(0x2f6f62), glass = mat(0xa9dcf5, { transparent: true, opacity: 0.9 });

  const fs = new THREE.Shape(c.map(p => new THREE.Vector2(p[0], -p[1])));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(fs).rotateX(-Math.PI / 2), floorMat);
  floor.name = 'Floor'; root.add(floor);

  walls(c).forEach(([a, b], i) => {
    const L = dist(a, b), e = sub(b, a).map(v => v / L), N = [e[1] * out, -e[0] * out]; // N points out of the room
    const turn = j => { const p = c[(j + n - 1) % n], q = c[j % n], r = c[(j + 1) % n], A = sub(q, p), B = sub(r, q); return (A[0] * B[1] - A[1] * B[0]) * out > 0.001; };
    const x0 = turn(i) ? -THICK : 0, x1 = L + (turn(i + 1) ? THICK : 0);
    const s = new THREE.Shape();
    // Doorways reach the floor, so they are notches in the outline; windows are holes.
    s.moveTo(x0, 0);
    const mine = openings.filter(o => o.wall === i && o.u1 - o.u0 > 0.05).sort((p, q) => p.u0 - q.u0);
    let at = 0;
    for (const o of mine) {
      const u0 = Math.max(o.u0, at + 0.005), u1 = Math.min(o.u1, L - 0.005), top = Math.min(o.v1, height - 0.005);
      if (u1 <= u0) continue;
      if (o.v0 < 0.02) { s.lineTo(u0, 0); s.lineTo(u0, top); s.lineTo(u1, top); s.lineTo(u1, 0); }
      else s.holes.push(new THREE.Path([[u0, o.v0], [u1, o.v0], [u1, top], [u0, top]].map(p => new THREE.Vector2(...p))));
      at = u1;
    }
    s.lineTo(x1, 0); s.lineTo(x1, height); s.lineTo(x0, height); s.closePath();
    const g = new THREE.Group(); g.name = `Wall ${i + 1}`;
    // Local x runs along the wall, y up, z = x cross y. Push the thickness outwards.
    const zOut = -e[1] * N[0] + e[0] * N[1] > 0;
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false }), wallMat);
    body.name = g.name + ' body';
    if (!zOut) body.position.z = -THICK;
    g.add(body);
    mine.forEach((o, k) => {
      const w = o.u1 - o.u0, h = o.v1 - o.v0, door = o.type === 'door';
      const p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, h - 0.02, 0.03), door ? doorMat : glass);
      p.position.set((o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2, (zOut ? 1 : -1) * THICK / 2);
      p.name = `${door ? 'Door' : 'Window'} ${i + 1}.${k + 1}`; g.add(p);
    });
    g.position.set(a[0], 0, a[1]); g.rotation.y = -Math.atan2(e[1], e[0]);
    g.userData = { nx: N[0], nz: N[1] };
    root.add(g);
  });
  return root;
}

export class Viewer {
  constructor(el) {
    this.el = el;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.append(this.r.domElement);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a98a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 8, 5); this.scene.add(sun);
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    this.ctl = new OrbitControls(this.cam, this.r.domElement);
    this.ctl.maxPolarAngle = Math.PI / 2 - 0.03; this.ctl.enablePan = false;
    this.ctl.addEventListener('change', () => this.paint());
    new ResizeObserver(() => this.size()).observe(el);
  }
  show(shape) {
    if (this.model) { this.scene.remove(this.model); this.model.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
    const first = !this.model;
    this.model = buildModel(shape); this.scene.add(this.model);
    const b = new THREE.Box3().setFromObject(this.model).getSize(new THREE.Vector3());
    this.reach = Math.hypot(b.x, b.y, b.z) / 2;
    this.ctl.target.set(0, shape.height * 0.35, 0);
    if (first) this.home = true;
    this.size();
  }
  reset() { this.home = true; this.size(); }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h || !this.model) return;
    this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (this.home) {
      const half = Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * Math.min(1, w / h)), d = this.reach / Math.sin(half) * 1.06;
      this.cam.position.set(0.45, 0.85, 0.75).normalize().multiplyScalar(d).add(this.ctl.target);
      this.ctl.minDistance = 0.5; this.ctl.maxDistance = d * 2.5;
      this.home = false; this.ctl.update();
    }
    this.paint();
  }
  paint() {
    if (!this.model) return;
    // Doll's house view: hide any wall that stands between you and the room.
    for (const g of this.model.children) if (g.userData.nx !== undefined) {
      g.visible = (this.cam.position.x - g.position.x) * g.userData.nx + (this.cam.position.z - g.position.z) * g.userData.nz < 0;
    }
    this.r.render(this.scene, this.cam);
  }
}

// Floor plan as an SVG string. `mini` leaves out the text, for thumbnails.
export function planSvg({ corners, openings }, mini = false) {
  const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]), out = signedArea(corners) > 0 ? 1 : -1;
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const k = 1000 / Math.max(w, h, 1), pad = mini ? 60 : 150, f = v => v.toFixed(1);
  const P = corners.map(p => [(p[0] - x0) * k + pad, (p[1] - y0) * k + pad]);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w * k + pad * 2)} ${f(h * k + pad * 2)}" role="img" aria-label="Floor plan">`;
  s += `<polygon points="${P.map(p => p.map(f).join()).join(' ')}" fill="#fff" stroke="#111" stroke-width="${mini ? 34 : 18}" stroke-linejoin="miter"/>`;
  walls(P).forEach(([a, b], i) => {
    const L = dist(a, b), e = sub(b, a).map(v => v / L), N = [e[1] * out, -e[0] * out];
    for (const o of openings) if (o.wall === i) {
      const p = a.map((v, j) => v + e[j] * o.u0 * k), q = a.map((v, j) => v + e[j] * o.u1 * k), wd = mini ? 36 : 20;
      const line = (c, t) => `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="${c}" stroke-width="${t}"/>`;
      s += line('#fff', wd) + (o.type === 'window' ? line('#1c8fd0', wd / 2) : line('#2f6f62', wd / 4));
    }
    if (mini) return;
    const m = [(a[0] + b[0]) / 2 + N[0] * 52, (a[1] + b[1]) / 2 + N[1] * 52];
    let t = Math.atan2(e[1], e[0]) * 180 / Math.PI; if (t > 90.5) t -= 180; if (t < -89.5) t += 180;
    s += `<text transform="translate(${m.map(f)}) rotate(${f(t)})" text-anchor="middle" dominant-baseline="central" font-family="Barlow Semi Condensed,sans-serif" font-weight="700" font-size="44" fill="#111">${(L / k).toFixed(2)}</text>`;
  });
  return s + '</svg>';
}
