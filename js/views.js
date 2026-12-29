// Päänäkymät: Kartta, Harjoittele, Kokoelma, Omat sekä aloitus.

import { h, icon, clear } from './dom.js';
import { state, save, checkpoint, reset, exportText, importText, AREAS, saveFailed } from './store.js';
import { today, now } from './dates.js';
import { WORDS, THEMES } from './data/words.js';
import { RULES } from './data/verbs.js';
import { PHRASES, DIALOGUES, PLACES } from './data/phrases.js';
import { CITIES, REGION_NAMES } from './data/cities.js';
import { RULE_ORDER, VERB_ITEMS, wordBank } from './exercises.js';
import { KNOWN_BOX, levelName, LEVEL_NAMES } from './learn.js';
import { voiceOf, lineVoice, other } from './speech-list.js';
import { canSpeak, hasFiles, audioSource } from './audio.js';
import { es, speaker, wall, weekStrip, dialog, confirmDialog, toast, dayState } from './parts.js';
import { spainMap } from './map.js';
import { openWorld } from './world.js';
import { tile } from './tile.js';
import { daysToNext, changeGoal } from './reward.js';
import { ruleCard, verbTable, plan } from './session.js';
import { postcard } from './postcard.js';
import * as device from './device.js';

const go = (hash) => { location.hash = hash; };
const known = (list) => list.filter((x) => (state.items[x.id]?.b ?? 0) >= KNOWN_BOX).length;
const start = (spec) => () => { plan(spec); go('#/sessio'); };

function meter(value, total, label) {
  return h('div', { class: 'meter', role: 'img', 'aria-label': `${label}: ${value} / ${total}` },
    h('span', { vars: { w: `${total ? (value / total) * 100 : 0}%` } }));
}

/* ---------- Aloitus ---------- */

export function welcome(root, onReady) {
  const name = h('input', { id: 'nimi', type: 'text', maxLength: 40, autocomplete: 'off', class: 'write left' });
  const goals = [[1, 'Yksi harjoitus päivässä', 'noin 5 min'], [2, 'Kaksi harjoitusta päivässä', 'noin 10 min'], [3, 'Kolme harjoitusta päivässä', 'noin 15 min']];
  const radio = (group, value, label, sub, checked, set) => h('label', { class: 'radio' },
    h('input', { type: 'radio', name: group, value, checked, onchange: () => set(value) }), h('span', null, label, sub && h('small', { text: sub })));
  let goal = 2;
  const world = openWorld({ done: true }, { interactive: false, labels: false });
  clear(root).append(h('main', { class: 'welcome' },
    h('section', { class: 'sea' },
      h('h1', { class: 'display', lang: 'es', text: 'Poco a poco' }), world?.el ?? spainMap({ done: true }),
      h('p', { class: 'intro', text: 'Vähän espanjaa joka päivä. Harjoittelu vie sinua kaupungista toiseen, ja jokainen kuljettu alue saa kartalle oman laattakuvionsa.' })),
    h('form', { onsubmit: (e) => {
      e.preventDefault();
      state.name = name.value.trim().slice(0, 40);
      state.started = true;
      state.settings.goal = goal;
      checkpoint();
      device.persist();
      onReady();
    } },
    h('label', { class: 'field', htmlFor: 'nimi' }, 'Nimesi (vapaaehtoinen)'), name,
    h('fieldset', null, h('legend', { text: 'Päivätavoite' }), goals.map(([v, l, t]) => radio('tavoite', v, l, t, v === 2, (x) => { goal = x; }))),
    h('p', { text: 'Seuraavaksi teet lyhyen alkutestin. Sovellus päättelee siitä tasosi ja valitsee harjoitukset sen mukaan.' }),
    h('button', { class: 'btn wide', type: 'submit', text: 'Siirry alkutestiin' }),
    h('p', { class: 'center sub small', text: 'Tiedot pysyvät tässä puhelimessa.' }))));
  world?.overview().then(() => world.turn(-0.22, 0)).then(() => world.turn(0.22, 9000));
}

/* ---------- Kartta (etusivu) ---------- */

function greeting() {
  const hour = now().getHours();
  const text = hour < 5 || hour >= 21 ? 'Buenas noches' : hour < 14 ? 'Buenos días' : 'Buenas tardes';
  return state.name ? `${text}, ${state.name}` : text;
}

const TOPIC_NAMES = { ser: 'Ser-verbi', estar: 'Estar-verbi', hay: 'Hay: jossakin on jotakin' };
const PLACE_NAMES = { ravintola: 'Kysymykset ravintolassa', kauppa: 'Kysymykset kaupassa', hotelli: 'Kysymykset hotellissa' };
function topicOf({ topic }) {
  if (topic.theme) return { name: THEMES.find((t) => t.id === topic.theme).name, spec: { kind: 'sanat', theme: topic.theme } };
  if (topic.place) return { name: PLACE_NAMES[topic.place], spec: { kind: 'fraasit', place: topic.place } };
  return { name: TOPIC_NAMES[topic.verb], spec: { kind: 'verbit', verb: topic.verb } };
}

const inDays = (n) => (n === 0 ? 'tänään, kun päivän tavoite täyttyy' : n === 1 ? 'seuraavana harjoituspäivänä' : `${n} harjoituspäivän päästä`);

/** Etusivu on 3D-kartta. Paikka valitaan kartalta, ja kortti alareunassa kertoo, mitä siellä voi tehdä. */
export function home(root, notice) {
  const { trip, streak: k } = state;
  const free = Boolean(trip.done);
  let here = free ? Math.max(0, CITIES.findIndex((c) => c.id === (trip.at || CITIES.at(-1).id))) : trip.leg;
  const got = new Map(trip.cards.map((c) => [c.id, c.d]));
  let selected = here;

  const card = h('section', { class: 'place-card', 'aria-live': 'polite' });
  const near = h('button', { class: 'round locate', type: 'button', onclick: () => (away() ? pick(here) : world.overview(1000).then(() => sync())) });
  const hint = state.sessions === 0 && h('p', { class: 'map-hint', text: matchMedia('(pointer: coarse)').matches
    ? 'Liikuta karttaa sormella. Kahdella sormella lähennät ja käännät.'
    : 'Vedä karttaa hiirellä. Rullalla lähennät, oikealla painikkeella käännät.' });
  const world = openWorld(trip, { onPick: (i) => pick(i), onMove: () => { if (hint) hint.hidden = true; sync(); } });
  const away = () => selected !== world.here || world.isAway();
  const sync = (back = away()) => {
    near.replaceChildren(icon(back ? 'spot' : 'map'));
    near.setAttribute('aria-label', back ? 'Takaisin omaan paikkaan' : 'Näytä koko kartta');
  };

  async function pick(i) {
    if (free && i !== here) {
      here = i;
      trip.at = CITIES[i].id;
      checkpoint();
      selected = i;
      show();
      await world?.travel(i);
    } else {
      selected = i;
      show();
      world?.select(i);
      world?.visit(i, 800);
    }
    if (world) setTimeout(sync, 820);
  }

  function show() {
    const city = CITIES[selected];
    const topic = topicOf(city);
    const letter = got.has(city.id) && h('button', { class: 'btn plain', type: 'button', text: 'Postikortti', onclick: () => dialog((close) => [postcard(city, got.get(city.id)),
      h('button', { class: 'btn wide', type: 'button', text: 'Sulje', onclick: () => close() })]) });
    const title = h('h2', { lang: 'es', text: city.name });
    if (!free && selected === trip.leg) card.replaceChildren(...current(city, title));
    else if (free || letter) {
      card.replaceChildren(title, h('p', { class: 'sub', text: `Täällä harjoitellaan: ${topic.name}` }),
        h('div', { class: 'row' }, letter, h('button', { class: 'btn', type: 'button', text: free ? 'Harjoittele' : 'Harjoittele täällä', onclick: start(topic.spec) })),
        free && h('button', { class: 'link', type: 'button', text: 'Harjoittele kaikkia sanoja', onclick: start({ kind: 'sanat' }) }));
    } else {
      const steps = CITIES.slice(trip.leg, selected).reduce((s, c) => s + c.steps, 0) - trip.step;
      card.replaceChildren(title, h('p', { class: 'sub', text: `Olet perillä noin ${Math.max(1, Math.ceil(steps / 3))} harjoituspäivän päästä. Täällä harjoitellaan: ${topic.name}.` }),
        h('button', { class: 'btn plain wide', type: 'button', text: 'Takaisin omaan paikkaan', onclick: () => pick(here) }));
    }
    pads();
  }

  function pads() {
    world?.makeRoom(streak.offsetTop + streak.offsetHeight + 8, card, document.getElementById('nav').offsetHeight || 74);
  }

  function current(city, title) {
    const rec = state.days[today()] ?? { s: 0, g: false };
    const { goal } = state.settings;
    const next = CITIES[trip.leg + 1];
    const when = inDays(daysToNext(state, today()));
    return [h('div', { class: 'place-head' }, title, h('span', { class: 'ladder', role: 'img', 'aria-label': `${trip.step}/${city.steps} askelta tehty` }, Array.from({ length: city.steps }, (_, i) => h('i', { class: i < trip.step ? 'on' : '' })))),
      h('p', { class: 'sub', text: next ? `Seuraavaksi ${next.name}, ${when}.` : `Matkan viimeinen pysäkki. Kartta valmistuu ${when}.` }),
      h('button', { class: 'btn wide main', type: 'button', onclick: start({ kind: 'paiva' }) }, rec.g ? 'Harjoittele lisää' : rec.s > 0 ? 'Jatka päivän harjoittelua' : 'Aloita päivän harjoitus'),
      h('p', { class: 'center small sub', text: rec.g ? 'Päivän tavoite on täynnä. ¡Muy bien!' : `Tänään ${rec.s}/${goal} harjoitusta` })];
  }

  const streakText = k.count === 0 ? 'Uusi putki alkaa tänään' : `${k.count} ${k.count === 1 ? 'päivä' : 'päivää'} putkessa`;
  const test = !notice && !saveFailed && !state.tested;
  const install = !test && !notice && !saveFailed && !device.standalone() && state.sessions > 0
    && h('button', { class: 'notice link', type: 'button', text: 'Lisää sovellus aloitusnäytölle', onclick: device.install });
  home.offer = () => { if (install) install.hidden = !device.canInstall(); };
  home.offer();
  const streak = h('button', { class: 'streak', type: 'button', onclick: () => streakInfo(streakText) }, weekStrip(state), h('span', { text: streakText }));
  root.append(h('main', { class: 'home' },
    world?.el ?? h('div', { class: 'sea flat' }, spainMap(trip, { onPick: (region) => {
      // Sama alue uudelleen napautettuna vaihtaa sen seuraavaan kaupunkiin.
      const own = CITIES.map((c, i) => i).filter((i) => CITIES[i].region === region);
      pick(own[(own.indexOf(selected) + 1) % own.length]);
    } })),
    h('header', { class: 'hud' },
      h('h1', { class: 'display', lang: 'es', text: greeting() }),
      streak,
      saveFailed && h('p', { class: 'notice bad', text: 'Edistymistä ei voitu tallentaa. Tarkista, että puhelimessa on vapaata tilaa ja ettei selain ole yksityisessä tilassa.' }),
      notice && h('p', { class: 'notice', role: 'status', text: notice }),
      test && h('button', { class: 'notice link', type: 'button', text: 'Tee alkutesti, niin harjoitukset vastaavat tasoasi', onclick: () => go('#/testi') }),
      install,
      hint),
    h('div', { class: 'home-foot' }, world && near, card)));
  show();
  if (!world) return;
  sync(false);
  world.onResize = pads;
  // Sovelluksen avautuessa kamera laskeutuu koko kartasta omaan paikkaan.
  if (home.landed) world.visit(here, 0, 3.7);
  else { home.landed = true; world.overview(); world.visit(here, 1500, 3.7); }
  setTimeout(sync, 1600);
}

function streakInfo(title) {
  const { siestas, best } = state.streak;
  dialog((close) => [
    h('h2', { class: 'title', text: title }), wall(state, 1),
    h('p', { text: `Pisin putki on ${best} ${best === 1 ? 'päivä' : 'päivää'}. ${siestas === 0 ? 'Siestapäiviä ei ole säästössä.' : siestas === 1 ? 'Säästössä on yksi siestapäivä.' : `Säästössä on ${siestas} siestapäivää.`}` }),
    h('p', { class: 'sub', text: 'Viisi harjoituspäivää tuo yhden siestapäivän. Jos päivä jää väliin, siesta käytetään automaattisesti ja putki jatkuu. Säästössä voi olla kaksi kerrallaan.' }),
    h('button', { class: 'btn wide', type: 'button', text: 'Selvä', onclick: () => close() })]);
}

/* ---------- Harjoittele ---------- */

const row = (title, sub, onclick, extra) => h('button', { class: 'row-btn', type: 'button', onclick },
  h('span', { class: 'row-text' }, h('b', { text: title }), sub && h('span', { class: 'sub', text: sub }), extra), icon('next', 20));

export function practise(root) {
  const bank = wordBank(state);
  const rows = (list) => h('div', { class: 'rows' }, list);
  root.append(h('main', { class: 'page' },
    h('h1', { class: 'display', text: 'Harjoittele' }),
    h('section', { class: 'block' }, h('h2', { text: 'Sanat' }), rows([
      row('Sanapankki', bank.length ? 'Kaikki opettelemasi sanat' : 'Opettelemasi sanat kertyvät tänne', () => go('#/sanapankki'), bank.length > 0 && progress(bank, 'Sanapankki')),
      row('Sanakortit', 'Espanja ensin, käännä ja näe suomeksi', start({ kind: 'sanat' })),
      row('Suomesta espanjaan', 'Muista ja kirjoita sana itse', start({ kind: 'sanat', reverse: true })),
    ])),
    h('section', { class: 'block' }, h('h2', { text: 'Sanat aiheittain' }), h('div', { class: 'themes' }, THEMES.map((t) => {
      const list = WORDS.filter((w) => w.theme === t.id);
      return h('button', { class: 'theme', type: 'button', onclick: () => go(`#/sanat/${t.id}`) },
        tile(`aihe-${t.id}`), h('b', { text: t.name }), h('span', { class: 'sub', text: `${known(list)}/${list.length}` }));
    }))),
    h('section', { class: 'block' }, h('h2', { text: 'Kysymykset ja vastaukset' }), rows(PLACES.map((p) =>
      row(p.name, 'Lauseet ja keskustelut', () => go(`#/paikka/${p.id}`), progress(PHRASES.filter((x) => x.place === p.id), p.name))))),
    h('section', { class: 'block' }, h('h2', { text: 'Ser, estar ja hay' }), rows([
      row('Kaikki sekaisin', 'Valitse oikea verbi lauseeseen', start({ kind: 'verbit' })),
      ...[['ser', 'Kuka, mistä, millainen'], ['estar', 'Missä ja missä kunnossa'], ['hay', 'Jossakin on jotakin']].map(([v, t]) =>
        row(v[0].toUpperCase() + v.slice(1), t, start({ kind: 'verbit', verb: v }), progress(VERB_ITEMS.filter((x) => (x.verb ?? '') === v), v))),
      row('Säännöt ja muodot', 'Kertaa, milloin mitäkin verbiä käytetään', () => go('#/saannot')),
    ]))));
}

const progress = (list, label) => {
  const n = known(list);
  return h('span', { class: 'prog' }, meter(n, list.length, label), h('small', { text: `${n}/${list.length} hallussa` }));
};

const backBar = (title, to = '#/harjoittele') => h('div', { class: 'back-bar' },
  h('a', { class: 'round quiet', href: to, 'aria-label': 'Takaisin' }, icon('back')), h('h1', { class: 'display', text: title }));

const wordList = (list) => h('ul', { class: 'words' }, list.map((w) => h('li', { class: (state.items[w.id]?.b ?? 0) >= KNOWN_BOX ? 'known' : '' },
  h('div', null, es(w.es, 'line'), h('span', { class: 'sub', text: w.fi.join(', ') })), speaker(w.es, voiceOf(w.es), { slow: false }))));

/** Sanapankki: kaikki harjoitellut sanat samassa paikassa, viimeksi tulleet ensin. */
export function bankView(root) {
  const bank = wordBank(state);
  const sure = bank.filter((w) => state.items[w.id].b >= KNOWN_BOX);
  const learning = bank.filter((w) => !sure.includes(w));
  const group = (title, note, list) => list.length > 0 && h('section', { class: 'block' },
    h('h2', { text: title }), h('p', { class: 'sub', text: `${list.length === 1 ? '1 sana' : `${list.length} sanaa`}. ${note}` }), wordList(list));
  root.append(h('main', { class: 'page' }, backBar('Sanapankki'),
    bank.length > 0 ? h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: 'Kertaa kortteina', onclick: start({ kind: 'sanat', bank: true }) }),
      h('button', { class: 'btn plain', type: 'button', text: 'Suomesta espanjaan', onclick: start({ kind: 'sanat', bank: true, reverse: true }) }))
      : [h('p', { text: 'Sanapankki on vielä tyhjä. Jokainen sana, jota harjoittelet, tulee tänne talteen.' }),
        h('button', { class: 'btn wide', type: 'button', text: 'Opettele ensimmäiset sanat', onclick: start({ kind: 'sanat' }) })],
    group('Opettelussa', 'Näitä kysytään useimmin.', learning),
    group('Hallussa', 'Näitä kerrataan harvemmin.', sure)));
}

export function themeView(root, id) {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return go('#/harjoittele');
  const list = WORDS.filter((w) => w.theme === id);
  root.append(h('main', { class: 'page' }, backBar(theme.name),
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: 'Käännä kortteja', onclick: start({ kind: 'sanat', theme: id }) }),
      h('button', { class: 'btn plain', type: 'button', text: 'Suomesta espanjaan', onclick: start({ kind: 'sanat', theme: id, reverse: true }) })),
    known(list) > 0 && h('p', { class: 'sub', text: `Hallussa ${known(list)}/${list.length}. Keltainen ruutu kertoo, että osaat sanan.` }),
    [1, 2, 3, 4].filter((l) => list.some((w) => w.level === l)).map((l) => h('section', { class: 'block' }, h('h2', { text: LEVEL_NAMES[l - 1] }),
      wordList(list.filter((w) => w.level === l))))));
}

export function rulesView(root) {
  const ids = RULE_ORDER.filter((r) => RULES[r]);
  root.append(h('main', { class: 'page' }, backBar('Säännöt ja muodot'),
    ['ser', 'estar', 'hay'].map((v) => h('section', { class: 'block' }, h('h2', { lang: 'es', text: v[0].toUpperCase() + v.slice(1) }),
      v !== 'hay' && verbTable(v), ids.filter((r) => RULES[r].verb === v).map((r) => ruleCard(r, 'h3'))))));
}

export function placeView(root, id) {
  const place = PLACES.find((p) => p.id === id);
  if (!place) return go('#/harjoittele');
  const skill = state.profile.skill.fraasit;
  root.append(h('main', { class: 'page' }, backBar(place.name),
    h('button', { class: 'btn wide main', type: 'button', text: 'Harjoittele lauseita', onclick: start({ kind: 'fraasit', place: id }) }),
    h('section', { class: 'block' }, h('h2', { text: 'Keskustelut' }), h('div', { class: 'rows' }, DIALOGUES.filter((d) => d.place === id).map((d) => {
      const n = state.dialogues[d.id] ?? 0;
      const note = n > 0 ? (n === 1 ? 'Käyty kerran' : `Käyty ${n} kertaa`) : d.level > skill + 0.95 ? 'Haastava tasollesi' : 'Uusi';
      return row(d.title, `${note}`, start({ kind: 'keskustelu', dialogue: d.id }));
    }))),
    h('section', { class: 'block' }, h('h2', { text: 'Kaikki kysymykset ja vastaukset' }),
      h('ul', { class: 'words pairs' }, PHRASES.filter((p) => p.place === id).map((p) => h('li', null,
        h('div', null, es(p.q, 'line'), h('span', { class: 'sub', text: p.qFi })), speaker(p.q, lineVoice(p.who), { slow: false }),
        h('div', null, es(p.a, 'line reply'), h('span', { class: 'sub', text: p.aFi })), speaker(p.a, other(lineVoice(p.who)), { slow: false })))))));
}

/* ---------- Kokoelma ---------- */

export function collection(root) {
  const { cards } = state.trip;
  const left = CITIES.length - cards.length;
  const first = Object.keys(state.days).sort()[0];
  const weeks = first ? Math.min(26, Math.max(4, Math.ceil((Date.parse(today()) - Date.parse(first)) / 604800000) + 1)) : 4;
  const total = Object.values(state.days).filter((d) => d.s > 0).length;
  const { best } = state.streak;
  root.append(h('main', { class: 'page' },
    h('h1', { class: 'display', text: 'Kokoelma' }),
    h('section', { class: 'block' }, h('h2', { text: 'Postikortit' }),
      h('p', { class: 'sub', text: cards.length === 0 ? `Ensimmäinen kortti tulee, kun ${CITIES[0].name} on valmis.`
        : left > 0 ? `${cards.length} saatu, ${left} vielä matkan varrella.` : 'Kaikki kortit ovat koossa.' }),
      cards.length > 0 && h('div', { class: 'cards' }, [...cards].reverse().map(({ id, d }) => {
        const c = CITIES.find((x) => x.id === id);
        return h('button', { class: 'card', type: 'button', onclick: () => dialog((close) => [postcard(c, d),
          h('button', { class: 'btn wide', type: 'button', text: 'Sulje', onclick: () => close() })]) },
        h('img', { src: `img/cities/${id}.svg`, alt: '', width: 600, height: 400, loading: 'lazy' }), h('span', { text: c.name }));
      }))),
    h('section', { class: 'block' }, h('h2', { text: 'Laattaseinä' }),
      h('p', { class: 'sub', text: `Jokainen harjoituspäivä on oma laattansa. Harjoituspäiviä ${total}, pisin putki ${best} ${best === 1 ? 'päivä' : 'päivää'}.` }),
      wall(state, weeks))));
}

/* ---------- Omat ---------- */

export function me(root, redraw) {
  const { settings, profile } = state;
  const names = { sanat: 'Sanat', verbit: 'Ser, estar ja hay', fraasit: 'Kysymykset ja vastaukset' };
  const change = (fn) => () => { fn(); checkpoint(); redraw(); };
  const toggle = (label, sub, key, after) => h('label', { class: 'switch' },
    h('span', null, label, sub && h('small', { text: sub })),
    h('input', { type: 'checkbox', role: 'switch', checked: settings[key], onchange: async (e) => {
      settings[key] = e.target.checked;
      if (after) settings[key] = await after(e.target.checked);
      e.target.checked = settings[key];
      checkpoint();
    } }));

  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    try {
      if (f.size > 2_000_000) throw new Error('Tiedosto on liian suuri.');
      const text = await f.text();
      confirmDialog({ title: 'Palautetaanko varmuuskopio?', text: 'Tämän puhelimen nykyinen edistyminen korvataan tiedoston tiedoilla.', yes: 'Palauta', no: 'Peruuta',
        onYes: () => { try { importText(text); redraw(); toast('Varmuuskopio on palautettu.'); } catch (e) { toast(e.message); } } });
    } catch (e) { toast(e.message); }
  } });

  const name = h('input', { id: 'nimi', class: 'write left', type: 'text', maxLength: 40, value: state.name, autocomplete: 'off',
    onchange: () => { state.name = name.value.trim(); checkpoint(); toast('Nimi on tallennettu.'); } });

  root.append(h('main', { class: 'page' },
    h('h1', { class: 'display', text: 'Omat' }),
    h('section', { class: 'block' }, h('h2', { text: 'Taso' }),
      h('p', { class: 'sub', text: 'Taso elää vastaustesi ja oman arviosi mukaan. Voit myös siirtää sitä itse.' }),
      AREAS.map((a) => h('div', { class: 'level' },
        h('div', { class: 'level-text' }, h('b', { text: names[a] }), h('span', { class: 'sub', text: levelName(profile.skill[a]) }), meter(profile.skill[a] - 0.6, 3.4, names[a])),
        h('button', { class: 'step', type: 'button', text: '−', 'aria-label': `${names[a]}: helpommaksi`, disabled: profile.skill[a] <= 1, onclick: change(() => { profile.skill[a] = Math.max(1, profile.skill[a] - 0.5); }) }),
        h('button', { class: 'step', type: 'button', text: '+', 'aria-label': `${names[a]}: vaikeammaksi`, disabled: profile.skill[a] >= 4, onclick: change(() => { profile.skill[a] = Math.min(4, profile.skill[a] + 0.5); }) }))),
      h('button', { class: 'btn plain', type: 'button', text: state.tested ? 'Tee tasotesti uudelleen' : 'Tee tasotesti', onclick: () => go('#/testi') })),
    h('section', { class: 'block' }, h('h2', { text: 'Päivätavoite' }),
      h('div', { class: 'segments', role: 'group', 'aria-label': 'Harjoituksia päivässä' }, [1, 2, 3].map((n) => h('button', { type: 'button', 'aria-pressed': String(settings.goal === n), text: n === 1 ? '1 harjoitus' : `${n} harjoitusta`, onclick: change(() => changeGoal(state, today(), n)) })))),
    h('section', { class: 'block' }, h('h2', { text: 'Ääni' }),
      toggle('Lue espanja ääneen automaattisesti', '', 'autoplay'),
      toggle('Kuuntelutehtävät', 'Kuulet sanan tai lauseen ja valitset suomennoksen.', 'listen'),
      !canSpeak() && h('p', { class: 'notice bad', text: 'Puhelimesta ei löydy espanjan ääntä. Asenna se kohdasta Asetukset, Tekstistä puheeksi.' }),
      canSpeak() && !hasFiles() && h('p', { class: 'sub', text: 'Käytössä on puhelimen oma ääni.' })),
    device.canRemind() && h('section', { class: 'block' }, h('h2', { text: 'Muistutus' }),
      toggle('Muistuta, jos päivä on harjoittelematta', 'Chrome päättää kellonajan itse. Muistutus toimii vain aloitusnäytölle lisätyssä sovelluksessa.', 'remind', device.setReminder)),
    !device.standalone() && h('section', { class: 'block' }, h('h2', { text: 'Aloitusnäyttö' }),
      device.canInstall() ? h('button', { class: 'btn', type: 'button', text: 'Lisää aloitusnäytölle', onclick: device.install })
        : h('p', { text: 'Avaa Chromen valikko (kolme pistettä) ja valitse Lisää aloitusnäytölle tai Asenna sovellus.' })),
    h('section', { class: 'block' }, h('h2', { text: 'Nimi' }), h('label', { class: 'field', htmlFor: 'nimi' }, 'Nimi näkyy vain tervehdyksessä'), name),
    h('section', { class: 'block' }, h('h2', { text: 'Varmuuskopio' }),
      h('p', { text: 'Edistyminen on vain tässä puhelimessa. Tallenna kopio, jos vaihdat puhelinta tai tyhjennät selaimen tiedot.' }),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', text: 'Tallenna kopio', onclick: () => device.saveFile(`espanja-${today()}.json`, exportText()) }),
        h('button', { class: 'btn plain', type: 'button', text: 'Palauta kopio', onclick: () => file.click() })), file),
    h('section', { class: 'block' }, h('h2', { text: 'Tietoja' }),
      h('p', { text: 'Sovellus ei lähetä tietojasi mihinkään, eikä siinä ole mainoksia tai seurantaa.' }),
      h('p', { class: 'sub', text: `${WORDS.length} sanaa, ${VERB_ITEMS.length} verbitehtävää, ${PHRASES.length} kysymystä ja vastausta sekä ${DIALOGUES.length} keskustelua. Fontit Sansita ja Alegreya Sans (SIL Open Font License). Kartta: es-atlas, © Instituto Geográfico Nacional de España.${audioSource() ? ` Ääntäminen: ${audioSource()}.` : ''}` }),
      h('button', { class: 'btn danger', type: 'button', text: 'Aloita kaikki alusta', onclick: () => confirmDialog({
        title: 'Poistetaanko kaikki edistyminen?', text: 'Sanat, putki, postikortit ja asetukset poistetaan tästä puhelimesta. Tätä ei voi perua.', yes: 'Poista kaikki', no: 'Peruuta', danger: true,
        onYes: () => { reset(); location.hash = '#/tanaan'; location.reload(); } }) }))));
}

export { dayState, save };
