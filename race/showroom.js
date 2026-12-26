// The car on show at the front of the game: its own small scene on its own canvas, thrown away when the race begins.
import * as T from 'three';
import { PAINTS } from './front.js';
const lerp = (a, b, t) => a + (b - a) * t, ease = t => 1 - (1 - t) ** 3;
export function makeShowroom(canvas, touch) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .2, 60), rig = new T.Group(), slide = new T.Group(); scene.add(slide); slide.add(rig);
  { // what the paint reflects: a low evening sun, a pale band of sky over the hills, dark road below, and two long lights to draw out the shape
    const env = new T.Scene(); env.add(new T.Mesh(new T.SphereGeometry(20, 32, 24), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 q=normalize(d);float s=max(dot(q,normalize(vec3(-.75,.16,.45))),0.);vec3 c=mix(vec3(1.25,.80,.46),vec3(.20,.30,.52),smoothstep(.0,.5,q.y));c+=vec3(1.,.62,.28)*(pow(s,6.)*1.2+pow(s,90.)*16.);if(q.y<0.)c=mix(vec3(.16,.12,.10),vec3(.035,.035,.04),smoothstep(0.,-.25,q.y));gl_FragColor=vec4(c,1.);}' })));
    const bar = (x, y, z, w, l, v, tilt) => { const m = new T.Mesh(new T.PlaneGeometry(w, l), new T.MeshBasicMaterial({ color: new T.Color(v, v * .97, v * .92), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateZ(tilt); env.add(m); }; bar(1, 9, 1, 2.2, 14, 5, .1); bar(7, 4.5, 6, 9, .8, 5, 0);
    const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(env, .015).texture; pm.dispose(); }
  const sun = new T.DirectionalLight('#ffc48a', 2.6); sun.position.set(-6, 2.2, 5); scene.add(sun);
  // the same shapes the game uses, in shells of their own so that nothing done here reaches the race
  const cars = {}; let now = null, eye = 1.12; const build = (glb, r) => { const mats = new Map(), wheels = []; let paint; const model = glb.scene.clone(); model.traverse(o => { if (!o.isMesh) return; if (o.parent.name === 'shadow') { o.visible = false; return; } const g = new T.BufferGeometry(), s = o.geometry; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); o.geometry = g; let m = mats.get(o.material);
    if (!m) { const n = o.material.name; m = n === 'Paint' ? paint = r.own ? o.material.clone() : new T.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .03 }) : o.material.clone(); m.side = /lens|glass/i.test(n) ? T.FrontSide : T.DoubleSide; if (m.transparent) m.depthWrite = false; if (n === 'LED white') m.emissiveIntensity = 2.6; if (/Light bar red|Reflector red/.test(n)) m.emissiveIntensity = 2; mats.set(o.material, m); } o.material = m; if (m.transparent) o.renderOrder = /Headlight lens/.test(m.name) ? 3 : 2; });
  for (const o of model.children) if (/wheelF/.test(o.name)) { o.rotation.order = 'YZX'; wheels.push(o); } model.position.x = r.mid; return { model, wheels, paint: r.own ? null : paint }; }; // centred between the axles, so that it turns about its middle
  { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), im = g.createImageData(128, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const a = Math.max(0, Math.abs(x - 63.5) / 64 * 2.9 - 1.95), b = Math.max(0, Math.abs(y - 31.5) / 32 * 1.5 - .62), d = Math.hypot(a, b) / .88; im.data[(y * 128 + x) * 4 + 3] = 235 * Math.max(0, 1 - d) ** 1.5; } g.putImageData(im, 0, 0); const m = new T.Mesh(new T.PlaneGeometry(5.8, 3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; rig.add(m); }
  // where the car stands on each screen: [share of the width it may fill, middle across, horizon down the screen]
  const V = { yaw: .62, spin: 0, hold: 0, t: 0, in: 0, x: 0, w: .5, on: true, live: true }; let at = 'title', W = 1, H = 1, last = 0, drag = null, fresh = true;
  const place = () => { const tall = H > W, t = at === 'title'; return tall ? { w: t ? 1.14 : 1.16, x: 0, y: t ? .60 : .43 } : { w: Math.min(t ? .50 : .62, H / W * 1.35), x: t ? .46 : .0, y: t ? .52 : .40 }; };
  function size() { W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.75 : 2, Math.sqrt(2.2e6 / (W * H)))); R.setSize(W, H, false); fresh = true; }
  V.screen = a => { at = a; V.on = a === 'title' || a === 'garage'; canvas.hidden = !V.on; canvas.style.touchAction = 'none'; };
  V.car = (k, glb, r) => { const c = cars[k] ||= build(glb, r); if (c === now) return; if (now) { rig.remove(now.model); V.in = Math.min(V.in, .55); } now = c; V.eye = r.eye; rig.add(c.model); }; // one car drives off and the other rolls in
  V.lights = (k, make) => { const c = cars[k]; if (!c || c.xl) return; c.xl = make(); c.model.add(c.xl.g); }; // fairy lights, for the Santa chase
  V.paint = k => { const paint = now.paint, p = PAINTS[k]; if (!paint) return; paint.color.set(p[0]); paint.metalness = p[1]; paint.roughness = p[2]; };
  V.draw = dt => {
    const p = place(); if (fresh) { Object.assign(V, { x: p.x, w: p.w, y: p.y }); fresh = false; } const k = 1 - Math.exp(-dt * 5); V.x = lerp(V.x, p.x, k); V.w = lerp(V.w, p.w, k); V.y = lerp(V.y, p.y, k);
    eye = lerp(eye, V.eye, k); V.in = Math.min(1, V.in + dt / 1.5); const e = ease(V.in); V.t += dt; if (!drag) { V.hold = Math.max(0, V.hold - dt); if (!V.hold) V.yaw += (.62 + Math.sin(V.t * .22) * .5 - V.yaw) * (1 - Math.exp(-dt * .8)); else { V.yaw += V.spin * dt; V.spin *= Math.exp(-dt * 3); } }
    rig.rotation.y = V.yaw + (1 - e) * 1.5; slide.position.x = (1 - e) * 9; for (const w of now.wheels) w.rotation.y = -.30 * (1 - e * .2); canvas.style.opacity = Math.min(1, V.in * 4);
    cam.aspect = W / H; const f = Math.tan(cam.fov * Math.PI / 360), d = 4.9 / (2 * f * cam.aspect * V.w) + .6; cam.position.set(0, eye, d); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -V.x; cam.projectionMatrix.elements[9] = -(1 - 2 * V.y); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); if (now.xl) { now.xl.t.value = V.t; now.xl.h.value = H * R.getPixelRatio() * .5; } R.render(scene, cam);
  };
  const loop = t => { if (!V.live) return; requestAnimationFrame(loop); const dt = Math.min(.05, last ? (t - last) / 1000 : .016); last = t; if (V.on && !V.still) V.draw(dt); };
  canvas.addEventListener('pointerdown', e => { drag = [e.pointerId, e.clientX, e.timeStamp]; canvas.setPointerCapture(e.pointerId); V.spin = 0; }); canvas.addEventListener('pointermove', e => { if (drag?.[0] !== e.pointerId) return; const dx = (e.clientX - drag[1]) * .009, dt = Math.max(4, e.timeStamp - drag[2]) / 1000; V.yaw += dx; V.spin = lerp(V.spin, dx / dt, .4); drag[1] = e.clientX; drag[2] = e.timeStamp; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; V.hold = 5; });
  addEventListener('resize', size); size();
  V.close = () => { V.live = false; removeEventListener('resize', size); R.dispose(); R.forceContextLoss(); canvas.remove(); };
  requestAnimationFrame(loop); return V;
}
