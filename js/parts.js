// Näkymien yhteiset osat.

import { h, icon, clear } from './dom.js';
import { tile } from './tile.js';
import { say, canSpeak } from './audio.js';
import { addDays, weekday, today } from './dates.js';

export const es = (text, cls = '') => h('span', { lang: 'es', class: cls, text });

/** Kuuntelupainikkeen toiminto. Kertoo myös, jos ääntä ei saada kuuluviin. */
export async function listen(text, voice, opts) {
  if (!await say(text, voice, opts)) toast('Ääntä ei saatu ladattua. Tarkista verkkoyhteys.');
}

// Vahingossa tehty tuplanapautus ei saa osua painikkeeseen, joka ilmestyi juuri samaan kohtaan.
let drawnAt = 0;
export const justDrawn = () => { drawnAt = performance.now(); };
document.addEventListener('click', (e) => {
  if (e.isTrusted && performance.now() - drawnAt < 300 && e.target.closest('.session-foot, .options')) { e.stopPropagation(); e.preventDefault(); }
}, true);

export function speaker(text, voice, { slow = true } = {}) {
  if (!canSpeak()) return null;
  return h('span', { class: 'speakers' },
    h('button', { class: 'round', type: 'button', 'aria-label': 'Kuuntele', onclick: () => listen(text, voice) }, icon('sound')),
    slow && h('button', { class: 'round quiet', type: 'button', 'aria-label': 'Kuuntele hitaasti', onclick: () => listen(text, voice, { slow: true }) }, icon('slow')));
}

export function dayState(state, day) {
  const rec = state.days[day];
  if (rec?.g) return 'full';
  if (rec?.s) return 'part';
  if (state.streak.siestaDays.includes(day)) return 'siesta';
  return day > today() ? 'future' : 'empty';
}

const DAYS = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'];
const LABEL = { full: 'tavoite täynnä', part: 'harjoiteltu', siesta: 'siestapäivä', empty: 'ei harjoitusta', future: 'tulossa' };

/** Kuluva viikko seitsemänä pienenä laattana. */
export function weekStrip(state) {
  const monday = addDays(today(), -weekday(today()));
  return h('span', { class: 'week', 'aria-hidden': 'true' }, DAYS.map((_, i) => {
    const day = addDays(monday, i);
    const st = dayState(state, day);
    return h('span', { class: `slot ${st}${day === today() ? ' now' : ''}` }, tile(day, st));
  }));
}

/** Laattaseinä: viikko on yksi rivi, viimeisin alimmaisena. */
export function wall(state, weeks) {
  const now = today();
  const monday = addDays(now, -weekday(now));
  const start = addDays(monday, -7 * (weeks - 1));
  const grid = h('div', { class: 'wall', role: 'list' });
  for (let i = 0; i < weeks * 7; i += 1) {
    const day = addDays(start, i);
    const st = dayState(state, day);
    const [, m, d] = day.split('-').map(Number);
    grid.append(h('div', { class: `slot ${st}${day === now ? ' now' : ''}`, role: 'listitem', 'aria-label': `${d}.${m}. ${LABEL[st]}` },
      tile(day, st), st === 'empty' || st === 'future' ? h('span', { class: 'slot-day', text: d }) : null));
  }
  return h('div', { class: 'wall-wrap' },
    h('div', { class: 'wall-head', 'aria-hidden': 'true' }, DAYS.map((d) => h('span', { text: d }))), grid);
}

export function dialog(build) {
  const el = h('dialog', { class: 'sheet' });
  const close = (value) => { el.close(); el.remove(); return value; };
  el.append(...[build(close)].flat(3).filter(Boolean));
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  el.addEventListener('cancel', () => setTimeout(() => el.remove()));
  document.body.append(el);
  el.showModal();
  return el;
}

/** Sulkee avoimen ikkunan. Palauttaa true, jos sellainen oli. */
export function closeDialogs() {
  const open = [...document.querySelectorAll('dialog[open]')];
  open.forEach((el) => { el.close(); el.remove(); });
  return open.length > 0;
}

export function confirmDialog({ title, text, yes, no, danger, onYes }) {
  dialog((close) => [
    h('h2', { text: title }), h('p', { text }),
    h('div', { class: 'row' },
      h('button', { class: 'btn plain', type: 'button', text: no, onclick: () => close() }),
      h('button', { class: `btn ${danger ? 'danger' : ''}`, type: 'button', text: yes, onclick: () => { close(); onYes(); } })),
  ]);
}

export function toast(text) {
  const box = document.getElementById('toast');
  clear(box).append(h('p', { text }));
  box.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => box.classList.remove('show'), 3800);
}
