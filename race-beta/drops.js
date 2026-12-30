// Rain on the glass in front of the camera. Every drop is moved here one by one: small ones cling, heavy ones creep down, and once the air is moving fast enough it drives them
// outwards from the middle of the picture in thin running streaks. Cornering throws them sideways. They are drawn small into a picture of their own, which lens.js bends the scene with.
import * as T from 'three';
const N = 110, G0 = 9.81, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = Math.random;
export function makeDrops() {
  const target = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false }), geo = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.instanceCount = 0;
  const A = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); A.setUsage(T.DynamicDrawUsage); B.setUsage(T.DynamicDrawUsage); geo.setAttribute('a', A); geo.setAttribute('b', B); // a: place, size, tail; b: heading, seed
  const mat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { asp: { value: 1 } },
    vertexShader: 'attribute vec4 a;attribute vec3 b;uniform float asp;varying vec2 l;varying vec4 k;varying vec2 h;void main(){float r=a.z;l=vec2(mix(-a.w-r*1.15,r*1.15,position.x+.5),position.y*r*2.6);k=vec4(r,a.w,b.z,0.);h=b.xy;vec2 p=a.xy+h*l.x+vec2(-h.y,h.x)*l.y;gl_Position=vec4(p.x/asp*2.-1.,p.y*2.-1.,0.,1.);}',
    // each drop shows the scene behind it small and upside down. Red and green: how far to bend the picture. Blue: how much drop there is. Alpha: lighter or darker
    fragmentShader: 'varying vec2 l;varying vec4 k;varying vec2 h;uniform float asp;void main(){float r=k.x,u=l.x,t=clamp(-u/(k.y+r),0.,1.);float y=l.y+r*(.10*sin(u/r*2.1+k.z*9.)+.16*t*sin(u/r*1.3+k.z*23.));vec2 q=vec2(u>0.?u/r:-t,y/(r*mix(1.,.45,t*smoothstep(0.,2.,k.y/r))));float d=length(q);if(d>1.)discard;float e=smoothstep(1.,.72,d);vec2 s=h*q.x+vec2(-h.y,h.x)*q.y;gl_FragColor=vec4(-s*r*(3.5+5.*d*d)*e/vec2(asp,1.),e,(-.50*smoothstep(.55,1.,d)*smoothstep(-.6,.8,s.y)+.35*smoothstep(.35,0.,length(s-vec2(-.3,.42))))*e);}' });
  const mesh = new T.Mesh(geo, mat), scene = new T.Scene(), eye = new T.OrthographicCamera(); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  const views = [0, 1, 2, 3, 4].map(() => ({ L: [], due: 0, at: new T.Vector3(), v: new T.Vector3(), g: new T.Vector3(), ok: false })), d = new T.Vector3(), air = new T.Vector3(), pull = new T.Vector3(), turn = new T.Quaternion();
  const add = (V, asp, fast, x, y, r) => { if (V.L.length < N) V.L.push({ x, y, r, vx: 0, vy: 0, hx: 0, hy: -1, tail: 0, hold: .55 + rnd() * .9, life: (4 + rnd() * 6) / (1 + fast * .5), age: 0, seed: rnd(), left: 0 }); };
  const land = (V, asp, fast, keep = .16) => { // most miss the middle, where you are looking, and hitting fast air breaks them up smaller
    for (let k = 0; k < 6; k++) { const x = rnd() * asp, y = rnd(), w = Math.hypot((x / asp - .5), y - .45); if (rnd() > keep + (1 - keep) * clamp((w - .16) / .34, 0, 1)) continue; add(V, asp, fast, x, y, (.010 + .034 * rnd() ** 2.2) / (1 + fast * .10)); return; } };
  const D = { inside: false, texture: target.texture, target, views,
    // rain 0 to 1. After a cut to another place there is no speed to read, so the glass starts again with settled drops
    step(id, cam, car, rain, dt) {
      const V = views[id], asp = cam.aspect; dt = clamp(dt, .001, .05); d.copy(cam.position).sub(V.at); V.at.copy(cam.position);
      const jump = !V.ok || d.length() > 14; V.ok = true;
      if (!jump) { d.divideScalar(dt); const soft = 1 - Math.exp(-dt * 7); pull.copy(d).sub(V.v).multiplyScalar(soft / dt); V.v.addScaledVector(pull, dt); V.g.lerp(pull, soft); }
      if (rain < .02 && !V.L.length) return 0;
      turn.copy(cam.quaternion).invert(); air.copy(V.v).negate().applyQuaternion(turn); pull.copy(V.g).multiplyScalar(-1 / G0).applyQuaternion(turn); // both as the camera sees them: x right, y up, z towards the viewer
      const speed = air.length(), on = Math.max(0, air.z), q = speed / 900, fast = (on / 30) ** 2; // on: air meeting the glass. A camera looking backwards is sheltered and only gets the little that swirls round
      const inside = D.inside = Math.hypot(cam.position.x - car.p[0], cam.position.y - car.p[1], cam.position.z - car.p[2]) < 1.1, cy = inside ? -.35 : .46; // from the driving seat it is the windscreen, which leans back, so the air runs up it
      const rate = rain * (speed > 3 ? 5 + on * .42 : 6) * (air.z < -4 ? .35 : 1);
      if (jump) { V.L.length = 0; for (let k = rain * 34; k > 0; k--) land(V, asp, fast, inside ? .6 : .16); for (const o of V.L) o.age = rnd() * o.life * .8; }
      V.due += rate * dt; for (; V.due > 1; V.due--) land(V, asp, fast, inside ? .6 : .16);
      const gx = clamp(pull.x, -1.6, 1.6) * .8, gy = -1 + clamp(pull.y, -1.6, 1.6) * .5, L = V.L, damp = 1 - Math.exp(-dt * 9);
      for (let i = L.length - 1; i >= 0; i--) { const o = L[i], big = o.r / .03; o.age += dt; const dry = 1 - (o.age / o.life) ** 2;
        const fx = (gx + air.x * q * 1.5 + (o.x / asp - .5) * asp * 3.4 * fast) * big, fy = (gy + air.y * q * 1.5 + (o.y - cy) * 3.4 * fast) * big, f = Math.hypot(fx, fy), grip = o.hold * (.75 + .45 * Math.sin(o.seed * 40 + o.y * 31 + o.x * 23)); // the glass is never evenly clean, so they run in fits and starts
        const go = f > grip ? Math.min(2.4, (f - grip) * .20 + .02) / f : 0; o.vx += (fx * go - o.vx) * damp; o.vy += (fy * go - o.vy) * damp; const v = Math.hypot(o.vx, o.vy); o.x += o.vx * dt; o.y += o.vy * dt;
        if (v > .004) { const t = Math.min(1, dt * 12); o.hx += (o.vx / v - o.hx) * t; o.hy += (o.vy / v - o.hy) * t; const h = Math.hypot(o.hx, o.hy) || 1; o.hx /= h; o.hy /= h; }
        o.tail += (Math.min(.26, o.r * .3 + v * .26) - o.tail) * Math.min(1, dt * 8);
        if (v > .05) { o.left += v * dt; if (o.left > .035 + o.seed * .05 && o.r > .008) { o.left = 0; if (L.length < N - 12) { add(V, asp, fast, o.x - o.hx * (o.tail + o.r), o.y - o.hy * (o.tail + o.r), Math.max(.005, o.r * (.25 + rnd() * .2))); L[L.length - 1].life *= .35; } o.r *= .965; } // beads left along the track, and the drop is smaller for it
          for (const p of L) if (p !== o && p.r < o.r && Math.abs(p.x - o.x) < o.r && Math.abs(p.y - o.y) < o.r && p.age > .3) { o.r = Math.min(.046, Math.cbrt(o.r ** 3 + p.r ** 3)); p.age = p.life; } }
        o.show = o.r * Math.max(0, dry) * Math.min(1, o.age * 14 + .3); const m = o.r + o.tail; if (dry <= 0 || o.x < -m || o.x > asp + m || o.y < -m || o.y > 1 + m) { L[i] = L[L.length - 1]; L.pop(); } }
      return L.length;
    },
    draw(R, id, asp, w, h) {
      const L = views[id].L, n = Math.min(N, L.length); if (target.width !== w || target.height !== h) target.setSize(w, h);
      for (let i = 0; i < n; i++) { const o = L[i]; A.setXYZW(i, o.x, o.y, o.show, o.tail * (o.show / o.r)); B.setXYZ(i, o.hx, o.hy, o.seed); } A.needsUpdate = B.needsUpdate = true; geo.instanceCount = n; mat.uniforms.asp.value = asp;
      const was = R.getClearAlpha(); R.setClearAlpha(0); R.setRenderTarget(target); R.clear(true, false, false); R.render(scene, eye); R.setClearAlpha(was);
    },
    warm(R) { R.setRenderTarget(target); R.compile(scene, eye); } };
  return D;
}
