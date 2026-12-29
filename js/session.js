// Harjoituksen kulku: tehtävien näyttäminen, tarkistus, palaute ja päätös.

import { h, icon, clear } from './dom.js';
import { state, save, checkpoint, AREAS } from './store.js';
import { today } from './dates.js';
import { buildSession, retryOf, wordBank } from './exercises.js';
import { recordAnswer, markKnown, adjustFromResults, applyFeedback, shouldAsk, FEEDBACK, levelName } from './learn.js';
import { completeSession, daysToNext, MILESTONES } from './reward.js';
import { checkTyped, checkChips } from './check.js';
import { RULES, PERSONS, FORMS } from './data/verbs.js';
import { PLACES } from './data/phrases.js';
import { CITIES } from './data/cities.js';
import { voiceOf, lineVoice, other } from './speech-list.js';
import { say, stop, canSpeak } from './audio.js';
import { es, speaker, listen, justDrawn, dayState } from './parts.js';
import { spainMap } from './map.js';
import { openWorld } from './world.js';
import { tile, cornerMotif } from './tile.js';
import { postcard } from './postcard.js';

let run = null;
let planned = null;

/** Valitsee seuraavan harjoituksen ennen siirtymistä harjoitusnäkymään. */
export const plan = (spec) => { planned = spec; };
export const takePlan = () => { const spec = planned; planned = null; return spec; };

export const active = () => Boolean(run && !run.finished);
export const abandon = () => { run = null; stop(); };

const autoplay = (text, voice) => { if (state.settings.autoplay) say(text, voice); };
const focusSoon = (el) => requestAnimationFrame(() => el?.focus({ preventScroll: true }));

export function startSession(root, spec, { onExit, onDone }) {
  const day = today();
  const steps = buildSession(state, spec, day, { listen: state.settings.listen && canSpeak() });
  run = { root, spec, day, steps, i: 0, touched: new Set(), tally: {}, right: 0, total: 0, onExit, onDone, finished: false, marks: [], bank: wordBank(state).length };
  show();
}

/* ---------- Runko ---------- */

function frame(...body) {
  const { steps, i, marks } = run;
  let task = -1;
  const squares = steps.map((st, k) => {
    if (st.type === 'intro') return null;
    task += 1;
    return h('i', { class: marks[task] ?? (k === i ? 'now' : '') });
  });
  clear(run.root).append(h('div', { class: 'session' },
    h('header', { class: 'session-top' },
      h('button', { class: 'round quiet', type: 'button', 'aria-label': 'Keskeytä harjoitus', onclick: () => run.onExit() }, icon('close')),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': steps.length, 'aria-valuenow': i, 'aria-label': 'Harjoituksen eteneminen' }, squares)),
    ...body));
  window.scrollTo(0, 0);
  justDrawn();
}

function next() {
  stop();
  run.i += 1;
  if (run.i >= run.steps.length) finish();
  else show();
}

function show() {
  const step = run.steps[run.i];
  ({ intro, card, choice, type: typed, build, turn })[step.type](step);
}

/* ---------- Uuden asian esittely ---------- */

function intro(step) {
  if (step.view === 'word') { newWord(step.word); return; }
  const go = h('button', { class: 'btn wide', type: 'button', text: 'Jatka', onclick: next });
  let body;
  if (step.view === 'phrase') {
    const p = step.phrase;
    const qv = lineVoice(p.who);
    const staff = PLACES.find((x) => x.id === p.place).staff;
    const [a, b] = p.who === 's' ? ['Sinä', staff] : [staff, 'Sinä'];
    body = [
      h('p', { class: 'ask', text: 'Uusi kysymys ja vastaus' }),
      h('div', { class: 'talk' },
        bubble(p.who === 's' ? 'me' : 'them', a, p.q, qv, p.qFi),
        bubble(p.who === 's' ? 'them' : 'me', b, p.a, other(qv), p.aFi)),
    ];
    autoplay(p.q, qv);
  } else if (step.view === 'table') {
    if (!state.rules.includes(step.rule)) state.rules.push(step.rule);
    save();
    const verb = step.rule.slice(6);
    body = [h('p', { class: 'ask', text: 'Verbin muodot' }), h('h1', { class: 'title' }, es(verb)), verbTable(verb),
      h('p', { class: 'note', text: 'Persoonasana jää espanjassa usein pois, koska verbi kertoo jo tekijän.' })];
  } else {
    if (!state.rules.includes(step.rule)) state.rules.push(step.rule);
    save();
    body = [h('p', { class: 'ask', text: 'Uusi sääntö' }), ruleCard(step.rule)];
  }
  frame(h('main', { class: 'stage' }, body), h('footer', { class: 'session-foot' }, go));
  focusSoon(go);
}

export function verbTable(verb) {
  return h('table', { class: 'forms' }, h('tbody', null, PERSONS.map((p, i) => h('tr', null,
    h('th', { scope: 'row' }, es(p.es)),
    h('td', null, es(FORMS[verb][i], 'form')),
    h('td', null, speaker(FORMS[verb][i], voiceOf(FORMS[verb][i]), { slow: false }))))));
}

export function ruleCard(id, tag = 'h1') {
  const r = RULES[id];
  return h('section', { class: `rule rule-${r.verb}` },
    h('p', { class: 'verb-name' }, es(r.verb)),
    h(tag, { class: 'title', text: r.title }),
    h('p', { text: r.text }),
    h('ul', { class: 'examples' }, r.ex.map(([a, b]) => h('li', null,
      h('div', null, es(a, 'line'), h('span', { class: 'sub', text: b })), speaker(a, voiceOf(a), { slow: false })))));
}

/** Repliikki. Suomennos (fi) tulee näkyviin vasta pyydettäessä, jotta lausetta ehtii ensin miettiä itse. */
function bubble(side, who, text, voice, fi) {
  const help = fi && h('button', { class: 'link', type: 'button', text: 'Näytä suomeksi',
    onclick: () => help.replaceWith(h('span', { class: 'sub', role: 'status', text: fi })) });
  return h('div', { class: `bubble ${side}` },
    h('span', { class: 'who', text: who }),
    h('div', { class: 'bubble-row' }, es(text, 'line'), speaker(text, voice, { slow: false })), help);
}

/* ---------- Tehtävät ---------- */

function gapText(text) {
  const [a, b] = text.split('__');
  return [a, h('span', { class: 'gap', 'aria-label': 'aukko' }), b];
}

const longest = (text) => ({ n: Math.max(...text.split(/\s+/).map((w) => w.length)) });

export function promptView(p) {
  if (p.hidden) {
    const text = h('p', { class: 'big', hidden: true, vars: longest(p.text) }, es(p.text));
    const skip = h('button', { class: 'link', type: 'button', text: 'En voi kuunnella nyt', onclick: () => { text.hidden = false; skip.hidden = true; } });
    return h('div', { class: 'prompt listen' },
      h('button', { class: 'play', type: 'button', 'aria-label': 'Kuuntele', onclick: () => listen(p.text, p.voice) }, icon('sound', 44)),
      h('button', { class: 'btn plain small', type: 'button', onclick: () => listen(p.text, p.voice, { slow: true }) }, icon('slow', 20), 'Hitaammin'),
      text, skip);
  }
  return h('div', { class: `prompt${p.text.length > 28 ? ' longer' : ''}` },
    h('p', { class: 'big', lang: p.lang, vars: longest(p.text) }, p.lead && h('span', { class: 'lead', text: `${p.lead} ` }), p.text.includes('__') ? gapText(p.text) : p.text),
    p.say && speaker(p.text, p.voice),
    p.sub && h('p', { class: 'sub', text: p.sub }));
}

function choice(step) {
  const buttons = step.options.map((o) => h('button', { class: 'option', type: 'button', lang: o.lang, text: o.text,
    onclick: (e) => pickOption(step, buttons, e.currentTarget, o) }));
  frame(
    h('main', { class: 'stage' }, h('p', { class: 'ask', text: step.ask }), promptView(step.prompt),
      h('div', { class: `options${step.small ? ` small n${buttons.length}` : ''}${step.long ? ' long' : ''}` }, buttons)),
    h('footer', { class: 'session-foot' }));
  if (step.prompt.say && (step.prompt.hidden || state.settings.autoplay)) say(step.prompt.text, step.prompt.voice);
}

function pickOption(step, buttons, btn, o) {
  buttons.forEach((b, k) => {
    b.disabled = true;
    if (step.options[k].ok) b.classList.add('right');
  });
  if (!o.ok) btn.classList.add('wrong');
  // Väärän vastauksen suomennos kertoo, mitä valittu vastaus tarkoitti.
  const said = !o.ok && o.fi ? `Valitsit: ${o.fi}` : '';
  answer(step, o.ok ? 'ok' : 'wrong', said);
}

function typed(step) {
  const input = h('input', { class: 'write', type: 'text', lang: 'es', maxLength: 60, autocomplete: 'off', autocapitalize: 'none',
    spellcheck: false, enterKeyHint: 'done', 'aria-label': 'Vastauksesi espanjaksi' });
  input.setAttribute('autocorrect', 'off');
  const insert = (ch) => {
    const at = input.selectionStart ?? input.value.length;
    input.setRangeText(ch, at, input.selectionEnd ?? at, 'end');
    input.focus();
  };
  const keys = h('div', { class: 'accents' }, [...'áéíóúñ'].map((ch) =>
    h('button', { type: 'button', text: ch, 'aria-label': `Lisää ${ch}`, onpointerdown: (e) => e.preventDefault(), onclick: () => insert(ch) })));
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    if (input.disabled || !input.value.trim()) return;
    input.disabled = true;
    const r = checkTyped(input.value, step.accept, { strict: step.strict, others: step.others });
    input.classList.add(r.result === 'wrong' ? 'wrong' : 'right');
    answer(step, r.result, r.note);
  } }, input, keys, h('button', { class: 'btn wide', type: 'submit', text: 'Tarkista' }));
  const dunno = h('button', { class: 'btn plain', type: 'button', text: 'En tiedä', onclick: () => { input.disabled = true; answer(step, 'wrong', ''); } });
  frame(h('main', { class: 'stage' }, h('p', { class: 'ask', text: step.ask }), promptView(step.prompt), form), h('footer', { class: 'session-foot' }, dunno));
  focusSoon(input);
}

function build(step) {
  const letters = step.mode === 'letters';
  const chosen = [];
  const tray = h('div', { class: `tray${letters ? ' letters' : ''}`, 'aria-label': 'Vastauksesi', 'aria-live': 'polite' });
  const check = h('button', { class: 'btn wide', type: 'button', text: 'Tarkista', disabled: true });
  const chips = step.chips.map((c) => h('button', { class: 'chip', type: 'button', lang: 'es', text: c }));
  const draw = () => {
    clear(tray).append(...(step.first ? [h('span', { class: 'chip locked', lang: 'es', text: step.first })] : []),
      ...chosen.map((k) => h('button', { class: 'chip', type: 'button', lang: 'es', text: step.chips[k], 'aria-label': `Poista ${step.chips[k]}`,
        onclick: () => { chosen.splice(chosen.indexOf(k), 1); draw(); } })));
    chips.forEach((b, k) => { b.classList.toggle('used', chosen.includes(k)); b.disabled = chosen.includes(k); });
    check.disabled = chosen.length === 0;
  };
  chips.forEach((b, k) => b.addEventListener('click', () => { chosen.push(k); draw(); }));
  check.addEventListener('click', () => {
    const parts = chosen.map((k) => step.chips[k]);
    const r = letters ? { result: parts.join('') === step.target ? 'ok' : 'wrong', note: '' } : checkChips([step.first, ...parts], step.target);
    [...tray.children, ...chips].forEach((b) => { b.disabled = true; });
    tray.classList.add(r.result === 'wrong' ? 'wrong' : 'right');
    answer(step, r.result, r.note);
  });
  draw();
  frame(h('main', { class: 'stage' }, h('p', { class: 'ask', text: step.ask }), promptView(step.prompt), tray,
    h('div', { class: `bank${letters ? ' letters' : ''}` }, chips)), h('footer', { class: 'session-foot' }, check));
}

/* ---------- Kääntökortti ---------- */

/**
 * Etupuolella on vain espanjankielinen sana, kääntöpuolella suomennos.
 * Vastauspainikkeet tulevat esiin vasta, kun kortti on käännetty.
 */
function flipCard(w, tag, answers) {
  const voice = voiceOf(w.es);
  const face = (side, ...body) => h('div', { class: `face ${side}` }, body);
  const front = face('front', [0, 1, 2, 3].map(() => cornerMotif(w.theme)),
    h('p', { class: 'card-tag', text: tag }),
    h('p', { class: `word${w.es.length > 14 ? ' long' : ''}`, vars: longest(w.es) }, es(w.es)), speaker(w.es, voice));
  const back = face('back',
    h('p', { class: 'card-tag' }, es(w.es)),
    h('p', { class: `word${w.fi.join(', ').length > 16 ? ' long' : ''}`, vars: longest(w.fi.join(', ')), text: w.fi.join(', ') }),
    w.hint && h('p', { class: 'card-hint', text: w.hint }));
  back.inert = true;
  const flipper = h('div', { class: 'flip' }, front, back);
  const foot = h('footer', { class: 'session-foot' });
  let seen = false;
  const turnOver = () => {
    const open = flipper.classList.toggle('open');
    front.inert = open;
    back.inert = !open;
    if (seen) return;
    seen = true;
    const buttons = answers();
    clear(foot).append(...buttons);
    justDrawn();
    focusSoon(buttons.at(-1));
  };
  flipper.addEventListener('click', (e) => { if (!e.target.closest('button')) turnOver(); });
  const first = h('button', { class: 'btn wide', type: 'button', text: 'Käännä kortti', onclick: turnOver });
  foot.append(first);
  frame(h('main', { class: 'stage card-stage' }, flipper), foot);
  autoplay(w.es, voice);
  focusSoon(first);
}

function newWord(w) {
  flipCard(w, 'Uusi sana', () => [
    h('button', { class: 'btn plain', type: 'button', text: 'Osasin jo', onclick: () => {
      markKnown(state, w.id, run.day);
      save();
      run.steps = run.steps.filter((x, k) => k <= run.i || x.id !== w.id);
      next();
    } }),
    h('button', { class: 'btn', type: 'button', text: 'Opettelen', onclick: next }),
  ]);
}

function card(step) {
  const grade = (ok) => { record(step, ok ? 'ok' : 'wrong'); if (!ok) requeue(step); next(); };
  flipCard(step.word, step.retry ? 'Uudelleen' : 'Muistatko?', () => [
    h('button', { class: 'btn plain', type: 'button', text: 'En muistanut', onclick: () => grade(false) }),
    h('button', { class: 'btn', type: 'button', text: 'Muistin', onclick: () => grade(true) }),
  ]);
}

function turn(step) {
  const d = step.dialogue;
  const staff = PLACES.find((p) => p.id === d.place).staff;
  const t = d.turns[step.turn];
  const past = d.turns.slice(0, step.turn).flatMap((x) => [
    bubble('them', staff, x.s[0], d.voice), bubble('me', 'Sinä', x.o[0][0], other(d.voice))]);
  const buttons = step.options.map((o) => h('button', { class: 'option', type: 'button', lang: 'es', text: o.text,
    onclick: (e) => pickOption(step, buttons, e.currentTarget, o) }));
  const now = bubble('them', staff, t.s[0], d.voice, t.s[1]);
  frame(h('main', { class: 'stage' },
    step.turn === 0 && h('div', { class: 'scene' }, h('h1', { class: 'title', text: d.title }), h('p', { text: d.scene })),
    h('div', { class: 'talk' }, past, now),
    h('p', { class: 'ask', text: 'Mitä vastaat?' }),
    h('div', { class: 'options long' }, buttons)), h('footer', { class: 'session-foot' }));
  now.scrollIntoView({ block: 'center' });
  autoplay(t.s[0], d.voice);
}

/* ---------- Palaute ---------- */

function record(step, result) {
  const ok = result !== 'wrong';
  const { bank } = run.spec;
  if (step.id) recordAnswer(state, step.id, result, run.day, run.touched, { extra: bank });
  if (!step.retry) {
    run.total += 1;
    if (ok) run.right += 1;
  }
  // Tasoa eivät säädä arvaukset eivätkä sanapankista kerratut tutut sanat.
  if (!step.retry && !step.guess && !bank) {
    const t = (run.tally[step.area] ??= { right: 0, total: 0 });
    t.total += 1;
    if (ok) t.right += 1;
  }
  run.marks.push(ok ? 'ok' : 'bad');
  save();
}

function requeue(step) {
  const again = retryOf(step);
  if (again) run.steps.push(again);
}

const PRAISE = ['¡Muy bien!', '¡Perfecto!', '¡Eso es!', '¡Genial!', '¡Correcto!'];

function answer(step, result, note) {
  record(step, result);
  if (result === 'wrong') requeue(step);
  const r = step.reveal;
  const title = result === 'ok' ? PRAISE[run.marks.length % PRAISE.length] : result === 'almost' ? 'Melkein oikein' : 'Oikea vastaus on tämä';
  const last = step.type === 'turn' && step.turn === step.dialogue.turns.length - 1;
  const go = h('button', { class: 'btn wide', type: 'button', text: 'Jatka', onclick: next });
  const panel = h('footer', { class: `session-foot feedback ${result}`, role: 'status' },
    h('p', { class: 'verdict', lang: result === 'ok' ? 'es' : 'fi', text: title }),
    note && h('p', { class: 'fb-note', text: note }),
    r.pair && h('p', { class: 'fb-pair' }, es(r.pair.es), h('span', { class: 'sub', text: r.pair.fi })),
    h('div', { class: 'fb-answer' }, h('div', null, es(r.es, 'line'), h('span', { class: 'sub', text: r.fi })), speaker(r.es, r.voice)),
    r.why && h('p', { class: 'fb-note', text: r.why }),
    last && h('p', { class: 'fb-pair' }, es(step.dialogue.end[0]), h('span', { class: 'sub', text: step.dialogue.end[1] })),
    go);
  run.root.querySelector('.session-foot').replaceWith(panel);
  run.root.querySelector('.session').classList.add('answered');
  justDrawn();
  autoplay(r.es, r.voice);
  focusSoon(go);
}

/* ---------- Harjoituksen päätös ---------- */

function finish() {
  run.finished = true;
  const { day, spec, tally, right, total } = run;
  const sum = (key) => Object.values(tally).reduce((s, t) => s + t[key], 0);
  const accuracy = sum('total') ? sum('right') / sum('total') : 1;
  if (spec.kind === 'keskustelu') state.dialogues[spec.dialogue] = (state.dialogues[spec.dialogue] ?? 0) + 1;
  run.steps.filter((x) => x.type === 'turn' && x.turn === 0 && spec.kind !== 'keskustelu')
    .forEach((x) => { state.dialogues[x.dialogue.id] = (state.dialogues[x.dialogue.id] ?? 0) + 1; });

  const before = Object.fromEntries(AREAS.map((a) => [a, levelName(state.profile.skill[a])]));
  state.sessions += 1;
  adjustFromResults(state.profile, tally);
  const won = completeSession(state, day, total, right);
  const ask = !spec.bank && shouldAsk(state, accuracy);
  checkpoint();
  run.onDone?.();
  summary({ won, ask, accuracy, before });
}

function summary({ won, ask, accuracy, before }) {
  const { day, right, total, tally } = run;
  const st = dayState(state, day);
  const goalLeft = Math.max(0, state.settings.goal - state.days[day].s);
  const painting = tile(day, st, { class: `tile tile-${st}${won.firstToday || won.goalNow ? ' painting' : ''}` });

  const facts = [h('li', null, h('b', { text: `${right}/${total}` }), ' oikein ensimmäisellä yrityksellä')];
  facts.push(h('li', null, h('b', { text: `${won.streak} ${won.streak === 1 ? 'päivä' : 'päivää'}` }), ' putkessa'));
  const fresh = wordBank(state).length - run.bank;
  if (fresh > 0) facts.push(h('li', null, h('b', { text: fresh === 1 ? '1 uusi sana' : `${fresh} uutta sanaa` }), ' sanapankkiin'));
  if (won.siestaEarned) facts.push(h('li', null, 'Ansaitsit siestapäivän. Se pelastaa putken, jos yksi päivä jää väliin.'));
  const up = AREAS.filter((a) => levelName(state.profile.skill[a]) !== before[a] && state.profile.skill[a] > 1.7);
  const names = { sanat: 'Sanat', verbit: 'Ser, estar ja hay', fraasit: 'Kysymykset ja vastaukset' };
  up.forEach((a) => facts.push(h('li', null, `${names[a]}: olet nyt tasolla `, h('b', { text: levelName(state.profile.skill[a]) }))));

  const go = h('button', { class: 'btn wide', type: 'button', text: won.steps ? 'Jatka matkaa' : 'Valmis', onclick: () => (won.steps ? journey(won) : goHome()) });
  const slot = h('div', { class: 'judge' });
  if (ask) {
    go.disabled = true;
    const later = h('button', { class: 'link', type: 'button', text: 'Ohita kysymys', onclick: () => { slot.replaceChildren(); go.disabled = false; } });
    slot.append(h('h2', { text: 'Miltä harjoitus tuntui?' }), h('p', { class: 'sub', text: 'Vastaus säätää sinulle tulevia sanoja ja tehtäviä.' }),
      h('div', { class: 'judge-options' }, FEEDBACK.map((f) => h('button', { class: 'option', type: 'button', text: f.label, onclick: () => {
        const areas = Object.keys(tally);
        applyFeedback(state.profile, f.id, areas, accuracy);
        state.lastAsked = state.sessions;
        state.feedback.push({ d: day, kind: run.spec.kind, acc: Math.round(accuracy * 100) / 100, answer: f.id });
        state.feedback = state.feedback.slice(-60);
        checkpoint();
        slot.replaceChildren(h('p', { class: 'judged', role: 'status', text: {
          helppo: 'Selvä. Saat enemmän uusia asioita ja vaativampia tehtäviä.',
          sopiva: 'Hyvä. Pidetään taso tällaisena.',
          vaikeahko: 'Selvä. Hidastetaan vähän ja kerrataan enemmän.',
          vaikea: 'Selvä. Seuraavaksi tulee helpompia sanoja ja enemmän kertausta.',
        }[f.id] }));
        go.disabled = false;
        go.focus();
      } }))), later);
  }

  const title = won.goalNow ? 'Päivän laatta on valmis' : goalLeft > 0 ? 'Laatta on aluillaan' : 'Harjoitus valmis';
  const text = MILESTONES[won.streak] && won.firstToday ? MILESTONES[won.streak]
    : goalLeft > 0 ? `Vielä ${goalLeft === 1 ? 'yksi harjoitus' : `${goalLeft} harjoitusta`}, niin kuvio täydentyy.`
      : won.goalNow ? 'Se on nyt osa laattaseinääsi.' : 'Tämä oli ylimääräistä. ¡Qué bien!';
  clear(run.root).append(h('div', { class: 'session done' },
    h('main', { class: 'stage' }, h('div', { class: 'big-tile' }, painting), h('h1', { class: 'title', text: title }), h('p', { class: 'center', text }),
      h('ul', { class: 'facts' }, facts), slot),
    h('footer', { class: 'session-foot' }, go)));
  justDrawn();
  painting.querySelectorAll('.piece').forEach((el) => el.style.setProperty('--n', el.dataset.i));
  window.scrollTo(0, 0);
}

function goHome() {
  run = null;
  stop();
  location.hash = '#/tanaan';
}

/** Kartta harjoituksen jälkeen: kaupunki saa lisää laattoja, ja kun se on valmis, matka jatkuu seuraavaan. */
function journey(won) {
  const { from, arrived } = won;
  const city = CITIES[from.leg];
  const ready = arrived.length > 0;
  const { trip } = state;
  const goalLeft = Math.max(0, state.settings.goal - state.days[run.day].s);
  const button = (text, onclick, plain = false) => h('button', { class: `btn${plain ? ' plain' : ''}`, type: 'button', text, onclick });
  const again = () => goalLeft > 0 && button('Tee toinenkin', () => {
    const { root, onExit, onDone } = run;
    startSession(root, { kind: 'paiva' }, { onExit, onDone });
  }, true);

  /** Näyttää kartan ja sen alla kortin. Palauttaa kartan tai null, jos 3D ei ole käytössä. */
  const scene = (at, title, text, buttons, lang = null) => {
    const world = openWorld(at, { pad: { top: 20, bottom: 230 } });
    const card = h('section', { class: 'place-card' }, h('h1', { class: 'title', lang, text: title }), h('p', { class: 'sub', role: 'status', text }), h('div', { class: 'row' }, buttons));
    clear(run.root).append(h('main', { class: 'home voyage' }, world?.el ?? h('div', { class: 'sea flat' }, spainMap(trip)), h('div', { class: 'home-foot' }, card)));
    world?.makeRoom(20, card);
    focusSoon(card.querySelector('.btn:last-child'));
    return world;
  };
  const when = (n) => (n === 0 ? 'vielä tänään, kun päivän tavoite täyttyy' : n === 1 ? 'seuraavana harjoituspäivänä' : `${n} harjoituspäivän päästä`);

  const world = scene(from, ready ? `${city.name} on valmis` : city.name,
    ready ? 'Kaikki kaupungin laatat on lasitettu. Sinulle tuli postikortti.' : `Kaupunki sai uusia laattoja. Se valmistuu ${when(daysToNext(state, run.day))}.`,
    ready ? button('Lue postikortti', letter) : [again(), button('Valmis', goHome)]);
  world?.visit(from.leg, 0, 4.6);
  world?.visit(from.leg, 900, 3.2);
  world?.glaze(from.leg, from.step, ready ? city.steps : trip.step);

  function letter() {
    clear(run.root).append(h('div', { class: 'session done letter' }, h('main', { class: 'stage' }, postcard(city, run.day)),
      h('footer', { class: 'session-foot' }, h('button', { class: 'btn wide', type: 'button', text: trip.done ? 'Katso koko kartta' : `Matkusta: ${CITIES[from.leg + 1].name}`, onclick: trip.done ? finale : onward }))));
    window.scrollTo(0, 0);
  }

  function onward() {
    const next = CITIES[trip.leg];
    const w = scene({ ...trip, leg: from.leg, step: city.steps }, next.name, `Olet nyt täällä. ${next.fact}`, [again(), button('Valmis', goHome)], 'es');
    w?.visit(from.leg, 0, 3.7);
    w?.travel(trip.leg).then(() => w.glaze(trip.leg, 0, trip.step));
  }

  function finale() {
    const days = Object.values(state.days).filter((d) => d.s > 0).length;
    const w = scene(trip, '¡Enhorabuena!', `Koko Espanja on kuljettu ${days} harjoituspäivässä. Tästä eteenpäin valitset kartalta vapaasti, missä harjoittelet.`, button('Siirry kartalle', goHome), 'es');
    w?.overview().then(() => w.turn(-0.6)).then(() => w.turn(0, 5000));
  }
}
