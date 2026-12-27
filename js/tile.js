// Azulejo-laatat. Jokainen harjoituspäivä saa oman laattansa, jonka kuvio lasketaan päivämäärästä:
// sama päivä antaa aina saman kuvion, eikä kahta samanlaista päivää juuri tule.

import { s } from './dom.js';

const PALETTES = [
  { base: '#FFFFFF', a: '#2347A8', b: '#F5B335', c: '#BFD5F5' },
  { base: '#BFD5F5', a: '#2347A8', b: '#FFFFFF', c: '#F5B335' },
  { base: '#2347A8', a: '#FFFFFF', b: '#F5B335', c: '#7FA3EA' },
  { base: '#FFFFFF', a: '#2347A8', b: '#6C8B3C', c: '#F5B335' },
  { base: '#F5B335', a: '#2347A8', b: '#FFFFFF', c: '#A92F45' },
  { base: '#FFFFFF', a: '#A92F45', b: '#2347A8', c: '#F5B335' },
  { base: '#E4EDFB', a: '#4F78D1', b: '#2347A8', c: '#F5B335' },
  { base: '#6C8B3C', a: '#FFFFFF', b: '#F5B335', c: '#2F5232' },
  { base: '#A92F45', a: '#FFFFFF', b: '#F5B335', c: '#F2C9B0' },
];

function random(seed) {
  let x = 2166136261;
  for (const c of seed) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const p = (d, fill) => s('path', { d, fill });
const c = (x, y, r, fill) => s('circle', { cx: x, cy: y, r, fill });

// Kuviot piirretään yhteen neljännekseen ja toistetaan neljästi keskipisteen ympäri.
const CORNERS = [
  ({ a, b }) => [c(0, 0, 34, a), c(0, 0, 25, b), c(0, 0, 14, a)],
  ({ a, c: k }) => [p('M0 0H40C36 22 22 36 0 40z', a), p('M0 0H22C20 12 12 20 0 22z', k)],
  ({ a, b }) => [p('M0 0L42 0L0 42z', a), p('M0 0L22 0L0 22z', b)],
  ({ a, c: k }) => [p('M4 4C34 4 42 22 42 42C22 42 4 34 4 4z', a), p('M14 14C28 14 34 24 34 34C24 34 14 28 14 14z', k)],
  ({ a, b }) => [c(0, 0, 38, a), c(0, 0, 32, b), c(0, 0, 26, a)],
];
const EDGES = [
  ({ b }) => [p('M38 0H62L50 16z', b)],
  ({ b }) => [p('M40 0a10 10 0 0 0 20 0z', b)],
  ({ c: k }) => [p('M50 0C60 8 60 18 50 28C40 18 40 8 50 0z', k)],
  ({ a }) => [p('M46 0H54V18H46z', a)],
];
const CENTERS = [
  ({ a, b }) => [p('M50 50L42 32L50 16L58 32z', a), p('M50 50L56 36L70 30L64 44z', b)],
  ({ a, c: k }) => [p('M50 50C36 38 38 24 50 20C62 24 64 38 50 50z', a), c(50, 32, 4.5, k)],
  ({ a, b }) => [p('M50 50L36 36L50 22L64 36z', a), p('M50 44L43 37L50 30L57 37z', b)],
  ({ a, b }) => [c(50, 34, 12, a), c(50, 34, 6, b)],
];
const CAPS = [
  ({ b }) => [c(50, 50, 8, b)],
  ({ b, a }) => [c(50, 50, 11, b), c(50, 50, 5, a)],
  ({ base, a }) => [p('M50 40L60 50L50 60L40 50z', base), c(50, 50, 4, a)],
];

/**
 * state: 'full' (päivän tavoite täynnä), 'part' (harjoiteltu), 'siesta', 'empty', 'future'
 */
export function tile(seed, state = 'full', props = {}) {
  const svg = s('svg', { viewBox: '0 0 100 100', class: `tile tile-${state}`, 'aria-hidden': 'true', ...props });
  if (state === 'empty' || state === 'future') return svg;
  if (state === 'siesta') {
    svg.append(s('rect', { width: 100, height: 100, fill: '#14224A' }),
      p('M66 62A27 27 0 0 1 38 28A27 27 0 1 0 72 58A27 27 0 0 1 66 62z', '#F5B335'),
      c(70, 30, 3.5, '#BFD5F5'), c(82, 44, 2.500, '#BFD5F5'), c(58, 18, 2.500, '#BFD5F5'));
    return svg;
  }
  const rnd = random(seed);
  const one = (list) => list[Math.floor(rnd() * list.length)];
  const pal = one(PALETTES);
  const parts = [one(CORNERS), one(EDGES), one(CENTERS)];
  const cap = one(CAPS);
  svg.append(s('rect', { width: 100, height: 100, fill: pal.base }));
  const layer = (draw, k) => {
    for (let i = 0; i < 4; i += 1) {
      svg.append(s('g', { transform: `rotate(${i * 90} 50 50)`, class: 'piece', style: undefined, 'data-i': k * 4 + i }, draw(pal)));
    }
  };
  if (state === 'part') {
    // Vajaa päivä: pelkkä keskikuvio. Loput maalautuu, kun päivän tavoite täyttyy.
    layer(parts[2], 0);
  } else {
    parts.forEach(layer);
  }
  svg.append(s('g', { class: 'piece', 'data-i': 12 }, cap(pal)));
  return svg;
}

// Alueiden kuviot on valittu käsin niin, etteivät naapurit ole samanvärisiä: [paletti, kulma, reuna, keskus, napa].
const REGION = {
  galicia: [0, 1, 0, 1, 0], asturias: [4, 0, 1, 3, 1], cantabria: [8, 2, 0, 0, 2], paisvasco: [3, 3, 2, 1, 0], navarra: [4, 2, 3, 2, 0],
  larioja: [8, 1, 2, 3, 1], aragon: [7, 4, 0, 0, 1], cataluna: [5, 0, 1, 1, 0], castillaleon: [6, 1, 2, 0, 2], madrid: [8, 0, 3, 2, 0],
  lamancha: [0, 4, 1, 2, 1], valenciana: [1, 3, 0, 3, 2], extremadura: [7, 2, 1, 1, 0], andalucia: [4, 1, 0, 1, 2], murcia: [5, 3, 3, 0, 1],
  baleares: [4, 3, 2, 0, 0], canarias: [5, 1, 0, 2, 1],
};

/** Alueen kuvio kartan täyttöä varten, 100 × 100. Vajaassa alueessa on vain keskikuvio. */
export function regionMotif(region, state) {
  const [k, corner, edge, center, cap] = REGION[region];
  const pal = PALETTES[k];
  const layers = state === 'part' ? [CENTERS[center]] : [CORNERS[corner], EDGES[edge], CENTERS[center]];
  return [s('rect', { width: 101, height: 101, fill: pal.base }),
    ...layers.flatMap((draw) => [0, 90, 180, 270].map((a) => s('g', { transform: `rotate(${a} 50 50)` }, draw(pal)))),
    ...CAPS[cap](pal)];
}

/** Kortin kulmakoriste: neljännes laatasta. */
export function cornerMotif(seed) {
  const rnd = random(seed);
  const draw = CORNERS[Math.floor(rnd() * CORNERS.length)];
  return s('svg', { viewBox: '0 0 44 44', class: 'corner', 'aria-hidden': 'true' }, draw({ a: '#2347A8', b: '#F5B335', c: '#F5B335', base: '#FFFFFF' }));
}
