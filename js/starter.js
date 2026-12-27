import { walls, eKey, addWall, setFloor, placeObject, clearLot, world, canPlace, objects, approachSpots, findPath, isBlocked, cellOf } from './world.js';

// Gotowe, urządzone domy do wyboru (wszystkie meble sprawdzane: brak kolizji + da się podejść)
function rm(x0, z0, x1, z1, inside, outside, floor) {
  const W = (o, i, j, a, b) => { const k = eKey(o, i, j); if (!walls.has(k)) addWall(o, i, j, 'wall', a, b, 'player'); };
  for (let i = x0; i < x1; i++) { W('h', i, z0, outside, inside); walls.get(eKey('h', i, z0)).b = inside; W('h', i, z1, inside, outside); walls.get(eKey('h', i, z1)).a = inside; }
  for (let j = z0; j < z1; j++) { W('v', x0, j, outside, inside); walls.get(eKey('v', x0, j)).b = inside; W('v', x1, j, inside, outside); walls.get(eKey('v', x1, j)).a = inside; }
  if (floor) for (let i = x0; i < x1; i++) for (let j = z0; j < z1; j++) setFloor(i, j, floor);
}
const K = (o, i, j, kind) => { const w = walls.get(eKey(o, i, j)); if (w) w.kind = kind; };
const failed = [];
const O = (id, i, j, r = 0, c) => {
  if (!canPlace(id, i, j, r, null, true)) { failed.push(`${id}@${i},${j}r${r}`); return null; }
  return placeObject(id, i, j, r, c, 'player');
};
const side = (o, i0, i1, j, s, v) => { for (let i = i0; i < i1; i++) { const w = walls.get(eKey(o, i, j)); if (w) w[s] = v; } };

export const HOUSES = [
  { id: 'modern', name: 'Nowoczesny parterowy', desc: 'Sypialnia, łazienka z wanną, otwarta kuchnia z wyspą, salon i kącik do pracy.', price: 0, door: { x: 22.5, z: 30.6 }, build: houseModern },
  { id: 'studio', name: 'Kocie Gniazdko', desc: 'Przytulna kawalerka typu studio – dużo kocich gadżetów, mniej sprzątania.', price: 0, door: { x: 22.5, z: 30.6 }, build: houseStudio },
  { id: 'family', name: 'Duży dom rodzinny', desc: 'Dwie sypialnie (w tym pokój dziecka), gabinet, łazienka, wielki salon z kuchnią.', price: 0, door: { x: 23.5, z: 32.6 }, build: houseFamily },
];

function houseModern() {
  rm(12, 14, 32, 30, 'cloud', 'limeSand', 'oakHerring');
  rm(12, 14, 20, 22, 'sage', 'cloud', 'boucle');
  rm(20, 14, 26, 20, 'subway', 'cloud', 'zelligeWhite');
  side('h', 12, 32, 14, 'a', 'limeSand'); side('v', 14, 30, 12, 'a', 'limeSand');
  for (let j = 14; j < 30; j++) { const w = walls.get(eKey('v', 12, j)); if (w) w.a = 'limeSand'; const e = walls.get(eKey('v', 32, j)); if (e) e.b = 'limeSand'; }
  for (let i = 12; i < 32; i++) { const w = walls.get(eKey('h', i, 30)); if (w) w.b = 'limeSand'; }
  for (let i = 26; i < 32; i++) for (let j = 14; j < 19; j++) setFloor(i, j, 'terrazzoCream');
  side('h', 26, 32, 14, 'b', 'zelligeWall');
  for (let j = 22; j < 30; j++) walls.get(eKey('v', 12, j)).b = 'limeSage';
  K('h', 18, 22, 'door'); K('h', 22, 20, 'door'); K('h', 22, 30, 'door');
  K('v', 12, 17, 'window'); K('h', 13, 14, 'window'); K('h', 23, 14, 'window'); K('h', 29, 14, 'window');
  for (const i of [14, 16, 18, 25, 27]) K('h', i, 30, 'window');
  for (const j of [21, 23, 26]) K('v', 32, j, 'window'); K('v', 12, 27, 'window');
  // sypialnia
  O('bedDouble', 15, 14, 0, '#a9b99a'); O('nightstand', 14, 14, 0, '#6a4630'); O('nightstand', 17, 14, 0, '#6a4630');
  O('lampTable', 13, 14, 0, '#c0643f'); O('dresserFluted', 18, 14, 0, '#6a4630'); O('art', 15, 14, 0, '0');
  O('wardrobe', 12, 19, 1, '#d4b083'); O('mirrorArch', 19, 17, 3, '#c9a24a'); O('rugRound', 14, 18, 0, '#ece5d8'); O('catBed', 12, 21, 0, '#c0643f');
  // łazienka
  O('toilet', 20, 14, 0); O('vanity', 21, 14, 0, '#d4b083'); O('monstera', 24, 14, 0, '#ece5d8'); O('shower', 25, 14, 0, '#3f7a5c');
  O('bathtub', 20, 17, 1, '#f3f1ec'); O('litter', 25, 19, 3, '#a9b99a');
  // kuchnia
  O('fridgeRetro', 26, 14, 0, '#a8e0c8'); O('counter', 27, 14, 0, '#a9b99a'); O('stove', 28, 14, 0, '#1d1d1f'); O('sink', 29, 14, 0, '#a9b99a');
  O('counter', 30, 14, 0, '#a9b99a'); O('coffeeMachine', 31, 14, 0, '#f3e3a0');
  O('island', 28, 17, 2, '#a9b99a'); O('stool', 28, 18, 2, '#a47864'); O('stool', 29, 18, 2, '#a47864');
  // jadalnia
  O('dinWalnut', 27, 22, 0, '#6a4630'); O('chairDining', 26, 22, 1, '#ece5d8'); O('chairDining', 26, 23, 1, '#ece5d8');
  O('chairDining', 29, 22, 3, '#ece5d8'); O('chairDining', 29, 23, 3, '#ece5d8'); O('lampPaper', 31, 21);
  O('catBowls', 24, 20, 0, '#f0c4cc'); O('catTree', 31, 24, 0, '#ece5d8');
  // salon
  O('tv', 12, 24, 1, '#6a4630'); O('rugChecker', 13, 23, 1, '#a9b99a'); O('coffeeTrav', 14, 24, 1); O('sofaBoucle', 16, 23, 3, '#ece5d8');
  O('lampArc', 17, 22, 2, '#c9a24a'); O('armShell', 15, 27, 1, '#f3e3a0'); O('monstera', 12, 29, 0, '#c0643f');
  O('shelfBooks', 18, 29, 2, '#d4b083'); O('fiddle', 21, 29, 0, '#1d1d1f'); O('turntable', 20, 22, 0, '#6a4630');
  O('yogaMat', 23, 26, 1, '#b8a6d9'); O('guitar', 27, 29, 0); O('pcDesk', 29, 29, 2, '#f3f1ec'); O('officeChair', 29, 28, 2, '#ece5d8');
  O('olive', 31, 29, 0, '#ece5d8'); O('pampas', 31, 26, 0);
}

function houseStudio() {
  rm(14, 18, 30, 30, 'cloud', 'limeTerra', 'oakHerring');
  rm(14, 18, 19, 23, 'zelligeWall', 'cloud', 'zelligeWhite');
  for (let i = 19; i < 26; i++) for (let j = 18; j < 20; j++) setFloor(i, j, 'terrazzoCream');
  for (let i = 26; i < 30; i++) for (let j = 18; j < 25; j++) setFloor(i, j, 'boucle');
  for (let j = 18; j < 30; j++) { walls.get(eKey('v', 14, j)).a = 'limeTerra'; walls.get(eKey('v', 30, j)).b = 'limeTerra'; }
  for (let i = 14; i < 30; i++) { walls.get(eKey('h', i, 18)).a = 'limeTerra'; walls.get(eKey('h', i, 30)).b = 'limeTerra'; }
  side('h', 19, 26, 18, 'b', 'zelligeWall'); side('h', 26, 30, 18, 'b', 'powder');
  for (let j = 18; j < 25; j++) walls.get(eKey('v', 30, j)).a = 'powder';
  K('h', 16, 23, 'door'); K('h', 22, 30, 'door');
  K('h', 22, 18, 'window'); K('h', 27, 18, 'window'); K('v', 30, 21, 'window'); K('v', 30, 26, 'window'); K('h', 18, 30, 'window'); K('h', 26, 30, 'window'); K('v', 14, 26, 'window');
  // łazienka
  O('toilet', 14, 18, 0); O('vanity', 15, 18, 0, '#f3f1ec'); O('shower', 18, 18, 0, '#3f7a5c'); O('litter', 18, 22, 3, '#ece5d8');
  // kuchnia
  O('fridgeRetro', 19, 18, 0, '#f0c4cc'); O('counter', 20, 18, 0, '#f3f1ec'); O('stove', 21, 18, 0, '#f3f1ec'); O('sink', 22, 18, 0, '#f3f1ec');
  O('counter', 23, 18, 0, '#f3f1ec'); O('coffeeMachine', 24, 18, 0, '#f0c4cc'); O('microwave', 25, 18, 0, '#a8e0c8');
  O('dinTulip', 21, 21, 0, '#f3f1ec'); O('chairBauhaus', 20, 21, 1); O('chairBauhaus', 23, 22, 3); O('catBowls', 19, 22, 0, '#f0c4cc');
  // sypialnia
  O('bedDouble', 27, 18, 0, '#f0c4cc'); O('nightstand', 26, 18, 0, '#f3f1ec'); O('nightstand', 29, 18, 0, '#f3f1ec'); O('lampMushroom', 29, 21, 0, '#f0c4cc');
  O('wardrobe', 29, 22, 3, '#f3f1ec'); O('art', 27, 18, 0, '2'); O('catBed', 26, 22, 0, '#f0c4cc');
  // salon
  O('sofaVelvet', 14, 25, 0, '#a9b99a'); O('coffeeRound', 15, 27, 0); O('tv', 15, 29, 2, '#f3f1ec'); O('rugWavy', 17, 26, 0, '#f3e3a0');
  O('catTree', 14, 29, 0, '#ece5d8'); O('monstera', 14, 23, 0, '#ece5d8'); O('lampArc', 17, 25, 0, '#c9a24a');
  O('pcDesk', 25, 29, 2, '#f3f1ec'); O('officeChair', 25, 28, 2, '#f0c4cc'); O('catTree', 29, 29, 0, '#f0c4cc'); O('pouf', 28, 26, 0, '#ece5d8');
  O('guitar', 29, 26, 0); O('pampas', 20, 29, 0); O('mirrorWavy', 24, 29, 2, '#c9a24a');
}

function houseFamily() {
  rm(10, 12, 36, 32, 'cloud', 'limeSand', 'oakHerring');
  rm(10, 12, 19, 20, 'sage', 'cloud', 'boucle');
  rm(19, 12, 26, 20, 'butter', 'cloud', 'oakPlank');
  rm(26, 12, 31, 18, 'subway', 'cloud', 'zelligeWhite');
  rm(31, 12, 36, 20, 'greige', 'cloud', 'oakPlank');
  for (let j = 12; j < 32; j++) { walls.get(eKey('v', 10, j)).a = 'limeSand'; walls.get(eKey('v', 36, j)).b = 'limeSand'; }
  for (let i = 10; i < 36; i++) { walls.get(eKey('h', i, 12)).a = 'limeSand'; walls.get(eKey('h', i, 32)).b = 'limeSand'; }
  for (let j = 21; j < 29; j++) { walls.get(eKey('v', 36, j)).a = 'zelligeWall'; for (let i = 33; i < 36; i++) setFloor(i, j, 'terrazzoCream'); }
  for (let j = 23; j < 28; j++) walls.get(eKey('v', 10, j)).b = 'flutedOak';
  K('h', 17, 20, 'door'); K('h', 21, 20, 'door'); K('h', 28, 18, 'door'); K('h', 33, 20, 'door'); K('h', 23, 32, 'door');
  K('h', 13, 12, 'window'); K('h', 22, 12, 'window'); K('h', 29, 12, 'window'); K('h', 33, 12, 'window'); K('v', 10, 15, 'window'); K('v', 36, 16, 'window');
  for (const i of [12, 15, 18, 27, 30, 33]) K('h', i, 32, 'window'); K('v', 10, 29, 'window'); K('v', 36, 30, 'window');
  // sypialnia
  O('bedDouble', 13, 12, 0, '#ece5d8'); O('nightstand', 12, 12, 0, '#6a4630'); O('nightstand', 15, 12, 0, '#6a4630'); O('lampTable', 16, 12, 0, '#ece5d8');
  O('wardrobe', 17, 12, 0, '#d4b083'); O('dresserFluted', 10, 16, 1, '#6a4630'); O('mirrorArch', 18, 16, 3, '#c9a24a'); O('art', 13, 12, 0, '1');
  O('rugRound', 13, 16, 0, '#ece5d8'); O('catBed', 10, 19, 0, '#a9b99a');
  // pokój dziecka / gościnny
  O('bedSingle', 19, 12, 0, '#f3f1ec'); O('toyBox', 22, 12, 0); O('crib', 24, 12, 0, '#f3f1ec'); O('lampMushroom', 20, 12, 0, '#f3e3a0');
  O('rugWavy', 21, 15, 0, '#f3e3a0'); O('catTree', 25, 18, 0, '#f0c4cc'); O('easel', 19, 18, 1);
  // łazienka
  O('toilet', 26, 12, 0); O('vanity', 27, 12, 0, '#6a4630'); O('bathtub', 29, 12, 0, '#f3f1ec'); O('shower', 26, 16, 1, '#3f7a5c'); O('litter', 30, 17, 3, '#ece5d8');
  // gabinet
  O('pcDesk', 32, 12, 0, '#f3f1ec'); O('officeChair', 32, 13, 0, '#1d1d1f'); O('shelfBooks', 35, 15, 3, '#d4b083'); O('fiddle', 35, 12, 0, '#1d1d1f'); O('guitar', 31, 19, 0);
  // kuchnia
  O('fridgeRetro', 35, 21, 3, '#f3e3a0'); O('counter', 35, 22, 3, '#a9b99a'); O('stove', 35, 23, 3, '#1d1d1f'); O('sink', 35, 24, 3, '#a9b99a');
  O('counter', 35, 25, 3, '#a9b99a'); O('coffeeMachine', 35, 26, 3, '#ece5d8'); O('microwave', 35, 27, 3, '#f3e3a0');
  O('island', 32, 24, 1, '#a9b99a'); O('stool', 31, 24, 1, '#a47864'); O('stool', 31, 25, 1, '#a47864');
  // jadalnia
  O('dinWalnut', 26, 23, 0, '#6a4630'); O('chairDining', 25, 23, 1, '#ece5d8'); O('chairDining', 25, 24, 1, '#ece5d8'); O('chairDining', 28, 23, 3, '#ece5d8'); O('chairDining', 28, 24, 3, '#ece5d8');
  O('lampPaper', 29, 21); O('catBowls', 30, 21, 0, '#f0c4cc');
  // salon
  O('tv', 10, 25, 1, '#6a4630'); O('rugBerber', 11, 24, 1); O('coffeeTrav', 12, 25, 1); O('sofaCurve', 14, 24, 3, '#f3e3a0');
  O('armLounge', 12, 21, 0, '#4a2c21'); O('lampArc', 16, 22, 0, '#c9a24a'); O('shelfBooks', 12, 31, 2, '#d4b083'); O('piano', 17, 31, 2);
  O('monstera', 10, 31, 0, '#c0643f'); O('treadmill', 20, 29, 0); O('catTree', 33, 31, 0, '#ece5d8'); O('catBed', 34, 31, 0, '#c0643f');
  O('olive', 26, 31, 0, '#ece5d8'); O('turntable', 21, 21, 0, '#6a4630'); O('pampas', 35, 29, 0);
}

export function buildStarter(idx = 0) {
  clearLot(); failed.length = 0;
  const H = HOUSES[idx] || HOUSES[0];
  H.build();
  world.dirtyWalls = world.dirtyFloors = true;
  if (failed.length) console.warn('Nie postawiono:', failed.join(', '));
  return H;
}

// test: czy do każdego mebla z akcjami da się dojść od drzwi wejściowych
export function validateHouse(idx = 0) {
  const H = HOUSES[idx]; const bad = [];
  for (const o of objects) {
    if (o.owner !== 'player' || !o.def.acts?.length) continue;
    const sp = approachSpots(o);
    if (!sp.some(s => findPath(H.door.x, H.door.z, s.x, s.z, 0))) bad.push(o.id + '@' + o.i + ',' + o.j);
  }
  return { failed: [...failed], unreachable: bad };
}
