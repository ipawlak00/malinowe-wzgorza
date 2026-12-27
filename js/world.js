import * as THREE from 'three';
import { G } from './state.js';
import { floorTex, wallTex } from './textures.js';
import { wallById } from './data.js';
import { FURN, buildFurniture } from './furniture.js';
import { Kit, MATS } from './kit.js';

export const W = 150, H = 120;
export const WH = 2.8, WT = 0.12;
export const LOT = { x0: 8, z0: 8, x1: 38, z1: 40 }; // działka gracza [x0,x1) × [z0,z1)

const blocked = new Uint16Array(W * H);
export const walls = new Map();   // klucz -> ściana
export const floors = new Map();  // "i,j" -> styl
export const objects = [];        // meble
let uidSeq = 1;
export const world = { group: null, wallGroup: null, floorGroup: null, objGroup: null, wallsDown: false, wallMode: 'auto', wallLevel: 0, dirtyWalls: true, dirtyFloors: true };

export const inBounds = (i, j) => i >= 0 && j >= 0 && i < W && j < H;
export const inLot = (i, j) => i >= LOT.x0 && i < LOT.x1 && j >= LOT.z0 && j < LOT.z1;
export const cellOf = (x) => Math.floor(x);
export function isBlocked(i, j) { return !inBounds(i, j) || blocked[j * W + i] > 0; }
export function addBlock(i, j, n = 1) { if (inBounds(i, j)) blocked[j * W + i] += n; }
const staticB = new Uint8Array(W * H);
export function addStatic(i, j) { if (inBounds(i, j)) { blocked[j * W + i]++; staticB[j * W + i] = 1; } }

export const eKey = (o, i, j) => o + i + ',' + j;
export function edgeBlocked(k) { const w = walls.get(k); return !!w && w.kind !== 'door'; }
export function canStep(i, j, di, dj) {
  const ni = i + di, nj = j + dj;
  if (isBlocked(ni, nj)) return false;
  if (di && dj) {
    return canStep(i, j, di, 0) && canStep(i + di, j, 0, dj) && canStep(i, j, 0, dj) && canStep(i, j + dj, di, 0);
  }
  if (di === 1) return !edgeBlocked(eKey('v', i + 1, j));
  if (di === -1) return !edgeBlocked(eKey('v', i, j));
  if (dj === 1) return !edgeBlocked(eKey('h', i, j + 1));
  if (dj === -1) return !edgeBlocked(eKey('h', i, j));
  return true;
}
// przejście z punktu do punktu (dla ruchu ręcznego)
export function canMoveCells(i0, j0, i1, j1) {
  if (i0 === i1 && j0 === j1) return !isBlocked(i1, j1);
  const di = Math.sign(i1 - i0), dj = Math.sign(j1 - j0);
  if (Math.abs(i1 - i0) > 1 || Math.abs(j1 - j0) > 1) return false;
  return canStep(i0, j0, di, dj);
}
export function canMoveTo(fx, fz, tx, tz, r = 0.22) {
  const i0 = cellOf(fx), j0 = cellOf(fz);
  for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]]) {
    if (!canMoveCells(i0, j0, cellOf(tx + ox), cellOf(tz + oz))) return false;
  }
  return true;
}

// ---------------- ŚCIANY ----------------
export function addWall(o, i, j, kind = 'wall', a = 'cloud', b = 'cloud', owner = 'town') {
  const k = eKey(o, i, j);
  const prev = walls.get(k);
  walls.set(k, { o, i, j, kind, a: prev?.a ?? a, b: prev?.b ?? b, owner, key: k });
  world.dirtyWalls = true; return walls.get(k);
}
export function removeWall(k) { walls.delete(k); world.dirtyWalls = true; }
export function wallLine(i0, j0, i1, j1, a, b, owner) { // od wierzchołka do wierzchołka
  if (j0 === j1) for (let i = Math.min(i0, i1); i < Math.max(i0, i1); i++) addWall('h', i, j0, 'wall', a, b, owner);
  else if (i0 === i1) for (let j = Math.min(j0, j1); j < Math.max(j0, j1); j++) addWall('v', i0, j, 'wall', a, b, owner);
}
// pokój: ściany wewnątrz = styl inside, na zewnątrz = outside
export function room(x0, z0, x1, z1, inside, outside, floor, owner = 'town') {
  for (let i = x0; i < x1; i++) { addWall('h', i, z0, 'wall', outside, inside, owner); addWall('h', i, z1, 'wall', inside, outside, owner); }
  for (let j = z0; j < z1; j++) { addWall('v', x0, j, 'wall', outside, inside, owner); addWall('v', x1, j, 'wall', inside, outside, owner); }
  // ściany już istniejące: popraw strony
  for (let i = x0; i < x1; i++) { walls.get(eKey('h', i, z0)).b = inside; walls.get(eKey('h', i, z1)).a = inside; }
  for (let j = z0; j < z1; j++) { walls.get(eKey('v', x0, j)).b = inside; walls.get(eKey('v', x1, j)).a = inside; }
  if (floor) for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) setFloor(i, j, floor);
}
export function setDoor(o, i, j, kind = 'door') { const w = walls.get(eKey(o, i, j)); if (w) { w.kind = kind; world.dirtyWalls = true; } }
export function setFloor(i, j, style) { if (style) floors.set(i + ',' + j, style); else floors.delete(i + ',' + j); world.dirtyFloors = true; }

const wallMats = new Map();
function wallMat(style) {
  if (!wallMats.has(style)) {
    const t = wallTex(style).clone(); t.needsUpdate = true;
    const type = wallById[style]?.[2];
    const stretch = ['paint', 'limewash', 'wainscot', 'marble', 'concrete'].includes(type);
    t.repeat.set(1, stretch ? 1 : 2.8);
    wallMats.set(style, new THREE.MeshStandardMaterial({ map: t, roughness: .85 }));
  }
  return wallMats.get(style);
}
const capMat = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: .9 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x5a3b28, roughness: .6 });
const wallGeo = new THREE.BoxGeometry(1 + WT * 0.6, 1, WT); wallGeo.translate(0, .5, 0);

function buildWalls() {
  const g = world.wallGroup; while (g.children.length) { const c = g.children.pop(); if (c.isInstancedMesh) c.dispose(); }
  const groups = new Map();
  const low = world.wallLevel > 0;
  const hScale = [1, .45, .07][world.wallLevel] || 1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const extra = [];
  for (const w of walls.values()) {
    if (w.kind === 'wall') { const k = w.a + '|' + w.b; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w); }
    else extra.push(w);
  }
  const place = (w, y0, h) => {
    const x = w.o === 'h' ? w.i + .5 : w.i, z = w.o === 'h' ? w.j : w.j + .5;
    q.setFromAxisAngle(up, w.o === 'h' ? 0 : Math.PI / 2);
    m4.compose(new THREE.Vector3(x, y0, z), q, new THREE.Vector3(1, h, 1));
    return m4;
  };
  for (const [k, list] of groups) {
    const [a, b] = k.split('|');
    const mats = [capMat, capMat, capMat, capMat, wallMat(b), wallMat(a)];
    const im = new THREE.InstancedMesh(wallGeo, mats, list.length);
    list.forEach((w, n) => im.setMatrixAt(n, place(w, 0, WH * hScale)));
    im.castShadow = !low; im.receiveShadow = true; im.userData.walls = list; im.userData.isWall = true;
    g.add(im);
  }
  for (const w of extra) {
    const mats = [capMat, capMat, capMat, capMat, wallMat(w.b), wallMat(w.a)];
    const grp = new THREE.Group();
    const piece = (y0, h) => { const m = new THREE.Mesh(wallGeo, mats); m.applyMatrix4(place(w, y0, h)); m.castShadow = true; m.receiveShadow = true; m.userData.wall = w; grp.add(m); };
    const x = w.o === 'h' ? w.i + .5 : w.i, z = w.o === 'h' ? w.j : w.j + .5;
    if (w.kind === 'door') {
      if (!low) piece(2.15, WH - 2.15);
      const k = new Kit();
      k.slab(.06, 2.15, WT + .04, '#5a3b28', -.47, 0, 0); k.slab(.06, 2.15, WT + .04, '#5a3b28', .47, 0, 0);
      if (!low) k.slab(1, .06, WT + .04, '#5a3b28', 0, 2.12, 0);
      const fr = k.build(); fr.position.set(x, 0, z); fr.rotation.y = w.o === 'h' ? 0 : Math.PI / 2; grp.add(fr);
    } else if (w.kind === 'window') {
      piece(0, low ? hScale * WH * .35 : .9);
      if (!low) {
        piece(2.1, WH - 2.1);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(1, 1.2, .02), MATS.glass); glass.position.set(x, 1.5, z); glass.rotation.y = w.o === 'h' ? 0 : Math.PI / 2; grp.add(glass);
        const k = new Kit(); k.slab(1, .05, WT + .06, '#f3f1ec', 0, .88, 0); k.slab(.04, 1.2, WT, '#f3f1ec', 0, .9, 0); k.slab(1, .04, WT, '#f3f1ec', 0, 1.5, 0);
        const fr = k.build(); fr.position.set(x, 0, z); fr.rotation.y = w.o === 'h' ? 0 : Math.PI / 2; grp.add(fr);
      }
    }
    g.add(grp);
  }
  world.dirtyWalls = false;
}

const floorGeo = new THREE.PlaneGeometry(1, 1); floorGeo.rotateX(-Math.PI / 2);
const floorMats = new Map();
function floorMat(style) { if (!floorMats.has(style)) floorMats.set(style, new THREE.MeshStandardMaterial({ map: floorTex(style), roughness: .7 })); return floorMats.get(style); }
function buildFloors() {
  const g = world.floorGroup; while (g.children.length) { const c = g.children.pop(); c.dispose?.(); }
  const groups = new Map();
  for (const [k, s] of floors) { if (!groups.has(s)) groups.set(s, []); groups.get(s).push(k); }
  const m4 = new THREE.Matrix4();
  for (const [s, list] of groups) {
    const im = new THREE.InstancedMesh(floorGeo, floorMat(s), list.length);
    list.forEach((k, n) => { const [i, j] = k.split(',').map(Number); m4.makeTranslation(i + .5, .02, j + .5); im.setMatrixAt(n, m4); });
    im.receiveShadow = true; im.userData.floors = list; g.add(im);
  }
  world.dirtyFloors = false;
}
export function updateWorld() { if (world.dirtyWalls) buildWalls(); if (world.dirtyFloors) buildFloors(); }
export function setWallsDown(v) {
  const m = world.wallMode; const lvl = m === 'auto' ? (v ? 1 : 0) : m === 'up' ? 0 : m === 'cut' ? 1 : 2;
  if (world.wallLevel !== lvl) { world.wallLevel = lvl; world.wallsDown = lvl > 0; world.dirtyWalls = true; }
}

// ---------------- MEBLE ----------------
export function footprint(def, i, j, rot) {
  const odd = rot % 2 === 1; const fw = odd ? def.d : def.w, fd = odd ? def.w : def.d;
  const cells = []; for (let a = 0; a < fw; a++) for (let b = 0; b < fd; b++) cells.push([i + a, j + b]);
  return { cells, fw, fd, cx: i + fw / 2, cz: j + fd / 2 };
}
export function frontDir(rot) { const a = rot * Math.PI / 2; return { x: Math.round(Math.sin(a)), z: Math.round(Math.cos(a)) }; }
export function canPlace(defId, i, j, rot, ignore = null, lotOnly = true) {
  const def = FURN[defId]; const fp = footprint(def, i, j, rot);
  for (const [a, b] of fp.cells) {
    if (!inBounds(a, b)) return false;
    if (lotOnly && !inLot(a, b)) return false;
    if (!def.wall && !def.walk && staticB[b * W + a] > 0) return false;
    for (const o of objects) {
      if (o === ignore || !o.cells.some(c => c[0] === a && c[1] === b)) continue;
      if (def.wall) { if (o.def.wall && o.rot === rot) return false; continue; }
      if (o.def.wall) continue;
      if (def.over || o.def.over) { if (!def.walk && !o.def.walk) return false; continue; }
      if (!!o.def.walk === !!def.walk) return false;
    }
  }
  if (def.wall) { // musi wisieć na ścianie (za plecami)
    const f = frontDir(rot); const [a, b] = fp.cells[0];
    const k = f.z === 1 ? eKey('h', a, b) : f.z === -1 ? eKey('h', a, b + 1) : f.x === 1 ? eKey('v', a, b) : eKey('v', a + 1, b);
    return walls.has(k);
  }
  for (const [a, b] of fp.cells) {
    if (fp.cells.some(c => c[0] === a + 1 && c[1] === b) && walls.has(eKey('v', a + 1, b))) return false;
    if (fp.cells.some(c => c[0] === a && c[1] === b + 1) && walls.has(eKey('h', a, b + 1))) return false;
  }
  return true;
}
export function placeObject(defId, i, j, rot = 0, color, owner = 'player', extra = {}) {
  const def = FURN[defId]; if (!def) return null;
  const fp = footprint(def, i, j, rot);
  const mesh = buildFurniture(defId, color);
  mesh.position.set(fp.cx, 0, fp.cz); mesh.rotation.y = rot * Math.PI / 2;
  const o = { uid: uidSeq++, id: defId, def, i, j, rot, color: color ?? def.colors?.[0], owner, mesh, cells: fp.cells, cx: fp.cx, cz: fp.cz, ...extra };
  mesh.traverse(m => { m.userData.ent = { kind: 'obj', obj: o }; });
  world.objGroup.add(mesh);
  if (!def.walk && !def.wall) fp.cells.forEach(([a, b]) => addBlock(a, b, 1));
  objects.push(o);
  return o;
}
export function removeObject(o) {
  const k = objects.indexOf(o); if (k < 0) return;
  objects.splice(k, 1); world.objGroup.remove(o.mesh);
  if (!o.def.walk && !o.def.wall) o.cells.forEach(([a, b]) => addBlock(a, b, -1));
  o.mesh.traverse(m => { if (m.isMesh && m.geometry && !m.isInstancedMesh && !m.userData.shared) m.geometry.dispose?.(); });
}
export function recolorObject(o, color) {
  const { id, i, j, rot, owner } = o; const extra = { users: o.users };
  removeObject(o); return placeObject(id, i, j, rot, color, owner, extra);
}
// punkt użycia: przed meblem
export function useSpot(o, side = 0) {
  const f = frontDir(o.rot); const odd = o.rot % 2 === 1; const depth = odd ? o.def.w : o.def.d;
  const lat = { x: -f.z, z: f.x };
  const x = o.cx + f.x * (depth / 2 + .45) + lat.x * side, z = o.cz + f.z * (depth / 2 + .45) + lat.z * side;
  return { x, z, face: Math.atan2(-f.x, -f.z) };
}
export function findObjects(pred) { return objects.filter(pred); }

// ---------------- ŚCIEŻKI (A*) ----------------
const gScore = new Float32Array(W * H), cameFrom = new Int32Array(W * H), closed = new Uint8Array(W * H), stamp = new Uint32Array(W * H);
let curStamp = 1;
class Heap { constructor() { this.a = []; } push(n, f) { const a = this.a; a.push([n, f]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][1] <= a[i][1]) break;[a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a; const top = a[0]; const last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][1] < a[m][1]) m = l; if (r < a.length && a[r][1] < a[m][1]) m = r; if (m === i) break;[a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; } get size() { return this.a.length; } }
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export function findPath(fx, fz, tx, tz, near = 0, ignoreStartBlock = true) {
  curStamp++;
  const si = cellOf(fx), sj = cellOf(fz), ti = cellOf(tx), tj = cellOf(tz);
  if (!inBounds(si, sj) || !inBounds(ti, tj)) return null;
  const goal = (i, j) => near > 0 ? Math.hypot(i + .5 - tx, j + .5 - tz) <= near && !isBlocked(i, j) : (i === ti && j === tj);
  const heap = new Heap(); const s = sj * W + si;
  stamp[s] = curStamp; gScore[s] = 0; cameFrom[s] = -1; closed[s] = 0;
  heap.push(s, 0); let found = -1, iter = 0;
  while (heap.size && iter++ < 40000) {
    const [n] = heap.pop(); if (stamp[n] === curStamp && closed[n] === 1) continue;
    closed[n] = 1; const i = n % W, j = (n / W) | 0;
    if (goal(i, j)) { found = n; break; }
    for (const [di, dj, c] of DIRS) {
      const ni = i + di, nj = j + dj; if (!inBounds(ni, nj)) continue;
      if (!canStep(i, j, di, dj)) continue;
      const m = nj * W + ni; const ng = gScore[n] + c;
      if (stamp[m] !== curStamp) { stamp[m] = curStamp; closed[m] = 0; gScore[m] = Infinity; }
      if (closed[m]) continue;
      if (ng < gScore[m]) { gScore[m] = ng; cameFrom[m] = n; heap.push(m, ng + Math.hypot(ni - ti, nj - tj)); }
    }
  }
  if (found < 0) return null;
  const cells = []; for (let n = found; n !== -1; n = cameFrom[n]) cells.push(n);
  cells.reverse();
  const pts = cells.map(n => ({ x: n % W + .5, z: ((n / W) | 0) + .5 }));
  if (near === 0) pts[pts.length - 1] = { x: tx, z: tz };
  pts[0] = { x: fx, z: fz };
  // wygładzanie
  const out = [pts[0]]; let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !lineClear(pts[a].x, pts[a].z, pts[b].x, pts[b].z)) b--;
    out.push(pts[b]); a = b;
  }
  return out.slice(1);
}
export function lineClear(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0); const n = Math.ceil(d / .15);
  let pi = cellOf(x0), pj = cellOf(z0);
  for (let s = 1; s <= n; s++) {
    const x = x0 + (x1 - x0) * s / n, z = z0 + (z1 - z0) * s / n;
    for (const [ox, oz] of [[.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]]) { const ci = cellOf(x + ox), cj = cellOf(z + oz); if (isBlocked(ci, cj)) return false; }
    const i = cellOf(x), j = cellOf(z);
    if (i !== pi || j !== pj) { if (!canMoveCells(pi, pj, i, j)) return false; pi = i; pj = j; }
  }
  return true;
}

export function initWorld(scene) {
  world.group = new THREE.Group(); scene.add(world.group);
  world.wallGroup = new THREE.Group(); world.floorGroup = new THREE.Group(); world.objGroup = new THREE.Group();
  world.group.add(world.wallGroup, world.floorGroup, world.objGroup);
}
// do zapisu: tylko działka gracza
export function serializeLot() {
  const ws = [...walls.values()].filter(w => w.owner === 'player').map(w => [w.o, w.i, w.j, w.kind, w.a, w.b]);
  const fs = [...floors].filter(([k]) => { const [i, j] = k.split(',').map(Number); return inLot(i, j); });
  const os = objects.filter(o => o.owner === 'player').map(o => [o.id, o.i, o.j, o.rot, o.color]);
  return { ws, fs, os };
}
export function clearLot() {
  for (const w of [...walls.values()]) if (w.owner === 'player') walls.delete(w.key);
  for (const k of [...floors.keys()]) { const [i, j] = k.split(',').map(Number); if (inLot(i, j)) floors.delete(k); }
  for (const o of objects.filter(o => o.owner === 'player')) removeObject(o);
  world.dirtyWalls = world.dirtyFloors = true;
}
export function loadLot(d) {
  clearLot();
  d.ws.forEach(([o, i, j, kind, a, b]) => { const w = addWall(o, i, j, kind, a, b, 'player'); w.a = a; w.b = b; });
  d.fs.forEach(([k, s]) => floors.set(k, s));
  d.os.forEach(([id, i, j, rot, color]) => FURN[id] && placeObject(id, i, j, rot, color, 'player'));
  world.dirtyWalls = world.dirtyFloors = true;
}

// Wszystkie dostępne miejsca podejścia do mebla (komórki przylegające, bez ściany pomiędzy), posortowane: najpierw front
export function approachSpots(o) {
  const out = []; const f = frontDir(o.rot); const pref = useSpot(o);
  const cellSet = new Set(o.cells.map(c => c[0] + ',' + c[1]));
  const seen = new Set();
  for (const [a, b] of o.cells) for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = a + da, j = b + db, key = i + ',' + j;
    if (cellSet.has(key) || seen.has(key) || isBlocked(i, j)) continue;
    const ek = da === 1 ? eKey('v', a + 1, b) : da === -1 ? eKey('v', a, b) : db === 1 ? eKey('h', a, b + 1) : eKey('h', a, b);
    if (walls.has(ek) && walls.get(ek).kind !== 'door') continue;
    seen.add(key);
    const x = i + .5, z = j + .5;
    const front = (da === f.x && db === f.z) ? 0 : (da === -f.x && db === -f.z) ? 2 : 1;
    out.push({ x, z, score: front * 10 + Math.hypot(x - pref.x, z - pref.z), faceTo: { x: a + .5, z: b + .5 } });
  }
  out.sort((p, q) => p.score - q.score);
  return out;
}
