import { G, bus, hour, isWorkday, rand, randi, pick, clamp, dayIndex, fmtMoney } from './state.js';
import { notify, say, floatIcon } from './fx.js';
import { placeAt, PLACES } from './town.js';
import { useSpot, objects } from './world.js';
import { confetti } from './social.js';

export const LEVELS = [
  ['Junior Frontend Developerka', 420], ['Frontend Developerka', 560], ['Mid Fullstack Developerka', 720],
  ['Senior Developerka', 950], ['Tech Leadka', 1250], ['Engineering Managerka', 1600], ['Head of Product Engineering', 2100], ['Head of Workstream AI', 3000],
];
export const PROJECTS = [
  { name: 'KawApka – zamawianie kawy w Kawie i Kot', icon: '☕' },
  { name: 'Mrrr – aplikacja dla kociarzy', icon: '🐈‍⬛' },
  { name: 'DeskBook – rezerwacja biurek w biurze', icon: '🪑' },
  { name: 'Iskra – aplikacja randkowa Kociej Krainy', icon: '💘' },
  { name: 'Randstad Match – AI dopasowanie ofert pracy', icon: '🤝' },
  { name: 'Kocie Skoki – gra mobilna', icon: '🎮' },
  { name: 'HR Copilot – asystent AI dla korporacji', icon: '🤖' },
  { name: 'Koci Rynek – marketplace lokalnych twórców', icon: '🛍️' },
];
export const PHASES = ['Discovery i UX', 'Frontend', 'Backend i API', 'Testy i QA', 'Release 🚀'];

export const job = () => G.player.job;
export function salary() { return Math.round(LEVELS[job().level][1] * (G.flags.raise || 1)); }
export function atOffice() { return placeAt(G.player.pos.x, G.player.pos.z) === 'office'; }
export function workHours() { const h = hour(); return isWorkday() && h >= 9 && h < 17; }

function progress(v) {
  const j = job(); j.progress += v;
  const phase = Math.min(4, Math.floor(j.progress / 25));
  if (j._phase !== phase) { if (j._phase !== undefined) notify(`Projekt „${PROJECTS[j.project % PROJECTS.length].name}” – nowy etap: <b>${PHASES[phase]}</b>`, '📋'); j._phase = phase; }
  if (j.progress >= 100) {
    const pr = PROJECTS[j.project % PROJECTS.length];
    const bonus = Math.round(salary() * 2.5);
    const dl = randi(5, 120) * 1000;
    G.money += bonus; j.perf = clamp(j.perf + 25, -100, 100); j.promo += 20; j.apps++;
    notify(`🚀 Release! Aplikacja „${pr.name}” jest w sklepie! ${dl.toLocaleString('pl-PL')} pobrań w pierwszym tygodniu. Premia: <b>+${fmtMoney(bonus)}</b>`, pr.icon, 'love');
    G.player.addMoodlet('release', 'Udany release!', '🚀', 20, 720); confetti();
    j.project++; j.progress = 0; j._phase = 0;
  }
}

function perf(v) { const j = job(); j.perf = clamp(j.perf + v, -100, 100); }
function coworkersNear(r = 8) { return G.npcs.filter(n => ['office', 'boss'].includes(n.def.role) && !n.hidden && n.dist(G.player) < r); }

// czynności przy biurku (biuro lub dom)
export function deskActions(o, remote) {
  const P = G.player; const s = useSpot(o); const place = { x: s.x, z: s.z, face: s.face };
  const eff = remote ? .7 : 1;
  const wh = workHours();
  const need = () => wh || (remote ? 'Praca zdalna tylko w godzinach pracy (pn–pt 9–17)' : 'Biuro pracuje pn–pt 9:00–17:00');
  const list = [
    { label: 'Koduj nową funkcję', icon: '💻', pose: 'type', dur: 60, rates: { fun: -6, energy: -6 }, skill: ['prog', .5], place, spot: s, cond: need,
      tick: dm => { progress(dm / 60 * (2.2 + P.skills.prog * .35) * eff); perf(dm / 60 * 3 * eff * (P.mood() > 0 ? 1.2 : .8)); job().minutesToday += dm; } ,
      start: () => say(P, pick(['git checkout -b feature/', 'npm run dev 🚀', 'Jeszcze jeden komponent…', 'TypeScript ❤️'])) },
    { label: 'Code review', icon: '👀', pose: 'type', dur: 45, rates: { fun: -3, energy: -3 }, skill: ['prog', .7], place, spot: s, cond: need,
      tick: dm => { perf(dm / 60 * 4 * eff); progress(dm / 60 * 1 * eff); job().minutesToday += dm; } },
    { label: 'Ucz się nowej technologii', icon: '📚', pose: 'type', dur: 60, rates: { fun: -2 }, skill: ['prog', 1.3], place, spot: s, cond: need, tick: dm => { job().minutesToday += dm; perf(dm / 60 * 1); } },
    { label: '🐛 Minigra: łap bugi!', icon: '🐛', pose: 'type', dur: 1, place, spot: s, cond: need, end: () => bus.emit('minigame', 'bugs') },
    { label: '⌨️ Minigra: sprint kodowania', icon: '⌨️', pose: 'type', dur: 1, place, spot: s, cond: need, end: () => bus.emit('minigame', 'typing') },
  ];
  if (!remote) {
    list.push({ label: 'Daily stand-up z zespołem', icon: '🗣️', pose: 'talk', dur: 20, rates: { social: 40 }, spot: s, cond: () => (wh && hour() < 11) || 'Stand-up jest rano (9–11)',
      start: () => { coworkersNear(14).forEach(n => { if (!n.busy) { n.face(P.pos.x, P.pos.z); say(n, pick(['Wczoraj skończyłem API.', 'Dziś robię testy.', 'Mam blokera z deployem 😩', 'Wszystko na zielono ✅'])); } }); },
      end: () => { perf(8); coworkersNear(14).forEach(n => n.rel.friend = clamp(n.rel.friend + 3, -100, 100)); job().minutesToday += 20; } });
    list.push({ label: 'Zaprezentuj demo klientowi', icon: '📊', pose: 'talk', dur: 45, rates: { energy: -5 }, skill: ['charisma', .6], spot: s, cond: () => (wh && job().progress >= 60) || 'Demo możliwe od etapu Testy (60% projektu)',
      end: () => { const ok = Math.random() < .45 + P.skills.charisma * .05 + P.skills.prog * .03; if (ok) { perf(25); job().promo += 10; notify('Klient zachwycony demem! 👏 Duży plus u szefa.', '📊'); } else { perf(-10); notify('Demo się wysypało na produkcji… 😬', '💥', 'bad'); } job().minutesToday += 45; } });
  }
  return list;
}

bus.on('extraObjActions', (o, list) => {
  if (o.id === 'officeDesk') list.unshift(...deskActions(o, false));
  if (o.id === 'pcDesk') list.unshift(...deskActions(o, true).slice(0, 3).map(a => ({ ...a, label: a.label + ' (zdalnie)' })));
  if (o.id === 'deskStand') list.unshift(...deskActions(o, true).slice(0, 1).map(a => ({ ...a, label: 'Pracuj zdalnie na laptopie' })));
});

export function minigameResult(kind, score) {
  const j = job();
  const v = kind === 'bugs' ? score * 1.5 : score * 1.2;
  perf(v); progress(score * .6); G.player.addSkill('prog', score * .03); j.minutesToday += 20; G.minutes += 20;
  G.player.needs.fun = clamp(G.player.needs.fun + 10, 0, 100);
  notify(`${kind === 'bugs' ? 'Złapane bugi' : 'Wpisane polecenia'}: <b>${score}</b> → wydajność +${Math.round(v)}`, kind === 'bugs' ? '🐛' : '⌨️');
}

// codzienna logika pracy
export function tickWork(dm) {
  const j = job(); const h = hour(); const d = dayIndex();
  if (isWorkday() && h >= 8 && h < 8.1 && j.warn !== d) { j.warn = d; notify('Za godzinę praca w Randstad (9:00)! Idź do biura albo pracuj zdalnie z komputera. 🏢', '⏰'); }
  if (workHours() && atOffice()) { j.minutesToday += dm * .25; perf(dm / 60 * .5); }
  if (isWorkday() && h >= 10 && h < 10.1 && j.lateCheck !== d) {
    j.lateCheck = d;
    if (j.minutesToday < 5 && !atOffice()) { perf(-10); notify('Spóźniasz się do pracy! Szef Marek patrzy na zegarek… ⌚', '😬', 'bad'); }
  }
  if (isWorkday() && h >= 17 && j.paidDay !== d) {
    j.paidDay = d;
    const frac = clamp(j.minutesToday / 300, 0, 1);
    const pay = Math.round(salary() * (.2 + frac * .8));
    if (j.minutesToday > 20) { G.money += pay; notify(`Koniec dnia pracy. Wypłata dzienna: <b>+${fmtMoney(pay)}</b> (zaangażowanie ${Math.round(frac * 100)}%)`, '💰'); }
    else { perf(-20); notify('Dziś nie było Cię w pracy… Szef nie jest zadowolony. 😠', '😠', 'bad'); }
    j.promo += j.perf / 5 + frac * 6;
    j.perf *= .6;
    j.minutesToday = 0;
    if (j.promo >= 100 && j.level < LEVELS.length - 1) {
      j.level++; j.promo = 0;
      notify(`🎉 AWANS! Izabela jest teraz: <b>${LEVELS[j.level][0]}</b>. Nowa stawka: ${fmtMoney(salary())}/dzień`, '📈', 'love');
      G.player.addMoodlet('promo', 'Awans!', '📈', 30, 1440); confetti();
    }
    if (j.promo < -40) { j.promo = 0; j.perf = 0; notify('Rozmowa dyscyplinująca z szefem. Trzeba się bardziej postarać!', '⚠️', 'bad'); }
  }
}
