// Harjoitusten kokoaminen: mitä kysytään ja missä muodossa.

import { WORDS } from './data/words.js';
import { SENTENCES, CONJ, RULES, FORMS } from './data/verbs.js';
import { PHRASES, DIALOGUES, PLACES } from './data/phrases.js';
import { isDue, levelWeight, pickWeighted } from './learn.js';
import { norm, toChips } from './check.js';
import { voiceOf, lineVoice, other } from './speech-list.js';

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/* ---------- Mitä asioita harjoitellaan ---------- */

function split(state, pool, day) {
  const due = [];
  const waiting = [];
  const unseen = [];
  for (const x of pool) {
    const it = state.items[x.id];
    if (!it) unseen.push(x);
    else if (isDue(it, day)) due.push(x);
    else waiting.push(x);
  }
  const box = (x) => state.items[x.id].b;
  due.sort((a, b) => box(a) - box(b) || (state.items[a.id].d < state.items[b.id].d ? -1 : 1));
  waiting.sort((a, b) => box(a) - box(b) || (state.items[a.id].d < state.items[b.id].d ? -1 : 1));
  return { due, waiting, unseen };
}

/** Jakaa n tehtävää uusien (kaksi tehtävää kukin) ja kerrattavien kesken. */
export function plan(state, pool, area, n, day, rnd) {
  const { due, waiting, unseen } = split(state, pool, day);
  // Itse valitussa teemassa helpoimmat sanat ovat aina tarjolla, vaikka ne olisivat käyttäjän tason yläpuolella.
  const skill = Math.max(state.profile.skill[area], Math.min(...pool.map((x) => x.level)) - 0.5);
  const half = Math.floor(n / 2);
  let want = clamp(Math.round((state.profile.newPer * n) / 8), 1, half);
  if (due.length > n) want = Math.max(1, want - 1);
  const room = n - 2 * want;
  if (due.length < room) want = Math.min(half, want + Math.floor((room - due.length) / 2));

  const weigh = (x) => levelWeight(x.level, skill);
  const fresh = pickWeighted(unseen, weigh, want, rnd);
  const review = due.slice(0, n - 2 * fresh.length);
  let left = n - 2 * fresh.length - review.length;
  const single = left > 0
    ? pickWeighted(unseen.filter((x) => !fresh.includes(x)), weigh, left, rnd) : [];
  left -= single.length;
  if (left > 0) review.push(...waiting.slice(0, left));
  return { fresh, single, review };
}

const boxOf = (state, id) => {
  const b = state.items[id]?.b ?? 0;
  return clamp(b + Math.round(state.profile.challenge), 0, 6);
};

/* ---------- Sanat ---------- */

const gloss = (w) => w.fi.join(', ');
const keys = (w) => w.fi.map(norm);
const clash = (a, b) => a.es === b.es || norm(a.bare) === norm(b.bare) || keys(a).some((k) => keys(b).includes(k));

function wordDistractors(w, n, rnd) {
  const ok = (x) => !clash(w, x);
  const near = WORDS.filter((x) => x.theme === w.theme && Math.abs(x.level - w.level) <= 1 && ok(x));
  const far = WORDS.filter((x) => x.theme !== w.theme && x.level <= Math.max(2, w.level) && ok(x)
    && Boolean(x.art) === Boolean(w.art));
  const out = [];
  for (const x of [...shuffle(near, rnd), ...shuffle(far, rnd)]) {
    if (out.length === n) break;
    if (!out.some((y) => clash(x, y))) out.push(x);
  }
  return out;
}

const spellable = (w) => !/[\s¿]/.test(w.bare) && w.bare.length >= 3 && w.bare.length <= 10;
const typable = (w) => w.es.length <= 16;

export function wordStep(w, type, rnd = Math.random) {
  const base = {
    area: 'sanat', id: w.id, level: w.level,
    reveal: { es: w.es, voice: voiceOf(w.es), fi: gloss(w), why: w.hint },
  };
  const options = (toText, lang) => shuffle(
    [w, ...wordDistractors(w, 3, rnd)].map((x) => ({ text: toText(x), lang, ok: x === w })), rnd);

  switch (type) {
    case 'fi-es':
      return { ...base, type: 'choice', ask: 'Miten tämä sanotaan espanjaksi?',
        prompt: { text: gloss(w), lang: 'fi' }, options: options((x) => x.es, 'es') };
    case 'listen':
      return { ...base, type: 'choice', ask: 'Kuuntele. Mitä sana tarkoittaa?',
        prompt: { text: w.es, lang: 'es', say: true, hidden: true }, options: options(gloss, 'fi') };
    case 'article':
      return { ...base, type: 'choice', small: true, ask: 'Kumpi artikkeli?',
        prompt: { text: `__ ${w.bare}`, lang: 'es', sub: gloss(w) },
        options: ['el', 'la'].map((a) => ({ text: a, lang: 'es', ok: a === w.art })) };
    case 'letters':
      return { ...base, type: 'build', mode: 'letters', ask: 'Kokoa sana kirjaimista.',
        prompt: { text: gloss(w), lang: 'fi' }, first: w.art,
        target: w.bare, locked: 0, chips: shuffle([...w.bare], rnd) };
    case 'type':
      return { ...base, type: 'type', ask: 'Kirjoita espanjaksi.',
        prompt: { text: gloss(w), lang: 'fi' },
        accept: [w.es, ...WORDS.filter((x) => x !== w && keys(x).some((k) => keys(w).includes(k))).map((x) => x.es)],
        others: WORDS };
    default:
      return { ...base, type: 'card', word: w };
  }
}

// Suomesta espanjaan: tehtävä vaikeutuu sitä mukaa, kun sana tulee tutuksi.
function reverseType(state, w, rnd, listen) {
  const b = boxOf(state, w.id);
  const noun = w.art === 'el' || w.art === 'la';
  let types;
  if (b <= 1) types = ['fi-es', 'fi-es', listen && 'listen', noun && 'article'];
  else if (b === 2) types = ['fi-es', spellable(w) && 'letters', spellable(w) && 'letters', listen && 'listen', noun && 'article'];
  else types = typable(w) ? ['type', 'type', spellable(w) && 'letters', listen && 'listen'] : ['fi-es', listen && 'listen'];
  return pick(types.filter(Boolean), rnd);
}

/** Sanakortit: ensin espanja, käännettynä suomi. Käänteisessä harjoituksessa (reverse) lähdetään suomesta. */
function wordSteps(state, pool, n, day, rnd, { reverse = false, listen = false } = {}) {
  const { fresh, single, review } = plan(state, pool, 'sanat', n, day, rnd);
  const steps = [];
  const later = [];
  const intro = (w) => ({ type: 'intro', view: 'word', word: w });
  const first = (w) => wordStep(w, reverse ? 'fi-es' : 'card', rnd);
  const again = (w) => wordStep(w, reverse ? reverseType(state, w, rnd, listen) : 'card', rnd);
  for (let i = 0; i < fresh.length; i += 2) {
    const pair = fresh.slice(i, i + 2);
    steps.push(...pair.map(intro), ...shuffle(pair, rnd).map(first));
    if (review.length) steps.push(...review.splice(0, 1).map(again));
    later.push(...pair.map(again));
  }
  single.forEach((w) => steps.push(intro(w), first(w)));
  review.forEach((w) => later.push(again(w)));
  return [...steps, ...shuffle(later, rnd)];
}

/* ---------- Sanapankki ---------- */

const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));

/** Kaikki sanat, joita käyttäjä on jo harjoitellut. Viimeksi tulleet ovat ensimmäisinä. */
export const wordBank = (state) => Object.keys(state.items).map((id) => WORD_BY_ID.get(id)).filter(Boolean).reverse();

// Ensin sanat, joiden kertausaika on tullut, ja loput arpomalla niin, että epävarmimmat osuvat useimmin.
function bankSteps(state, n, day, rnd, { reverse, listen }) {
  const { due, waiting } = split(state, wordBank(state), day);
  const chosen = due.slice(0, n);
  chosen.push(...pickWeighted(waiting, (w) => 1 / (1 + state.items[w.id].b), n - chosen.length, rnd));
  return shuffle(chosen, rnd).map((w) => wordStep(w, reverse ? reverseType(state, w, rnd, listen) : 'card', rnd));
}

/* ---------- Ser, estar ja hay ---------- */

export const RULE_ORDER = [
  'ser-kuka', 'taulu-ser', 'ser-mista', 'estar-paikka', 'taulu-estar', 'hay-on', 'estar-olo', 'ser-piirre',
  'hay-kysy', 'ser-aika', 'estar-tila', 'hay-esta', 'ser-oma', 'ser-hinta', 'estar-ndo', 'hay-que',
  'ser-tapahtuma', 'ser-estar',
];

export const VERB_ITEMS = [
  ...SENTENCES,
  ...CONJ.map((c) => ({ ...c, rule: `taulu-${c.verb}` })),
];
const ruleVerb = (r) => (r.startsWith('taulu-') ? r.slice(6) : RULES[r].verb);
export const ruleLevel = Object.fromEntries(RULE_ORDER.map((r) =>
  [r, Math.min(...VERB_ITEMS.filter((x) => x.rule === r).map((x) => x.level))]));

export function verbOptions(s, rnd) {
  const cap = (x) => (s.atStart ? x[0].toUpperCase() + x.slice(1) : x);
  let wrong;
  if (s.answer === 'hay') {
    wrong = shuffle(['es', 'está', 'son', 'están'], rnd).slice(0, 2);
  } else {
    const mine = s.verb;
    const twin = mine === 'ser' ? 'estar' : 'ser';
    const i = FORMS[mine].indexOf(s.answer);
    // Toisen verbin sama persoona on aina mukana, sillä juuri siitä valinnassa on kyse.
    wrong = [FORMS[twin][i], i === 2 || i === 5 ? 'hay' : FORMS[mine][(i + 1 + Math.floor(rnd() * 5)) % 6]];
  }
  return shuffle([s.answer, ...wrong], rnd).map((x) => ({ text: cap(x), lang: 'es', ok: x === s.answer }));
}

const flexible = /\b(hoy|ahora|todavía|mañana|ya)\b|[,:]/i;
const chippable = (s) => !s.atStart && !flexible.test(s.full) && toChips(s.full).length >= 3 && toChips(s.full).length <= 8;

export function verbStep(x, type, rnd = Math.random) {
  if (x.form) {
    const base = {
      area: 'verbit', id: x.id, level: x.level,
      reveal: { es: x.form, voice: voiceOf(x.form), fi: x.person.fi, why: `${x.person.es}: ${x.form}` },
      prompt: { text: x.person.es, lang: 'es', sub: x.person.fi },
    };
    if (type === 'type') return { ...base, type: 'type', strict: true, ask: `Kirjoita ${x.verb}-verbin muoto.`, accept: [x.form] };
    const wrong = shuffle(FORMS[x.verb].filter((f) => f !== x.form), rnd).slice(0, 3);
    return { ...base, type: 'choice', small: true, ask: `Valitse ${x.verb}-verbin muoto.`,
      options: shuffle([x.form, ...wrong], rnd).map((f) => ({ text: f, lang: 'es', ok: f === x.form })) };
  }
  const base = {
    area: 'verbit', id: x.id, level: x.level,
    reveal: { es: x.full, voice: voiceOf(x.full), fi: x.fi, why: RULES[x.rule].why },
  };
  if (type === 'chips') {
    const target = toChips(x.full);
    const extra = shuffle(verbOptions(x, rnd).filter((o) => !o.ok).map((o) => o.text), rnd).slice(0, 1);
    return { ...base, type: 'build', mode: 'words', ask: 'Kokoa lause espanjaksi.',
      prompt: { text: x.fi, lang: 'fi' }, target: x.full, locked: 1,
      first: target[0], chips: shuffle([...target.slice(1), ...extra], rnd) };
  }
  const prompt = { text: x.text, lang: 'es', sub: x.fi };
  if (type === 'type') return { ...base, type: 'type', strict: true, ask: 'Täydennä lause.', prompt, accept: [x.answer] };
  return { ...base, type: 'choice', small: true, ask: 'Täydennä lause.', prompt, options: verbOptions(x, rnd) };
}

function verbType(state, x, rnd) {
  const b = boxOf(state, x.id);
  if (x.form) return b >= 3 ? 'type' : 'choice';
  if (b <= 1) return 'choice';
  if (b === 2) return chippable(x) && rnd() < 0.6 ? 'chips' : 'choice';
  return chippable(x) && rnd() < 0.4 ? 'chips' : 'type';
}

function verbSteps(state, n, day, rnd, verb) {
  const skill = state.profile.skill.verbit;
  const pool = VERB_ITEMS.filter((x) => !verb || ruleVerb(x.rule) === verb);
  const seen = new Set(state.rules);
  const maxNew = n >= 8 ? 2 : 1;
  const newRules = RULE_ORDER
    .filter((r) => !seen.has(r) && (!verb || ruleVerb(r) === verb) && ruleLevel[r] <= skill + 0.95)
    .slice(0, maxNew);

  const steps = [];
  let left = n;
  for (const r of newRules) {
    const items = pickWeighted(pool.filter((x) => x.rule === r && !state.items[x.id]),
      (x) => levelWeight(x.level, skill), Math.min(left, n >= 8 ? 3 : 2), rnd);
    if (!items.length) continue;
    steps.push({ type: 'intro', view: r.startsWith('taulu-') ? 'table' : 'rule', rule: r });
    steps.push(...items.map((x) => verbStep(x, 'choice', rnd)));
    left -= items.length;
  }
  if (left > 0) {
    const known = pool.filter((x) => seen.has(x.rule));
    const { due, waiting, unseen } = split(state, known, day);
    const chosen = due.slice(0, left);
    chosen.push(...pickWeighted(unseen, (x) => levelWeight(x.level, skill), left - chosen.length, rnd));
    chosen.push(...waiting.slice(0, left - chosen.length));
    steps.push(...shuffle(chosen, rnd).map((x) => verbStep(x, verbType(state, x, rnd), rnd)));
  }
  return steps;
}

/* ---------- Kysymykset ja vastaukset ---------- */

const share = (a, b) => [...a].some((c) => b.includes(c));
const staffOf = (place) => PLACES.find((p) => p.id === place).staff;

export function replyOptions(p, rnd) {
  const pool = PHRASES.filter((x) => x.place === p.place && x !== p && !share(x.groups, p.groups)
    && x.a !== p.a && x.level <= Math.max(2, p.level));
  return shuffle([p, ...shuffle(pool, rnd).slice(0, 2)], rnd).map((x) => ({ text: x.a, fi: x.aFi, lang: 'es', ok: x === p }));
}

export function phraseStep(p, type, rnd = Math.random) {
  const qv = lineVoice(p.who);
  const both = [{ es: p.q, fi: p.qFi, voice: qv }, { es: p.a, fi: p.aFi, voice: other(qv) }];
  const base = { area: 'fraasit', id: p.id, level: p.level };
  // Käyttäjän oma repliikki: joko hänen kysymyksensä tai hänen vastauksensa.
  const mine = p.who === 's' ? both[0] : both[1];
  const theirs = p.who === 's' ? both[1] : both[0];
  const peers = (get, own) => {
    const pool = shuffle(PHRASES.filter((x) => x.place === p.place && x !== p && x.level <= Math.max(2, p.level)
      && !share(x.groups, p.groups)), rnd);
    const out = [];
    for (const x of pool) {
      const line = get(x);
      if (out.length < 2 && line !== own && !out.includes(line)) out.push(line);
    }
    return out;
  };
  const mineOf = (x, k) => (x.who === 's' ? x[k === 'es' ? 'q' : 'qFi'] : x[k === 'es' ? 'a' : 'aFi']);
  const theirsOf = (x, k) => (x.who === 's' ? x[k === 'es' ? 'a' : 'aFi'] : x[k === 'es' ? 'q' : 'qFi']);
  const opts = (own, wrong, lang) => shuffle([own, ...wrong], rnd).map((t) => ({ text: t, lang, ok: t === own }));

  switch (type) {
    case 'reply':
      return { ...base, type: 'choice', long: true,
        ask: p.who === 'h' ? `${staffOf(p.place)} kysyy. Mitä vastaat?` : 'Kysyt näin. Mikä vastaus sopii?',
        prompt: { text: p.q, lang: 'es', say: true, voice: qv }, options: replyOptions(p, rnd),
        reveal: { ...both[1], pair: both[0] } };
    case 'say':
      return { ...base, type: 'choice', long: true, ask: 'Haluat sanoa näin. Mikä on oikein?',
        prompt: { text: mine.fi, lang: 'fi' }, options: opts(mine.es, peers((x) => mineOf(x, 'es'), mine.es), 'es'),
        reveal: mine };
    case 'chips': {
      const target = toChips(mine.es);
      return { ...base, type: 'build', mode: 'words', ask: 'Kokoa lause espanjaksi.',
        prompt: { text: mine.fi, lang: 'fi' }, target: mine.es, locked: 1, first: target[0],
        chips: shuffle(target.slice(1), rnd), reveal: mine };
    }
    case 'listen':
      return { ...base, type: 'choice', long: true, ask: 'Kuuntele. Mitä sinulle sanotaan?',
        prompt: { text: theirs.es, lang: 'es', say: true, voice: theirs.voice, hidden: true },
        options: opts(theirs.fi, peers((x) => theirsOf(x, 'fi'), theirs.fi), 'fi'), reveal: theirs };
    default:
      return { ...base, type: 'choice', long: true, ask: 'Mitä tämä tarkoittaa?',
        prompt: { text: p.q, lang: 'es', say: true, voice: qv },
        options: opts(p.qFi, peers((x) => x.qFi, p.qFi), 'fi'), reveal: both[0] };
  }
}

const mineEs = (p) => (p.who === 's' ? p.q : p.a);
const canChip = (p) => { const n = toChips(mineEs(p)).length; return n >= 3 && n <= 8 && !/[.?]\s/.test(mineEs(p)); };

function phraseType(state, p, rnd, listen) {
  const b = boxOf(state, p.id);
  const types = b <= 1 ? ['reply', 'say', listen && 'listen']
    : b === 2 ? ['reply', 'say', canChip(p) && 'chips', listen && 'listen']
      : [canChip(p) && 'chips', canChip(p) && 'chips', 'reply', listen && 'listen'];
  return pick(types.filter(Boolean), rnd);
}

function phraseSteps(state, pool, n, day, rnd, listen) {
  const { fresh, single, review } = plan(state, pool, 'fraasit', n, day, rnd);
  const steps = [];
  const later = [];
  fresh.forEach((p) => {
    // Esittelyssä ei näy suomennosta, joten ensimmäinen vastaus on arvaus eikä kerro käyttäjän tasosta.
    steps.push({ type: 'intro', view: 'phrase', phrase: p }, { ...phraseStep(p, 'meaning', rnd), guess: true });
    later.push(phraseStep(p, 'reply', rnd));
  });
  single.forEach((p) => steps.push({ type: 'intro', view: 'phrase', phrase: p }, phraseStep(p, 'reply', rnd)));
  review.forEach((p) => later.push(phraseStep(p, phraseType(state, p, rnd, listen), rnd)));
  return [...steps, ...shuffle(later, rnd)];
}

/* ---------- Keskustelut ---------- */

export function dialogueSteps(d, rnd = Math.random) {
  return d.turns.map((t, i) => ({
    type: 'turn', area: 'fraasit', id: null, level: d.level, dialogue: d, turn: i,
    options: shuffle(t.o.map(([es, fi], k) => ({ text: es, fi, lang: 'es', ok: k === 0 })), rnd),
    reveal: { es: t.o[0][0], fi: t.o[0][1], voice: other(d.voice) },
  }));
}

export function pickDialogue(state, rnd = Math.random) {
  const skill = state.profile.skill.fraasit;
  const open = DIALOGUES.filter((d) => d.level <= skill + 0.95);
  const least = Math.min(...open.map((d) => state.dialogues[d.id] ?? 0));
  return pick(open.filter((d) => (state.dialogues[d.id] ?? 0) === least), rnd);
}

/* ---------- Koko harjoitus ---------- */

export function buildSession(state, spec, day, { listen = false, rnd = Math.random } = {}) {
  const n = 12;
  switch (spec.kind) {
    case 'sanat':
      if (spec.bank) return bankSteps(state, n, day, rnd, { reverse: spec.reverse === true, listen });
      return wordSteps(state, spec.theme ? WORDS.filter((w) => w.theme === spec.theme) : WORDS, n, day, rnd, { reverse: spec.reverse === true, listen });
    case 'verbit':
      return verbSteps(state, n, day, rnd, spec.verb);
    case 'fraasit':
      return phraseSteps(state, spec.place ? PHRASES.filter((p) => p.place === spec.place) : PHRASES, 10, day, rnd, listen);
    case 'keskustelu':
      return dialogueSteps(DIALOGUES.find((d) => d.id === spec.dialogue), rnd);
    default: {
      // Päivän harjoitus: kaikkia kolmea aihetta. Päivän toiseen harjoitukseen kuuluu keskustelu.
      const second = (state.days[day]?.s ?? 0) % 2 === 1;
      const last = second ? dialogueSteps(pickDialogue(state, rnd), rnd) : phraseSteps(state, PHRASES, 3, day, rnd, listen);
      return [
        ...wordSteps(state, WORDS, second ? 5 : 6, day, rnd),
        ...verbSteps(state, 3, day, rnd),
        ...last,
      ];
    }
  }
}

/** Virheen jälkeen sama asia kysytään lopussa uudelleen. */
export function retryOf(step, rnd = Math.random) {
  if (!step.id || step.retry) return null;
  const again = { ...step, retry: true };
  if (step.options) again.options = step.small && step.options.length === 2 ? step.options : shuffle(step.options, rnd);
  if (step.chips) again.chips = shuffle(step.chips, rnd);
  return again;
}
