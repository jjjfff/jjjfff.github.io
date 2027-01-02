// The rear view of battle mode: a second, much plainer picture of the race, taken from the tail of the car and shown the way round that a mirror shows it.
// What keeps it cheap: it is small, it looks through a narrow angle, it goes no further than FAR, it leaves out grass and roadside clutter, every tree is its distant version (world.simple),
// it uses the shadows that are there already, it skips all the lens effects, and it is drawn anew for every second frame only.
import * as T from 'three';
import { FILMF } from './lens.js';
import { LK as LIST } from './look.js';
const FAR = 260, WIDE = 25 * Math.PI / 180, HIGH = 1.45, BACK = 2.45, SHARP = 1.6; // how far it sees, half its angle, where it sits on the car, and the most pixels it draws for one of the page's
const VERT = 'varying vec2 v;uniform float turn;void main(){v=turn>.5?vec2(uv.x,1.-uv.y):vec2(1.-uv.x,uv.y);gl_Position=vec4(position.xy,0.,1.);}'; // turn: for the player who sits across the table
const FRAG = `varying vec2 v;uniform sampler2D C;uniform float ex;${FILMF}void main(){gl_FragColor=vec4(pow(film0(clamp(texture2D(C,v).rgb,0.,30.)*ex),vec3(1./2.2)),1.);}`;
// own(e): what to leave out, which is the car it sits on
export function makeMirror({ R, scene, world, own }) {
  const M = { on: true, drawn: 0 }, cam = new T.PerspectiveCamera(20, 3, .3, FAR), views = new Map(), size = new T.Vector2(), eye = new T.Camera(), page = new T.Scene(), to = new T.Vector3();
  const mat = new T.ShaderMaterial({ uniforms: { C: { value: null }, ex: { value: 1 }, turn: { value: 0 }, uLK: { value: LIST } }, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false }), quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; page.add(quad);
  let frame = 0, dots = [], casts = []; M.next = () => { frame++; }; M.fresh = () => { for (const v of views.values()) v.look = 0; };
  function shoot(v, c, e) {
    const m = c.m, l = Math.hypot(m[2], m[8]) || 1, up = m[4] > .5 ? Math.max(-.35, Math.min(.35, m[5] / l)) : 0, x = m[2] / l, z = m[8] / l, far = Math.max(BACK, c.c.body[1] + .2); if (m[4] > .5 || !v.x && !v.z) { v.x = x; v.z = z; } // a car on its roof keeps looking the way it last did
    cam.position.set(c.p[0] + v.x * far, c.p[1] + HIGH + up * far, c.p[2] + v.z * far); cam.lookAt(to.set(cam.position.x + v.x, cam.position.y + up - .055, cam.position.z + v.z)); cam.aspect = v.rt.width / v.rt.height; cam.fov = 2 * Math.atan(Math.tan(WIDE) / cam.aspect) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (M.drawn % 150 === 0) { dots = []; casts = []; scene.traverse(o => { if (o.isPoints && o.material.uniforms?.h) dots.push(o.material.uniforms.h); else if (o.isMesh && o.material.colorWrite === false) casts.push(o); }); } // smoke and lamps are sized by the height of the picture, and the shapes that only throw shadows are not needed. Looked up again now and then, because cars change
    const was = dots.map(h => h.value), auto = R.shadowMap.autoUpdate, hide = [...own(e), ...casts].filter(o => o?.visible); for (const h of dots) h.value = v.rt.height * .5; for (const o of hide) o.visible = false; world.simple(true); R.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false;
    R.setRenderTarget(v.rt); R.render(scene, cam); R.setRenderTarget(null); M.drawn++;
    scene.matrixWorldAutoUpdate = true; R.shadowMap.autoUpdate = auto; world.simple(false); for (const o of hide) o.visible = true; dots.forEach((h, i) => { h.value = was[i]; });
  }
  // el: the frame on the page that it fills. id: whose it is. still: the game is paused
  M.draw = (e, id, el, ex, turn, still) => {
    let v = views.get(id); if (!v) views.set(id, v = { x: 0, z: 0, look: 0, rt: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }) });
    if (--v.look < 0) { const b = el.getBoundingClientRect(); v.look = 20; v.box = b.width > 20 ? [b.left + el.clientLeft, innerHeight - b.bottom + el.clientTop, el.clientWidth, el.clientHeight] : null; } if (!v.box) return;
    const p = R.getPixelRatio(), k = Math.min(p, SHARP), w = Math.round(v.box[2] * k), h = Math.round(v.box[3] * k), first = v.rt.width !== w || v.rt.height !== h; if (first) v.rt.setSize(w, h); if (M.on && (first || !still && (frame + id) % 2 === 0)) shoot(v, e.car, e);
    mat.uniforms.C.value = v.rt.texture; mat.uniforms.ex.value = ex; mat.uniforms.turn.value = turn ? 1 : 0; const auto = R.autoClear; R.autoClear = false; R.setViewport(...v.box); R.setScissor(...v.box); R.setScissorTest(true); R.render(page, eye); R.setScissorTest(false); R.autoClear = auto; R.getSize(size); R.setViewport(0, 0, size.x, size.y);
  };
  return M;
}
