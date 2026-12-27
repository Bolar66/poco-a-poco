import { h, icon, clear } from './dom.js';
import { state, load, checkpoint } from './store.js';
import { today } from './dates.js';
import { settleStreak } from './reward.js';
import { initAudio, stop } from './audio.js';
import { initDevice, syncStatus } from './device.js';
import { startSession, active, abandon } from './session.js';
import { confirmDialog } from './parts.js';
import { testView } from './test-view.js';
import * as views from './views.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const TABS = [['tanaan', 'Kartta', 'map'], ['harjoittele', 'Harjoittele', 'cards'], ['kokoelma', 'Kokoelma', 'stamp'], ['omat', 'Omat', 'user']];
const PARENT = { sanat: 'harjoittele', paikka: 'harjoittele', saannot: 'harjoittele' };

let notice = '';
let shownDay = '';

function drawNav(current) {
  nav.hidden = ['sessio', 'testi'].includes(current) || !state.started;
  clear(nav).append(...TABS.map(([id, label, ic]) =>
    h('a', { href: `#/${id}`, 'aria-current': (PARENT[current] ?? current) === id ? 'page' : null }, icon(ic), h('span', { text: label }))));
}

function newDay() {
  shownDay = today();
  const { used, broken, had } = settleStreak(state, shownDay);
  if (used) notice = used === 1 ? 'Siestapäivä pelasti putkesi. Jatka siitä, mihin jäit.' : `${used} siestapäivää pelasti putkesi. Jatka siitä, mihin jäit.`;
  else if (broken && had > 1) notice = `${had} päivän putki päättyi. Laatat, postikortit ja opitut sanat ovat tallessa.`;
  if (used || broken) checkpoint();
}

function readSpec() {
  try {
    const spec = JSON.parse(sessionStorage.getItem('pocoapoco.spec'));
    sessionStorage.removeItem('pocoapoco.spec');
    return spec && typeof spec.kind === 'string' ? spec : null;
  } catch { return null; }
}

// Harjoitusta tai alkutestiä ei piirretä uudelleen kesken kaiken.
const busy = () => active() || /sessio|testi/.test(location.hash);

let guard = false;

// Etusivun meri jatkuu puhelimen tilapalkkiin asti.
const themes = [...document.querySelectorAll('meta[name="theme-color"]')].map((el) => [el, el.content]);
const paintBar = (sea) => themes.forEach(([el, normal]) => { el.content = sea ? '#17358F' : normal; });

function route() {
  if (!state.started) {
    drawNav('');
    paintBar(true);
    views.welcome(app, route);
    return;
  }
  const [name, arg] = (location.hash.replace(/^#\//, '') || 'tanaan').split('/');

  // Matka alkaa aina alkutestistä, koska harjoitusten taso päätellään siitä.
  if (!state.tested && state.sessions === 0 && name !== 'testi') { location.replace('#/testi'); return; }

  // Puhelimen takaisin-painike kesken harjoituksen: kysytään ensin.
  if (active() && name !== 'sessio') {
    guard = true;
    location.hash = '#/sessio';
    leave();
    return;
  }
  if (guard && name === 'sessio') { guard = false; return; }

  stop();
  if (today() !== shownDay) newDay();
  drawNav(name);
  paintBar(!['sessio', 'harjoittele', 'sanat', 'paikka', 'saannot', 'kokoelma', 'omat', 'testi'].includes(name));
  if (name === 'sessio') {
    const spec = readSpec();
    if (!spec) { location.replace('#/tanaan'); return; }
    startSession(app, spec, { onExit: leave, onDone: syncStatus });
    return;
  }
  abandon();
  clear(app);
  const screens = {
    harjoittele: () => views.practise(app),
    sanat: () => views.themeView(app, arg),
    paikka: () => views.placeView(app, arg),
    saannot: () => views.rulesView(app),
    kokoelma: () => views.collection(app),
    omat: () => views.me(app, route),
    testi: () => testView(app),
  };
  const y = name === route.last ? window.scrollY : 0;
  (screens[name] ?? (() => { views.home(app, notice); notice = ''; }))();
  window.scrollTo(0, y);
  route.last = name;
}

function leave() {
  confirmDialog({
    title: 'Keskeytetäänkö harjoitus?',
    text: `Vastauksesi ovat tallessa, mutta kesken jäänyttä harjoitusta ei lasketa ${state.trip.done ? 'päivän tavoitteeseen' : 'matkaan'}.`,
    yes: 'Keskeytä', no: 'Jatka harjoitusta',
    onYes: () => { abandon(); location.hash = '#/tanaan'; },
  });
}

addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  // Sovellus on voinut olla auki yön yli.
  else if (state.started && !busy() && today() !== shownDay) route();
});

load();
await initAudio();
route();
initDevice(() => { if (!busy() && state.started) route(); });
