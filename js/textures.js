import * as THREE from 'three';
import { floorById, wallById } from './data.js';

const cache = new Map();
function mk(size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')]; }
function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hashStr(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
function shade(hex, amt) {
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt))); return '#' + c.getHexString();
}
function noise(g, S, r, alpha = 0.06, n = 1800) {
  for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
}
function finish(c, rep = 1) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function draw(type, cols, key, S = 256) {
  const [c, g] = mk(S); const r = seeded(hashStr(key));
  const C = cols;
  switch (type) {
    case 'paint': g.fillStyle = C[0]; g.fillRect(0, 0, S, S); noise(g, S, r, 0.025, 900); break;
    case 'herring': {
      g.fillStyle = shade(C[0], -0.15); g.fillRect(0, 0, S, S);
      const L = S / 2, Wd = S / 8;
      for (let y = -S; y < S * 2; y += Wd) for (let x = -S; x < S * 2; x += Wd * 2) {
        for (const dir of [1, -1]) {
          g.save(); g.translate(x + (dir < 0 ? Wd : 0), y + (dir < 0 ? Wd : 0)); g.rotate(dir * Math.PI / 4);
          g.fillStyle = C[Math.floor(r() * C.length)]; g.fillRect(0, 0, L * .7, Wd * .7);
          g.strokeStyle = 'rgba(0,0,0,.18)'; g.strokeRect(0, 0, L * .7, Wd * .7); g.restore();
        }
      }
      noise(g, S, r, .05); break;
    }
    case 'chevron': {
      const n = 4, h = S / n;
      for (let row = 0; row < n * 2; row++) for (let col = 0; col < 2; col++) {
        g.fillStyle = C[Math.floor(r() * C.length)];
        const x0 = col * S / 2, y0 = row * h / 2 - h / 2;
        g.beginPath();
        if (col === 0) { g.moveTo(x0, y0); g.lineTo(x0 + S / 2, y0 + h / 2); g.lineTo(x0 + S / 2, y0 + h); g.lineTo(x0, y0 + h / 2); }
        else { g.moveTo(x0, y0 + h / 2); g.lineTo(x0 + S / 2, y0); g.lineTo(x0 + S / 2, y0 + h / 2); g.lineTo(x0, y0 + h); }
        g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke();
      }
      noise(g, S, r, .05); break;
    }
    case 'plank': {
      const n = 6, h = S / n;
      for (let i = 0; i < n; i++) {
        const off = r() * S;
        for (let k = -1; k < 2; k++) {
          g.fillStyle = C[Math.floor(r() * C.length)]; g.fillRect(off + k * S, i * h, S, h);
          g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(off + k * S, i * h, S, h);
        }
        for (let s = 0; s < 6; s++) { g.strokeStyle = 'rgba(0,0,0,.06)'; g.beginPath(); const yy = i * h + r() * h; g.moveTo(0, yy); g.bezierCurveTo(S * .3, yy + 3, S * .6, yy - 3, S, yy); g.stroke(); }
      }
      break;
    }
    case 'concrete': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 40; i++) { g.fillStyle = (C[1] || C[0]) + '55'; g.beginPath(); g.arc(r() * S, r() * S, 10 + r() * 40, 0, 7); g.fill(); }
      noise(g, S, r, .05, 4000); break;
    }
    case 'travertine': {
      const rows = 4;
      for (let i = 0; i < rows; i++) for (let j = 0; j < 2; j++) {
        const off = (i % 2) * S / 4; g.fillStyle = C[Math.floor(r() * C.length)];
        g.fillRect(off + j * S / 2 - (off ? S / 2 : 0), i * S / rows, S / 2, S / rows);
        g.fillRect(off + j * S / 2 + (off ? S / 2 : 0), i * S / rows, S / 2, S / rows);
      }
      for (let i = 0; i < 160; i++) { g.strokeStyle = 'rgba(120,95,60,.15)'; g.beginPath(); const y = r() * S, x = r() * S; g.moveTo(x, y); g.lineTo(x + 10 + r() * 30, y + r() * 2); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
      for (let i = 0; i <= rows; i++) { g.beginPath(); g.moveTo(0, i * S / rows); g.lineTo(S, i * S / rows); g.stroke(); }
      break;
    }
    case 'terrazzo': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = C[1 + Math.floor(r() * (C.length - 1))]; g.beginPath();
        const x = r() * S, y = r() * S, rr = 1.5 + r() * 6;
        g.moveTo(x + rr, y); for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a) * rr * (0.6 + r() * .6), y + Math.sin(a) * rr * (0.6 + r() * .6)); g.fill();
      }
      break;
    }
    case 'checker': {
      const n = 4, s = S / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = C[(i + j) % 2]; g.fillRect(i * s, j * s, s, s); }
      noise(g, S, r, .03); break;
    }
    case 'zellige': {
      const n = 6, s = S / n;
      g.fillStyle = '#e8e2d6'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const base = C[Math.floor(r() * C.length)];
        const grd = g.createRadialGradient(i * s + s * .4, j * s + s * .4, 2, i * s + s / 2, j * s + s / 2, s * .7);
        grd.addColorStop(0, shade(base, .08)); grd.addColorStop(1, shade(base, -.06));
        g.fillStyle = grd; g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
      }
      break;
    }
    case 'marble': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = C[1] + (k < 3 ? '99' : '44'); g.lineWidth = 0.5 + r() * 2.5; g.beginPath();
        let x = r() * S, y = 0; g.moveTo(x, y);
        while (y < S) { x += (r() - .5) * 40; y += 10 + r() * 20; g.lineTo(x, y); } g.stroke();
      }
      break;
    }
    case 'hex': {
      g.fillStyle = '#e9dfd0'; g.fillRect(0, 0, S, S); const R = S / 8, h = R * Math.sqrt(3);
      for (let y = -1; y < 6; y++) for (let x = -1; x < 6; x++) {
        const cx = x * R * 3 + (y % 2 ? R * 1.5 : 0), cy = y * h / 2;
        g.fillStyle = C[Math.floor(r() * C.length)]; g.beginPath();
        for (let a = 0; a < 6; a++) g.lineTo(cx + Math.cos(a * Math.PI / 3) * (R - 2), cy + Math.sin(a * Math.PI / 3) * (R - 2));
        g.fill();
      }
      break;
    }
    case 'stripes': case 'wstripes': {
      const n = type === 'stripes' ? 8 : 10;
      for (let i = 0; i < n; i++) { g.fillStyle = C[i % 2]; g.fillRect(i * S / n, 0, S / n, S); }
      noise(g, S, r, .02); break;
    }
    case 'slate': {
      const n = 4;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = C[Math.floor(r() * C.length)]; g.fillRect(i * S / n + 1, j * S / n + 1, S / n - 2, S / n - 2); }
      noise(g, S, r, .08, 3000); break;
    }
    case 'mosaic': {
      const n = 16, s = S / n; g.fillStyle = '#ddd'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = r() < .7 ? C[0] : C[1 + Math.floor(r() * (C.length - 1))]; g.fillRect(i * s + .7, j * s + .7, s - 1.4, s - 1.4); }
      break;
    }
    case 'carpet': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 2500; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 2, 0, 7); g.fill(); }
      break;
    }
    case 'limewash': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) {
        const grd = g.createRadialGradient(0, 0, 0, 0, 0, 30 + r() * 50); grd.addColorStop(0, C[1] + '66'); grd.addColorStop(1, C[1] + '00');
        g.save(); g.translate(r() * S, r() * S); g.scale(1.6, 1); g.fillStyle = grd; g.fillRect(-90, -90, 180, 180); g.restore();
      }
      break;
    }
    case 'fluted': {
      const n = 16;
      for (let i = 0; i < n; i++) {
        const grd = g.createLinearGradient(i * S / n, 0, (i + 1) * S / n, 0);
        grd.addColorStop(0, C[1]); grd.addColorStop(.5, C[0]); grd.addColorStop(1, C[1]);
        g.fillStyle = grd; g.fillRect(i * S / n, 0, S / n, S);
      }
      break;
    }
    case 'brick': {
      g.fillStyle = C[1]; g.fillRect(0, 0, S, S); const rows = 8, bw = S / 4, bh = S / rows;
      for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) {
        g.fillStyle = shade(C[0], (r() - .5) * .08); g.fillRect(x * bw + (y % 2) * bw / 2 + 2, y * bh + 2, bw - 4, bh - 4);
      }
      noise(g, S, r, .05); break;
    }
    case 'wainscot': {
      g.fillStyle = C[1]; g.fillRect(0, 0, S, S);
      g.fillStyle = C[0]; g.fillRect(0, S * .6, S, S * .4);
      g.fillStyle = shade(C[0], .1); g.fillRect(0, S * .6, S, 6);
      for (let i = 0; i < 4; i++) { g.strokeStyle = shade(C[0], -.15); g.lineWidth = 3; g.strokeRect(i * S / 4 + 10, S * .66, S / 4 - 20, S * .28); }
      break;
    }
    case 'floral': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 18; i++) {
        const x = r() * S, y = r() * S;
        g.strokeStyle = C[2]; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y + 15, x + 4, y + 28); g.stroke();
        for (let p = 0; p < 5; p++) { g.fillStyle = C[1]; g.beginPath(); g.ellipse(x + Math.cos(p * 1.256) * 6, y + Math.sin(p * 1.256) * 6, 5, 3, p * 1.256, 0, 7); g.fill(); }
        g.fillStyle = '#f2d06b'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
      }
      break;
    }
    case 'wavy': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S); g.strokeStyle = C[1]; g.lineWidth = 10;
      for (let y = 0; y < S + 40; y += 42) { g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x, y + Math.sin(x / S * Math.PI * 4) * 10); g.stroke(); }
      break;
    }
    case 'gingham': {
      g.fillStyle = C[0]; g.fillRect(0, 0, S, S); const n = 8, s = S / n;
      g.fillStyle = C[1] + '88';
      for (let i = 0; i < n; i += 2) { g.fillRect(i * s, 0, s, S); g.fillRect(0, i * s, S, s); }
      break;
    }
    case 'subway': {
      g.fillStyle = C[1]; g.fillRect(0, 0, S, S); const rows = 8, bw = S / 4, bh = S / rows;
      for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) {
        const grd = g.createLinearGradient(0, y * bh, 0, (y + 1) * bh); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, C[0]);
        g.fillStyle = grd; g.fillRect(x * bw + (y % 2) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3);
      }
      break;
    }
    default: g.fillStyle = C[0] || '#888'; g.fillRect(0, 0, S, S);
  }
  return c;
}

export function floorTex(id) {
  const k = 'f:' + id; if (cache.has(k)) return cache.get(k);
  const f = floorById[id]; const t = finish(draw(f[2], f[3], k)); cache.set(k, t); return t;
}
export function wallTex(id) {
  const k = 'w:' + id; if (cache.has(k)) return cache.get(k);
  const w = wallById[id]; const t = finish(draw(w[2], w[3], k)); cache.set(k, t); return t;
}
export function swatchURL(kind, id) {
  const k = 's:' + kind + id; if (cache.has(k)) return cache.get(k);
  const d = kind === 'f' ? floorById[id] : wallById[id];
  const url = draw(d[2], d[3], kind + ':' + id, 128).toDataURL(); cache.set(k, url); return url;
}

// Tekstury ubrań
export function clothTex(kind, color) {
  const k = 'c:' + kind + color; if (cache.has(k)) return cache.get(k);
  const S = 128; const [c, g] = mk(S); const r = seeded(hashStr(k));
  g.fillStyle = color; g.fillRect(0, 0, S, S);
  if (kind === 'plaid' || kind === 'check') {
    const dark = shade(color, -0.25), light = shade(color, 0.2);
    g.fillStyle = dark + 'aa'; for (let i = 0; i < S; i += 32) { g.fillRect(i, 0, 12, S); g.fillRect(0, i, S, 12); }
    g.fillStyle = light + '66'; for (let i = 20; i < S; i += 32) { g.fillRect(i, 0, 3, S); g.fillRect(0, i, S, 3); }
    g.fillStyle = '#1a1a1a55'; for (let i = 0; i < S; i += 32) { g.fillRect(i + 4, 0, 4, S); g.fillRect(0, i + 4, S, 4); }
  } else if (kind === 'stripes') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); g.fillStyle = color; for (let i = 0; i < S; i += 16) g.fillRect(i, 0, 6, S);
  } else if (kind === 'denim') {
    for (let i = 0; i < 3000; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,30,.08)'; g.fillRect(r() * S, r() * S, 3, 1); }
    g.strokeStyle = '#d9a441aa'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(S * .1, 0); g.lineTo(S * .1, S); g.stroke();
  } else if (kind === 'pin') {
    g.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < S; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); }
  } else if (kind === 'knit') {
    for (let y = 0; y < S; y += 6) for (let x = 0; x < S; x += 8) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 5); g.lineTo(x + 8, y); g.stroke(); }
  } else if (kind === 'checker' || kind === 'rainbow') {
    const cols = kind === 'rainbow' ? ['#e46f22', '#f1e09a', '#9fb393', '#9cc6ea', '#b9a6dc', '#f2b9c6'] : [color, '#ffffff'];
    const n = 8, s = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : cols[(i + j * 3) % cols.length]; g.fillRect(i * s, j * s, s, s); }
  }
  const t = finish(c); cache.set(k, t); return t;
}

// Napisy (szyldy) jako tekstura
export function labelTex(text, opt = {}) {
  const k = 'l:' + text + JSON.stringify(opt); if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = opt.bg || '#1f2a44'; g.beginPath(); g.roundRect(4, 4, 504, 120, 30); g.fill();
  g.fillStyle = opt.fg || '#fff'; g.font = `bold ${opt.size || 56}px "Fredoka", "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t;
}

// Proste obrazy abstrakcyjne
export function artTex(seed) {
  const k = 'a:' + seed; if (cache.has(k)) return cache.get(k);
  const S = 128; const [c, g] = mk(S); const r = seeded(seed * 9973 + 7);
  const pal = [['#efe6d2', '#c0643f', '#a9b99a', '#2a4d9b', '#f2e1a2'], ['#f6efe4', '#8e1b2e', '#d8b890', '#1f2a44'], ['#efe7da', '#6b8a5a', '#e57a5c', '#f0c34e']][seed % 3];
  g.fillStyle = pal[0]; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = pal[1 + Math.floor(r() * (pal.length - 1))]; g.beginPath();
    if (r() < .5) g.arc(r() * S, r() * S, 10 + r() * 35, 0, Math.PI * (1 + r())); else g.ellipse(r() * S, r() * S, 10 + r() * 40, 8 + r() * 25, r() * 3, 0, 7);
    g.fill();
  }
  const t = finish(c); cache.set(k, t); return t;
}
export function screenTex(kind = 'code') {
  const k = 'scr:' + kind; if (cache.has(k)) return cache.get(k);
  const S = 128; const [c, g] = mk(S); const r = seeded(hashStr(k));
  g.fillStyle = kind === 'tv' ? '#1d2b4a' : '#1e1f29'; g.fillRect(0, 0, S, S);
  if (kind === 'tv') { const grd = g.createLinearGradient(0, 0, S, S); grd.addColorStop(0, '#f39c6b'); grd.addColorStop(1, '#5b3c8c'); g.fillStyle = grd; g.fillRect(4, 4, S - 8, S - 8); g.fillStyle = '#fff3'; g.beginPath(); g.arc(80, 50, 20, 0, 7); g.fill(); }
  else {
    const cols = ['#ff79c6', '#8be9fd', '#50fa7b', '#f1fa8c', '#bd93f9', '#f8f8f2'];
    for (let y = 8; y < S; y += 8) { let x = 6 + Math.floor(r() * 3) * 8; while (x < S - 10 && r() < .8) { const w = 6 + r() * 22; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y, w, 3); x += w + 4; } }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t;
}
