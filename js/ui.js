import { G, bus, DAYS, clockStr, weekday, hour, fmtMoney, clamp, pick, rand } from './state.js';
import { NEEDS, SKILLS, relStatus, objectActions } from './sim.js';
import { SOCIAL_CATS, INTERACTIONS, IMAP, availability, chance, chanceLabel, doInteraction, freeChat, endSocial, openSocial, catActions, kidActions, startDate, partner } from './social.js';
import { TOPICS, TRAITS } from './npcs.js';
import { LEVELS, PROJECTS, PHASES, salary, minigameResult, job } from './work.js';
import { PLACES } from './town.js';
import { SHIRT_COLORS, SHIRT_STYLES, PANTS_STYLES, PANTS_COLORS, SHOES, HAIR_COLORS, HAIR_STYLES_F, HAIR_STYLES_M, SKIN, GLASSES, LIPS, EYES } from './data.js';
import { notify, say } from './fx.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================= HUD =================
export function initHUD() {
  $('#needs').innerHTML = NEEDS.map(([k, l, ic]) => `<div class="need" title="${l}"><span class="nic">${ic}</span><span class="nl">${l}</span><div class="bar"><i id="nb-${k}"></i></div></div>`).join('');
  document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { G.speed = +b.dataset.speed; G.paused = G.speed === 0; bus.emit('speed'); });
  bus.on('speed', () => document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === (G.paused ? 0 : G.speed))));
  bus.emit('speed');
  const btn = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  btn('#bCAS', () => bus.emit('openCAS', 'all'));
  btn('#bBuild', () => bus.emit('toggleBuild'));
  btn('#bRel', openRelationships);
  btn('#bJob', openCareer);
  btn('#bPhone', openPhone);
  btn('#bMap', openMap);
  btn('#bCam', () => bus.emit('toggleView'));
  btn('#bWalls', () => bus.emit('cycleWalls'));
  btn('#bSave', () => bus.emit('save', true));
  btn('#bHelp', openHelp);
  btn('#bNeeds', toggleNeeds); syncNeedsBtn();
  btn('#bPhoto', () => bus.emit('photo'));
  btn('#bMute', () => { G.mute = !G.mute; $('#bMute').textContent = G.mute ? '🔇' : '🔊'; });
  $('#actCancel').onclick = () => { G.player.cancelAction(); G.player.stopWalk(); };
  bus.on('moodlets', renderMoodlets);
}
let hudT = 0;
export function updateHUD(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = .25;
  const P = G.player; if (!P) return;
  for (const [k] of NEEDS) { const el = $('#nb-' + k); const v = P.needs[k]; el.style.width = v + '%'; el.style.background = v > 60 ? '#6fcf7f' : v > 30 ? '#f2c14e' : '#ef6a5b'; }
  $('#clock').textContent = clockStr(); $('#day').textContent = DAYS[weekday()] + ', dzień ' + (Math.floor(G.minutes / 1440) + 1);
  $('#money').textContent = fmtMoney(G.money);
  const m = P.mood(); const mood = $('#mood');
  mood.textContent = m > 50 ? '😍' : m > 20 ? '😊' : m > -10 ? '🙂' : m > -40 ? '😕' : '😫';
  mood.title = 'Nastrój: ' + Math.round(m);
  $('#moodBar').style.width = (m + 100) / 2 + '%'; $('#moodBar').style.background = m > 20 ? '#6fcf7f' : m > -20 ? '#f2c14e' : '#ef6a5b';
  $('#pname').textContent = P.name + (P.preg?.known ? ' 🤰' : '');
  $('#pjob').textContent = LEVELS[P.job.level][0] + ' · Randstad · Workstream AI';
  const a = P.action; const q = $('#actionQ');
  if (a || P.pendingLabel) { q.style.display = 'flex'; $('#actLabel').textContent = (a ? (a.icon || '⏳') + ' ' + a.label : '🚶 ' + P.pendingLabel); $('#actProg').style.width = a ? (a.until ? 50 + Math.sin(performance.now() / 500) * 10 : Math.min(100, a.elapsed / a.dur * 100)) + '%' : '0%'; }
  else q.style.display = 'none';
  const d = G.date; const db = $('#dateBox');
  if (d) { db.style.display = 'block'; db.innerHTML = `🌹 Randka z <b>${d.npc.first}</b> · ${Math.max(0, Math.round((d.until - G.minutes) / 60 * 10) / 10)} h · wynik <b>${Math.round(d.score)}</b>`; } else db.style.display = 'none';
  if (G.minutes % 30 < 1) renderMoodlets();
}
function renderMoodlets() {
  const P = G.player; if (!P) return;
  $('#moodlets').innerHTML = P.moodlets.map(m => `<span class="ml ${m.mood >= 0 ? 'pos' : 'neg'}" title="${m.label} (${m.mood > 0 ? '+' : ''}${m.mood})">${m.icon}<small>${m.label}</small></span>`).join('');
}

// ================= MENU OBIEKTÓW =================
export function openMenu(x, y, title, items, onPick) {
  const el = $('#objMenu');
  el.innerHTML = `<div class="omt">${esc(title)}</div>` + items.map((it, i) => `<button data-i="${i}" ${it.disabled ? 'disabled title="' + esc(it.disabled) + '"' : ''}><span>${it.icon || '•'}</span>${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('') + `<button class="cancel" data-i="-1">✖ Anuluj</button>`;
  el.style.display = 'block';
  const w = 260, h = Math.min(innerHeight - 20, items.length * 42 + 80);
  el.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + 'px'; el.style.top = clamp(y - 20, 60, innerHeight - h - 8) + 'px';
  el.querySelectorAll('button').forEach(b => b.onclick = ev => { ev.stopPropagation(); el.style.display = 'none'; const i = +b.dataset.i; if (i >= 0) onPick(items[i]); });
}
export function closeMenu() { $('#objMenu').style.display = 'none'; }
export function objMenu(o, x, y) {
  const acts = objectActions(o);
  if (!acts.length) { notify(`${o.def.name}${o.owner === 'player' ? '' : ' (miasto)'} – brak czynności`, '🪑'); return; }
  openMenu(x, y, o.def.name, acts, a => G.player.doAction(a));
}
export function catMenu(c, x, y) {
  const items = catActions(c);
  if (c.stray) items.push({ label: G.cats.length >= 6 ? 'Adoptuj (masz już 6 kotów)' : `Adoptuj ${c.name} 🏡`, icon: '🏡', instant: true, end: () => {
    if (G.cats.length >= 6) return notify('W domu jest już 6 kotów – więcej się nie zmieści 😹', '🐈', 'bad');
    if (c.affection < 45) { say(c, '*patrzy nieufnie* Mrr?', 2.5); return notify(`${c.name} jeszcze Ci nie ufa (💗 ${Math.round(c.affection)}/45). Pogłaszcz i pobaw się z nim(nią) częściej!`, '🐾', 'bad'); }
    c.stray = false; G.strays.splice(G.strays.indexOf(c), 1); G.cats.push(c); c.follow = true; c.needs.fur = 80;
    G.flags.adopted = [...(G.flags.adopted || []), { name: c.name, coat: c.coat, long: c.long, female: c.female }];
    say(c, 'MIAU! ♡ *idzie za Tobą do domu*', 3); notify(`${c.name} zamieszka z Tobą, Peją i Kocinem! 🏡🐾`, '🐈', 'love');
  } });
  const ct = c.stray ? (c.female ? 'kotka z miasta' : 'kot z miasta') : c.long ? 'długowłosa' : 'krótkowłosy';
  openMenu(x, y, `${c.name} (${ct}) · 💗 ${Math.round(c.affection)}`, items, a => {
    if (a.instant) { a.end(); return; }
    G.player.doAction(a);
  });
}
export function kidMenu(k, x, y) { openMenu(x, y, `${k.name} · ${k.stage === 'baby' ? 'niemowlę 👶' : k.stage === 'toddler' ? 'maluch 🧸' : 'dziecko 🎒'}`, kidActions(k), a => G.player.doAction(a)); }

// ================= PANEL ROZMOWY =================
let socCat = 'friendly';
export function initSocialPanel() {
  bus.on('socialOpen', n => { $('#chatLog').innerHTML = ''; renderSocial(n); $('#social').classList.add('on'); });
  bus.on('socialUpdate', n => renderSocial(n));
  bus.on('socialClose', () => $('#social').classList.remove('on'));
  bus.on('chatLog', (who, text, cls) => { const l = $('#chatLog'); const d = document.createElement('div'); d.className = 'cl ' + cls; d.innerHTML = `<b>${esc(who)}:</b> ${esc(text)}`; l.appendChild(d); l.scrollTop = l.scrollHeight; });
  $('#socClose').onclick = () => endSocial();
  $('#chatForm').onsubmit = e => { e.preventDefault(); const v = $('#chatIn').value; $('#chatIn').value = ''; freeChat(v); };
}
function bar(v, color) { const p = (v + 100) / 2; return `<div class="rbar"><i style="left:50%;width:0"></i><b style="${v >= 0 ? `left:50%;width:${p - 50}%` : `left:${p}%;width:${50 - p}%`};background:${v >= 0 ? color : '#ef6a5b'}"></b></div>`; }
export function renderSocial(n) {
  if (!n) return; const r = n.rel;
  const traits = n.def.traits.filter(t => r.known.includes('trait:' + t)).map(t => `<span class="tag" title="${TRAITS[t].desc}">${TRAITS[t].icon} ${TRAITS[t].name}</span>`).join('') || '<span class="tag dim">cechy: ??? (zapytaj o charakter)</span>';
  const likes = n.def.likes.filter(t => r.known.includes('like:' + t)).map(t => `<span class="tag pos">👍 ${TOPICS.find(x => x[0] === t)[1]}</span>`).join('') + n.def.dislikes.filter(t => r.known.includes('dislike:' + t)).map(t => `<span class="tag neg">👎 ${TOPICS.find(x => x[0] === t)[1]}</span>`).join('');
  $('#socHead').innerHTML = `<div class="sname">${n.name} <small>${n.def.age} l.</small></div><div class="sstat">${relStatus(n)}${r.known.includes('job') || ['office', 'boss'].includes(n.def.role) ? ' · ' + n.def.job : ''}</div>
    <div class="rrow">💚 Przyjaźń ${bar(r.friend, '#6fcf7f')}<span>${Math.round(r.friend)}</span></div>
    <div class="rrow">💗 Romans ${bar(r.romance, '#ef7fb0')}<span>${Math.round(r.romance)}</span></div>
    <div class="tags">${traits}${likes}</div>`;
  $('#socTabs').innerHTML = SOCIAL_CATS.map(([id, l]) => `<button class="${socCat === id ? 'on' : ''}" data-c="${id}">${l}</button>`).join('');
  $('#socTabs').querySelectorAll('button').forEach(b => b.onclick = () => { socCat = b.dataset.c; renderSocial(n); });
  const list = INTERACTIONS.filter(I => I.cat === socCat);
  $('#socList').innerHTML = list.map(I => {
    const av = availability(I, n); const p = av === true ? chance(I, n) : 0;
    const known = I.topic && (r.known.includes('like:' + I.topic) ? ' 👍' : r.known.includes('dislike:' + I.topic) ? ' 👎' : '');
    return `<button class="si ${av === true ? '' : 'lock'}" data-id="${I.id}" title="${av === true ? 'Szansa: ' + chanceLabel(p) : esc(av)}"><span>${I.icon}</span><em>${I.label}${known || ''}</em><small>${av === true ? `<i class="ch" style="background:hsl(${p * 120},65%,50%)"></i>${chanceLabel(p)}` : '🔒 ' + esc(av)}</small></button>`;
  }).join('');
  $('#socList').querySelectorAll('button').forEach(b => b.onclick = () => doInteraction(b.dataset.id));
}

// ================= MODALE =================
function modal(title, html, wide) {
  const m = $('#modal'); m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}"><div class="mh"><b>${title}</b><button class="mx">✖</button></div><div class="mb">${html}</div></div>`;
  m.classList.add('on'); m.querySelector('.mx').onclick = closeModal; m.onclick = e => { if (e.target === m) closeModal(); };
  return m.querySelector('.mb');
}
export function closeModal() { $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; }

function openRelationships() {
  const met = G.npcs.filter(n => n.rel.met).sort((a, b) => (b.rel.friend + b.rel.romance) - (a.rel.friend + a.rel.romance));
  const pt = partner();
  let h = `<div class="relgrid">`;
  for (const c of G.cats) h += `<div class="rel"><div class="av cat">🐈‍⬛</div><div><b>${c.name}</b> <small>${c.long ? 'tuxedo, długi włos' : 'tuxedo, krótki włos'}</small><div class="rrow">💗 ${bar(c.affection * 2 - 100, '#ef7fb0')}</div><small>Głód ${Math.round(c.needs.hunger)} · Zabawa ${Math.round(c.needs.fun)} · Czułość ${Math.round(c.needs.love)}${c.long ? ' · Futro ' + Math.round(c.needs.fur) : ''}</small></div></div>`;
  for (const k of G.kids) h += `<div class="rel"><div class="av">👶</div><div><b>${k.name}</b> <small>${k.stage === 'baby' ? 'niemowlę' : k.stage === 'toddler' ? 'maluch' : 'dziecko'}</small><div class="rrow">💛 ${bar(k.affection * 2 - 100, '#f2c14e')}</div></div></div>`;
  for (const n of met) h += `<div class="rel clickable" data-id="${n.id}"><div class="av" style="background:${n.look.shirt}">${n.def.g === 'f' ? '👩' : '👨'}</div><div><b>${n.name}</b> <small>${relStatus(n)}${n === pt ? ' ❤️' : ''}${n.livesWithPlayer ? ' 🏡' : ''}</small><div class="rrow">💚 ${bar(n.rel.friend, '#6fcf7f')}</div><div class="rrow">💗 ${bar(n.rel.romance, '#ef7fb0')}</div></div></div>`;
  if (!met.length) h += `<p class="dim">Nie znasz jeszcze nikogo. Wyjdź z domu, kliknij na kogoś i się przedstaw! 👋</p>`;
  h += `</div><p class="dim">Wszyscy mieszkańcy: ${G.npcs.length}. Poznani: ${met.length}. Kliknij osobę, by ją znaleźć na mapie.</p>`;
  const b = modal('❤️ Związki i rodzina', h, true);
  b.querySelectorAll('[data-id]').forEach(el => el.onclick = () => { const n = G.npcs.find(x => x.id === el.dataset.id); closeModal(); bus.emit('focusOn', n); });
}
function openCareer() {
  const P = G.player, j = P.job; const pr = PROJECTS[j.project % PROJECTS.length];
  const phase = Math.min(4, Math.floor(j.progress / 25));
  let h = `<div class="career"><div class="big">💼 ${LEVELS[j.level][0]}</div><div>Randstad · budowanie aplikacji · pn–pt 9:00–17:00 · <b>${fmtMoney(salary())}/dzień</b></div>
  <div class="rrow">Wydajność dziś ${bar(j.perf, '#6fcf7f')}<span>${Math.round(j.perf)}</span></div>
  <div class="rrow">Do awansu <div class="pbar"><i style="width:${clamp(j.promo, 0, 100)}%"></i></div><span>${Math.round(clamp(j.promo, 0, 100))}%</span></div>
  <h4>${pr.icon} Aktualny projekt: ${pr.name}</h4><div class="phases">${PHASES.map((p, i) => `<span class="${i < phase ? 'done' : i === phase ? 'cur' : ''}">${p}</span>`).join('')}</div>
  <div class="pbar big"><i style="width:${Math.min(100, j.progress)}%"></i></div><p>Wydane aplikacje: <b>${j.apps}</b></p>
  <h4>Ścieżka kariery</h4><ol class="ladder">${LEVELS.map((l, i) => `<li class="${i === j.level ? 'cur' : i < j.level ? 'done' : ''}">${l[0]} <small>${fmtMoney(Math.round(l[1] * (G.flags.raise || 1)))}/dz.</small></li>`).join('')}</ol>
  <h4>Umiejętności</h4><div class="skills">${SKILLS.map(([k, l, ic]) => `<div>${ic} ${l}<div class="pbar"><i style="width:${P.skills[k] * 10}%"></i></div><small>${Math.floor(P.skills[k])}/10</small></div>`).join('')}</div>
  <p class="dim">W biurze kliknij dowolne biurko z laptopem: koduj, rób code review, stand-up, demo, minigry. Zdalnie: komputer w domu. Gadaj ze współpracownikami (zakładka 💻 Praca w rozmowie).</p>
  <button class="btn" id="taxiOffice">🚕 Taxi do biura (20 zł)</button></div>`;
  const b = modal('💼 Kariera w IT', h, true);
  b.querySelector('#taxiOffice').onclick = () => { closeModal(); taxi('office'); };
}
export function taxi(k) {
  if (G.money < 20) return notify('Brak pieniędzy na taxi', '🚕', 'bad');
  G.money -= 20; const p = PLACES[k].entry; G.player.cancelAction(); G.player.stopWalk(); endSocial();
  bus.emit('fadeQuick'); G.player.setPos(p.x, p.z); G.minutes += 12;
  G.npcs.filter(n => n.follow).forEach(n => n.setPos(p.x + 1, p.z + .5));
  G.cats.filter(c => c.follow).forEach(c => { c.pos.x = p.x - 1; c.pos.z = p.z; c.path = null; });
  notify(`Dojechałaś: ${PLACES[k].name}`, '🚕');
}
function openMap() {
  const now = hour();
  const info = { office: 'pn–pt 9–17 · praca', cafe: '7–21 · kawa, ciasto, randki', neon: 'wieczorem 19–3 · taniec, drinki, flirt', plaza: 'fontanna, ławki', park: 'spacer, altana ślubna, trenerka', home: 'Twój dom' };
  const h = `<div class="mapgrid">${Object.entries(PLACES).map(([k, p]) => { const ppl = G.npcs.filter(n => !n.hidden && n.pos.x >= p.x0 && n.pos.x < p.x1 && n.pos.z >= p.z0 && n.pos.z < p.z1).length; return `<button class="mapb" data-k="${k}"><b>${p.name}</b><small>${info[k]}</small><small>👥 teraz: ${ppl} os.</small></button>`; }).join('')}</div>
  <p class="dim">Taxi kosztuje 20 zł i zajmuje kwadrans. Możesz też iść pieszo – to Twoje miasteczko: <b>${G.townName}</b>.</p><canvas id="minimap" width="600" height="480"></canvas>`;
  const b = modal('🗺️ Mapa i taxi', h, true);
  b.querySelectorAll('[data-k]').forEach(el => el.onclick = () => { closeModal(); taxi(el.dataset.k); });
  bus.emit('drawMinimap', b.querySelector('#minimap'));
}
function openPhone() {
  const contacts = G.npcs.filter(n => n.rel.phone);
  let h = `<div class="phone"><div class="pgrid">
    <button class="btn" id="pizza">🍕 Zamów pizzę (45 zł)</button><button class="btn" id="sushi">🍣 Zamów sushi (70 zł)</button>
    <button class="btn" id="shop">🛍️ Zakupy online: nowy ciuch (+ nastrój, 120 zł)</button><button class="btn" id="party">🎉 Zorganizuj imprezę w domu (200 zł)</button></div><h4>Kontakty</h4>`;
  if (!contacts.length) h += `<p class="dim">Brak kontaktów. Wymień się numerem w rozmowie (zakładka Przyjazne).</p>`;
  for (const n of contacts) h += `<div class="contact"><b>${n.name}</b> <small>${relStatus(n)}</small><div>
    <button class="btn s" data-a="call" data-id="${n.id}">📞 Pogadaj</button><button class="btn s" data-a="invite" data-id="${n.id}">🏡 Zaproś do domu</button>
    <button class="btn s" data-a="date" data-id="${n.id}">🌹 Randka</button><button class="btn s" data-a="meet" data-id="${n.id}">📍 Spotkajmy się</button></div></div>`;
  h += '</div>';
  const b = modal('📱 Telefon', h, true);
  const P = G.player;
  b.querySelector('#pizza').onclick = () => { if (G.money < 45) return; G.money -= 45; closeModal(); setTimeout(() => { P.needs.hunger = Math.min(100, P.needs.hunger + 60); notify('Pizza dotarła! 🍕 Mniam!', '🍕'); }, 3000); };
  b.querySelector('#sushi').onclick = () => { if (G.money < 70) return; G.money -= 70; closeModal(); setTimeout(() => { P.needs.hunger = 100; P.addMoodlet('sushi', 'Sushi!', '🍣', 8, 180); notify('Sushi dotarło! 🍣', '🍣'); }, 3000); };
  b.querySelector('#shop').onclick = () => { if (G.money < 120) return; G.money -= 120; P.addMoodlet('shopping', 'Nowy ciuch!', '🛍️', 12, 300); notify('Kupiłaś nowy ciuch! Zajrzyj do szafy 😉', '🛍️'); closeModal(); };
  b.querySelector('#party').onclick = () => {
    if (G.money < 200) return; G.money -= 200; closeModal();
    const guests = G.npcs.filter(n => n.rel.friend > 5 || n.rel.met).slice(0, 8);
    guests.forEach(n => { n.setHidden(false); n.follow = false; n.stateUntil = G.minutes + 240; n.state = 'leisure'; n.walkTo(rand(14, 30), rand(16, 28), 2, ok => { if (ok) n.pose = Math.random() < .6 ? 'dance' : 'talk'; }); });
    G.flags.music = G.minutes + 240; notify(`Impreza! Zaproszeni goście (${guests.length}) są w drodze 🎉`, '🎉');
  };
  b.querySelectorAll('[data-a]').forEach(el => el.onclick = () => {
    const n = G.npcs.find(x => x.id === el.dataset.id); const a = el.dataset.a; closeModal();
    if (a === 'call') { P.needs.social = Math.min(100, P.needs.social + 20); n.rel.friend = clamp(n.rel.friend + 3, -100, 100); notify(`Pogadałaś przez telefon z ${n.first} 📞`, '📞'); P.pose = 'phone'; setTimeout(() => P.pose = 'idle', 2500); G.minutes += 15; }
    if (a === 'invite' || a === 'meet') {
      const ok = Math.random() < .35 + n.rel.friend / 120 + (n.rel.status ? .4 : 0);
      if (!ok) return notify(`${n.first}: „Sorki, nie dam rady teraz!”`, '📵');
      n.setHidden(false); n.follow = false; n.stateUntil = G.minutes + 180;
      if (n.dist(P) > 35) n.setPos(P.pos.x + rand(-10, 10), P.pos.z + 12);
      if (a === 'invite') n.walkTo(23, 42, 1.5, () => notify(`${n.first} jest pod Twoim domem! 🔔`, '🔔'));
      else n.walkTo(P.pos.x, P.pos.z, 1.5, () => { say(n, 'Hej! Jestem! 👋'); n.follow = true; });
      notify(`${n.first}: „Jasne, już idę!”`, '📱');
    }
    if (a === 'date') {
      if (n.rel.romance < 25 && !n.rel.status) return notify(`${n.first}: „Randka? Hmm… najpierw lepiej się poznajmy.”`, '📵');
      if (G.date) return notify('Już masz randkę!', '🌹');
      n.setHidden(false); if (n.dist(P) > 35) n.setPos(P.pos.x + 6, P.pos.z + 8);
      n.walkTo(P.pos.x, P.pos.z, 1.5, () => { say(n, 'Hej piękna! Gotowa? 😍'); startDate(n); });
      notify(`${n.first} jedzie na randkę z Tobą! 🌹`, '🌹', 'love');
    }
  });
}
function openHelp() {
  modal('❓ Jak grać', `<div class="help">
  <h4>🎮 Sterowanie</h4><ul>
  <li><b>Strzałki / WASD</b> – chodzenie Izabelą (Shift = bieg)</li>
  <li><b>V</b> lub 🎥 – przełącz widok: <b>z góry</b> ⇄ <b>trzecia osoba</b> (jak w Minecraft)</li>
  <li>W widoku 3. osoby <b>kamera podąża za myszką</b>: kliknij w grę, celownik + klik = interakcja, <b>Esc</b> = kursor. <b>M</b> wyłącza/włącza tryb myszki. <b>←/→</b> obraca, <b>A/D</b> krok w bok</li><li><b>H</b> lub 🧱 – ściany: automatycznie / w górze / do połowy / <b>na sam dół</b></li><li><b>N</b> lub 🍔 – zamroź potrzeby (tryb zwiedzania)</li>
  <li>W widoku z góry: <b>Q/R</b> (lub prawy przycisk myszy) obrót kamery, kółko = zoom, klik na ziemię = idź tam</li>
  <li><b>Kliknij</b> osobę, kota, mebel → menu interakcji. <b>E</b> lub <b>Spacja</b> – interakcja z najbliższą rzeczą</li>
  <li><b>1 2 3</b> – prędkość czasu, <b>P / 0</b> – pauza, <b>B</b> – tryb budowania, <b>C</b> – wygląd</li></ul>
  <h4>❤️ Życie</h4><ul><li>Dbaj o potrzeby: jedzenie (lodówka), sen (łóżko), higiena (prysznic), toaleta, zabawa i towarzystwo.</li>
  <li>Poznawaj ludzi: przedstaw się, pogadaj o tematach, które lubią (odkrywasz je w rozmowie), flirtuj, całuj, chodźcie na randki, zaręczyny, ślub w altanie, dziecko 👶. Możesz też pisać z każdym na czacie!</li>
  <li>Peja i Kocin potrzebują jedzenia (lodówka → Nakarm koty, miski), zabawy i czułości. Peję trzeba czesać!</li>
  <li>Praca w Randstad pn–pt 9–17: idź do biura albo pracuj zdalnie. Buduj aplikacje, zbieraj premie i awanse.</li></ul>
  <h4>🔨 Budowanie</h4><ul><li><b>Pokój</b> – przeciągnij prostokąt: od razu ściany i podłoga. Potem <b>Drzwi</b>!</li>
  <li><b>Farba</b> – klik na ścianę, Shift+klik = cały pokój. <b>Podłoga</b> – prostokąt lub Shift+klik = pokój.</li>
  <li><b>Meble</b> – wybierz, R obraca, klik stawia. <b>Ctrl+Z</b> cofa. „Gotowy dom” stawia urządzony domek.</li></ul>
  <p class="dim">Gra zapisuje się automatycznie co kilka minut (w przeglądarce).</p></div>`, true);
}

// ================= KREATOR WYGLĄDU (CAS) =================
let casTab = 'shirt';
export function openCAS(mode, onDone) {
  G.mode = 'cas'; const P = G.player;
  const el = $('#cas'); el.classList.add('on');
  casTab = mode === 'clothes' ? 'shirt' : (mode === 'new' ? 'body' : casTab);
  const render = () => {
    const L = P.look;
    const tabs = [['body', '🧑 Wygląd'], ['hair', '💇‍♀️ Włosy'], ['shirt', '👚 Koszule'], ['pants', '👖 Spodnie'], ['shoes', '👟 Trampki'], ['outfits', '💾 Stroje']];
    const vis = mode === 'clothes' ? tabs.filter(t => ['shirt', 'pants', 'shoes', 'outfits'].includes(t[0])) : tabs;
    let h = `<div class="ctabs">${vis.map(([id, l]) => `<button class="${casTab === id ? 'on' : ''}" data-t="${id}">${l}</button>`).join('')}</div><div class="cbody">`;
    const sw = (key, arr, valIdx = 1, labIdx = 0, val) => `<div class="cols">${arr.map((c, i) => `<span class="cdot big ${((val ?? L[key]) === (valIdx === -1 ? i : c[valIdx])) ? 'on' : ''}" data-k="${key}" data-v="${valIdx === -1 ? i : c[valIdx]}" title="${c[labIdx]}" style="background:${c[valIdx === -1 ? 1 : valIdx]}"></span>`).join('')}</div>`;
    const opts = (key, arr) => `<div class="opts">${arr.map(([v, l]) => `<button class="${L[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
    if (casTab === 'body') {
      h += `<label>Imię</label><input id="casName" value="${esc(P.name)}" maxlength="20">`;
      h += `<label>Karnacja</label>${sw('skin', SKIN)}<label>Kolor oczu</label>${sw('eyes', EYES, 0, 1)}`;
      h += `<label>Okulary</label>${opts('glasses', GLASSES)}<label>Pomadka</label><div class="cols">${LIPS.map(([c, l]) => `<span class="cdot big ${L.lips === c ? 'on' : ''}" data-k="lips" data-v="${c}" title="${l}" style="background:${c || '#eee'}">${c ? '' : '✖'}</span>`).join('')}</div>`;
    } else if (casTab === 'hair') {
      h += `<label>Fryzura</label>${opts('hairStyle', L.gender === 'f' ? HAIR_STYLES_F : HAIR_STYLES_M)}<label>Kolor włosów</label>${sw('hair', HAIR_COLORS)}`;
    } else if (casTab === 'shirt') {
      h += `<label>Fason <small>trendy 2026: oversize, flanela, popelina, golfy</small></label>${opts('shirtStyle', SHIRT_STYLES)}<label>Kolor koszuli <small>(${SHIRT_COLORS.length} kolorów — maślany żółty i lodowy błękit to hity sezonu)</small></label>${sw('shirt', SHIRT_COLORS)}`;
    } else if (casTab === 'pants') {
      h += `<label>Fason (${PANTS_STYLES.length}) <small>szerokie nogawki rządzą!</small></label>${opts('pantsStyle', PANTS_STYLES)}<label>Kolor / materiał (${PANTS_COLORS.length})</label>${sw('pants', PANTS_COLORS, -1)}`;
    } else if (casTab === 'shoes') {
      h += `<label>Trampki old skool – ${SHOES.length} kolorów 😍</label><div class="shoes">${SHOES.map((s, i) => `<button class="shoe ${L.shoes === i ? 'on' : ''}" data-k="shoes" data-v="${i}"><i style="background:${s[4] === 'checker' ? `repeating-conic-gradient(${s[1]} 0 25%, #fff 0 50%) 0 0/8px 8px` : s[4] === 'rainbow' ? 'linear-gradient(90deg,#e46f22,#f1e09a,#9fb393,#9cc6ea,#b9a6dc)' : s[1]}"><u style="border-color:${s[2]}"></u></i><small>${s[0]}</small></button>`).join('')}</div>`;
    } else if (casTab === 'outfits') {
      h += `<p>Zapisz obecny strój, aby szybko się przebierać.</p><button class="btn" id="saveOutfit">💾 Zapisz obecny strój</button><div class="outfits">${P.outfits.map((o, i) => `<div class="outfit"><button class="btn s" data-of="${i}">👗 Strój ${i + 1}</button><i style="background:${o.shirt}"></i><i style="background:${PANTS_COLORS[o.pants][1]}"></i><i style="background:${SHOES[o.shoes][1]}"></i><button class="btn s" data-del="${i}">✖</button></div>`).join('') || '<p class="dim">Brak zapisanych strojów.</p>'}</div>`;
    }
    h += `</div><div class="cfoot"><button class="btn" id="casRand">🎲 Losowy strój</button><button class="btn primary" id="casDone">✔ Gotowe</button></div>`;
    $('#casPanel').innerHTML = h;
    $('#casPanel').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { casTab = b.dataset.t; render(); });
    $('#casPanel').querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k; let v = b.dataset.v; if (k === 'pants' || k === 'shoes') v = +v;
      P.look[k] = v; P.build(); render();
    });
    const nm = $('#casName'); if (nm) nm.oninput = () => { P.name = nm.value || 'Izabela'; };
    const so = $('#saveOutfit'); if (so) so.onclick = () => { P.outfits.push({ shirtStyle: P.look.shirtStyle, shirt: P.look.shirt, pantsStyle: P.look.pantsStyle, pants: P.look.pants, shoes: P.look.shoes }); render(); };
    $('#casPanel').querySelectorAll('[data-of]').forEach(b => b.onclick = () => { Object.assign(P.look, P.outfits[+b.dataset.of]); P.build(); render(); });
    $('#casPanel').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { P.outfits.splice(+b.dataset.del, 1); render(); });
    $('#casRand').onclick = () => { P.look.shirtStyle = pick(SHIRT_STYLES)[0]; P.look.shirt = pick(SHIRT_COLORS)[1]; P.look.pantsStyle = pick(PANTS_STYLES)[0]; P.look.pants = Math.floor(Math.random() * PANTS_COLORS.length); P.look.shoes = Math.floor(Math.random() * SHOES.length); P.build(); render(); };
    $('#casDone').onclick = () => { el.classList.remove('on'); G.mode = 'live'; bus.emit('casClosed'); onDone && onDone(); };
  };
  render();
}

// ================= MINIGRY =================
export function minigame(kind) {
  const el = $('#mini'); el.classList.add('on'); G.paused = true;
  let score = 0, t = 20;
  const code = ['function buildApp() {', '  const [user, setUser] = useState(null);', '  useEffect(() => { fetchData(); }, []);', '  // TODO: naprawić bug w koszyku', '  return <App theme="sage" />;', '}', 'export default buildApp;', 'await deploy({ env: "prod" });'];
  if (kind === 'bugs') {
    el.innerHTML = `<div class="mg"><div class="mgh">🐛 Łap bugi! Klikaj w robaczki zanim uciekną. <b id="mgT">20</b>s · Złapane: <b id="mgS">0</b></div><div class="code" id="mgArea">${code.map(l => `<div>${esc(l)}</div>`).join('')}</div></div>`;
    const area = $('#mgArea');
    const spawn = () => {
      const b = document.createElement('div'); b.className = 'bug'; b.textContent = pick(['🐛', '🐞', '🪲', '🐜']);
      b.style.left = rand(5, 90) + '%'; b.style.top = rand(5, 85) + '%'; area.appendChild(b);
      const dx = rand(-1, 1), dy = rand(-1, 1); let life = 0;
      const mv = setInterval(() => { life++; b.style.left = clamp(parseFloat(b.style.left) + dx * 1.2, 0, 95) + '%'; b.style.top = clamp(parseFloat(b.style.top) + dy * 1.2, 0, 90) + '%'; if (life > 45) { clearInterval(mv); b.remove(); } }, 50);
      b.onpointerdown = () => { score++; $('#mgS').textContent = score; b.textContent = '💥'; clearInterval(mv); setTimeout(() => b.remove(), 200); };
    };
    const sp = setInterval(spawn, 550);
    const tm = setInterval(() => { t--; $('#mgT').textContent = t; if (t <= 0) { clearInterval(sp); clearInterval(tm); end(); } }, 1000);
  } else {
    const words = ['const', 'useState', 'fetch()', 'git push', 'npm install', 'async', 'await', 'return', 'export', 'import', 'props', 'map()', 'filter()', 'deploy', 'commit', 'merge', 'docker', 'kubectl', 'python', 'prompt', 'React', 'TypeScript', 'console.log', 'onClick', 'API'];
    let cur = pick(words);
    el.innerHTML = `<div class="mg"><div class="mgh">⌨️ Sprint kodowania! Wpisz słowo i Enter. <b id="mgT">20</b>s · Wpisane: <b id="mgS">0</b></div><div class="typeword" id="mgW">${cur}</div><input id="mgIn" autocomplete="off" spellcheck="false" placeholder="pisz tutaj…"></div>`;
    const inp = $('#mgIn'); inp.focus();
    inp.oninput = () => { if (inp.value.trim() === cur) { score++; $('#mgS').textContent = score; inp.value = ''; cur = pick(words); $('#mgW').textContent = cur; } };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') inp.value = ''; };
    const tm = setInterval(() => { t--; $('#mgT').textContent = t; if (t <= 0) { clearInterval(tm); end(); } }, 1000);
  }
  function end() { el.classList.remove('on'); el.innerHTML = ''; G.paused = false; bus.emit('speed'); minigameResult(kind, score); }
}
bus.on('minigame', minigame);

export function syncNeedsBtn() {
  const b = document.querySelector('#bNeeds'); if (!b) return;
  b.textContent = G.freezeNeeds ? '🧊' : '🍔';
  b.classList.toggle('on', !!G.freezeNeeds);
  b.title = G.freezeNeeds ? 'Potrzeby zamrożone – tryb zwiedzania (kliknij lub N, aby włączyć)' : 'Potrzeby włączone – kliknij lub N, aby je zamrozić';
  document.body.classList.toggle('needs-frozen', !!G.freezeNeeds);
}
export function toggleNeeds() {
  G.freezeNeeds = !G.freezeNeeds; localStorage.setItem('mw-freeze-needs', G.freezeNeeds ? '1' : '0');
  syncNeedsBtn();
  notify(G.freezeNeeds ? 'Tryb zwiedzania: potrzeby zamrożone 🧊 – możesz spokojnie eksplorować!' : 'Potrzeby znowu działają 🍔', G.freezeNeeds ? '🧊' : '🍔');
}
