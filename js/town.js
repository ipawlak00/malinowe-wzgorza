import * as THREE from 'three';
import { W, H, LOT, room, setDoor, placeObject, addStatic, setFloor, eKey, walls, isBlocked, canPlace } from './world.js';
import { Kit, MATS } from './kit.js';
import { labelTex } from './textures.js';
import { G, rand } from './state.js';

export const PLACES = {
  home: { name: 'Dom', x0: LOT.x0, z0: LOT.z0, x1: LOT.x1, z1: LOT.z1, entry: { x: 23, z: 41.5 } },
  office: { name: 'Randstad (biuro)', x0: 74, z0: 10, x1: 104, z1: 36, entry: { x: 89, z: 37.5 } },
  cafe: { name: 'Kocia Kawiarnia „Kawa i Kot”', x0: 70, z0: 56, x1: 84, z1: 68, entry: { x: 77, z: 54.5 } },
  neon: { name: 'Klub „Neon”', x0: 88, z0: 56, x1: 104, z1: 72, entry: { x: 96, z: 54.5 } },
  plaza: { name: 'Rynek z fontanną', x0: 38, z0: 56, x1: 56, z1: 72, entry: { x: 47, z: 58 } },
  park: { name: 'Park Kocimiętkowy', x0: 110, z0: 56, x1: 146, z1: 114, entry: { x: 118, z: 60 } },
};
export const HOMES = []; // domy NPC: {x,z (drzwi), name}
export const STRAY_SPOTS = [];
export const SPOTS = { hang: [], dance: [], gazebo: { x: 128, z: 100 } };

function grassTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#7fae5e'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) { g.fillStyle = Math.random() < .5 ? '#6e9f50' : '#8dbb6a'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / 4, H / 4); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function roadTex(vertical) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#4a4c50'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 300; i++) { g.fillStyle = Math.random() < .5 ? '#55575b' : '#414347'; g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); }
  g.fillStyle = '#f2e6b0'; if (vertical) g.fillRect(30, 0, 4, 32); else g.fillRect(0, 30, 32, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plane(scene, x0, z0, x1, z1, mat, y = .005) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); return m;
}
function sign(scene, text, x, y, z, opt) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(text, opt), depthWrite: false })); s.scale.set(4, 1, 1); s.position.set(x, y, z); scene.add(s); return s;
}

function house(scene, x0, z0, w, d, color, roof, doorSide = 's', name = '') {
  const k = new Kit();
  k.slab(w, 3, d, color, x0 + w / 2, 0, z0 + d / 2);
  const roofG = new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 1.05, 2.2, 4); roofG.rotateY(Math.PI / 4); roofG.scale(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
  k.add(roofG, roof, x0 + w / 2, 4.1, z0 + d / 2);
  const dz = doorSide === 's' ? z0 + d + .01 : z0 - .01; const dx = x0 + w / 2;
  k.box(1, 2.1, .06, '#5a3b28', dx, 1.05, dz); k.box(.06, .06, .06, '#c9a24a', dx + .35, 1, dz + (doorSide === 's' ? .04 : -.04));
  for (const ox of [-w / 2 + 1.2, w / 2 - 1.2]) { k.box(1.1, 1, .05, '#bfe3ff', dx + ox, 1.7, dz); k.box(1.25, .1, .1, '#f3f1ec', dx + ox, 1.15, dz); }
  k.box(1.2, .12, .8, '#9a9a9a', dx, .06, dz + (doorSide === 's' ? .4 : -.4));
  const m = k.build(); scene.add(m);
  for (let i = x0; i < x0 + w; i++) for (let j = z0; j < z0 + d; j++) addStatic(i, j);
  const door = { x: dx, z: doorSide === 's' ? z0 + d + .6 : z0 - .6, name };
  HOMES.push(door);
  // ogródek: płotek + krzewy
  return door;
}

let treeData = [];
function tree(x, z, s = 1, kind = 0) { treeData.push({ x, z, s, kind }); addStatic(Math.floor(x), Math.floor(z)); }
function buildTrees(scene) {
  const n = treeData.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .18, 2, 6).translate(0, 1, 0), new THREE.MeshStandardMaterial({ color: 0x6b4f36 }), n);
  const crownG = new THREE.IcosahedronGeometry(1.2, 1);
  const crown = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, flatShading: true }), n);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const cols = ['#5c8f45', '#4d7f3b', '#6fa052', '#d98b5f', '#e0b04c', '#f0b8c8'];
  treeData.forEach((t, i) => {
    m.compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s)); trunk.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(t.x, 2.4 * t.s, t.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, t.x, 0)), new THREE.Vector3(t.s * 1.1, t.s * (t.kind === 2 ? 1.6 : 1.1), t.s * 1.1)); crown.setMatrixAt(i, m);
    crown.setColorAt(i, c.set(cols[t.kind === 1 ? 5 : Math.floor(Math.abs(Math.sin(t.x * 7 + t.z)) * 3)]));
  });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);
}

function office() {
  const P = PLACES.office;
  room(P.x0, P.z0, P.x1, P.z1, 'cloud', 'concreteWall', 'microcement');
  // okna na zewnątrz
  for (let i = P.x0 + 1; i < P.x1 - 1; i += 2) { setDoor('h', i, P.z0, 'window'); setDoor('h', i, P.z1, 'window'); }
  for (let j = P.z0 + 1; j < P.z1 - 1; j += 2) { setDoor('v', P.x0, j, 'window'); setDoor('v', P.x1, j, 'window'); }
  setDoor('h', 88, P.z1, 'door'); setDoor('h', 89, P.z1, 'door');
  // sala konferencyjna
  room(74, 10, 84, 18, 'flutedOak', 'cloud', 'carpetSage');
  for (let j = 10; j < 18; j++) walls.get(eKey('v', 74, j)).a = 'concreteWall';
  for (let i = 74; i < 84; i++) walls.get(eKey('h', i, 10)).a = 'concreteWall';
  setDoor('h', 79, 18, 'door'); setDoor('v', 84, 14, 'window'); setDoor('v', 84, 15, 'window');
  placeObject('dinWalnut', 78, 13, 0, '#6a4630', 'town', { tag: 'meeting' });
  for (const [i, j, r] of [[77, 13, 1], [77, 14, 1], [80, 13, 3], [80, 14, 3], [78, 12, 0], [79, 15, 2]]) placeObject('chairDining', i, j, r, '#a9b99a', 'town');
  placeObject('tv', 78, 10, 0, '#1d1d1f', 'town');
  // gabinet szefa
  room(96, 10, 104, 18, 'sage', 'cloud', 'walnutHerring');
  for (let j = 10; j < 18; j++) walls.get(eKey('v', 104, j)).b = 'concreteWall';
  for (let i = 96; i < 104; i++) walls.get(eKey('h', i, 10)).a = 'concreteWall';
  setDoor('h', 99, 18, 'door');
  placeObject('officeDesk', 99, 12, 0, '#6a4630', 'town', { desk: 'boss' }); placeObject('officeChair', 99, 13, 0, '#1b1b1b', 'town');
  placeObject('shelfBooks', 101, 10, 0, '#6a4630', 'town'); placeObject('monstera', 97, 11, 0, undefined, 'town'); placeObject('armShell', 102, 15, 3, '#2a4d9b', 'town');
  // łazienka
  room(74, 30, 78, 36, 'subway', 'cloud', 'checkerBW');
  for (let j = 30; j < 36; j++) walls.get(eKey('v', 74, j)).a = 'concreteWall';
  for (let i = 74; i < 78; i++) walls.get(eKey('h', i, 36)).b = 'concreteWall';
  setDoor('v', 78, 32, 'door');
  placeObject('toilet', 75, 30, 0, undefined, 'town'); placeObject('vanity', 76, 30, 0, '#ece5d8', 'town'); placeObject('toilet', 74, 34, 1, undefined, 'town');
  // open space – biurka
  const desks = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const i = 82 + c * 3.5 | 0, j = 21 + r * 3;
    const d = placeObject('officeDesk', i, j, 0, r === 1 ? '#d4b083' : '#f3f1ec', 'town', { desk: desks.length });
    placeObject('officeChair', i, j + 1, 0, ['#1b1b1b', '#a9b99a', '#2a4d9b'][r], 'town');
    desks.push(d);
  }
  P.desks = desks;
  // kuchnia / strefa relaksu
  placeObject('coffeeMachine', 90, 10, 0, '#cfd3d6', 'town'); placeObject('counter', 91, 10, 0, '#1f2a44', 'town'); placeObject('sink', 92, 10, 0, '#1f2a44', 'town');
  placeObject('fridgeRetro', 93, 10, 0, '#f3f1ec', 'town'); placeObject('microwave', 89, 10, 0, '#f3f1ec', 'town');
  placeObject('island', 90, 13, 0, '#a9b99a', 'town'); placeObject('stool', 90, 14, 2, '#1b1b1b', 'town'); placeObject('stool', 91, 14, 2, '#1b1b1b', 'town');
  placeObject('sofaVelvet', 97, 26, 3, '#c0643f', 'town'); placeObject('coffeeRound', 99, 27, 0, '#d4b083', 'town');
  placeObject('armShell', 101, 26, 3, '#f3e3a0', 'town'); placeObject('turntable', 102, 30, 3, undefined, 'town');
  placeObject('rugRound', 98, 26, 0, '#ece5d8', 'town');
  for (const [i, j] of [[85, 11], [94, 19], [103, 20], [86, 34], [95, 34], [103, 34], [80, 19]]) placeObject(['monstera', 'fiddle', 'olive'][(i + j) % 3], i, j, 0, undefined, 'town');
  placeObject('art', 86, 18, 2, '1', 'town'); placeObject('art', 92, 18, 2, '2', 'town');
  placeObject('pcDesk', 79, 31, 2, '#1b1b1b', 'town'); // stanowisko do grania
  placeObject('treadmill', 102, 21, 3, undefined, 'town');
}

function cafe() {
  const P = PLACES.cafe;
  room(P.x0, P.z0, P.x1, P.z1, 'limeTerra', 'brickRed', 'terrazzoCream');
  for (let i = P.x0 + 1; i < P.x1 - 1; i += 2) if (i !== 77) setDoor('h', i, P.z0, 'window');
  setDoor('h', 77, P.z0, 'door');
  placeObject('counter', 71, 65, 2, '#1f5a3d', 'town'); placeObject('counter', 72, 65, 2, '#1f5a3d', 'town'); placeObject('coffeeMachine', 73, 65, 2, '#cfd3d6', 'town', { tag: 'cafeCounter' });
  placeObject('counter', 74, 65, 2, '#1f5a3d', 'town'); placeObject('fridgeRetro', 70, 67, 0, '#a8e0c8', 'town');
  for (const [i, j] of [[72, 58], [76, 59], [80, 58], [80, 62], [76, 62]]) {
    placeObject('coffeeRound', i, j, 0, '#e3d3bb', 'town');
    placeObject('chairBauhaus', i - 1, j, 1, '#c9a06a', 'town'); placeObject('chairBauhaus', i + 1, j, 3, '#c9a06a', 'town');
  }
  placeObject('sofaVelvet', 79, 66, 2, '#1f5a3d', 'town'); placeObject('catTreeArt', 83, 67, 0, undefined, 'town');
  placeObject('shelfBooks', 82, 66, 2, '#6a4630', 'town');
  for (const [i, j] of [[70, 56], [83, 56], [83, 60]]) placeObject('monstera', i, j, 0, '#c0643f', 'town');
  placeObject('art', 70, 61, 1, '0', 'town');
}

function neon() {
  const P = PLACES.neon;
  room(P.x0, P.z0, P.x1, P.z1, 'graphite', 'brickWhite', 'walnutPlank');
  setDoor('h', 96, P.z0, 'door');
  for (let i = 91; i < 101; i++) for (let j = 61; j < 68; j++) setFloor(i, j, ((i + j) % 2) ? 'checkerCherry' : 'terrazzoColor');
  for (let i = 91; i < 101; i++) for (let j = 61; j < 68; j++) SPOTS.dance.push({ x: i + .5, z: j + .5 });
  for (let i = 89; i < 95; i++) placeObject('counter', i, 70, 2, '#2a4d9b', 'town', i === 92 ? { tag: 'bar' } : {});
  for (let i = 89; i < 95; i++) placeObject('stool', i, 69, 2, '#c8102e', 'town');
  placeObject('turntable', 99, 70, 2, '#1d1d1f', 'town', { tag: 'dj' }); placeObject('speaker', 98, 70, 2, '#1d1d1f', 'town'); placeObject('speaker', 101, 70, 2, '#1d1d1f', 'town');
  placeObject('sofaVelvet', 101, 58, 3, '#8e1b2e', 'town'); placeObject('sofaVelvet', 88, 58, 1, '#8e1b2e', 'town');
  placeObject('coffeeRound', 90, 59, 0, '#1d1d1f', 'town'); placeObject('coffeeRound', 100, 59, 0, '#1d1d1f', 'town');
  // neonowe światła (dekoracja)
}

export const neonLights = [];
export function buildTown(scene) {
  // trawa
  plane(scene, 0, 0, W, H, new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 1 }), 0);
  // drogi
  const rh = roadTex(false); rh.repeat.set(W / 2, 1);
  plane(scene, 0, 44, W, 50, new THREE.MeshStandardMaterial({ map: rh, roughness: .9 }), .008);
  const rv = roadTex(true); rv.repeat.set(1, H / 2);
  plane(scene, 60, 0, 66, H, new THREE.MeshStandardMaterial({ map: rv, roughness: .9 }), .009);
  const side = new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: .95 });
  plane(scene, 0, 42, W, 44, side, .01); plane(scene, 0, 50, W, 52, side, .01);
  plane(scene, 58, 0, 60, H, side, .011); plane(scene, 66, 0, 68, H, side, .011);
  // ścieżka do domu
  plane(scene, 22, 40, 24, 42, side, .012);
  // rynek
  plane(scene, 38, 56, 56, 72, new THREE.MeshStandardMaterial({ color: 0xd8cbb3, roughness: .9 }), .012);
  const f = new Kit(); f.cyl(2.2, 2.4, .6, '#e3d3bb', 47, .3, 64, 28); f.cyl(2, 2, .05, '#6fb7e0', 47, .58, 64, 28, 0, 0, 0, MATS.glass); f.cyl(.3, .5, 1.6, '#e3d3bb', 47, 1.1, 64, 12); f.cyl(.9, .7, .2, '#e3d3bb', 47, 1.9, 64, 18); f.sph(.35, '#bfe3ff', 47, 2.2, 64, 1, 1.5, 1, MATS.glass);
  scene.add(f.build());
  for (let i = 45; i < 50; i++) for (let j = 62; j < 67; j++) addStatic(i, j);
  for (const [i, j, r] of [[42, 60, 0], [50, 60, 0], [42, 68, 2], [50, 68, 2]]) placeObject('bench', i, j, r, undefined, 'town');
  // park: staw, ławki, altana, ścieżki
  plane(scene, 110, 56, 146, 114, new THREE.MeshStandardMaterial({ color: 0x86b866, roughness: 1 }), .006);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshStandardMaterial({ color: 0x5fa8d3, roughness: .1, metalness: .2 }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(134, .03, 76); scene.add(pond);
  for (let i = 127; i < 142; i++) for (let j = 69; j < 84; j++) if (Math.hypot(i + .5 - 134, j + .5 - 76) < 6) addStatic(i, j);
  plane(scene, 112, 58, 114, 112, side, .013); plane(scene, 112, 90, 144, 92, side, .013);
  for (const [i, j, r] of [[124, 70, 1], [124, 80, 1], [136, 86, 2], [118, 95, 0], [138, 95, 0], [115, 66, 1]]) placeObject('bench', i, j, r, undefined, 'town');
  const gz = new Kit(); gz.cyl(3, 3, .25, '#f3f1ec', 128, .12, 100, 8); for (let a = 0; a < 8; a++) gz.cyl(.08, .08, 2.8, '#f3f1ec', 128 + Math.cos(a * Math.PI / 4) * 2.7, 1.5, 100 + Math.sin(a * Math.PI / 4) * 2.7, 6); gz.cone(3.4, 1.5, '#a9b99a', 128, 3.6, 100, 8);
  for (let a = 0; a < 16; a++) gz.sph(.12, ['#f0b8c8', '#ffffff', '#f3e3a0'][a % 3], 128 + Math.cos(a / 16 * Math.PI * 2) * 2.9, 2.85, 100 + Math.sin(a / 16 * Math.PI * 2) * 2.9);
  scene.add(gz.build()); sign(scene, 'Altana ślubna', 128, 5, 100, { bg: '#a9b99a', size: 50 });
  // budynki
  office(); cafe(); neon();
  sign(scene, 'randstad · workstream ai', 89, 4.2, 37.5, { bg: '#2175d9' });
  sign(scene, 'Kawa i Kot', 77, 4, 55, { bg: '#1f5a3d' });
  sign(scene, '✦ NEON ✦', 96, 4, 55, { bg: '#1a1030', fg: '#ff5fd2' });
  sign(scene, 'Park Kocimiętkowy', 118, 3.5, 57, { bg: '#4d7f3b' });
  sign(scene, 'Rynek', 47, 4.5, 64, { bg: '#c0643f' });
  // dachy budynków publicznych (widoczne tylko z daleka) – płaskie gzymsy
  // domy sąsiadów
  const cols = ['#f2efe8', '#efc7cd', '#cfe3ee', '#f2e1a2', '#a9b99a', '#e3d3bb', '#c3b5df', '#f6dccb'];
  const roofs = ['#8e1b2e', '#3b3d42', '#6a4630', '#2a4d9b', '#c0643f'];
  const names = ['ul. Mruczkowa 2', 'ul. Mruczkowa 4', 'ul. Mruczkowa 6', 'ul. Mruczkowa 8', 'ul. Lipowa 1', 'ul. Lipowa 3', 'ul. Lipowa 5', 'ul. Lipowa 7', 'ul. Słoneczna 1', 'ul. Słoneczna 3', 'ul. Słoneczna 5', 'ul. Słoneczna 7', 'ul. Kwiatowa 2', 'ul. Kwiatowa 4', 'ul. Kwiatowa 6', 'ul. Kwiatowa 8', 'ul. Parkowa 1', 'ul. Parkowa 3', 'ul. Parkowa 5', 'ul. Parkowa 7'];
  let n = 0;
  for (const x of [4, 15, 26]) for (const z of [56, 70, 84, 98]) house(scene, x, z, 8, 7, cols[n % 8], roofs[n % 5], 'n', names[n++ % names.length]);
  for (const x of [110, 122, 134]) for (const z of [10, 26]) house(scene, x, z, 9, 7, cols[n % 8], roofs[n % 5], 's', names[n++ % names.length]);
  for (const z of [80, 96]) house(scene, 72, z, 9, 7, cols[n % 8], roofs[n % 5], 'n', names[n++ % names.length]);
  for (const z of [80, 96]) house(scene, 88, z, 9, 7, cols[n % 8], roofs[n % 5], 'n', names[n++ % names.length]);
  for (const z of [8, 22]) house(scene, 44, z, 9, 7, cols[n % 8], roofs[n % 5], 's', names[n++ % names.length]);
  // latarnie
  for (let x = 4; x < W; x += 12) { placeObject('streetLamp', x, 42, 0, undefined, 'town'); placeObject('streetLamp', x + 6, 51, 0, undefined, 'town'); }
  for (let z = 4; z < H; z += 12) { if (Math.abs(z - 47) > 6) { placeObject('streetLamp', 58, z, 0, undefined, 'town'); placeObject('streetLamp', 67, z + 6, 0, undefined, 'town'); } }
  // drzewa
  const free = (x, z) => !isBlocked(Math.floor(x), Math.floor(z)) && !(x > LOT.x0 - 1 && x < LOT.x1 + 1 && z > LOT.z0 - 1 && z < LOT.z1 + 1)
    && !(z > 41 && z < 53) && !(x > 57 && x < 69) && !(x > 69 && x < 105 && z > 8 && z < 74) && !(x > 37 && x < 57 && z > 55 && z < 73);
  for (let k = 0; k < 260; k++) {
    const x = rand(1, W - 1), z = rand(1, H - 1);
    const inPark = x > 110 && x < 146 && z > 56 && z < 114;
    if (!free(x, z) || (!inPark && Math.random() < .5)) continue;
    if (Math.abs(x - 113) < 1.5 || Math.abs(z - 91) < 1.5) continue;
    tree(x, z, rand(.8, 1.3), inPark && Math.random() < .25 ? 1 : Math.random() < .2 ? 2 : 0);
  }
  // płot działki gracza (niski żywopłot)
  const hedge = new Kit();
  for (let x = LOT.x0; x < LOT.x1; x++) { if (x !== 22 && x !== 23) hedge.slab(1, .5, .3, '#4d7f3b', x + .5, 0, LOT.z1 + .1); hedge.slab(1, .5, .3, '#4d7f3b', x + .5, 0, LOT.z0 - .1); }
  for (let z = LOT.z0; z < LOT.z1; z++) { hedge.slab(.3, .5, 1, '#4d7f3b', LOT.x0 - .1, 0, z + .5); hedge.slab(.3, .5, 1, '#4d7f3b', LOT.x1 + .1, 0, z + .5); }
  hedge.slab(.3, 1, .3, '#f3f1ec', 25, 0, 41); hedge.slab(.5, .35, .3, '#c8102e', 25, 1, 41);
  scene.add(hedge.build());
  sign(scene, 'Dom Izabeli', 23, 2.4, 41, { bg: '#c0643f', size: 52 });
  buildTrees(scene);
  catWorld(scene);
  // miejsca spotkań
  SPOTS.hang.push({ x: 44, z: 60 }, { x: 52, z: 68 }, { x: 40, z: 64 }, { x: 54, z: 62 }, { x: 120, z: 72 }, { x: 125, z: 88 }, { x: 140, z: 92 }, { x: 116, z: 104 }, { x: 30, z: 47 }, { x: 70, z: 51 });
}

// Kocia Kraina: kocie place zabaw, budki, miski i pomnik kota
function catWorld(scene) {
  const T = (id, i, j, r = 0, c) => canPlace(id, i, j, r, null, false) ? placeObject(id, i, j, r, c, 'town') : null;
  // Kocie Miasteczko w parku
  const px = 114, pz = 98;
  T('catTree', px, pz, 0, '#ece5d8'); T('catTree', px + 4, pz + 1, 0, '#a9b99a'); T('catTree', px + 2, pz + 6, 0, '#f0c4cc');
  T('catTunnel', px + 6, pz + 2, 1, '#2a4d9b'); T('catTunnel', px + 1, pz + 3, 0, '#f0c4cc'); T('catWheel', px + 7, pz + 5, 0);
  T('catCastle', px + 3, pz + 3, 0); T('catCastle', px + 8, pz, 0, '#f0c4cc'); T('scratcher', px + 5, pz + 6); T('toyPile', px + 4, pz + 4);
  T('catFountain', px + 6, pz + 7, 0, '#a8e0c8'); T('catGrass', px, pz + 6); T('catGrass', px + 8, pz + 7); T('catHammock', px + 2, pz, 0, '#c0643f');
  T('catHammock', px + 9, pz + 3, 0); T('catBowls', px + 5, pz, 0, '#f0c4cc'); T('catSofa', px + 1, pz + 8, 0, '#f3e3a0'); T('laserToy', px + 6, pz + 4);
  sign(scene, 'Kocie Miasteczko 🐾', px + 4.5, 3.2, pz - 1, { bg: '#e05a7a', size: 46 });
  for (let a = 0; a < 6; a++) STRAY_SPOTS.push({ x: px + 1 + a * 1.5, z: pz + 2 + (a % 3) * 2 });
  // Kocia kawiarnia
  T('catTree', 82, 66, 0, '#a9b99a'); T('catSofa', 70, 57, 0, '#f0c4cc'); T('catCastle', 83, 57, 0); T('catBed', 70, 62, 0, '#f0c4cc'); T('catBowls', 71, 63, 0, '#ece5d8'); T('toyPile', 82, 63);
  STRAY_SPOTS.push({ x: 78, z: 61 }, { x: 73, z: 60 });
  // rynek: pomnik kota + miski
  T('catStatue', 53, 57, 0, '#c9a24a'); T('catBowls', 40, 57, 0, '#f0c4cc'); T('catBed', 55, 70, 0, '#c0643f'); T('catGrass', 39, 70);
  STRAY_SPOTS.push({ x: 44, z: 60 }, { x: 52, z: 68 }, { x: 40, z: 64 }, { x: 54, z: 62 }, { x: 47, z: 70 });
  // budki i miski przy domach i chodnikach
  for (const [i, j] of [[30, 51], [58, 51], [68, 42], [105, 42], [108, 51], [36, 42]]) { T(Math.random() < .5 ? 'catCastle' : 'catBed', i, j, 0); STRAY_SPOTS.push({ x: i + .5, z: j + 1.5 }); }
  for (const [i, j] of [[31, 51], [59, 51], [106, 42]]) T('catBowls', i, j, 0, '#ece5d8');
  // park
  STRAY_SPOTS.push({ x: 120, z: 72 }, { x: 125, z: 88 }, { x: 140, z: 92 }, { x: 116, z: 104 }, { x: 130, z: 62 }, { x: 118, z: 66 });
  // biuro Randstad – kot biurowy też musi być
  T('catBed', 98, 29, 0, '#2175d9'); T('catTree', 103, 25, 0, '#ece5d8');
  STRAY_SPOTS.push({ x: 89, z: 39 }, { x: 77, z: 52 }, { x: 96, z: 52 });
}

// strefa: w którym miejscu jest punkt
export function placeAt(x, z) {
  for (const [k, p] of Object.entries(PLACES)) if (x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1) return k;
  return null;
}
