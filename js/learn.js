// Oppimislogiikka: kertausvälit ja käyttäjän tasoon mukautuva profiili.
// Puhdasta laskentaa ilman käyttöliittymää, jotta sen voi testata (tests/).

import { addDays } from './dates.js';

// Laatikko 0 = uusi ... 6 = osaa hyvin. Luku on päiviä seuraavaan kertaukseen.
export const INTERVALS = [0, 1, 2, 4, 9, 20, 45];
export const KNOWN_BOX = 3;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/**
 * Kirjaa vastauksen. `touched` on tämän harjoituksen aikana jo kirjatut tunnisteet:
 * asia nousee enintään yhden laatikon harjoitusta kohti, mutta virhe pudottaa aina.
 * `extra` on ylimääräistä kertausta: ennen aikojaan kerrattu asia ei nouse, joten seuraava kertauspäivä ei karkaa.
 */
export function recordAnswer(state, id, result, day, touched, { extra = false } = {}) {
  const it = state.items[id] ?? { b: 0, d: day, n: 0, w: 0 };
  it.n += 1;
  const first = !touched.has(id);
  if (result === 'wrong') {
    it.w += 1;
    it.b = Math.floor(it.b / 2);
    it.d = addDays(day, 1);
  } else if (first && !(extra && it.d > day)) {
    // "Melkein" pitää laatikon ennallaan: asia tulee pian uudelleen.
    if (result === 'ok') it.b = Math.min(6, it.b + 1);
    else it.b = Math.max(1, it.b);
    it.d = addDays(day, INTERVALS[it.b]);
  }
  touched.add(id);
  state.items[id] = it;
  return it;
}

export function markKnown(state, id, day) {
  state.items[id] = { b: 5, d: addDays(day, INTERVALS[5]), n: 1, w: 0 };
}

export const isDue = (it, day) => Boolean(it) && it.d <= day;

// Kuinka todennäköisesti uusi asia valitaan: lähimpänä käyttäjän tasoa oleva todennäköisimmin,
// selvästi liian vaikeat eivät koskaan.
export function levelWeight(level, skill) {
  if (level > skill + 0.95) return 0;
  const diff = level - skill;
  return Math.exp(-(diff * diff) / 0.6) + 0.02;
}

export function pickWeighted(pool, weight, n, rnd = Math.random) {
  const left = pool.map((x) => [x, weight(x)]).filter(([, w]) => w > 0);
  const out = [];
  while (out.length < n && left.length) {
    let r = rnd() * left.reduce((s, [, w]) => s + w, 0);
    let i = 0;
    while (i < left.length - 1 && (r -= left[i][1]) > 0) i += 1;
    out.push(left[i][0]);
    left.splice(i, 1);
  }
  return out;
}

/**
 * Säätää tasoa harjoituksen tuloksen perusteella. Vertailukohta on käyttäjän oma sopiva
 * onnistumisosuus (profile.target), jonka sovellus oppii palautteesta.
 * tally: { alue: { right, total } } ensimmäisistä vastauksista.
 */
export function adjustFromResults(profile, tally) {
  const changes = {};
  for (const [area, { right, total }] of Object.entries(tally)) {
    if (total < 2) continue;
    const weight = Math.min(1, total / 10);
    const delta = clamp((right / total - profile.target) * 0.6, -0.15, 0.12) * weight;
    const before = profile.skill[area];
    profile.skill[area] = clamp(before + delta, 1, 4);
    changes[area] = profile.skill[area] - before;
  }
  return changes;
}

export const FEEDBACK = [
  { id: 'helppo', label: 'Liian helppo' },
  { id: 'sopiva', label: 'Juuri sopiva' },
  { id: 'vaikeahko', label: 'Vähän vaikea' },
  { id: 'vaikea', label: 'Liian vaikea' },
];

const EFFECT = {
  helppo:    { skill: 0.35, target: -0.03, newPer: 1, challenge: 0.35 },
  sopiva:    { skill: 0, target: 0, newPer: 0, challenge: 0 },
  vaikeahko: { skill: -0.12, target: 0.015, newPer: -0.5, challenge: -0.15 },
  vaikea:    { skill: -0.35, target: 0.03, newPer: -1, challenge: -0.4 },
};

/** Oppii käyttäjän omasta arviosta. areas = mitä alueita harjoitus sisälsi. */
export function applyFeedback(profile, answer, areas, accuracy) {
  const e = EFFECT[answer];
  if (!e) return;
  for (const a of areas) profile.skill[a] = clamp(profile.skill[a] + e.skill, 1, 4);
  // "Juuri sopiva" kertoo, millä onnistumisosuudella harjoittelu tuntuu hyvältä.
  const target = answer === 'sopiva'
    ? profile.target + 0.3 * (accuracy - profile.target)
    : profile.target + e.target;
  profile.target = clamp(target, 0.65, 0.92);
  profile.newPer = clamp(profile.newPer + e.newPer, 1, 6);
  profile.challenge = clamp(profile.challenge + e.challenge, -1, 1);
}

// Alussa kysytään joka kerta, myöhemmin joka kolmas harjoitus. Lisäksi kysytään,
// jos tulos poikkeaa selvästi siitä, mikä on tähän asti tuntunut sopivalta.
export function shouldAsk(state, accuracy) {
  const since = state.sessions - state.lastAsked;
  if (state.sessions <= 3 || since >= 3) return true;
  return since >= 2 && Math.abs(accuracy - state.profile.target) > 0.2;
}

export const LEVEL_NAMES = ['Ensiaskeleet', 'Alkeet', 'Perustaso', 'Perustaso plus'];
export const levelName = (skill) => LEVEL_NAMES[clamp(Math.floor(skill + 0.25), 1, 4) - 1];
