// Alkutestin näkymät: ohje, kysymykset ja tulos.

import { h, icon, clear } from './dom.js';
import { state, checkpoint, AREAS } from './store.js';
import { today } from './dates.js';
import { say, stop } from './audio.js';
import { LEVEL_NAMES, levelName } from './learn.js';
import { confirmDialog, justDrawn } from './parts.js';
import { promptView } from './session.js';
import { createTest, applyTest, MAX_QUESTIONS, PARTS } from './placement.js';

const NAMES = { sanat: 'Sanat', verbit: 'Ser, estar ja hay', fraasit: 'Kysymykset ja vastaukset' };

// Mitä päätelty taso tarkoittaa. Järjestys on sama kuin LEVEL_NAMES.
const MEANING = [
  'Espanja on sinulle vielä uutta. Aloitamme kaikkein tavallisimmista sanoista ja lauseista.',
  'Tunnet jo tavallisimpia sanoja. Vahvistamme niitä ja laajennamme sanastoa pala kerrallaan.',
  'Perussanat ja arjen lauseet sujuvat. Harjoittelemme harvinaisempia sanoja ja tarkempaa ser- ja estar-verbien käyttöä.',
  'Osaat jo suuren osan sovelluksen sisällöstä. Saat heti vaikeimmat sanat, säännöt ja lauseet.',
];

// Kesken olevan testin lopetuskysymys, jota myös puhelimen takaisin-painike käyttää.
let asking = null;
export const testing = () => asking;

export function testView(root) {
  asking = null;
  const first = !state.tested && state.sessions === 0;
  const leave = () => { asking = null; stop(); state.tested ||= today(); checkpoint(); location.hash = first ? '#/tanaan' : '#/omat'; };
  const quit = () => confirmDialog(first
    ? { title: 'Ohitetaanko alkutesti?', text: 'Aloitat silloin aivan alkeista. Voit tehdä testin myöhemmin Omat-sivulla.', yes: 'Aloita alkeista', no: 'Jatka testiä', onYes: leave }
    : { title: 'Lopetetaanko testi?', text: 'Tasosi ei muutu. Voit tehdä testin myöhemmin Omat-sivulla.', yes: 'Lopeta', no: 'Jatka testiä', onYes: leave });
  const foot = (...kids) => h('footer', { class: 'session-foot' }, kids);
  const show = (...kids) => { clear(root).append(h('div', { class: `session${kids.length === 2 ? ' done' : ''}` }, kids)); window.scrollTo(0, 0); justDrawn(); };
  const top = (progress, onclick) => h('header', { class: 'session-top' },
    h('button', { class: 'round quiet', type: 'button', 'aria-label': 'Lopeta testi', onclick }, icon('close')),
    h('div', { class: 'progress', role: 'img', 'aria-label': `Testistä tehty noin ${Math.round((progress.reduce((a, b) => a + b, 0) / 3) * 100)} prosenttia` },
      progress.map((p) => h('i', { class: 'part', vars: { w: `${p * 100}%` } }))));

  const test = createTest();
  const asked = []; // tehdyt kysymykset vastausten läpikäyntiä varten

  function question() {
    const { step } = test;
    asking = quit;
    let answered = false;
    const reply = (ok, btn) => {
      if (answered) return;
      answered = true;
      stop();
      btn.classList.add('picked');
      asked.push({ step, ok });
      test.answer(ok);
      setTimeout(() => { if (btn.isConnected) (test.done ? result : question)(); }, 220);
    };
    show(top(test.progress, quit),
      h('main', { class: 'stage' }, h('p', { class: 'test-part', text: `Osa ${test.part + 1}/3: ${NAMES[PARTS[test.part].area]}` }), h('p', { class: 'ask', text: step.ask }), promptView(step.prompt),
        h('div', { class: `options${step.small ? ` small n${step.options.length}` : ''}` }, step.options.map((o) =>
          h('button', { class: 'option', type: 'button', lang: o.lang, text: o.text, onclick: (e) => reply(o.ok, e.currentTarget) })))),
      foot(h('button', { class: 'btn plain wide', type: 'button', text: 'En tiedä', onclick: (e) => reply(false, e.currentTarget) })));
    if (step.prompt.say && state.settings.autoplay) say(step.prompt.text, step.prompt.voice);
  }

  function result() {
    asking = null;
    // Ensimmäisen testin tulos otetaan käyttöön heti, ettei se katoa, jos sovellus suljetaan tähän.
    const use = () => { applyTest(state, test, today()); checkpoint(); };
    if (first) use();
    const right = asked.filter((x) => x.ok).length;
    const rank = (skill) => LEVEL_NAMES.indexOf(levelName(skill));
    const level = rank(AREAS.reduce((s, a) => s + test.skill[a], 0) / AREAS.length);
    show(h('main', { class: 'stage test-result' },
      h('h1', { class: 'title', text: `Tasosi: ${LEVEL_NAMES[level].toLowerCase()}` }),
      h('p', { class: 'center', text: MEANING[level] }),
      h('div', { class: 'rows' }, AREAS.map((a) => h('div', { class: 'result' }, h('b', { text: NAMES[a] }),
        h('span', { class: 'ladder', 'aria-hidden': 'true' }, LEVEL_NAMES.map((_, i) => h('i', { class: i <= rank(test.skill[a]) ? 'on' : '' }))),
        h('span', { class: 'sub', text: levelName(test.skill[a]) })))),
      h('details', { class: 'answers' }, h('summary', { text: `Katso vastaukset (${right}/${asked.length} oikein)` }), asked.map(answerRow)),
      h('p', { class: 'center sub', text: 'Taso tarkentuu itsestään, kun harjoittelet.' })),
    foot(!first && h('button', { class: 'btn plain', type: 'button', text: 'Pidä nykyinen', onclick: leave }),
      h('button', { class: 'btn', type: 'button', text: first ? 'Aloita matka' : 'Ota käyttöön', onclick: () => { if (!first) use(); leave(); } })));
  }

  function answerRow({ step, ok }) {
    const answer = step.options.find((o) => o.ok);
    const gap = step.prompt.text.includes('__');
    return h('div', { class: 'answer' }, h('span', { class: ok ? 'mark yes' : 'mark', role: 'img', 'aria-label': ok ? 'Oikein' : 'Väärin' }, icon(ok ? 'check' : 'close', 18)),
      h('span', null, h('b', { lang: step.prompt.lang, text: gap ? step.prompt.text.replace(/_+/, answer.text) : step.prompt.text }),
        h('span', { class: 'sub', lang: gap ? 'fi' : answer.lang, text: gap ? step.prompt.sub : answer.text })));
  }

  show(top([0, 0, 0], quit),
    h('main', { class: 'stage test-intro' },
      h('h1', { class: 'display', text: first ? 'Alkutesti' : 'Tasotesti' }),
      h('p', { text: `Enintään ${MAX_QUESTIONS} lyhyttä kysymystä sanoista, verbeistä ja arjen lauseista. Aikaa menee muutama minuutti.` }),
      h('p', { text: 'Kysymykset vaikeutuvat tai helpottuvat vastaustesi mukaan, ja lopuksi näet tasosi. Jos espanja on aivan uutta, testi loppuu jo muutaman kysymyksen jälkeen.' }),
      h('p', null, h('b', { text: 'Älä arvaa. ' }), 'Kun et tiedä, valitse En tiedä. Silloin saat sinulle sopivia harjoituksia.')),
    foot(h('button', { class: 'btn wide', type: 'button', text: 'Aloita testi', onclick: question })));
}
