// Alkutesti: mukautuva tasokoe ilman käyttöliittymää, jotta sen voi testata (tests/).
// Jokaisen vastauksen jälkeen päivitetään arvio siitä, millä tasolla käyttäjä todennäköisesti on,
// ja seuraava kysymys valitaan arvion mukaan.

import { WORDS } from './data/words.js';
import { PHRASES } from './data/phrases.js';
import { norm } from './check.js';
import { VERB_ITEMS, RULE_ORDER, wordStep, verbStep, phraseStep, ruleLevel } from './exercises.js';
import { recordAnswer } from './learn.js';

// guess = kuinka usein oikea vastaus syntyy arvaamalla, vaikka tarjolla on "En tiedä".
export const PARTS = [
  { area: 'sanat', min: 5, max: 8, guess: 0.15 },
  { area: 'verbit', min: 3, max: 5, guess: 0.25 },
  { area: 'fraasit', min: 3, max: 5, guess: 0.2 },
];
export const MAX_QUESTIONS = PARTS.reduce((s, p) => s + p.max, 0);

// Asteikko 1–5. Yli 4 tarkoittaa, että vaikeimmatkin asiat ovat jo hallussa.
const GRID = Array.from({ length: 17 }, (_, i) => 1 + i * 0.25);
// Tasolla 2 oleva osaa jo tason 1 asiat ja opettelee tason 2 asioita.
const chance = (skill, level, guess) => guess + (1 - guess) / (1 + Math.exp(-3 * (skill - level - 0.5)));
const scale = (b) => { const sum = b.reduce((x, y) => x + y, 0); return b.map((x) => x / sum); };
const mean = (b) => b.reduce((s, p, i) => s + p * GRID[i], 0);
const spread = (b) => { const m = mean(b); return Math.sqrt(b.reduce((s, p, i) => s + p * (GRID[i] - m) ** 2, 0)); };

// Taksin ja hotellin kaltaiset sanat ymmärtää osaamatta espanjaa, joten ne eivät mittaa mitään.
const looksFinnish = (w) => w.fi.some((f) => norm(f).slice(0, 3) === norm(w.bare).slice(0, 3));
const POOL = { sanat: WORDS.filter((w) => !looksFinnish(w)), verbit: VERB_ITEMS, fraasit: PHRASES };

const makeStep = {
  sanat: (w, n, rnd) => (n % 2 ? wordStep(w, 'fi-es', rnd)
    : { ...wordStep(w, 'listen', rnd), ask: 'Mitä tämä tarkoittaa?', prompt: { text: w.es, lang: 'es', say: true } }),
  verbit: (x, n, rnd) => verbStep(x, 'choice', rnd),
  fraasit: (p, n, rnd) => phraseStep(p, 'reply', rnd),
};

export function createTest(rnd = Math.random) {
  const skill = {};
  const log = [];
  let part = 0;
  let count = 0;
  let right = 0;
  let lost = false; // ei yhtään oikein edes helpoimmalta tasolta
  let belief = scale(GRID.map((s) => Math.exp(-0.3 * (s - 1))));
  let step = null;

  const draw = () => {
    const { area } = PARTS[part];
    const level = log.length === 0 ? 1 : Math.min(4, Math.max(1, Math.round(mean(belief) - 0.4)));
    const used = new Set(log.map((x) => x.id));
    const themes = new Set(log.map((x) => x.theme));
    const free = POOL[area].filter((x) => x.level === level && !used.has(x.id));
    const varied = free.filter((x) => !themes.has(x.theme ?? x.rule));
    const from = varied.length ? varied : free;
    const item = from[Math.floor(rnd() * from.length)];
    step = { ...makeStep[area](item, count, rnd), theme: item.theme ?? item.rule };
  };

  const closePart = () => {
    const { area } = PARTS[part];
    skill[area] = lost ? 1 : Math.min(4, Math.round(mean(belief) * 10) / 10);
    // Seuraavan osan lähtöoletus on jo mitattu taso, mutta väljästi: sanat voi osata hyvin ja verbit huonosti.
    belief = scale(GRID.map((s) => Math.exp(-((s - skill[area]) ** 2) / 4)));
    // Jos helpoimmistakaan sanoista ei tuttuja löydy, verbejä ja lauseita on turha kysyä.
    if (lost && part === 0) {
      PARTS.forEach((p) => { skill[p.area] = 1; });
      part = PARTS.length;
      return;
    }
    part += 1;
    count = 0;
    right = 0;
  };

  draw();
  return {
    log,
    skill,
    get step() { return step; },
    get done() { return part === PARTS.length; },
    get part() { return part; },
    /** Kunkin osan valmiusaste 0–1. */
    get progress() { return PARTS.map((p, i) => (i < part ? 1 : i > part ? 0 : count / p.max)); },
    answer(ok) {
      const p = PARTS[part];
      belief = scale(belief.map((b, i) => { const c = chance(GRID[i], step.level, p.guess); return b * (ok ? c : 1 - c); }));
      log.push({ id: step.id, theme: step.theme, area: p.area, level: step.level, ok });
      count += 1;
      if (ok) right += 1;
      // Aivan alusta aloittavaa ei pidetä testissä turhaan.
      lost = right === 0 && count >= p.min - 1 && step.level === 1;
      if (count === p.max || lost || (count >= p.min && spread(belief) < 0.36)) closePart();
      if (part < PARTS.length) draw(); else step = null;
    },
  };
}

/** Ottaa testin tuloksen käyttöön: taso, testissä osatut asiat ja säännöt, jotka ovat jo hallussa. */
export function applyTest(state, test, day) {
  state.tested = day;
  Object.assign(state.profile.skill, test.skill);
  const touched = new Set();
  test.log.filter((x) => x.ok && !state.items[x.id]).forEach((x) => recordAnswer(state, x.id, 'ok', day, touched));
  for (const r of RULE_ORDER) {
    if (ruleLevel[r] <= test.skill.verbit - 1 && !state.rules.includes(r)) state.rules.push(r);
  }
}
