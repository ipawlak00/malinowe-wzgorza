import { walls, eKey, addWall, setFloor, placeObject, clearLot, world } from './world.js';

// Gotowy, nowocześnie urządzony domek startowy na działce gracza
function rm(x0, z0, x1, z1, inside, outside, floor) {
  const W = (o, i, j, a, b) => { const k = eKey(o, i, j); if (!walls.has(k)) addWall(o, i, j, 'wall', a, b, 'player'); };
  for (let i = x0; i < x1; i++) { W('h', i, z0, outside, inside); walls.get(eKey('h', i, z0)).b = inside; W('h', i, z1, inside, outside); walls.get(eKey('h', i, z1)).a = inside; }
  for (let j = z0; j < z1; j++) { W('v', x0, j, outside, inside); walls.get(eKey('v', x0, j)).b = inside; W('v', x1, j, inside, outside); walls.get(eKey('v', x1, j)).a = inside; }
  if (floor) for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) setFloor(i, j, floor);
}
const K = (o, i, j, kind) => { const w = walls.get(eKey(o, i, j)); if (w) w.kind = kind; };
const O = (id, i, j, r = 0, c) => placeObject(id, i, j, r, c, 'player');

export function buildStarter() {
  clearLot();
  rm(12, 14, 32, 30, 'cloud', 'limeSand', 'oakHerring');
  // sypialnia
  rm(12, 14, 20, 22, 'sage', 'cloud', 'boucle');
  for (let i = 12; i < 20; i++) walls.get(eKey('h', i, 14)).a = 'limeSand';
  for (let j = 14; j < 22; j++) walls.get(eKey('v', 12, j)).a = 'limeSand';
  for (let i = 12; i < 20; i++) walls.get(eKey('h', i, 22)).b = 'cloud';
  for (let j = 14; j < 22; j++) walls.get(eKey('v', 20, j)).b = j < 20 ? 'subway' : 'cloud';
  K('h', 18, 22, 'door'); K('v', 12, 18, 'window'); K('h', 13, 14, 'window');
  // łazienka
  rm(20, 14, 26, 20, 'subway', 'cloud', 'zelligeWhite');
  for (let i = 20; i < 26; i++) walls.get(eKey('h', i, 14)).a = 'limeSand';
  for (let j = 14; j < 20; j++) walls.get(eKey('v', 20, j)).a = 'sage';
  for (let i = 20; i < 26; i++) walls.get(eKey('h', i, 20)).b = 'cloud';
  for (let j = 14; j < 20; j++) walls.get(eKey('v', 26, j)).b = j < 18 ? 'zelligeWall' : 'cloud';
  K('h', 22, 20, 'door'); K('h', 23, 14, 'window');
  // kuchnia (otwarta)
  for (let i = 26; i < 32; i++) { setFloor(i, 14, 'terrazzoCream'); setFloor(i, 15, 'terrazzoCream'); setFloor(i, 16, 'terrazzoCream'); setFloor(i, 17, 'terrazzoCream'); walls.get(eKey('h', i, 14)).b = 'zelligeWall'; }
  for (let j = 14; j < 18; j++) walls.get(eKey('v', 32, j)).a = 'zelligeWall';
  // akcent w salonie
  for (let j = 22; j < 30; j++) walls.get(eKey('v', 12, j)).b = 'limeSage';
  // drzwi wejściowe i okna
  K('h', 22, 30, 'door');
  for (const i of [14, 16, 18, 25, 27]) K('h', i, 30, 'window');
  for (const j of [21, 23, 26]) K('v', 32, j, 'window');
  K('v', 12, 27, 'window'); K('h', 29, 14, 'window');
  // --- meble ---
  O('bedDouble', 14, 14, 0, '#a9b99a'); O('nightstand', 13, 14, 0, '#6a4630'); O('nightstand', 16, 14, 0, '#6a4630');
  O('lampTable', 17, 14, 0, '#c0643f'); O('wardrobe', 18, 14, 0, '#d4b083'); O('art', 14, 14, 0, '0');
  O('rugRound', 15, 18, 0, '#ece5d8'); O('catBed', 18, 20, 0, '#c0643f'); O('mirrorArch', 12, 20, 1, '#c9a24a'); O('dresserFluted', 13, 21, 0, '#6a4630');
  O('toilet', 21, 14, 0); O('vanity', 22, 14, 0, '#d4b083'); O('shower', 25, 14, 0, '#3f7a5c'); O('bathtub', 24, 18, 2, '#f3f1ec'); O('litter', 21, 18, 0, '#a9b99a'); O('monstera', 20, 19, 0, '#ece5d8');
  O('fridgeRetro', 26, 14, 0, '#a8e0c8'); O('counter', 27, 14, 0, '#a9b99a'); O('stove', 28, 14, 0, '#1d1d1f'); O('sink', 29, 14, 0, '#a9b99a'); O('counter', 30, 14, 0, '#a9b99a'); O('coffeeMachine', 31, 14, 0, '#f3e3a0');
  O('island', 28, 16, 0, '#a9b99a'); O('stool', 28, 17, 2, '#a47864'); O('stool', 29, 17, 2, '#a47864');
  O('dinWalnut', 24, 22, 0, '#6a4630'); O('chairDining', 23, 22, 1, '#ece5d8'); O('chairDining', 23, 23, 1, '#ece5d8'); O('chairDining', 26, 22, 3, '#ece5d8'); O('chairDining', 26, 23, 3, '#ece5d8');
  O('lampPaper', 26, 20, 0);
  O('tv', 12, 24, 1, '#6a4630'); O('rugChecker', 13, 23, 1, '#a9b99a'); O('coffeeTrav', 14, 24, 1); O('sofaBoucle', 16, 24, 3, '#ece5d8');
  O('armShell', 15, 27, 0, '#f3e3a0'); O('monstera', 12, 29, 0, '#c0643f'); O('lampArc', 17, 22, 2, '#c9a24a');
  O('shelfBooks', 18, 29, 2, '#d4b083'); O('catTree', 31, 20, 0, '#ece5d8'); O('catBowls', 30, 18, 0, '#f0c4cc');
  O('pcDesk', 29, 29, 2, '#f3f1ec'); O('officeChair', 29, 28, 2, '#ece5d8'); O('olive', 31, 28, 0, '#ece5d8');
  O('fiddle', 21, 29, 0, '#1d1d1f'); O('turntable', 22, 21, 0, '#6a4630'); O('guitar', 27, 29, 0); O('yogaMat', 20, 25, 1, '#b8a6d9'); O('pampas', 31, 25, 0);
  world.dirtyWalls = world.dirtyFloors = true;
}
