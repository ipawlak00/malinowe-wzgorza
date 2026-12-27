import * as THREE from 'three';
import { G, bus, hour, clamp, rand, pick, fmtMoney } from './state.js';
import { initWorld, updateWorld, setWallsDown, world, LOT, canMoveTo, objects, serializeLot, loadLot, inLot, cellOf, W, H, walls, floors } from './world.js';
import { buildTown, PLACES, HOMES, placeAt } from './town.js';
import { loadAvatars } from './avatar.js';
import { Player, NPC, spawnNPCs, spawnCats, updateNPCs, updateCats, objectActions, spawnStrays, updateStrays } from './sim.js';
import { openSocial, endSocial, tickDate, tickFamily, updateKids, Kid, catActions, kidActions } from './social.js';
import { tickWork } from './work.js';
import { initBuild, buildPointer, rotateGhost, cancelBuild, undo, B, renderPanel, showBuildHelpers, setTool } from './build.js';
import { buildStarter } from './starter.js';
import { initHUD, updateHUD, initSocialPanel, openCAS, objMenu, catMenu, kidMenu, closeMenu, openMenu, closeModal, taxi } from './ui.js';
import { updateBubbles, notify, say, unlockAudio } from './fx.js';
import { IZABELA_LOOK } from './data.js';
import { FURN } from './furniture.js';

const SAVE_KEY = 'malinowe-wzgorza-save-v1';
let renderer, scene, camera, sun, hemi, playerLight, clock;
const keys = new Set();
const cam = { yaw: Math.PI, pitch: .35, dist: 5.5, topYaw: Math.PI * .25, topDist: 22, target: new THREE.Vector3(), buildTarget: new THREE.Vector3(23, 0, 24) };

function initRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  document.getElementById('view').appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe0f5); scene.fog = new THREE.Fog(0xbfe0f5, 60, 160);
  camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 400);
  hemi = new THREE.HemisphereLight(0xfff4e0, 0x6a8a5a, .9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera; s.left = -30; s.right = 30; s.top = 30; s.bottom = -30; s.near = 1; s.far = 120; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  scene.add(sun, sun.target);
  playerLight = new THREE.PointLight(0xffd9a0, 0, 14, 1.6); scene.add(playerLight);
  G.scene = scene; G.camera = camera; G.renderer = renderer;
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
}

// ---------- oświetlenie dnia ----------
const skyDay = new THREE.Color(0xbfe0f5), skyDusk = new THREE.Color(0xf3b38a), skyNight = new THREE.Color(0x1b2140), tmpC = new THREE.Color();
const tmpC2 = new THREE.Color();
const lampPool = []; let lampT = 0;
function updateLampLights(night) {
  if (!lampPool.length) for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffc98a, 0, 10, 1.4); scene.add(l); lampPool.push(l); }
  lampT -= 1 / 60; if (lampT > 0 && night > 0) { lampPool.forEach(l => l.intensity = l.userData.on ? 3.2 * night : 0); return; } lampT = 1;
  const P = G.player.pos;
  const lamps = objects.filter(o => o.def.light).map(o => [o, Math.hypot(o.cx - P.x, o.cz - P.z)]).filter(a => a[1] < 30).sort((a, b) => a[1] - b[1]);
  lampPool.forEach((l, i) => { const o = lamps[i]?.[0]; l.userData.on = !!o && night > 0; if (o) l.position.set(o.cx, o.id === 'streetLamp' ? 4 : o.id === 'lampTable' ? 1 : 1.7, o.cz); l.intensity = l.userData.on ? 3.2 * night : 0; });
}
function updateSky() {
  const h = hour();
  const day = clamp(Math.sin((h - 6) / 12 * Math.PI), -1, 1); // 6→0, 12→1, 18→0
  const dusk = Math.max(0, 1 - Math.abs(h - 19) / 1.5) + Math.max(0, 1 - Math.abs(h - 6.5) / 1.2);
  if (day > 0) tmpC.copy(skyDay).lerp(skyDusk, clamp(dusk, 0, .8)); else tmpC.copy(skyNight).lerp(skyDusk, clamp(dusk * .6, 0, .6));
  scene.background.copy(tmpC); scene.fog.color.copy(tmpC);
  const dl = clamp(day * 3, 0, 1); // 0 noc, 1 dzień
  sun.intensity = dl * (clamp(day, 0, 1) * 1.5 + .4) + (1 - dl) * .55;
  sun.color.setHex(0xfff1d6).lerp(tmpC2.setHex(0x9fb4ff), 1 - dl);
  hemi.intensity = .75 + clamp(day, 0, 1) * .45;
  hemi.color.setHex(0xfff4e0).lerp(tmpC2.setHex(0xb4c4f0), 1 - dl);
  hemi.groundColor.setHex(0x6a8a5a).lerp(tmpC2.setHex(0x3a4058), 1 - dl);
  renderer.toneMappingExposure = 1.05 + (1 - dl) * .35;
  updateLampLights(1 - dl);
  const ang = (h - 6) / 12 * Math.PI; const P = G.player.pos;
  sun.position.set(P.x + Math.cos(ang) * 40, Math.max(8, Math.sin(ang) * 50), P.z + 25); sun.target.position.set(P.x, 0, P.z);
  playerLight.intensity = (1 - dl) * 2.2; playerLight.position.set(P.x, 2.6, P.z);
}

// ---------- kamera ----------
const ray = new THREE.Raycaster();
function updateCamera(dt) {
  const P = G.player;
  if (G.mode === 'build') {
    const t = cam.buildTarget;
    const off = new THREE.Vector3(Math.sin(cam.topYaw) * cam.topDist * .75, cam.topDist, Math.cos(cam.topYaw) * cam.topDist * .75);
    camera.position.lerp(t.clone().add(off), Math.min(1, dt * 8)); camera.lookAt(t);
    setWallsDown(true); return;
  }
  if (G.mode === 'cas') {
    const f = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    const r = new THREE.Vector3(f.z, 0, -f.x);
    const pos = new THREE.Vector3(P.pos.x, 1.15, P.pos.z).addScaledVector(f, 2.6).addScaledVector(r, -0.9);
    camera.position.lerp(pos, Math.min(1, dt * 6)); camera.lookAt(P.pos.x - r.x * .9, 1.0, P.pos.z - r.z * .9); setWallsDown(true); return;
  }
  const tgt = new THREE.Vector3(P.pos.x, 1.4 + P.y, P.pos.z);
  if (G.view === 'top') {
    cam.target.lerp(tgt, Math.min(1, dt * 6));
    const off = new THREE.Vector3(Math.sin(cam.topYaw) * cam.topDist * .7, cam.topDist, Math.cos(cam.topYaw) * cam.topDist * .7);
    camera.position.lerp(cam.target.clone().add(off), Math.min(1, dt * 8)); camera.lookAt(cam.target);
    setWallsDown(true);
  } else {
    cam.target.copy(tgt);
    const dir = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    let d = cam.dist;
    ray.set(tgt, dir); ray.far = d;
    const hits = ray.intersectObjects(world.wallGroup.children, true);
    if (hits.length) d = Math.max(.6, hits[0].distance - .25);
    const want = tgt.clone().addScaledVector(dir, d);
    camera.position.lerp(want, Math.min(1, dt * 12)); camera.lookAt(tgt);
    setWallsDown(false);
  }
}

// ---------- sterowanie graczem ----------
function playerControl(dt) {
  const P = G.player; if (G.mode !== 'live' || document.activeElement?.tagName === 'INPUT') return;
  const k = c => keys.has(c);
  let fwd = 0, side = 0, turn = 0;
  if (G.view === 'third') {
    if (k('ArrowUp') || k('KeyW')) fwd += 1; if (k('ArrowDown') || k('KeyS')) fwd -= 1;
    if (k('KeyA')) side += 1; if (k('KeyD')) side -= 1;
    if (k('ArrowLeft')) turn += 1; if (k('ArrowRight')) turn -= 1;
    cam.yaw += turn * dt * 2.2;
  } else {
    if (k('ArrowUp') || k('KeyW')) fwd += 1; if (k('ArrowDown') || k('KeyS')) fwd -= 1;
    if (k('ArrowLeft') || k('KeyA')) side += 1; if (k('ArrowRight') || k('KeyD')) side -= 1;
  }
  if (!fwd && !side) { if (P.manual) { P.manual = false; } return; }
  if (P.action) P.cancelAction(); if (P.path) P.stopWalk();
  if (G.socialTarget && P.dist(G.socialTarget) > 5) endSocial();
  const yaw = G.view === 'third' ? cam.yaw + Math.PI : cam.topYaw + Math.PI;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
  let mx = fx * fwd + rx * side, mz = fz * fwd + rz * side; const l = Math.hypot(mx, mz); mx /= l; mz /= l;
  const run = k('ShiftLeft') || k('ShiftRight');
  const sp = (run ? 5 : 2.6) * dt;
  const nx = P.pos.x + mx * sp, nz = P.pos.z + mz * sp;
  if (canMoveTo(P.pos.x, P.pos.z, nx, nz)) { P.pos.x = nx; P.pos.z = nz; }
  else if (canMoveTo(P.pos.x, P.pos.z, nx, P.pos.z)) P.pos.x = nx;
  else if (canMoveTo(P.pos.x, P.pos.z, P.pos.x, nz)) P.pos.z = nz;
  P.tyaw = Math.atan2(mx, mz); P.manual = true; P.y = 0;
  P.pose = 'walk'; P.speed = run ? 5 : 2.6;
  P._manualT = .15;
}

function pathLen(p) { if (!p.path || !p.path.length) return 0; let l = 0, x = p.pos.x, z = p.pos.z; for (const q of p.path) { l += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return l; }
const WALL_MODES = [['auto', 'Ściany: automatycznie'], ['up', 'Ściany w górze'], ['cut', 'Ściany do połowy'], ['down', 'Ściany na sam dół']];
function cycleWalls() {
  const i = (WALL_MODES.findIndex(m => m[0] === world.wallMode) + 1) % WALL_MODES.length;
  world.wallMode = WALL_MODES[i][0]; world.wallLevel = -1; notify(WALL_MODES[i][1] + ' (klawisz H)', '🧱');
  const b = document.querySelector('#bWalls span'); if (b) b.textContent = ['🧱', '⬆️', '↕️', '⬇️'][i];
}
// ---------- klikanie ----------
const mouse = new THREE.Vector2();
function pickAt(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera); ray.far = 300;
  const targets = [];
  G.npcs.forEach(n => !n.hidden && targets.push(n.h.root)); G.cats.forEach(c => targets.push(c.model.root)); (G.strays || []).forEach(c => c.model.root.visible && targets.push(c.model.root));
  G.kids.forEach(k => targets.push(k.babyMesh || k.h.root));
  const hits = ray.intersectObjects([...targets, world.objGroup], true);
  for (const h of hits) { const ent = h.object.userData.ent; if (ent) return { ent, point: h.point }; }
  const p = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return { ground: p };
  return null;
}
function onClick(e) {
  closeMenu();
  const hit = pickAt(e); if (!hit) return;
  const P = G.player;
  if (hit.ent) {
    const ent = hit.ent;
    if (ent.kind === 'person' && ent.p !== P) { openSocial(ent.p); return; }
    if (ent.kind === 'cat') { catMenu(ent.c, e.clientX, e.clientY); return; }
    if (ent.kind === 'kid') { kidMenu(ent.k, e.clientX, e.clientY); return; }
    if (ent.kind === 'obj') { const o = ent.obj; if (o.baby && o.baby.stage === 'baby') { kidMenu(o.baby, e.clientX, e.clientY); return; } objMenu(o, e.clientX, e.clientY); return; }
  }
  if (hit.ground && G.view === 'top') { P.cancelAction(); P.walkTo(hit.ground.x, hit.ground.z, 0) || P.walkTo(hit.ground.x, hit.ground.z, 1.5); showMarker(hit.ground); }
}
let marker;
function showMarker(p) {
  if (!marker) { marker = new THREE.Mesh(new THREE.RingGeometry(.25, .35, 24), new THREE.MeshBasicMaterial({ color: 0x9be37a, transparent: true, opacity: .9 })); marker.rotation.x = -Math.PI / 2; scene.add(marker); }
  marker.position.set(p.x, .06, p.z); marker.visible = true; setTimeout(() => marker.visible = false, 900);
}
function interactNearest() {
  const P = G.player; const f = { x: Math.sin(P.yaw), z: Math.cos(P.yaw) };
  let best = null, bd = 2.6;
  const consider = (d, fn) => { if (d < bd) { bd = d; best = fn; } };
  const sx = innerWidth / 2, sy = innerHeight / 2;
  G.npcs.forEach(n => !n.hidden && consider(n.dist(P), () => openSocial(n)));
  G.cats.forEach(c => consider(Math.hypot(c.pos.x - P.pos.x, c.pos.z - P.pos.z), () => catMenu(c, sx, sy)));
  G.kids.forEach(k => consider(Math.hypot(k.pos.x - P.pos.x, k.pos.z - P.pos.z), () => kidMenu(k, sx, sy)));
  objects.forEach(o => { if (!(o.def.acts?.length) && !o.tag && o.id !== 'officeDesk' && o.id !== 'bench') return; const d = Math.hypot(o.cx - P.pos.x, o.cz - P.pos.z) - Math.max(o.def.w, o.def.d) * .35; const dot = ((o.cx - P.pos.x) * f.x + (o.cz - P.pos.z) * f.z); consider(d - (dot > 0 ? .3 : 0), () => objMenu(o, sx, sy)); });
  if (best) best(); else notify('Nic tu nie ma do zrobienia. Podejdź bliżej do osoby, kota albo mebla.', '🤷');
}

// ---------- tryby ----------
function toggleBuild() {
  if (G.mode === 'build') { G.mode = 'live'; document.body.classList.remove('building'); showBuildHelpers(false); notify('Tryb życia', '❤️'); return; }
  if (G.mode !== 'live') return;
  endSocial(); closeMenu(); G.mode = 'build'; document.body.classList.add('building'); showBuildHelpers(true); renderPanel();
  cam.buildTarget.set((LOT.x0 + LOT.x1) / 2, 0, (LOT.z0 + LOT.z1) / 2 + 6); cam.topDist = 30;
  if (!inLot(cellOf(G.player.pos.x), cellOf(G.player.pos.z))) notify('Budować możesz na swojej działce (podświetlony obszar).', '🏗️');
}
bus.on('toggleBuild', toggleBuild);
bus.on('cycleWalls', () => cycleWalls());
bus.on('toggleView', () => { G.view = G.view === 'top' ? 'third' : 'top'; if (G.view === 'third') cam.yaw = G.player.yaw + Math.PI; notify(G.view === 'top' ? 'Widok z góry (klik = idź, Q/R obrót)' : 'Widok z trzeciej osoby (strzałki, mysz = rozglądanie)', '🎥'); });
bus.on('openCAS', mode => { if (G.mode === 'build') toggleBuild(); endSocial(); closeMenu(); openCAS(mode); });
bus.on('focusOn', n => { if (n.hidden) return notify(`${n.first} jest teraz w domu (${n.home?.name || ''}).`, '🏠'); G.view = 'top'; notify(`${n.first} jest tutaj: ${PLACES[placeAt(n.pos.x, n.pos.z)]?.name || 'na ulicy'}. Możesz pojechać taxi (mapa).`, '📍'); });
bus.on('fadeQuick', () => { const f = document.getElementById('fade'); f.innerHTML = '<div>🚕</div>'; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 500); });
bus.on('starterHouse', (paid, idx = 0) => {
  if (paid) { const refund = objects.filter(o => o.owner === 'player').reduce((a, o) => a + o.def.price * .75, 0); if (G.money + refund < 25000) return notify('Za mało pieniędzy na gotowy dom (25 000 zł)', '💸', 'bad'); G.money += refund - 25000; }
  const H = buildStarter(idx); updateWorld(); placePlayerSafe(); G.cats.forEach(c => { c.pos = { x: H.door.x - 1 + Math.random() * 2, z: H.door.z - 3 }; c.path = null; c.y = 0; });
  notify('Gotowy domek postawiony! 🏡', '🏡');
});
bus.on('photo', () => {
  renderer.render(scene, camera);
  const a = document.createElement('a'); a.download = `malinowe-wzgorza-${Date.now()}.png`; a.href = renderer.domElement.toDataURL('image/png'); a.click();
  notify('Zdjęcie zapisane! 📸', '📸');
});
bus.on('drawMinimap', cv => {
  const g = cv.getContext('2d'); const sx = cv.width / W, sz = cv.height / H;
  g.fillStyle = '#86b866'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#55575b'; g.fillRect(0, 44 * sz, cv.width, 6 * sz); g.fillRect(60 * sx, 0, 6 * sx, cv.height);
  g.fillStyle = '#5fa8d3'; g.beginPath(); g.arc(134 * sx, 76 * sz, 6 * sx, 0, 7); g.fill();
  for (const [k, p] of Object.entries(PLACES)) { g.fillStyle = k === 'home' ? '#c0643f88' : k === 'park' ? '#4d7f3b88' : '#2a4d9b88'; g.fillRect(p.x0 * sx, p.z0 * sz, (p.x1 - p.x0) * sx, (p.z1 - p.z0) * sz); g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText(p.name.split(' (')[0], p.x0 * sx + 3, p.z0 * sz + 14); }
  g.fillStyle = '#e3d3bb'; HOMES.forEach(h => g.fillRect(h.x * sx - 3, h.z * sz - 3, 6, 6));
  G.npcs.forEach(n => { if (n.hidden) return; g.fillStyle = n.rel.status ? '#ff5fa2' : n.rel.met ? '#ffd34d' : '#ddd'; g.beginPath(); g.arc(n.pos.x * sx, n.pos.z * sz, 3, 0, 7); g.fill(); });
  g.fillStyle = '#ff2d55'; g.beginPath(); g.arc(G.player.pos.x * sx, G.player.pos.z * sz, 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
});

function placePlayerSafe() {
  const P = G.player; const spots = [[23, 28.5], [23, 33], [23, 38], [20, 36]];
  for (const [x, z] of spots) if (canMoveTo(x, z, x, z)) { P.setPos(x, z); return; }
  P.setPos(23, 38);
}

// ---------- wejście ----------
function initInput() {
  const el = renderer.domElement;
  let down = null;
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    unlockAudio();
    down = { x: e.clientX, y: e.clientY, b: e.button, moved: false, yaw: cam.yaw, pitch: cam.pitch, topYaw: cam.topYaw };
    if (G.mode === 'build' && e.button === 0) buildPointer('down', e);
  });
  addEventListener('pointermove', e => {
    if (document.pointerLockElement === el) {
      if (G.mode === 'live' && G.view === 'third') { cam.yaw -= e.movementX * .0028; cam.pitch = clamp(cam.pitch + e.movementY * .0022, -.25, 1.3); }
      return;
    }
    if (G.mode === 'build' && e.target === el) buildPointer('move', e);
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 6) down.moved = true;
    if (!down.moved) return;
    if (G.mode === 'live' && G.view === 'third' && (down.b === 0 || down.b === 2)) { cam.yaw = down.yaw - dx * .006; cam.pitch = clamp(down.pitch + dy * .004, -.2, 1.3); }
    else if ((G.mode === 'live' && G.view === 'top' && (down.b === 2 || down.b === 1)) || (G.mode === 'build' && down.b === 2)) cam.topYaw = down.topYaw - dx * .006;
  });
  addEventListener('pointerup', e => {
    if (G.mode === 'build' && e.button === 0 && (e.target === el || B.drag)) buildPointer('up', e);
    if (down && !down.moved && down.b === 0 && e.target === el && G.mode === 'live') {
      if (G.view === 'third' && G.mouseLook) {
        if (document.pointerLockElement !== el) { el.requestPointerLock?.(); }
        else { const c = { clientX: innerWidth / 2, clientY: innerHeight / 2 }; if (pickAt(c)?.ent) { document.exitPointerLock(); onClick(c); } }
      } else onClick(e);
    }
    down = null;
  });
  el.addEventListener('wheel', e => {
    e.preventDefault();
    if (G.mode === 'build' && (B.tool === 'buy' || B.tool === 'move') && (B.furn || B.held) && !e.ctrlKey) { rotateGhost(e.deltaY > 0 ? 1 : -1); buildPointer('move', e); return; }
    if (G.view === 'third' && G.mode === 'live') cam.dist = clamp(cam.dist * (1 + e.deltaY * .001), 1.8, 14);
    else cam.topDist = clamp(cam.topDist * (1 + e.deltaY * .001), 6, 70);
  }, { passive: false });
  document.addEventListener('pointerlockchange', () => document.body.classList.toggle('mlook', document.pointerLockElement === el));
  addEventListener('keydown', e => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) { if (e.key === 'Escape') document.activeElement.blur(); return; }
    if (G.mode === 'title') return;
    keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.code === 'KeyV' || e.code === 'Tab') { e.preventDefault(); if (G.mode === 'live') bus.emit('toggleView'); }
    if (e.code === 'KeyB') bus.emit('toggleBuild');
    if (e.code === 'KeyC' && G.mode === 'live') bus.emit('openCAS', 'all');
    if (e.code === 'Digit1') { G.speed = 1; G.paused = false; bus.emit('speed'); }
    if (e.code === 'Digit2') { G.speed = 2; G.paused = false; bus.emit('speed'); }
    if (e.code === 'Digit3') { G.speed = 3; G.paused = false; bus.emit('speed'); }
    if (e.code === 'KeyP' || e.code === 'Digit0') { G.paused = !G.paused; bus.emit('speed'); }
    if (e.code === 'KeyN') UI.toggleNeeds();
    if (e.code === 'KeyH') cycleWalls();
    if (e.code === 'KeyM' && G.mode === 'live') { G.mouseLook = !G.mouseLook; localStorage.setItem('mw-mlook', G.mouseLook ? '1' : '0'); if (!G.mouseLook) document.exitPointerLock?.(); notify(G.mouseLook ? 'Kamera za myszką: WŁ (kliknij w grę, Esc = kursor)' : 'Kamera za myszką: WYŁ (obracaj przeciągając)', '🖱️'); }
    if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && G.mode === 'live') interactNearest();
    if (e.code === 'KeyR' && G.mode === 'build') { rotateGhost(e.shiftKey ? -1 : 1); }
    if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && G.mode === 'build') undo();
    if (e.code === 'Escape') { closeMenu(); closeModal(); if (G.mode === 'build') { if (B.furn || B.held) cancelBuild(); else toggleBuild(); } else endSocial(); }
    if (G.mode === 'build' && !e.ctrlKey) {
      const tools = { Digit4: 'room', KeyF: 'floor', KeyX: 'delete', KeyM: 'move' }; if (tools[e.code]) setTool(tools[e.code]);
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // przyciski dotykowe
  document.querySelectorAll('[data-key]').forEach(b => {
    const k = b.dataset.key;
    b.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(k); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => keys.delete(k)));
  });
}
function buildCamControl(dt) {
  if (G.mode !== 'build') return;
  const k = c => keys.has(c); let mx = 0, mz = 0;
  if (k('ArrowUp') || k('KeyW')) mz -= 1; if (k('ArrowDown') || k('KeyS')) mz += 1; if (k('ArrowLeft') || k('KeyA')) mx -= 1; if (k('ArrowRight') || k('KeyD')) mx += 1;
  if (k('KeyQ')) cam.topYaw += dt * 1.6; if (k('KeyE')) cam.topYaw -= dt * 1.6;
  const s = dt * 14; const y = cam.topYaw;
  cam.buildTarget.x = clamp(cam.buildTarget.x + (mx * Math.cos(y) + mz * Math.sin(y)) * s, 0, W);
  cam.buildTarget.z = clamp(cam.buildTarget.z + (-mx * Math.sin(y) + mz * Math.cos(y)) * s, 0, H);
}

// ---------- zapis ----------
function save(manual) {
  if (!G.player || G.mode === 'title') return;
  const P = G.player;
  const data = {
    v: 1, minutes: G.minutes, money: G.money, flags: G.flags, view: G.view,
    player: { name: P.name, look: P.look, pos: P.pos, needs: P.needs, skills: P.skills, moodlets: P.moodlets, job: P.job, preg: P.preg, outfits: P.outfits },
    lot: serializeLot(),
    npcs: G.npcs.map(n => ({ id: n.id, rel: n.rel, livesWithPlayer: n.livesWithPlayer })),
    cats: G.cats.map(c => ({ name: c.name, needs: c.needs, affection: c.affection })),
    kids: G.kids.map(k => ({ name: k.name, gender: k.gender, look: k.look, born: k.born, needs: k.needs, affection: k.affection })),
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); if (manual) notify('Gra zapisana 💾', '💾'); }
  catch (e) { if (manual) notify('Nie udało się zapisać (pamięć przeglądarki zablokowana)', '⚠️', 'bad'); }
}
bus.on('save', save);
function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch { return null; } }

// ---------- start ----------
function startWorld() {
  initRenderer(); initWorld(scene); buildTown(scene); initBuild(scene);
  spawnNPCs(); spawnCats(); spawnStrays();
  G.minutes = 6 * 1440 + 10 * 60;
  G.player = new Player(IZABELA_LOOK, 'Izabela'); G.player.setPos(23, 38);
  initHUD(); initSocialPanel(); initInput();
  updateWorld();
  clock = new THREE.Clock();
  requestAnimationFrame(loop);
}
function applySave(d) {
  G.minutes = d.minutes; G.money = d.money; G.flags = d.flags || {}; G.view = d.view || 'third';
  const P = G.player; Object.assign(P, { name: d.player.name, needs: d.player.needs, skills: d.player.skills, moodlets: d.player.moodlets || [], job: { ...P.job, ...d.player.job }, preg: d.player.preg, outfits: d.player.outfits || [] });
  P.look = d.player.look; P.build(); P.setPos(d.player.pos.x, d.player.pos.z);
  loadLot(d.lot); updateWorld();
  for (const s of d.npcs) { const n = G.npcs.find(x => x.id === s.id); if (n) { Object.assign(n.rel, s.rel); n.livesWithPlayer = s.livesWithPlayer; } }
  for (const a of G.flags.adopted || []) { const i = G.strays.findIndex(x => x.name === a.name); if (i >= 0) { const c = G.strays[i]; c.stray = false; G.strays.splice(i, 1); G.cats.push(c); } }
  for (const s of d.cats || []) { const c = G.cats.find(x => x.name === s.name); if (c) { Object.assign(c.needs, s.needs); c.affection = s.affection; } }
  for (const s of d.kids || []) { const k = new Kid(s.name, s.gender, s.look, s.born); Object.assign(k.needs, s.needs); k.affection = s.affection; k.pos = { x: 23, z: 26 }; const crib = objects.find(o => o.id === 'crib' && !o.baby); if (crib && k.stage === 'baby') { crib.baby = k; k.crib = crib; k.pos = { x: crib.cx, z: crib.cz }; k.y = .46; } G.kids.push(k); }
  G.cats.forEach((c, i) => { c.pos = { x: 21 + i * 2, z: 27 }; });
  if (!canMoveTo(P.pos.x, P.pos.z, P.pos.x, P.pos.z)) placePlayerSafe();
}

function newGame(startType) {
  G.minutes = 6 * 1440 + 10 * 60; // niedziela 10:00 – dzień przed pierwszym dniem pracy
  G.flags = { catFood: 6 };
  const hm = /^house(\d)$/.exec(startType || ''); if (startType === 'starter') startType = 'house0';
  if (hm || startType === 'house0') { const idx = hm ? +hm[1] : 0; buildStarter(idx); G.money = [9000, 15000, 4000][idx]; startType = 'starter'; }
  else { G.money = 42000; }
  updateWorld(); placePlayerSafe();
  G.cats[0].pos = { x: 21.5, z: startType === 'starter' ? 26.5 : 37 }; G.cats[1].pos = { x: 24.5, z: startType === 'starter' ? 26.5 : 37.5 };
  G.mode = 'live'; G.view = 'third'; cam.yaw = Math.PI;
  setTimeout(() => notify(`Witaj w Kociej Krainie! ${G.player.name} właśnie się tu przeprowadziła razem z kotami Peją i Kocinem. 🏡🐈‍⬛🐈‍⬛`, '🎉', 'love'), 400);
  setTimeout(() => notify(startType === 'starter' ? 'Twój nowy dom jest gotowy. Rozejrzyj się, nakarm koty (lodówka) i poznaj sąsiadów!' : 'Masz pustą działkę i 42 000 zł. Wciśnij 🔨 (B), narysuj pokój, wstaw drzwi i urządź się!', '💡'), 2500);
  setTimeout(() => notify('Jutro (poniedziałek) o 9:00 pierwszy dzień w Randstad jako Junior Frontend Developerka! 💻', '💼'), 5000);
  setTimeout(() => notify('Sterowanie: strzałki/WASD, V = zmiana kamery, klik = interakcja, ❓ = pomoc', '🎮'), 7500);
  save();
}

function titleScreen() {
  const t = document.getElementById('title'); const has = loadSave();
  document.getElementById('tContinue').style.display = has ? '' : 'none';
  document.getElementById('tContinue').onclick = () => { unlockAudio(); t.classList.remove('on'); applySave(has); G.mode = 'live'; notify(`Witaj z powrotem, ${G.player.name}! 💕`, '🏡'); };
  document.getElementById('tNew').onclick = () => {
    unlockAudio();
    if (has && !confirm('Rozpocząć nową grę? Obecny zapis zostanie nadpisany.')) return;
    t.classList.remove('on');
    G.player.setPos(23, 38); G.player.tyaw = G.player.yaw = 0;
    openCAS('new', () => {
      const s = document.getElementById('startChoice'); s.classList.add('on');
      s.querySelectorAll('[data-start]').forEach(b => b.onclick = () => { s.classList.remove('on'); newGame(b.dataset.start); });
    });
  };
}

let saveT = 0, fpsAcc = 0, fpsN = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), .1);
  const P = G.player;
  let mult = 0;
  if (G.mode === 'live' || G.mode === 'build') {
    if (!G.paused) mult = G.sleepFast ? 40 : [0, 1, 3, 10][G.speed] || 1;
  }
  const dm = dt * mult; // minuty gry
  const simDt = dt * Math.min(mult, 3) * (mult > 0 ? 1 : 0);
  if (dm > 0) {
    G.minutes += dm;
    P.tickNeeds(dm); P.tickAction(dm); tickWork(dm); tickDate(dm); tickFamily(dm);
    G.npcs.forEach(n => { n.npcMood += (Math.random() - .5) * dm * .05; });
  }
  P._manualT = (P._manualT || 0) - dt;
  playerControl(dt);
  if (P._manualT <= 0 && P.manual) { P.manual = false; }
  if (!P.manual) { P.speed = pathLen(P) > 16 ? 4.8 : 2.6; P.stepPath(dt * (G.paused ? 0 : 1)); if (!P.action && !P.path && ['walk'].includes(P.pose)) P.pose = 'idle'; }
  else if (P._manualT <= 0) P.pose = 'idle';
  if (P.manual) { P.h.root.position.set(P.pos.x, 0, P.pos.z); }
  P.render(dt);
  if (P.manual) { /* pose walk handled */ }
  updateNPCs(dt, dm, simDt); updateCats(dt, dm, simDt); updateStrays(dt, dm, simDt); updateKids(dt, simDt);
  // koniec rozmowy gdy oddalona
  if (G.socialTarget && P.dist(G.socialTarget) > 7 && !P.path) endSocial();
  buildCamControl(dt);
  if (G.mode === 'live' && G.view === 'top') { if (keys.has('KeyQ')) cam.topYaw += dt * 1.6; if (keys.has('KeyR')) cam.topYaw -= dt * 1.6; }
  updateWorld(); updateSky(); updateCamera(dt);
  renderer.render(scene, camera);
  updateBubbles(); updateHUD(dt);
  saveT += dt; if (saveT > 90) { saveT = 0; save(); }
}

{
  const tb = document.querySelector('#title .tbtns'); tb.style.visibility = 'hidden';
  const ld = document.createElement('div'); ld.id = 'loading'; ld.innerHTML = '<div class="lbar"><i></i></div><span>Wczytywanie postaci i animacji… 0%</span>';
  tb.after(ld);
  try { await loadAvatars(f => { ld.querySelector('i').style.width = (f * 100) + '%'; ld.querySelector('span').textContent = `Wczytywanie postaci i animacji… ${Math.round(f * 100)}%`; }); }
  catch (e) { ld.querySelector('span').textContent = 'Błąd wczytywania modeli: ' + e.message; throw e; }
  ld.remove(); tb.style.visibility = '';
}
startWorld();
titleScreen();
G.mode = 'title';
window.__G = G;
import * as S from './social.js'; import * as SM from './sim.js'; import * as BL from './build.js'; import * as WK from './work.js'; import * as UI from './ui.js'; import * as WD from './world.js'; import * as ST from './starter.js';
window.__T = { S, SM, BL, WK, UI, WD, ST, toggleBuild, interactNearest };
