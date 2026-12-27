// Wspólny stan gry
export const G = {
  scene: null, camera: null, renderer: null,
  minutes: 0,            // minuty gry od początku (dzień 0 = poniedziałek 00:00)
  speed: 1, paused: false, freezeNeeds: localStorage.getItem('mw-freeze-needs') === '1', mouseLook: localStorage.getItem('mw-mlook') !== '0',
  mode: 'title',         // title | cas | live | build
  view: 'third',         // third | top
  player: null,
  npcs: [], cats: [], kids: [],
  money: 15000,
  graphics: 'high',
  townName: 'Kocia Kraina',
  flags: {},
};

const listeners = {};
export const bus = {
  on(e, f) { (listeners[e] ||= []).push(f); },
  emit(e, ...a) { (listeners[e] || []).forEach(f => f(...a)); },
};

export const DAYS = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
export function hour() { return (G.minutes / 60) % 24; }
export function dayIndex() { return Math.floor(G.minutes / 1440); }
export function weekday() { return dayIndex() % 7; }
export function isWorkday() { return weekday() < 5; }
export function clockStr() {
  const m = Math.floor(G.minutes % 1440);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function fmtMoney(v) { return Math.round(v).toLocaleString('pl-PL') + ' zł'; }
