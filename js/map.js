// Tasokartta puhelimille, jotka eivät pysty näyttämään 3D-karttaa (js/world.js).

import { h, s } from './dom.js';
import { CITIES } from './data/cities.js';
import { MAP_SIZE, INSET, POINTS, REGIONS } from './data/spain.js';
import { regionMotif } from './tile.js';

const [W, H] = MAP_SIZE;
const CELL = 54;
let serial = 0;

/** Alueen tila: 'full' kaikki kaupungit nähty, 'part' osa nähty, '' ei vielä. */
export function regionState(region, seen) {
  const own = CITIES.filter((c) => c.region === region);
  const n = own.filter((c) => seen.has(c.id)).length;
  return n === own.length ? 'full' : n ? 'part' : '';
}

// Kaupunkien välinen reitti kaartuu hieman, kuten käsin piirretty viiva.
function curve(i) {
  const [x0, y0] = POINTS[CITIES[i - 1].id];
  const [x1, y1] = POINTS[CITIES[i].id];
  const bend = i % 2 ? 0.14 : -0.14;
  const [cx, cy] = [(x0 + x1) / 2 - (y1 - y0) * bend, (y0 + y1) / 2 + (x1 - x0) * bend];
  return `M${x0} ${y0}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1} ${y1}`;
}

/** trip: { leg, step, cards, done }. onPick(region) tekee alueista painettavia. */
export function spainMap(trip, { onPick = null } = {}) {
  const key = `k${serial += 1}`;
  const done = Boolean(trip.done);
  const seen = new Set((done ? CITIES : trip.cards).map((c) => c.id));
  const goal = done ? null : CITIES[trip.leg];
  const defs = s('defs');
  const land = s('g', { class: 'land' });
  const paths = {};

  const pattern = (region, state) => {
    const id = `${key}-${region}-${state}`;
    if (!defs.querySelector(`#${id}`)) {
      defs.append(s('pattern', { id, width: CELL, height: CELL, patternUnits: 'userSpaceOnUse' },
        s('g', { transform: `scale(${CELL / 100})` }, regionMotif(region, state))));
    }
    return `url(#${id})`;
  };
  const paint = (region) => {
    const state = region === 'ceutamelilla' ? (done ? 'full' : '') : regionState(region, seen);
    const el = paths[region];
    el.setAttribute('class', `region ${state}${goal?.region === region ? ' next' : ''}`);
    el.setAttribute('fill', state && region !== 'ceutamelilla' ? pattern(region, state) : 'currentColor');
  };
  for (const [region, { d }] of Object.entries(REGIONS)) {
    paths[region] = s('path', { d, 'fill-rule': 'evenodd' });
    if (onPick && region !== 'ceutamelilla') {
      paths[region].addEventListener('click', () => onPick(region));
    }
    paint(region);
    land.append(paths[region]);
  }
  // Seuraavan alueen reunaviiva piirretään päällimmäiseksi.
  if (goal) land.append(paths[goal.region]);

  const route = s('g', { class: 'route' });
  const pins = s('g');
  const pinList = [];
  const pin = (id, ...kids) => { const g = s('g', { class: 'pin' }, kids); pinList.push([g, POINTS[id]]); pins.append(g); };
  for (let i = 1; i < (done ? CITIES.length : trip.leg + 1); i += 1) route.append(s('path', { d: curve(i), class: 'gone' }));

  CITIES.forEach((c, i) => {
    if (seen.has(c.id)) pin(c.id, s('circle', { r: 4.5, class: 'dot seen' }));
    else if (i !== trip.leg) pin(c.id, s('circle', { r: 2.5, class: 'dot' }));
  });

  if (goal) {
    const [x, y] = POINTS[goal.id];
    pin(goal.id, s('circle', { r: 13, class: 'halo' }), s('circle', { r: 6, class: 'dot goal' }),
      s('text', { y: y < 130 ? 33 : -19, class: 'label', 'text-anchor': x > 860 ? 'end' : x < 140 ? 'start' : 'middle' }, goal.name));
  }

  const [ix, iy, iw, ih] = INSET;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: `map${onPick ? ' live' : ''}`, role: 'img',
    'aria-label': done ? 'Espanjan kartta. Kaikki alueet on kuljettu.'
      : `Espanjan kartta. Nähty ${seen.size} kaupunkia ${CITIES.length}:stä, olet nyt: ${goal.name}.` },
  defs, s('path', { d: `M${ix} ${iy}H${iw - 40}L${iw} ${iy + 40}V${iy + ih}`, class: 'inset' }), land, route, pins);

  // Nastat ja tekstit pysyvät samankokoisina kartan leveydestä riippumatta.
  new ResizeObserver(() => {
    const unit = W / (svg.clientWidth || 390);
    for (const [g, [x, y]] of pinList) g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${unit.toFixed(3)})`);
  }).observe(svg);
  return h('div', { class: 'map-box' }, svg);
}
