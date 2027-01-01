// Runs the scan in the phone's AR view (WebXR) and draws the marks over the room.
import * as THREE from 'three';
import { Scanner } from './scanner.js';

const YELLOW = 0xffd60a, INK = 0x111111;

export async function arSupport() {
  if (!navigator.xr) return window.isSecureContext ? 'browser' : 'insecure';
  try { return await navigator.xr.isSessionSupported('immersive-ar') ? 'ok' : 'device'; } catch { return 'blocked'; }
}

function badge(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 96;
  g.fillStyle = '#ffd60a'; g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fill();
  g.fillStyle = '#111'; g.font = '700 64px "Barlow Semi Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 48, 52);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(0.15, 0.15, 1); s.renderOrder = 3;
  return s;
}

// A flat bar between two points: WebGL lines are only ever one pixel wide.
const box = new THREE.BoxGeometry(1, 1, 1);
function bar(a, b, mat, w = 0.014) {
  const o = new THREE.Mesh(box, mat), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  o.scale.set(w, w, Math.max(A.distanceTo(B), 1e-3));
  o.position.copy(A).add(B).multiplyScalar(0.5); o.lookAt(B); o.renderOrder = 2;
  return o;
}

// Must be called straight from a tap. Resolves with the finished room, or null if abandoned.
export async function scanRoom(overlay, draw) {
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors'], domOverlay: { root: overlay },
  });
  const scan = new Scanner(), anchors = new Map();
  let renderer, finish, hits, pending = null, finished = false, lastUi = '';
  const done = new Promise(r => { finish = r; });
  session.addEventListener('end', () => finish());
  const clicks = new AbortController();

  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const viewer = await session.requestReferenceSpace('viewer');
    hits = await session.requestHitTestSource({ space: viewer });

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), marks = new THREE.Group();
    const solid = new THREE.MeshBasicMaterial({ color: YELLOW, depthTest: false });
    const faint = new THREE.MeshBasicMaterial({ color: YELLOW, depthTest: false, transparent: true, opacity: 0.55 });
    const dark = new THREE.MeshBasicMaterial({ color: INK, depthTest: false });
    const grey = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.6 });
    const ring = new THREE.Group(), disc = (r0, r1, mat, order) => {
      const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), mat); q.renderOrder = order; ring.add(q); return q;
    };
    disc(0.05, 0.075, dark, 4); const rim = disc(0.054, 0.071, solid, 5), dot = disc(0, 0.009, solid, 5);
    solid.side = grey.side = dark.side = THREE.DoubleSide;
    scene.add(marks, ring);
    const badges = new Map(), named = t => { if (!badges.has(t)) badges.set(t, badge(t)); return badges.get(t); };

    const redraw = () => {
      marks.traverse(o => o !== marks && o.isSprite && (o.visible = false));
      marks.clear();
      const s = scan.s, t = scan.target, y0 = s.floor, y1 = y0 + s.height, c = s.corners;
      const put = (text, p) => { const b = named(text); b.visible = true; b.position.set(...p); marks.add(b); };
      c.forEach((p, i) => {
        marks.add(bar([p.x, y0, p.z], [p.x, s.step === 'height' ? y0 + 4 : y1, p.z], s.step === 'height' ? solid : faint, 0.01));
        put(String(i + 1), [p.x, y0 + 0.12, p.z]);
        const q = c[i + 1] || (scan.complete ? c[0] : null);
        if (q) for (const y of [y0, y1]) marks.add(bar([p.x, y, p.z], [q.x, y, q.z], y === y0 ? solid : faint));
      });
      const ws = scan.complete ? scan.walls() : [];
      const frame = (wall, u0, v0, u1, v1) => {
        const [a, b] = ws[wall], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const at = (u, v) => [a[0] + (b[0] - a[0]) * u / L, y0 + v, a[1] + (b[1] - a[1]) * u / L];
        const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
        q.forEach((p, i) => marks.add(bar(p, q[(i + 1) % 4], solid)));
      };
      s.openings.forEach(o => frame(o.wall, o.u0, o.v0, o.u1, o.v1));
      if (t?.ok) {
        const last = c.at(-1);
        if (s.step === 'corner' && last) marks.add(bar([last.x, y0, last.z], [t.p[0], y0, t.p[2]], grey));
        if (s.step === 'corner' && s.aim === 'ceiling') marks.add(bar([t.p[0], y0, t.p[2]], t.p, grey, 0.008));
        if (s.first) frame(s.first.wall, s.first.u, s.first.v, t.u, t.v);
      }
    };

    const act = name => {
      if (name === 'mark') { if (scan.ui().finish) { finished = true; session.end(); } else pending = true; }
      else if (name === 'undo') scan.undo();
      else if (name === 'exit') session.end();
      else if (name === 'skip') scan.setHeight(2.4);
      else if (name === 'aim') scan.toggleAim();
      else if (name === 'close') scan.close();
      else scan.startOpening(name);
    };
    overlay.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); }, { signal: clicks.signal });

    const pin = (frame, space, id, p) => {
      if (!frame.createAnchor) return;
      try {
        frame.createAnchor(new XRRigidTransform({ x: p[0], y: p[1], z: p[2] }), space).then(a => anchors.set(id, a), () => {});
      } catch { /* pinning is a refinement; the scan works without it */ }
    };

    renderer.setAnimationLoop((now, frame) => {
      if (!frame) return;
      const space = renderer.xr.getReferenceSpace(), pose = frame.getViewerPose(space);
      let ray = null, hit = null;
      if (pose && !pose.emulatedPosition) {
        const { position: p, matrix: k } = pose.transform;
        ray = { o: [p.x, p.y, p.z], d: [-k[8], -k[9], -k[10]] };
        for (const r of scan.s.step === 'floor' ? frame.getHitTestResults(hits) : []) {
          const q = r.getPose(space)?.transform;
          if (q && q.matrix[5] > 0.95) { hit = [q.position.x, q.position.y, q.position.z]; break; }
        }
        for (const [id, a] of anchors) {
          if (frame.trackedAnchors && !frame.trackedAnchors.has(a)) continue;
          const q = frame.getPose(a.anchorSpace, space)?.transform.position;
          if (q) scan.moved(id, q.x, q.y, q.z);
        }
      }
      scan.update(ray, hit, now);
      if (pending) {
        pending = null;
        const r = scan.mark();
        if (r) navigator.vibrate?.(r.type === 'closed' ? [40, 60, 40] : 35);
        if (r?.type === 'floor') pin(frame, space, 'floor', r.p);
        if (r?.type === 'corner') pin(frame, space, r.id, r.p);
        if (r) scan.update(ray, hit, now);
      }
      const t = scan.target, aiming = !!ray && !(scan.complete && !scan.s.kind);
      ring.visible = aiming;
      if (aiming) {
        // Nothing to hit: float the ring ahead so there is always something to aim with.
        if (t?.ok) ring.position.set(...t.p); else ring.position.set(...ray.o.map((v, i) => v + ray.d[i] * 1.5));
        const flat = t?.ok && ['floor', 'corner'].includes(scan.s.step);
        if (flat) ring.rotation.set(0, 0, 0);
        else { ring.lookAt(...ray.o); ring.rotateX(Math.PI / 2); }
        const far = Math.hypot(...ring.position.toArray().map((v, i) => v - ray.o[i]));
        ring.scale.setScalar(Math.max(0.5, far / 1.5));
        rim.material = dot.material = t?.ok ? solid : grey;
      }
      redraw();
      const ui = scan.ui(), key = JSON.stringify(ui);
      if (key !== lastUi) { lastUi = key; draw(ui); }
      renderer.render(scene, camera);
    });
    await done;
  } catch (e) {
    await session.end().catch(() => {});
    throw e;
  } finally {
    clicks.abort();
    renderer?.setAnimationLoop(null);
    renderer?.dispose();
  }
  // Leaving early still keeps a room whose outline is usable.
  if (!scan.complete && scan.s.corners.length > 2 && scan.s.height) scan.close();
  return scan.complete ? { ...scan.toRoom(), early: !finished } : null;
}
