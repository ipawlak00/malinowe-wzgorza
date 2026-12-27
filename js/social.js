import * as THREE from 'three';
import { G, bus, hour, rand, randi, pick, clamp } from './state.js';
import { say, notify, floatIcon, chime } from './fx.js';
import { TOPICS, TRAITS } from './npcs.js';
import { objects, useSpot, frontDir, inLot, cellOf, placeObject, canPlace, LOT } from './world.js';
import { placeAt, PLACES, SPOTS } from './town.js';
import { Person, relStatus } from './sim.js';
import { Kit } from './kit.js';
import { HAIR_COLORS } from './data.js';

export const SOCIAL_CATS = [
  ['friendly', '😊 Przyjazne'], ['romance', '💘 Romantyczne'], ['topics', '💬 Tematy'], ['mean', '😈 Zaczepne'], ['work', '💻 Praca'], ['special', '💍 Związek i rodzina'],
];
const isPartner = r => ['partner', 'engaged', 'married'].includes(r.status);
const R = (cond, msg) => cond ? true : msg;

// ------------ Interakcje ------------
// f/r: [sukces, porażka] zmiany przyjaźni i romansu; base: szansa bazowa; fw/rw: wpływ relacji na szansę
export const INTERACTIONS = [
  // PRZYJAZNE
  { id: 'introduce', cat: 'friendly', label: 'Przedstaw się', icon: '👋', base: .92, f: [8, -2], r: [0, 0], pose: 'wave', req: (r) => R(!r.met, 'Już się znacie'),
    p: ['Cześć! Jestem {p}, dopiero co się tu przeprowadziłam.', 'Hej, jestem {p}! Mieszkam w tym domu z dwoma kotami.', 'Dzień dobry! {p}, nowa sąsiadka 😊'],
    ok: ['Miło mi! {n}. Witaj w Kociej Krainie!', 'O, nowa twarz! Jestem {n}. Fajnie, że jesteś!', 'Cześć {p}! {n}, mieszkam tu od lat. Pokażę Ci najlepszą kawę w mieście.'],
    no: ['Mhm. {n}. Spieszę się trochę.', 'Aha, cześć… {n}.'], after: (n) => { n.rel.met = true; } },
  { id: 'greet', cat: 'friendly', label: 'Przywitaj się', icon: '🙋‍♀️', base: .9, f: [3, -1], r: [0, 0], pose: 'wave', req: r => R(r.met, 'Najpierw się przedstaw'),
    p: ['Hej {n}!', 'Cześć {n}, co słychać?', 'Siemka {n}! 👋'], ok: ['Hej {p}! Dobrze Cię widzieć!', 'Cześć! Wszystko super, a u Ciebie?', 'O, {p}! Hejka!'], no: ['…cześć.', 'Mhm, hej.'] },
  { id: 'smalltalk', cat: 'friendly', label: 'Pogadaj o niczym', icon: '💬', base: .8, fw: .004, f: [5, -2], r: [0, 0], pose: 'talk',
    p: ['Ale dziś pogoda, co?', 'Widziałeś(-aś) nową knajpkę przy rynku?', 'Masz jakieś plany na weekend?', 'Też masz wrażenie, że ten tydzień trwa wiecznie?'],
    ok: ['Haha, totalnie! Ja w weekend chcę iść do parku.', 'Tak! Słyszałem, że mają genialne matcha latte.', 'Planuję w końcu się wyspać 😅', 'Oj tak, piątku przybywaj!'],
    no: ['Mhm… no.', 'Nie wiem, nie interesuje mnie to za bardzo.', '*ziewa*'] },
  { id: 'joke', cat: 'friendly', label: 'Opowiedz żart', icon: '😂', base: .65, fw: .004, f: [7, -4], r: [1, 0], pose: 'laugh', trait: { zabawny: .25, zrzeda: -.25 },
    p: ['Dlaczego programiści mylą Halloween z Bożym Narodzeniem? Bo OCT 31 = DEC 25!', 'Co robi kot w komputerze? Łapie myszki!', 'Ilu programistów trzeba do wymiany żarówki? Żadnego, to problem sprzętowy.', 'Wiesz, czemu Java ma okulary? Bo nie widzi C#!', 'Mój kot ma na imię Kocin. Bo kocin to kocin. …Dobra, to nie był żart.'],
    ok: ['HAHAHA! Dobre!', 'Hahah, muszę to opowiedzieć w pracy!', '😂 Przestań, brzuch mnie boli!', 'Hehe, okej, to było niezłe.'], no: ['…nie załapałem.', 'Suchar roku 🙄', 'Ehh. Nie.'] },
  { id: 'compliOutfit', cat: 'friendly', label: 'Pochwal stylówkę', icon: '👗', base: .78, f: [6, -2], r: [2, 0], pose: 'talk', trait: { artysta: .2 },
    p: ['Masz świetny styl! Gdzie kupiłeś(-aś) te ciuchy?', 'Super kolor, pasuje Ci!', 'Ale masz fajne buty!'], ok: ['Dziękuję! Vintage z lumpeksu 😄', 'Aww, dzięki! Ty też wyglądasz świetnie.', 'Serio? Dzięki, poprawiłaś mi dzień!'], no: ['Eee, to stare ciuchy.', 'Okej…?'] },
  { id: 'askLikes', cat: 'friendly', label: 'Zapytaj o zainteresowania', icon: '❓', base: .85, fw: .003, f: [4, -1], r: [0, 0], pose: 'talk',
    p: ['Co lubisz robić w wolnym czasie?', 'Czym się interesujesz?', 'Masz jakąś pasję?'], ok: ['Uwielbiam {like}!', 'Najbardziej kręci mnie {like}. A Ciebie?', 'Hmm… chyba {like}. I nie znoszę, jak ktoś gada o {dislike}.'], no: ['Nie chcę o tym gadać.', 'Różne rzeczy. Nieważne.'],
    after: (n, ok) => { if (ok) revealLike(n); } },
  { id: 'askJob', cat: 'friendly', label: 'Zapytaj o pracę', icon: '💼', base: .88, f: [3, -1], r: [0, 0], pose: 'talk', p: ['Czym się zajmujesz?', 'Gdzie pracujesz?'], ok: ['Jestem {job}. Lubię to!', 'Pracuję jako {job}. Bywa ciężko, ale daję radę.'], no: ['Pracuję. Tyle.'], after: (n, ok) => { if (ok && !n.rel.known.includes('job')) n.rel.known.push('job'); } },
  { id: 'askTraits', cat: 'friendly', label: 'Poznaj charakter', icon: '🔍', base: .7, fw: .005, f: [5, -2], r: [0, 0], pose: 'talk', req: r => R(r.friend > 10, 'Potrzeba przyjaźni > 10'),
    p: ['Jaki jesteś, tak naprawdę?', 'Opowiedz mi coś o sobie.'], ok: ['Wiesz, chyba jestem {trait}.', 'Przyjaciele mówią, że jestem {trait}.'], no: ['Hmm, za wcześnie na takie zwierzenia.'], after: (n, ok) => { if (ok) revealTrait(n); } },
  { id: 'gossip', cat: 'friendly', label: 'Poplotkuj', icon: '🗣️', base: .7, fw: .004, f: [7, -4], r: [0, 0], pose: 'talk', req: r => R(r.friend > 20, 'Przyjaźń > 20'), trait: { plotkarz: .3, dobry: -.15 },
    p: ['Słyszałeś(-aś), że ktoś z Randstad chodzi na randki z barmanką z Neonu?', 'Podobno Marek w weekend tańczył na rynku!', 'Wiesz, kto ostatnio kupił lodówkę retro w kolorze mięty?'], ok: ['NIE MÓW! Opowiadaj!', 'Hahah, wiedziałam!', 'Ooo, ciekawe… 👀'], no: ['Nie lubię plotek.', 'To nie moja sprawa.'] },
  { id: 'highfive', cat: 'friendly', label: 'Przybij piątkę', icon: '🙏', base: .85, fw: .003, f: [5, -3], r: [0, 0], pose: 'wave', req: r => R(r.friend > 10, 'Przyjaźń > 10'), p: ['Piąteczka! ✋'], ok: ['✋ Jeee!', 'Bum! ✋'], no: ['*zostawia Cię z ręką w powietrzu*'] },
  { id: 'hug', cat: 'friendly', label: 'Przytul przyjacielsko', icon: '🤗', base: .7, fw: .006, rw: .003, f: [8, -5], r: [2, -2], pose: 'hug', npcPose: 'hug', req: r => R(r.friend > 25 || isPartner(r), 'Przyjaźń > 25'), p: ['Chodź, uściśnij mnie!'], ok: ['*przytula mocno* 🤗', 'Aww, potrzebowałem(-am) tego.'], no: ['Ej, za blisko…', '*odsuwa się*'] },
  { id: 'deepTalk', cat: 'friendly', label: 'Zwierz się', icon: '🫶', base: .65, fw: .006, f: [12, -5], r: [2, 0], pose: 'talk', req: r => R(r.friend > 40, 'Przyjaźń > 40'),
    p: ['Wiesz… czasem czuję, że za dużo pracuję.', 'Przeprowadzka tutaj to była duża decyzja. Trochę się bałam.', 'Mogę Ci coś powiedzieć? Ufam Ci.'], ok: ['Zawsze możesz na mnie liczyć ❤️', 'Rozumiem Cię doskonale. Jestem tu dla Ciebie.', 'Dziękuję, że mi to mówisz.'], no: ['Eee… może pogadamy o czymś innym?'] },
  { id: 'phone', cat: 'friendly', label: 'Wymień się numerami', icon: '📱', base: .75, fw: .006, rw: .004, f: [4, -3], r: [1, 0], pose: 'phone', req: r => R(r.friend > 15 && !r.phone, r.phone ? 'Już macie numery' : 'Przyjaźń > 15'),
    p: ['Wymienimy się numerami?', 'Dasz mi swój numer?'], ok: ['Jasne! Pisz śmiało 📱', 'Pewnie! Zapisz mnie z serduszkiem 😉'], no: ['Hmm, może innym razem.'], after: (n, ok) => { if (ok) { n.rel.phone = true; notify(`Masz numer do: ${n.name} 📱`, '📱'); } } },
  { id: 'followMe', cat: 'friendly', label: 'Chodź ze mną', icon: '🚶', base: .75, fw: .007, rw: .004, f: [3, -2], r: [0, 0], pose: 'wave', req: (r, n) => R((r.friend > 25 || isPartner(r)) && !n.follow, n.follow ? 'Już idzie z Tobą' : 'Przyjaźń > 25'),
    p: ['Chodź ze mną, pokażę Ci coś!', 'Idziesz ze mną?'], ok: ['Jasne, prowadź!', 'Okej, idę!'], no: ['Sorki, nie mogę teraz.'], after: (n, ok) => { if (ok) { n.follow = true; notify(`${n.first} idzie z Tobą. (Przycisk „Odpraw” w panelu rozmowy)`, '🚶'); } } },
  { id: 'dismiss', cat: 'friendly', label: 'Pożegnaj się (odpraw)', icon: '👋', base: 1, f: [0, 0], r: [0, 0], pose: 'wave', req: (r, n) => R(n.follow || n.visiting, 'Nie idzie z Tobą'), p: ['Dzięki za towarzystwo, do zobaczenia!'], ok: ['Pa pa! 👋'], no: [''], after: n => { n.follow = false; n.stateUntil = 0; } },

  // ROMANTYCZNE
  { id: 'flirt', cat: 'romance', label: 'Flirtuj', icon: '😏', base: .55, fw: .003, rw: .006, f: [2, -3], r: [7, -4], romantic: true, pose: 'flirt', trait: { flirciarz: .25, niesmialy: -.15 },
    p: ['Czy to tu tak gorąco, czy to przez Ciebie? 😏', 'Masz ładny uśmiech, wiesz?', 'Często tu bywasz? Bo chyba zacznę częściej 😉', 'Hmm, coś mi się wydaje, że się polubimy.'],
    ok: ['*rumieni się* Hehe, przestań… albo nie przestawaj 😊', 'Ty też nie jesteś najgorsza 😉', 'O proszę, ktoś tu jest odważny!', 'Haha, podoba mi się Twoja bezpośredniość.'], no: ['Eee… to było dziwne.', 'Nie jestem zainteresowany(-a), sorki.', '🙄'] },
  { id: 'compliment', cat: 'romance', label: 'Komplement wyglądu', icon: '🌹', base: .6, fw: .003, rw: .006, f: [3, -2], r: [8, -4], romantic: true, pose: 'flirt', trait: { romantyk: .2 },
    p: ['Wyglądasz dziś zjawiskowo.', 'Masz piękne oczy.', 'Ten kolor idealnie do Ciebie pasuje.', 'Nie mogę oderwać od Ciebie wzroku.'], ok: ['Oh… dziękuję 😳❤️', 'Mówisz tak do wszystkich? Bo działa 😊', 'Aww, zarumieniłem(-am) się!'], no: ['Okej… dzięki?', 'Hmm. Spoko.'] },
  { id: 'wink', cat: 'romance', label: 'Puść oczko', icon: '😉', base: .6, rw: .006, f: [1, -1], r: [5, -3], romantic: true, pose: 'flirt', p: ['😉'], ok: ['*odwzajemnia oczko* 😉', 'Hehe 😊'], no: ['Coś Ci wpadło do oka?'] },
  { id: 'pickup', cat: 'romance', label: 'Tekst na podryw', icon: '🎯', base: .45, fw: .002, rw: .005, f: [3, -3], r: [6, -5], romantic: true, pose: 'flirt', trait: { zabawny: .2, zrzeda: -.2 },
    p: ['Jesteś jak dobry kod — nie mogę przestać o Tobie myśleć.', 'Czy jesteś Wi-Fi? Bo czuję połączenie.', 'Masz mapę? Zgubiłam się w Twoich oczach.', 'Jesteś commitem, którego nigdy bym nie revertowała.', 'Moje koty Cię polubiły. A one są bardzo wybredne.'],
    ok: ['HAHAHA, to było tak złe, że aż dobre 😂❤️', 'Okej, kupuję to 😄', 'Hahah, muszę przyznać — działa!'], no: ['Serio? 😬', 'Uff, to było słabe…', '*facepalm*'] },
  { id: 'sweet', cat: 'romance', label: 'Szepnij coś słodkiego', icon: '🍯', base: .6, rw: .007, f: [2, -2], r: [8, -5], romantic: true, pose: 'kiss', req: r => R(r.romance > 15 || isPartner(r), 'Romans > 15'),
    p: ['*szepcze* Lubię spędzać z Tobą czas…', '*szepcze* Myślę o Tobie częściej, niż powinnam.', '*szepcze* Jesteś wyjątkowy(-a).'], ok: ['*uśmiecha się szeroko* Ja też… 💕', '*szepcze* Ty też…', '❤️'], no: ['Eee, za szybko…'] },
  { id: 'holdHands', cat: 'romance', label: 'Weź za rękę', icon: '🤝', base: .6, rw: .007, f: [2, -3], r: [7, -6], romantic: true, pose: 'hug', npcPose: 'hug', req: r => R(r.romance > 20 || isPartner(r), 'Romans > 20'), p: ['*bierze za rękę*'], ok: ['*splata palce* 💞'], no: ['*cofa rękę*'] },
  { id: 'kissCheek', cat: 'romance', label: 'Buziak w policzek', icon: '😚', base: .6, rw: .007, f: [3, -3], r: [9, -6], romantic: true, pose: 'kiss', npcPose: 'kiss', req: r => R(r.romance > 20 || isPartner(r), 'Romans > 20'), p: ['*cmok* 😚'], ok: ['*rumieni się* Hej! 😊💕', 'Mmm, jeszcze? 😳'], no: ['Ej! Co Ty robisz?!', '*odsuwa się zszokowany(-a)*'] },
  { id: 'kiss', cat: 'romance', label: 'Pocałuj', icon: '💋', base: .5, rw: .008, f: [3, -4], r: [12, -8], romantic: true, pose: 'kiss', npcPose: 'kiss', req: r => R(r.romance > 35 || isPartner(r), 'Romans > 35'),
    p: ['*nachyla się do pocałunku*'], ok: ['*całuje czule* 💋', '💋 …wow.', '*pocałunek* Czekałem(-am) na to…'], no: ['Nie… nie jestem gotowy(-a).', '*odwraca głowę*'],
    after: (n, ok) => { if (ok && !n.rel.kissed) { n.rel.kissed = true; notify(`Pierwszy pocałunek z ${n.first}! 💋`, '💋', 'love'); G.player.addMoodlet('firstkiss', 'Pierwszy pocałunek!', '💋', 25, 480); } } },
  { id: 'makeOut', cat: 'romance', label: 'Namiętny pocałunek', icon: '🔥', base: .55, rw: .008, f: [2, -4], r: [14, -10], romantic: true, pose: 'kiss', npcPose: 'kiss', req: r => R((r.romance > 55 && r.kissed) || isPartner(r), 'Romans > 55 i pierwszy pocałunek'),
    p: ['*przyciąga bliżej*'], ok: ['🔥💋🔥', '*długi, namiętny pocałunek*'], no: ['Nie tutaj…', 'Wolniej!'] },
  { id: 'romHug', cat: 'romance', label: 'Romantyczny uścisk', icon: '💞', base: .65, rw: .007, f: [4, -3], r: [8, -5], romantic: true, pose: 'hug', npcPose: 'hug', req: r => R(r.romance > 30 || isPartner(r), 'Romans > 30'), p: ['*obejmuje czule*'], ok: ['*wtula się* 💞', 'Mmm, mogłabym tak stać godzinami.'], no: ['*sztywnieje*'] },
  { id: 'dance', cat: 'romance', label: 'Zatańcz razem', icon: '💃', base: .7, fw: .004, rw: .004, f: [6, -2], r: [6, -2], pose: 'dance', npcPose: 'dance', trait: { imprezowicz: .25 }, p: ['Zatańczysz ze mną?'], ok: ['Z przyjemnością! 💃🕺', 'Pewnie, prowadź!'], no: ['Nie umiem tańczyć…', 'Nie mam ochoty.'] },
  { id: 'confess', cat: 'romance', label: 'Wyznaj uczucia', icon: '💌', base: .5, rw: .009, f: [3, -6], r: [15, -12], romantic: true, pose: 'flirt', req: r => R(r.romance > 45, 'Romans > 45'),
    p: ['Muszę Ci coś powiedzieć… Chyba się w Tobie zakochuję.', 'Nie potrafię już tego ukrywać. Podobasz mi się. Bardzo.'], ok: ['Ja… czuję to samo! ❤️', 'Boże, myślałem(-am), że nigdy tego nie powiesz! ❤️'], no: ['Przepraszam… nie czuję tego samego.', 'Lubię Cię, ale jako przyjaciela.'] },
  { id: 'askDate', cat: 'romance', label: 'Zaproś na randkę', icon: '🌹', base: .55, fw: .003, rw: .007, f: [3, -3], r: [6, -6], romantic: true, pose: 'flirt', req: r => R((r.romance > 25 || isPartner(r)) && !G.date, G.date ? 'Trwa już randka' : 'Romans > 25'),
    p: ['Pójdziesz ze mną na randkę?', 'Może kolacja? Tylko Ty i ja?', 'Zabiorę Cię dziś w fajne miejsce. Co Ty na to?'], ok: ['Tak! Bardzo chętnie! 😍', 'Myślałem(-am), że nigdy nie zapytasz!'], no: ['Może kiedyś…', 'Nie, przepraszam.'], after: (n, ok) => ok && startDate(n) },
  { id: 'askPartner', cat: 'romance', label: 'Zaproponuj związek', icon: '💑', base: .5, fw: .004, rw: .008, f: [5, -6], r: [15, -15], romantic: true, pose: 'flirt', req: (r, n) => R(r.romance > 50 && r.friend > 25 && !isPartner(r), isPartner(r) ? 'Już jesteście razem' : 'Romans > 50, przyjaźń > 25'),
    p: ['Chcesz być ze mną? Na serio?', 'Zostaniesz moim chłopakiem/dziewczyną?'], ok: ['TAK! Tak, tak, tak! ❤️❤️❤️', 'Myślałam, że już jesteśmy 😄 Oczywiście!'], no: ['Ja… nie jestem gotowy(-a) na związek.', 'Przepraszam, ale nie.'],
    after: (n, ok) => { if (ok) { setPartner(n, 'partner'); notify(`Izabela i ${n.first} są oficjalnie parą! 💑`, '💑', 'love'); G.player.addMoodlet('inlove', 'Zakochana', '😍', 25, 1440); } } },

  // TEMATY – generowane niżej
  // ZACZEPNE
  { id: 'tease', cat: 'mean', label: 'Zaczep', icon: '😜', base: .55, fw: .004, f: [3, -6], r: [1, -2], pose: 'laugh', trait: { zabawny: .2, zrzeda: -.2 }, p: ['Ej, masz coś na nosie! …a nie, to tylko Twoja twarz 😜', 'Bawisz się w chowanego? Bo słabo Ci idzie.'], ok: ['Haha, ty mała złośnico! 😄', 'Hehe, dobra, masz mnie.'], no: ['Nie śmieszne.', 'Weź przestań.'] },
  { id: 'tickle', cat: 'mean', label: 'Połaskocz', icon: '🤭', base: .6, fw: .006, f: [5, -5], r: [3, -2], pose: 'hug', npcPose: 'laugh', req: r => R(r.friend > 30 || isPartner(r), 'Przyjaźń > 30'), p: ['*łaskocze*'], ok: ['HAHAHAHA PRZESTAŃ! 🤣'], no: ['Ej! Nie lubię tego!'] },
  { id: 'prank', cat: 'mean', label: 'Zrób psikusa', icon: '🃏', base: .45, fw: .004, f: [5, -8], r: [0, -2], pose: 'laugh', trait: { zabawny: .3, zrzeda: -.3 }, p: ['*wkłada pająka-zabawkę do kieszeni*'], ok: ['AAA! Haha, dostaniesz za to! 😂'], no: ['To było podłe!', '😠'] },
  { id: 'mock', cat: 'mean', label: 'Wyśmiej', icon: '🙃', base: .2, f: [-2, -10], r: [-2, -5], pose: 'laugh', npcPose: 'sad', p: ['Serio się tak ubrałeś(-aś)? 🙃'], ok: ['Haha, przynajmniej jestem oryginalny(-a)!'], no: ['To przykre.', '*smutnieje*'] },
  { id: 'insult', cat: 'mean', label: 'Obraź', icon: '🤬', base: .05, f: [-5, -15], r: [-5, -8], pose: 'angry', npcPose: 'angry', p: ['Jesteś najbardziej nudną osobą w tym mieście!'], ok: ['Wow. Dzięki.'], no: ['Słucham?! Jak śmiesz!', 'Spadaj!'] },
  { id: 'argue', cat: 'mean', label: 'Pokłóć się', icon: '💢', base: .1, f: [-3, -12], r: [-3, -8], pose: 'angry', npcPose: 'angry', p: ['Mam dość! Zawsze robisz to samo!'], ok: ['Okej… masz rację, przepraszam.'], no: ['To TY masz problem!', 'Nie będę tego słuchać!'] },
  { id: 'apologize', cat: 'mean', label: 'Przeproś', icon: '🙏', base: .6, fw: .003, f: [12, -2], r: [3, 0], pose: 'sad', req: r => R(r.friend < 10, 'Nie ma za co przepraszać'), p: ['Przepraszam, zachowałam się głupio.'], ok: ['Dobra… wybaczam Ci.', 'Doceniam, dzięki.'], no: ['Za późno na przeprosiny.'] },
  { id: 'slap', cat: 'mean', label: 'Spoliczkuj', icon: '✋', base: .02, f: [-10, -20], r: [-10, -15], pose: 'angry', npcPose: 'angry', req: r => R(r.friend < -20 || r.status === 'ex', 'Tylko dla wrogów'), p: ['*plask!*'], ok: ['Auć… zasłużyłem(-am).'], no: ['AŁA! Co z Tobą nie tak?!'] },

  // PRACA (współpracownicy)
  { id: 'helpBug', cat: 'work', label: 'Poproś o pomoc z bugiem', icon: '🐛', base: .75, fw: .004, f: [4, -2], r: [0, 0], pose: 'talk', req: (r, n) => R(['office', 'boss'].includes(n.def.role), 'Tylko współpracownicy'),
    p: ['Masz chwilę? Ten bug w API mnie wykańcza.', 'Zerkniesz na mój PR? Coś mi się nie zgadza w testach.'], ok: ['Jasne! O, tu brakuje await 😉', 'Spoko, to race condition. Pokażę Ci.'], no: ['Sorki, mam deadline.', 'Ogarnij sama, ja nie mam czasu.'], after: (n, ok) => { if (ok) { G.player.addSkill('prog', .3); G.player.job.perf = clamp(G.player.job.perf + 4, -100, 100); } } },
  { id: 'pair', cat: 'work', label: 'Pair programming', icon: '👩‍💻', base: .7, fw: .004, f: [7, -3], r: [2, 0], pose: 'talk', trait: { geek: .2 }, req: (r, n) => R(['office', 'boss'].includes(n.def.role), 'Tylko współpracownicy'),
    p: ['Zróbmy ten feature razem? Ja piszę, Ty patrzysz?'], ok: ['Wchodzę w to! Odpalaj VS Code.', 'Pewnie, będzie szybciej!'], no: ['Wolę pracować sam(a).'], after: (n, ok) => { if (ok) { G.player.addSkill('prog', .5); G.player.job.progress += 6; G.player.job.perf = clamp(G.player.job.perf + 5, -100, 100); } } },
  { id: 'sprint', cat: 'work', label: 'Pogadaj o sprincie', icon: '📋', base: .8, f: [4, -2], r: [0, 0], pose: 'talk', trait: { ambitny: .2 }, req: (r, n) => R(['office', 'boss'].includes(n.def.role), 'Tylko współpracownicy'),
    p: ['Jak tam Twoje taski na ten sprint?', 'Myślisz, że zdążymy z releasem?'], ok: ['Mam jeszcze dwa tickety, ale ogarnę!', 'Damy radę, jak zawsze 💪'], no: ['Nie przypominaj mi…'] },
  { id: 'complainBoss', cat: 'work', label: 'Ponarzekaj na szefa', icon: '😤', base: .6, fw: .004, f: [7, -5], r: [0, 0], pose: 'talk', trait: { zrzeda: .2, ambitny: -.3 }, req: (r, n) => R(n.def.role === 'office', 'Tylko koledzy z zespołu'),
    p: ['Znowu daily trwało godzinę…', 'Marek znowu przesunął deadline do przodu.'], ok: ['Wiem! To jakiś absurd 😤', 'Hahah, solidarność!'], no: ['Nie mów tak, on się stara.'] },
  { id: 'askRaise', cat: 'work', label: 'Poproś o podwyżkę', icon: '💰', base: .25, fw: .006, f: [0, -6], r: [0, 0], pose: 'talk', req: (r, n) => R(n.def.role === 'boss' && !G.flags.raiseAsked, 'Tylko szef, raz'),
    p: ['Marek, chciałabym porozmawiać o podwyżce.'], ok: ['Wiesz co… zasłużyłaś. +10% od jutra.'], no: ['Najpierw pokaż wyniki.'], after: (n, ok) => { G.flags.raiseAsked = true; if (ok) { G.flags.raise = (G.flags.raise || 1) * 1.1; notify('Podwyżka +10%! 💰', '💰'); } } },
  { id: 'lunch', cat: 'work', label: 'Zaproś na lunch', icon: '🥗', base: .75, fw: .004, rw: .002, f: [8, -3], r: [2, 0], pose: 'talk', req: (r, n) => R(r.friend > 10, 'Przyjaźń > 10'),
    p: ['Idziemy na lunch? Ja stawiam!'], ok: ['Jasne! Kawa i Kot?', 'Głodny jak wilk, idę!'], no: ['Mam już plany, sorki.'], after: (n, ok) => { if (ok && G.money >= 40) { G.money -= 40; G.player.needs.hunger = Math.min(100, G.player.needs.hunger + 50); } } },

  // ZWIĄZEK I RODZINA
  { id: 'moveIn', cat: 'special', label: 'Zaproponuj wspólne mieszkanie', icon: '🏡', base: .65, rw: .006, f: [5, -5], r: [10, -10], romantic: true, pose: 'flirt', req: (r, n) => R(isPartner(r) && r.romance > 60 && !n.livesWithPlayer, n.livesWithPlayer ? 'Już mieszkacie razem' : 'Para + romans > 60'),
    p: ['Może… zamieszkasz ze mną? Peja i Kocin Cię uwielbiają.'], ok: ['Tak! Pakuję się dziś! 🏡❤️'], no: ['To dla mnie za szybko…'],
    after: (n, ok) => { if (ok) { n.livesWithPlayer = true; n.stateUntil = 0; G.money += 3000; notify(`${n.first} wprowadza się do Ciebie! Wnosi też oszczędności: +3000 zł`, '🏡', 'love'); } } },
  { id: 'propose', cat: 'special', label: 'Oświadcz się 💍', icon: '💍', base: .55, rw: .008, f: [10, -10], r: [20, -20], romantic: true, pose: 'pet', npcPose: 'flirt', req: r => R(r.status === 'partner' && r.romance > 75, r.status === 'engaged' || r.status === 'married' ? 'Już po oświadczynach' : 'Para + romans > 75'),
    p: ['*klęka* Wyjdziesz za mnie? 💍', '*klęka na jedno kolano* Czy zostaniesz moją… na zawsze?'], ok: ['TAAAK! O mój Boże, TAK! 💍😭❤️'], no: ['Ja… przepraszam. Nie jestem gotowy(-a).'],
    after: (n, ok) => { if (ok) { setPartner(n, 'engaged'); notify(`Zaręczyny! ${n.first} powiedział(a) TAK! 💍`, '💍', 'love'); G.player.addMoodlet('engaged', 'Zaręczona!', '💍', 30, 2880); confetti(); } } },
  { id: 'wedding', cat: 'special', label: 'Weźmy ślub w altanie!', icon: '💒', base: .97, f: [15, 0], r: [20, 0], pose: 'kiss', npcPose: 'kiss', req: r => R(r.status === 'engaged', 'Najpierw zaręczyny'),
    p: ['Kochanie… zróbmy to. Dziś. W altanie w parku!'], ok: ['Tak! Lecimy! 💒'], no: [''], after: (n, ok) => ok && wedding(n) },
  { id: 'woohoo', cat: 'special', label: 'Romantyczna noc ❤️', icon: '🔥', base: .75, rw: .006, f: [5, -3], r: [12, -8], romantic: true, pose: 'flirt', req: (r, n) => R((isPartner(r) || r.romance > 65) && homeBedAvail(), !homeBedAvail() ? 'Potrzebne podwójne łóżko w domu i bycie w domu' : 'Romans > 65 lub związek'),
    p: ['*szepcze* Może pójdziemy do sypialni…? 😏'], ok: ['*bierze Cię za rękę* Prowadź… ❤️'], no: ['Nie dziś, kochanie.'], after: (n, ok) => ok && bedScene(n, false) },
  { id: 'tryBaby', cat: 'special', label: 'Starajmy się o dziecko 👶', icon: '👶', base: .8, rw: .006, f: [6, -5], r: [12, -8], romantic: true, pose: 'flirt', req: (r, n) => R(isPartner(r) && r.romance > 55 && homeBedAvail() && !G.player.preg, G.player.preg ? 'Izabela jest już w ciąży 🤰' : !isPartner(r) ? 'Tylko w związku' : !homeBedAvail() ? 'Potrzebne podwójne łóżko i bycie w domu' : 'Romans > 55'),
    p: ['Kochanie… co powiesz na małego bobasa? 👶'], ok: ['Marzę o tym! Chodźmy ❤️👶', 'Tak… zróbmy to!'], no: ['Jeszcze nie teraz… Daj mi czas.'], after: (n, ok) => ok && bedScene(n, true) },
  { id: 'breakup', cat: 'special', label: 'Zerwij', icon: '💔', base: 1, f: [-25, -25], r: [-60, -60], pose: 'sad', npcPose: 'sad', req: r => R(isPartner(r), 'Nie jesteście razem'),
    p: ['Musimy porozmawiać… To koniec.'], ok: ['Co?! Dlaczego?! 😭'], no: [''], after: n => { n.rel.status = 'ex'; n.livesWithPlayer = false; n.follow = false; G.player.addMoodlet('breakup', 'Złamane serce', '💔', -30, 1440); notify(`Izabela i ${n.first} rozstali się. 💔`, '💔', 'bad'); } },
];

// Tematy rozmów
for (const [t, label] of TOPICS) {
  INTERACTIONS.push({ id: 'topic_' + t, topic: t, cat: 'topics', label: label, icon: label.split(' ')[0], base: .7, fw: .003, f: [6, -4], r: [1, -1], pose: 'talk', p: TOPIC_LINES(t), ok: [], no: [] });
}
function TOPIC_LINES(t) {
  return ({
    praca: ['Jak Ci idzie w pracy?', 'Myślisz czasem o zmianie pracy?'], it: ['Testowałeś(-aś) już nowe modele AI do kodowania?', 'React czy Vue? Tylko szczerze!', 'Piszę aplikację w TypeScripcie, mega się wkręciłam.'],
    koty: ['Mam dwa tuxedo: Peję i Kocina! Chcesz zobaczyć zdjęcia?', 'Peja ma takie długie futro, że czeszę ją codziennie 😅', 'Kocin wczoraj zjadł mi pół kanapki…'],
    moda: ['Widziałeś(-aś), że wracają szerokie spodnie i flanelowe koszule?', 'Mam chyba z dziesięć par trampek old skool w różnych kolorach 😅', 'Maślany żółty to kolor tego roku, serio!'],
    muzyka: ['Czego ostatnio słuchasz?', 'Byłeś(-aś) na jakimś koncercie?'], filmy: ['Oglądasz coś teraz?', 'Polecisz mi jakiś serial?'],
    podroze: ['Gdzie chciałbyś(-abyś) polecieć?', 'Byłam w Lizbonie, zakochałam się!'], jedzenie: ['Najlepsza kuchnia świata? Ja stawiam na japońską.', 'Umiesz gotować?'],
    sport: ['Trenujesz coś?', 'Chodzisz na siłownię?'], sztuka: ['Byłeś(-aś) w galerii na rynku?', 'Lubisz malować?'], gry: ['Grasz w coś teraz?', 'Konsola czy PC?'],
    ksiazki: ['Co ostatnio czytasz?', 'Masz ulubioną książkę?'], wnetrza: ['Urządzam dom: trawertyn, szałwia, krzywizny… Co myślisz?', 'Lamele na ścianie — tak czy nie?'],
  })[t];
}
const TOPIC_RESP = {
  like: ['O tak! To mój ulubiony temat! 😍', 'Mogłabym o tym gadać godzinami!', 'Serio też to lubisz?! Musimy pogadać dłużej!', 'Uwielbiam to! Mamy wspólny temat 🙌'],
  dislike: ['Ugh, nudy…', 'Wolałbym(-abym) nie gadać o tym.', 'Serio? Zmieńmy temat.', '*przewraca oczami*'],
  neutral: ['Hmm, ciekawe!', 'No, w sumie fajnie.', 'Nie znam się za bardzo, ale opowiadaj.', 'Mhm, okej!'],
};
export const IMAP = Object.fromEntries(INTERACTIONS.map(i => [i.id, i]));

function revealLike(n) {
  const unknown = n.def.likes.filter(l => !n.rel.known.includes('like:' + l));
  const l = unknown.length ? pick(unknown) : pick(n.def.likes);
  if (!n.rel.known.includes('like:' + l)) { n.rel.known.push('like:' + l); notify(`${n.first} lubi temat: <b>${TOPICS.find(t => t[0] === l)[1]}</b>`, '💡'); }
  if (!n.rel.known.includes('dislike:' + n.def.dislikes[0]) && Math.random() < .5) { n.rel.known.push('dislike:' + n.def.dislikes[0]); notify(`${n.first} nie lubi: <b>${TOPICS.find(t => t[0] === n.def.dislikes[0])[1]}</b>`, '🚫'); }
  return l;
}
function revealTrait(n) {
  const unknown = n.def.traits.filter(t => !n.rel.known.includes('trait:' + t));
  const t = unknown.length ? pick(unknown) : pick(n.def.traits);
  if (!n.rel.known.includes('trait:' + t)) { n.rel.known.push('trait:' + t); notify(`Cecha ${n.first}: <b>${TRAITS[t].icon} ${TRAITS[t].name}</b> – ${TRAITS[t].desc}`, TRAITS[t].icon); }
  return t;
}
function setPartner(n, status) {
  // tylko jeden partner
  for (const o of G.npcs) if (o !== n && isPartner(o.rel)) { o.rel.status = 'ex'; o.livesWithPlayer = false; o.rel.romance -= 40; notify(`${o.first} jest zdruzgotany(-a), że wybrałaś kogoś innego 💔`, '💔', 'bad'); }
  n.rel.status = status;
}
export function partner() { return G.npcs.find(n => isPartner(n.rel)); }
function homeBedAvail() { return inLot(cellOf(G.player.pos.x), cellOf(G.player.pos.z)) && objects.some(o => o.owner === 'player' && o.def.double); }

// ------------ Przebieg rozmowy ------------
export function fill(s, n, extra = {}) {
  return s.replaceAll('{n}', n.first).replaceAll('{p}', G.player.name).replaceAll('{job}', n.def.job.toLowerCase())
    .replaceAll('{like}', extra.like ? TOPICS.find(t => t[0] === extra.like)[1].split(' ').slice(1).join(' ').toLowerCase() : 'różne rzeczy')
    .replaceAll('{dislike}', TOPICS.find(t => t[0] === n.def.dislikes[0])[1].split(' ').slice(1).join(' ').toLowerCase())
    .replaceAll('{trait}', extra.trait ? TRAITS[extra.trait].name.toLowerCase() : 'sobą');
}
export function availability(I, n) {
  if (!I.req) return true;
  return I.req(n.rel, n);
}
export function chance(I, n) {
  const r = n.rel, P = G.player;
  let p = I.base + r.friend * (I.fw || 0) + r.romance * (I.rw || 0) + P.skills.charisma * .02 + n.npcMood / 250 + P.mood() / 500;
  if (I.trait) for (const t of n.def.traits) p += I.trait[t] || 0;
  if (I.romantic) {
    p = p * (.25 + n.def.attraction * .9);
    if (isPartner(r)) p += .35;
    if (P.needs.hygiene < 25) p -= .15;
    if (r.friend < -10) p -= .3;
    if (!r.met) p -= .15;
    if (r.friend < 10 && r.romance < 10 && I.rw) p -= .08;
  }
  if (I.topic) { if (n.def.likes.includes(I.topic)) p += .3; if (n.def.dislikes.includes(I.topic)) p -= .5; }
  if (n.lastI === I.id && G.minutes - n.lastIT < 60) p -= .25;
  if (n.state === 'work' && I.cat !== 'work' && I.romantic) p -= .1;
  return clamp(p, .03, .97);
}
export function chanceLabel(p) { return p > .8 ? 'pewne' : p > .6 ? 'duża szansa' : p > .4 ? 'może się udać' : p > .2 ? 'ryzykowne' : 'bardzo ryzykowne'; }

export function openSocial(n) {
  if (G.socialTarget && G.socialTarget !== n) endSocial();
  G.socialTarget = n; n.busy = true; n.path = null;
  if (n.pose !== 'sit') n.pose = 'idle';
  if (n.hidden) n.setHidden(false);
  const P = G.player; P.cancelAction(true);
  if (P.dist(n) > 1.5) P.walkTo(n.pos.x, n.pos.z, 1.3, () => { n.face(P.pos.x, P.pos.z); P.face(n.pos.x, n.pos.z); });
  else { n.face(P.pos.x, P.pos.z); P.face(n.pos.x, n.pos.z); }
  bus.emit('socialOpen', n);
}
export function endSocial() {
  const n = G.socialTarget; if (!n) return;
  n.busy = false; if (n.pose !== 'sit') n.pose = 'idle'; n.stateUntil = Math.min(n.stateUntil, G.minutes + 20);
  if (!n.seat && n.state !== 'work') n.stateUntil = G.minutes + 5;
  if (n.state === 'work') n.stateUntil = 0;
  G.socialTarget = null; G.socialLock = false;
  bus.emit('socialClose');
}
function log(who, text, cls = '') { bus.emit('chatLog', who, text, cls); }

export function doInteraction(id) {
  const n = G.socialTarget; const I = IMAP[id]; if (!n || !I || G.socialLock) return;
  const av = availability(I, n); if (av !== true) { notify(av, '🔒'); return; }
  const P = G.player;
  const run = () => {
    G.socialLock = true;
    n.face(P.pos.x, P.pos.z); P.face(n.pos.x, n.pos.z);
    const p = chance(I, n); const ok = Math.random() < p;
    const extra = {};
    if (I.id === 'askLikes') extra.like = pick(n.def.likes);
    if (I.id === 'askTraits') extra.trait = pick(n.def.traits);
    const pl = fill(pick(I.p), n, extra);
    P.pose = I.pose || 'talk'; say(P, pl, 3.2); log(P.name, pl, 'me');
    const npcWasSitting = n.pose === 'sit';
    setTimeout(() => {
      let resp;
      if (I.topic) { const kind = n.def.likes.includes(I.topic) ? 'like' : n.def.dislikes.includes(I.topic) ? 'dislike' : 'neutral'; resp = pick(TOPIC_RESP[kind]); if (kind !== 'neutral' && !n.rel.known.includes(kind + ':' + I.topic)) { n.rel.known.push(kind + ':' + I.topic); notify(`${n.first} ${kind === 'like' ? 'uwielbia' : 'nie znosi'} temat: <b>${TOPICS.find(t => t[0] === I.topic)[1]}</b>`, kind === 'like' ? '💡' : '🚫'); } }
      else resp = fill(pick(ok ? I.ok : (I.no.length ? I.no : I.ok)), n, extra);
      if (resp) { say(n, resp, 3.4, ok ? '' : 'neg'); log(n.first, resp, ok ? 'them' : 'them neg'); }
      if (!npcWasSitting) n.pose = ok ? (I.npcPose || (I.romantic ? 'flirt' : 'talk')) : (I.romantic ? 'sad' : I.cat === 'mean' ? 'angry' : 'idle');
      // efekty
      const df = I.f[ok ? 0 : 1] * (1 + P.skills.charisma * .03), dr = I.r[ok ? 0 : 1] * (I.romantic ? (.4 + n.def.attraction * .8) : 1);
      n.rel.friend = clamp(n.rel.friend + df, -100, 100); n.rel.romance = clamp(n.rel.romance + dr, -100, 100);
      n.rel.met = true; n.rel.lastTalk = G.minutes; n.lastI = I.id; n.lastIT = G.minutes; n.rel.history++;
      if (df > 0) floatIcon(n, '💚'); if (df < 0) floatIcon(n, '💢'); if (dr > 3) setTimeout(() => floatIcon(n, '💗'), 300); if (dr < -3) setTimeout(() => floatIcon(n, '💔'), 300);
      P.needs.social = clamp(P.needs.social + (ok ? 9 : 2), 0, 100);
      P.addSkill('charisma', .06);
      n.npcMood = clamp(n.npcMood + (ok ? 3 : -5), -50, 50);
      if (ok && I.romantic && dr > 0) P.addMoodlet('flirty', 'Flirciara', '😘', 8, 120);
      if (!ok && I.romantic) P.addMoodlet('rejected', 'Odrzucona…', '😞', -8, 120);
      if (G.date && G.date.npc === n) { G.date.score += ok ? (I.romantic ? 14 : 8) : -12; bus.emit('date'); }
      jealousy(n, I, ok);
      I.after?.(n, ok);
      G.minutes += 4;
      setTimeout(() => { P.pose = 'idle'; if (!npcWasSitting && n.busy) n.pose = 'idle'; G.socialLock = false; bus.emit('socialUpdate', n); }, 1700);
      bus.emit('socialUpdate', n);
    }, 1500);
  };
  if (P.dist(n) > 1.8) { P.walkTo(n.pos.x, n.pos.z, 1.3, ok => ok && run()); } else run();
}

function jealousy(n, I, ok) {
  if (!I.romantic) return;
  const pt = partner(); if (!pt || pt === n || pt.hidden) return;
  if (pt.dist(G.player) < 12) {
    pt.rel.romance = clamp(pt.rel.romance - 15, -100, 100); pt.rel.friend = clamp(pt.rel.friend - 8, -100, 100);
    pt.pose = 'angry'; say(pt, pick(['Co Ty wyprawiasz?! 😠', 'Serio?! Na moich oczach?!', 'Myślałem(-am), że jesteśmy razem…']), 3.5, 'neg');
    notify(`${pt.first} widzi Twój flirt z ${n.first} i jest zazdrosny(-a)! 😠`, '😠', 'bad');
  }
}

// NPC sam inicjuje
bus.on('npcInitiate', (n, id) => {
  const P = G.player; if (P.action?.sleep || G.mode !== 'live' || G.socialTarget) return;
  const I = IMAP[id]; if (!I) return;
  n.busy = true; leaveIfSitting(n);
  n.walkTo(P.pos.x, P.pos.z, 1.3, ok => {
    if (!ok) { n.busy = false; return; }
    n.face(P.pos.x, P.pos.z); P.face(n.pos.x, n.pos.z);
    const lines = { introduce: ['Cześć! Ty jesteś tą nową sąsiadką? Jestem {n}!', 'Hej! Jestem {n}, chyba się jeszcze nie znamy 😊'], flirt: ['Hej, piękna… często tu bywasz? 😏', 'Nie mogłem(-am) przejść obojętnie 😉'], compliment: ['Wyglądasz dziś przepięknie!', 'Ten strój jest obłędny!'], wink: ['😉'], joke: ['Ej, słyszałaś ten o programiście i kocie? …Nie? Ja też nie 😂'], smalltalk: ['Hej {p}! Co słychać?'], highfive: ['Piąteczka, sąsiadko! ✋'], kissCheek: ['*daje buziaka w policzek* 😚'], hug: ['*przytula Cię od tyłu* 🤗'], sweet: ['*szepcze* Tęskniłem(-am)…'] }[id] || I.p;
    const line = fill(pick(lines), n);
    n.pose = I.romantic ? 'flirt' : 'wave'; say(n, line, 3.5); log(n.first, line, 'them');
    if (id === 'introduce') n.rel.met = true;
    n.rel.friend = clamp(n.rel.friend + 2, -100, 100); if (I.romantic) n.rel.romance = clamp(n.rel.romance + 2, -100, 100);
    notify(`${n.first}: „${line}” — kliknij, by odpowiedzieć!`, I.romantic ? '💘' : '💬');
    setTimeout(() => { if (G.socialTarget !== n) { n.busy = false; n.pose = 'idle'; n.stateUntil = G.minutes + 30; } }, 6000);
  });
});
function leaveIfSitting(n) { if (n.seat) { n.seat.occupant = null; n.seat = null; } n.y = 0; }

// ------------ Swobodny czat ------------
const strip = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
export function freeChat(text) {
  const n = G.socialTarget; if (!n || !text.trim() || G.socialLock) return;
  const P = G.player; const t = strip(text);
  say(P, text, 3); log(P.name, text, 'me'); P.pose = 'talk';
  const r = n.rel; const mood = n.npcMood + r.friend * .5 + r.romance * .3;
  let resp, df = 1, dr = 0;
  const has = (...k) => k.some(x => t.includes(x));
  if (has('kocham', 'zakochal', 'love')) { if (r.romance > 55 || isPartner(r)) { resp = pick(['Ja Ciebie też kocham ❤️', 'Najbardziej na świecie 🥰', '*rumieni się* Ja Ciebie też…']); dr = 6; } else { resp = pick(['Woah… to trochę za szybko 😅', 'Eee… nie wiem co powiedzieć.']); dr = -2; df = -1; } }
  else if (has('buzi', 'calus', 'pocaluj', 'cmok')) { if (r.romance > 30 || isPartner(r)) { resp = '*całuje Cię* 💋'; dr = 5; } else { resp = 'Hola hola, nie tak szybko! 😳'; dr = -1; } }
  else if (has('ladn', 'piekn', 'przystojn', 'slodk', 'sexy', 'seksown', 'cudown', 'super wyglad')) { resp = r.romance > 10 || n.def.attraction > .6 ? pick(['Aww, dziękuję 😊', 'Ty też jesteś cudowna!', 'Przestań, bo się zarumienię 😳']) : 'Dzięki… chyba?'; dr = 3 * n.def.attraction; df = 2; }
  else if (has('randk', 'kolacj', 'wyjdziemy', 'spotkamy')) { const ok = Math.random() < chance(IMAP.askDate, n); resp = ok ? 'Tak! Chodźmy razem gdzieś! 😍' : 'Hmm, może kiedyś…'; if (ok && !G.date) startDate(n); dr = ok ? 4 : -2; }
  else if (has('czesc', 'hej', 'siema', 'dzien dobry', 'witaj', 'hejka', 'elo')) { resp = pick([`Hej ${P.name}! 👋`, 'Cześć cześć!', 'Siemka! Co tam?']); df = 2; r.met = true; }
  else if (has('jak sie masz', 'co tam', 'co slychac', 'jak leci', 'jak sie czujesz')) { resp = mood > 20 ? pick(['Świetnie! Zwłaszcza teraz, gdy Cię widzę 😊', 'Super, dzięki! A Ty?']) : mood > -10 ? pick(['Może być, trochę zmęczony(-a).', 'Normalnie. Praca, dom…']) : 'Szczerze? Kiepsko.'; df = 2; }
  else if (has('kot', 'peja', 'kocin', 'mrau', 'miau')) { resp = n.def.likes.includes('koty') || n.def.traits.includes('kociarz') ? pick(['Kooooty! Pokaż zdjęcia Peji i Kocina! 😻', 'Tuxedo to najlepsze koty, serio!']) : n.def.dislikes.includes('koty') ? 'Wolę psy, sorry.' : 'Koty są spoko 🐈'; df = n.def.likes.includes('koty') ? 6 : 1; }
  else if (has('prac', 'projekt', 'sprint', 'kod', 'aplikac', 'react', ' ai', 'python', 'javascript', 'typescript', 'bug', 'deploy')) { resp = n.def.likes.includes('it') ? pick(['Ooo, opowiadaj! Jaki stack?', 'Też ostatnio robię coś z AI, mega temat!']) : ['office', 'boss'].includes(n.def.role) ? 'Ugh, nie przypominaj mi o pracy 😅' : 'Nie znam się na tym, ale brzmi mądrze!'; df = n.def.likes.includes('it') ? 5 : 1; }
  else if (has('pogod', 'slonce', 'deszcz', 'zimno', 'cieplo')) { resp = pick(['Idealna pogoda na spacer w parku!', 'Oby nie padało w weekend.', 'Mogłoby być cieplej…']); }
  else if (has('zart', 'dowcip', 'smieszn', 'haha')) { resp = pick(['Hahaha 😂', 'Dobre!', 'Masz poczucie humoru, lubię to!']); df = 3; }
  else if (has('glup', 'idiot', 'brzydk', 'nudn', 'spadaj', 'debil', 'beznadziej')) { resp = pick(['Słucham?! 😠', 'Wow. Niemiłe.', 'Nie musisz być taka.']); df = -10; dr = -5; n.pose = 'angry'; }
  else if (has('przepraszam', 'sorry', 'wybacz')) { resp = 'Okej, nic się nie stało.'; df = 5; }
  else if (has('pa', 'do zobaczenia', 'narazie', 'nara', 'dobranoc')) { resp = pick(['Pa pa! 👋', 'Do zobaczenia!', 'Trzymaj się!']); }
  else if (has('dziekuj', 'dzieki')) { resp = 'Nie ma za co! 😊'; df = 2; }
  else if (has('ile masz lat', 'wiek')) { resp = `Mam ${n.def.age} lat. A co? 😄`; }
  else if (has('gdzie pracujesz', 'czym sie zajmujesz', 'kim jestes')) { resp = `Jestem ${n.def.job.toLowerCase()}.`; df = 2; }
  else if (has('lubisz', 'hobby', 'pasj')) { const l = revealLike(n); resp = `Uwielbiam ${TOPICS.find(x => x[0] === l)[1].split(' ').slice(1).join(' ').toLowerCase()}!`; df = 3; }
  else if (has('dziecko', 'dzieci', 'bobas')) { resp = isPartner(r) ? 'Marzę o rodzinie z Tobą ❤️' : 'Dzieci? Kiedyś, może…'; dr = isPartner(r) ? 3 : 0; }
  else if (t.includes('?')) { resp = pick(['Hmm, dobre pytanie!', 'Nie wiem, a Ty jak myślisz?', 'Chyba tak!', 'Raczej nie 😄', 'Muszę się zastanowić…']); }
  else resp = pick(['Mhm, ciekawe!', 'Serio? Opowiedz więcej!', 'Hahah, no co Ty!', 'Rozumiem 🙂', 'Też tak uważam!', 'Hmm…', 'Ojej!', 'Nie wiedziałem(-am)!']);
  G.socialLock = true;
  setTimeout(() => {
    say(n, resp, 3.4); log(n.first, resp, 'them');
    r.friend = clamp(r.friend + df, -100, 100); r.romance = clamp(r.romance + dr, -100, 100); r.met = true;
    P.needs.social = clamp(P.needs.social + 4, 0, 100);
    if (df > 0) floatIcon(n, '💚'); if (df < 0) floatIcon(n, '💢'); if (dr > 2) floatIcon(n, '💗');
    G.socialLock = false; P.pose = 'idle'; bus.emit('socialUpdate', n);
  }, 1200);
}

// ------------ Randki ------------
export function startDate(n) {
  G.date = { npc: n, until: G.minutes + 180, score: 30, start: G.minutes };
  n.follow = true;
  notify(`Randka z ${n.first} rozpoczęta! ❤️ Idźcie do kawiarni, klubu albo parku. Wynik randki rośnie dzięki miłym interakcjom.`, '🌹', 'love');
  bus.emit('date');
}
export function tickDate(dm) {
  const d = G.date; if (!d) return;
  const P = G.player; const where = placeAt(P.pos.x, P.pos.z);
  if (d.npc.dist(P) < 6) { if (where === 'cafe' || where === 'neon' || where === 'park' || where === 'plaza') d.score += dm * .12; else d.score += dm * .03; }
  else d.score -= dm * .1;
  if (G.minutes >= d.until) {
    const s = d.score; const n = d.npc;
    let msg, mood;
    if (s >= 90) { msg = `Niezapomniana randka z ${n.first}! 😍`; n.rel.romance += 20; n.rel.friend += 10; mood = ['dateGreat', 'Bajeczna randka', '😍', 25]; }
    else if (s >= 55) { msg = `Udana randka z ${n.first} ❤️`; n.rel.romance += 10; n.rel.friend += 5; mood = ['dateGood', 'Udana randka', '❤️', 15]; }
    else { msg = `Randka z ${n.first} była… niezręczna 😬`; n.rel.romance -= 8; mood = ['dateBad', 'Nieudana randka', '😬', -10]; }
    n.rel.romance = clamp(n.rel.romance, -100, 100); n.rel.friend = clamp(n.rel.friend, -100, 100);
    G.player.addMoodlet(mood[0], mood[1], mood[2], mood[3], 480);
    notify(msg, '🌹', 'love'); n.follow = false; n.stateUntil = 0; G.date = null; bus.emit('date');
  }
}

// ------------ Sceny ------------
export function fade(text, ms = 2200, cb) {
  const el = document.getElementById('fade'); el.innerHTML = `<div>${text}</div>`; el.classList.add('on');
  setTimeout(() => { cb && cb(); setTimeout(() => el.classList.remove('on'), 300); }, ms);
}
export function confetti() {
  const box = document.getElementById('confetti');
  for (let i = 0; i < 120; i++) {
    const c = document.createElement('i'); c.style.left = Math.random() * 100 + 'vw'; c.style.background = pick(['#f0c4cc', '#f3e3a0', '#a9b99a', '#8fb4e3', '#c2338a', '#fff']);
    c.style.animationDelay = Math.random() * 1.2 + 's'; c.style.transform = `rotate(${Math.random() * 360}deg)`; box.appendChild(c); setTimeout(() => c.remove(), 4000);
  }
}
function bedScene(n, baby) {
  const P = G.player; const bed = objects.find(o => o.owner === 'player' && o.def.double);
  endSocial(); n.busy = true; n.follow = false;
  const s = useSpot(bed);
  n.walkTo(s.x + .6, s.z, 0);
  P.walkTo(s.x, s.z, 0, () => {
    // oboje wskakują pod kołdrę – kołdra się rusza, lecą serduszka (jak w Simsach)
    const f = frontDir(bed.rot); const lat = { x: -f.z, z: f.x }; const face = Math.atan2(f.x, f.z);
    P.cancelAction(); P.path = null; n.path = null;
    P.setPos(bed.cx + lat.x * .35, bed.cz + lat.z * .35); n.setPos(bed.cx - lat.x * .35, bed.cz - lat.z * .35);
    P.tyaw = P.yaw = n.tyaw = n.yaw = face; P.pose = n.pose = 'lie'; P.y = n.y = -.05;
    const odd = bed.rot % 2; const bw = odd ? bed.def.d : bed.def.w, bd = odd ? bed.def.w : bed.def.d;
    const quilt = new THREE.Mesh(new THREE.SphereGeometry(.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: bed.color && bed.color.startsWith('#') ? bed.color : '#f0c4cc', roughness: .95 }));
    quilt.castShadow = true; quilt.receiveShadow = true;
    const base = new THREE.Group(); base.position.set(bed.cx + f.x * .25, .5, bed.cz + f.z * .25); base.rotation.y = bed.rot * Math.PI / 2; base.add(quilt);
    quilt.scale.set(bw * .95, .5, bd * .78); G.scene.add(base);
    const hideT = setTimeout(() => { P.h.root.visible = false; n.h.root.visible = false; }, 350);
    let t = 0; const lines = ['💕', '❤️', '😘', '🔥', '💞', '✨'];
    say(P, baby ? 'Chodź tu… 👶❤️' : 'Chodź tu… 😏', 2);
    const iv = setInterval(() => {
      t += .05;
      quilt.scale.y = .5 + Math.abs(Math.sin(t * 7)) * .16 + Math.sin(t * 13) * .03;
      quilt.rotation.z = Math.sin(t * 5.3) * .07; quilt.rotation.x = Math.sin(t * 4.1) * .05;
      quilt.position.y = Math.abs(Math.sin(t * 7)) * .04;
      if (Math.random() < .12) floatIcon(Math.random() < .5 ? P : n, pick(lines));
    }, 50);
    setTimeout(() => {
      clearInterval(iv); clearTimeout(hideT);
      fade(baby ? '❤️ 👶 ❤️<br><small>Bara-bara pod kołdrą…</small>' : '❤️ 🔥 ❤️<br><small>Romantyczna chwila pod kołdrą…</small>', 2200, () => {
        G.scene.remove(base); quilt.geometry.dispose();
        P.h.root.visible = true; n.h.root.visible = true; P.pose = n.pose = 'idle'; P.y = n.y = 0;
        G.minutes += 60;
        P.needs.fun = Math.min(100, P.needs.fun + 40); P.needs.social = 100; P.needs.energy = Math.max(0, P.needs.energy - 10);
        n.rel.romance = clamp(n.rel.romance + 10, -100, 100);
        P.addMoodlet('woohoo', 'W siódmym niebie', '😍', 25, 480);
        n.busy = false; n.stateUntil = 0; n.setPos(s.x + .8, s.z); P.setPos(s.x, s.z);
        say(n, pick(['To było cudowne… ❤️', 'Kocham Cię 💕', 'Wow… 😍']), 3);
        if (baby) {
          if (Math.random() < .65 && !P.preg) { P.preg = { start: G.minutes, known: false, father: n.id }; notify('Coś wisi w powietrzu… 🍼', '✨'); }
          else notify('Tym razem się nie udało. Spróbujcie ponownie! ❤️', '🍼');
        }
      });
    }, 5500);
  });
}
function wedding(n) {
  endSocial();
  const P = G.player;
  fade('💒 Ślub w altanie Parku Kocimiętkowego 💒<br><small>Wszyscy przyjaciele się zebrali…</small>', 2600, () => {
    const g = SPOTS.gazebo; P.setPos(g.x, g.z - .6); n.setPos(g.x, g.z + .6); n.follow = false; n.busy = true;
    P.face(n.pos.x, n.pos.z); n.face(P.pos.x, P.pos.z); P.pose = 'kiss'; n.pose = 'kiss';
    G.npcs.filter(o => o !== n && o.rel.friend > 10).slice(0, 8).forEach((o, i) => { o.setHidden(false); o.path = null; o.setPos(g.x - 3 + (i % 4) * 2, g.z + 4.5 + Math.floor(i / 4)); o.face(g.x, g.z); o.pose = 'wave'; o.stateUntil = G.minutes + 60; });
    n.rel.status = 'married'; n.rel.romance = 100; n.livesWithPlayer = true;
    P.addMoodlet('married', 'Świeżo poślubiona!', '💒', 40, 4320);
    confetti(); chime('love'); notify(`Izabela i ${n.first} wzięli ślub! Gratulacje! 💒🎉`, '💒', 'love');
    say(P, 'Tak! 💍', 3); setTimeout(() => say(n, 'Tak, na zawsze! 💍', 3), 1500);
    setTimeout(() => { P.pose = 'idle'; n.pose = 'idle'; n.busy = false; n.stateUntil = 0; }, 6000);
    G.money += 5000; setTimeout(() => notify('Prezenty ślubne od gości: +5000 zł 🎁', '🎁'), 3000);
  });
}

// ------------ Ciąża i dzieci ------------
export class Kid extends Person {
  constructor(name, gender, look, born) {
    super(look); this.name = name; this.first = name; this.gender = gender; this.born = born; this.isKid = true;
    this.needs = { hunger: 80, fun: 70, hygiene: 80, energy: 80 }; this.affection = 50; this.stage = 'baby'; this.speed = 1.3; this.until = 0;
    this.applyStage();
  }
  get ageDays() { return (G.minutes - this.born) / 1440; }
  applyStage() {
    const st = this.ageDays < 3 ? 'baby' : this.ageDays < 8 ? 'toddler' : 'child';
    this.stage = st;
    if (st === 'baby') {
      this.h.root.visible = false;
      if (!this.babyMesh) { const k = new Kit(); k.sph(.13, this.look.shirt, 0, .1, 0, 1, .8, 1.6); k.sph(.08, this.look.skin, 0, .14, .2); k.sph(.03, this.look.hair, 0, .2, .18); k.sph(.012, '#222', .03, .15, .27); k.sph(.012, '#222', -.03, .15, .27); this.babyMesh = k.build(); this.babyMesh.traverse(m => m.userData.ent = { kind: 'kid', k: this }); G.scene.add(this.babyMesh); }
      this.scale = 1;
    } else {
      if (this.babyMesh) { G.scene.remove(this.babyMesh); this.babyMesh = null; }
      this.h.root.visible = true; this.scale = st === 'toddler' ? .5 : .7;
    }
  }
  render(dt) {
    if (this.stage === 'baby') { this.babyMesh.position.set(this.pos.x, this.y, this.pos.z); this.babyMesh.rotation.y = this.yaw; this.babyMesh.rotation.z = Math.sin(performance.now() / 600) * .05; return; }
    super.render(dt);
  }
}
const BABY_NAMES = { f: ['Zosia', 'Hania', 'Lena', 'Maja', 'Pola', 'Nina', 'Ida', 'Tosia'], m: ['Staś', 'Franek', 'Tymon', 'Leon', 'Antek', 'Ignaś', 'Kuba', 'Józek'] };
export function tickFamily(dm) {
  const P = G.player;
  if (P.preg) {
    const days = (G.minutes - P.preg.start) / 1440;
    if (!P.preg.known && days > .25) { P.preg.known = true; notify('Test ciążowy pozytywny! Izabela spodziewa się dziecka! 🤰💕', '🤰', 'love'); P.addMoodlet('preg', 'W ciąży', '🤰', 10, 4320); confetti(); }
    if (P.preg.known && Math.random() < dm / 600 && days < 1.5) { P.addMoodlet('nausea', 'Mdłości', '🤢', -10, 60); say(P, '🤢', 2); }
    P.applyBelly();
    if (days >= 3) birth();
  }
  for (const k of G.kids) {
    for (const key in k.needs) k.needs[key] = clamp(k.needs[key] - (k.stage === 'baby' ? 4 : 3) * dm / 60, 0, 100);
    const before = k.stage; if (Math.random() < .01) k.applyStage();
    if (before !== k.stage) { notify(`${k.name} ${k.stage === 'toddler' ? 'zaczyna chodzić i gaworzyć! 🧸' : 'jest już dzieckiem! 🎒'}`, '🎂', 'love'); confetti(); k.pos.x += .5; }
    if (k.needs.hunger < 15 && Math.random() < dm / 30) say(k, k.stage === 'baby' ? 'Uaaaa! 🍼' : 'Jeść! 🍪', 2.5);
    if (k.stage !== 'baby' && !k.path && G.minutes > k.until) {
      k.until = G.minutes + randi(20, 60);
      if (Math.random() < .4 && P.dist(k) < 15) k.walkTo(P.pos.x, P.pos.z, 1.2, () => { k.face(P.pos.x, P.pos.z); say(k, pick(['Mama! 🥰', 'Mamo, zobacz!', 'Kotki! 🐈', 'Baw się ze mną!']), 2.5); });
      else { const x = rand(LOT.x0 + 2, LOT.x1 - 2), z = rand(LOT.z0 + 2, LOT.z1 - 2); k.walkTo(x, z, 2); }
      k.pose = pick(['idle', 'dance', 'wave']);
    }
  }
}
export function updateKids(dt, simDt) { for (const k of G.kids) { if (k.stage !== 'baby') k.stepPath(simDt); k.render(dt); } }
function birth() {
  const P = G.player; const father = G.npcs.find(n => n.id === P.preg.father);
  P.preg = null; P.applyBelly(); P.moodlets = P.moodlets.filter(m => m.id !== 'preg');
  const g = Math.random() < .5 ? 'f' : 'm';
  let name = pick(BABY_NAMES[g]);
  try { const v = prompt(`Urodził${g === 'f' ? 'a się córeczka' : ' się synek'}! 👶 Jak ma ${g === 'f' ? 'mieć' : 'mieć'} na imię?`, name); if (v && v.trim()) name = v.trim().slice(0, 20); } catch { }
  const fl = father?.look || P.look;
  const look = { gender: g, skin: Math.random() < .5 ? P.look.skin : fl.skin, hair: Math.random() < .5 ? P.look.hair : fl.hair, hairStyle: g === 'f' ? 'pony' : 'short', eyes: Math.random() < .5 ? P.look.eyes : fl.eyes, glasses: 'none', lips: '', beard: false,
    shirtStyle: 'tshirt', shirt: g === 'f' ? '#f0c4cc' : '#cfe6f2', pantsStyle: g === 'f' ? 'midi' : 'joggers', pants: 17, shoes: g === 'f' ? 7 : 11 };
  const kid = new Kid(name, g, look, G.minutes);
  // łóżeczko
  let crib = objects.find(o => o.owner === 'player' && o.id === 'crib' && !o.baby);
  if (!crib) {
    for (let t = 0; t < 200 && !crib; t++) { const i = Math.floor(P.pos.x + rand(-4, 4)), j = Math.floor(P.pos.z + rand(-4, 4)); if (canPlace('crib', i, j, 0)) crib = placeObject('crib', i, j, 0, '#f3f1ec', 'player'); }
    if (crib) notify('Dziadkowie podarowali łóżeczko dla maluszka 🎁', '🎁');
  }
  if (crib) { crib.baby = kid; kid.crib = crib; kid.pos = { x: crib.cx, z: crib.cz }; kid.y = .46; }
  else { kid.pos = { x: P.pos.x + .8, z: P.pos.z }; }
  G.kids.push(kid);
  fade(`👶 Witaj na świecie, ${name}! 👶`, 2500, () => { confetti(); notify(`Narodziny! ${name} jest już w domu. Opiekuj się maluszkiem (kliknij na niego).`, '👶', 'love'); P.addMoodlet('newborn', 'Świeżo upieczona mama', '👶', 35, 2880); if (father) { father.rel.romance = 100; father.livesWithPlayer = true; } });
}
export function kidActions(k) {
  const P = G.player; const near = { x: k.pos.x + .7, z: k.pos.z };
  const base = (label, icon, dur, eff, pose = 'pet', lines) => ({ label, icon, dur, pose, spot: k.crib ? useSpot(k.crib) : near, faceTo: k.pos, start: () => { say(k, pick(lines), 2.5); }, end: () => { eff(); floatIcon(k, '💛'); k.affection = Math.min(100, k.affection + 4); } });
  if (k.stage === 'baby') return [
    base('Nakarm butelką', '🍼', 15, () => k.needs.hunger = 100, 'pet', ['*mlask mlask*', '🍼']),
    base('Przytul i pokołysz', '🤱', 15, () => { k.needs.fun = Math.min(100, k.needs.fun + 40); P.needs.social = Math.min(100, P.needs.social + 15); }, 'hug', ['*gaworzy* 🥰', 'Agu agu!']),
    base('Przewiń pieluszkę', '🧷', 10, () => k.needs.hygiene = 100, 'pet', ['*kopie nóżkami*', '😤']),
    base('Pobaw się grzechotką', '🪇', 20, () => k.needs.fun = 100, 'pet', ['Hihihi! 😆', '*śmieje się*']),
    base('Uśpij kołysanką', '🌙', 20, () => k.needs.energy = 100, 'pet', ['*ziewa* 😴', 'Zzz…']),
  ];
  return [
    base('Pobaw się', '🧸', 30, () => { k.needs.fun = 100; P.needs.fun = Math.min(100, P.needs.fun + 20); }, 'dance', ['Jeszcze! Jeszcze!', 'Hihi! 😆']),
    base('Nakarm przekąską', '🍪', 15, () => k.needs.hunger = 100, 'pet', ['Mniam! 🍪']),
    base('Przytul', '🤗', 10, () => { P.needs.social = Math.min(100, P.needs.social + 15); }, 'hug', ['Kocham Cię mamo! ❤️']),
    base('Przeczytaj bajkę', '📖', 30, () => { k.needs.fun = Math.min(100, k.needs.fun + 30); k.needs.energy = Math.min(100, k.needs.energy + 20); }, 'talk', ['A co było dalej?', 'Jeszcze jedną!']),
    base('Naucz mówić / liczyć', '🔤', 30, () => { k.smart = (k.smart || 0) + 1; }, 'talk', ['Ko-tek!', 'Je-den, dwa, trzy!']),
    base('Wykąp', '🛁', 20, () => k.needs.hygiene = 100, 'pet', ['Bąbelki! 🫧']),
  ];
}

// ------------ Koty – interakcje ------------
export function catActions(c) {
  const P = G.player;
  const mk = (label, icon, dur, pose, catPose, eff, lines, chance = 1) => ({
    label, icon, dur, pose, spot: { x: c.pos.x + Math.sin(c.yaw) * .7, z: c.pos.z + Math.cos(c.yaw) * .7 }, faceTo: c.pos,
    start: () => {
      c.path = null; c.face(P.pos.x, P.pos.z); c.busyWithPlayer = G.minutes + dur;
      const moody = c.name === 'Peja' && c.needs.love > 85 && Math.random() < .25;
      if (moody || Math.random() > chance) { c.pose = 'idle'; say(c, c.name === 'Peja' ? '😾 *odchodzi z godnością*' : '😼 Mrrr… nie.', 2.5); c.busyWithPlayer = 0; c.until = 0; P.cancelAction(); return; }
      c.pose = catPose; say(c, pick(lines), 2.5);
    },
    end: () => { eff(); c.affection = Math.min(100, c.affection + 3); floatIcon(c, '💗'); P.needs.fun = Math.min(100, P.needs.fun + 6); P.needs.social = Math.min(100, P.needs.social + 4); c.pose = 'sit'; c.busyWithPlayer = 0; },
  });
  const list = [
    mk('Pogłaszcz', '🫳', 10, 'pet', 'love', () => c.needs.love = Math.min(100, c.needs.love + 25), ['Prrrrr… 😻', '*mruczy głośno*', 'Mrrrau ♡']),
    mk('Podrap za uszkiem', '👂', 8, 'pet', 'love', () => c.needs.love = Math.min(100, c.needs.love + 20), ['*przymyka oczka* 😽', 'Prrr…']),
    mk('Przytul', '🤗', 10, 'pet', 'love', () => { c.needs.love = Math.min(100, c.needs.love + 30); P.addMoodlet('catcuddle', 'Kocie przytulasy', '😻', 10, 180); }, ['*wtula się* 😻', 'Mrrr ♡'], c.name === 'Kocin' ? .75 : .9),
    mk('Pobaw się wędką', '🎣', 20, 'pet', 'play', () => c.needs.fun = 100, c.name === 'Kocin' ? ['*SKOK!* 😼', 'MAM CIĘ!', '*poluje*'] : ['*leniwie łapie łapką*', 'Mrau!'], c.name === 'Peja' ? .8 : 1),
    mk(c.long ? 'Wyczesz długie futro' : 'Wyczesz futerko', '🪮', 15, 'pet', c.long ? 'love' : 'sit', () => c.needs.fur = 100, c.long ? ['Prrrrrr… 😻 (Peja uwielbia czesanie)', '*mruczy jak traktor*'] : ['Mrrr… szybko!', '*wierci się*'], c.long ? 1 : .7),
    mk('Daj smaczka', '🍤', 5, 'pet', 'eat', () => c.needs.hunger = Math.min(100, c.needs.hunger + 25), ['MIAU! 🍤', '*mlask*']),
    mk('Porozmawiaj z kotem', '💬', 10, 'pet', 'sit', () => { P.needs.social = Math.min(100, P.needs.social + 10); }, c.name === 'Peja' ? ['Miau? (Peja słucha uważnie)', 'Mrrr…'] : ['Mrau! (Kocin chyba się zgadza)', 'Miau miau!']),
    mk('Nakarm z ręki', '🐟', 8, 'pet', 'eat', () => c.needs.hunger = 100, ['*zjada wszystko* 🐟', 'Mlask mlask!']),
  ];
  list.push({ label: c.follow ? 'Zostań tutaj' : 'Chodź za mną', icon: '🐾', dur: 1, pose: 'wave', instant: true, end: () => { c.follow = !c.follow; say(c, c.follow ? 'Miau! 🐾' : 'Mrr.', 2); } });
  return list;
}
