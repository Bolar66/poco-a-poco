// Aja: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

import { freshState, sanitize } from '../js/store.js';
import { addDays, diffDays, weekday } from '../js/dates.js';
import { recordAnswer, adjustFromResults, applyFeedback, levelWeight, shouldAsk, INTERVALS } from '../js/learn.js';
import { settleStreak, completeSession, daysToNext, changeGoal } from '../js/reward.js';
import { checkTyped, checkChips, toChips, distance, plain, ORDERS } from '../js/check.js';
import * as ex from '../js/exercises.js';
import { allSpeech } from '../js/speech-list.js';
import { WORDS, THEMES } from '../js/data/words.js';
import { SENTENCES, RULES } from '../js/data/verbs.js';
import { PHRASES, DIALOGUES, PLACES } from '../js/data/phrases.js';
import { CITIES, REGION_NAMES } from '../js/data/cities.js';
import { POINTS, REGIONS } from '../js/data/spain.js';
import { rings, polygons, triangulate, signedArea } from '../js/geometry.js';
import { LANDMARKS, faces } from '../js/landmarks.js';
import { createTest, applyTest, MAX_QUESTIONS } from '../js/placement.js';

const D = '2026-12-27';
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test('päivälaskenta kestää kuukauden, vuoden ja kesäajan vaihtumisen', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-28', 1), '2027-03-29');
  assert.equal(diffDays('2027-03-27', '2027-03-30'), 3);
  assert.equal(weekday('2026-12-27'), 6);
});

test('sisältö on eheää', () => {
  const ids = [...WORDS, ...SENTENCES, ...PHRASES, ...DIALOGUES].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(SENTENCES.every((s) => RULES[s.rule] && s.text.split('__').length === 2));
  assert.ok(THEMES.every((t) => WORDS.some((w) => w.theme === t.id)));
  assert.ok(DIALOGUES.every((d) => d.turns.every((t) => t.o.length === 3)));
  assert.ok(CITIES.every((c) => c.steps % 3 === 0 && POINTS[c.id] && REGIONS[c.region]));
  const visited = new Set(CITIES.map((c) => c.region));
  assert.deepEqual(Object.keys(REGIONS).filter((r) => !visited.has(r)), ['ceutamelilla'], 'matka käy jokaisella alueella');
  assert.ok([...visited].every((r) => REGION_NAMES[r]));
  const speech = allSpeech();
  assert.equal(new Set(speech.map((s) => s.id)).size, speech.length);
});

test('kertausväli kasvaa oikeista ja lyhenee virheestä', () => {
  const s = freshState();
  let day = D;
  for (let i = 1; i <= 4; i += 1) {
    const it = recordAnswer(s, 'w:hola', 'ok', day, new Set());
    assert.equal(it.b, i);
    assert.equal(it.d, addDays(day, INTERVALS[i]));
    day = it.d;
  }
  const touched = new Set();
  recordAnswer(s, 'w:hola', 'wrong', day, touched);
  assert.equal(s.items['w:hola'].b, 2);
  recordAnswer(s, 'w:hola', 'ok', day, touched);
  assert.equal(s.items['w:hola'].b, 2, 'uusintavastaus ei nosta samassa harjoituksessa');
});

test('taso mukautuu tulokseen ja palautteeseen, rajoissa pysyen', () => {
  const p = freshState().profile;
  adjustFromResults(p, { sanat: { right: 10, total: 10 } });
  assert.ok(p.skill.sanat > 1);
  for (let i = 0; i < 50; i += 1) applyFeedback(p, 'helppo', ['sanat'], 1);
  assert.equal(p.skill.sanat, 4);
  assert.ok(p.newPer <= 6 && p.challenge <= 1 && p.target >= 0.65);
  for (let i = 0; i < 50; i += 1) applyFeedback(p, 'vaikea', ['sanat'], 0.3);
  assert.equal(p.skill.sanat, 1);
  const q = freshState().profile;
  for (let i = 0; i < 20; i += 1) applyFeedback(q, 'sopiva', ['sanat'], 0.7);
  assert.ok(Math.abs(q.target - 0.7) < 0.01, 'oppii käyttäjälle sopivan onnistumisosuuden');
  assert.equal(levelWeight(3, 1), 0);
  assert.ok(levelWeight(2, 1.8) > levelWeight(1, 1.8));
});

test('palautetta kysytään alussa aina ja sitten harvemmin', () => {
  const s = freshState();
  s.sessions = 2; s.lastAsked = 1;
  assert.ok(shouldAsk(s, 0.8));
  s.sessions = 10; s.lastAsked = 9;
  assert.ok(!shouldAsk(s, 0.8));
  s.sessions = 12;
  assert.ok(shouldAsk(s, 0.8));
});

test('päiväputki, siestapäivä ja katkeaminen', () => {
  const s = freshState();
  s.settings.goal = 1;
  let day = D;
  for (let i = 0; i < 5; i += 1) { completeSession(s, day, 12, 10); day = addDays(day, 1); }
  assert.equal(s.streak.count, 5);
  assert.equal(s.streak.siestas, 2);
  day = addDays(day, 1); // yksi päivä väliin
  assert.deepEqual(settleStreak(s, day), { used: 1, broken: false });
  assert.equal(s.streak.count, 5);
  completeSession(s, day, 12, 10);
  assert.equal(s.streak.count, 6);
  const gone = settleStreak(s, addDays(day, 5));
  assert.equal(gone.broken, true);
  assert.equal(s.streak.count, 0);
  assert.equal(s.streak.best, 6);
});

test('päivän matka on kolme askelta tavoitteesta riippumatta', () => {
  for (const goal of [1, 2, 3]) {
    const s = freshState();
    s.settings.goal = goal;
    let steps = 0;
    for (let i = 0; i < goal; i += 1) steps += completeSession(s, D, 12, 10).steps;
    assert.equal(steps, 3);
    assert.deepEqual(s.trip.cards, [{ id: 'barcelona', d: D }]);
    assert.equal(completeSession(s, D, 12, 10).steps, 1);
    assert.equal(completeSession(s, D, 12, 10).steps, 0);
  }
});

test('tavoitteen laskeminen kesken päivän täyttää päivän laatan', () => {
  const s = freshState();
  s.settings.goal = 3;
  completeSession(s, D, 12, 10);
  completeSession(s, D, 12, 10);
  assert.equal(s.days[D].g, false);
  changeGoal(s, D, 2);
  assert.equal(s.days[D].g, true);
  changeGoal(s, D, 3);
  assert.equal(s.days[D].g, true);
  const t = freshState();
  changeGoal(t, D, 1);
  assert.deepEqual(t.days, {});
});

test('matka päättyy, kun koko kartta on kuljettu, ja harjoittelu jatkuu', () => {
  const s = freshState();
  s.settings.goal = 1;
  let day = D;
  let last = '';
  for (let i = 0; i < 60; i += 1) {
    const away = s.trip.done ? null : daysToNext(s, day);
    const { arrived, steps } = completeSession(s, day, 12, 10);
    if (away !== null) assert.equal(arrived.length > 0, away === 0, 'arvio perilletulosta pitää paikkansa');
    else assert.equal(steps, 0);
    if (arrived.length) last = day;
    day = addDays(day, 1);
  }
  assert.deepEqual(s.trip.cards.map((c) => c.id), CITIES.map((c) => c.id));
  assert.equal(s.trip.done, last);
  assert.equal(s.streak.count, 60);
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(s))), s);
});

test('alkutesti löytää tason', () => {
  const rnd = seeded(5);
  const run = (skill) => {
    const t = createTest(rnd);
    while (!t.done) {
      const p = 1 / (1 + Math.exp(-3 * (skill - t.step.level - 0.5)));
      assert.equal(t.step.options.filter((o) => o.ok).length, 1);
      t.answer(rnd() < p);
    }
    assert.ok(t.log.length <= MAX_QUESTIONS);
    assert.equal(new Set(t.log.map((x) => x.id)).size, t.log.length, 'samaa ei kysytä kahdesti');
    return t;
  };
  for (const skill of [1.5, 2.5, 3.5]) {
    const all = Array.from({ length: 200 }, () => run(skill));
    const off = all.map((t) => t.skill.sanat - skill);
    const bias = off.reduce((a, b) => a + b, 0) / off.length;
    const miss = off.filter((x) => Math.abs(x) > 1).length / off.length;
    assert.ok(Math.abs(bias) < 0.35, `taso ${skill}, poikkeama ${bias}`);
    assert.ok(miss < 0.08, `taso ${skill}, ohi ${miss}`);
  }
  const none = createTest(rnd);
  while (!none.done) none.answer(false);
  assert.deepEqual(none.skill, { sanat: 1, verbit: 1, fraasit: 1 });
  assert.ok(none.log.length <= 5, 'aloittelija pääsee nopeasti läpi');
  const full = createTest(rnd);
  while (!full.done) full.answer(true);
  assert.ok(Object.values(full.skill).every((x) => x >= 3.8), JSON.stringify(full.skill));
  assert.ok(full.log.some((x) => x.level === 4), 'vaikeimmatkin kysymykset tulevat vastaan');

  // Hyvä sanasto mutta heikot verbit: verbien taso haetaan alaspäin eikä pudoteta suoraan nollille parin virheen jälkeen.
  const mixed = createTest(rnd);
  const asked = [];
  while (!mixed.done) { if (mixed.step.area === 'verbit') asked.push(mixed.step.level); mixed.answer(mixed.step.area === 'sanat' || mixed.step.level <= 1); }
  assert.ok(asked.length >= 3 && asked[0] > asked.at(-1), asked.join());
  assert.ok(mixed.skill.verbit > 1.3 && mixed.skill.verbit < 2.6, String(mixed.skill.verbit));

  const s = freshState();
  applyTest(s, full, D);
  assert.deepEqual(s.profile.skill, full.skill);
  assert.equal(s.tested, D);
  assert.equal(Object.keys(s.items).length, full.log.length);
  assert.ok(ex.buildSession(s, { kind: 'paiva' }, D, { rnd }).length > 8);
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(s))), s);
});

test('kirjoitetun vastauksen tarkistus', () => {
  assert.equal(checkTyped('  La Casa ', ['la casa']).result, 'ok');
  assert.equal(checkTyped('casa', ['la casa']).result, 'almost');
  assert.equal(checkTyped('el casa', ['la casa']).result, 'almost');
  assert.equal(checkTyped('adios', ['adiós']).result, 'ok');
  assert.match(checkTyped('adios', ['adiós']).note, /aksentti/);
  assert.match(checkTyped('manana', ['mañana']).note, /ñ/);
  assert.equal(checkTyped('esta', ['está'], { strict: true }).result, 'ok');
  assert.equal(checkTyped('es', ['está'], { strict: true }).result, 'wrong');
  assert.equal(checkTyped('por que', ['¿por qué?']).result, 'ok');
  assert.equal(checkTyped('ventena', ['la ventana']).result, 'wrong');
  assert.equal(checkTyped('la ventena', ['la ventana']).result, 'almost');
  assert.equal(checkTyped('', ['la casa']).result, 'wrong');
});

test('toinen sanaston sana on virhe, mutta kirjoitusvirhe on melkein oikein', () => {
  const typed = (es, given) => {
    const { accept, others } = ex.wordStep(WORDS.find((w) => w.es === es), 'type');
    return checkTyped(given, accept, { others });
  };
  assert.equal(typed('junio', 'julio').result, 'wrong');
  assert.match(typed('poder', 'poner').note, /poner = laittaa/);
  assert.equal(typed('la copa', 'la sopa').result, 'wrong');
  assert.equal(typed('junio', 'junjo').result, 'almost');
  assert.equal(typed('la mañana', 'manana').result, 'almost');
  // Mikään sana ei kelpaa toisen tilalle, eikä mikään sana hylkää itseään.
  for (const w of WORDS) {
    assert.equal(typed(w.es, w.es).result, 'ok', w.es);
    const { accept, others } = ex.wordStep(w, 'type');
    for (const x of WORDS) {
      if (accept.includes(x.es) || x.bare === w.bare || distance(plain(x.es), plain(w.es)) > 1) continue;
      assert.equal(checkTyped(x.es, accept, { others }).result, 'wrong', `${w.es}: ${x.es}`);
    }
  }
});

test('lauseen kokoaminen', () => {
  assert.deepEqual(toChips('¿Dónde está el baño?'), ['dónde', 'está', 'el', 'baño']);
  assert.equal(checkChips(['por', 'favor', 'la', 'cuenta'], 'La cuenta, por favor.').result, 'ok');
  assert.equal(checkChips(['está', 'dónde', 'el', 'baño'], '¿Dónde está el baño?').result, 'wrong');
});

test('hyvä vaihtoehtoinen sanajärjestys kelpaa', () => {
  const ok = (chips, sentence) => checkChips(chips.split(' '), sentence).result === 'ok';
  assert.ok(ok('puedo dejar la maleta aquí', '¿Puedo dejar aquí la maleta?'));
  assert.ok(ok('no solo estoy mirando gracias', 'No, gracias, solo estoy mirando.'));
  assert.ok(ok('no estoy solo mirando gracias', 'No, gracias, solo estoy mirando.'));
  assert.ok(ok('no gracias nada más', 'No, nada más, gracias.'));
  assert.ok(!ok('no nada gracias más', 'No, nada más, gracias.'));
  assert.ok(!ok('la por favor cuenta', 'La cuenta, por favor.'));
  assert.ok(!ok('puedo la maleta dejar aquí', '¿Puedo dejar aquí la maleta?'));
  // Taulukon lauseet ovat sovelluksen lauseita, ja vaihtoehto syntyy täsmälleen samoista paloista.
  const known = new Set([...SENTENCES.map((x) => x.full), ...PHRASES.flatMap((x) => [x.q, x.a])]);
  for (const [a, b] of Object.entries(ORDERS)) {
    assert.ok(known.has(a), a);
    assert.deepEqual(toChips(a).sort(), toChips(b).sort(), a);
    assert.equal(toChips(a)[0], toChips(b)[0], a);
  }
});

test('jokaisella tehtävällä on tasan yksi oikea vastaus eikä kaksoiskappaleita', () => {
  const rnd = seeded(7);
  const check = (step) => {
    if (step.options) {
      assert.equal(step.options.filter((o) => o.ok).length, 1, JSON.stringify(step.options));
      assert.equal(new Set(step.options.map((o) => o.text)).size, step.options.length, JSON.stringify(step));
      assert.ok(step.options.length >= 2);
    }
    if (step.type === 'build') {
      const all = step.mode === 'letters' ? step.chips.join('') : [step.first, ...step.chips].join(' ');
      assert.ok(all.length >= step.target.replace(/[¿?.,¡!]/g, '').length);
    }
  };
  for (const w of WORDS) for (const t of ['fi-es', 'listen', 'type', 'letters']) check(ex.wordStep(w, t, rnd));
  for (const w of WORDS) assert.equal(ex.wordStep(w, 'card', rnd).type, 'card');
  for (const v of ex.VERB_ITEMS) for (const t of ['choice', 'type']) check(ex.verbStep(v, t, rnd));
  for (const s of SENTENCES) check(ex.verbStep(s, 'chips', rnd));
  for (const p of PHRASES) for (const t of ['reply', 'say', 'chips', 'listen', 'meaning']) {
    const step = ex.phraseStep(p, t, rnd);
    check(step);
    if (step.options) assert.equal(step.options.length, 3, `${p.id} ${t}`);
  }
});

test('harjoitus syntyy aina: 120 päivän simulaatio eri taidoilla', () => {
  for (const [seed, ability] of [[1, 0.95], [2, 0.75], [3, 0.4]]) {
    const rnd = seeded(seed);
    const s = freshState();
    let day = D;
    for (let i = 0; i < 120; i += 1) {
      for (let k = 0; k < 2; k += 1) {
        const steps = ex.buildSession(s, { kind: 'paiva' }, day, { listen: true, rnd });
        const tasks = steps.filter((x) => x.type !== 'intro');
        assert.ok(tasks.length >= 10 && tasks.length <= 14, `tehtäviä ${tasks.length}`);
        const touched = new Set();
        const tally = {};
        let right = 0;
        for (const st of steps) {
          if (st.type === 'intro') { if (st.rule) s.rules.push(st.rule); continue; }
          const ok = rnd() < ability;
          if (st.id) recordAnswer(s, st.id, ok ? 'ok' : 'wrong', day, touched);
          if (st.guess) continue;
          const t = (tally[st.area] ??= { right: 0, total: 0 });
          t.total += 1; if (ok) { t.right += 1; right += 1; }
        }
        s.sessions += 1;
        adjustFromResults(s.profile, tally);
        completeSession(s, day, tasks.length, right);
      }
      day = addDays(day, 1);
    }
    if (ability > 0.9) assert.ok(s.profile.skill.sanat > 2.5, `hyvä oppija etenee: ${s.profile.skill.sanat}`);
    if (ability < 0.5) assert.ok(s.profile.skill.sanat < 1.2, `vaikeuksissa oleva pysyy alkeissa: ${s.profile.skill.sanat}`);
    assert.equal(s.streak.count, 120);
  }
});

test('aihekohtaiset harjoitukset toimivat tyhjällä ja täydellä edistymisellä', () => {
  const rnd = seeded(11);
  const s = freshState();
  const specs = [
    ...THEMES.flatMap((t) => [{ kind: 'sanat', theme: t.id }, { kind: 'sanat', theme: t.id, reverse: true }]),
    ...['ser', 'estar', 'hay', undefined].map((verb) => ({ kind: 'verbit', verb })),
    ...['ravintola', 'kauppa', 'hotelli'].map((place) => ({ kind: 'fraasit', place })),
    ...DIALOGUES.map((d) => ({ kind: 'keskustelu', dialogue: d.id })),
  ];
  for (const round of [0, 1]) {
    for (const spec of specs) {
      const steps = ex.buildSession(s, spec, D, { listen: true, rnd });
      assert.ok(steps.some((x) => x.type !== 'intro'), `${JSON.stringify(spec)} kierros ${round}`);
    }
    for (const x of [...WORDS, ...ex.VERB_ITEMS, ...PHRASES]) s.items[x.id] = { b: 4, d: '2030-01-01', n: 5, w: 0 };
    s.rules = [...ex.RULE_ORDER];
  }
});

test('sanapankki kerää harjoitellut sanat ja kertaa vain niitä', () => {
  const rnd = seeded(21);
  const s = freshState();
  assert.deepEqual(ex.wordBank(s), []);
  const [a, b, c] = WORDS;
  for (const w of [a, b, c]) recordAnswer(s, w.id, 'ok', D, new Set());
  recordAnswer(s, SENTENCES[0].id, 'ok', D, new Set());
  s.items['w:poistettu sana'] = { b: 1, d: D, n: 1, w: 0 };
  assert.deepEqual(ex.wordBank(s), [c, b, a], 'vain sanat, viimeksi tullut ensin');
  assert.deepEqual(ex.wordBank(sanitize(JSON.parse(JSON.stringify(s)))), [c, b, a], 'järjestys säilyy tallennuksessa');

  WORDS.slice(0, 60).forEach((w, i) => { s.items[w.id] = { b: i % 7, d: i < 5 ? D : '2030-01-01', n: 1, w: 0 }; });
  const own = new Set(ex.wordBank(s).map((w) => w.id));
  const met = new Set();
  for (let i = 0; i < 40; i += 1) {
    for (const reverse of [false, true]) {
      const steps = ex.buildSession(s, { kind: 'sanat', bank: true, reverse }, D, { listen: true, rnd });
      assert.equal(steps.length, 12);
      assert.equal(new Set(steps.map((x) => x.id)).size, 12);
      assert.ok(steps.every((x) => own.has(x.id) && x.type !== 'intro'));
      assert.ok(WORDS.slice(0, 5).every((w) => steps.some((x) => x.id === w.id)), 'erääntyneet ovat aina mukana');
      steps.forEach((x) => met.add(x.id));
    }
  }
  assert.equal(met.size, 60, 'kertaus kiertää koko pankin');
});

test('ylimääräinen kertaus ei siirrä kertauspäivää, mutta virhe tuo sanan pian takaisin', () => {
  const s = freshState();
  s.items['w:hola'] = { b: 3, d: addDays(D, 4), n: 3, w: 0 };
  recordAnswer(s, 'w:hola', 'ok', D, new Set(), { extra: true });
  assert.deepEqual(s.items['w:hola'], { b: 3, d: addDays(D, 4), n: 4, w: 0 });
  recordAnswer(s, 'w:hola', 'ok', addDays(D, 4), new Set(), { extra: true });
  assert.equal(s.items['w:hola'].b, 4, 'erääntynyt sana nousee myös sanapankissa');
  recordAnswer(s, 'w:hola', 'wrong', addDays(D, 5), new Set(), { extra: true });
  assert.deepEqual([s.items['w:hola'].b, s.items['w:hola'].d], [2, addDays(D, 6)]);
});

test('uuden lauseen ensimmäinen kysymys on arvaus', () => {
  const steps = ex.buildSession(freshState(), { kind: 'fraasit' }, D, { rnd: seeded(5) });
  steps.forEach((x, i) => { if (x.guess) assert.equal(steps[i - 1].phrase.id, x.id); });
  assert.ok(steps.some((x) => x.guess) && steps.some((x) => x.type !== 'intro' && !x.guess));
});

test('varmuuskopion palautus ei päästä läpi vieraita kenttiä tai arvoja', () => {
  const evil = JSON.parse(`{"v":1,"name":"${'x'.repeat(200)}","__proto__":{"paha":1},
    "items":{"w:hola":{"b":99,"d":"eilen","n":-5},"<script>":{"b":1}},
    "settings":{"goal":1000},"trip":{"leg":99,"step":-1,"cards":[{"id":"barcelona","d":"x"}],"at":"<b>"},"ylim":1}`);
  const s = sanitize(evil);
  assert.equal(s.name.length, 40);
  assert.equal(s.items['w:hola'].b, 6);
  assert.equal(s.items['w:hola'].n, 0);
  assert.equal(Object.keys(s.items).length, 1);
  assert.equal(s.settings.goal, 3);
  assert.equal(s.trip.leg, CITIES.length - 1);
  assert.equal(s.trip.step, 0);
  assert.equal(s.trip.done, '');
  assert.equal(s.trip.at, '');
  assert.deepEqual(s.trip.cards, []);
  assert.equal('ylim' in s, false);
  assert.equal({}.paha, undefined);
  assert.deepEqual(sanitize(null), freshState());
});

test('jokaisella kaupungilla on oma aihe, ja teemat ovat kaikki mukana', () => {
  const themes = CITIES.map((c) => c.topic.theme).filter(Boolean);
  assert.deepEqual([...themes].sort(), THEMES.map((t) => t.id).sort());
  for (const { topic } of CITIES) {
    if (topic.place) assert.ok(PLACES.some((p) => p.id === topic.place), topic.place);
    if (topic.verb) assert.ok(['ser', 'estar', 'hay'].includes(topic.verb));
  }
});

test('kartan alueet jakautuvat kolmioiksi niin, että pinta-ala säilyy', () => {
  for (const [id, { d }] of Object.entries(REGIONS)) {
    for (const poly of polygons(rings(d))) {
      const want = Math.abs(signedArea(poly[0])) - poly.slice(1).reduce((s, r) => s + Math.abs(signedArea(r)), 0);
      const got = triangulate(poly).reduce((s, t) => s + Math.abs(signedArea(t)), 0);
      assert.ok(Math.abs(got - want) <= want * 0.02 + 0.5, `${id}: ${got} / ${want}`);
    }
  }
});

test('jokaisella kaupungilla on maamerkki, joka seisoo maassa', () => {
  for (const c of CITIES) {
    const points = faces(LANDMARKS[c.id]).flatMap((f) => f.slice(1));
    assert.ok(points.flat().every(Number.isFinite), c.id);
    assert.ok(Math.min(...points.map((p) => p[1])) >= -0.001, c.id);
  }
});
