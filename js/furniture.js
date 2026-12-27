import * as THREE from 'three';
import { Kit, MATS, texMat } from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { artTex, screenTex, clothTex, labelTex } from './textures.js';

// Kategorie katalogu
export const FCATS = [
  ['seat', '🛋️ Wypoczynek'], ['table', '🪑 Stoły i biurka'], ['bed', '🛏️ Sypialnia'], ['kitchen', '🍳 Kuchnia'],
  ['bath', '🛁 Łazienka'], ['tech', '💻 Elektronika'], ['deco', '🪴 Dekoracje'], ['light', '💡 Oświetlenie'],
  ['hobby', '🎸 Hobby'], ['cat', '🐈‍⬛ Dla kotów'], ['kids', '🍼 Dziecko'], ['premium', '✨ Premium 3D'],
];

const WOOD = '#b98a5a', WALNUT = '#6a4630', OAK = '#d4b083', BLACK = '#1d1d1f', WHITE = '#f3f1ec', BRASS = '#c9a24a', CHROME = '#cfd3d6';

function legs4(k, w, d, h, c, r = .025, inset = .06, mat) {
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.cyl(r, r * .8, h, c, x * (w / 2 - inset), h / 2, z * (d / 2 - inset), 8, 0, 0, 0, mat);
}
function plant(k, x, z, s = 1, potC = '#c0643f') {
  k.lathe([[0, 0], [.14 * s, 0], [.17 * s, .28 * s], [.15 * s, .3 * s], [0, .3 * s]], potC, x, 0, z);
  k.cyl(.13 * s, .13 * s, .02, '#4a3424', x, .29 * s, z);
}

// Każdy przedmiot: id, nazwa, kategoria, cena, w×d (pola), kolory, akcje, builder
export const FURNITURE = [
  // ---------- WYPOCZYNEK ----------
  { id: 'sofaBoucle', name: 'Sofa bouclé zaokrąglona', cat: 'seat', price: 2400, w: 3, d: 1, colors: ['#ece5d8', '#d8c3a5', '#a9b99a', '#c0643f', '#f0c4cc'], acts: ['sit', 'nap', 'watch'], seat: .42,
    b(k, c) { k.rbox(2.6, .38, .9, .3, c, 0, .05, 0); k.rbox(2.6, .45, .3, .15, c, 0, .35, -.32); k.rbox(.32, .32, .9, .15, c, 1.18, .35, 0); k.rbox(.32, .32, .9, .15, c, -1.18, .35, 0); k.box(2.4, .05, .8, '#3a2a20', 0, .025, 0); } },
  { id: 'sofaVelvet', name: 'Sofa welurowa modułowa', cat: 'seat', price: 2100, w: 3, d: 1, colors: ['#a9b99a', '#1f5a3d', '#8e1b2e', '#2a4d9b', '#c0643f', '#a47864', '#f3e3a0'], acts: ['sit', 'nap', 'watch'], seat: .44,
    b(k, c) { for (const x of [-.87, 0, .87]) { k.rbox(.85, .25, .85, .1, c, x, .12, .02); k.rbox(.85, .15, .7, .1, c, x, .37, .06); } k.rbox(2.65, .5, .25, .1, c, 0, .12, -.35); legs4(k, 2.5, .8, .12, BLACK, .02); } },
  { id: 'sofaCurve', name: 'Sofa półokrągła retro', cat: 'seat', price: 2600, w: 3, d: 2, colors: ['#f3e3a0', '#ece5d8', '#c0643f', '#b8a6d9'], acts: ['sit', 'nap', 'watch'], seat: .42,
    b(k, c) { for (let i = 0; i < 9; i++) { const a = -1.25 + i * (2.5 / 8); k.rbox(.5, .4, .7, .15, c, Math.sin(a) * 1.05, 0, Math.cos(a) * -.55 + .25, a); k.rbox(.45, .4, .2, .1, c, Math.sin(a) * 1.35, .38, Math.cos(a) * -.85 + .25, a); } }, },
  { id: 'armShell', name: 'Fotel muszelka welurowy', cat: 'seat', price: 950, w: 1, d: 1, colors: ['#f0c4cc', '#a9b99a', '#f3e3a0', '#2a4d9b', '#c0643f', '#ece5d8'], acts: ['sit', 'watch'], seat: .42,
    b(k, c) { k.cyl(.38, .32, .2, c, 0, .32, .03, 24); for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; k.add(new THREE.CapsuleGeometry(.08, .35, 4, 8), c, Math.sin(a) * .34, .62, -Math.cos(a) * .28, Math.cos(a) * .3, 0, -Math.sin(a) * .3); } k.cyl(.02, .02, .22, BRASS, 0, .11, 0, 8, 0, 0, 0, MATS.metal); k.cyl(.25, .25, .02, BRASS, 0, .01, 0, 16, 0, 0, 0, MATS.metal); } },
  { id: 'armRattan', name: 'Fotel rattanowy', cat: 'seat', price: 650, w: 1, d: 1, colors: ['#c9a06a'], acts: ['sit'], seat: .4,
    b(k, c) { k.torus(.38, .04, c, 0, .62, -.05, -.3, 0, 0, Math.PI * 2); for (let i = 0; i < 9; i++) k.cyl(.01, .01, .7, c, -.3 + i * .075, .55, -.12, 6, -.3); k.rbox(.62, .12, .55, .1, '#ece5d8', 0, .3, .05); legs4(k, .55, .5, .3, c, .02); } },
  { id: 'armLounge', name: 'Fotel wypoczynkowy z podnóżkiem', cat: 'seat', price: 1450, w: 1, d: 2, colors: ['#4a2c21', '#1b1b1b', '#a47864'], acts: ['sit', 'nap', 'read'], seat: .42,
    b(k, c) { k.rbox(.7, .15, .65, .1, c, 0, .32, -.2); k.rbox(.7, .7, .15, .1, c, 0, .4, -.55, 0); k.rbox(.55, .15, .45, .1, c, 0, .28, .55); k.slab(.08, .32, .5, WALNUT, .38, 0, -.2); k.slab(.08, .32, .5, WALNUT, -.38, 0, -.2); k.cyl(.03, .03, .28, CHROME, 0, .14, .55, 8, 0, 0, 0, MATS.metal); } },
  { id: 'pouf', name: 'Pufa bouclé', cat: 'seat', price: 280, w: 1, d: 1, colors: ['#ece5d8', '#a9b99a', '#c0643f', '#f3e3a0'], acts: ['sit'], seat: .38,
    b(k, c) { k.cyl(.3, .3, .38, c, 0, .19, 0, 24); k.torus(.28, .05, c, 0, .36, 0, Math.PI / 2); } },
  { id: 'chairBauhaus', name: 'Krzesło Bauhaus (rurka + rattan)', cat: 'seat', price: 390, w: 1, d: 1, colors: ['#c9a06a', '#1b1b1b'], acts: ['sit'], seat: .45,
    b(k, c) { k.slab(.44, .04, .42, c, 0, .44, .02); k.slab(.44, .35, .04, c, 0, .5, -.2); for (const s of [1, -1]) { k.cyl(.012, .012, .45, CHROME, .23 * s, .22, .2, 8, 0, 0, 0, MATS.metal); k.cyl(.012, .012, .45, CHROME, .23 * s, .22, -.18, 8, 0, 0, 0, MATS.metal); k.cyl(.012, .012, .4, CHROME, .23 * s, .02, .01, 8, Math.PI / 2, 0, 0, MATS.metal); } } },
  { id: 'chairDining', name: 'Krzesło tapicerowane łukowe', cat: 'seat', price: 420, w: 1, d: 1, colors: ['#a9b99a', '#ece5d8', '#8e1b2e', '#a47864'], acts: ['sit'], seat: .46,
    b(k, c) { k.rbox(.46, .08, .44, .08, c, 0, .42, 0); k.rbox(.46, .45, .08, .1, c, 0, .5, -.2); legs4(k, .42, .4, .42, WALNUT, .018); } },
  { id: 'officeChair', name: 'Krzesło biurowe ergonomiczne', cat: 'seat', price: 480, w: 1, d: 1, colors: ['#1b1b1b', '#ece5d8', '#a9b99a', '#2a4d9b'], over: true, walk: true,
    b(k, c) { k.rbox(.46, .08, .44, .08, c, 0, .44, 0); k.rbox(.44, .5, .07, .1, c, 0, .55, .24); k.cyl(.025, .025, .4, '#555', 0, .22, 0, 8); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.box(.28, .025, .04, '#333', Math.cos(a) * .14, .03, Math.sin(a) * .14, 0, -a, 0); } } },
  { id: 'stool', name: 'Hoker barowy', cat: 'seat', price: 260, w: 1, d: 1, colors: ['#1b1b1b', '#a47864', '#a9b99a'], acts: ['sit'], seat: .75,
    b(k, c) { k.cyl(.2, .2, .07, c, 0, .75, 0, 18); k.cyl(.025, .025, .72, BRASS, 0, .36, 0, 8, 0, 0, 0, MATS.metal); k.torus(.17, .012, BRASS, 0, .3, 0, Math.PI / 2, 0, 0, Math.PI * 2, MATS.metal); k.cyl(.2, .22, .02, BRASS, 0, .01, 0, 16, 0, 0, 0, MATS.metal); } },
  { id: 'bench', name: 'Ławka parkowa', cat: 'seat', price: 300, w: 2, d: 1, colors: ['#8a6a4a'], acts: ['sit'], seat: .45, town: true,
    b(k, c) { for (let i = 0; i < 3; i++) k.slab(1.8, .04, .12, c, 0, .42, -.15 + i * .14); for (let i = 0; i < 2; i++) k.slab(1.8, .1, .03, c, 0, .6 + i * .14, -.25, 0); for (const s of [-1, 1]) { k.slab(.05, .42, .4, '#333', .8 * s, 0, 0); k.slab(.05, .4, .05, '#333', .8 * s, .42, -.25); } } },

  // ---------- STOŁY ----------
  { id: 'coffeeTrav', name: 'Stolik kawowy z trawertynu', cat: 'table', price: 780, w: 2, d: 1, colors: ['#e3d3bb'],
    b(k, c) { k.rbox(1.2, .1, .6, .28, c, 0, .32, 0); k.cyl(.14, .14, .32, c, -.35, .16, 0, 16); k.cyl(.14, .14, .32, c, .35, .16, 0, 16); } },
  { id: 'coffeeRound', name: 'Stolik okrągły orzechowy', cat: 'table', price: 520, w: 1, d: 1, colors: [WALNUT, OAK, BLACK],
    b(k, c) { k.cyl(.42, .42, .05, c, 0, .4, 0, 28); k.cyl(.12, .2, .38, c, 0, .19, 0, 16); } },
  { id: 'sideMushroom', name: 'Stolik boczny grzybek', cat: 'table', price: 240, w: 1, d: 1, colors: ['#c0643f', '#f3e3a0', '#a9b99a', '#ece5d8'],
    b(k, c) { k.cyl(.25, .25, .04, c, 0, .5, 0, 20); k.cyl(.06, .14, .5, c, 0, .25, 0, 14); } },
  { id: 'dinWalnut', name: 'Stół jadalniany orzechowy', cat: 'table', price: 1600, w: 2, d: 2, colors: [WALNUT, OAK, '#e3d3bb'],
    b(k, c) { k.rbox(1.8, .06, .95, .15, c, 0, .72, 0); k.slab(.12, .72, .7, c, -.65, 0, 0); k.slab(.12, .72, .7, c, .65, 0, 0); } },
  { id: 'dinTulip', name: 'Stół okrągły tulipan', cat: 'table', price: 1100, w: 2, d: 2, colors: [WHITE, '#e3d3bb', BLACK],
    b(k, c) { k.cyl(.62, .62, .05, c, 0, .73, 0, 32); k.lathe([[0, 0], [.35, 0], [.3, .05], [.07, .35], [.08, .72], [0, .72]], c, 0, 0, 0); } },
  { id: 'deskStand', name: 'Biurko z regulacją wysokości', cat: 'table', price: 1300, w: 2, d: 1, colors: [OAK, WHITE, BLACK, WALNUT], acts: ['workDesk'],
    b(k, c) { k.slab(1.5, .04, .7, c, 0, .72, -.05); for (const s of [1, -1]) { k.slab(.06, .72, .06, BLACK, .65 * s, 0, -.05); k.slab(.06, .03, .6, BLACK, .65 * s, 0, -.05); } } },
  { id: 'console', name: 'Konsola ryflowana', cat: 'table', price: 690, w: 2, d: 1, colors: [OAK, WALNUT, '#a9b99a', BLACK],
    b(k, c) { k.slab(1.5, .7, .4, c, 0, .06, -.25); for (let i = 0; i < 18; i++) k.cyl(.02, .02, .66, c, -.68 + i * .08, .41, -.05, 6); k.slab(1.52, .04, .42, c, 0, .76, -.25); plant(k, .5, -.25 + 0, .6, '#ece5d8'); } },
  { id: 'nightstand', name: 'Stolik nocny', cat: 'table', price: 260, w: 1, d: 1, colors: [WALNUT, OAK, WHITE, '#a9b99a'],
    b(k, c) { k.rbox(.45, .48, .4, .05, c, 0, .06, -.2); k.slab(.3, .02, .02, BRASS, 0, .35, 0, 0, MATS.metal); legs4(k, .4, .35, .06, c, .015, .03); } },

  // ---------- SYPIALNIA ----------
  { id: 'bedDouble', name: 'Łóżko podwójne z tapicerowanym zagłówkiem', cat: 'bed', price: 2200, w: 2, d: 3, colors: ['#ece5d8', '#a9b99a', '#c0643f', '#2a4d9b', '#f0c4cc', '#a47864'], acts: ['sleep', 'nap', 'romance', 'baby'], double: true,
    b(k, c) { k.rbox(1.75, .3, 2.2, .1, c, 0, .02, 0); k.box(1.65, .22, 2.05, WHITE, 0, .42, .05); k.rbox(1.6, .15, 1.2, .1, '#f3e3a0', 0, .44, .45); k.rbox(1.85, 1.0, .18, .2, c, 0, .1, -1.12); for (const s of [-1, 1]) k.rbox(.6, .14, .35, .1, WHITE, .4 * s, .56, -.8); } },
  { id: 'bedSingle', name: 'Łóżko pojedyncze', cat: 'bed', price: 900, w: 1, d: 2, colors: [OAK, WHITE, '#a9b99a', '#f0c4cc'], acts: ['sleep', 'nap'],
    b(k, c) { k.slab(.95, .3, 1.95, c, 0, .02, 0); k.box(.88, .2, 1.85, WHITE, 0, .41, .03); k.rbox(.86, .13, .9, .08, '#cfe6f2', 0, .44, .45); k.slab(.95, .75, .08, c, 0, .02, -.97); k.rbox(.55, .13, .3, .08, WHITE, 0, .56, -.72); } },
  { id: 'wardrobe', name: 'Szafa z lustrem', cat: 'bed', price: 1100, w: 2, d: 1, colors: [OAK, WHITE, WALNUT, '#a9b99a'], acts: ['dress', 'mirror'],
    b(k, c) { k.slab(1.4, 2.1, .55, c, 0, 0, -.2); k.box(.6, 1.7, .01, '#dfe9ee', .33, 1.1, .08, 0, 0, 0, MATS.metal); k.box(.02, .3, .03, BRASS, -.05, 1.1, .1, 0, 0, 0, MATS.metal); } },
  { id: 'dresserFluted', name: 'Komoda ryflowana', cat: 'bed', price: 980, w: 2, d: 1, colors: [WALNUT, OAK, '#a9b99a', '#ece5d8'],
    b(k, c) { k.slab(1.4, .8, .45, c, 0, .1, -.2); for (let i = 0; i < 20; i++) k.cyl(.02, .02, .74, c, -.66 + i * .07, .5, .03, 6); legs4(k, 1.3, .4, .1, BLACK, .015); k.lathe([[0, 0], [.08, 0], [.1, .15], [.04, .3], [0, .3]], '#ece5d8', .4, .9, -.2); } },
  { id: 'mirrorArch', name: 'Lustro łukowe stojące', cat: 'bed', price: 450, w: 1, d: 1, colors: [BRASS, BLACK, OAK], acts: ['mirror'],
    b(k, c) { k.slab(.6, 1.4, .04, c, 0, 0, -.35); k.cyl(.3, .3, .04, c, 0, 1.4, -.35, 24, Math.PI / 2); k.box(.54, 1.36, .01, '#dfe9ee', 0, .72, -.32, 0, 0, 0, MATS.metal); k.cyl(.27, .27, .01, '#dfe9ee', 0, 1.4, -.32, 24, Math.PI / 2, 0, 0, MATS.metal); } },

  // ---------- KUCHNIA ----------
  { id: 'fridgeRetro', name: 'Lodówka retro', cat: 'kitchen', price: 1800, w: 1, d: 1, colors: ['#f3e3a0', '#a8e0c8', '#f0c4cc', '#c8102e', '#f3f1ec', '#1b1b1b', '#8fb4e3'], acts: ['snack', 'cook', 'feedCats'],
    b(k, c) { k.rbox(.7, 1.8, .68, .1, c, 0, 0, -.1); k.box(.66, .01, .02, '#9a9a9a', 0, 1.25, .25); k.slab(.04, .3, .04, CHROME, .27, 1.35, .26, 0, MATS.metal); k.slab(.04, .3, .04, CHROME, .27, .8, .26, 0, MATS.metal); } },
  { id: 'counter', name: 'Blat kuchenny', cat: 'kitchen', price: 450, w: 1, d: 1, colors: ['#a9b99a', '#1f2a44', WHITE, WALNUT, '#c0643f'], acts: ['prep'],
    b(k, c) { k.slab(1, .86, .62, c, 0, .06, -.18); k.slab(1, .06, .65, '#e3d3bb', 0, .88, -.17); k.slab(.3, .02, .02, BRASS, 0, .7, .14, 0, MATS.metal); k.slab(1, .06, .55, '#222', 0, 0, -.18); } },
  { id: 'stove', name: 'Kuchenka z piekarnikiem', cat: 'kitchen', price: 1200, w: 1, d: 1, colors: [BLACK, WHITE, '#a9b99a'], acts: ['cook'],
    b(k, c) { k.slab(1, .86, .62, c, 0, .06, -.18); k.slab(1, .05, .65, '#1a1a1a', 0, .88, -.17); for (const [x, z] of [[-.25, -.3], [.25, -.3], [-.25, -.02], [.25, -.02]]) k.torus(.09, .01, '#666', x, .935, z, Math.PI / 2); k.box(.7, .4, .01, '#222', 0, .45, .14); k.slab(.6, .02, .03, CHROME, 0, .7, .16, 0, MATS.metal); } },
  { id: 'sink', name: 'Zlew z baterią', cat: 'kitchen', price: 600, w: 1, d: 1, colors: ['#a9b99a', '#1f2a44', WHITE, WALNUT], acts: ['dishes', 'drink'],
    b(k, c) { k.slab(1, .86, .62, c, 0, .06, -.18); k.slab(1, .06, .65, '#e3d3bb', 0, .88, -.17); k.box(.55, .02, .4, '#9aa', 0, .9, -.17, 0, 0, 0, MATS.metal); k.cyl(.015, .015, .35, BRASS, 0, 1.08, -.4, 8, 0, 0, 0, MATS.metal); k.torus(.08, .012, BRASS, 0, 1.25, -.33, 0, Math.PI / 2, 0, Math.PI, MATS.metal); } },
  { id: 'island', name: 'Wyspa kuchenna z trawertynu', cat: 'kitchen', price: 1900, w: 2, d: 1, colors: ['#a9b99a', WALNUT, '#1f2a44', WHITE], acts: ['prep'],
    b(k, c) { k.slab(1.8, .86, .7, c, 0, .06, 0); for (let i = 0; i < 22; i++) k.cyl(.02, .02, .8, c, -.84 + i * .08, .46, .36, 6); k.slab(1.9, .07, .85, '#e3d3bb', 0, .9, 0); } },
  { id: 'coffeeMachine', name: 'Ekspres do kawy', cat: 'kitchen', price: 650, w: 1, d: 1, colors: [CHROME, BLACK, '#f3e3a0'], acts: ['coffee'],
    b(k, c) { k.slab(.8, .9, .6, '#3a3a3a', 0, 0, -.18); k.slab(.8, .05, .6, '#e3d3bb', 0, .9, -.18); k.slab(.32, .38, .3, c, 0, .95, -.25, 0, MATS.metal); k.cyl(.04, .035, .07, WHITE, 0, .99, -.07); } },
  { id: 'microwave', name: 'Mikrofalówka retro', cat: 'kitchen', price: 300, w: 1, d: 1, colors: ['#f3e3a0', '#a8e0c8', WHITE], acts: ['snack'],
    b(k, c) { k.slab(.8, .9, .6, '#3a3a3a', 0, 0, -.18); k.slab(.8, .05, .6, '#e3d3bb', 0, .9, -.18); k.rbox(.5, .3, .35, .05, c, 0, .95, -.2); k.box(.28, .2, .01, '#223', -.05, 1.1, -.02); } },

  // ---------- ŁAZIENKA ----------
  { id: 'toilet', name: 'Toaleta podwieszana', cat: 'bath', price: 400, w: 1, d: 1, colors: [WHITE, BLACK], acts: ['toilet'],
    b(k, c) { k.slab(.4, .8, .15, '#ddd', 0, 0, -.38); k.lathe([[0, 0], [.18, 0], [.2, .1], [.19, .2], [0, .2]], c, 0, .22, -.08); k.cyl(.2, .2, .03, c, 0, .43, -.08, 20); } },
  { id: 'shower', name: 'Prysznic walk-in', cat: 'bath', price: 1300, w: 1, d: 1, colors: ['#3f7a5c', WHITE, '#1b1b1b'], acts: ['shower'], walk: false,
    b(k, c) { k.slab(.95, .05, .95, c, 0, 0, 0); k.box(.02, 2, .95, '#bfe3ff', -.47, 1, 0, 0, 0, 0, MATS.glass); k.slab(.95, 2.05, .04, c, 0, 0, -.46); k.cyl(.12, .12, .02, BRASS, 0, 2, -.3, 16, 0, 0, 0, MATS.metal); k.cyl(.012, .012, .4, BRASS, 0, 2, -.43, 8, Math.PI / 2, 0, 0, MATS.metal); } },
  { id: 'bathtub', name: 'Wanna wolnostojąca', cat: 'bath', price: 2100, w: 2, d: 1, colors: [WHITE, '#1b1b1b', '#a9b99a', '#f0c4cc'], acts: ['bath'],
    b(k, c) { k.rbox(1.7, .6, .8, .38, c, 0, 0, 0); k.rbox(1.5, .05, .6, .28, '#bfe3ff', 0, .52, 0, 0, MATS.glass); k.cyl(.015, .015, .9, BRASS, .9, .45, 0, 8, 0, 0, 0, MATS.metal); } },
  { id: 'vanity', name: 'Umywalka z lustrem', cat: 'bath', price: 700, w: 1, d: 1, colors: [WALNUT, OAK, WHITE, '#a9b99a'], acts: ['washHands', 'mirror'],
    b(k, c) { k.slab(.8, .5, .45, c, 0, .35, -.25); k.lathe([[0, 0], [.2, 0], [.22, .12], [0, .12]], WHITE, 0, .85, -.22); k.cyl(.25, .25, .02, '#dfe9ee', 0, 1.5, -.47, 24, Math.PI / 2, 0, 0, MATS.metal); k.torus(.25, .015, BRASS, 0, 1.5, -.46, 0, 0, 0, Math.PI * 2, MATS.metal); } },

  // ---------- ELEKTRONIKA ----------
  { id: 'tv', name: 'Telewizor OLED na szafce RTV', cat: 'tech', price: 2500, w: 2, d: 1, colors: [WALNUT, OAK, WHITE, BLACK], acts: ['watchTV', 'gameConsole'],
    b(k, c) { k.slab(1.8, .45, .42, c, 0, .08, -.25); legs4(k, 1.7, .35, .08, BLACK, .015); k.slab(1.3, .76, .04, '#0b0b0d', 0, .6, -.36); }, extra(g) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .7), new THREE.MeshBasicMaterial({ map: screenTex('tv') })); m.position.set(0, .98, -.335); g.add(m); } },
  { id: 'pcDesk', name: 'Stanowisko z komputerem', cat: 'tech', price: 3200, w: 2, d: 1, colors: [WHITE, BLACK, OAK, WALNUT], acts: ['workHome', 'playGames', 'freelance', 'browse', 'learnCode'],
    b(k, c) { k.slab(1.5, .04, .7, c, 0, .72, -.05); for (const s of [1, -1]) k.slab(.05, .72, .6, BLACK, .7 * s, 0, -.05); k.slab(.7, .42, .03, '#0b0b0d', 0, .9, -.3); k.slab(.08, .18, .08, '#222', 0, .76, -.3); k.slab(.45, .02, .15, '#2a2a2a', 0, .76, .05); k.slab(.2, .45, .45, '#1a1a1a', .55, .76, -.15); } ,
    extra(g) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.64, .36), new THREE.MeshBasicMaterial({ map: screenTex('code') })); m.position.set(0, 1.12, -.284); g.add(m); } },
  { id: 'officeDesk', name: 'Biurko biurowe z laptopem', cat: 'tech', price: 1500, w: 2, d: 1, colors: [WHITE, OAK], acts: ['work'], town: true,
    b(k, c) { k.slab(1.4, .04, .7, c, 0, .72, -.05); for (const s of [1, -1]) k.slab(.05, .72, .6, '#444', .65 * s, 0, -.05); k.slab(.56, .34, .03, '#111', 0, .92, -.32); k.slab(.06, .16, .06, '#333', 0, .76, -.32); k.slab(.34, .015, .24, '#c4c7cc', -.35, .76, .02, 0, MATS.metal); },
    extra(g) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.52, .3), new THREE.MeshBasicMaterial({ map: screenTex('code') })); m.position.set(0, 1.09, -.302); g.add(m); } },
  { id: 'turntable', name: 'Gramofon z głośnikami', cat: 'tech', price: 900, w: 1, d: 1, colors: [WALNUT, OAK, WHITE], acts: ['music', 'dance'],
    b(k, c) { k.slab(.8, .55, .4, c, 0, .1, -.25); legs4(k, .7, .3, .1, BLACK, .015); k.slab(.45, .1, .35, c, 0, .65, -.25); k.cyl(.15, .15, .01, '#111', 0, .76, -.25, 24); k.slab(.12, .3, .12, '#222', .3, .65, -.25); k.slab(.12, .3, .12, '#222', -.3, .65, -.25); } },
  { id: 'speaker', name: 'Inteligentny głośnik', cat: 'tech', price: 350, w: 1, d: 1, colors: ['#ece5d8', BLACK, '#a9b99a'], acts: ['music', 'dance'],
    b(k, c) { k.slab(.4, .6, .4, WALNUT, 0, 0, 0); k.cyl(.09, .09, .22, c, 0, .71, 0, 18); } },

  // ---------- DEKORACJE ----------
  { id: 'monstera', name: 'Monstera w donicy', cat: 'deco', price: 120, w: 1, d: 1, colors: ['#c0643f', '#ece5d8', BLACK, '#a9b99a'],
    b(k, c) { plant(k, 0, 0, 1.2, c); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .1 + (i % 3) * .08; k.cyl(.006, .006, .5, '#3f6b3a', Math.cos(a) * r * .5, .55, Math.sin(a) * r * .5, 5, Math.sin(a) * .4, 0, -Math.cos(a) * .4); k.sph(.16, '#2f6b3a', Math.cos(a) * r * 1.6, .75 + (i % 4) * .12, Math.sin(a) * r * 1.6, 1, .25, 1.3); } } },
  { id: 'olive', name: 'Drzewko oliwne', cat: 'deco', price: 220, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', '#3a3a3a'],
    b(k, c) { plant(k, 0, 0, 1.3, c); k.cyl(.03, .04, 1.1, '#6b5a45', 0, .9, 0, 6, 0, 0, .1); for (let i = 0; i < 14; i++) k.sph(.14, '#8a9a6a', Math.cos(i) * .2, 1.4 + (i % 5) * .1, Math.sin(i * 1.7) * .2, 1, .7, 1); } },
  { id: 'fiddle', name: 'Figowiec dziuplasty', cat: 'deco', price: 160, w: 1, d: 1, colors: ['#ece5d8', BLACK, '#c0643f'],
    b(k, c) { plant(k, 0, 0, 1.1, c); k.cyl(.025, .03, 1.2, '#6b5a45', 0, .9, 0, 6); for (let i = 0; i < 16; i++) k.sph(.09, '#2c5e34', Math.cos(i * 2.1) * .14, .7 + i * .06, Math.sin(i * 2.1) * .14, 1.1, .4, 1.4); } },
  { id: 'cactus', name: 'Kaktus kolumnowy', cat: 'deco', price: 70, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', '#f3e3a0'],
    b(k, c) { plant(k, 0, 0, .8, c); k.cyl(.07, .08, .8, '#4f7a4a', 0, .62, 0, 10); k.add(new THREE.CapsuleGeometry(.05, .22, 4, 8), '#4f7a4a', .1, .65, 0, 0, 0, .3); } },
  { id: 'pampas', name: 'Trawa pampasowa w wazonie', cat: 'deco', price: 90, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', BLACK],
    b(k, c) { k.lathe([[0, 0], [.1, 0], [.14, .2], [.06, .45], [.07, .5], [0, .5]], c, 0, 0, 0); for (let i = 0; i < 7; i++) { const a = i * .9; k.cyl(.004, .004, .7, '#c9b48a', Math.cos(a) * .08, .8, Math.sin(a) * .08, 4, Math.sin(a) * .3, 0, -Math.cos(a) * .3); k.sph(.06, '#e8dcc0', Math.cos(a) * .22, 1.15, Math.sin(a) * .22, .7, 2, .7); } } },
  { id: 'rugChecker', name: 'Dywan w szachownicę', cat: 'deco', price: 340, w: 3, d: 2, colors: ['#a9b99a', '#f3e3a0', '#c0643f', '#f0c4cc'], walk: true,
    b() {}, extra(g, c) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8), texMat(clothTex('checker', c))); m.material.map.repeat.set(2, 1.3); m.rotation.x = -Math.PI / 2; m.position.y = .015; m.receiveShadow = true; g.add(m); } },
  { id: 'rugRound', name: 'Dywan okrągły bouclé', cat: 'deco', price: 260, w: 2, d: 2, colors: ['#ece5d8', '#a9b99a', '#c0643f', '#d8c3a5'], walk: true,
    b(k, c) { k.cyl(.95, .95, .02, c, 0, .01, 0, 40); k.torus(.8, .02, '#d9d2c4', 0, .021, 0, Math.PI / 2); } },
  { id: 'rugBerber', name: 'Dywan berberyjski', cat: 'deco', price: 420, w: 3, d: 2, colors: ['#efe6d2'], walk: true,
    b(k, c) { k.slab(2.8, .02, 1.8, c, 0, 0, 0); for (let i = 0; i < 5; i++) { k.box(.4, .005, .02, '#2b2b2b', -1 + i * .5, .022, 0, 0, .8); k.box(.4, .005, .02, '#2b2b2b', -1 + i * .5, .022, 0, 0, -.8); } } },
  { id: 'rugWavy', name: 'Dywan falowany', cat: 'deco', price: 380, w: 2, d: 2, colors: ['#f3e3a0', '#a9b99a', '#b8a6d9', '#ece5d8'], walk: true,
    b(k, c) { const s = new THREE.Shape(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, r = .85 + Math.sin(a * 6) * .06; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } k.add(new THREE.ShapeGeometry(s), c, 0, .015, 0, -Math.PI / 2); } },
  { id: 'art', name: 'Obraz abstrakcyjny', cat: 'deco', price: 300, w: 1, d: 1, colors: ['0', '1', '2'], wall: true,
    b(k) { k.box(.8, 1, .04, OAK, 0, 1.55, -.47); }, extra(g, c) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.72, .92), new THREE.MeshStandardMaterial({ map: artTex(+c || 0) })); m.position.set(0, 1.55, -.447); g.add(m); } },
  { id: 'mirrorWavy', name: 'Lustro falowane', cat: 'deco', price: 380, w: 1, d: 1, colors: ['#dfe9ee'], wall: true, acts: ['mirror'],
    b(k) { const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; const r = .35 + Math.sin(a * 5) * .04; i ? s.lineTo(Math.cos(a) * r * .8, Math.sin(a) * r * 1.2) : s.moveTo(Math.cos(a) * r * .8, Math.sin(a) * r * 1.2); } k.add(new THREE.ShapeGeometry(s), '#dfe9ee', 0, 1.5, -.47, 0, 0, 0, 1, 1, 1, MATS.metal); } },
  { id: 'shelfBooks', name: 'Regał z książkami', cat: 'deco', price: 700, w: 2, d: 1, colors: [WALNUT, OAK, WHITE, BLACK], acts: ['read'],
    b(k, c) { k.slab(1.4, 1.9, .05, c, 0, 0, -.45); for (let i = 0; i < 5; i++) k.slab(1.4, .03, .35, c, 0, i * .45, -.28); for (const s of [1, -1]) k.slab(.03, 1.9, .35, c, .7 * s, 0, -.28); const bc = ['#c0643f', '#2a4d9b', '#a9b99a', '#f3e3a0', '#8e1b2e', '#ece5d8', '#1f5a3d'];
      for (let sh = 0; sh < 4; sh++) { let x = -.62; let i = sh * 7; while (x < .55) { const w = .04 + (i % 3) * .015; k.slab(w, .28 + (i % 4) * .03, .24, bc[i % 7], x, .03 + sh * .45, -.3); x += w + .005; i++; if (i % 9 === 0) x += .1; } } } },
  { id: 'vinylShelf', name: 'Półka z winylami', cat: 'deco', price: 380, w: 1, d: 1, colors: [OAK, WALNUT, WHITE],
    b(k, c) { k.slab(.9, .7, .4, c, 0, 0, -.25); for (let i = 0; i < 12; i++) k.slab(.012, .3, .3, ['#c0643f', '#111', '#2a4d9b', '#f3e3a0'][i % 4], -.35 + i * .06, .05, -.25); } },
  { id: 'vase', name: 'Wazon ceramiczny z gałązkami', cat: 'deco', price: 80, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', '#a9b99a', '#2a4d9b'],
    b(k, c) { k.lathe([[0, 0], [.12, 0], [.17, .15], [.09, .35], [.06, .4], [0, .4]], c, 0, 0, 0); for (let i = 0; i < 5; i++) k.cyl(.005, .005, .6, '#5a4632', Math.cos(i) * .05, .65, Math.sin(i) * .05, 4, Math.sin(i) * .3, 0, Math.cos(i) * .3); } },
  { id: 'catTreeArt', name: 'Kot-rzeźba ceramiczna', cat: 'deco', price: 120, w: 1, d: 1, colors: ['#1b1b1f'],
    b(k, c) { k.sph(.12, c, 0, .12, 0, 1, 1.2, 1); k.sph(.08, c, 0, .3, .02); k.sph(.06, WHITE, 0, .1, .1); k.cone(.025, .06, c, .05, .38, 0, 4); k.cone(.025, .06, c, -.05, .38, 0, 4); } },

  // ---------- OŚWIETLENIE ----------
  { id: 'lampMushroom', name: 'Lampa grzybek', cat: 'light', price: 260, w: 1, d: 1, colors: ['#f3e3a0', '#c0643f', '#ece5d8', '#a9b99a', '#f0c4cc'], light: true,
    b(k, c) { k.cyl(.12, .14, .02, c, 0, .01, 0, 16); k.cyl(.03, .04, .45, c, 0, .23, 0, 10); k.hemi(.2, c, 0, .45, 0, 1, .7, 1); k.sph(.05, '#fff6d8', 0, .46, 0, 1, 1, 1, MATS.glow); } },
  { id: 'lampArc', name: 'Lampa łukowa', cat: 'light', price: 520, w: 1, d: 1, colors: [BRASS, BLACK, CHROME], light: true,
    b(k, c) { k.cyl(.18, .18, .05, '#e3d3bb', 0, .025, -.3, 20); k.torus(.9, .015, c, .0, 1.1, -.3 + .0, 0, Math.PI / 2, 0, Math.PI * .9, MATS.metal); k.hemi(.2, c, 0, 1.95, .55, 1, .6, 1, Math.PI, MATS.metal); k.sph(.05, '#fff6d8', 0, 1.9, .55, 1, 1, 1, MATS.glow); } },
  { id: 'lampPaper', name: 'Lampa papierowa podłogowa', cat: 'light', price: 340, w: 1, d: 1, colors: ['#f6efe0'], light: true,
    b(k, c) { k.cyl(.12, .12, .02, BLACK, 0, .01, 0, 3); k.cyl(.008, .008, .7, BLACK, 0, .36, 0, 4); k.lathe([[0, 0], [.18, .03], [.25, .3], [.24, .7], [.15, .95], [0, .98]], '#fff3d6', 0, .65, 0, 20, MATS.glow); } },
  { id: 'lampTable', name: 'Lampka stołowa ceramiczna', cat: 'light', price: 180, w: 1, d: 1, colors: ['#c0643f', '#ece5d8', '#a9b99a', '#2a4d9b'], light: true,
    b(k, c) { k.slab(.4, .5, .4, WALNUT, 0, 0, 0); k.sph(.12, c, 0, .62, 0); k.cyl(.12, .18, .18, '#fff3d6', 0, .82, 0, 16, 0, 0, 0, MATS.glow); } },
  { id: 'streetLamp', name: 'Latarnia', cat: 'light', price: 200, w: 1, d: 1, colors: ['#2b2b2b'], town: true, light: true,
    b(k, c) { k.cyl(.06, .08, 3.5, c, 0, 1.75, 0, 8); k.cyl(.18, .1, .25, c, 0, 3.6, 0, 8); k.sph(.12, '#fff2c2', 0, 3.45, 0, 1, 1, 1, MATS.glow); } },

  // ---------- HOBBY ----------
  { id: 'yogaMat', name: 'Mata do jogi', cat: 'hobby', price: 90, w: 1, d: 2, colors: ['#b8a6d9', '#a9b99a', '#f0c4cc', '#a8e0c8'], acts: ['yoga'], walk: true,
    b(k, c) { k.slab(.62, .01, 1.8, c, 0, 0, 0); k.cyl(.06, .06, .62, c, 0, .07, -.9, 12, 0, 0, Math.PI / 2); } },
  { id: 'guitar', name: 'Gitara akustyczna na stojaku', cat: 'hobby', price: 600, w: 1, d: 1, colors: ['#c58b4f', '#1b1b1b', '#8e1b2e'], acts: ['playGuitar'],
    b(k, c) { k.sph(.18, c, 0, .35, 0, 1, 1.1, .3); k.sph(.14, c, 0, .6, 0, 1, 1, .3); k.cyl(.03, .03, .55, '#3a2a1e', 0, 1.0, 0, 6); k.slab(.08, .12, .03, '#3a2a1e', 0, 1.25, 0); k.cyl(.05, .05, .01, '#111', 0, .45, .055, 12, Math.PI / 2); } },
  { id: 'piano', name: 'Pianino', cat: 'hobby', price: 2800, w: 2, d: 1, colors: ['#111111', WHITE, WALNUT], acts: ['playPiano'],
    b(k, c) { k.slab(1.5, 1.2, .5, c, 0, 0, -.25); k.slab(1.5, .05, .3, c, 0, .7, .05); k.slab(1.4, .03, .16, WHITE, 0, .72, .1); for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) k.slab(.025, .02, .09, '#111', -.66 + i * .07, .75, .07); } },
  { id: 'easel', name: 'Sztaluga malarska', cat: 'hobby', price: 350, w: 1, d: 1, colors: [OAK], acts: ['paint'],
    b(k, c) { k.cyl(.02, .02, 1.7, c, -.25, .8, 0, 5, -.15, 0, .15); k.cyl(.02, .02, 1.7, c, .25, .8, 0, 5, -.15, 0, -.15); k.cyl(.02, .02, 1.6, c, 0, .75, -.25, 5, .3); k.slab(.6, .7, .03, WHITE, 0, .8, .1); } },
  { id: 'treadmill', name: 'Bieżnia', cat: 'hobby', price: 1800, w: 1, d: 2, colors: [BLACK, '#555'], acts: ['run'],
    b(k, c) { k.slab(.7, .15, 1.7, c, 0, 0, 0); k.slab(.6, .02, 1.5, '#333', 0, .15, 0); for (const s of [1, -1]) k.cyl(.02, .02, 1.2, '#888', .32 * s, .7, -.7, 6, -.2); k.slab(.7, .25, .12, '#222', 0, 1.25, -.85); } },

  // ---------- KOTY ----------
  { id: 'catTree', name: 'Drapak – kocia wieża', cat: 'cat', price: 420, w: 1, d: 1, colors: ['#ece5d8', '#a9b99a', '#8a8c90'], catSpot: 'play',
    b(k, c) { k.slab(.6, .05, .6, c, 0, 0, 0); k.cyl(.06, .06, 1.4, '#c9b48a', 0, .7, 0, 10); k.cyl(.25, .25, .06, c, .1, .7, .1, 16); k.cyl(.25, .25, .06, c, -.05, 1.4, -.05, 16); k.cyl(.18, .18, .25, c, .15, .85, .15, 16); k.sph(.05, '#f3e3a0', .2, .55, .2); } },
  { id: 'catBowls', name: 'Miski dla kotów', cat: 'cat', price: 60, w: 1, d: 1, colors: ['#ece5d8', '#f0c4cc', '#a9b99a'], catSpot: 'eat', walk: true,
    b(k, c) { k.slab(.6, .03, .3, OAK, 0, 0, 0); k.lathe([[0, 0], [.09, 0], [.11, .06], [0, .06]], c, -.15, .03, 0); k.lathe([[0, 0], [.09, 0], [.11, .06], [0, .06]], c, .15, .03, 0); k.cyl(.08, .08, .02, '#a0522d', -.15, .08, 0, 12); k.cyl(.08, .08, .02, '#9cc6ea', .15, .08, 0, 12); } },
  { id: 'catBed', name: 'Legowisko dla kota', cat: 'cat', price: 140, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', '#a9b99a', '#f0c4cc'], catSpot: 'sleep', walk: true,
    b(k, c) { k.cyl(.3, .3, .06, c, 0, .03, 0, 20); k.torus(.27, .07, c, 0, .1, 0, Math.PI / 2); } },
  { id: 'litter', name: 'Kuweta z pokrywą', cat: 'cat', price: 160, w: 1, d: 1, colors: ['#ece5d8', '#a9b99a', '#8a8c90'], acts: ['cleanLitter'], catSpot: 'litter',
    b(k, c) { k.rbox(.6, .25, .45, .08, c, 0, 0, 0); k.hemi(.3, c, 0, .25, 0, 1, .7, .75); k.cyl(.1, .1, .02, '#333', 0, .3, .21, 14, Math.PI / 2); } },

  { id: 'catTunnel', name: 'Szeleszczący tunel dla kota', cat: 'cat', price: 90, w: 1, d: 2, colors: ['#a9b99a', '#f0c4cc', '#2a4d9b', '#f3e3a0'], catSpot: 'play', acts: ['playCats'],
    b(k, c) { k.cyl(.22, .22, 1.7, c, 0, .22, 0, 18, Math.PI / 2); for (let i = 0; i < 6; i++) k.torus(.225, .012, '#ffffff', 0, .22, -.75 + i * .3); k.cyl(.17, .17, 1.72, '#2a2420', 0, .22, 0, 18, Math.PI / 2); } },
  { id: 'catWheel', name: 'Kołowrotek do biegania dla kota', cat: 'cat', price: 690, w: 1, d: 1, colors: [OAK, WHITE, '#a9b99a'], catSpot: 'play', acts: ['playCats'],
    b(k, c) { k.slab(.7, .05, .45, c, 0, 0, 0); k.torus(.42, .05, c, 0, .5, 0); k.torus(.42, .05, c, 0, .5, .3); k.cyl(.39, .39, .3, '#d9cdb8', 0, .5, .15, 24, Math.PI / 2); k.box(.05, .5, .05, c, -.3, .25, .35); k.box(.05, .5, .05, c, .3, .25, .35); } },
  { id: 'catShelves', name: 'Ścienne półki-schodki dla kota', cat: 'cat', price: 260, w: 1, d: 1, colors: [OAK, WALNUT, WHITE], catSpot: 'sleep', wall: true,
    b(k, c) { for (let i = 0; i < 4; i++) k.slab(.42, .04, .3, c, (i % 2 ? .18 : -.18), .5 + i * .38, -.32); k.cyl(.12, .12, .02, '#ece5d8', .18, 1.72, -.32, 14); } },
  { id: 'catHammock', name: 'Hamak dla kota', cat: 'cat', price: 180, w: 1, d: 1, colors: ['#ece5d8', '#c0643f', '#a9b99a'], catSpot: 'sleep',
    b(k, c) { for (const x of [-.28, .28]) for (const z of [-.2, .2]) k.cyl(.02, .02, .55, OAK, x, .27, z, 8); k.hemi(.32, c, 0, .56, 0, 1.1, .35, .8, Math.PI); } },
  { id: 'catCastle', name: 'Kartonowy zamek dla kotów', cat: 'cat', price: 120, w: 1, d: 1, colors: ['#c9a87a', '#f0c4cc', '#ece5d8'], catSpot: 'sleep',
    b(k, c) { k.slab(.6, .45, .5, c, 0, 0, 0); k.slab(.3, .3, .3, c, .12, .45, -.05); k.cone(.22, .25, '#c0643f', .12, .88, -.05, 4); k.cyl(.1, .1, .02, '#3a2a1e', 0, .18, .25, 16, Math.PI / 2); k.cyl(.06, .06, .02, '#3a2a1e', .12, .6, .1, 12, Math.PI / 2); } },
  { id: 'catFountain', name: 'Poidełko-fontanna', cat: 'cat', price: 150, w: 1, d: 1, colors: ['#ece5d8', '#a8e0c8', '#f0c4cc'], catSpot: 'play', walk: true,
    b(k, c) { k.lathe([[0, 0], [.18, 0], [.2, .12], [0, .12]], c, 0, 0, 0); k.cyl(.16, .16, .02, '#9cc6ea', 0, .12, 0, 18); k.cyl(.03, .03, .1, '#9cc6ea', 0, .16, 0, 8); } },
  { id: 'scratcher', name: 'Drapak kartonowy „fala”', cat: 'cat', price: 70, w: 1, d: 1, colors: ['#c9a87a', '#a9b99a'], catSpot: 'play', walk: true,
    b(k, c) { for (let i = 0; i < 8; i++) k.slab(.08, .1 + Math.sin(i / 7 * Math.PI) * .12, .35, c, -.28 + i * .08, 0, 0); } },
  { id: 'toyPile', name: 'Kosz kocich zabawek (myszki, piłeczki, piórka)', cat: 'cat', price: 80, w: 1, d: 1, colors: ['#c9a87a', '#ece5d8'], catSpot: 'play', walk: true, acts: ['playCats'],
    b(k, c) { k.cyl(.2, .17, .2, c, 0, .1, 0, 14); k.sph(.05, '#c8102e', -.05, .22, 0); k.sph(.045, '#f3e3a0', .06, .23, .04); k.sph(.04, '#2a4d9b', .02, .24, -.07); k.cone(.02, .25, '#e05a7a', .0, .35, .0, 6); k.sph(.05, '#8a8c90', .3, .03, .2, 1.4, .8, .9); k.sph(.03, '#e8a0a8', .36, .05, .2); } },
  { id: 'catGrass', name: 'Kocia trawa w doniczce', cat: 'cat', price: 30, w: 1, d: 1, colors: ['#ece5d8', '#c0643f'], catSpot: 'play', walk: true,
    b(k, c) { k.cyl(.12, .1, .14, c, 0, .07, 0, 12); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.box(.012, .22, .012, '#6fae3a', Math.cos(a) * .06, .25, Math.sin(a) * .06, Math.sin(a) * .25, 0, Math.cos(a) * .25); } } },
  { id: 'laserToy', name: 'Automatyczna zabawka laserowa', cat: 'cat', price: 110, w: 1, d: 1, colors: [WHITE, BLACK], catSpot: 'play', walk: true, acts: ['playCats'],
    b(k, c) { k.cyl(.1, .12, .1, c, 0, .05, 0, 16); k.sph(.07, '#1d1d1f', 0, .12, 0); k.sph(.012, '#ff2a2a', 0, .15, .06); } },
  { id: 'catSofa', name: 'Mini sofa welurowa dla kota', cat: 'cat', price: 240, w: 1, d: 1, colors: ['#f0c4cc', '#a9b99a', '#f3e3a0', '#2a4d9b'], catSpot: 'sleep',
    b(k, c) { k.rbox(.62, .18, .45, .06, c, 0, .06, 0); k.rbox(.62, .3, .1, .05, c, 0, .06, -.18); k.rbox(.1, .22, .45, .04, c, -.28, .06, 0); k.rbox(.1, .22, .45, .04, c, .28, .06, 0); for (const x of [-.25, .25]) for (const z of [-.18, .18]) k.cyl(.02, .015, .06, OAK, x, .03, z, 6); } },
  { id: 'catStatue', name: 'Pomnik Kota – Kocia Kraina', cat: 'cat', price: 2500, w: 2, d: 2, colors: ['#c9a24a', '#9aa0a6'], town: true,
    b(k, c) { k.slab(1.6, .5, 1.6, '#d8d2c4', 0, 0, 0); k.sph(.45, c, 0, .95, 0, 1, 1.1, 1.3); k.sph(.3, c, 0, 1.6, .3); k.cone(.11, .25, c, .16, 1.88, .3, 4); k.cone(.11, .25, c, -.16, 1.88, .3, 4); k.torus(.35, .07, c, .35, .7, -.4, Math.PI / 2, 0, 0, Math.PI); } },
  // ---------- PREMIUM: fotorealistyczne modele 3D (Poly Haven, CC0) ----------
  { id: 'phLounge', name: 'Fotel mid-century obrotowy, skóra koniakowa', cat: 'premium', price: 2900, w: 1, d: 1, model: 'mid_century_lounge_chair', acts: ['sit', 'read'], seat: .45 },
  { id: 'phArmLeather', name: 'Fotel skórzany na dębowej ramie', cat: 'premium', price: 2100, w: 1, d: 1, model: 'modern_arm_chair_01', acts: ['sit', 'watch'], seat: .45 },
  { id: 'phOttoman', name: 'Puf skórzany pikowany', cat: 'premium', price: 690, w: 1, d: 1, model: 'Ottoman_01', acts: ['sit'], seat: .42 },
  { id: 'phCoffeeConcrete', name: 'Stolik kawowy beton + dąb', cat: 'premium', price: 1250, w: 2, d: 1, model: 'modern_coffee_table_01' },
  { id: 'phCoffeeMarble', name: 'Stolik marmurowy na chromowanych nogach', cat: 'premium', price: 980, w: 1, d: 1, model: 'coffee_table_round_01' },
  { id: 'phSideOak', name: 'Stolik boczny dębowy z półką', cat: 'premium', price: 420, w: 1, d: 1, model: 'side_table_01' },
  { id: 'phDiningChair', name: 'Krzesło pikowane, skóra', cat: 'premium', price: 640, w: 1, d: 1, model: 'dining_chair_02', acts: ['sit'], seat: .48 },
  { id: 'phPlant', name: 'Alokazja w terakotowej donicy', cat: 'premium', price: 190, w: 1, d: 1, model: 'potted_plant_02' },
  { id: 'phAloe', name: 'Aloes w betonowej donicy', cat: 'premium', price: 90, w: 1, d: 1, model: 'potted_plant_04' },
  { id: 'phLampArm', name: 'Lampa kreślarska pomarańczowa', cat: 'premium', price: 380, w: 1, d: 1, model: 'desk_lamp_arm_01', light: true, mmax: 1.6 },
  { id: 'phRetroTV', name: 'Telewizor retro z lat 80.', cat: 'premium', price: 890, w: 1, d: 1, model: 'television_02', acts: ['watchTV', 'gameConsole'] },
  { id: 'phShelfSteel', name: 'Regał industrialny stal + dąb', cat: 'premium', price: 760, w: 1, d: 1, model: 'steel_frame_shelves_01', acts: ['read'] },
  { id: 'phCubeShelf', name: 'Regał kubiki z koszami', cat: 'premium', price: 840, w: 1, d: 1, model: 'wooden_display_shelves_01', acts: ['read'] },
  { id: 'phMediaCab', name: 'Komoda ryflowana orzech (mid-century)', cat: 'premium', price: 1890, w: 2, d: 1, model: 'modern_wooden_cabinet', acts: ['dress'] },
  { id: 'phDrawer', name: 'Regał-komoda w stylu loft', cat: 'premium', price: 990, w: 1, d: 1, model: 'drawer_cabinet', acts: ['dress'] },
  { id: 'phVase', name: 'Wazon ceramiczny biały', cat: 'premium', price: 120, w: 1, d: 1, model: 'ceramic_vase_01', mmax: 2 },
  { id: 'phUkulele', name: 'Ukulele', cat: 'premium', price: 350, w: 1, d: 1, model: 'Ukulele_01', acts: ['playGuitar'], mmax: 1.3 },
  { id: 'phMirror', name: 'Lustro łukowe w złotej ramie', cat: 'premium', price: 740, w: 1, d: 1, model: 'ornate_mirror_01', acts: ['mirror'], wall: true, mmax: 1.2 },
  // ---------- DZIECKO ----------
  { id: 'crib', name: 'Łóżeczko dziecięce', cat: 'kids', price: 650, w: 1, d: 2, colors: [WHITE, OAK, '#a9b99a', '#f0c4cc'], acts: ['babyCare'],
    b(k, c) { k.slab(.75, .05, 1.3, c, 0, .35, 0); for (let i = 0; i < 9; i++) { k.cyl(.012, .012, .5, c, .36, .6, -.6 + i * .15, 5); k.cyl(.012, .012, .5, c, -.36, .6, -.6 + i * .15, 5); } k.slab(.75, .04, .04, c, 0, .85, .63); k.slab(.75, .04, .04, c, 0, .85, -.63); k.slab(.75, .04, 1.3, c, 0, .85, 0); legs4(k, .7, 1.25, .35, c, .025, .03); k.box(.7, .08, 1.25, '#fff', 0, .42, 0); } },
  { id: 'toyBox', name: 'Skrzynia z zabawkami', cat: 'kids', price: 150, w: 1, d: 1, colors: ['#f3e3a0', '#a8e0c8', '#f0c4cc'],
    b(k, c) { k.rbox(.6, .4, .4, .05, c, 0, 0, 0); k.sph(.08, '#c8102e', -.1, .45, 0); k.slab(.12, .12, .12, '#2a4d9b', .12, .4, 0); } },
];
export const FURN = Object.fromEntries(FURNITURE.map(f => [f.id, f]));

// Budowanie modelu mebla
const fcache = new Map();
const gltfL = new GLTFLoader(); const mcache = new Map();
export function loadModel(name) {
  if (!mcache.has(name)) mcache.set(name, gltfL.loadAsync(`assets/ph/${name}/${name}_1k.gltf`).then(g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.shared = true; } });
    return g.scene;
  }).catch(e => { console.warn('model', name, e); return null; }));
  return mcache.get(name);
}
function modelFurniture(def) {
  const g = new THREE.Group();
  const k = new Kit(); k.rbox(def.w * .8, .5, def.d * .8, .08, '#d8d2c4', 0, 0, def.wall ? -.4 : 0); const ph = k.build(); g.add(ph); // placeholder
  loadModel(def.model).then(sc => {
    if (!sc) return;
    const m = sc.clone(); m.rotation.y = def.mrot || 0; m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
    let sc2 = Math.min(def.w * .94 / size.x, def.d * .94 / (def.wall ? size.z * 4 : size.z), def.mmax ?? 1.15);
    m.scale.setScalar(sc2); m.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(m), c2 = b2.getCenter(new THREE.Vector3());
    m.position.set(-c2.x, -b2.min.y + (def.wall ? 1.0 : 0), def.wall ? -.5 - b2.min.z + .01 : -c2.z);
    const ent = g.userData.ent;
    g.remove(ph); ph.traverse(o => o.geometry?.dispose?.());
    m.traverse(o => { o.userData.ent = ent; if (o.isMesh) o.userData.shared = true; });
    g.add(m);
  });
  return g;
}
export function buildFurniture(id, color) {
  const def = FURN[id];
  if (def.model) { const g = modelFurniture(def); if (def.light) g.userData.light = true; return g; }
  const c = color ?? def.colors?.[0] ?? '#999';
  const k = new Kit();
  def.b(k, c);
  const g = k.groups.size ? k.build() : new THREE.Group();
  if (def.extra) def.extra(g, c);
  if (def.light) g.userData.light = true;
  return g;
}
