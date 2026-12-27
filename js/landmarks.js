// Kaupunkien maamerkit pieninä 3D-malleina. Malli on lista tahkoja [väri, [x, y, z], [x, y, z], …], y ylöspäin,
// pohja noin välillä −0,5…0,5. Tahkot kiertävät vastapäivään ulkoa katsottuna.

const C = { stone: '#EAD2A0', sand: '#D2AE74', clay: '#C9573A', cobalt: '#2347A8', mid: '#4F78D1', sky: '#BFD5F5', sun: '#F5B335',
  white: '#FFFFFF', wine: '#A92F45', leaf: '#6C8B3C', green: '#3F6B3A', ink: '#14224A', rose: '#F2C9B0', steel: '#9DB2D6' };

/** Laatikko: keskipiste (x, z), pohja y, koko w × h × d, kierto r. */
function box(c, x, y, z, w, h, d, r = 0) {
  const [cos, sin] = [Math.cos(r), Math.sin(r)];
  const v = (sx, sy, sz) => { const [a, b] = [(sx * w) / 2, (sz * d) / 2]; return [x + a * cos + b * sin, y + sy * h, z - a * sin + b * cos]; };
  const q = (...k) => [c, ...k.map((t) => v(...t))];
  return [q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]), q([-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]),
    q([1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]), q([1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]), q([-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1])];
}

/** Katkaistu kartio: n kulmaa, säteet r0 (pohja) ja r1 (huippu). Huippua voi siirtää (dx, dz) ja pohjaa venyttää (sz). */
function cone(c, x, y, z, n, r0, r1, h, { rot = 0, dx = 0, dz = 0, sz = 1, cap = true } = {}) {
  const at = (i, r, yy, ox, oz) => { const a = rot + (i * 2 * Math.PI) / n; return [x + ox + r * Math.sin(a), yy, z + oz + r * Math.cos(a) * sz]; };
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [at(i, r0, y, 0, 0), at(i + 1, r0, y, 0, 0)];
    const [d, e] = [at(i, r1, y + h, dx, dz), at(i + 1, r1, y + h, dx, dz)];
    out.push(r1 > 0 ? [c, a, b, e, d] : [c, a, b, d]);
  }
  if (cap && r1 > 0) out.push([c, ...Array.from({ length: n }, (_, i) => at(i, r1, y + h, dx, dz))]);
  return out;
}
const pyramid = (c, x, y, z, w, h) => cone(c, x, y, z, 4, w * Math.SQRT1_2, 0, h, { rot: Math.PI / 4 });
const dome = (c, x, y, z, r, h = r, sz = 1, n = 10) => [0, 1, 2, 3].flatMap((i) => {
  const [a, b] = [(i * Math.PI) / 8, ((i + 1) * Math.PI) / 8];
  return cone(c, x, y + h * Math.sin(a), z, n, r * Math.cos(a), i === 3 ? 0 : r * Math.cos(b), h * (Math.sin(b) - Math.sin(a)), { sz, cap: false });
});
/** Harjakatto, harja x-akselin suunnassa (tai z, jos turn). */
function roof(c, x, y, z, w, h, d, turn = false) {
  const p = (a, yy, b) => (turn ? [x + b, y + yy, z - a] : [x + a, y + yy, z + b]);
  const [W, D] = turn ? [d / 2, w / 2] : [w / 2, d / 2];
  return [[c, p(-W, 0, D), p(W, 0, D), p(W, h, 0), p(-W, h, 0)], [c, p(W, 0, -D), p(-W, 0, -D), p(-W, h, 0), p(W, h, 0)],
    [c, p(W, 0, D), p(W, 0, -D), p(W, h, 0)], [c, p(-W, 0, -D), p(-W, 0, D), p(-W, h, 0)]];
}
const tree = (x, z, h = 0.22, c = C.leaf, dot = null) => [...cone(C.sand, x, 0, z, 5, 0.018, 0.018, h * 0.5), ...cone(c, x, h * 0.35, z, 7, 0.06, 0.085, h * 0.3), ...cone(c, x, h * 0.65, z, 7, 0.085, 0, h * 0.42),
  ...(dot ? [[0.07, 0.04], [-0.05, 0.07], [0.01, 0.085]].flatMap(([a, b]) => box(dot, x + a, h * 0.6, z + b, 0.03, 0.03, 0.03)) : [])];
const windows = (c, xs, y, z, w, h) => xs.flatMap((x) => box(c, x, y, z, w, h, 0.02));
const spire = (x, z, h, r = 0.055, tip = C.sun) => [...cone(C.sand, x, 0, z, 8, r, r * 0.8, h * 0.55, { cap: false }), ...cone(C.stone, x, h * 0.55, z, 8, r * 0.8, r * 0.22, h * 0.38, { cap: false }), ...cone(tip, x, h * 0.93, z, 6, r * 0.45, 0, h * 0.09)];

export const LANDMARKS = {
  // Sagrada Família
  barcelona: [box(C.stone, 0, 0, 0, 0.62, 0.3, 0.46), [[-0.24, 1], [-0.09, 1.16], [0.09, 1.16], [0.24, 1]].map(([x, h]) => spire(x, 0.22, h)),
    [[-0.2, 0.9], [0.2, 0.9]].map(([x, h]) => spire(x, -0.2, h)), spire(0, -0.02, 1.42, 0.09, C.wine), roof(C.sand, 0, 0.3, 0.02, 0.34, 0.16, 0.42, true), windows(C.ink, [-0.17, 0, 0.17], 0, 0.235, 0.07, 0.17)],
  // La Seu
  palma: [box(C.stone, 0, 0, 0, 0.8, 0.42, 0.34), roof(C.sand, 0, 0.42, 0, 0.8, 0.14, 0.34), [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4].map((x) => [box(C.sand, x, 0, 0.2, 0.05, 0.46, 0.08), pyramid(C.sand, x, 0.46, 0.2, 0.06, 0.14)]),
    windows(C.cobalt, [-0.32, -0.16, 0, 0.16, 0.32], 0.12, 0.17, 0.06, 0.2), box(C.stone, -0.36, 0, -0.16, 0.16, 0.74, 0.16), pyramid(C.sand, -0.36, 0.74, -0.16, 0.17, 0.12), tree(0.5, 0.22, 0.3)],
  // Taiteiden ja tieteiden kaupunki
  valencia: [cone(C.mid, 0, 0, 0.08, 14, 0.52, 0.52, 0.02, { sz: 0.6 }), dome(C.white, -0.14, 0.02, 0.1, 0.3, 0.27, 0.62, 14), dome(C.cobalt, -0.14, 0.02, 0.19, 0.17, 0.17, 0.62, 12),
    [0, 1, 2, 3, 4, 5, 6].map((i) => cone(C.white, 0.2 + i * 0.045, 0.02, -0.14, 4, 0.02, 0.008, 0.3 + i * 0.1, { dx: 0.05 + i * 0.035 })), cone(C.white, 0.18, 0.02, -0.14, 4, 0.03, 0.012, 0.98, { dx: 0.42 })],
  // Pilarin basilika
  zaragoza: [box(C.sand, 0, 0, 0, 0.78, 0.26, 0.42), [[-0.36, 0.18], [0.36, 0.18], [-0.36, -0.18], [0.36, -0.18]].map(([x, z]) => [box(C.clay, x, 0, z, 0.1, 0.66, 0.1), box(C.stone, x, 0.66, z, 0.12, 0.05, 0.12), pyramid(C.cobalt, x, 0.71, z, 0.11, 0.24)]),
    cone(C.stone, 0, 0.26, 0, 10, 0.16, 0.16, 0.12), dome(C.cobalt, 0, 0.38, 0, 0.17, 0.2), cone(C.sun, 0, 0.56, 0, 6, 0.04, 0, 0.16), [-0.21, 0.21].map((x) => [cone(C.stone, x, 0.26, 0.05, 8, 0.08, 0.08, 0.06), dome(C.sun, x, 0.32, 0.05, 0.085, 0.1)]), windows(C.ink, [-0.24, -0.12, 0, 0.12, 0.24], 0, 0.21, 0.06, 0.15)],
  // Santa María de la Redonda ja viinitynnyrit
  logrono: [box(C.stone, 0, 0, -0.08, 0.3, 0.36, 0.34), roof(C.clay, 0, 0.36, -0.08, 0.3, 0.13, 0.36, true), [-0.22, 0.22].map((x) => [box(C.sand, x, 0, 0.05, 0.15, 0.62, 0.15), cone(C.stone, x, 0.62, 0.05, 8, 0.07, 0.07, 0.12), dome(C.sand, x, 0.74, 0.05, 0.075, 0.1), cone(C.sun, x, 0.83, 0.05, 5, 0.018, 0, 0.12)]),
    box(C.ink, 0, 0, 0.1, 0.1, 0.18, 0.02), [[-0.1, 0.3], [0.03, 0.33], [0.16, 0.28]].map(([x, z]) => [cone(C.wine, x, 0, z, 9, 0.05, 0.062, 0.07, { cap: false }), cone(C.wine, x, 0.07, z, 9, 0.062, 0.05, 0.07)])],
  // Kaupungintalo ja härkä
  pamplona: [box(C.rose, 0, 0, -0.1, 0.5, 0.46, 0.24), [0.14, 0.3].map((y) => box(C.stone, 0, y, 0.03, 0.52, 0.025, 0.05)), windows(C.cobalt, [-0.17, 0, 0.17], 0.18, 0.02, 0.07, 0.1), windows(C.cobalt, [-0.17, 0, 0.17], 0.34, 0.02, 0.07, 0.09), windows(C.ink, [-0.17, 0, 0.17], 0, 0.02, 0.08, 0.11),
    box(C.stone, 0, 0.46, -0.1, 0.22, 0.16, 0.16), roof(C.clay, 0, 0.62, -0.1, 0.24, 0.12, 0.18, true), [-0.22, 0.22].map((x) => cone(C.wine, x, 0.46, 0, 5, 0.025, 0, 0.14)),
    box(C.ink, 0.02, 0.07, 0.26, 0.22, 0.11, 0.1), box(C.ink, 0.16, 0.12, 0.26, 0.08, 0.09, 0.07), [-0.06, 0.1].flatMap((x) => [0.23, 0.29].map((z) => box(C.ink, x, 0, z, 0.03, 0.08, 0.03))), [0.22, 0.3].map((z) => cone(C.white, 0.18, 0.19, z, 5, 0.014, 0, 0.08, { dx: 0.03 }))],
  // La Concha
  sansebastian: [cone(C.stone, 0, 0, 0, 14, 0.46, 0.46, 0.03, { sz: 0.8 }), cone(C.mid, 0, 0.012, -0.12, 14, 0.36, 0.36, 0.025, { sz: 0.62 }), dome(C.green, 0.05, 0.03, -0.16, 0.12, 0.13), dome(C.leaf, -0.36, 0, -0.2, 0.17, 0.34), box(C.white, -0.36, 0.33, -0.2, 0.04, 0.16, 0.04),
    dome(C.leaf, 0.38, 0, -0.2, 0.15, 0.24), [[-0.2, C.wine], [-0.02, C.sun], [0.16, C.cobalt]].map(([x, c]) => [cone(C.white, x, 0.03, 0.24, 4, 0.008, 0.008, 0.13), cone(c, x, 0.14, 0.24, 8, 0.08, 0, 0.06)])],
  // Guggenheim ja kukkakoira Puppy
  bilbao: [box(C.stone, 0, 0, 0, 0.72, 0.12, 0.36), cone(C.steel, -0.2, 0.1, 0, 5, 0.2, 0.13, 0.36, { rot: 0.4, dx: -0.1, dz: 0.03 }), cone(C.sky, 0.02, 0.1, -0.04, 6, 0.18, 0.1, 0.56, { rot: 0.2, dx: 0.08, dz: -0.04 }), cone(C.steel, 0.24, 0.1, 0.02, 5, 0.17, 0.11, 0.3, { rot: 0.9, dx: 0.14 }),
    cone(C.mid, -0.03, 0.1, 0.14, 5, 0.13, 0.07, 0.3, { rot: 0.1, dx: -0.06, dz: 0.06 }), box(C.leaf, 0.42, 0.05, 0.28, 0.08, 0.1, 0.13), box(C.leaf, 0.42, 0.13, 0.34, 0.07, 0.08, 0.07), [[0.4, 0.25], [0.44, 0.31]].map(([x, z]) => box(C.wine, x, 0.15, z, 0.03, 0.02, 0.03)), box(C.leaf, 0.42, 0, 0.28, 0.07, 0.05, 0.11)],
  // Magdalenan palatsi
  santander: [cone(C.leaf, 0, 0, 0, 12, 0.5, 0.42, 0.06, { sz: 0.8 }), box(C.stone, 0, 0.06, 0, 0.5, 0.26, 0.24), roof(C.ink, 0, 0.32, 0, 0.54, 0.16, 0.28), [-0.26, 0.26].map((x) => [box(C.sand, x, 0.06, 0.03, 0.17, 0.32, 0.26), pyramid(C.ink, x, 0.38, 0.03, 0.22, 0.2)]), box(C.sand, 0.06, 0.06, 0.08, 0.13, 0.52, 0.13), pyramid(C.ink, 0.06, 0.58, 0.08, 0.16, 0.22),
    windows(C.cobalt, [-0.3, -0.22, 0.22, 0.3], 0.14, 0.16, 0.035, 0.07), windows(C.cobalt, [-0.3, -0.22, 0.22, 0.3], 0.26, 0.16, 0.035, 0.07), windows(C.cobalt, [-0.12, -0.04], 0.18, 0.12, 0.035, 0.08)],
  // Santa María del Naranco ja lehmä
  oviedo: [cone(C.leaf, 0, 0, 0, 12, 0.48, 0.4, 0.05), box(C.stone, -0.04, 0.05, -0.06, 0.28, 0.38, 0.44), roof(C.clay, -0.04, 0.43, -0.06, 0.32, 0.13, 0.48, true), windows(C.ink, [-0.12, -0.04, 0.04], 0.26, 0.16, 0.045, 0.11), box(C.ink, -0.04, 0.05, 0.16, 0.08, 0.13, 0.02), [0, 1, 2].map((i) => box(C.sand, 0.14 + i * 0.045, 0.05, -0.02, 0.05, 0.13 - i * 0.045, 0.14)),
    box(C.white, 0.22, 0.09, 0.25, 0.17, 0.09, 0.08), box(C.clay, 0.24, 0.13, 0.25, 0.06, 0.055, 0.085), box(C.clay, 0.33, 0.13, 0.25, 0.06, 0.07, 0.06), [0.16, 0.28].flatMap((x) => [0.23, 0.27].map((z) => box(C.white, x, 0.04, z, 0.02, 0.06, 0.02)))],
  // Katedraali
  santiago: [box(C.stone, 0, 0.06, -0.04, 0.36, 0.44, 0.34), box(C.sand, 0, 0, 0, 0.74, 0.06, 0.5), [-0.25, 0.25].map((x) => [box(C.stone, x, 0.06, 0.1, 0.17, 0.56, 0.17), box(C.sand, x, 0.62, 0.1, 0.13, 0.16, 0.13), cone(C.stone, x, 0.78, 0.1, 8, 0.065, 0.05, 0.1), dome(C.sand, x, 0.88, 0.1, 0.055, 0.08), cone(C.sun, x, 0.95, 0.1, 5, 0.015, 0, 0.1)]),
    box(C.stone, 0, 0.5, 0.12, 0.2, 0.18, 0.06), roof(C.sand, 0, 0.68, 0.12, 0.2, 0.12, 0.06, true), box(C.cobalt, 0, 0.32, 0.14, 0.12, 0.2, 0.02), box(C.ink, 0, 0.06, 0.14, 0.09, 0.16, 0.02), dome(C.sand, 0, 0.5, -0.12, 0.12, 0.16), [0, 1, 2, 3].map((i) => box(C.stone, 0, 0, 0.25 + i * 0.03, 0.3, 0.06 - i * 0.015, 0.04))],
  // Uusi katedraali ja silta
  salamanca: [box(C.stone, 0.06, 0.08, -0.06, 0.6, 0.32, 0.3), roof(C.sand, 0.06, 0.4, -0.06, 0.6, 0.1, 0.3), box(C.sand, -0.26, 0.08, 0, 0.18, 0.6, 0.18), box(C.stone, -0.26, 0.68, 0, 0.2, 0.03, 0.2), cone(C.stone, -0.26, 0.71, 0, 8, 0.075, 0.075, 0.1), dome(C.sand, -0.26, 0.81, 0, 0.08, 0.11), cone(C.ink, -0.26, 0.91, 0, 5, 0.014, 0, 0.14),
    cone(C.stone, 0.2, 0.46, -0.06, 10, 0.12, 0.12, 0.1), dome(C.clay, 0.2, 0.56, -0.06, 0.13, 0.19), windows(C.ink, [-0.06, 0.06, 0.18, 0.3], 0.16, 0.09, 0.05, 0.15), box(C.sand, 0, 0, 0.3, 0.92, 0.1, 0.08), windows(C.cobalt, [-0.36, -0.22, -0.08, 0.06, 0.2, 0.34], 0, 0.34, 0.08, 0.06)],
  // Puerta de Alcalá
  madrid: [box(C.stone, 0, 0, 0, 0.86, 0.4, 0.2), box(C.sand, 0, 0.4, 0, 0.9, 0.04, 0.24), box(C.stone, 0, 0.44, 0, 0.32, 0.14, 0.2), roof(C.sand, 0, 0.58, 0, 0.34, 0.09, 0.22, true), windows(C.ink, [-0.2, 0, 0.2], 0, 0.1, 0.13, 0.28), windows(C.ink, [-0.36, 0.36], 0, 0.1, 0.08, 0.17), [-0.43, -0.3, -0.1, 0.1, 0.3, 0.43].map((x) => cone(C.white, x, 0, 0.12, 6, 0.018, 0.016, 0.4)),
    [-0.28, 0.28].map((x) => cone(C.sand, x, 0.44, 0, 5, 0.04, 0.01, 0.12)), [-0.52, 0.52].map((x) => tree(x, 0.12, 0.24))],
  // Alcázar
  toledo: [cone(C.sand, 0, 0, 0, 9, 0.44, 0.34, 0.16, { rot: 0.2 }), box(C.stone, 0, 0.16, 0, 0.42, 0.3, 0.38), [[-0.21, 0.19], [0.21, 0.19], [-0.21, -0.19], [0.21, -0.19]].map(([x, z]) => [box(C.sand, x, 0.16, z, 0.12, 0.42, 0.12), pyramid(C.ink, x, 0.58, z, 0.14, 0.22)]), windows(C.ink, [-0.1, 0, 0.1], 0.32, 0.19, 0.04, 0.07), windows(C.ink, [-0.1, 0.1], 0.21, 0.19, 0.04, 0.07), box(C.ink, 0, 0.16, 0.19, 0.07, 0.13, 0.02),
    [[-0.3, 0.3], [0.1, 0.38], [0.34, 0.22]].map(([x, z]) => [box(C.rose, x, 0, z, 0.1, 0.1, 0.09), roof(C.clay, x, 0.1, z, 0.11, 0.05, 0.1)])],
  // Roomalainen teatteri ja sitruunapuu
  cartagena: [[0.46, 0.37, 0.28, 0.19].map((r, i) => cone(i % 2 ? C.stone : C.sand, 0, 0, -0.02, 18, r, r, 0.24 - i * 0.065)).flat(), box(C.stone, 0, 0, 0.26, 0.96, 0.05, 0.42), box(C.sand, 0, 0.05, 0.22, 0.72, 0.04, 0.12), [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((x) => cone(C.white, x, 0.09, 0.22, 6, 0.022, 0.019, 0.26)), box(C.white, -0.18, 0.35, 0.22, 0.32, 0.04, 0.07), box(C.white, 0.24, 0.35, 0.22, 0.2, 0.04, 0.07), tree(0.46, 0.4, 0.26, C.green, C.sun)],
  // Alhambra ja Sierra Nevada
  granada: [cone(C.mid, -0.16, 0, -0.34, 6, 0.3, 0, 0.62), cone(C.white, -0.16, 0.41, -0.34, 6, 0.105, 0, 0.22), cone(C.mid, 0.2, 0, -0.34, 6, 0.27, 0, 0.5), cone(C.white, 0.2, 0.34, -0.34, 6, 0.09, 0, 0.17), cone(C.green, 0, 0, 0.06, 12, 0.5, 0.42, 0.08, { sz: 0.7 }), box(C.clay, 0, 0.08, 0.06, 0.74, 0.17, 0.2),
    [[-0.32, 0.3, 0.13], [-0.1, 0.44, 0.19], [0.16, 0.24, 0.15], [0.34, 0.34, 0.13]].map(([x, h, w]) => [box(C.clay, x, 0.08, 0.1, w, h, w), [-1, 0, 1].flatMap((i) => [-1, 1].map((j) => box(C.clay, x + i * w * 0.4, 0.08 + h, 0.1 + j * w * 0.42, w * 0.22, 0.035, w * 0.16))), box(C.ink, x, 0.08 + h * 0.6, 0.1 + w / 2, 0.035, 0.07, 0.02)]), [-0.2, 0.05, 0.26].map((x) => cone(C.green, x, 0.04, 0.3, 6, 0.035, 0, 0.22))],
  // Mezquita: puna-valkoiset kaaret ja kellotorni
  cordoba: [box(C.stone, 0.04, 0, -0.1, 0.76, 0.2, 0.42), [0, 1, 2].map((i) => roof(C.clay, 0.04, 0.2, -0.24 + i * 0.14, 0.76, 0.06, 0.13)), [-0.24, -0.08, 0.08, 0.24, 0.4].map((x) => [box(C.white, x, 0, 0.14, 0.04, 0.16, 0.04), box(C.wine, x, 0.16, 0.14, 0.04, 0.03, 0.045), box(C.white, x, 0.19, 0.14, 0.04, 0.03, 0.045)]), box(C.wine, 0.08, 0.22, 0.14, 0.7, 0.035, 0.05), windows(C.ink, [-0.16, 0, 0.16, 0.32], 0, 0.12, 0.11, 0.16),
    box(C.sand, -0.36, 0, 0.08, 0.17, 0.58, 0.17), box(C.stone, -0.36, 0.58, 0.08, 0.13, 0.17, 0.13), cone(C.sand, -0.36, 0.75, 0.08, 8, 0.05, 0.04, 0.09), dome(C.sun, -0.36, 0.84, 0.08, 0.045, 0.07), tree(0.3, 0.34, 0.2, C.green, C.sun), tree(0.02, 0.36, 0.2, C.green, C.sun)],
  // Akvedukti ja haikarat
  merida: [[-0.42, -0.14, 0.14, 0.42].map((x, k) => [0, 1, 2, 3, 4, 5].slice(0, 6 - (k === 3 ? 2 : 0)).map((i) => box(i % 2 ? C.clay : C.sand, x, i * 0.115, 0, 0.12, 0.115, 0.14))), [-0.28, 0].map((x) => [box(C.clay, x, 0.3, 0, 0.17, 0.045, 0.1), box(C.sand, x, 0.62, 0, 0.17, 0.06, 0.12)]), box(C.clay, 0.28, 0.3, 0, 0.17, 0.045, 0.1),
    [[-0.42, 0.69], [0.14, 0.69], [0.42, 0.46]].map(([x, y]) => [cone(C.sand, x, y, 0, 7, 0.05, 0.075, 0.03), box(C.white, x, y + 0.09, 0, 0.1, 0.05, 0.05), box(C.white, x + 0.05, y + 0.12, 0, 0.025, 0.09, 0.025), box(C.wine, x + 0.1, y + 0.18, 0, 0.09, 0.014, 0.014), box(C.wine, x, y + 0.03, 0, 0.012, 0.07, 0.012)])],
  // Giralda ja appelsiinipuut
  sevilla: [box(C.stone, 0, 0, 0, 0.24, 0.78, 0.24), [0.16, 0.34, 0.52].map((y) => [windows(C.clay, [-0.06, 0.06], y, 0.12, 0.05, 0.12), box(C.clay, 0.12, y, 0, 0.02, 0.12, 0.1)]), box(C.sand, 0, 0.78, 0, 0.27, 0.04, 0.27), box(C.stone, 0, 0.82, 0, 0.19, 0.18, 0.19), windows(C.ink, [-0.05, 0.05], 0.85, 0.095, 0.045, 0.11), box(C.sand, 0, 1, 0, 0.21, 0.03, 0.21), box(C.stone, 0, 1.03, 0, 0.11, 0.12, 0.11), cone(C.sand, 0, 1.15, 0, 8, 0.055, 0.03, 0.08), cone(C.sun, 0, 1.23, 0, 5, 0.022, 0, 0.14),
    box(C.stone, 0.3, 0, -0.08, 0.36, 0.24, 0.26), roof(C.clay, 0.3, 0.24, -0.08, 0.36, 0.09, 0.28), [[-0.28, 0.2], [0.06, 0.32], [0.34, 0.24]].map(([x, z]) => tree(x, z, 0.24, C.green, C.sun))],
  // Katedraalin kultainen kupoli meren rannalla
  cadiz: [box(C.sand, 0, 0, 0.02, 0.84, 0.05, 0.6), box(C.white, 0, 0.05, 0, 0.42, 0.28, 0.34), cone(C.stone, 0, 0.33, -0.02, 12, 0.17, 0.17, 0.13), dome(C.sun, 0, 0.46, -0.02, 0.18, 0.24, 1, 12), cone(C.stone, 0, 0.68, -0.02, 6, 0.03, 0.02, 0.09), [-0.28, 0.28].map((x) => [box(C.white, x, 0.05, 0.12, 0.13, 0.46, 0.13), cone(C.stone, x, 0.51, 0.12, 8, 0.055, 0.055, 0.13), dome(C.stone, x, 0.64, 0.12, 0.06, 0.08)]), box(C.ink, 0, 0.05, 0.17, 0.09, 0.17, 0.02), tree(-0.36, -0.2, 0.32), tree(0.36, -0.2, 0.32)],
  // Teide
  tenerife: [cone(C.leaf, 0, 0, 0, 11, 0.5, 0.42, 0.08, { cap: false }), cone(C.clay, 0, 0.08, 0, 11, 0.42, 0.23, 0.32, { rot: 0.1, cap: false }), cone(C.cobalt, 0, 0.4, 0, 11, 0.23, 0.11, 0.26, { rot: 0.1, cap: false }), cone(C.white, 0, 0.66, 0, 11, 0.11, 0.045, 0.15, { rot: 0.1 }), cone(C.ink, 0, 0.812, 0, 8, 0.028, 0.028, 0.004), [[-0.36, 0.28], [0.3, 0.34], [0.42, 0.12]].map(([x, z]) => tree(x, z, 0.24))],
};

/** Matkalaukku kulkee kartalla mukana. */
export const SUITCASE = [box(C.sun, 0, 0.03, 0, 0.34, 0.24, 0.13), [-0.09, 0.09].map((x) => box(C.wine, x, 0.028, 0, 0.035, 0.245, 0.137)), [-0.055, 0.055].map((x) => box(C.ink, x, 0.27, 0, 0.02, 0.06, 0.03)), box(C.ink, 0, 0.32, 0, 0.13, 0.02, 0.03),
  [-0.15, 0.15].flatMap((x) => [-0.05, 0.05].map((z) => box(C.ink, x, 0, z, 0.03, 0.03, 0.03)))];

/** Purkaa sisäkkäiset listat tahkoiksi. */
export const faces = (part) => (typeof part[0] === 'string' ? [part] : part.flatMap(faces));
