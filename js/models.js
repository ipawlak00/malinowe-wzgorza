import * as THREE from 'three';
import { Kit, texMat, MATS } from './kit.js';
import { clothTex } from './textures.js';
import { PANTS_COLORS, SHOES } from './data.js';

// Ludzie: zob. avatar.js (modele 3D + animacje)
export { makeHuman, poseHuman, setBelly } from './avatar.js';

// ====================== KOTY ======================
export const CAT_COATS = [
  { id: 'tuxedo', name: 'Tuxedo', main: '#1b1b1f', white: '#f7f5f0' },
  { id: 'ginger', name: 'Rudy pręgowany', main: '#d9822b', white: '#f6e3c6', eye: '#7fb04a', stripes: '#a65516' },
  { id: 'grey', name: 'Szary', main: '#7d7f86', white: '#dcdcdc', eye: '#e5c43a', stripes: '#5d5f66' },
  { id: 'calico', name: 'Szylkretka (calico)', main: '#f4f1ea', white: '#ffffff', eye: '#e5a43a', patches: ['#d9822b', '#2a2420'] },
  { id: 'cream', name: 'Kremowy', main: '#ecd3a6', white: '#fbf2e0', eye: '#6fa0d8' },
  { id: 'black', name: 'Czarny', main: '#151517', white: '#202024', eye: '#e8c13a' },
  { id: 'white', name: 'Biały', main: '#f6f4ef', white: '#ffffff', eye: '#6fa0d8' },
  { id: 'tabby', name: 'Bury pręgowany', main: '#8a6a4a', white: '#eadbc3', eye: '#8fc46a', stripes: '#4a3524' },
  { id: 'siamese', name: 'Syjamski', main: '#efe4d2', white: '#f7efe2', eye: '#4f8fe0', points: '#4a3426' },
  { id: 'blue', name: 'Niebieski brytyjski', main: '#6f7d8c', white: '#8593a2', eye: '#e59a2a' },
];
export function makeCat(longHair, name, coat) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const CT = coat ? (CAT_COATS.find(c => c.id === coat) || CAT_COATS[0]) : CAT_COATS[0];
  const B = CT.main, W = CT.white, PINK = '#e8a0a8';
  const fl = longHair ? 1.3 : 1;
  const k = new Kit();
  k.sph(.1, B, 0, .2, 0, 1.05 * fl, 1 * fl, 2.05);
  k.sph(.085, W, 0, .18, .12, .95 * fl, 1 * fl, 1);
  k.sph(.06, W, 0, .12, .05, 1.1 * fl, .6, 1.6);
  if (longHair) {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.sph(.05, B, Math.cos(a) * .1, .2 + Math.sin(a) * .06, -.1 + (i % 4) * .06, 1, 1, 1.3); }
    k.sph(.1, W, 0, .25, .17, 1.3, 1.1, .8); // kryza
  }
  if (CT.stripes) for (let i = 0; i < 5; i++) k.torus(.104 * fl, .012, CT.stripes, 0, .2, -.14 + i * .065, 0, 0, -Math.PI * .05, Math.PI * 1.1);
  if (CT.patches) CT.patches.forEach((pc, i) => { k.sph(.07, pc, (i ? -.05 : .05), .26, (i ? -.08 : .06), 1.1, .6, 1.4); k.sph(.05, pc, (i ? .04 : -.06), .25, (i ? .1 : -.12), 1, .6, 1.2); });
  const bodyMesh = k.build(); body.add(bodyMesh);
  // głowa
  const head = new THREE.Group(); head.position.set(0, .33, .2); body.add(head);
  const kh = new Kit();
  kh.sph(.085, B, 0, 0, 0, 1.08, .95, 1);
  kh.sph(.042, W, .022, -.03, .06, 1, .8, 1); kh.sph(.042, W, -.022, -.03, .06, 1, .8, 1);
  kh.sph(.035, W, 0, -.05, .045);
  kh.box(.028, .07, .02, W, 0, .02, .075, -.3);
  kh.sph(.011, PINK, 0, -.012, .1);
  const eye = CT.eye || (longHair ? '#8fc46a' : '#e5c43a');
  for (const x of [-.034, .034]) { kh.sph(.017, eye, x, .015, .072, 1, 1, .6); kh.sph(.007, '#111', x, .015, .082, .5, 1, .5); }
  for (const s of [1, -1]) {
    kh.cone(.035, .07, B, .05 * s, .075, -.005, 4, 0, -s * .25);
    kh.cone(.02, .045, PINK, .05 * s, .07, .005, 4, 0, -s * .25);
    if (longHair) kh.cone(.008, .04, B, .055 * s, .12, -.005, 4, 0, -s * .2);
    for (let w = 0; w < 3; w++) kh.box(.11, .002, .002, '#ffffff', .07 * s, -.03 + w * .008, .07, 0, 0, s * (w - 1) * .12);
  }
  if (longHair) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; kh.sph(.035, B, Math.cos(a) * .08, Math.sin(a) * .05 - .01, -.03, 1, 1, 1); }
  if (CT.points) { kh.sph(.05, CT.points, 0, -.03, .055, 1.2, 1, .9); }
  if (CT.patches) { kh.sph(.045, CT.patches[0], .04, .03, .02, 1, 1, 1); }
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
