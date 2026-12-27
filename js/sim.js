import * as THREE from 'three';
import { G, bus, hour, isWorkday, rand, randi, pick, clamp, dayIndex } from './state.js';
import { makeHuman, poseHuman, makeCat, poseCat, setBelly, CAT_COATS } from './models.js';
import { findPath, objects, useSpot, frontDir, inLot, LOT, isBlocked, canMoveTo, cellOf, floors, approachSpots } from './world.js';
import { PLACES, HOMES, SPOTS, placeAt, STRAY_SPOTS } from './town.js';
import { say, notify, floatIcon } from './fx.js';
import { NPC_DEFS, TRAITS } from './npcs.js';

export const NEEDS = [['hunger', 'Głód', '🍔'], ['energy', 'Energia', '⚡'], ['hygiene', 'Higiena', '🛁'], ['bladder', 'Pęcherz', '🚽'], ['fun', 'Zabawa', '🎉'], ['social', 'Towarzystwo', '💬']];
const DECAY = { hunger: 4.2, energy: 3.4, hygiene: 2.8, bladder: 5.5, fun: 3.8, social: 3.2 };
export const SKILLS = [['prog', 'Programowanie', '💻'], ['charisma', 'Charyzma', '✨'], ['cooking', 'Gotowanie', '🍳'], ['fitness', 'Kondycja', '💪'], ['music', 'Muzyka', '🎸'], ['creativity', 'Kreatywność', '🎨']];

// =============== OSOBA ===============
export class Person {
  constructor(look) {
    this.look = { ...look }; this.pos = { x: 0, z: 0 }; this.yaw = 0; this.tyaw = 0; this.path = null; this.pose = 'idle';
    this.speed = 2.3; this.onArrive = null; this.y = 0; this.scale = 1; this.build();
  }
  build() {
    const vis = this.h ? this.h.root.visible : true;
    if (this.h) G.scene.remove(this.h.root);
    this.h = makeHuman(this.look); this.h.root.visible = vis;
    this.h.root.traverse(m => { m.userData.ent = { kind: 'person', p: this }; });
    G.scene.add(this.h.root);
    this.applyBelly?.();
  }
  setPos(x, z) { this.pos.x = x; this.pos.z = z; }
  walkTo(x, z, near = 0, cb = null) {
    const p = findPath(this.pos.x, this.pos.z, x, z, near);
    if (!p) { this.path = null; this.onArrive = null; cb && cb(false); return false; }
    this.path = p; this.onArrive = cb; this.y = 0; return true;
  }
  stopWalk() { this.path = null; this.onArrive = null; }
  stepPath(dt) {
    if (!this.path) return false;
    let remain = this.speed * dt;
    while (remain > 0 && this.path && this.path.length) {
      const t = this.path[0]; const dx = t.x - this.pos.x, dz = t.z - this.pos.z; const d = Math.hypot(dx, dz);
      if (d < 1e-3) { this.path.shift(); continue; }
      this.tyaw = Math.atan2(dx, dz);
      if (d <= remain) { this.pos.x = t.x; this.pos.z = t.z; remain -= d; this.path.shift(); }
      else { this.pos.x += dx / d * remain; this.pos.z += dz / d * remain; remain = 0; }
    }
    if (this.path && !this.path.length) { this.path = null; const cb = this.onArrive; this.onArrive = null; cb && cb(true); }
    return true;
  }
  face(x, z) { this.tyaw = Math.atan2(x - this.pos.x, z - this.pos.z); }
  render(dt) {
    const r = this.h.root;
    r.position.set(this.pos.x, this.y, this.pos.z);
    let d = this.tyaw - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * 10); r.rotation.y = this.yaw;
    r.scale.setScalar(this.scale);
    poseHuman(this.h, this.path ? 'walk' : this.pose, dt, this.speed / 2.3);
  }
  dist(o) { return Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
}

// =============== GRACZ ===============
export class Player extends Person {
  constructor(look, name) {
    super(look); this.name = name; this.isPlayer = true; this.speed = 2.6;
    this.needs = { hunger: 80, energy: 85, hygiene: 90, bladder: 75, fun: 70, social: 60 };
    this.skills = { prog: 3, charisma: 1, cooking: 1, fitness: 1, music: 0, creativity: 1 };
    this.moodlets = []; this.action = null;
    this.job = { level: 0, perf: 0, promo: 0, project: 0, progress: 0, minutesToday: 0, paidDay: -1, lateWarned: -1, apps: 0 };
    this.preg = null; // {start, known}
    this.outfits = [];
  }
  applyBelly() {
    if (!this.h) return;
    if (this.preg) { const p = clamp((G.minutes - this.preg.start) / (3 * 1440), 0, 1); setBelly(this.h, p > .12, p); }
    else setBelly(this.h, false, 0);
  }
  mood() {
    let m = 0; for (const [k] of NEEDS) m += (this.needs[k] - 50) / 50 * 8;
    for (const ml of this.moodlets) m += ml.mood;
    return clamp(m, -100, 100);
  }
  addMoodlet(id, label, icon, mood, durMin) {
    const ex = this.moodlets.find(m => m.id === id);
    if (ex) { ex.until = G.minutes + durMin; ex.mood = mood; return; }
    this.moodlets.push({ id, label, icon, mood, until: G.minutes + durMin });
    bus.emit('moodlets');
  }
  hasMoodlet(id) { return this.moodlets.some(m => m.id === id); }
  addSkill(k, v) {
    const before = Math.floor(this.skills[k]);
    this.skills[k] = Math.min(10, this.skills[k] + v);
    if (Math.floor(this.skills[k]) > before) { notify(`Umiejętność <b>${SKILLS.find(s => s[0] === k)[1]}</b> wzrosła do poziomu ${Math.floor(this.skills[k])}!`, SKILLS.find(s => s[0] === k)[2]); floatIcon(this, '⬆️'); }
  }
  cancelAction(silent) {
    const a = this.action; if (!a) return;
    this.action = null; this.pose = 'idle'; this.y = 0;
    if (a.returnTo) this.setPos(a.returnTo.x, a.returnTo.z);
    if (a.obj) a.obj.occupant = null;
    a.onCancel?.();
    G.sleepFast = false;
    bus.emit('action');
  }
  // uruchom czynność: idź do miejsca, potem wykonuj
  doAction(act) {
    this.cancelAction(true);
    const go = act.spot;
    const begin = () => {
      if (act.cond) { const c = act.cond(); if (c !== true) { notify(c, '⚠️', 'bad'); return; } }
      this.action = { ...act, elapsed: 0 };
      if (act.place) { this.action.returnTo = { ...this.pos }; this.setPos(act.place.x, act.place.z); this.tyaw = this.yaw = act.place.face; this.y = act.place.y || 0; }
      else if (act.faceTo) this.face(act.faceTo.x, act.faceTo.z);
      if (act.obj) act.obj.occupant = this;
      this.pose = act.pose || 'use';
      act.start?.();
      if (act.sleep) G.sleepFast = true;
      bus.emit('action');
    };
    if (go && Math.hypot(go.x - this.pos.x, go.z - this.pos.z) > .35) {
      // kandydaci: wskazane miejsce + wszystkie wolne pola wokół mebla
      const cands = [go];
      if (act.obj && act.obj.cells) for (const c of approachSpots(act.obj)) cands.push(c);
      const here = act.obj && cands.slice(1).find(c => Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < .4);
      if (here) { if (!act.place && !act.faceTo) this.face(act.obj.cx, act.obj.cz); begin(); return; }
      let ok = false;
      for (const c of cands) {
        if (isBlocked(cellOf(c.x), cellOf(c.z))) continue;
        const path = findPath(this.pos.x, this.pos.z, c.x, c.z, 0);
        if (!path) continue;
        this.path = path; this.y = 0; this.pendingLabel = act.label;
        this.onArrive = res => { this.pendingLabel = null; if (res) { if (!act.place && act.faceTo === undefined && act.obj) this.face(act.obj.cx, act.obj.cz); begin(); } };
        ok = true; break;
      }
      if (!ok) notify('Nie mogę tam dojść 😕 (mebel jest zastawiony)', '🚧', 'bad');
      bus.emit('action');
    } else begin();
  }
  tickAction(dm) {
    const a = this.action; if (!a) return;
    a.elapsed += dm;
    if (a.rates) for (const k in a.rates) if (k in this.needs) this.needs[k] = clamp(this.needs[k] + a.rates[k] * dm / 60, 0, 100);
    if (a.skill) this.addSkill(a.skill[0], a.skill[1] * dm / 60);
    a.tick?.(dm);
    const done = a.until ? a.until() : a.elapsed >= a.dur;
    if (done && this.action === a) { a.end?.(); if (this.action === a) this.cancelAction(); }
  }
  tickNeeds(dm) {
    if (G.freezeNeeds) { for (const [k] of NEEDS) this.needs[k] = 100; this.moodlets = this.moodlets.filter(m => m.until > G.minutes && m.mood >= 0); return; }
    const busyRates = this.action?.rates || {};
    for (const [k] of NEEDS) {
      let d = DECAY[k];
      if (k === 'energy' && this.preg) d *= 1.3;
      if (k === 'hunger' && this.preg) d *= 1.25;
      if (busyRates[k] > 0) continue;
      this.needs[k] = clamp(this.needs[k] - d * dm / 60, 0, 100);
    }
    const n = this.needs;
    if (n.bladder <= 0 && !this.action?.id?.startsWith('toilet')) { n.bladder = 100; n.hygiene = 0; this.addMoodlet('accident', 'Wpadka…', '😳', -25, 240); notify('Ups! Izabela nie zdążyła do toalety… 😳', '🚽', 'bad'); }
    if (n.energy <= 0 && !this.action?.sleep) { notify('Izabela zasnęła ze zmęczenia na stojąco!', '😴', 'bad'); this.doAction({ id: 'passout', label: 'Zasypia z wyczerpania', icon: '😴', pose: 'sad', dur: 240, rates: { energy: 12 }, sleep: true }); }
    this.moodlets = this.moodlets.filter(m => m.until > G.minutes);
    // automatyczne moodlety od potrzeb
    if (n.hunger < 20) this.addMoodlet('hungry', 'Głodna', '🍔', -15, 30); if (n.energy < 20) this.addMoodlet('tired', 'Zmęczona', '🥱', -15, 30);
    if (n.hygiene < 20) this.addMoodlet('smelly', 'Nieświeża', '🦨', -12, 30); if (n.fun < 20) this.addMoodlet('bored', 'Znudzona', '😑', -10, 30);
    if (n.social < 20) this.addMoodlet('lonely', 'Samotna', '🥺', -12, 30);
    const inHome = inLot(cellOf(this.pos.x), cellOf(this.pos.z));
    if (inHome) { const beauty = objects.filter(o => o.owner === 'player' && Math.hypot(o.cx - this.pos.x, o.cz - this.pos.z) < 5 && ['deco', 'light'].includes(o.def.cat)).length; if (beauty >= 4) this.addMoodlet('pretty', 'Piękne wnętrze', '🪴', 8, 30); }
  }
}

// =============== NPC ===============
export class NPC extends Person {
  constructor(def) {
    const look = { gender: def.g, lips: '', glasses: 'none', beard: false, eyes: '#3b2a1e', ...def.look };
    super(look); this.def = def; this.id = def.id; this.name = def.name; this.first = def.name.split(' ')[0];
    this.rel = { friend: 0, romance: 0, met: false, known: [], phone: false, status: null, kissed: false, lastTalk: -9999, history: 0, jealous: 0 };
    this.state = 'idle'; this.stateUntil = 0; this.hidden = false; this.npcMood = rand(-10, 20);
    this.speed = rand(1.9, 2.4); this.home = null; this.livesWithPlayer = false; this.follow = false;
    this.lastAuto = -9999; this.deskObj = null; this.seat = null;
  }
  setHidden(v) { this.hidden = v; this.h.root.visible = !v; }
  get statusLabel() { return relStatus(this); }
}
export function relStatus(n) {
  const r = n.rel;
  if (r.status === 'married') return n.def.g === 'f' ? '💍 Żona' : '💍 Mąż';
  if (r.status === 'engaged') return n.def.g === 'f' ? '💍 Narzeczona' : '💍 Narzeczony';
  if (r.status === 'partner') return n.def.g === 'f' ? '❤️ Dziewczyna' : '❤️ Chłopak';
  if (r.status === 'ex') return '💔 Ex';
  if (r.friend < -40) return '😠 Wróg';
  if (r.romance > 40) return '💗 Zauroczenie';
  if (r.friend > 70) return '⭐ Najlepszy przyjaciel';
  if (r.friend > 40) return '😊 Przyjaciel';
  if (r.friend > 10 || r.met) return r.met ? '🙂 Znajomy' : 'Nieznajomy';
  return 'Nieznajomy';
}

// =============== KOTY ===============
export class Cat {
  constructor(name, long, female, coat) {
    this.name = name; this.long = long; this.female = female; this.isCat = true; this.coat = coat;
    this.model = makeCat(long, name, coat); this.model.root.traverse(m => { m.userData.ent = { kind: 'cat', c: this }; });
    G.scene.add(this.model.root);
    this.pos = { x: 20, z: 20 }; this.yaw = 0; this.tyaw = 0; this.y = 0; this.path = null; this.speed = 1.6; this.pose = 'idle';
    this.needs = { hunger: 80, fun: 70, love: 70, fur: 80 }; this.affection = 60; this.state = 'idle'; this.until = 0; this.follow = false;
    this.busyWithPlayer = 0;
  }
  walkTo(x, z, near = 0, cb) { const p = findPath(this.pos.x, this.pos.z, x, z, near); if (!p) { cb && cb(false); return false; } this.path = p; this.onArrive = cb; this.y = 0; return true; }
  stepPath(dt) { return Person.prototype.stepPath.call(this, dt); }
  face(x, z) { this.tyaw = Math.atan2(x - this.pos.x, z - this.pos.z); }
  render(dt) {
    const r = this.model.root; r.position.set(this.pos.x, this.y, this.pos.z);
    let d = this.tyaw - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * 8); r.rotation.y = this.yaw;
    poseCat(this.model, this.path ? 'walk' : this.pose, dt);
  }
}

// =============== CZYNNOŚCI PRZY MEBLACH ===============
const P = () => G.player;
function hasObj(id, nearO, r = 12) { return objects.some(o => o.id === id && Math.hypot(o.cx - nearO.cx, o.cz - nearO.cz) < r); }
function onSpot(o, lat = 0, y = 0) { const f = frontDir(o.rot); const l = { x: -f.z, z: f.x }; return { x: o.cx + l.x * lat, z: o.cz + l.z * lat, face: Math.atan2(f.x, f.z), y }; }
function freeSeatLat(o) { const odd = o.rot % 2; const w = odd ? o.def.d : o.def.w; const wid = o.rot % 2 ? o.def.w : o.def.w; return o.def.w >= 3 ? pick([-.8, 0, .8]) : o.def.w === 2 ? pick([-.45, .45]) : 0; }

export const OBJ_ACTS = {
  playCats: o => ({ label: 'Pobaw się z kotami', icon: '🐾', pose: 'crouch', dur: 30, rates: { fun: 45, social: 10 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz },
    start: () => { [...G.cats, ...(G.strays || [])].filter(c => Math.hypot(c.pos.x - o.cx, c.pos.z - o.cz) < 14).slice(0, 5).forEach((c, i) => { c.follow = false; c.walkTo(o.cx + Math.cos(i * 1.3) * .8, o.cz + Math.sin(i * 1.3) * .8, .4, () => { c.face(o.cx, o.cz); c.pose = 'play'; c.until = G.minutes + 30; c.needs.fun = 100; say(c, pick(['*SKOK!*', 'Mrau! 😼', '*goni piórko*', 'Prrr!']), 2); }); }); },
    end: () => P().addMoodlet('catplay', 'Kocia zabawa', '😹', 10, 180) }),
  sit: o => ({ label: 'Usiądź', icon: '🪑', pose: 'sit', dur: 45, rates: { energy: 3, fun: 2 }, place: onSpot(o, freeSeatLat(o), 0), spot: useSpot(o) }),
  nap: o => { const s = onSpot(o, 0, 0); return { label: 'Zdrzemnij się', icon: '💤', pose: 'lie', dur: 90, rates: { energy: 22 }, place: { ...s, face: s.face + Math.PI / 2, y: -.1 }, spot: useSpot(o), sleep: true }; },
  watch: o => ({ label: 'Pooglądaj coś na telefonie', icon: '📱', pose: 'sit', dur: 45, rates: { fun: 25 }, place: onSpot(o, freeSeatLat(o)), spot: useSpot(o) }),
  sleep: o => ({ label: 'Idź spać', icon: '🛏️', pose: 'lie', rates: { energy: 13, social: 0 }, until: () => P().needs.energy >= 99.5 && hour() > 5 && hour() < 11 || P().needs.bladder < 8 || P().needs.hunger < 6 || (P().needs.energy >= 100 && (hour() > 11 || hour() < 5)), place: { ...onSpot(o, o.def.double ? -.4 : 0), y: -.05 }, spot: useSpot(o), sleep: true,
    end: () => { P().addMoodlet('rested', 'Wyspana', '😊', 12, 360); notify('Dzień dobry! Izabela się wyspała ☀️', '🛏️'); } }),
  dress: o => ({ label: 'Zmień strój', icon: '👗', pose: 'use', dur: 2, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, end: () => bus.emit('openCAS', 'clothes') }),
  mirror: o => ({ label: 'Ćwicz flirt przed lustrem', icon: '😘', pose: 'flirt', dur: 45, rates: { fun: 6 }, skill: ['charisma', 1.2], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  snack: o => ({ label: 'Zrób kanapkę', icon: '🥪', pose: 'cook', dur: 20, rates: { hunger: 80 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, skill: ['cooking', .3] }),
  cook: o => {
    const stove = hasObj('stove', o);
    const meals = ['makaron z pesto', 'bowl z łososiem', 'ramen', 'shakshukę', 'risotto z grzybami', 'tacos', 'curry z ciecierzycą', 'pierogi ruskie'];
    const meal = pick(meals);
    return { label: stove ? 'Ugotuj obiad' : 'Ugotuj obiad (potrzebna kuchenka)', icon: '🍝', pose: 'cook', dur: 60, rates: { hunger: 85, fun: 5 }, skill: ['cooking', 1], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz },
      cond: () => stove ? true : 'Postaw kuchenkę w pobliżu lodówki, żeby gotować!',
      end: () => { const q = P().skills.cooking; P().addMoodlet('meal', q > 5 ? 'Pyszny obiad!' : 'Smaczny posiłek', '🍝', q > 5 ? 12 : 6, 240); notify(`Izabela ugotowała ${meal}${q > 5 ? ' – mistrzostwo!' : '.'}`, '🍝'); } };
  },
  feedCats: o => ({ label: 'Nakarm koty', icon: '🐟', pose: 'pet', dur: 5, spot: useSpot(o), end: () => { G.flags.catFood = 6; G.cats.forEach(c => { c.needs.hunger = Math.max(c.needs.hunger, 60); say(c, 'Miau! 🐟', 2); }); notify('Miski pełne! Peja i Kocin przybiegają.', '🐟'); } }),
  prep: o => ({ label: 'Przygotuj sałatkę', icon: '🥗', pose: 'cook', dur: 30, rates: { hunger: 60 }, skill: ['cooking', .5], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  dishes: o => ({ label: 'Umyj naczynia', icon: '🧽', pose: 'cook', dur: 20, rates: { fun: -5 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, end: () => P().addMoodlet('clean', 'Czysta kuchnia', '✨', 5, 300) }),
  drink: o => ({ label: 'Napij się wody', icon: '💧', pose: 'use', dur: 5, rates: { hunger: 20 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  coffee: o => o.tag === 'cafeCounter'
    ? { label: 'Kup latte i ciastko (24 zł)', icon: '☕', pose: 'use', dur: 20, rates: { energy: 40, hunger: 45, fun: 10 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, cond: () => G.money >= 24 || 'Brak pieniędzy!', start: () => { G.money -= 24; }, end: () => P().addMoodlet('coffee', 'Kofeinowy kop', '☕', 6, 120) }
    : { label: 'Zrób kawę', icon: '☕', pose: 'use', dur: 10, rates: { energy: 60, bladder: -20 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, end: () => P().addMoodlet('coffee', 'Kofeinowy kop', '☕', 6, 120) },
  toilet: o => ({ label: 'Skorzystaj z toalety', icon: '🚽', pose: 'sit', dur: 10, rates: { bladder: 700 }, place: onSpot(o, 0), spot: useSpot(o), until: () => P().needs.bladder >= 100 }),
  shower: o => ({ label: 'Weź prysznic', icon: '🚿', pose: 'use', dur: 25, rates: { hygiene: 260 }, place: onSpot(o, 0), spot: useSpot(o), end: () => P().addMoodlet('fresh', 'Świeżutka', '🫧', 8, 180) }),
  bath: o => ({ label: 'Kąpiel z pianą', icon: '🛁', pose: 'lie', dur: 60, rates: { hygiene: 110, fun: 25, energy: 10 }, place: { ...onSpot(o, 0), face: onSpot(o).face + Math.PI / 2, y: -.25 }, spot: useSpot(o), end: () => P().addMoodlet('relaxed', 'Zrelaksowana', '🛁', 12, 240) }),
  washHands: o => ({ label: 'Umyj twarz i ręce', icon: '🧼', pose: 'use', dur: 8, rates: { hygiene: 70 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  watchTV: o => { const shows = ['serial o startupie', 'reality show o remontach', 'anime', 'dokument o kotach', 'romantyczną komedię', 'thriller', 'kulinarny show']; const s = pick(shows);
    return { label: 'Oglądaj TV', icon: '📺', pose: 'idle', dur: 60, rates: { fun: 35 }, spot: { x: o.cx + frontDir(o.rot).x * 2.4, z: o.cz + frontDir(o.rot).z * 2.4 }, faceTo: { x: o.cx, z: o.cz }, start: () => say(P(), '📺 ' + s, 3) }; },
  gameConsole: o => ({ label: 'Graj na konsoli', icon: '🎮', pose: 'phone', dur: 60, rates: { fun: 45, energy: -3 }, skill: ['prog', .15], spot: { x: o.cx + frontDir(o.rot).x * 2.2, z: o.cz + frontDir(o.rot).z * 2.2 }, faceTo: { x: o.cx, z: o.cz } }),
  playGames: o => ({ label: 'Graj w gry na PC', icon: '🎮', pose: 'type', dur: 60, rates: { fun: 45 }, skill: ['prog', .2], place: onSpot2(o), spot: useSpot(o) }),
  browse: o => ({ label: 'Przeglądaj social media', icon: '📱', pose: 'type', dur: 30, rates: { fun: 20, social: 15 }, place: onSpot2(o), spot: useSpot(o) }),
  learnCode: o => ({ label: 'Kurs online: React + AI', icon: '📘', pose: 'type', dur: 90, rates: { fun: -4 }, skill: ['prog', 1.4], place: onSpot2(o), spot: useSpot(o) }),
  freelance: o => ({ label: 'Zlecenie freelance (aplikacja)', icon: '💸', pose: 'type', dur: 120, rates: { fun: -8, energy: -4 }, skill: ['prog', .6], place: onSpot2(o), spot: useSpot(o),
    end: () => { const pay = Math.round(120 + P().skills.prog * 60); G.money += pay; notify(`Klient zapłacił za mini-aplikację: <b>+${pay} zł</b>`, '💸'); } }),
  read: o => ({ label: 'Czytaj książkę', icon: '📖', pose: 'phone', dur: 60, rates: { fun: 25 }, skill: ['creativity', .3], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  music: o => ({ label: 'Włącz muzykę', icon: '🎶', pose: 'dance', dur: 30, rates: { fun: 40, energy: -6 }, spot: useSpot(o), start: () => { G.flags.music = G.minutes + 120; } }),
  dance: o => ({ label: 'Tańcz', icon: '💃', pose: 'dance', dur: 45, rates: { fun: 45, energy: -10, social: 5 }, skill: ['fitness', .3], spot: useSpot(o) }),
  yoga: o => ({ label: 'Poranna joga', icon: '🧘', pose: 'exercise', dur: 45, rates: { fun: 15, hygiene: -10, energy: 5 }, skill: ['fitness', 1], place: onSpot(o, 0), spot: useSpot(o), end: () => P().addMoodlet('zen', 'Zen', '🧘', 10, 240) }),
  run: o => ({ label: 'Biegaj na bieżni', icon: '🏃', pose: 'walk', dur: 45, rates: { hygiene: -25, energy: -10, fun: 10 }, skill: ['fitness', 1.4], place: { ...onSpot(o, 0), y: .17 }, spot: useSpot(o) }),
  playGuitar: o => ({ label: 'Graj na gitarze', icon: '🎸', pose: 'guitar', dur: 60, rates: { fun: 30 }, skill: ['music', 1], spot: useSpot(o) }),
  playPiano: o => ({ label: 'Graj na pianinie', icon: '🎹', pose: 'type', dur: 60, rates: { fun: 30 }, skill: ['music', 1], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz } }),
  paint: o => ({ label: 'Maluj obraz', icon: '🎨', pose: 'use', dur: 120, rates: { fun: 25 }, skill: ['creativity', 1], spot: useSpot(o), faceTo: { x: o.cx, z: o.cz },
    end: () => { const v = Math.round(60 + P().skills.creativity * 45 * rand(.6, 1.4)); G.money += v; notify(`Izabela sprzedała obraz w galerii online za <b>${v} zł</b>! 🎨`, '🖼️'); } }),
  cleanLitter: o => ({ label: 'Posprzątaj kuwetę', icon: '🧹', pose: 'pet', dur: 10, rates: { hygiene: -10, fun: -5 }, spot: useSpot(o), end: () => { G.flags.litter = 0; G.cats.forEach(c => c.affection = Math.min(100, c.affection + 2)); } }),
  bar: o => ({ label: 'Zamów drinka (25 zł)', icon: '🍹', pose: 'use', dur: 20, rates: { fun: 40, social: 15, bladder: -15 }, spot: useSpot(o), faceTo: { x: o.cx, z: o.cz }, cond: () => G.money >= 25 || 'Brak pieniędzy!', start: () => G.money -= 25, end: () => P().addMoodlet('tipsy', 'Wesoła', '🍹', 10, 120) }),
  dj: o => ({ label: 'Zagraj set jako DJ', icon: '🎧', pose: 'dance', dur: 60, rates: { fun: 50, social: 20, energy: -10 }, skill: ['music', .8], spot: { x: o.cx, z: o.cz + 1 }, faceTo: { x: o.cx, z: o.cz - 3 } }),
  meeting: o => ({ label: 'Usiądź przy stole', icon: '🪑', pose: 'sit', dur: 30, rates: { energy: 2 }, spot: useSpot(o) }),
  romance: o => null, baby: o => null, babyCare: o => null, work: o => null, workDesk: o => null, workHome: o => null,
};
function onSpot2(o) { const s = useSpot(o); return { x: s.x, z: s.z, face: s.face }; }

export function objectActions(o) {
  const list = [];
  const acts = [...(o.def.acts || [])];
  if (o.tag === 'bar') acts.unshift('bar'); if (o.tag === 'dj') acts.unshift('dj');
  if (o.id === 'bench') acts.splice(0, acts.length, 'sit');
  for (const a of acts) { const f = OBJ_ACTS[a]; if (!f) continue; const r = f(o); if (r) list.push({ id: a, obj: o, ...r }); }
  bus.emit('extraObjActions', o, list);
  return list;
}

// =============== POPULACJA ===============
export function spawnNPCs() {
  const homes = [...HOMES];
  NPC_DEFS.forEach((d, i) => {
    const n = new NPC(d); n.home = homes[i % homes.length];
    const h = hour();
    n.setPos(n.home.x, n.home.z);
    G.npcs.push(n);
  });
  const desks = PLACES.office.desks || [];
  G.npcs.filter(n => n.def.role === 'office').forEach((n, i) => n.deskObj = desks[(i * 2 + 1) % desks.length]);
  const boss = G.npcs.find(n => n.def.role === 'boss'); if (boss) boss.deskObj = objects.find(o => o.desk === 'boss');
  // rozrzuć w miasteczku na start
  G.npcs.forEach(n => { const s = pick(SPOTS.hang); n.setPos(s.x + rand(-1, 1), s.z + rand(-1, 1)); });
}
export function spawnCats() {
  const peja = new Cat('Peja', true, true), kocin = new Cat('Kocin', false, false);
  peja.desc = 'Tuxedo z długim, puszystym futrem. Dama: lubi czesanie i przytulanie, bywa kapryśna.';
  kocin.desc = 'Tuxedo krótkowłosy. Łobuz i żarłok, uwielbia zabawę wędką.';
  peja.pos = { x: 22, z: 36 }; kocin.pos = { x: 24, z: 36.5 };
  G.cats.push(peja, kocin);
}

// =============== KOTY MIASTA (wszyscy je kochają) ===============
const STRAY_NAMES = [['Mruczek', 0], ['Puszek', 0], ['Rudzia', 1], ['Gacek', 0], ['Kluska', 1], ['Bąbel', 0], ['Tofik', 0], ['Pianka', 1], ['Mgiełka', 1], ['Cynamon', 0], ['Pierniczek', 0], ['Fasolka', 1], ['Śnieżka', 1], ['Kropka', 1], ['Lucek', 0], ['Misia', 1], ['Bursztyn', 0], ['Sezamka', 1]];

function freeNear(x, z, r) {
  for (let t = 0; t < 12; t++) { const a = Math.random() * Math.PI * 2, d = Math.random() * r; const i = Math.floor(x + Math.cos(a) * d), j = Math.floor(z + Math.sin(a) * d); if (!isBlocked(i, j) && !inLot(i, j)) return { x: i + .5, z: j + .5 }; }
  return null;
}
export function spawnStrays() {
  G.strays = [];
  STRAY_NAMES.forEach(([nm, fem], i) => {
    const coat = CAT_COATS[1 + i % (CAT_COATS.length - 1)].id;
    const c = new Cat(nm, i % 4 === 1, !!fem, coat); c.stray = true; c.speed = 1.2 + Math.random() * .5;
    c.affection = 25 + randi(0, 30); c.desc = `${CAT_COATS.find(k => k.id === coat).name} – kot całej Kociej Krainy. Wszyscy go dokarmiają i głaszczą.`;
    const sp = STRAY_SPOTS.length ? pick(STRAY_SPOTS) : { x: 47, z: 60 }; const p = freeNear(sp.x, sp.z, 4) || sp; c.pos = { x: p.x, z: p.z };
    c.until = randi(0, 60);
    G.strays.push(c);
  });
}
export function updateStrays(dt, dm, simDt) {
  const P2 = G.player;
  for (const c of G.strays || []) {
    for (const k of ['hunger', 'fun', 'love']) c.needs[k] = clamp(c.needs[k] - 1.2 * dm / 60, 25, 100); // ktoś zawsze je dokarmia
    const dP = Math.hypot(P2.pos.x - c.pos.x, P2.pos.z - c.pos.z);
    if (c.busyWithPlayer > G.minutes) { c.render(dt); continue; }
    if (c.follow) {
      if (dP > 2 && (!c.path || c._fT < G.minutes)) { c._fT = G.minutes + 2; c.walkTo(P2.pos.x, P2.pos.z, 1.2); }
      if (dP < 1.4 && c.path) { c.path = null; c.pose = 'sit'; }
      if (dP > 40) c.follow = false;
    } else if (!c.path && G.minutes >= c.until) {
      c.y = 0; c.until = G.minutes + randi(25, 90);
      const r = Math.random();
      if (r < .25 || hour() < 6) { c.pose = Math.random() < .6 ? 'sleep' : 'lie'; c.until += 40; }
      else if (r < .4 && dP < 10) { c.walkTo(P2.pos.x, P2.pos.z, 1.1, ok => { if (ok) { c.face(P2.pos.x, P2.pos.z); c.pose = 'love'; say(c, pick(['Miau! ♡', 'Mrrr… pogłaszczesz? 🥺', '*ociera się o nogę*', 'Prrr ♡']), 2.5); } }); }
      else if (r < .65) {
        const toys = objects.filter(o => o.owner === 'town' && o.def.catSpot && Math.hypot(o.cx - c.pos.x, o.cz - c.pos.z) < 22);
        if (toys.length) { const t = pick(toys); const sp = useSpot(t); c.walkTo(sp.x, sp.z, .6, ok => { if (!ok) return; c.face(t.cx, t.cz);
          if (t.def.catSpot === 'sleep') { c.pos.x = t.cx; c.pos.z = t.cz; c.y = ({ catBed: .08, catHammock: .5, catCastle: .47, catSofa: .26 })[t.id] ?? 0; c.pose = 'sleep'; c.until = G.minutes + randi(40, 120); }
          else if (t.def.catSpot === 'eat') { c.pose = 'eat'; c.needs.hunger = 100; }
          else { c.pose = 'play'; c.needs.fun = 100; } }); }
        else c.pose = 'sit';
      } else {
        const near = STRAY_SPOTS.filter(sp => Math.hypot(sp.x - c.pos.x, sp.z - c.pos.z) < 26);
        const sp = near.length ? pick(near) : null; const p = sp && freeNear(sp.x, sp.z, 3);
        if (p) c.walkTo(p.x, p.z, 0, () => { c.pose = pick(['sit', 'idle', 'lie']); }); else c.pose = 'sit';
      }
    }
    // mieszkańcy uwielbiają koty – zatrzymują się, żeby je pogłaskać
    if (!c.path && !c.follow && c.y === 0 && Math.random() < dt * .015) {
      const n = G.npcs.find(m => !m.busy && !m.hidden && !m.path && !m.seat && m.state === 'leisure' && m.pose === 'idle' && m.dist(c) < 9);
      if (n) {
        n.walkTo(c.pos.x + .5, c.pos.z + .5, .3, ok => { if (!ok) return; n.face(c.pos.x, c.pos.z); n.pose = 'pet'; n.stateUntil = G.minutes + 15; c.face(n.pos.x, n.pos.z); c.pose = 'love'; c.until = G.minutes + 15;
          say(n, pick([`Kici kici, ${c.name}! 😻`, `Cześć ${c.name}, mój śliczny! 💕`, 'Kto tu jest takim słodziakiem? 🥰', 'Mam dla Ciebie smaczka! 🍤']), 2.5); setTimeout(() => { floatIcon(c, '💗'); say(c, 'Prrrrr ♡', 2); }, 900);
          setTimeout(() => { if (n.pose === 'pet') n.pose = 'idle'; }, 9000); });
        n.stateUntil = G.minutes + 20;
      }
    }
    if (Math.random() < dt * .02 && dP < 10) say(c, pick(CAT_SAY.default), 2);
    c.stepPath(simDt);
    const far = dP > 70; c.model.root.visible = !far;
    if (!far) c.render(dt);
  }
}

// =============== MÓZG NPC ===============
function workWindow(n) {
  const h = hour(), wd = isWorkday();
  switch (n.def.role) {
    case 'office': case 'boss': return wd && h >= 8.75 && h < 17 && !(h >= 12.25 && h < 13 && n.id.length % 2);
    case 'barista': return h >= 7 && h < 15 && (wd || n.id !== 'antek' || h < 13);
    case 'bartender': case 'dj': return h >= 19 || h < 2;
    case 'trainer': return (h >= 7 && h < 11) || (h >= 16 && h < 19);
  }
  return false;
}
function sleepWindow(n) {
  const h = hour();
  if (['bartender', 'dj'].includes(n.def.role)) return h >= 3 && h < 11;
  if (n.def.role === 'barista') return h >= 22 || h < 6;
  return h >= 23 || h < 7;
}
function freeSeat(place) {
  const P = PLACES[place];
  const seats = objects.filter(o => (o.def.acts?.includes('sit')) && !o.occupant && o.cx >= P.x0 && o.cx < P.x1 && o.cz >= P.z0 && o.cz < P.z1);
  return seats.length ? pick(seats) : null;
}
function leaveSeat(n) { if (n.seat) { n.seat.occupant = null; n.seat = null; } n.y = 0; n.pose = 'idle'; }

function sitOn(n, o) {
  n.seat = o; o.occupant = n;
  n.walkTo(useSpot(o).x, useSpot(o).z, 0, ok => {
    if (!ok || n.seat !== o) { leaveSeat(n); return; }
    const s = onSpot(o, o.def.w >= 2 ? pick([-.4, .4]) : 0); n.setPos(s.x, s.z); n.tyaw = s.face; n.pose = 'sit';
  });
}

export function npcDecide(n) {
  const h = hour();
  leaveSeat(n);
  n.stateUntil = G.minutes + randi(40, 120);
  const P2 = G.player;
  if (n.follow) return;
  // mieszka z graczem
  const homeX = n.livesWithPlayer ? 23 : n.home.x, homeZ = n.livesWithPlayer ? 30 : n.home.z;
  if (sleepWindow(n)) {
    if (n.livesWithPlayer) {
      const bed = objects.find(o => o.owner === 'player' && o.def.double);
      if (bed) { n.state = 'sleep'; n.walkTo(useSpot(bed).x, useSpot(bed).z, 0, ok => { if (!ok) return; const s = onSpot(bed, .4); n.setPos(s.x, s.z); n.tyaw = s.face; n.y = -.05; n.pose = 'lie'; }); return; }
    }
    n.state = 'home'; n.walkTo(homeX, homeZ, n.livesWithPlayer ? 3 : 0, ok => { if (!n.livesWithPlayer) n.setHidden(true); }); return;
  }
  if (n.hidden) { n.setHidden(false); n.setPos(n.home.x, n.home.z); }
  if (workWindow(n)) {
    n.state = 'work';
    const r = n.def.role;
    if ((r === 'office' || r === 'boss') && n.deskObj) { const s = useSpot(n.deskObj); n.walkTo(s.x, s.z, 0, ok => { if (ok) { n.tyaw = s.face; n.pose = 'type'; } }); return; }
    if (r === 'barista') { n.walkTo(73.5, 66.6, 0, ok => { n.tyaw = Math.PI; n.pose = 'cook'; }); return; }
    if (r === 'bartender') { n.walkTo(92.5, 71.4, 0, ok => { n.tyaw = Math.PI; n.pose = 'cook'; }); return; }
    if (r === 'dj') { n.walkTo(99.5, 71.4, 0, ok => { n.tyaw = Math.PI; n.pose = 'dance'; }); return; }
    if (r === 'trainer') { n.walkTo(118 + rand(-2, 2), 62 + rand(-2, 2), 1, ok => { n.pose = 'exercise'; }); return; }
  }
  // czas wolny
  n.state = 'leisure';
  const opts = [];
  if (h >= 7 && h < 21) opts.push(['cafe', 3]);
  if (h >= 19 || h < 3) opts.push(['neon', 6]);
  if (h >= 8 && h < 21) opts.push(['park', 3], ['plaza', 3]);
  opts.push(['wander', 2]);
  if (n.livesWithPlayer) opts.push(['homeLot', 8]);
  else if (n.rel.friend > 45 && h >= 10 && h < 21) opts.push(['visit', 1]);
  let tot = opts.reduce((a, o) => a + o[1], 0), r = Math.random() * tot, choice = 'wander';
  for (const [k, w] of opts) { if ((r -= w) <= 0) { choice = k; break; } }
  if (choice === 'cafe' || choice === 'plaza' || choice === 'park') {
    const seat = Math.random() < .7 ? freeSeat(choice) : null;
    if (seat) { sitOn(n, seat); return; }
    const p = PLACES[choice]; n.walkTo(rand(p.x0 + 1, p.x1 - 1), rand(p.z0 + 1, p.z1 - 1), 2);
  } else if (choice === 'neon') {
    if (Math.random() < .65) { const s = pick(SPOTS.dance); n.walkTo(s.x, s.z, 1.5, ok => { if (ok) n.pose = 'dance'; }); }
    else { const seat = freeSeat('neon'); if (seat) sitOn(n, seat); else n.walkTo(96, 60, 3); }
  } else if (choice === 'homeLot') {
    const seat = objects.filter(o => o.owner === 'player' && o.def.acts?.includes('sit') && !o.occupant);
    if (seat.length && Math.random() < .6) sitOn(n, pick(seat)); else n.walkTo(rand(LOT.x0 + 2, LOT.x1 - 2), rand(LOT.z0 + 2, LOT.z1 - 2), 2);
  } else if (choice === 'visit') {
    n.walkTo(23, 43, 1.5, ok => { if (ok && Math.hypot(P2.pos.x - n.pos.x, P2.pos.z - n.pos.z) < 25) { say(n, '🔔 Puk puk!'); notify(`${n.first} wpada z wizytą pod Twój dom!`, '🔔'); } });
  } else { const s = pick(SPOTS.hang); n.walkTo(s.x + rand(-2, 2), s.z + rand(-2, 2), 2); }
}

const CHAT_ICONS = ['💬', '😂', '☕', '💻', '🐈', '🎵', '👗', '⚽', '🍕', '🎮', '✈️', '❤️', '🙄', '🤔', '😮'];
export function updateNPCs(dt, dm, simDt) {
  const P2 = G.player;
  for (const n of G.npcs) {
    if (n.busy) { n.render(dt); continue; } // w rozmowie z graczem – sterowane przez social
    if (n.follow) {
      const d = n.dist(P2);
      if (d > 2.2 && (!n.path || n._fT < G.minutes)) { n._fT = G.minutes + 2; leaveSeat(n); n.walkTo(P2.pos.x, P2.pos.z, 1.4); }
      if (d < 1.6) { n.path = null; n.face(P2.pos.x, P2.pos.z); n.pose = P2.action?.pose === 'dance' ? 'dance' : 'idle'; }
    } else if (!n.path && G.minutes >= n.stateUntil) npcDecide(n);
    // NPC rozmowy między sobą
    if (!n.path && !n.hidden && n.state === 'leisure' && !n.seat && n.pose === 'idle' && Math.random() < dt * .08) {
      const o = G.npcs.find(m => m !== n && !m.busy && !m.hidden && !m.path && m.state === 'leisure' && m.pose === 'idle' && n.dist(m) < 3.5);
      if (o) { n.face(o.pos.x, o.pos.z); o.face(n.pos.x, n.pos.z); n.pose = o.pose = 'talk'; n.chatUntil = o.chatUntil = G.minutes + 20; say(n, pick(CHAT_ICONS), 2.5); setTimeout(() => say(o, pick(CHAT_ICONS), 2.5), 1300); }
    }
    if (n.pose === 'talk' && n.chatUntil < G.minutes) n.pose = 'idle';
    if (n.pose === 'talk' && Math.random() < dt * .25) say(n, pick(CHAT_ICONS), 2);
    n.stepPath(simDt);
    if (!n.hidden) n.render(dt);
    // NPC zaczepia gracza
    if (!n.hidden && !n.busy && !P2.action?.sleep && G.mode === 'live' && G.minutes - n.lastAuto > 180 && n.dist(P2) < 9 && !G.socialTarget) {
      const r = n.rel;
      let want = null;
      if (r.status === 'partner' || r.status === 'engaged' || r.status === 'married') { if (Math.random() < dt * .02) want = pick(['kissCheek', 'hug', 'sweet']); }
      else if (r.romance > 35 && n.def.attraction > .4 && Math.random() < dt * .015) want = pick(['flirt', 'compliment', 'wink']);
      else if (!r.met && Math.random() < dt * .006) want = 'introduce';
      else if (r.friend > 30 && Math.random() < dt * .006) want = pick(['joke', 'smalltalk', 'highfive']);
      if (want) { n.lastAuto = G.minutes; bus.emit('npcInitiate', n, want); }
    }
  }
}

// =============== MÓZG KOTÓW ===============
function randHomeCell() {
  const inside = [...floors.keys()].map(k => k.split(',').map(Number)).filter(([i, j]) => inLot(i, j) && !isBlocked(i, j));
  if (inside.length && Math.random() < .8) { const [i, j] = pick(inside); return { x: i + .5, z: j + .5 }; }
  for (let t = 0; t < 30; t++) { const x = rand(LOT.x0 + 1, LOT.x1 - 1), z = rand(LOT.z0 + 1, LOT.z1 - 1); if (!isBlocked(cellOf(x), cellOf(z))) return { x, z }; }
  return { x: 23, z: 30 };
}
function catSpot(kind) {
  const ids = { sleep: ['catBed', 'catShelves', 'catHammock', 'catCastle', 'catSofa', 'bedDouble', 'bedSingle', 'sofaBoucle', 'sofaVelvet', 'sofaCurve', 'armShell', 'pouf'], play: ['catTree', 'catTunnel', 'catWheel', 'catFountain', 'scratcher', 'toyPile', 'catGrass', 'laserToy'], eat: ['catBowls'] }[kind];
  const list = objects.filter(o => o.owner === 'player' && ids.includes(o.id));
  if (!list.length) return null;
  if (kind === 'sleep') { const cb = list.filter(o => o.def.cat === 'cat'); if (cb.length && Math.random() < .6) return pick(cb); }
  return pick(list);
}
const CAT_SAY = { default: ['Miau!', 'Mrrr…', 'Prrr ♡', '*mruczy*', 'Miau?', '*przeciąga się*'], Peja: ['Mrrr…', 'Miau ♡', 'Prrr', '*mruczy*', 'Miaaau?'], Kocin: ['MIAU!', 'Miau miau!', 'Mrau?', '*skacze*', 'Głooodny!'] };
export function updateCats(dt, dm, simDt) {
  const P2 = G.player;
  for (const c of G.cats) {
    for (const k of ['hunger', 'fun', 'love', 'fur']) c.needs[k] = clamp(c.needs[k] - (k === 'fur' ? (c.long ? 2 : .5) : k === 'hunger' ? 3 : 2.5) * dm / 60, 0, 100);
    if (c.busyWithPlayer > G.minutes) { c.render(dt); continue; }
    if (c.follow) {
      const d = Math.hypot(P2.pos.x - c.pos.x, P2.pos.z - c.pos.z);
      if (d > 2 && (!c.path || c._fT < G.minutes)) { c._fT = G.minutes + 2; c.walkTo(P2.pos.x, P2.pos.z, 1.2); c.pose = 'idle'; }
      if (d < 1.4 && c.path) { c.path = null; c.pose = 'sit'; }
      if (d > 40) c.follow = false;
    } else if (!c.path && G.minutes >= c.until) {
      c.y = 0; c.until = G.minutes + randi(20, 70);
      const r = Math.random();
      if (c.needs.hunger < 35) {
        const b = catSpot('eat');
        if (b && (G.flags.catFood || 0) > 0) { c.walkTo(useSpot(b).x, useSpot(b).z, 0, ok => { if (ok) { c.face(b.cx, b.cz); c.pose = 'eat'; c.needs.hunger = 100; G.flags.catFood--; c.until = G.minutes + 20; } }); }
        else if (Math.hypot(P2.pos.x - c.pos.x, P2.pos.z - c.pos.z) < 25 && inLot(cellOf(P2.pos.x), cellOf(P2.pos.z))) { c.walkTo(P2.pos.x, P2.pos.z, 1.2, () => { c.face(P2.pos.x, P2.pos.z); c.pose = 'sit'; say(c, c.name === 'Kocin' ? 'MIAU! 🐟🐟🐟' : 'Miau… 🐟?', 3); }); }
        else { c.pose = 'sit'; say(c, '🐟?', 2); }
      } else if (r < .35 || hour() < 6 || hour() > 23) {
        const s = catSpot('sleep');
        if (s) { const sp = useSpot(s); c.walkTo(sp.x, sp.z, 0, ok => { if (!ok) return; const off = (Math.random() - .5) * .6; c.pos.x = s.cx + off; c.pos.z = s.cz + off * .5; c.y = ({ catBed: .08, catShelves: 1.65, catHammock: .5, catCastle: .47, catSofa: .26 })[s.id] ?? (s.def.seat ? s.def.seat + .02 : .62); c.pose = 'sleep'; c.until = G.minutes + randi(60, 180); }); }
        else { c.pose = 'sleep'; c.until = G.minutes + 90; }
      } else if (r < .5) {
        const t = catSpot('play'); if (t) c.walkTo(useSpot(t).x, useSpot(t).z, 0, ok => { if (ok) { c.face(t.cx, t.cz); c.pose = 'play'; c.needs.fun = Math.min(100, c.needs.fun + 30); } });
        else { c.pose = 'play'; }
      } else if (r < .6 && c.needs.love < 50 && inLot(cellOf(P2.pos.x), cellOf(P2.pos.z))) {
        c.walkTo(P2.pos.x, P2.pos.z, 1, () => { c.face(P2.pos.x, P2.pos.z); c.pose = 'love'; say(c, pick(CAT_SAY[c.name] || CAT_SAY.default) + ' ♡', 2.5); });
      } else if (r < .7) { c.pose = 'sit'; }
      else { const p = randHomeCell(); c.walkTo(p.x, p.z, 0, () => { c.pose = Math.random() < .5 ? 'sit' : 'idle'; }); }
    }
    if (Math.random() < dt * .03 && Math.hypot(P2.pos.x - c.pos.x, P2.pos.z - c.pos.z) < 12) say(c, pick(CAT_SAY[c.name] || CAT_SAY.default), 2);
    c.stepPath(simDt);
    c.render(dt);
  }
}
