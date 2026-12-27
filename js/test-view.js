// Alkutestin näkymät: ohje, kysymykset ja tulos.

import { h, icon, clear } from './dom.js';
import { state, checkpoint, AREAS } from './store.js';
import { today } from './dates.js';
import { say, stop } from './audio.js';
import { LEVEL_NAMES, levelName } from './learn.js';
import { confirmDialog } from './parts.js';
import { promptView } from './session.js';
import { createTest, applyTest, MAX_QUESTIONS } from './placement.js';

const NAMES = { sanat: 'Sanat', verbit: 'Ser, estar ja hay', fraasit: 'Kysymykset ja vastaukset' };

export function testView(root) {
  const first = state.sessions === 0;
  const leave = () => { stop(); location.hash = first ? '#/tanaan' : '#/omat'; };
  const foot = (...kids) => h('footer', { class: 'session-foot' }, kids);
  const show = (...kids) => { clear(root).append(h('div', { class: `session${kids.length === 2 ? ' done' : ''}` }, kids)); window.scrollTo(0, 0); };
  const top = (progress, onclick) => h('header', { class: 'session-top' },
    h('button', { class: 'round quiet', type: 'button', 'aria-label': 'Lopeta testi', onclick }, icon('close')),
    h('div', { class: 'progress', role: 'img', 'aria-label': `Testistä tehty noin ${Math.round((progress.reduce((a, b) => a + b, 0) / 3) * 100)} prosenttia` },
      progress.map((p) => h('i', { class: 'part', vars: { w: `${p * 100}%` } }))));

  const test = createTest();

  function question() {
    const { step } = test;
    let answered = false;
    const reply = (ok, btn) => {
      if (answered) return;
      answered = true;
      stop();
      btn.classList.add('picked');
      test.answer(ok);
      setTimeout(() => { if (btn.isConnected) (test.done ? result : question)(); }, 220);
    };
    const quit = () => confirmDialog({ title: 'Lopetetaanko testi?', text: 'Tasosi ei muutu. Voit tehdä testin myöhemmin Omat-sivulla.', yes: 'Lopeta', no: 'Jatka testiä', onYes: leave });
    show(top(test.progress, quit),
      h('main', { class: 'stage' }, h('p', { class: 'ask', text: step.ask }), promptView(step.prompt),
        h('div', { class: `options${step.small ? ` small n${step.options.length}` : ''}` }, step.options.map((o) =>
          h('button', { class: 'option', type: 'button', lang: o.lang, text: o.text, onclick: (e) => reply(o.ok, e.currentTarget) })))),
      foot(h('button', { class: 'btn plain wide', type: 'button', text: 'En tiedä', onclick: (e) => reply(false, e.currentTarget) })));
    if (step.prompt.say && state.settings.autoplay) say(step.prompt.text, step.prompt.voice);
  }

  function result() {
    const right = test.log.filter((x) => x.ok).length;
    const use = () => { applyTest(state, test, today()); checkpoint(); leave(); };
    const beginner = AREAS.every((a) => test.skill[a] < 1.4);
    show(h('main', { class: 'stage test-result' },
      h('h1', { class: 'title', text: beginner ? 'Aloitetaan ensiaskeleista' : 'Tasosi on selvillä' }),
      h('p', { class: 'center', text: beginner ? 'Harjoittelu alkaa kaikkein tavallisimmista sanoista ja lauseista.' : `${right}/${test.log.length} oikein. Harjoitukset alkavat tästä:` }),
      h('div', { class: 'rows' }, AREAS.map((a) => {
        const n = LEVEL_NAMES.indexOf(levelName(test.skill[a])) + 1;
        return h('div', { class: 'result' }, h('b', { text: NAMES[a] }),
          h('span', { class: 'ladder', 'aria-hidden': 'true' }, LEVEL_NAMES.map((_, i) => h('i', { class: i < n ? 'on' : '' }))),
          h('span', { class: 'sub', text: levelName(test.skill[a]) }));
      })),
      h('p', { class: 'center sub', text: 'Taso tarkentuu itsestään, kun harjoittelet. Voit myös muuttaa sitä Omat-sivulla.' })),
    foot(!first && h('button', { class: 'btn plain', type: 'button', text: 'Pidä nykyinen', onclick: leave }),
      h('button', { class: 'btn', type: 'button', text: first ? 'Aloita matka' : 'Ota käyttöön', onclick: use })));
  }

  show(top([0, 0, 0], leave),
    h('main', { class: 'stage test-intro' },
      h('h1', { class: 'display', text: first ? 'Alkutesti' : 'Tasotesti' }),
      h('p', { text: `Enintään ${MAX_QUESTIONS} lyhyttä kysymystä sanoista, verbeistä ja arjen lauseista. Aikaa menee muutama minuutti.` }),
      h('p', { text: 'Kysymykset vaikeutuvat tai helpottuvat vastaustesi mukaan, joten kaikkea ei kuulukaan osata.' }),
      h('p', null, h('b', { text: 'Älä arvaa. ' }), 'Kun et tiedä, valitse En tiedä. Silloin saat sinulle sopivia harjoituksia.')),
    foot(h('button', { class: 'btn wide', type: 'button', text: 'Aloita testi', onclick: question })));
}
