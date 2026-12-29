import { h, icon, clear } from './dom.js';
import { state, load, checkpoint, changedElsewhere } from './store.js';
import { today } from './dates.js';
import { settleStreak } from './reward.js';
import { initAudio, stop } from './audio.js';
import { initDevice, syncStatus } from './device.js';
import { startSession, active, abandon, takePlan } from './session.js';
import { confirmDialog, closeDialogs } from './parts.js';
import { testView, testing } from './test-view.js';
import * as views from './views.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const TABS = [['tanaan', 'Kartta', 'map'], ['harjoittele', 'Harjoittele', 'cards'], ['kokoelma', 'Kokoelma', 'stamp'], ['omat', 'Omat', 'user']];
const PARENT = { sanat: 'harjoittele', sanapankki: 'harjoittele', paikka: 'harjoittele', saannot: 'harjoittele' };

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

  // Puhelimen takaisin-painike kesken harjoituksen tai testin: kysytään ensin. Jos kysymys on jo auki, se suljetaan.
  const [inside, ask] = active() ? ['sessio', leave] : testing() ? ['testi', testing()] : [];
  if (guard && name === inside) { guard = false; return; }
  guard = false;
  const closed = closeDialogs();
  if (inside && name !== inside) {
    guard = true;
    location.hash = `#/${inside}`;
    if (!closed) ask();
    return;
  }

  // Matka alkaa aina alkutestistä, koska harjoitusten taso päätellään siitä.
  if (!state.tested && state.sessions === 0 && name !== 'testi') { location.replace('#/testi'); return; }

  stop();
  if (today() !== shownDay) newDay();
  drawNav(name);
  paintBar(!['sessio', 'harjoittele', 'sanat', 'sanapankki', 'paikka', 'saannot', 'kokoelma', 'omat', 'testi'].includes(name));
  if (name === 'sessio') {
    const spec = takePlan();
    if (!spec) { location.replace('#/tanaan'); return; }
    startSession(app, spec, { onExit: leave, onDone: syncStatus });
    return;
  }
  abandon();
  clear(app);
  const screens = {
    harjoittele: () => views.practise(app),
    sanat: () => views.themeView(app, arg),
    sanapankki: () => views.bankView(app),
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

// Sovellus voi olla auki sekä Chromessa että aloitusnäytöltä. Vanhentunut ikkuna lukee uudet tiedot ennen kuin se ehtii tallentaa omansa päälle.
function catchUp() {
  if (document.hidden || !changedElsewhere()) return false;
  load({ backup: false });
  if (!state.started) abandon();
  if (!state.started || !busy()) route();
  return true;
}

addEventListener('hashchange', route);
addEventListener('storage', catchUp);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  else if (catchUp()) return;
  // Sovellus on voinut olla auki yön yli.
  else if (state.started && !busy() && today() !== shownDay) route();
});

load();
// Hidas verkko ei saa pitää ruutua tyhjänä: ääniluetteloa odotetaan enintään hetki, ja se täydentyy taustalla.
await Promise.race([initAudio(), new Promise((r) => { setTimeout(r, 2000); })]);
route();
// Asennus- ja muistutuspainikkeet ilmestyvät, kun Chrome kertoo niiden olevan käytettävissä. Muuta näkymää ei kosketa.
initDevice(() => {
  if (!state.started || busy()) return;
  if (location.hash === '#/omat') { if (!document.activeElement?.matches('input') && !document.querySelector('dialog[open]')) route(); } else views.home.offer?.();
});
