import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Kit: składanie modeli z prymitywów i "pieczenie" do jednej siatki z kolorami wierzchołków
const baseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
const glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe6b0, emissiveIntensity: 0.9, roughness: 0.5 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1 });
const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.75 });
export const MATS = { base: baseMat, glow: glowMat, glass: glassMat, metal: metalMat };
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
const col = new THREE.Color();

export class Kit {
  constructor() { this.groups = new Map(); }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, mat = baseMat) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    tmpE.set(rx, ry, rz); tmpQ.setFromEuler(tmpE); tmpM.compose(tmpV.set(x, y, z), tmpQ, tmpS.set(sx, sy, sz));
    g.applyMatrix4(tmpM);
    col.set(color ?? '#ffffff');
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!this.groups.has(mat)) this.groups.set(mat, []);
    this.groups.get(mat).push(g);
    return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz, mat) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, 1, 1, 1, mat); }
  // box postawiony na y (y = spód)
  slab(w, h, d, c, x, y, z, ry = 0, mat) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, 0, ry, 0, 1, 1, 1, mat); }
  rbox(w, h, d, r, c, x, y, z, ry = 0, mat) { // zaokrąglony box (ekstrudowany)
    const s = new THREE.Shape(); const hw = w / 2 - r, hd = d / 2 - r;
    s.moveTo(-hw, -d / 2); s.lineTo(hw, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd); s.lineTo(w / 2, hd);
    s.quadraticCurveTo(w / 2, d / 2, hw, d / 2); s.lineTo(-hw, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd);
    s.lineTo(-w / 2, -hd); s.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: Math.min(r * .5, h * .3), bevelSize: Math.min(r * .5, h * .3), bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -h / 2); g.rotateX(-Math.PI / 2); // centrum, wysokość wzdłuż Y
    return this.add(g, c, x, y + h / 2, z, 0, ry, 0, 1, 1, 1, mat);
  }
  cyl(rt, rb, h, c, x, y, z, seg = 16, rx = 0, ry = 0, rz = 0, mat) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz, 1, 1, 1, mat); }
  sph(r, c, x, y, z, sx = 1, sy = 1, sz = 1, mat, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), c, x, y, z, 0, 0, 0, sx, sy, sz, mat); }
  hemi(r, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, mat) { return this.add(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y, z, rx, 0, 0, sx, sy, sz, mat); }
  torus(r, t, c, x, y, z, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, mat) { return this.add(new THREE.TorusGeometry(r, t, 8, 24, arc), c, x, y, z, rx, ry, rz, 1, 1, 1, mat); }
  cone(r, h, c, x, y, z, seg = 12, rx = 0, rz = 0, mat) { return this.add(new THREE.ConeGeometry(r, h, seg), c, x, y, z, rx, 0, rz, 1, 1, 1, mat); }
  plane(w, h, c, x, y, z, rx = 0, ry = 0, mat) { return this.add(new THREE.PlaneGeometry(w, h), c, x, y, z, rx, ry, 0, 1, 1, 1, mat); }
  lathe(pts, c, x, y, z, seg = 20, mat) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), c, x, y, z, 0, 0, 0, 1, 1, 1, mat); }
  build(shadow = true) {
    const grp = new THREE.Group();
    for (const [mat, list] of this.groups) {
      const geo = mergeGeometries(list, false);
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.castShadow = shadow && mat !== glassMat; m.receiveShadow = true; grp.add(m);
      list.forEach(g => g.dispose());
    }
    return grp;
  }
}

const texMats = new Map();
export function texMat(tex, opts = {}) {
  const k = tex.uuid + JSON.stringify(opts);
  if (!texMats.has(k)) texMats.set(k, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .8, ...opts }));
  return texMats.get(k);
}
