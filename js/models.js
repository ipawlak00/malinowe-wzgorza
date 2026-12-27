import * as THREE from 'three';
import { Kit, texMat, MATS } from './kit.js';
import { clothTex } from './textures.js';
import { PANTS_COLORS, SHOES } from './data.js';

// ====================== LUDZIE ======================
const PANTS_SHAPE = {
  wide: [.088, .095, .097, .125], baggy: [.098, .102, .102, .112], straight: [.082, .072, .068, .064],
  mom: [.088, .074, .068, .058, .9], skinny: [.076, .058, .054, .043], flare: [.079, .062, .058, .125],
  balloon: [.096, .112, .108, .06], cargo: [.09, .086, .083, .076], suit: [.088, .092, .093, .104],
  linen: [.09, .095, .096, .11], capri: [.082, .07, .066, .058, .62], joggers: [.086, .072, .066, .046],
  leggings: [.072, .054, .05, .04], leather: [.08, .07, .066, .062], shorts: [.086, .09, 0, 0, 0, .5],
};

function shirtMat(style, color) {
  if (style === 'flanela') return texMat(clothTex('plaid', color));
  if (style === 'paski') return texMat(clothTex('stripes', color));
  if (style === 'sweter') return texMat(clothTex('knit', color));
  return null;
}
function pantsInfo(look) {
  const pc = PANTS_COLORS[look.pants] || PANTS_COLORS[0];
  let mat = null;
  if (pc[2] === 'denim') mat = texMat(clothTex('denim', pc[1]));
  else if (pc[2] === 'check') mat = texMat(clothTex('check', pc[1]));
  else if (pc[2] === 'pin') mat = texMat(clothTex('pin', pc[1]));
  if (look.pantsStyle === 'leather') mat = MATS.metal;
  return { color: pc[2] === 'denim' || pc[2] === 'check' || pc[2] === 'pin' ? '#ffffff' : pc[1], mat: mat || MATS.base, raw: pc[1] };
}

function addHair(k, look, hy) {
  const c = look.hair, st = look.hairStyle;
  const R = .136;
  const cap = (thetaLen, r = R, sy = 1.12) => k.add(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * thetaLen), c, 0, hy + .004, -.006, 0, 0, 0, 1, sy, 1);
  const back = (t0, t1, r = R) => k.add(new THREE.SphereGeometry(r, 18, 10, Math.PI, Math.PI, Math.PI * t0, Math.PI * (t1 - t0)), c, 0, hy + .004, -.006, 0, 0, 0, 1, 1.12, 1);
  if (look.gender === 'f') {
    cap(.40); back(.3, .78);
    if (st === 'long' || st === 'waves' || st === 'curtain') {
      k.box(.29, .52, .07, c, 0, hy - .2, -.085);
      k.box(.075, .46, .065, c, .118, hy - .17, .03, -.05, 0, -.06);
      k.box(.075, .46, .065, c, -.118, hy - .17, .03, -.05, 0, .06);
      k.box(.006, .004, .13, look.skin, 0, hy + .152, .015, -.05);
      if (st === 'waves') for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; k.sph(.045, c, .12 * s, hy - .05 - i * .07, .04, 1, 1, 1); k.sph(.045, c, -.12 * s, hy - .08 - i * .07, .04); k.sph(.06, c, (i % 3 - 1) * .09, hy - .12 - i * .05, -.1); }
      if (st === 'curtain') { k.box(.08, .1, .03, c, .045, hy + .1, .12, -.3, 0, .5); k.box(.08, .1, .03, c, -.045, hy + .1, .12, -.3, 0, -.5); }
    } else if (st === 'pony') {
      k.sph(.03, '#222', 0, hy + .09, -.13); k.cyl(.045, .02, .38, c, 0, hy - .1, -.2, 10, .35);
      k.sph(.055, c, 0, hy + .07, -.15);
    } else if (st === 'bun') {
      k.sph(.075, c, 0, hy + .14, -.08);
    } else if (st === 'bob') {
      back(.3, .82, .145); k.box(.06, .2, .06, c, .125, hy - .05, .03); k.box(.06, .2, .06, c, -.125, hy - .05, .03);
      k.box(.006, .004, .13, look.skin, 0, hy + .152, .015, -.05);
    } else if (st === 'braid') {
      for (let i = 0; i < 9; i++) k.sph(.04 - i * .002, c, (i % 2 ? .012 : -.012), hy - .06 - i * .055, -.13 - Math.min(i, 3) * .01);
    }
  } else {
    if (st === 'buzz') { cap(.45, .13, 1.1); back(.3, .62, .13); }
    else { cap(.42); back(.3, st === 'mullet' ? .9 : .62); }
    if (st === 'quiff') k.box(.17, .07, .1, c, 0, hy + .145, .06, -.4);
    if (st === 'curly') for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; k.sph(.045, c, Math.cos(a) * .1, hy + .1 + (i % 3) * .02, Math.sin(a) * .1 - .01); }
    if (st === 'manbun') k.sph(.06, c, 0, hy + .12, -.12);
    if (st === 'mullet') k.box(.22, .14, .05, c, 0, hy - .12, -.11);
    if (look.beard) k.add(new THREE.SphereGeometry(.13, 16, 8, 0, Math.PI, Math.PI * .55, Math.PI * .32), c, 0, hy, .0, 0, 0, 0, 1, 1.1, 1);
  }
}

function addFace(k, look, hy) {
  const s = look.skin;
  k.sph(.125, s, 0, hy, 0, 1, 1.12, 1, undefined, 20);
  k.sph(.022, s, .125, hy - .005, -.005, .6, 1, 1); k.sph(.022, s, -.125, hy - .005, -.005, .6, 1, 1);
  for (const x of [-.045, .045]) {
    k.sph(.017, '#ffffff', x, hy + .008, .108, 1, .8, .5);
    k.sph(.012, look.eyes || '#3b2a1e', x, hy + .007, .116, 1, 1, .5);
    k.sph(.004, '#ffffff', x + .004, hy + .012, .121);
    k.box(.04, .008, .01, look.hair, x, hy + .05, .113, 0, 0, x > 0 ? -.12 : .12);
  }
  k.sph(.014, s, 0, hy - .022, .124, 1, 1, .9);
  if (look.lips) { k.sph(.022, look.lips, 0, hy - .058, .108, 1.1, .4, .5); }
  else k.box(.03, .004, .01, '#b07a6a', 0, hy - .058, .114);
  if (look.gender === 'f') { k.sph(.02, '#f2a6a0', .07, hy - .03, .1, 1, .6, .3); k.sph(.02, '#f2a6a0', -.07, hy - .03, .1, 1, .6, .3); }
  if (look.glasses && look.glasses !== 'none') {
    const gc = look.glasses === 'gold' ? '#c9a24a' : look.glasses === 'black' ? '#1a1a1a' : '#6b3d1f';
    const m = look.glasses === 'gold' ? MATS.metal : MATS.base;
    for (const x of [-.047, .047]) k.torus(.034, .0045, gc, x, hy + .006, .13, 0, 0, 0, Math.PI * 2, m);
    k.box(.026, .005, .005, gc, 0, hy + .016, .132, 0, 0, 0, m);
    k.box(.005, .005, .13, gc, .083, hy + .012, .07, 0, 0, 0, m); k.box(.005, .005, .13, gc, -.083, hy + .012, .07, 0, 0, 0, m);
  }
}

export function makeHuman(look) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const f = look.gender === 'f';
  const P = pantsInfo(look);
  const skirt = look.pantsStyle === 'midi' || look.pantsStyle === 'mini';
  const sMat = shirtMat(look.shirtStyle, look.shirt) || MATS.base;
  const sCol = sMat === MATS.base ? look.shirt : '#ffffff';
  const over = ['oversize', 'sweter', 'bluza'].includes(look.shirtStyle);
  const PY = 0.9; // miednica
  // ---- tułów ----
  const t = new Kit();
  const torsoPts = f ? [[.0, -.0], [.15, 0], [.158, .08], [.128, .25], [.148, .4], [.155, .47], [.09, .535], [0, .54]]
    : [[0, 0], [.15, 0], [.152, .1], [.152, .25], [.18, .42], [.188, .48], [.1, .545], [0, .55]];
  const ov = over ? 1.13 : 1;
  const shirtStart = look.shirtStyle === 'crop' ? .2 : over ? -.11 : -.02;
  const pts = look.shirtStyle === 'crop' ? [[0, .2], [.13, .2], ...torsoPts.filter(p => p[1] > .21)]
    : torsoPts.map(([r, y]) => [r * ov, y < .05 ? shirtStart + y : y]);
  t.lathe(pts, sCol, 0, PY, 0, 20, sMat);
  // spłaszczenie: lathe przeskalowany w z (podmieniamy wpis)
  { const list = t.groups.get(sMat); const g = list[list.length - 1]; g.translate(0, -PY, 0); g.scale(1, 1, .68); g.translate(0, PY, 0); }
  if (look.shirtStyle === 'crop') t.cyl(.13, .14, .22, look.skin, 0, PY + .11, 0, 16, 0, 0, 0).groups.get(MATS.base).at(-1).scale(1, 1, .68);
  if (f) { t.sph(.052, sCol, .06, PY + .39, .05, 1, .85, .7, sMat); t.sph(.052, sCol, -.06, PY + .39, .05, 1, .85, .7, sMat); }
  // szyja i kołnierze
  t.cyl(.048, .052, .1, look.skin, 0, PY + .57, 0);
  if (look.shirtStyle === 'golf') { t.cyl(.06, .068, .11, sCol, 0, PY + .565, 0, 16, 0, 0, 0, sMat); t.torus(.062, .012, sCol, 0, PY + .62, 0, Math.PI / 2, 0, 0, Math.PI * 2, sMat); }
  if (['oversize', 'slim', 'flanela', 'paski', 'crop'].includes(look.shirtStyle)) {
    t.box(.07, .05, .018, sCol, .045, PY + .54, .075, -.5, 0, -.5, sMat); t.box(.07, .05, .018, sCol, -.045, PY + .54, .075, -.5, 0, .5, sMat);
    for (let i = 0; i < 4; i++) t.sph(.007, '#f4f1e8', 0, PY + .48 - i * .1, .106 * ov);
  }
  if (look.shirtStyle === 'bluza') { t.torus(.08, .035, sCol, 0, PY + .53, -.04, Math.PI / 2 - .3, 0, 0, Math.PI * 2, sMat); t.box(.2, .1, .02, sCol, 0, PY + .12, .1); t.cyl(.004, .004, .14, '#eee', .03, PY + .44, .105); t.cyl(.004, .004, .14, '#eee', -.03, PY + .44, .105); }
  if (look.shirtStyle === 'tshirt') t.torus(.055, .008, sCol, 0, PY + .535, .0, Math.PI / 2, 0, 0, Math.PI * 2, sMat);
  // pas spodni / spódnica
  if (skirt) {
    const L = look.pantsStyle === 'midi' ? .62 : .28;
    t.cyl(.15, look.pantsStyle === 'midi' ? .25 : .2, L, P.raw, 0, PY + .08 - L / 2, 0, 18, 0, 0, 0);
    t.groups.get(MATS.base).at(-1).scale(1, 1, .8);
  } else {
    t.cyl(.158 * (over ? 0.98 : 1), .162, .15, P.color, 0, PY + .03, 0, 18, 0, 0, 0, P.mat);
    t.groups.get(P.mat).at(-1).scale(1, 1, .7);
    if (!over && look.shirtStyle !== 'crop') t.cyl(.162, .162, .025, '#3a2a1e', 0, PY + .1, 0, 18).groups.get(MATS.base).at(-1).scale(1, 1, .7);
  }
  const hy = PY + .72;
  addFace(t, look, hy);
  addHair(t, look, hy);
  const torso = t.build(); body.add(torso);
  // brzuszek ciążowy
  const bk = new Kit(); bk.sph(.13, sCol, 0, 0, 0, 1, 1, 1, sMat); const belly = bk.build(); belly.position.set(0, PY + .2, .05); belly.visible = false; body.add(belly);

  // ---- nogi ----
  const shape = PANTS_SHAPE[look.pantsStyle] || PANTS_SHAPE.straight;
  const shoe = SHOES[look.shoes] || SHOES[0];
  const legs = [];
  for (const side of [1, -1]) {
    const hip = new THREE.Group(); hip.position.set(.088 * side, PY, 0); body.add(hip);
    const kt = new Kit();
    if (skirt) kt.cyl(.072, .058, .44, look.skin, 0, -.21, 0, 12);
    else {
      const cover = shape[5] ?? 1;
      kt.cyl(shape[0], shape[1], .44 * cover, P.color, 0, -.22 * cover, 0, 12, 0, 0, 0, P.mat);
      if (cover < 1) kt.cyl(.068, .058, .44 * (1 - cover), look.skin, 0, -.44 + .22 * (1 - cover), 0, 12);
      if (look.pantsStyle === 'cargo') kt.box(.05, .1, .07, P.color, .085 * side, -.26, 0, 0, 0, 0, P.mat);
    }
    const thigh = kt.build(); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -.405; hip.add(knee);
    const ks = new Kit();
    const skinShin = skirt || (shape[5] ?? 1) < 1;
    if (skinShin) ks.cyl(.055, .042, .4, look.skin, 0, -.2, 0, 12);
    else {
      const cov = shape[4] ?? 1;
      ks.cyl(shape[2], shape[3], .4 * cov, P.color, 0, -.2 * cov, 0, 12, 0, 0, 0, P.mat);
      if (cov < 1) ks.cyl(.045, .04, .4 * (1 - cov), look.skin, 0, -.4 + .2 * (1 - cov), 0, 10);
      if (look.pantsStyle === 'joggers') ks.cyl(.05, .05, .04, P.color, 0, -.37, 0, 10, 0, 0, 0, P.mat);
    }
    // but – trampki old skool
    const upMat = shoe[4] ? texMat(clothTex(shoe[4], shoe[1])) : MATS.base;
    const upCol = shoe[4] ? '#ffffff' : shoe[1];
    ks.rbox(.088, .062, .22, .035, upCol, 0, -.462, .04, 0, upMat);
    ks.rbox(.096, .024, .23, .04, shoe[3], 0, -.48, .04);
    ks.box(.092, .01, .232, '#2a2a2a', 0, -.468, .04);
    ks.torus(.048, .006, shoe[2], .046 * side, -.432, .02, 0, Math.PI / 2, 0, Math.PI * .75);
    for (let i = 0; i < 3; i++) ks.box(.06, .006, .012, shoe[2] === '#151515' ? '#333' : '#f4f1e8', 0, -.428 + i * .002, .07 + i * .03 - .05);
    ks.cyl(.045, .045, .04, upCol, 0, -.418, -.02, 12, 0, 0, 0, upMat);
    const shin = ks.build(); knee.add(shin);
    legs.push({ hip, knee });
  }
  // ---- ręce ----
  const arms = [];
  const shoulderX = f ? .185 : .205;
  for (const side of [1, -1]) {
    const sh = new THREE.Group(); sh.position.set(shoulderX * side * (over ? 1.05 : 1), PY + .48, 0); body.add(sh);
    const ka = new Kit();
    const sl = over ? .062 : .046;
    if (look.shirtStyle === 'tshirt' || look.shirtStyle === 'crop') { ka.cyl(sl + .006, sl + .004, .14, sCol, 0, -.06, 0, 12, 0, 0, 0, sMat); ka.cyl(.038, .034, .16, look.skin, 0, -.2, 0, 10); }
    else ka.cyl(sl, sl * .9, .28, sCol, 0, -.13, 0, 12, 0, 0, 0, sMat);
    ka.sph(sl + .004, sCol, 0, 0, 0, 1, 1, 1, sMat);
    const upper = ka.build(); sh.add(upper);
    const el = new THREE.Group(); el.position.y = -.27; sh.add(el);
    const kf = new Kit();
    const longSleeve = !(look.shirtStyle === 'tshirt' || look.shirtStyle === 'crop');
    if (longSleeve) { kf.cyl(sl * .9, sl * .85, .22, sCol, 0, -.11, 0, 12, 0, 0, 0, sMat); if (over || look.shirtStyle === 'sweter' || look.shirtStyle === 'bluza') kf.cyl(sl * .7, sl * .7, .04, sCol, 0, -.22, 0, 10, 0, 0, 0, sMat); }
    else kf.cyl(.034, .03, .24, look.skin, 0, -.12, 0, 10);
    kf.sph(.04, look.skin, 0, -.27, .005, .8, 1.1, .9);
    const fore = kf.build(); el.add(fore);
    arms.push({ sh, el });
  }
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  const h = { root, body, legs, arms, belly, torso, look, headY: PY + .9, t: Math.random() * 10 };
  return h;
}

// Animacje / pozy ludzi
export function poseHuman(h, pose, dt, speed = 1) {
  h.t += dt * (pose === 'walk' ? 9 * speed : 2);
  const t = h.t, L = h.legs, A = h.arms, b = h.body;
  const set = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); };
  b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
  for (let i = 0; i < 2; i++) { set(L[i].hip); set(L[i].knee); set(A[i].sh, 0, 0, i ? -.08 : .08); set(A[i].el); }
  const s = Math.sin(t);
  switch (pose) {
    case 'walk':
      set(L[0].hip, s * .55); set(L[1].hip, -s * .55);
      set(L[0].knee, Math.max(0, -Math.cos(t)) * .7); set(L[1].knee, Math.max(0, Math.cos(t)) * .7);
      set(A[0].sh, -s * .45, 0, .08); set(A[1].sh, s * .45, 0, -.08); set(A[0].el, -.25); set(A[1].el, -.25);
      b.position.y = Math.abs(Math.cos(t)) * .025; break;
    case 'sit':
      b.position.y = -.43; set(L[0].hip, -1.5); set(L[1].hip, -1.5); set(L[0].knee, 1.5); set(L[1].knee, 1.5);
      set(A[0].sh, -.4, 0, .1); set(A[1].sh, -.4, 0, -.1); set(A[0].el, -.6); set(A[1].el, -.6); break;
    case 'type':
      b.position.y = -.43; set(L[0].hip, -1.5); set(L[1].hip, -1.5); set(L[0].knee, 1.5); set(L[1].knee, 1.5);
      set(A[0].sh, -.7, 0, .15); set(A[1].sh, -.7, 0, -.15); set(A[0].el, -.9 + Math.sin(t * 8) * .08); set(A[1].el, -.9 + Math.cos(t * 9) * .08); break;
    case 'lie':
      b.rotation.x = -Math.PI / 2; b.position.set(0, .5, .78); set(A[0].sh, 0, 0, .15); set(A[1].sh, 0, 0, -.15); break;
    case 'wave':
      set(A[0].sh, 0, 0, 2.6 + Math.sin(t * 6) * .35); set(A[0].el, 0, 0, .3); break;
    case 'talk':
      set(A[0].sh, -.3 + Math.sin(t * 2.3) * .2, 0, .15); set(A[0].el, -.8 + Math.sin(t * 3) * .3);
      set(A[1].sh, -.2 + Math.cos(t * 1.7) * .2, 0, -.15); set(A[1].el, -.6); break;
    case 'flirt':
      b.rotation.z = Math.sin(t * 1.5) * .05; set(A[0].sh, -.2, 0, 2.2); set(A[0].el, 0, 0, 1.9); set(A[1].sh, 0, 0, -.5); set(A[1].el, -1.2); break;
    case 'hug':
      set(A[0].sh, -1.3, 0, -.5); set(A[1].sh, -1.3, 0, .5); set(A[0].el, -.6); set(A[1].el, -.6); b.rotation.x = .08; break;
    case 'kiss':
      b.rotation.x = .18; set(A[0].sh, -1.1, 0, -.4); set(A[1].sh, -1.1, 0, .4); set(A[0].el, -.8); set(A[1].el, -.8); break;
    case 'dance':
      b.position.y = Math.abs(Math.sin(t * 3)) * .08; b.rotation.y = Math.sin(t * 1.5) * .4;
      set(A[0].sh, 0, 0, 2.4 + Math.sin(t * 6) * .4); set(A[1].sh, 0, 0, -2.4 - Math.cos(t * 6) * .4);
      set(L[0].hip, Math.sin(t * 3) * .3); set(L[1].hip, -Math.sin(t * 3) * .3); break;
    case 'laugh':
      b.rotation.x = -.15 + Math.sin(t * 12) * .05; set(A[0].sh, -.5, 0, .3); set(A[1].sh, -.5, 0, -.3); set(A[0].el, -1.4); set(A[1].el, -1.4); break;
    case 'angry':
      set(A[0].sh, -.2, 0, .5); set(A[1].sh, -.2, 0, -.5); set(A[0].el, -1.8); set(A[1].el, -1.8); b.rotation.x = .1 + Math.sin(t * 8) * .03; break;
    case 'sad':
      b.rotation.x = .25; set(A[0].sh, .1, 0, .05); set(A[1].sh, .1, 0, -.05); break;
    case 'cook': case 'use':
      set(A[0].sh, -1, 0, .1); set(A[1].sh, -1, 0, -.1); set(A[0].el, -.5 + Math.sin(t * 5) * .2); set(A[1].el, -.5 + Math.cos(t * 4) * .2); break;
    case 'pet':
      b.rotation.x = .5; b.position.y = -.12; set(L[0].hip, -.6); set(L[1].hip, -.6); set(L[0].knee, 1.1); set(L[1].knee, 1.1);
      set(A[0].sh, -1.1 + Math.sin(t * 5) * .15, 0, -.1); set(A[0].el, -.3); break;
    case 'exercise':
      b.position.y = Math.abs(Math.sin(t * 3)) * .15; set(A[0].sh, 0, 0, 1 + Math.sin(t * 6) * 1.4); set(A[1].sh, 0, 0, -1 - Math.sin(t * 6) * 1.4); break;
    case 'guitar':
      set(A[0].sh, -.6, 0, -.3); set(A[0].el, -1.2 + Math.sin(t * 10) * .15); set(A[1].sh, -.8, 0, .4); set(A[1].el, -1.4); break;
    case 'phone':
      set(A[0].sh, -.6, 0, .1); set(A[0].el, -1.9); break;
    default:
      b.position.y = Math.sin(t * 1.3) * .006;
  }
  if (h.belly.visible) { /* skala ustawiana z zewnątrz */ }
}

// ====================== KOTY ======================
export function makeCat(longHair, name) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const B = '#1b1b1f', W = '#f7f5f0', PINK = '#e8a0a8';
  const fl = longHair ? 1.3 : 1;
  const k = new Kit();
  k.sph(.1, B, 0, .2, 0, 1.05 * fl, 1 * fl, 2.05);
  k.sph(.085, W, 0, .18, .12, .95 * fl, 1 * fl, 1);
  k.sph(.06, W, 0, .12, .05, 1.1 * fl, .6, 1.6);
  if (longHair) {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.sph(.05, B, Math.cos(a) * .1, .2 + Math.sin(a) * .06, -.1 + (i % 4) * .06, 1, 1, 1.3); }
    k.sph(.1, W, 0, .25, .17, 1.3, 1.1, .8); // kryza
  }
  const bodyMesh = k.build(); body.add(bodyMesh);
  // głowa
  const head = new THREE.Group(); head.position.set(0, .33, .2); body.add(head);
  const kh = new Kit();
  kh.sph(.085, B, 0, 0, 0, 1.08, .95, 1);
  kh.sph(.042, W, .022, -.03, .06, 1, .8, 1); kh.sph(.042, W, -.022, -.03, .06, 1, .8, 1);
  kh.sph(.035, W, 0, -.05, .045);
  kh.box(.028, .07, .02, W, 0, .02, .075, -.3);
  kh.sph(.011, PINK, 0, -.012, .1);
  const eye = longHair ? '#8fc46a' : '#e5c43a';
  for (const x of [-.034, .034]) { kh.sph(.017, eye, x, .015, .072, 1, 1, .6); kh.sph(.007, '#111', x, .015, .082, .5, 1, .5); }
  for (const s of [1, -1]) {
    kh.cone(.035, .07, B, .05 * s, .075, -.005, 4, 0, -s * .25);
    kh.cone(.02, .045, PINK, .05 * s, .07, .005, 4, 0, -s * .25);
    if (longHair) kh.cone(.008, .04, B, .055 * s, .12, -.005, 4, 0, -s * .2);
    for (let w = 0; w < 3; w++) kh.box(.11, .002, .002, '#ffffff', .07 * s, -.03 + w * .008, .07, 0, 0, s * (w - 1) * .12);
  }
  if (longHair) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; kh.sph(.035, B, Math.cos(a) * .08, Math.sin(a) * .05 - .01, -.03, 1, 1, 1); }
  head.add(kh.build());
  // nogi
  const legs = [];
  for (const [x, z] of [[.06, .14], [-.06, .14], [.06, -.14], [-.06, -.14]]) {
    const p = new THREE.Group(); p.position.set(x * (longHair ? 1.1 : 1), .16, z); body.add(p);
    const kl = new Kit();
    kl.cyl(.026 * fl, .022 * (longHair ? 1.2 : 1), .15, z > 0 ? B : B, 0, -.075, 0, 8);
    kl.sph(.03, W, 0, -.15, .01, 1, .7, 1.2);
    p.add(kl.build()); legs.push(p);
  }
  // ogon
  const tail = []; let parent = body;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, .24, -.19); else seg.position.set(0, 0, -.07);
    parent.add(seg);
    const kt = new Kit(); const r = longHair ? .05 - i * .002 : .02 - i * .0015;
    kt.cyl(r, r * .95, .08, i === 5 && longHair ? W : B, 0, 0, -.035, 8, Math.PI / 2);
    if (longHair) kt.sph(r * 1.1, B, 0, 0, -.04);
    seg.add(kt.build()); tail.push(seg); parent = seg;
  }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, body, head, legs, tail, t: Math.random() * 10, headY: .55 };
}

export function poseCat(c, pose, dt) {
  c.t += dt * (pose === 'walk' ? 10 : 2);
  const t = c.t;
  c.body.position.set(0, 0, 0); c.body.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0);
  c.legs.forEach(l => l.rotation.set(0, 0, 0));
  c.tail.forEach((s, i) => s.rotation.set(i === 0 ? .9 : .15, Math.sin(t * .8 + i * .6) * .25, 0));
  switch (pose) {
    case 'walk':
      c.legs[0].rotation.x = Math.sin(t) * .6; c.legs[3].rotation.x = Math.sin(t) * .6;
      c.legs[1].rotation.x = -Math.sin(t) * .6; c.legs[2].rotation.x = -Math.sin(t) * .6;
      c.tail[0].rotation.x = 1.2; break;
    case 'sit':
      c.body.rotation.x = -.55; c.body.position.set(0, .02, -.06);
      c.legs[2].rotation.x = -1.2; c.legs[3].rotation.x = -1.2; c.legs[0].rotation.x = .55; c.legs[1].rotation.x = .55;
      c.head.rotation.x = .5; c.tail.forEach((s, i) => s.rotation.set(i === 0 ? -.5 : .1, .3 + Math.sin(t + i) * .1, 0)); break;
    case 'lie': case 'sleep':
      c.body.position.y = -.12; c.legs.forEach(l => l.rotation.x = l.position.z > 0 ? -1.4 : 1.4);
      c.head.rotation.x = pose === 'sleep' ? .35 : 0; c.head.rotation.z = pose === 'sleep' ? .4 : 0;
      c.tail.forEach((s, i) => s.rotation.set(i === 0 ? -.2 : 0, .45, 0)); break;
    case 'play':
      c.body.rotation.x = -.3 + Math.sin(t * 4) * .3; c.legs[0].rotation.x = -1 + Math.sin(t * 8) * .8; c.legs[1].rotation.x = -1 + Math.cos(t * 8) * .8; break;
    case 'eat':
      c.head.rotation.x = .9 + Math.sin(t * 6) * .08; c.body.rotation.x = .15; break;
    case 'love':
      c.head.rotation.z = Math.sin(t * 2) * .3; c.tail[0].rotation.x = 1.4; c.tail.forEach((s, i) => i && (s.rotation.x = -.2)); break;
  }
}
