import * as THREE from 'three';
import { G } from './state.js';

// Dymki nad głowami, powiadomienia, latające ikonki, dźwięki
const bubbles = [];
const v = new THREE.Vector3();
let layer;
function getLayer() { return layer ||= document.getElementById('bubbles'); }

export function say(ent, text, dur = 3.2, cls = '') {
  if (!ent) return;
  const old = bubbles.find(b => b.ent === ent); if (old) { old.el.remove(); bubbles.splice(bubbles.indexOf(old), 1); }
  const el = document.createElement('div'); el.className = 'bubble ' + cls; el.textContent = text;
  getLayer().appendChild(el);
  bubbles.push({ ent, el, until: performance.now() + dur * 1000 });
  if (text.length > 2) blip(ent);
}
export function floatIcon(ent, text) {
  const el = document.createElement('div'); el.className = 'floaty'; el.textContent = text; getLayer().appendChild(el);
  bubbles.push({ ent, el, until: performance.now() + 1600, floaty: true, born: performance.now() });
}
export function updateBubbles() {
  const now = performance.now(), cam = G.camera, W = innerWidth, H = innerHeight;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    if (now > b.until) { b.el.remove(); bubbles.splice(i, 1); continue; }
    const p = b.ent.pos; const obj = b.ent.babyMesh || b.ent.h?.root || b.ent.model?.root;
    if (!p || (obj && !obj.visible)) { b.el.style.display = 'none'; continue; }
    const hy = (b.ent.h?.headY ?? b.ent.model?.headY ?? 1.8) * (b.ent.scale || 1) + (b.ent.y || 0) + .35;
    v.set(p.x, hy + (b.floaty ? (now - b.born) / 1000 * .8 : 0), p.z).project(cam);
    if (v.z > 1) { b.el.style.display = 'none'; continue; }
    b.el.style.display = '';
    b.el.style.transform = `translate(${(v.x * .5 + .5) * W}px, ${(-v.y * .5 + .5) * H}px) translate(-50%, -100%)`;
    if (b.floaty) b.el.style.opacity = 1 - (now - b.born) / 1600;
  }
}

export function notify(text, icon = '💬', kind = '') {
  const box = document.getElementById('notes');
  const el = document.createElement('div'); el.className = 'note ' + kind;
  el.innerHTML = `<span class="ni">${icon}</span><span>${text}</span>`;
  el.onclick = () => el.remove();
  box.prepend(el);
  while (box.children.length > 5) box.lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 7000);
  chime(kind);
}

// ---- dźwięk (WebAudio, "simlish" blipy) ----
let ac;
function audio() { try { return ac ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
export function blip(ent) {
  if (G.mute) return; const a = audio(); if (!a || a.state !== 'running') { a?.resume?.(); return; }
  const base = ent?.isCat ? 700 : ent?.look?.gender === 'm' || ent?.def?.g === 'm' ? 170 : 260;
  const t0 = a.currentTime;
  for (let i = 0; i < 4; i++) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = ent?.isCat ? 'sine' : 'triangle';
    const f = base * (1 + Math.random() * .5); o.frequency.setValueAtTime(f, t0 + i * .09);
    if (ent?.isCat) o.frequency.exponentialRampToValueAtTime(f * .6, t0 + i * .09 + .25);
    g.gain.setValueAtTime(0, t0 + i * .09); g.gain.linearRampToValueAtTime(.05, t0 + i * .09 + .02); g.gain.linearRampToValueAtTime(0, t0 + i * .09 + .08);
    o.connect(g).connect(a.destination); o.start(t0 + i * .09); o.stop(t0 + i * .09 + .1);
    if (ent?.isCat) break;
  }
}
export function chime(kind) {
  if (G.mute) return; const a = audio(); if (!a || a.state !== 'running') return;
  const notes = kind === 'bad' ? [330, 262] : kind === 'love' ? [523, 659, 784] : [660, 880];
  notes.forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.type = 'sine';
    const t = a.currentTime + i * .1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .02); g.gain.linearRampToValueAtTime(0, t + .3);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + .32); });
}
export function unlockAudio() { audio()?.resume?.(); }
