import { h } from './dom.js';
import { fiDate } from './dates.js';
import { voiceOf } from './speech-list.js';
import { es, speaker } from './parts.js';

/** Postikortti: kuva ja kääntöpuolen viesti helpolla espanjalla. */
export function postcard(city, day) {
  const fi = h('p', { class: 'sub', text: city.fi, hidden: true });
  const show = h('button', { class: 'link', type: 'button', text: 'Näytä suomeksi', onclick: () => { fi.hidden = false; show.hidden = true; } });
  return h('article', { class: 'postcard' },
    h('div', { class: 'card-front' },
      h('img', { src: `img/cities/${city.id}.svg`, alt: city.name, width: 600, height: 400 }),
      h('p', { class: 'saludos', lang: 'es', text: `¡Hola desde ${city.name}!` })),
    h('div', { class: 'card-back' },
      h('div', { class: 'card-msg' }, h('p', { class: 'line', lang: 'es', text: city.es }), speaker(city.es, voiceOf(city.es)), show, fi),
      h('div', { class: 'card-side' }, h('div', { class: 'stamp', text: fiDate(day) }), h('p', { text: city.fact }))));
}
