import { HOUSES } from './starter.js';
import * as THREE from 'three';
import { G, bus, fmtMoney } from './state.js';
import { FLOORS, WALLS, floorById, wallById } from './data.js';
import { FURNITURE, FURN, FCATS, buildFurniture } from './furniture.js';
import { LOT, inLot, walls, floors, objects, eKey, addWall, removeWall, setFloor, placeObject, removeObject, canPlace, footprint, world, serializeLot, loadLot, recolorObject } from './world.js';
import { swatchURL } from './textures.js';
import { notify } from './fx.js';

export const B = { tool: 'room', wall: 'sage', floor: 'oakHerring', ext: 'limeSand', furn: null, color: null, rot: 0, cat: 'seat', drag: null, held: null, ghost: null, hover: null, undo: [] };
const COST = { wall: 60, door: 250, window: 220 };
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let preview, previewMat, floorPrevMat, scene, panel;

function groundPoint(e) {
  const r = G.renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, G.camera);
  const p = new THREE.Vector3(); return ray.ray.intersectPlane(groundPlane, p) ? p : null;
}
function pay(v) { if (G.money < v) { notify(`Za mało pieniędzy (potrzeba ${fmtMoney(v)})`, '💸', 'bad'); return false; } G.money -= v; bus.emit('money'); return true; }
function snapshot() { B.undo.push(serializeLot()); if (B.undo.length > 40) B.undo.shift(); }
export function undo() { const s = B.undo.pop(); if (!s) return notify('Nie ma czego cofnąć', '↩️'); loadLot(s); notify('Cofnięto', '↩️'); bus.emit('lotChanged'); }
const vertInLot = (i, j) => i >= LOT.x0 && i <= LOT.x1 && j >= LOT.z0 && j <= LOT.z1;

// ---------- operacje ----------
function wallSegs(i0, j0, i1, j1) {
  const segs = [];
  if (Math.abs(i1 - i0) >= Math.abs(j1 - j0)) { for (let i = Math.min(i0, i1); i < Math.max(i0, i1); i++) segs.push(['h', i, j0]); }
  else for (let j = Math.min(j0, j1); j < Math.max(j0, j1); j++) segs.push(['v', i0, j]);
  return segs;
}
function roomSegs(i0, j0, i1, j1) {
  const x0 = Math.min(i0, i1), x1 = Math.max(i0, i1), z0 = Math.min(j0, j1), z1 = Math.max(j0, j1);
  if (x1 - x0 < 1 || z1 - z0 < 1) return [];
  const s = [];
  for (let i = x0; i < x1; i++) { s.push(['h', i, z0, 'b']); s.push(['h', i, z1, 'a']); }
  for (let j = z0; j < z1; j++) { s.push(['v', x0, j, 'b']); s.push(['v', x1, j, 'a']); }
  return s;
}
function doWalls(segs, inside) {
  const fresh = segs.filter(([o, i, j]) => !walls.has(eKey(o, i, j)));
  if (!pay(fresh.length * COST.wall)) return false;
  for (const [o, i, j, side] of segs) {
    const k = eKey(o, i, j);
    if (!walls.has(k)) addWall(o, i, j, 'wall', side === 'b' ? B.ext : (side === 'a' ? B.wall : B.wall), side === 'a' ? B.ext : B.wall, 'player');
    if (side) { const w = walls.get(k); w[side] = inside; }
  }
  world.dirtyWalls = true; return true;
}
function doFloorRect(i0, j0, i1, j1) {
  const x0 = Math.min(i0, i1), x1 = Math.max(i0, i1), z0 = Math.min(j0, j1), z1 = Math.max(j0, j1);
  const cells = []; for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) if (inLot(i, j) && floors.get(i + ',' + j) !== B.floor) cells.push([i, j]);
  return paintFloorCells(cells);
}
function paintFloorCells(cells) {
  const cost = cells.length * floorById[B.floor][4];
  if (!cells.length || !pay(cost)) return false;
  cells.forEach(([i, j]) => setFloor(i, j, B.floor)); return true;
}
// wypełnianie pokoju (ograniczone ścianami)
function roomCells(i, j) {
  const seen = new Set([i + ',' + j]); const q = [[i, j]]; const out = [];
  while (q.length) {
    const [a, b] = q.pop(); out.push([a, b]); if (out.length > 600) return null;
    for (const [da, db, k] of [[1, 0, eKey('v', a + 1, b)], [-1, 0, eKey('v', a, b)], [0, 1, eKey('h', a, b + 1)], [0, -1, eKey('h', a, b)]]) {
      const na = a + da, nb = b + db, key = na + ',' + nb;
      if (seen.has(key) || walls.has(k)) continue;
      if (!inLot(na, nb)) return null; // pokój nie jest zamknięty
      seen.add(key); q.push([na, nb]);
    }
  }
  return out;
}
function paintRoomWalls(cells, style) {
  const set = new Set(cells.map(c => c.join(',')));
  let n = 0;
  for (const w of walls.values()) {
    if (w.owner !== 'player') continue;
    // strona a: komórka po stronie mniejszej współrzędnej
    const ca = w.o === 'h' ? [w.i, w.j - 1] : [w.i - 1, w.j], cb = [w.i, w.j];
    if (set.has(ca.join(',')) && w.a !== style) { w.a = style; n++; }
    if (set.has(cb.join(',')) && w.b !== style) { w.b = style; n++; }
  }
  world.dirtyWalls = true; return n;
}
function nearestEdge(p) {
  const hi = Math.floor(p.x), hj = Math.round(p.z), vi = Math.round(p.x), vj = Math.floor(p.z);
  const dh = Math.abs(p.z - hj), dv = Math.abs(p.x - vi);
  const ch = walls.get(eKey('h', hi, hj)), cv = walls.get(eKey('v', vi, vj));
  if (ch && (!cv || dh < dv) && dh < .5) return ch;
  if (cv && dv < .5) return cv;
  return null;
}
function wallSide(w, p) { return w.o === 'h' ? (p.z < w.j ? 'a' : 'b') : (p.x < w.i ? 'a' : 'b'); }

// ---------- podgląd ----------
function clearPreview() { if (preview) { scene.remove(preview); preview.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } }); preview = null; } }
function showSegs(segs, ok = true) {
  clearPreview(); preview = new THREE.Group();
  for (const [o, i, j] of segs) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(o === 'h' ? 1 : .14, 2.8, o === 'h' ? .14 : 1), previewMat);
    m.position.set(o === 'h' ? i + .5 : i, 1.4, o === 'h' ? j : j + .5); preview.add(m);
  }
  previewMat.color.set(ok ? 0x6fd38a : 0xe36a6a);
  scene.add(preview);
}
function showRect(i0, j0, i1, j1, ok = true) {
  clearPreview(); const x0 = Math.min(i0, i1), x1 = Math.max(i0, i1) + 1, z0 = Math.min(j0, j1), z1 = Math.max(j0, j1) + 1;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorPrevMat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, .05, (z0 + z1) / 2);
  floorPrevMat.color.set(ok ? 0x6fd38a : 0xe36a6a); preview = m; scene.add(m);
}
function makeGhost(id, color) {
  if (B.ghost) scene.remove(B.ghost);
  const g = buildFurniture(id, color);
  g.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .7; m.castShadow = false; } });
  B.ghost = g; scene.add(g);
}
function tintGhost(ok) { B.ghost?.traverse(m => { if (m.isMesh && m.material.emissive) m.material.emissive.set(ok ? 0x0a3a14 : 0x5a0a0a); }); }

// ---------- zdarzenia ----------
export function buildPointer(type, e) {
  if (G.mode !== 'build') return false;
  const p = groundPoint(e); if (!p) return false;
  const vi = Math.round(p.x), vj = Math.round(p.z), ci = Math.floor(p.x), cj = Math.floor(p.z);
  const t = B.tool;
  if (e.button === 2) return false;
  if (t === 'room' || t === 'wall') {
    if (type === 'down') B.drag = { i: vi, j: vj };
    if (B.drag) {
      const segs = t === 'room' ? roomSegs(B.drag.i, B.drag.j, vi, vj) : wallSegs(B.drag.i, B.drag.j, vi, vj);
      const ok = vertInLot(B.drag.i, B.drag.j) && vertInLot(vi, vj) && segs.length > 0;
      showSegs(segs, ok);
      const cost = segs.filter(([o, i, j]) => !walls.has(eKey(o, i, j))).length * COST.wall + (t === 'room' ? (Math.abs(vi - B.drag.i) * Math.abs(vj - B.drag.j)) * floorById[B.floor][4] : 0);
      bus.emit('buildHint', `${t === 'room' ? 'Pokój ' + Math.abs(vi - B.drag.i) + '×' + Math.abs(vj - B.drag.j) : 'Ściana ' + segs.length + ' m'} · koszt ${fmtMoney(cost)}`);
      if (type === 'up') {
        if (ok) { snapshot(); if (doWalls(segs, B.wall) && t === 'room') { const x0 = Math.min(B.drag.i, vi), x1 = Math.max(B.drag.i, vi), z0 = Math.min(B.drag.j, vj), z1 = Math.max(B.drag.j, vj); doFloorRect(x0, z0, x1 - 1, z1 - 1); } }
        else if (segs.length) notify('Buduj tylko na swojej działce (zielony obszar).', '🚧', 'bad');
        B.drag = null; clearPreview(); bus.emit('lotChanged');
      }
    } else { showSegs([], true); bus.emit('buildHint', t === 'room' ? 'Przeciągnij, aby narysować pokój (ściany + podłoga)' : 'Przeciągnij od narożnika do narożnika'); }
    return true;
  }
  if (t === 'floor') {
    if (type === 'down') {
      if (e.shiftKey) { const cells = roomCells(ci, cj); if (cells) { snapshot(); paintFloorCells(cells.filter(([i, j]) => floors.get(i + ',' + j) !== B.floor)); } else notify('To nie jest zamknięty pokój', '🚧', 'bad'); bus.emit('lotChanged'); return true; }
      B.drag = { i: ci, j: cj };
    }
    const a = B.drag || { i: ci, j: cj };
    showRect(a.i, a.j, ci, cj, inLot(ci, cj));
    const n = (Math.abs(ci - a.i) + 1) * (Math.abs(cj - a.j) + 1);
    bus.emit('buildHint', `Podłoga: ${n} m² · ${fmtMoney(n * floorById[B.floor][4])} · Shift+klik = cały pokój`);
    if (type === 'up' && B.drag) { snapshot(); doFloorRect(B.drag.i, B.drag.j, ci, cj); B.drag = null; bus.emit('lotChanged'); }
    return true;
  }
  if (t === 'paint') {
    const w = nearestEdge(p);
    clearPreview();
    if (w && w.owner === 'player') { showSegs([[w.o, w.i, w.j]], true); bus.emit('buildHint', `Maluj ścianę (${wallById[B.wall][1]}) · Shift+klik = cały pokój`); }
    else bus.emit('buildHint', 'Najedź na ścianę na swojej działce i kliknij (możesz przeciągać)');
    if ((type === 'down' || (type === 'move' && e.buttons === 1)) && w && w.owner === 'player') {
      if (type === 'down') snapshot();
      if (e.shiftKey && type === 'down') {
        const side = wallSide(w, p); const cell = side === 'a' ? (w.o === 'h' ? [w.i, w.j - 1] : [w.i - 1, w.j]) : [w.i, w.j];
        const cells = roomCells(cell[0], cell[1]);
        if (cells) { const n = paintRoomWalls(cells, B.wall); if (!pay(n * wallById[B.wall][4])) undo(); } else notify('To nie jest zamknięty pokój', '🚧', 'bad');
      } else { const side = wallSide(w, p); if (w[side] !== B.wall && pay(wallById[B.wall][4])) { w[side] = B.wall; world.dirtyWalls = true; } }
      bus.emit('lotChanged');
    }
    return true;
  }
  if (t === 'door' || t === 'window') {
    const w = nearestEdge(p); clearPreview();
    if (w) showSegs([[w.o, w.i, w.j]], w.owner === 'player');
    bus.emit('buildHint', t === 'door' ? `Kliknij ścianę, aby wstawić drzwi (${fmtMoney(COST.door)})` : `Kliknij ścianę, aby wstawić okno (${fmtMoney(COST.window)})`);
    if (type === 'down' && w && w.owner === 'player' && w.kind !== t) { snapshot(); if (pay(COST[t])) { w.kind = t; world.dirtyWalls = true; bus.emit('lotChanged'); } }
    return true;
  }
  if (t === 'buy' || t === 'move') {
    const id = t === 'buy' ? B.furn : B.held?.id;
    if (!id) {
      if (t === 'move') {
        bus.emit('buildHint', 'Kliknij mebel, aby go podnieść i przenieść');
        if (type === 'down') { const o = pickObj(e); if (o) { B.held = { id: o.id, color: o.color, from: o }; B.rot = o.rot; removeObject(o); snapshotMove(o); makeGhost(o.id, o.color); } }
      }
      return true;
    }
    const def = FURN[id]; const fp = footprint(def, 0, 0, B.rot);
    const ai = Math.round(p.x - fp.fw / 2), aj = Math.round(p.z - fp.fd / 2);
    const ok = canPlace(id, ai, aj, B.rot);
    if (!B.ghost) makeGhost(id, t === 'buy' ? B.color : B.held.color);
    B.ghost.position.set(ai + fp.fw / 2, 0, aj + fp.fd / 2); B.ghost.rotation.y = B.rot * Math.PI / 2; tintGhost(ok);
    bus.emit('buildHint', `${def.name} · ${t === 'buy' ? fmtMoney(def.price) : 'przenoszenie'} · R / kółko = obrót · Esc = anuluj`);
    if (type === 'down' && e.button === 0) {
      if (!ok) { notify(def.wall ? 'To wisi na ścianie – postaw przy ścianie, tyłem do niej.' : 'Tu nie można postawić (zajęte lub poza działką).', '🚧', 'bad'); return true; }
      if (t === 'buy') { snapshot(); if (pay(def.price)) { placeObject(id, ai, aj, B.rot, B.color, 'player'); bus.emit('lotChanged'); } }
      else { placeObject(id, ai, aj, B.rot, B.held.color, 'player'); B.held = null; scene.remove(B.ghost); B.ghost = null; bus.emit('lotChanged'); }
    }
    return true;
  }
  if (t === 'delete' || t === 'recolor') {
    const o = pickObj(e);
    if (t === 'recolor') {
      bus.emit('buildHint', o ? `Kliknij, by zmienić kolor: ${o.def.name}` : 'Kliknij mebel, aby zmienić jego kolor');
      if (type === 'down' && o && o.def.colors?.length > 1) { snapshot(); const k = (o.def.colors.indexOf(o.color) + 1) % o.def.colors.length; recolorObject(o, o.def.colors[k]); }
      return true;
    }
    const w = !o ? nearestEdge(p) : null;
    clearPreview(); if (w && w.owner === 'player') showSegs([[w.o, w.i, w.j]], false);
    bus.emit('buildHint', o ? `Sprzedaj: ${o.def.name} (+${fmtMoney(o.def.price * .75)})` : w ? (w.kind !== 'wall' ? 'Usuń drzwi/okno (zamieni w ścianę)' : 'Usuń ścianę') : 'Kliknij mebel/ścianę, by usunąć · podłogę usuniesz klikając puste pole');
    if (type === 'down') {
      if (o && o.owner === 'player') { snapshot(); G.money += Math.round(o.def.price * .75); removeObject(o); }
      else if (w && w.owner === 'player') { snapshot(); if (w.kind !== 'wall') { w.kind = 'wall'; world.dirtyWalls = true; G.money += 100; } else { removeWall(w.key); G.money += 30; } }
      else if (inLot(ci, cj) && floors.has(ci + ',' + cj)) { snapshot(); setFloor(ci, cj, null); }
      bus.emit('lotChanged'); bus.emit('money');
    }
    return true;
  }
  return false;
}
let moveSnap = null; function snapshotMove(o) { }
function pickObj(e) {
  const r = G.renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, G.camera);
  const hits = ray.intersectObject(world.objGroup, true);
  for (const h of hits) { const ent = h.object.userData.ent; if (ent?.kind === 'obj' && ent.obj.owner === 'player') return ent.obj; }
  return null;
}
export function rotateGhost(d = 1) { B.rot = (B.rot + d + 4) % 4; }
export function cancelBuild() {
  if (B.held) { placeObject(B.held.id, B.held.from.i, B.held.from.j, B.held.from.rot, B.held.color, 'player'); B.held = null; }
  if (B.ghost) { scene.remove(B.ghost); B.ghost = null; }
  B.furn = null; B.drag = null; clearPreview(); bus.emit('buildUI');
}
export function setTool(t) { cancelBuild(); B.tool = t; bus.emit('buildUI'); }

// ---------- PANEL ----------
export function initBuild(sc) {
  scene = sc;
  previewMat = new THREE.MeshBasicMaterial({ color: 0x6fd38a, transparent: true, opacity: .45, depthWrite: false });
  floorPrevMat = new THREE.MeshBasicMaterial({ color: 0x6fd38a, transparent: true, opacity: .35, depthWrite: false });
  // obrys działki
  const lotLine = new THREE.Mesh(new THREE.PlaneGeometry(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0), new THREE.MeshBasicMaterial({ color: 0x9be37a, transparent: true, opacity: .18, depthWrite: false }));
  lotLine.rotation.x = -Math.PI / 2; lotLine.position.set((LOT.x0 + LOT.x1) / 2, .03, (LOT.z0 + LOT.z1) / 2); lotLine.visible = false; scene.add(lotLine);
  const grid = new THREE.GridHelper(Math.max(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0), Math.max(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0), 0xffffff, 0xffffff);
  grid.material.transparent = true; grid.material.opacity = .25; grid.position.set(LOT.x0 + Math.max(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0) / 2, .04, LOT.z0 + Math.max(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0) / 2); grid.visible = false; scene.add(grid);
  B.helpers = [lotLine, grid];
  panel = document.getElementById('buildPanel');
  bus.on('buildUI', renderPanel);
}
const TOOLS = [['room', '🏠', 'Pokój'], ['wall', '🧱', 'Ściana'], ['door', '🚪', 'Drzwi'], ['window', '🪟', 'Okno'], ['paint', '🎨', 'Farba/tapeta'], ['floor', '🟫', 'Podłoga'], ['buy', '🛋️', 'Meble'], ['move', '✋', 'Przesuń'], ['recolor', '🌈', 'Kolor mebla'], ['delete', '🗑️', 'Usuń']];
export function renderPanel() {
  if (!panel) return;
  const t = B.tool;
  let html = `<div class="btools">${TOOLS.map(([id, ic, l]) => `<button class="bt ${t === id ? 'on' : ''}" data-tool="${id}"><span>${ic}</span>${l}</button>`).join('')}
    <button class="bt" data-act="undo"><span>↩️</span>Cofnij</button><button class="bt" data-act="template"><span>🏡</span>Gotowy dom</button></div><div class="bbody">`;
  if (t === 'room' || t === 'wall' || t === 'paint') {
    html += `<div class="bsec"><b>${t === 'paint' ? 'Wybierz wykończenie ściany' : 'Wykończenie wnętrza nowych ścian'}</b></div><div class="swatches">` +
      WALLS.map(w => `<div class="sw ${B.wall === w[0] ? 'on' : ''}" data-wall="${w[0]}" title="${w[1]} – ${w[4]} zł/m"><img src="${swatchURL('w', w[0])}"><span>${w[1]}</span></div>`).join('') + '</div>';
    if (t !== 'paint') html += `<div class="bsec"><b>Elewacja zewnętrzna</b></div><div class="swatches small">` + WALLS.filter(w => ['limeSand', 'brickWhite', 'brickRed', 'cloud', 'greige', 'sage', 'concreteWall', 'flutedOak', 'graphite', 'terracotta', 'butter', 'icy'].includes(w[0])).map(w => `<div class="sw ${B.ext === w[0] ? 'on' : ''}" data-ext="${w[0]}" title="${w[1]}"><img src="${swatchURL('w', w[0])}"><span>${w[1]}</span></div>`).join('') + '</div>';
    if (t === 'room') html += `<div class="bsec"><b>Podłoga nowego pokoju</b></div>` + floorSw();
  } else if (t === 'floor') {
    html += `<div class="bsec"><b>Podłogi</b> <small>przeciągnij prostokąt albo Shift+klik = cały pokój</small></div>` + floorSw();
  } else if (t === 'buy') {
    html += `<div class="bcats">${FCATS.map(([id, l]) => `<button class="bc ${B.cat === id ? 'on' : ''}" data-cat="${id}">${l}</button>`).join('')}</div><div class="fitems">` +
      FURNITURE.filter(f => f.cat === B.cat && !f.town).map(f => `<div class="fi ${B.furn === f.id ? 'on' : ''}" data-furn="${f.id}"><div class="fic">${f.model ? `<img src="assets/ph/thumbs/${f.model}.png" alt="">` : f.colors?.[0]?.startsWith('#') ? `<i style="background:${B.furn === f.id && B.color ? B.color : f.colors[0]}"></i>` : '🖼️'}</div><div class="fin">${f.name}</div><div class="fip">${fmtMoney(f.price)}</div>${(f.acts || []).length ? `<div class="fia">${(f.acts || []).length} akcje</div>` : ''}</div>`).join('') + '</div>';
    if (B.furn && FURN[B.furn].colors?.length > 1) html += `<div class="bsec"><b>Kolor:</b> ${FURN[B.furn].colors.map(c => `<span class="cdot ${B.color === c ? 'on' : ''}" data-color="${c}" style="background:${c.startsWith('#') ? c : '#ccc'}">${c.startsWith('#') ? '' : +c + 1}</span>`).join('')} <small>· R = obrót</small></div>`;
  } else if (t === 'door') html += '<div class="bsec">🚪 Kliknij na ścianę swojego domu, aby wstawić drzwi. Bez drzwi nie wejdziesz do środka!</div>';
  else if (t === 'window') html += '<div class="bsec">🪟 Kliknij na ścianę, aby wstawić okno.</div>';
  else if (t === 'move') html += '<div class="bsec">✋ Kliknij mebel, aby go podnieść. R obraca. Kliknij, by odstawić. Esc cofa.</div>';
  else if (t === 'recolor') html += '<div class="bsec">🌈 Klikaj mebel, aby przełączać jego dostępne kolory.</div>';
  else if (t === 'delete') html += '<div class="bsec">🗑️ Kliknij mebel (zwrot 75%), ścianę lub pole podłogi.</div>';
  html += `</div><div class="bhint" id="bhint"></div>`;
  panel.innerHTML = html;
  panel.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
  panel.querySelectorAll('[data-wall]').forEach(b => b.onclick = () => { B.wall = b.dataset.wall; renderPanel(); });
  panel.querySelectorAll('[data-ext]').forEach(b => b.onclick = () => { B.ext = b.dataset.ext; renderPanel(); });
  panel.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => { B.floor = b.dataset.floor; renderPanel(); });
  panel.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { B.cat = b.dataset.cat; renderPanel(); });
  panel.querySelectorAll('[data-furn]').forEach(b => b.onclick = () => { if (B.ghost) { scene.remove(B.ghost); B.ghost = null; } B.furn = b.dataset.furn; B.color = FURN[B.furn].colors?.[0]; renderPanel(); });
  panel.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { B.color = b.dataset.color; if (B.ghost) { scene.remove(B.ghost); B.ghost = null; } renderPanel(); });
  panel.querySelector('[data-act=undo]').onclick = undo;
  panel.querySelector('[data-act=template]').onclick = () => {
    const box = document.createElement('div'); box.className = 'housePick';
    box.innerHTML = '<b>Wybierz gotowy dom</b> (25 000 zł, zwrot 75% za obecne meble):' + HOUSES.map((h, i) => `<button class="btn" data-h="${i}">${['🏡', '🐈‍⬛', '🏘️'][i]} ${h.name}<small>${h.desc}</small></button>`).join('') + '<button class="btn" data-h="x">Anuluj</button>';
    document.body.appendChild(box);
    box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { box.remove(); if (b.dataset.h !== 'x') { snapshot(); bus.emit('starterHouse', true, +b.dataset.h); } });
  };
}
function floorSw() {
  return `<div class="swatches">` + FLOORS.map(f => `<div class="sw ${B.floor === f[0] ? 'on' : ''}" data-floor="${f[0]}" title="${f[1]} – ${f[4]} zł/m²"><img src="${swatchURL('f', f[0])}"><span>${f[1]}</span></div>`).join('') + '</div>';
}
bus.on('buildHint', t => { const el = document.getElementById('bhint'); if (el) el.textContent = t; });
export function showBuildHelpers(v) { B.helpers?.forEach(h => h.visible = v); if (!v) cancelBuild(); }
