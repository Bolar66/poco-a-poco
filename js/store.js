// Tallennus. Kaikki tieto pysyy tässä puhelimessa (localStorage).
// Avaimissa on etuliite, koska GitHub Pages jakaa saman osoitteen kaikille käyttäjän projekteille.

import { isDay } from './dates.js';
import { CITIES } from './data/cities.js';

const KEY = 'pocoapoco.v1';
const BACKUP_KEY = 'pocoapoco.v1.edellinen';
const MAX_IMPORT = 2_000_000;

export const AREAS = ['sanat', 'verbit', 'fraasit'];

export function freshState() {
  return {
    v: 1,
    started: false,
    tested: '',     // päivä, jona alkutesti on tehty
    name: '',
    settings: { goal: 2, autoplay: true, listen: true, remind: false },
    // Käyttäjän profiili: taso alueittain sekä opitut mieltymykset (ks. learn.js).
    profile: {
      skill: { sanat: 1, verbit: 1, fraasit: 1 },
      target: 0.82,
      newPer: 3,
      challenge: 0,
    },
    items: {},      // id -> { b: laatikko 0–6, d: seuraava kertauspäivä, n: vastauksia, w: vääriä }
    rules: [],      // jo nähdyt verbisäännöt
    days: {},       // päivä -> { s: harjoituksia, t: tehtäviä, c: oikein, g: tavoite täynnä }
    streak: { count: 0, best: 0, last: '', siestas: 1, siestaDays: [], toward: 0 },
    trip: { leg: 0, step: 0, cards: [], done: '', at: '' }, // done = päivä, jona koko kartta tuli valmiiksi, at = missä sen jälkeen ollaan
    feedback: [],   // { d, kind, acc, answer }
    sessions: 0,
    lastAsked: 0,
    dialogues: {},
  };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const num = (x, lo, hi, dflt) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt);
const int = (x, lo, hi, dflt) => Math.round(num(x, lo, hi, dflt));
const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');

// Rakentaa tilan aina puhtaalta pohjalta ja poimii siihen vain tunnetut, tarkistetut kentät.
// Käytetään sekä latauksessa että varmuuskopion palautuksessa.
export function sanitize(raw) {
  const s = freshState();
  if (!isObj(raw)) return s;
  s.started = raw.started === true;
  s.tested = isDay(raw.tested) ? raw.tested : '';
  s.name = str(raw.name, 40);

  if (isObj(raw.settings)) {
    s.settings.goal = int(raw.settings.goal, 1, 3, 2);
    s.settings.autoplay = raw.settings.autoplay !== false;
    s.settings.listen = raw.settings.listen !== false;
    s.settings.remind = raw.settings.remind === true;
  }
  if (isObj(raw.profile)) {
    const p = raw.profile;
    for (const a of AREAS) s.profile.skill[a] = num(p.skill?.[a], 1, 4, 1);
    s.profile.target = num(p.target, 0.65, 0.92, 0.82);
    s.profile.newPer = num(p.newPer, 1, 6, 3);
    s.profile.challenge = num(p.challenge, -1, 1, 0);
  }
  if (isObj(raw.items)) {
    for (const [id, it] of Object.entries(raw.items).slice(0, 5000)) {
      if (!/^[wvcp]:/.test(id) || id.length > 200 || !isObj(it)) continue;
      s.items[id] = {
        b: int(it.b, 0, 6, 0),
        d: isDay(it.d) ? it.d : '2000-01-01',
        n: int(it.n, 0, 1e6, 0),
        w: int(it.w, 0, 1e6, 0),
      };
    }
  }
  if (Array.isArray(raw.rules)) s.rules = raw.rules.filter((r) => typeof r === 'string' && r.length < 40).slice(0, 60);
  if (isObj(raw.days)) {
    for (const [d, v] of Object.entries(raw.days).slice(0, 5000)) {
      if (!isDay(d) || !isObj(v)) continue;
      s.days[d] = { s: int(v.s, 0, 999, 0), t: int(v.t, 0, 1e5, 0), c: int(v.c, 0, 1e5, 0), g: v.g === true };
    }
  }
  if (isObj(raw.streak)) {
    const k = raw.streak;
    s.streak = {
      count: int(k.count, 0, 1e5, 0),
      best: int(k.best, 0, 1e5, 0),
      last: isDay(k.last) ? k.last : '',
      siestas: int(k.siestas, 0, 2, 0),
      siestaDays: Array.isArray(k.siestaDays) ? k.siestaDays.filter(isDay).slice(-400) : [],
      toward: int(k.toward, 0, 5, 0),
    };
  }
  if (isObj(raw.trip)) {
    s.trip = {
      leg: int(raw.trip.leg, 0, CITIES.length - 1, 0),
      step: 0,
      done: isDay(raw.trip.done) ? raw.trip.done : '',
      at: CITIES.some((c) => c.id === raw.trip.at) ? raw.trip.at : '',
      cards: Array.isArray(raw.trip.cards)
        ? raw.trip.cards.filter((c) => isObj(c) && isDay(c.d) && CITIES.some((x) => x.id === c.id))
          .map((c) => ({ id: c.id, d: c.d })).slice(0, CITIES.length)
        : [],
    };
    s.trip.step = int(raw.trip.step, 0, CITIES[s.trip.leg].steps - 1, 0);
  }
  if (Array.isArray(raw.feedback)) {
    s.feedback = raw.feedback.filter((f) => isObj(f) && isDay(f.d))
      .map((f) => ({ d: f.d, kind: str(f.kind, 20), acc: num(f.acc, 0, 1, 0), answer: str(f.answer, 20) })).slice(-60);
  }
  s.sessions = int(raw.sessions, 0, 1e6, 0);
  s.lastAsked = int(raw.lastAsked, 0, 1e6, 0);
  if (isObj(raw.dialogues)) {
    for (const [id, n] of Object.entries(raw.dialogues).slice(0, 100)) {
      if (id.startsWith('d:') && id.length < 40) s.dialogues[id] = int(n, 0, 1e5, 0);
    }
  }
  return s;
}

function read(key) {
  try {
    const text = localStorage.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export let state = freshState();
export let saveFailed = false;

// Viimeksi luettu tai kirjoitettu tallenne. Jos puhelimessa on nyt jokin muu, sovellus on ollut auki myös toisessa ikkunassa.
let seen = null;
const stored = () => { try { return localStorage.getItem(KEY); } catch { return seen; } };
export const changedElsewhere = () => stored() !== seen;

/** Varakopiota tarvitaan vain avattaessa. Jos tiedot on nollattu toisessa ikkunassa, sitä ei saa herättää henkiin. */
export function load({ backup = true } = {}) {
  seen = stored();
  state = sanitize(read(KEY) ?? (backup ? read(BACKUP_KEY) : null));
  return state;
}

export function save() {
  try {
    const text = JSON.stringify(state);
    localStorage.setItem(KEY, text);
    seen = text;
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
}

// Otetaan talteen ehjä kopio aina harjoituksen päätteeksi.
export function checkpoint() {
  save();
  try { localStorage.setItem(BACKUP_KEY, JSON.stringify(state)); } catch { /* pääkopio on tallessa */ }
}

export function reset() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(BACKUP_KEY); } catch { /* ei tallennustilaa */ }
  seen = null;
  state = freshState();
}

export const exportText = () => JSON.stringify({ app: 'poco-a-poco', ...state });

export function importText(text) {
  if (typeof text !== 'string' || text.length > MAX_IMPORT) throw new Error('Tiedosto on liian suuri.');
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('Tiedosto ei ole varmuuskopio.'); }
  if (!isObj(raw) || raw.app !== 'poco-a-poco' || raw.v !== 1) throw new Error('Tiedosto ei ole tämän sovelluksen varmuuskopio.');
  // Muistutus on tämän puhelimen asetus: lupa siihen ei siirry kopion mukana.
  const { remind } = state.settings;
  state = sanitize(raw);
  state.settings.remind = remind;
  checkpoint();
  return state;
}
