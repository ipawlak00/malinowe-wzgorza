// Postacie: modele Quaternius Universal Base Characters (CC0) + Universal Animation Library (CC0)
// Ubrania malowane shaderem (kolory + wzory z kreatora) z lekkim "napompowaniem" materiału.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { PANTS_COLORS, SHOES } from './data.js';

const BASE = 'assets/chars/';
const TPL = { f: null, m: null };
const HAIR = {};      // name -> gltf
const CLIPS = {};     // name -> AnimationClip
const HAIR_FILES = ['Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale', 'Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard'];

export async function loadAvatars(progress = () => { }) {
  const L = new GLTFLoader();
  const jobs = [
    ['f', BASE + 'Superhero_Female_FullBody.gltf'], ['m', BASE + 'Superhero_Male_FullBody.gltf'],
    ...HAIR_FILES.map(h => ['hair:' + h, BASE + 'hair/' + h + '.gltf']),
    ['anim', BASE + 'anim1.glb'], ['anim', BASE + 'anim2.glb'],
  ];
  let done = 0;
  await Promise.all(jobs.map(async ([k, url]) => {
    const g = await L.loadAsync(url);
    if (k === 'f' || k === 'm') TPL[k] = prepTemplate(g, k);
    else if (k.startsWith('hair:')) HAIR[k.slice(5)] = g;
    else for (const c of g.animations) CLIPS[c.name] = c;
    progress(++done / jobs.length);
  }));
}
export const avatarsReady = () => !!(TPL.f && TPL.m);

// ---------- przygotowanie szablonu ----------
function prepTemplate(g, gender) {
  const scene = g.scene; scene.updateMatrixWorld(true);
  let body, eyes, brows;
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const mn = o.material?.name || ''; if (/Superhero/i.test(mn)) body = o; else if (/Eye/i.test(mn)) eyes = o; else if (/Hair/i.test(mn)) brows = o;
  });
  const bone = n => { const b = scene.getObjectByName(n); return b.getWorldPosition(new THREE.Vector3()); };
  const B = {
    pelvis: bone('pelvis'), spine1: bone('spine_01'), spine3: bone('spine_03'), neck: bone('neck_01'), head: bone('Head'),
    upper: bone('upperarm_l'), hand: bone('hand_l'), thigh: bone('thigh_l'), calf: bone('calf_l'), foot: bone('foot_l'), ball: bone('ball_l'),
  };
  const eb = new THREE.Box3().setFromObject(eyes);
  const height = new THREE.Box3().setFromObject(body).max.y;
  return { scene, bodyName: body.name, eyesName: eyes.name, browsName: brows?.name, B, eyeBox: eb, height, gender, hairGeo: {} };
}

// geometria włosów przemapowana na kolejność kości ciała
function hairGeometry(tpl, name, skeleton) {
  if (tpl.hairGeo[name]) return tpl.hairGeo[name];
  const g = HAIR[name]; let src;
  g.scene.traverse(o => { if (o.isSkinnedMesh && !src) src = o; });
  const geo = src.geometry.clone();
  const map = src.skeleton.bones.map(b => Math.max(0, skeleton.bones.findIndex(x => x.name === b.name)));
  const si = geo.attributes.skinIndex;
  for (let i = 0; i < si.count; i++) for (let c = 0; c < 4; c++) si.setComponent(i, c, map[si.getComponent(i, c)]);
  const out = { geo, mat: src.material };
  tpl.hairGeo[name] = out; return out;
}

const HAIR_MAP = {
  long: 'Hair_Long', waves: 'Hair_Long', curtain: 'Hair_Long', braid: 'Hair_Long', mullet: 'Hair_Long',
  pony: 'Hair_Buns', bun: 'Hair_Buns', manbun: 'Hair_Buns',
  bob: 'Hair_SimpleParted', short: 'Hair_SimpleParted', quiff: 'Hair_SimpleParted', curly: 'Hair_SimpleParted',
  pixie: 'Hair_BuzzedFemale', buzz: 'Hair_Buzzed',
};

// ---------- parametry stroju ----------
const SHIRT = { // sleeve (0-1 wzdłuż ręki), top: 'crew'|'golf'|'v', bot: przesunięcie od miednicy (m), inflate (m), pat
  golf: [1.04, 'golf', -.06, .007, 0], oversize: [1.0, 'crew', -.13, .02, 0], slim: [1.02, 'v', -.07, .005, 0],
  flanela: [1.02, 'v', -.11, .014, 2], paski: [1.02, 'crew', -.08, .007, 1], tshirt: [.36, 'crew', -.07, .007, 0],
  sweter: [1.04, 'crew', -.09, .02, 4], bluza: [1.04, 'crew', -.11, .024, 0], crop: [.36, 'crew', .2, .006, 0],
};
const PANTS = { // bot: 'ankle'|'shorts'|'capri'|'skirt', flare (m przy kostce), knee bulge, inflate
  wide: ['ankle', .06, 0, .01], baggy: ['ankle', .035, .02, .02], straight: ['ankle', .012, 0, .008], mom: ['capri2', .0, .01, .01],
  skinny: ['ankle', 0, 0, .003], flare: ['ankle', .055, 0, .004], balloon: ['ankle', -.01, .045, .015], cargo: ['ankle', .015, .015, .014],
  suit: ['ankle', .03, 0, .008], linen: ['ankle', .045, 0, .01], capri: ['capri', 0, 0, .006], joggers: ['ankle', -.008, .01, .012],
  leggings: ['ankle', 0, 0, .002], leather: ['ankle', .008, 0, .005], shorts: ['shorts', .02, 0, .01], midi: ['skirt', 0, 0, .004], mini: ['skirt', 0, 0, .004],
};
const lin = hex => new THREE.Color(hex);
const SKIN_REF = new THREE.Color('#c98a66');
const HAIR_REF = .42;

const VERT_HEAD = /* glsl */`
uniform float uShirtTop, uShirtBot, uSleeve, uPantsTop, uPantsBot, uShoeTop, uArmX0, uArmX1, uArmY, uNeckY, uHeadY, uFootX;
uniform float uInfShirt, uInfPants, uFlare, uKnee, uKneeY, uAnkleY, uBelly, uBellyY, uSkirt, uVneck;
varying vec3 vRest;
int clothRegion(vec3 p) {
  float ax = abs(p.x);
  if (ax > uArmX0 && p.y > uArmY) { // ręka (poza T)
    float t = (ax - uArmX0) / (uArmX1 - uArmX0);
    if (t < uSleeve) return 1; return 0;
  }
  if (p.y > uHeadY) return 0;
  float top = uShirtTop;
  if (uVneck > .5 && p.z > 0.0) top -= max(0.0, 0.07 - ax * 1.4);
  if (p.y < top && p.y > uShirtBot) return 1;
  if (p.y <= uShirtBot && p.y > uPantsTop) return 0;
  if (p.y <= uPantsTop && p.y > uPantsBot) return 2;
  if (p.y < uShoeTop) return 3;
  return 0;
}
`;
const FRAG_HEAD = /* glsl */`
uniform vec3 uSkinMul, uSkinC, uShirtC, uShirtC2, uPantsC, uPantsC2, uShoeC, uShoeStripe, uSoleC, uLipC;
uniform float uShirtPat, uPantsPat, uShoePat, uLipA, uPantsRough, uSoleY, uFootX;
uniform float uShirtTop, uShirtBot, uSleeve, uPantsTop, uPantsBot, uShoeTop, uArmX0, uArmX1, uArmY, uNeckY, uHeadY, uVneck;
varying vec3 vRest;
float hsh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 clothPat(vec3 c1, vec3 c2, float t, vec3 p) {
  if (t < .5) return c1;
  if (t < 1.5) return mix(c1, c2, step(.5, fract(p.y * 24.)));
  if (t < 2.5) { float a = step(.6, fract(p.y * 8.5)), b = step(.6, fract((p.x + p.z) * 8.5));
    float th = max(step(.93, fract(p.y * 25.5)), step(.93, fract((p.x + p.z) * 25.5)));
    vec3 c = mix(c1, mix(c1, c2, .75), clamp(a * .7 + b * .7, 0., 1.)); return mix(c, c * .45, th * .6); }
  if (t < 3.5) { float n = hsh(floor(p * 700.)); float tw = sin((p.x + p.y + p.z) * 1100.) * .5 + .5; return c1 * (.8 + .2 * n) * (.9 + .1 * tw); }
  if (t < 4.5) return c1 * (.8 + .2 * abs(sin(p.x * 240. + p.z * 240. + sin(p.y * 90.) * 2.)));
  if (t < 5.5) { float k = floor(p.x * 48.) + floor(p.y * 48.) + floor(p.z * 48.); return mod(k, 2.) < 1. ? c1 : c2; }
  if (t < 6.5) return .55 + .45 * cos(6.283 * (p.z * 3.5 + p.y * 4. + vec3(0., .33, .67)));
  if (t < 7.5) return mix(c1, c2, step(.92, fract((p.x + p.z) * 55.)));
  float k = floor((p.x + p.z) * 70.) + floor(p.y * 70.); return mod(k, 2.) < 1. ? c1 : mix(c1, c2, .65);
}
int clothRegion(vec3 p) {
  float ax = abs(p.x);
  if (ax > uArmX0 && p.y > uArmY) { float t = (ax - uArmX0) / (uArmX1 - uArmX0); if (t < uSleeve) return 1; return 0; }
  if (p.y > uHeadY) return 0;
  float top = uShirtTop;
  if (uVneck > .5 && p.z > 0.0) top -= max(0.0, 0.07 - ax * 1.4);
  if (p.y < top && p.y > uShirtBot) return 1;
  if (p.y <= uShirtBot && p.y > uPantsTop) return 0;
  if (p.y <= uPantsTop && p.y > uPantsBot) return 2;
  if (p.y < uShoeTop) return 3;
  return 0;
}
`;

function makeBodyMaterial(src) {
  const m = src.clone();
  m.color.set('#ffffff');
  const u = {
    uSkinMul: { value: new THREE.Color(1, 1, 1) }, uSkinC: { value: new THREE.Color(1, 1, 1) }, uShirtC: { value: new THREE.Color() }, uShirtC2: { value: new THREE.Color() },
    uPantsC: { value: new THREE.Color() }, uPantsC2: { value: new THREE.Color() }, uShoeC: { value: new THREE.Color() },
    uShoeStripe: { value: new THREE.Color() }, uSoleC: { value: new THREE.Color() }, uLipC: { value: new THREE.Color() },
    uShirtPat: { value: 0 }, uPantsPat: { value: 0 }, uShoePat: { value: 0 }, uLipA: { value: 0 }, uPantsRough: { value: .85 },
    uShirtTop: { value: 1.45 }, uShirtBot: { value: .9 }, uSleeve: { value: 1 }, uPantsTop: { value: 1 }, uPantsBot: { value: .1 },
    uShoeTop: { value: .11 }, uSoleY: { value: .03 }, uArmX0: { value: .16 }, uArmX1: { value: .64 }, uArmY: { value: 1.25 },
    uNeckY: { value: 1.48 }, uHeadY: { value: 1.56 }, uFootX: { value: .11 }, uVneck: { value: 0 },
    uInfShirt: { value: .006 }, uInfPants: { value: .006 }, uFlare: { value: 0 }, uKnee: { value: 0 }, uKneeY: { value: .53 },
    uAnkleY: { value: .07 }, uBelly: { value: 0 }, uBellyY: { value: 1.08 }, uSkirt: { value: 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      vec3 transformed = vec3(position);
      vRest = position;
      int cr = clothRegion(position);
      float inf = 0.0;
      if (cr == 1) inf = uInfShirt;
      else if (cr == 2) {
        float legT = clamp((uKneeY - position.y) / max(.01, uKneeY - uAnkleY), 0.0, 1.0);
        float kneeB = exp(-pow((position.y - uKneeY) / .14, 2.0));
        inf = uInfPants + uFlare * legT * legT + uKnee * kneeB;
        if (position.y < uKneeY && uFlare > 0.0) transformed.x += sign(position.x) * uFlare * legT * .25;
      }
      else if (cr == 3) inf = .006;
      float bz = smoothstep(-0.03, 0.08, position.z) * exp(-(position.x * position.x) / .018 - pow(position.y - uBellyY, 2.0) / .02);
      transformed.z += uBelly * bz;
      transformed.y += uBelly * bz * .15;
    `);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
      #include <map_fragment>
      int cr = clothRegion(vRest);
      float clothMask = 0.0;
      if (cr != 0) discard;
      if (cr == 0) {
        float sL = dot(diffuseColor.rgb, vec3(.299, .587, .114));
        diffuseColor.rgb = mix(uSkinC * (sL / .3), diffuseColor.rgb * uSkinMul, .25);
        #ifdef USE_MAP
        vec2 lu = (vMapUv - vec2(.184, .265)) / vec2(.05, .024);
        float lm = (1.0 - smoothstep(.55, 1.0, dot(lu, lu))) * uLipA;
        diffuseColor.rgb = mix(diffuseColor.rgb, uLipC * (.75 + .5 * sampledDiffuseColor.r), lm * .85);
        #endif
      } else if (cr == 1) { diffuseColor.rgb = clothPat(uShirtC, uShirtC2, uShirtPat, vRest); clothMask = 1.0; }
      else if (cr == 2) { diffuseColor.rgb = clothPat(uPantsC, uPantsC2, uPantsPat, vRest); clothMask = uPantsRough; }
      else {
        vec3 c = clothPat(uShoeC, uShoeStripe, uShoePat, vRest);
        float side = abs(abs(vRest.x) - uFootX);
        float t = clamp((vRest.z + .12) / .27, 0., 1.);
        float cy = mix(uShoeTop * .82, uSoleY + .018, t);
        if (side > .03 && abs(vRest.y - cy) < .011 && t > .12 && t < .8) c = uShoeStripe;
        if (vRest.y < uSoleY) c = uSoleC;
        if (vRest.y < uSoleY * .35) c = vec3(.06);
        diffuseColor.rgb = c; clothMask = .9;
      }
      `)
      .replace('#include <normal_fragment_maps>', 'if (cr == 0) {\n#include <normal_fragment_maps>\n}')
      .replace('#include <roughnessmap_fragment>', /* glsl */`
      #include <roughnessmap_fragment>
      if (clothMask > 0.0) roughnessFactor = clothMask;
      `);
  };
  m.customProgramCacheKey = () => 'mw-body-v3';
  return m;
}

function shirtColors(look) {
  const st = SHIRT[look.shirtStyle] || SHIRT.golf;
  const c = new THREE.Color(look.shirt);
  let c2 = c.clone().multiplyScalar(.35);
  if (look.shirtStyle === 'paski') c2 = new THREE.Color('#f4f1e8');
  if (look.shirtStyle === 'flanela') c2 = new THREE.Color('#151515');
  return { st, c, c2 };
}

function applyLook(h) {
  const look = h.look, tpl = h.tpl, B = tpl.B, u = h.mat.userData.u;
  const skin = lin(look.skin || '#efcdb6');
  u.uSkinMul.value.setRGB(skin.r / SKIN_REF.r, skin.g / SKIN_REF.g, skin.b / SKIN_REF.b); u.uSkinC.value.copy(skin);
  // koszula
  const { st, c, c2 } = shirtColors(look);
  u.uShirtC.value.copy(c); u.uShirtC2.value.copy(c2); u.uShirtPat.value = st[4];
  u.uSleeve.value = st[0];
  u.uShirtTop.value = st[1] === 'golf' ? B.head.y - .015 : B.neck.y - .035;
  u.uVneck.value = st[1] === 'v' ? 1 : 0;
  u.uShirtBot.value = look.shirtStyle === 'crop' ? B.spine1.y + .09 : B.pelvis.y + st[2];
  u.uInfShirt.value = st[3];
  u.uArmX0.value = B.upper.x + .01; u.uArmX1.value = B.hand.x; u.uArmY.value = B.spine3.y - .07;
  u.uNeckY.value = B.neck.y; u.uHeadY.value = B.head.y; u.uFootX.value = B.foot.x;
  // spodnie
  const pc = PANTS_COLORS[look.pants] || PANTS_COLORS[0];
  const ps = PANTS[look.pantsStyle] || PANTS.straight;
  const pcol = new THREE.Color(pc[1]);
  u.uPantsC.value.copy(pcol); u.uPantsC2.value.copy(pc[2] === 'check' ? new THREE.Color('#1a1a1a') : pc[2] === 'pin' ? new THREE.Color('#d8d8d8') : pcol.clone().multiplyScalar(.6));
  u.uPantsPat.value = pc[2] === 'denim' ? 3 : pc[2] === 'check' ? 8 : pc[2] === 'pin' ? 7 : 0;
  u.uPantsRough.value = look.pantsStyle === 'leather' ? .32 : .88;
  u.uPantsTop.value = B.pelvis.y + (look.shirtStyle === 'crop' ? .1 : .06);
  const ank = B.foot.y + .045;
  u.uPantsBot.value = ps[0] === 'ankle' ? ank : ps[0] === 'shorts' ? B.calf.y + .14 : ps[0] === 'capri' ? (B.calf.y + B.foot.y) / 2 : ps[0] === 'capri2' ? B.foot.y + .1 : B.thigh.y - .1;
  u.uFlare.value = ps[1]; u.uKnee.value = ps[2]; u.uInfPants.value = ps[3]; u.uKneeY.value = B.calf.y; u.uAnkleY.value = B.foot.y;
  // buty
  const sh = SHOES[look.shoes] || SHOES[0];
  u.uShoeC.value.set(sh[1]); u.uShoeStripe.value.set(sh[2]); u.uSoleC.value.set(sh[3]);
  u.uShoeTop.value = B.foot.y + .045; u.uSoleY.value = .03;
  u.uShoePat.value = sh[4] === 'checker' ? 5 : sh[4] === 'rainbow' ? 6 : 0;
  if (sh[4] === 'checker') u.uShoeStripe.value.set(sh[2] === '#f4f1e8' || sh[2] === '#ffffff' ? '#151515' : sh[2]);
  // usta
  u.uLipA.value = look.lips ? 1 : 0; if (look.lips) u.uLipC.value.set(look.lips);
}

// ---------- ubrania 3D (wygładzone warstwy z siatki ciała, skórowane do szkieletu) ----------
function regionOf(x, y, z, u) {
  const ax = Math.abs(x);
  if (ax > u.uArmX0.value && y > u.uArmY.value) { const t = (ax - u.uArmX0.value) / (u.uArmX1.value - u.uArmX0.value); return t < u.uSleeve.value ? 1 : 0; }
  if (y > u.uHeadY.value) return 0;
  let top = u.uShirtTop.value; if (u.uVneck.value > .5 && z > 0) top -= Math.max(0, .07 - ax * 1.4);
  if (y < top && y > u.uShirtBot.value) return 1;
  if (y <= u.uShirtBot.value && y > u.uPantsTop.value) return 0;
  if (y <= u.uPantsTop.value && y > u.uPantsBot.value) return 2;
  if (y < u.uShoeTop.value) return 3;
  return 0;
}
function weld(geo) {
  const pos = geo.attributes.position; const map = new Map(); const canon = new Int32Array(pos.count); let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.round(pos.getX(i) * 5000) + ',' + Math.round(pos.getY(i) * 5000) + ',' + Math.round(pos.getZ(i) * 5000);
    let id = map.get(k); if (id === undefined) { id = n++; map.set(k, id); } canon[i] = id;
  }
  return { canon, n };
}
function makeGarmentGeo(tpl, geo, u, region, opt) {
  const pos = geo.attributes.position, idx = geo.index.array;
  const Wd = tpl.weld || (tpl.weld = weld(geo)); const canon = Wd.canon;
  const reg = new Int8Array(pos.count);
  for (let i = 0; i < pos.count; i++) reg[i] = regionOf(pos.getX(i), pos.getY(i), pos.getZ(i), u);
  const tris = [];
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (reg[a] === region || reg[b] === region || reg[c] === region) tris.push(a, b, c); }
  if (!tris.length) return null;
  // pozycje kanoniczne + sąsiedztwo
  const P = new Float32Array(Wd.n * 3), used = new Uint8Array(Wd.n);
  for (const v of tris) { const c = canon[v]; if (!used[c]) { used[c] = 1; P[c * 3] = pos.getX(v); P[c * 3 + 1] = pos.getY(v); P[c * 3 + 2] = pos.getZ(v); } }
  // równe brzegi: wierzchołki spoza regionu dociągnięte do linii cięcia
  const armX0 = u.uArmX0.value, armX1 = u.uArmX1.value;
  for (const v of tris) {
    if (reg[v] === region) continue; const c = canon[v]; let x = P[c * 3], y = P[c * 3 + 1];
    if (region === 1) {
      if (Math.abs(x) > armX0 && y > u.uArmY.value) P[c * 3] = Math.sign(x) * Math.min(Math.abs(x), armX0 + u.uSleeve.value * (armX1 - armX0));
      else if (y < u.uShirtBot.value + .02) P[c * 3 + 1] = Math.max(y, u.uShirtBot.value);
      else { let top = u.uShirtTop.value; if (u.uVneck.value > .5 && P[c * 3 + 2] > 0) top -= Math.max(0, .07 - Math.abs(x) * 1.4); P[c * 3 + 1] = Math.min(y, top); }
    } else if (region === 2) { P[c * 3 + 1] = Math.min(Math.max(y, u.uPantsBot.value), u.uPantsTop.value); }
    else if (region === 3) P[c * 3 + 1] = Math.min(y, u.uShoeTop.value);
  }
  const adj = new Map(), edges = new Map();
  const link = (a, b) => { if (a === b) return; (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); const k = a < b ? a + '_' + b : b + '_' + a; edges.set(k, (edges.get(k) || 0) + 1); };
  for (let t = 0; t < tris.length; t += 3) { const a = canon[tris[t]], b = canon[tris[t + 1]], c = canon[tris[t + 2]]; link(a, b); link(b, a); link(b, c); link(c, b); link(c, a); link(a, c); }
  const fixed = new Uint8Array(Wd.n);
  for (const [k, cnt] of edges) if (cnt < 4) { const [a, b] = k.split('_'); fixed[+a] = fixed[+b] = 1; } // krawędź brzegowa (liczona 2x)
  const ids = [...adj.keys()]; const T = new Float32Array(Wd.n * 3);
  const pass = f => {
    for (const a of ids) { if (fixed[a]) continue; let x = 0, y = 0, z = 0, n = 0; for (const b of adj.get(a)) { x += P[b * 3]; y += P[b * 3 + 1]; z += P[b * 3 + 2]; n++; }
      T[a * 3] = P[a * 3] + f * (x / n - P[a * 3]); T[a * 3 + 1] = P[a * 3 + 1] + f * (y / n - P[a * 3 + 1]); T[a * 3 + 2] = P[a * 3 + 2] + f * (z / n - P[a * 3 + 2]); }
    for (const a of ids) if (!fixed[a]) { P[a * 3] = T[a * 3]; P[a * 3 + 1] = T[a * 3 + 1]; P[a * 3 + 2] = T[a * 3 + 2]; }
  };
  for (let i = 0; i < opt.smooth; i++) { pass(.55); pass(-.57); }
  if (opt.drape) { // materiał opada z biustu zamiast go oblepiać
    const B = tpl.B, y0 = B.spine3.y - .2, y1 = B.spine3.y + .1, bins = new Map();
    for (const a of ids) { const x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2]; if (y > y0 && y < y1 && Math.abs(x) < .14 && z > 0) { const k = Math.round(y * 50); bins.set(k, Math.max(bins.get(k) || 0, z)); } }
    let bust = 0, bustY = 0; for (const [k, z] of bins) if (z > bust) { bust = z; bustY = k / 50; }
    for (const a of ids) {
      const x = P[a * 3], y = P[a * 3 + 1]; if (P[a * 3 + 2] <= 0 || Math.abs(x) > .16 || y > y1 || y < u.uShirtBot.value - .02) continue;
      const zb = y >= bustY ? (bins.get(Math.round(y * 50)) || 0) : bust - (bustY - y) * .45;
      const want = zb - 2.2 * x * x;
      if (P[a * 3 + 2] < want) P[a * 3 + 2] = want;
    }
    for (let i = 0; i < 3; i++) { pass(.5); pass(-.52); }
  }
  // normalne kanoniczne
  const N = new Float32Array(Wd.n * 3); const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  for (let t = 0; t < tris.length; t += 3) {
    const a = canon[tris[t]], b = canon[tris[t + 1]], c = canon[tris[t + 2]];
    va.set(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); vb.set(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]); vc.set(P[c * 3], P[c * 3 + 1], P[c * 3 + 2]);
    vb.sub(va); vc.sub(va); vb.cross(vc);
    for (const q of [a, b, c]) { N[q * 3] += vb.x; N[q * 3 + 1] += vb.y; N[q * 3 + 2] += vb.z; }
  }
  // nowa geometria
  const remap = new Map(); const order = [];
  for (const v of tris) if (!remap.has(v)) { remap.set(v, order.length); order.push(v); }
  const np = new Float32Array(order.length * 3), nn = new Float32Array(order.length * 3), nuv = new Float32Array(order.length * 2);
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, uv = geo.attributes.uv;
  const nsi = new Uint16Array(order.length * 4), nsw = new Float32Array(order.length * 4);
  const B = tpl.B;
  order.forEach((v, k) => {
    const c = canon[v]; let nx = N[c * 3], ny = N[c * 3 + 1], nz = N[c * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let x = P[c * 3], y = P[c * 3 + 1], z = P[c * 3 + 2];
    let off = opt.offset;
    if (opt.flare || opt.knee) {
      const legT = Math.min(1, Math.max(0, (B.calf.y - y) / (B.calf.y - B.foot.y)));
      const kneeB = Math.exp(-(((y - B.calf.y) / .14) ** 2));
      const cx = Math.sign(x) * B.foot.x, cz = -.03; let dx = x - cx, dz = z - cz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const push = (opt.flare || 0) * legT * legT + (opt.knee || 0) * kneeB;
      if (y < B.thigh.y - .05) { x += dx * push; z += dz * push; }
    }
    if (opt.hem && y < opt.hem[0]) off += opt.hem[1] * Math.min(1, (opt.hem[0] - y) / .12);
    np[k * 3] = x + nx * off; np[k * 3 + 1] = y + ny * off; np[k * 3 + 2] = z + nz * off;
    nn[k * 3] = nx; nn[k * 3 + 1] = ny; nn[k * 3 + 2] = nz;
    nuv[k * 2] = uv.getX(v); nuv[k * 2 + 1] = uv.getY(v);
    for (let q = 0; q < 4; q++) { nsi[k * 4 + q] = si.getComponent(v, q); nsw[k * 4 + q] = sw.getComponent(v, q); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(np, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(nuv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(nsi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(nsw, 4));
  g.setIndex(tris.map(v => remap.get(v)));
  return g;
}
const PAT_GLSL = FRAG_HEAD.slice(FRAG_HEAD.indexOf('float hsh'), FRAG_HEAD.indexOf('int clothRegion'));
function garmentMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide });
  const u = { uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uPat: { value: 0 }, uStripe: { value: new THREE.Color() }, uSole: { value: new THREE.Color() },
    uFootX: { value: .11 }, uShoeTop: { value: .11 }, uSoleY: { value: .03 }, uBelly: { value: 0 }, uBellyY: { value: 1.08 } };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uBelly, uBellyY;\nvarying vec3 vRest;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position); vRest = position;
      float bz = smoothstep(-0.03, 0.08, position.z) * exp(-(position.x * position.x) / .018 - pow(position.y - uBellyY, 2.0) / .02);
      transformed.z += uBelly * bz; transformed.y += uBelly * bz * .15;`);
    sh.fragmentShader = 'uniform vec3 uC1, uC2, uStripe, uSole;\nuniform float uPat, uFootX, uShoeTop, uSoleY;\nvarying vec3 vRest;\n' + PAT_GLSL + sh.fragmentShader.replace('#include <map_fragment>', kind === 3 ? `
      vec3 c = clothPat(uC1, uStripe, uPat, vRest);
      float side = abs(abs(vRest.x) - uFootX);
      float t = clamp((vRest.z + .12) / .27, 0., 1.);
      float cy = mix(uShoeTop * .8, uSoleY + .02, t);
      if (side > .032 && abs(vRest.y - cy) < .012 && t > .1 && t < .82 && vRest.y > uSoleY) c = uStripe;
      if (vRest.y < uSoleY) c = uSole;
      if (vRest.y < uSoleY * .3) c = vec3(.08);
      diffuseColor.rgb = c;` : `diffuseColor.rgb = clothPat(uC1, uC2, uPat, vRest);`);
  };
  m.customProgramCacheKey = () => 'mw-garment-' + kind;
  return m;
}
function addGarments(h) {
  const u = h.mat.userData.u, tpl = h.tpl, look = h.look, body = h.bodyMesh;
  tpl.garCache = tpl.garCache || {};
  const st = SHIRT[look.shirtStyle] || SHIRT.golf, ps = PANTS[look.pantsStyle] || PANTS.straight;
  const fem = tpl.gender === 'f';
  const defs = [
    [1, `s|${look.shirtStyle}`, { offset: .009 + st[3], smooth: fem ? 10 : 8, drape: fem, hem: ['oversize', 'bluza', 'flanela', 'sweter'].includes(look.shirtStyle) ? [tpl.B.pelvis.y + .05, .02] : null }],
    [2, `p|${look.pantsStyle}|${look.shirtStyle === 'crop'}`, { offset: .007 + ps[3] * .6, smooth: 7, flare: ps[1], knee: ps[2] }],
    [3, 'shoe', { offset: .014, smooth: 10 }],
  ];
  h.garments = [];
  for (const [kind, key, opt] of defs) {
    let g = tpl.garCache[key];
    if (g === undefined) g = tpl.garCache[key] = makeGarmentGeo(tpl, body.geometry, u, kind, opt);
    if (!g) continue;
    const m = garmentMaterial(kind); const gu = m.userData.u;
    if (kind === 1) { gu.uC1.value.copy(u.uShirtC.value); gu.uC2.value.copy(u.uShirtC2.value); gu.uPat.value = u.uShirtPat.value; }
    if (kind === 2) { gu.uC1.value.copy(u.uPantsC.value); gu.uC2.value.copy(u.uPantsC2.value); gu.uPat.value = u.uPantsPat.value; m.roughness = u.uPantsRough.value; if (look.pantsStyle === 'leather') m.metalness = .1; }
    if (kind === 3) { gu.uC1.value.copy(u.uShoeC.value); gu.uStripe.value.copy(u.uShoeStripe.value); gu.uSole.value.copy(u.uSoleC.value); gu.uPat.value = u.uShoePat.value; gu.uFootX.value = u.uFootX.value; gu.uShoeTop.value = u.uShoeTop.value; m.roughness = .7; }
    gu.uBellyY.value = u.uBellyY.value;
    const mesh = new THREE.SkinnedMesh(g, m); mesh.castShadow = true; mesh.frustumCulled = false;
    body.parent.add(mesh); mesh.bind(body.skeleton, body.bindMatrix); h.garments.push(mesh);
  }
}

// ---------- akcesoria ----------
function glassesMesh(tpl, kind) {
  const gc = kind === 'gold' ? '#c9a24a' : kind === 'black' ? '#151515' : '#6b3d1f';
  const mat = new THREE.MeshStandardMaterial({ color: gc, metalness: kind === 'gold' ? .9 : .1, roughness: kind === 'gold' ? .25 : .4 });
  const lens = new THREE.MeshStandardMaterial({ color: '#dfeeff', roughness: .05, metalness: .2, transparent: true, opacity: .18, depthWrite: false });
  const eb = tpl.eyeBox; const cx = 0, cy = (eb.min.y + eb.max.y) / 2 + .004, cz = eb.max.z + .018;
  const hw = (eb.max.x - eb.min.x) / 2 - .017, r = kind === 'gold' ? .021 : .02, t = kind === 'gold' ? .0018 : .003;
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 32), mat); ring.position.set(cx + s * hw, cy, cz); g.add(ring);
    const l = new THREE.Mesh(new THREE.CircleGeometry(r, 24), lens); l.position.set(cx + s * hw, cy, cz - .001); g.add(l);
    const temple = new THREE.Mesh(new THREE.BoxGeometry(t * 1.4, t * 1.4, .1), mat); temple.position.set(s * (hw + r + .006), cy + .004, cz - .05); temple.rotation.y = s * .12; g.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(hw - r, t, 6, 12, Math.PI), mat); bridge.position.set(0, cy + .004, cz); g.add(bridge);
  return g;
}
function skirtMesh(tpl, look) {
  const B = tpl.B; const midi = look.pantsStyle === 'midi';
  const top = B.pelvis.y + .07, bot = midi ? B.calf.y - .14 : B.thigh.y - .26;
  const r0 = tpl.gender === 'f' ? .155 : .17, r1 = midi ? .27 : .22;
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(t, 1.4), top - (top - bot) * t)); }
  const geo = new THREE.LatheGeometry(pts, 36); geo.scale(1, 1, .78);
  const pc = PANTS_COLORS[look.pants] || PANTS_COLORS[0];
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: pc[1], roughness: .8, side: THREE.DoubleSide }));
  m.position.z = -.03; return m;
}
function hoodMesh(tpl, color) {
  const B = tpl.B; const m = new THREE.Mesh(new THREE.TorusGeometry(.085, .035, 10, 24), new THREE.MeshStandardMaterial({ color, roughness: .9 }));
  m.position.set(0, B.neck.y - .02, -.06); m.rotation.x = Math.PI / 2 - .5; m.scale.set(1.1, 1, 1); return m;
}

// ---------- budowa człowieka ----------
export function makeHuman(look) {
  const gender = look.gender === 'm' ? 'm' : 'f';
  const tpl = TPL[gender];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const model = SkeletonUtils.clone(tpl.scene); body.add(model);
  const scale = (gender === 'f' ? 1.7 : 1.82) / tpl.height; model.scale.setScalar(scale);
  let bodyMesh, eyes, brows;
  model.traverse(o => {
    if (o.isSkinnedMesh) {
      if (o.name === tpl.bodyName) bodyMesh = o; else if (o.name === tpl.eyesName) eyes = o; else if (o.name === tpl.browsName) brows = o;
      o.castShadow = true; o.frustumCulled = false;
    }
  });
  const h = { root, body, model, look, tpl, headY: 1.75 * (gender === 'f' ? 1 : 1.07), t: Math.random() * 10, bones: {} };
  model.traverse(o => { if (o.isBone) h.bones[o.name] = o; });
  h.mat = makeBodyMaterial(bodyMesh.material); bodyMesh.material = h.mat; h.bodyMesh = bodyMesh;
  applyLook(h);
  addGarments(h);
  // oczy / brwi
  if (eyes) { eyes.material = eyes.material.clone(); const ec = new THREE.Color(look.eyes || '#3b2a1e'); eyes.material.color.copy(new THREE.Color(1, 1, 1).lerp(ec.multiplyScalar(3.2), .55)); }
  const hairC = new THREE.Color(look.hair || '#5a3826');
  const hairTint = hairC.clone().multiplyScalar(1 / HAIR_REF);
  if (brows) { brows.material = brows.material.clone(); brows.material.color.copy(hairTint); }
  // włosy
  const hname = HAIR_MAP[look.hairStyle] || (gender === 'f' ? 'Hair_Long' : 'Hair_SimpleParted');
  const addHair = name => {
    const hg = hairGeometry(tpl, name, bodyMesh.skeleton);
    const mat = hg.mat.clone(); mat.color.copy(hairTint); mat.roughness = .55; mat.side = THREE.DoubleSide;
    const hm = new THREE.SkinnedMesh(hg.geo, mat); hm.castShadow = true; hm.frustumCulled = false;
    bodyMesh.parent.add(hm); hm.bind(bodyMesh.skeleton, bodyMesh.bindMatrix); return hm;
  };
  h.hair = addHair(hname);
  if (look.beard) addHair('Hair_Beard');
  // akcesoria przyczepione do kości (w pozie spoczynkowej)
  model.updateMatrixWorld(true);
  const attach = (boneName, obj) => { obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); model.add(obj); model.updateMatrixWorld(true); h.bones[boneName].attach(obj); };
  if (look.glasses && look.glasses !== 'none') attach('Head', glassesMesh(tpl, look.glasses));
  if (look.pantsStyle === 'midi' || look.pantsStyle === 'mini') attach('pelvis', skirtMesh(tpl, look));
  if (look.shirtStyle === 'bluza') attach('spine_03', hoodMesh(tpl, look.shirt));
  // animacje
  h.mixer = new THREE.AnimationMixer(model);
  h.actions = {}; h.cur = null; h.curClip = null;
  h.belly = { visible: false, scale: { setScalar: v => { h.bellyAmt = v; } }, position: {} };
  h.bellyAmt = 0;
  return h;
}

// ---------- animacje ----------
const POSE_CLIP = {
  idle: 'Idle_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', sit: 'Sitting_Idle_Loop', type: 'Sitting_Idle_Loop',
  sittalk: 'Sitting_Talking_Loop', lie: 'Idle_Loop', wave: 'Idle_Loop', talk: 'Idle_Talking_Loop', flirt: 'Idle_Talking_Loop',
  hug: 'Idle_Loop', kiss: 'Idle_Loop', dance: 'Dance_Loop', laugh: 'Yes', angry: 'Idle_FoldArms_Loop', sad: 'Idle_No_Loop',
  cook: 'Farm_Watering', use: 'Interact', pet: 'Fixing_Kneeling', exercise: 'Jog_Fwd_Loop', guitar: 'Idle_Loop',
  phone: 'Idle_TalkingPhone_Loop', eat: 'Consume', carry: 'Walk_Carry_Loop', box: 'Punch_Jab', crouch: 'Crouch_Idle_Loop',
};
function action(h, clipName) {
  if (h.actions[clipName]) return h.actions[clipName];
  const clip = CLIPS[clipName] || CLIPS.Idle_Loop;
  const a = h.mixer.clipAction(clip); h.actions[clipName] = a; return a;
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _v = new THREE.Vector3();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
// obrót kości wokół osi w przestrzeni modelu postaci (niezależnie od osi lokalnych kości)
function rot(h, name, axis, ang) {
  const b = h.bones[name]; if (!b || !ang) return;
  b.parent.updateWorldMatrix(true, false);
  h.model.getWorldQuaternion(_q2);
  _v.copy(AX[axis]).applyQuaternion(_q2);
  _q.setFromAxisAngle(_v, ang);
  b.parent.getWorldQuaternion(_qp);
  // local' = parentW^-1 * R * parentW * local
  const inv = _qp.clone().invert();
  b.quaternion.premultiply(_qp).premultiply(_q).premultiply(inv);
}

export function poseHuman(h, pose, dt, speed = 1) {
  h.t += dt;
  const t = h.t;
  let p = pose;
  if (p === 'walk' && speed > 1.45) p = 'run';
  const clipName = POSE_CLIP[p] || POSE_CLIP.idle;
  const a = action(h, clipName);
  if (h.curClip !== clipName) {
    a.reset(); a.enabled = true; a.setEffectiveWeight(1);
    if (clipName === 'LayToIdle') { a.play(); a.paused = true; a.time = 0; }
    else { a.paused = false; a.play(); }
    if (h.cur) a.crossFadeFrom(h.cur, h.curClip ? .28 : 0, false);
    h.cur = a; h.curClip = clipName;
  }
  a.timeScale = p === 'walk' ? Math.max(.6, speed * 1.05) : p === 'run' ? Math.max(.8, speed * .72) : 1;
  h.mixer.update(dt);
  // pozycja całego ciała
  const b = h.body; b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
  if (p === 'lie') { b.rotation.x = -Math.PI / 2; b.position.set(0, .62, .84); }
  if (p === 'sit' || p === 'type' || p === 'sittalk') b.position.y = -.02;
  // nakładki proceduralne (ruchy których nie ma w bibliotece)
  const s = Math.sin(t * 6);
  switch (p) {
    case 'wave':
      rot(h, 'upperarm_r', 'z', -2.5); rot(h, 'lowerarm_r', 'z', -.4 + s * .35); break;
    case 'hug':
      for (const [sd, sg] of [['l', 1], ['r', -1]]) { rot(h, 'upperarm_' + sd, 'x', -1.35); rot(h, 'upperarm_' + sd, 'y', -sg * .25); rot(h, 'upperarm_' + sd, 'z', sg * .25); rot(h, 'lowerarm_' + sd, 'y', -sg * .75); }
      rot(h, 'spine_02', 'x', .06); rot(h, 'Head', 'y', .35); break;
    case 'kiss':
      for (const [sd, sg] of [['l', 1], ['r', -1]]) { rot(h, 'upperarm_' + sd, 'x', -1.0); rot(h, 'upperarm_' + sd, 'y', -sg * .5); rot(h, 'lowerarm_' + sd, 'y', -sg * 1.2); }
      rot(h, 'spine_03', 'x', .14); rot(h, 'Head', 'x', .12); rot(h, 'Head', 'z', .18); break;
    case 'type':
      for (const [sd, sg] of [['l', 1], ['r', -1]]) { rot(h, 'upperarm_' + sd, 'x', -.55); rot(h, 'lowerarm_' + sd, 'x', -.85 + Math.sin(t * (sg > 0 ? 17 : 19)) * .05); rot(h, 'lowerarm_' + sd, 'y', -sg * .35); }
      rot(h, 'Head', 'x', .12); break;
    case 'flirt':
      rot(h, 'upperarm_r', 'z', -2.1); rot(h, 'lowerarm_r', 'y', 1.9); rot(h, 'spine_01', 'z', Math.sin(t * 1.6) * .07); rot(h, 'Head', 'z', .15 + Math.sin(t * 1.6) * .05); break;
    case 'guitar':
      rot(h, 'upperarm_l', 'x', -.6); rot(h, 'lowerarm_l', 'y', -1.2); rot(h, 'upperarm_r', 'x', -.5); rot(h, 'lowerarm_r', 'y', 1.1 + Math.sin(t * 12) * .12); break;
    case 'sad':
      rot(h, 'Head', 'x', .35); rot(h, 'spine_03', 'x', .15); break;
    case 'laugh':
      rot(h, 'spine_03', 'x', -.12 + Math.sin(t * 14) * .04); rot(h, 'Head', 'x', -.2); break;
    case 'pet':
      rot(h, 'upperarm_r', 'y', Math.sin(t * 3) * .3); break;
  }
}

export function setBelly(h, visible, amt) { h.bellyVisible = visible; h.bellyAmt = amt; const v = visible ? .02 + amt * .11 : 0; h.mat.userData.u.uBelly.value = v; h.garments?.forEach(g => g.material.userData.u.uBelly.value = v); }
export function disposeHuman(h) { h.mixer?.stopAllAction(); }
