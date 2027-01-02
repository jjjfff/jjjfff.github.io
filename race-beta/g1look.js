// How the robot looks: g1-look.glb, light shapes for each of its links
import * as T from 'three';
// one skin for the whole robot, so that it is drawn in one go: every link's shape hangs from its own bone
export function makeLook(gltf, names) {
  const P = [], C = [], V = [], K = [], I = [], v = new T.Vector3(), m3 = new T.Matrix3(); gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; let n = o; while (n && !n.userData.name?.startsWith('g1|') && !n.name.startsWith('g1')) n = n.parent; const k = names.indexOf((n.userData.name || n.name).replace(/^g1\|?/, '')); if (k < 0) throw new Error('no such link: ' + n.name);
    const g = o.geometry, p = g.attributes.position, q = g.attributes.normal, at = P.length / 3, c = o.material.color; m3.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(m3).normalize(); V.push(v.x, v.y, v.z); C.push(c.r * .78, c.g * .78, c.b * .78); K.push(k, 0, 0, 0); } for (const i of g.index.array) I.push(at + i); });
  const g = new T.BufferGeometry(), W = new Float32Array(K.length); for (let i = 0; i < W.length; i += 4) W[i] = 1; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(V, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(K, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); g.setIndex(I);
  const bones = names.map(() => new T.Bone()), mesh = new T.SkinnedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .45 })), top = new T.Group(); top.add(mesh, ...bones); mesh.bind(new T.Skeleton(bones, bones.map(() => new T.Matrix4())), new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; return { top, bones, mesh };
}
