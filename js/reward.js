// Päivittäinen palkitseminen: päiväputki, siestapäivät ja matka kaupungista toiseen.

import { addDays, diffDays } from './dates.js';
import { CITIES } from './data/cities.js';

const DAY_STEPS = 3;
const SIESTA_EVERY = 5;
const SIESTA_MAX = 2;

/**
 * Tarkistaa väliin jääneet päivät. Säästetyt siestapäivät käytetään automaattisesti,
 * ja putki katkeaa vasta, kun ne eivät riitä. Kutsutaan sovelluksen avautuessa.
 */
export function settleStreak(state, day) {
  const k = state.streak;
  if (!k.last || k.count === 0) return { used: 0, broken: false };
  const missed = diffDays(k.last, day) - 1;
  if (missed <= 0) return { used: 0, broken: false };
  if (missed <= k.siestas) {
    for (let i = 1; i <= missed; i += 1) k.siestaDays.push(addDays(k.last, i));
    k.siestas -= missed;
    k.last = addDays(day, -1);
    return { used: missed, broken: false };
  }
  const had = k.count;
  k.count = 0;
  k.toward = 0;
  return { used: 0, broken: true, had };
}

// Päivän matka on aina kolme askelta riippumatta siitä, montako harjoitusta tavoite sisältää.
const walkedToday = (rec, goal) => (rec.g ? DAY_STEPS : Math.floor((DAY_STEPS * Math.min(rec.s, goal)) / goal));

/** Vaihtaa päivätavoitteen. Jos uusi tavoite on jo täynnä, myös päivän laatta valmistuu heti. */
export function changeGoal(state, day, goal) {
  state.settings.goal = goal;
  const rec = state.days[day];
  if (rec && rec.s >= goal) rec.g = true;
}

/** Montako harjoituspäivää seuraavaan kaupunkiin on. 0 = perillä, kun tämän päivän tavoite täyttyy. */
export function daysToNext(state, day) {
  const left = CITIES[state.trip.leg].steps - state.trip.step;
  const today = DAY_STEPS - walkedToday(state.days[day] ?? { s: 0, g: false }, state.settings.goal);
  return Math.max(0, Math.ceil((left - today) / DAY_STEPS));
}

/** Kirjaa valmiin harjoituksen. Palauttaa, mitä käyttäjä ansaitsi. */
export function completeSession(state, day, tasks, correct) {
  settleStreak(state, day);
  const goal = state.settings.goal;
  const rec = state.days[day] ?? { s: 0, t: 0, c: 0, g: false };
  const before = walkedToday(rec, goal);
  rec.s += 1;
  rec.t += tasks;
  rec.c += correct;
  const firstToday = rec.s === 1;
  const goalNow = !rec.g && rec.s >= goal;
  if (rec.s >= goal) rec.g = true;
  state.days[day] = rec;

  const k = state.streak;
  let siestaEarned = false;
  if (firstToday && k.last !== day) {
    k.count += 1;
    k.best = Math.max(k.best, k.count);
    k.last = day;
    k.toward += 1;
    if (k.toward >= SIESTA_EVERY) {
      k.toward = 0;
      if (k.siestas < SIESTA_MAX) { k.siestas += 1; siestaEarned = true; }
    }
  }

  // Yksi ylimääräinen harjoitus päivässä antaa vielä yhden askeleen.
  let steps = Math.max(0, walkedToday(rec, goal) - before);
  if (rec.s === goal + 1) steps += 1;
  if (state.trip.done) steps = 0;

  const trip = walk(state, day, steps);
  return { firstToday, goalNow, siestaEarned, steps, streak: k.count, ...trip };
}

/** Siirtää matkaa. Viimeisen kaupungin jälkeen kartta on valmis, ja harjoittelu jatkuu ilman matkaa. */
function walk(state, day, steps) {
  const t = state.trip;
  const from = { leg: t.leg, step: t.step, cards: [...t.cards], done: t.done };
  const arrived = [];
  for (let i = 0; i < steps && !t.done; i += 1) {
    t.step += 1;
    if (t.step < CITIES[t.leg].steps) continue;
    t.cards.push({ id: CITIES[t.leg].id, d: day });
    arrived.push(CITIES[t.leg].id);
    t.step = 0;
    if (t.leg === CITIES.length - 1) t.done = day;
    else t.leg += 1;
  }
  return { from, arrived };
}

export const MILESTONES = {
  3: 'Kolme päivää peräkkäin. Hyvä alku!',
  7: 'Kokonainen viikko ilman taukoa!',
  14: 'Kaksi viikkoa. Tästä on tullut tapa.',
  21: 'Kolme viikkoa putkeen!',
  30: 'Kuukausi täynnä. ¡Increíble!',
  50: 'Viisikymmentä päivää!',
  75: 'Seitsemänkymmentäviisi päivää!',
  100: 'Sata päivää. ¡Enhorabuena!',
  200: 'Kaksisataa päivää!',
  365: 'Vuosi espanjaa joka päivä. ¡Qué maravilla!',
};
