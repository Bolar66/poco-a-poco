// Laskee Espanjan kartan: node tools/build-map.mjs  ->  js/data/spain.js
// Rajat: es-atlas 0.6.0 (MIT, Martín González), lähtöaineisto © Instituto Geográfico Nacional de España.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITIES } from '../js/data/cities.js';

process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));

const IDS = { '01': 'andalucia', '02': 'aragon', '03': 'asturias', '04': 'baleares', '05': 'canarias', '06': 'cantabria', '07': 'castillaleon',
  '08': 'lamancha', '09': 'cataluna', 10: 'valenciana', 11: 'extremadura', 12: 'galicia', 13: 'madrid', 14: 'murcia', 15: 'navarra',
  16: 'paisvasco', 17: 'larioja', 18: 'ceutamelilla', 19: 'ceutamelilla' };
const WIDTH = 1000;
const MARGIN = 26;

const topo = JSON.parse(readFileSync('tools/data/autonomous_regions.json', 'utf8'));
const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
const arcs = topo.arcs.map((arc) => { let x = 0; let y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
const ring = (ids) => ids.flatMap((i, k) => {
  const pts = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
  return k ? pts.slice(1) : pts;
});

// Lambertin oikeakulmainen kartioprojektio, kuten Espanjan omissa yleiskartoissa.
const rad = (d) => (d * Math.PI) / 180;
const lcc = (lon0, lat1, lat2) => {
  const t = (lat) => Math.tan(Math.PI / 4 + rad(lat) / 2);
  const k = Math.log(Math.cos(rad(lat1)) / Math.cos(rad(lat2))) / Math.log(t(lat2) / t(lat1));
  const F = (Math.cos(rad(lat1)) * t(lat1) ** k) / k;
  return ([lon, lat]) => { const r = F / t(lat) ** k; const a = k * rad(lon - lon0); return [r * Math.sin(a), -(-r * Math.cos(a)) ]; };
};
const mainland = lcc(-3.5, 37, 43);
const islands = lcc(-15.8, 27, 29);

const shapes = {};
for (const g of topo.objects.autonomous_regions.geometries) {
  const id = IDS[g.id];
  if (!id) continue;
  const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
  const project = id === 'canarias' ? islands : mainland;
  (shapes[id] ??= []).push(...polys.map((p) => p.map((r) => ring(r).map(project))));
}
const bounds = (list) => {
  const pts = list.flat(2);
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const main = bounds(Object.entries(shapes).filter(([id]) => id !== 'canarias').flatMap(([, s]) => s));
const k = (WIDTH - 2 * MARGIN) / (main[2] - main[0]);
const place = ([x, y]) => [(x - main[0]) * k + MARGIN, (y - main[1]) * k + MARGIN];
// Kanariansaaret samassa mittakaavassa mantereen alle vasemmalle, kuten espanjalaisissa kartoissa on tapana.
const can = bounds(shapes.canarias);
const canTop = (main[3] - main[1]) * k + MARGIN - 46;
const placeCan = ([x, y]) => [(x - can[0]) * k + MARGIN, (y - can[1]) * k + canTop];
const height = Math.ceil((can[3] - can[1]) * k + canTop + MARGIN);

const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2);
const path = (pts) => {
  const out = [];
  for (const p of pts) { const q = p.map(Math.round); const last = out.at(-1); if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q); }
  let [x, y] = out[0];
  return `M${x} ${y}l${out.slice(1, -1).map(([a, b]) => { const d = `${a - x} ${b - y}`; x = a; y = b; return d; }).join(' ').replace(/ -/g, '-')}z`;
};

const REGIONS = {};
for (const [id, polys] of Object.entries(shapes)) {
  const put = id === 'canarias' ? placeCan : place;
  const rings = polys.flatMap((p) => p.map((r) => r.map(put))).filter((r) => area(r) > (id === 'ceutamelilla' ? 0 : 12));
  const [x0, y0, x1, y1] = bounds([rings]).map(Math.round);
  REGIONS[id] = { box: [x0, y0, x1 - x0, y1 - y0], d: id === 'ceutamelilla'
    ? rings.map((r) => { const [a, b, c, d] = bounds([[r]]); return `M${Math.round((a + c) / 2) - 4} ${Math.round((b + d) / 2)}a4 4 0 1 0 8 0a4 4 0 1 0-8 0z`; }).join('')
    : rings.map(path).join('') };
}
const POINTS = Object.fromEntries(CITIES.map((c) => [c.id, (c.region === 'canarias' ? placeCan(islands([c.lon, c.lat])) : place(mainland([c.lon, c.lat]))).map(Math.round)]));
const inset = [0, Math.round(canTop - 22), Math.round((can[2] - can[0]) * k + MARGIN * 2), height - Math.round(canTop - 22)];

writeFileSync('js/data/spain.js', `// Tehty komennolla node tools/build-map.mjs. Älä muokkaa käsin.
// Rajat: es-atlas (MIT, Martín González), © Instituto Geográfico Nacional de España.
export const MAP_SIZE = [${WIDTH}, ${height}];
export const INSET = ${JSON.stringify(inset)};
export const POINTS = ${JSON.stringify(POINTS)};
export const REGIONS = {
${Object.entries(REGIONS).map(([id, r]) => `  ${id}: ${JSON.stringify(r)},`).join('\n')}
};
`);
console.log(WIDTH, height, Object.entries(REGIONS).map(([id, r]) => `${id} ${r.d.length}`).join(', '));
