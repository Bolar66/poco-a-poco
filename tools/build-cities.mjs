// Piirtää kaupunkien kuvat: node tools/build-cities.mjs  ->  img/cities/*.svg
// Kuvat rakentuvat toistuvista osista (kaaret, ikkunat, tornit), joten ne on helpompi laskea kuin piirtää käsin.
import { writeFileSync, mkdirSync } from 'node:fs';

const C = {
  ink: '#14224A', cobalt: '#2347A8', mid: '#4F78D1', sky: '#BFD5F5', pale: '#E4EDFB', white: '#FFFFFF',
  sun: '#F5B335', gold: '#D98E1F', olive: '#6C8B3C', leaf: '#3F6B3A', wine: '#A92F45', brick: '#C9583E',
  sand: '#EBD0A0', stone: '#D6B987', shade: '#B8955F', dusk: '#F2C9B0',
};
const n = (x) => Math.round(x * 10) / 10;
const rect = (x, y, w, h, f, r = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}"${r ? ` rx="${r}"` : ''}/>`;
const circ = (x, y, r, f) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}"/>`;
const ell = (x, y, a, b, f) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${f}"/>`;
const path = (d, f, extra = '') => `<path d="${d}" fill="${f}" ${extra}/>`;
const line = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const poly = (pts, f) => `<polygon points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="${f}"/>`;
const arch = (x, y, w, h, f) => path(`M${n(x)} ${n(y + h)}V${n(y + w / 2)}a${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(w)} 0V${n(y + h)}z`, f);
const rep = (k, fn) => Array.from({ length: k }, (_, i) => fn(i)).join('');
const waves = (y, c, k = 5, gap = 16) => rep(k, (r) => line(rep(8, (i) =>
  `${i ? '' : `M${-20 + (r % 2) * 40} ${y + r * gap}`}q20 -9 40 0t40 0`), c, 3));
const sun = (x, y, r = 38) => circ(x, y, r, C.sun);
const cloud = (x, y, s = 1) => `<g fill="${C.white}"><ellipse cx="${x}" cy="${y}" rx="${46 * s}" ry="${13 * s}"/><ellipse cx="${x - 12 * s}" cy="${y - 10 * s}" rx="${22 * s}" ry="${15 * s}"/><ellipse cx="${x + 16 * s}" cy="${y - 7 * s}" rx="${18 * s}" ry="${12 * s}"/></g>`;
const cypress = (x, y, h) => path(`M${x} ${y - h}C${x + h * 0.2} ${y - h * 0.5} ${x + h * 0.17} ${y} ${x} ${y}S${x - h * 0.2} ${y - h * 0.5} ${x} ${y - h}z`, C.leaf);
const palm = (x, y, h) => line(`M${x} ${y}q6 ${-h / 2} 0 ${-h}`, C.shade, 7)
  + [[-44, 14], [-38, -14], [-12, -30], [16, -30], [40, -12], [44, 16]].map(([a, b]) =>
    line(`M${x} ${y - h}q${a * 0.5} ${b - 16} ${a} ${b}`, C.leaf, 8)).join('');

const scene = {
  barcelona() {
    const tower = (x, base, h, w) => path(`M${x - w} ${base}C${x - w} ${base - h * 0.55} ${x - w * 0.35} ${base - h * 0.9} ${x} ${base - h}C${x + w * 0.35} ${base - h * 0.9} ${x + w} ${base - h * 0.55} ${x + w} ${base}z`, C.stone)
      + rep(6, (i) => rect(x - w * 0.42 * (0.45 + i * 0.1), base - h * 0.74 + i * h * 0.095, w * 0.84 * (0.45 + i * 0.1), 6, C.shade, 3))
      + circ(x, base - h - 5, 7, C.sun) + rect(x - 2, base - h - 20, 4, 14, C.sun);
    return rect(0, 0, 600, 400, C.sky) + sun(505, 80, 42) + cloud(110, 80) + cloud(470, 150, 0.7)
      + rep(9, (i) => rect(i * 70 - 10, 292 - ((i * 37) % 30), 62, 130, i % 2 ? C.dusk : C.pale) + rep(6, (k) => rect(i * 70 + (k % 3) * 18, 304 - ((i * 37) % 30) + Math.floor(k / 3) * 24, 8, 13, C.mid)))
      + tower(222, 340, 210, 26) + tower(378, 340, 210, 26) + tower(268, 340, 262, 30) + tower(332, 340, 262, 30)
      + path('M196 350V262L300 196L404 262V350z', C.sand) + poly([[300, 176], [372, 258], [228, 258]], C.stone)
      + circ(300, 246, 21, C.cobalt) + circ(300, 246, 13, C.sun) + circ(300, 246, 6, C.wine)
      + [220, 283, 346].map((x) => arch(x, 288, 34, 62, C.ink)).join('')
      + rect(0, 348, 600, 52, C.olive) + rep(11, (i) => circ(i * 60 + 6, 350, 24, i % 2 ? C.leaf : C.olive)) + rect(0, 366, 600, 34, C.leaf);
  },
  zaragoza() {
    const dome = (x, y, r, a, b) => path(`M${x - r} ${y}a${r} ${r * 1.1} 0 0 1 ${2 * r} 0z`, a)
      + path(`M${x - r * 0.4} ${y}a${r * 0.4} ${r * 1.1} 0 0 1 ${r * 0.8} 0z`, b) + rect(x - r * 0.14, y - r * 1.35, r * 0.28, r * 0.35, C.sand) + circ(x, y - r * 1.4, r * 0.1, C.sun);
    const spire = (x) => rect(x - 17, 130, 34, 150, C.brick) + rect(x - 21, 162, 42, 7, C.sand) + rect(x - 21, 212, 42, 7, C.sand)
      + arch(x - 7, 178, 14, 28, C.ink) + arch(x - 7, 228, 14, 30, C.ink) + rect(x - 12, 104, 24, 28, C.sand) + poly([[x - 14, 106], [x, 58], [x + 14, 106]], C.cobalt) + circ(x, 55, 4, C.sun);
    return rect(0, 0, 600, 400, C.dusk) + sun(300, 74, 40) + cloud(48, 96, 0.8) + cloud(556, 80, 0.8)
      + spire(120) + spire(480) + spire(196) + spire(404)
      + rect(96, 226, 408, 66, C.brick) + rect(96, 226, 408, 8, C.sand) + rep(12, (i) => arch(108 + i * 33, 246, 17, 34, C.ink))
      + [[158, 30], [240, 30], [360, 30], [442, 30]].map(([x, r]) => dome(x, 228, r, C.mid, C.sun)).join('')
      + rect(262, 190, 76, 40, C.sand) + rep(4, (i) => arch(269 + i * 17, 198, 10, 24, C.ink)) + dome(300, 192, 46, C.cobalt, C.sun)
      + rect(0, 290, 600, 110, C.mid) + waves(334, C.sky, 5, 15)
      + path(`M0 286H600V312H0z`, C.stone) + rep(6, (i) => path(`M${i * 104 - 6} 340V318a42 30 0 0 1 84 0V340z`, C.mid)) + rep(7, (i) => rect(i * 104 - 26, 300, 20, 48, C.stone, 3) + poly([[i * 104 - 30, 348], [i * 104 - 2, 348], [i * 104 - 16, 360]], C.shade))
      + rect(0, 280, 600, 9, C.sand);
  },
  sansebastian() {
    return rect(0, 0, 600, 400, C.sky) + sun(300, 96, 36) + cloud(130, 60, 0.8) + cloud(478, 72)
      + path('M0 250V170C50 118 100 104 150 150C184 180 200 214 214 250z', C.leaf) + path('M600 250V140C548 84 484 100 448 158C424 198 410 224 402 250z', C.olive)
      + rect(536, 78, 10, 34, C.stone) + rect(530, 70, 22, 12, C.sand)
      + rect(0, 214, 600, 190, C.mid) + path('M250 226C262 188 284 176 304 180C330 186 344 208 352 226z', C.leaf) + rect(302, 164, 7, 18, C.white)
      + waves(238, C.sky, 4, 15)
      + path('M0 400V268C130 336 470 336 600 268V400z', C.sand) + line('M0 270C130 337 470 337 600 270', C.white, 9)
      + path('M0 400V372C130 420 470 420 600 372V400z', C.stone)
      + [[80, 352, C.wine], [186, 374, C.cobalt], [300, 384, C.sun], [416, 374, C.wine], [522, 350, C.cobalt]].map(([x, y, c]) => rect(x - 2, y - 34, 4, 38, C.white) + path(`M${x - 28} ${y - 30}a28 22 0 0 1 56 0z`, c) + path(`M${x - 9} ${y - 30}a9 22 0 0 1 18 0z`, C.white)).join('')
      + poly([[186, 254], [186, 200], [222, 246]], C.white) + path('M166 256h62l-12 14h-40z', C.wine)
      + poly([[396, 272], [396, 232], [424, 266]], C.white) + path('M380 274h50l-10 11h-32z', C.ink);
  },
  bilbao() {
    return rect(0, 0, 600, 400, C.pale) + cloud(120, 66) + cloud(420, 54, 0.8)
      + path('M0 250C90 170 180 196 260 176S440 130 600 206V300H0z', C.olive) + path('M0 270C120 214 260 236 360 212S520 196 600 232V300H0z', C.leaf)
      + rect(82, 218, 150, 90, C.sand) + rep(5, (i) => rect(82, 232 + i * 16, 150, 2, C.stone))
      + path('M196 308C184 226 214 162 270 152C262 206 280 262 300 308z', C.mid) + path('M252 308C238 214 270 120 344 104C322 176 338 250 366 308z', C.sky)
      + path('M318 308C316 232 346 152 424 134C396 196 404 260 424 308z', C.cobalt) + path('M384 308C390 246 430 194 500 190C470 230 472 274 486 308z', C.mid)
      + path('M150 308C150 262 172 226 214 216C204 252 212 284 222 308z', C.sky) + path('M448 308C462 270 500 246 560 250C536 270 532 290 536 308z', C.sky)
      + line('M344 104C322 176 338 250 366 308', C.white, 4) + line('M424 134C396 196 404 260 424 308', C.white, 4) + line('M270 152C262 206 280 262 300 308', C.white, 4)
      + rect(290, 262, 26, 46, C.ink) + rect(0, 304, 600, 12, C.stone) + rect(0, 316, 600, 84, C.cobalt) + waves(340, C.mid, 4, 17)
      + line('M60 304C62 262 78 244 96 240M130 304C128 262 114 244 96 240M80 304C82 268 88 250 96 240M112 304C110 268 104 250 96 240', C.ink, 4) + ell(96, 234, 13, 11, C.ink);
  },
  santiago() {
    const tower = (x) => rect(x - 32, 150, 64, 170, C.stone) + rect(x - 37, 146, 74, 9, C.sand) + rect(x - 37, 212, 74, 8, C.sand) + arch(x - 11, 164, 22, 42, C.ink) + arch(x - 11, 232, 22, 46, C.ink)
      + rect(x - 24, 104, 48, 44, C.sand) + arch(x - 8, 112, 16, 34, C.ink) + rect(x - 28, 100, 56, 7, C.shade) + path(`M${x - 18} 100a18 24 0 0 1 36 0z`, C.stone) + rect(x - 5, 62, 10, 18, C.sand) + rect(x - 1.5, 42, 3, 20, C.ink) + rect(x - 7, 48, 14, 3, C.ink)
      + [-30, 30].map((d) => rect(x + d - 4, 128, 8, 20, C.shade) + circ(x + d, 126, 5, C.shade)).join('');
    const ridge = rep(7, (i) => { const a = (-60 + i * 20) * Math.PI / 180; return line(`M300 350L${n(300 + 40 * Math.sin(a))} ${n(350 - 40 * Math.cos(a))}`, C.gold, 3); });
    return rect(0, 0, 600, 400, C.sky) + cloud(90, 70, 0.9) + cloud(506, 96, 1)
      + rect(60, 236, 480, 84, C.sand) + rep(12, (i) => (i > 2 && i < 9 ? '' : arch(72 + i * 40, 254, 18, 38, C.mid)))
      + tower(196) + tower(404)
      + rect(228, 184, 144, 136, C.sand) + path('M240 186C250 140 276 128 300 104C324 128 350 140 360 186z', C.stone) + arch(276, 200, 48, 66, C.mid) + arch(287, 146, 26, 34, C.ink) + circ(300, 100, 8, C.sun)
      + arch(250, 274, 28, 46, C.ink) + arch(286, 270, 28, 50, C.ink) + arch(322, 274, 28, 46, C.ink)
      + rect(0, 318, 600, 82, C.shade) + rep(6, (i) => line(`M${i * 120} 400L${300 + (i * 120 - 300) * 0.55} 320`, C.stone, 3)) + line('M0 356H600', C.stone, 3)
      + path('M300 356L262 330C262 306 280 298 300 298S338 306 338 330z', C.sun) + ridge + rect(290, 350, 20, 9, C.sun, 3);
  },
  madrid() {
    const gate = [[148, 46], [206, 58], [276, 58], [346, 58], [416, 46]];
    return rect(0, 0, 600, 400, C.cobalt) + circ(486, 78, 28, C.pale) + circ(474, 72, 26, C.cobalt)
      + [[60, 60], [130, 104], [214, 46], [330, 70], [402, 40], [560, 132], [40, 160], [540, 30]].map(([x, y]) => circ(x, y, 2.6, C.sun)).join('')
      + rep(10, (i) => rect(i * 62 - 8, 208 + ((i * 53) % 46), 56, 130, C.ink) + rep(6, (k) => ((i + k) % 3 ? rect(i * 62 + (k % 3) * 16, 222 + ((i * 53) % 46) + Math.floor(k / 3) * 22, 7, 10, C.sun) : '')))
      + rect(130, 170, 340, 160, C.pale) + rect(122, 160, 356, 14, C.white) + rect(196, 124, 208, 40, C.pale) + path('M190 126H410L300 92z', C.white) + rect(262, 132, 76, 22, C.sky)
      + rect(130, 196, 340, 6, C.sky)
      + gate.map(([x, w], i) => (i === 0 || i === 4 ? rect(x - 8 + 0, 236, 40, 94, C.cobalt) : arch(x, 216, 48, 114, C.cobalt))).join('')
      + [196, 264, 334, 402].map((x) => rect(x - 5, 204, 10, 126, C.white)).join('')
      + [140, 196, 404, 460].map((x) => circ(x, 152, 6, C.white) + rect(x - 4, 154, 8, 10, C.white)).join('')
      + rect(0, 328, 600, 72, C.leaf) + ell(300, 356, 250, 22, C.olive)
      + rep(17, (i) => circ(80 + i * 27.5, 356 + 14 * Math.sin(i * 1.7), 7, [C.wine, C.sun, C.white][i % 3]));
  },
  toledo() {
    const house = (x, y, w, h, i) => rect(x, y, w, h, [C.sand, C.stone, C.dusk][i % 3]) + poly([[x - 4, y], [x + w / 2, y - 13], [x + w + 4, y]], C.brick) + rect(x + w * 0.25, y + 10, 6, 10, C.ink) + rect(x + w * 0.62, y + 10, 6, 10, C.ink);
    return rect(0, 0, 600, 400, C.dusk) + sun(96, 92, 40) + cloud(300, 58, 0.9)
      + path('M0 400V330C70 240 150 204 300 186S540 230 600 320V400z', C.shade)
      + rect(386, 96, 128, 92, C.stone) + [380, 494].map((x) => rect(x, 74, 28, 114, C.sand) + poly([[x - 3, 76], [x + 14, 34], [x + 31, 76]], C.ink) + rect(x + 10, 92, 8, 14, C.ink)).join('') + rep(4, (i) => rect(420 + i * 19, 112, 9, 15, C.ink) + rect(420 + i * 19, 146, 9, 15, C.ink))
      + rect(196, 82, 30, 116, C.stone) + poly([[193, 84], [211, 18], [229, 84]], C.cobalt) + arch(204, 98, 14, 30, C.ink) + rect(226, 142, 86, 52, C.sand) + circ(270, 164, 12, C.cobalt)
      + rep(9, (i) => house(92 + i * 48, 204 + Math.abs(i - 4) * 11, 40, 48, i)) + rep(8, (i) => house(70 + i * 60, 252 + Math.abs(i - 3.5) * 12, 48, 50, i + 1))
      + rep(6, (i) => cypress(54 + i * 100, 322 + Math.abs(i - 2.5) * 10, 46))
      + path('M0 400V352C120 316 210 350 300 350S480 316 600 352V400z', C.mid) + waves(368, C.sky, 3, 14)
      + rect(196, 316, 208, 15, C.sand) + path('M196 331H404V376H382C382 340 336 332 300 332S218 340 218 376H196z', C.stone);
  },
  valencia() {
    return rect(0, 0, 600, 400, C.sky) + sun(92, 82, 40) + cloud(300, 62, 0.9) + cloud(530, 100, 0.7)
      + rect(0, 262, 600, 138, C.mid)
      + path('M330 262C330 120 420 60 560 52C500 96 480 170 486 262z', C.white) + path('M362 262C364 158 420 92 520 66C460 116 440 180 446 262z', C.cobalt) + rep(6, (i) => line(`M${372 + i * 15} 262C${374 + i * 14} ${190 - i * 6} ${404 + i * 12} ${132 - i * 7} ${448 + i * 12} ${100 - i * 5}`, C.white, 3))
      + path('M54 262C70 160 250 160 290 262z', C.white) + path('M84 262C104 186 236 186 260 262z', C.cobalt) + ell(172, 262, 48, 40, C.white) + ell(172, 262, 24, 22, C.ink)
      + rep(9, (i) => line(`M${92 + i * 20} 262V${n(262 - 66 * Math.sin(Math.PI * (i + 0.8) / 9.6))}`, C.white, 3))
      + rect(0, 256, 600, 12, C.pale)
      + `<g opacity=".45" transform="matrix(1 0 0 -.45 0 385)">${path('M54 262C70 160 250 160 290 262z', C.white)}${path('M330 262C330 120 420 60 560 52C500 96 480 170 486 262z', C.white)}</g>`
      + waves(300, C.sky, 5, 20) + palm(312, 262, 74) + rect(0, 384, 600, 16, C.pale);
  },
  granada() {
    const merlons = (x, y, w, c) => rep(Math.floor(w / 16), (i) => rect(x + i * 16 + 2, y - 9, 9, 10, c));
    const tower = (x, y, w, h, c) => rect(x, y, w, h, c) + merlons(x, y, w, c) + rep(Math.max(1, Math.floor(w / 34)), (i) => arch(x + 12 + i * 30, y + 18, 12, 24, C.ink));
    return rect(0, 0, 600, 400, C.sky) + sun(522, 66, 34)
      + poly([[0, 230], [90, 120], [160, 168], [262, 62], [352, 150], [432, 88], [540, 176], [600, 140], [600, 280], [0, 280]], C.mid)
      + poly([[90, 120], [62, 154], [84, 146], [98, 158], [120, 141]], C.white) + poly([[262, 62], [206, 120], [236, 112], [256, 130], [282, 108], [308, 118], [318, 116]], C.white) + poly([[432, 88], [392, 122], [420, 116], [440, 128], [470, 120]], C.white)
      + path('M0 400V276C130 240 420 236 600 272V400z', C.leaf)
      + rect(120, 204, 380, 70, C.brick) + merlons(120, 204, 380, C.brick)
      + tower(96, 160, 72, 120, C.stone) + tower(226, 180, 98, 98, C.sand) + tower(372, 142, 66, 136, C.brick) + tower(470, 184, 62, 94, C.stone)
      + rep(4, (i) => arch(236 + i * 21, 232, 14, 34, C.ink)) + rep(7, (i) => (i < 2 || i > 4 ? arch(180 + i * 42, 224, 12, 24, C.ink) : ''))
      + rep(13, (i) => cypress(18 + i * 47, 318 + ((i * 29) % 24), 58 + ((i * 17) % 24)))
      + path('M0 400V350C160 312 440 312 600 350V400z', C.olive)
      + [[78, 360], [520, 356]].map(([x, y]) => circ(x, y, 21, C.wine) + poly([[x - 9, y - 18], [x - 12, y - 32], [x - 3, y - 25], [x, y - 34], [x + 3, y - 25], [x + 12, y - 32], [x + 9, y - 18]], C.wine) + [[-7, -2], [1, -6], [7, 2], [-2, 6]].map(([a, b]) => circ(x + a, y + b, 3.4, C.dusk)).join('')).join('');
  },
  cordoba() {
    const col = (x, base, s, r1, r2) => rect(x - 7 * s, base - 128 * s, 14 * s, 128 * s, C.mid) + rect(x - 12 * s, base - 138 * s, 24 * s, 13 * s, C.sun) + rect(x - 11 * s, base - 7 * s, 22 * s, 8 * s, C.pale);
    const banded = (cx, cy, r, w) => rep(13, (i) => {
      const a0 = Math.PI + (i * Math.PI) / 13; const a1 = Math.PI + ((i + 1) * Math.PI) / 13;
      const p = (a, q) => `${n(cx + q * Math.cos(a))} ${n(cy + q * Math.sin(a))}`;
      return path(`M${p(a0, r)}A${r} ${r} 0 0 1 ${p(a1, r)}L${p(a1, r - w)}A${r - w} ${r - w} 0 0 0 ${p(a0, r - w)}z`, i % 2 ? C.pale : C.wine);
    });
    const row = (base, s, gap, x0, k) => rep(k, (i) => banded(x0 + gap * (i + 0.5), base - 138 * s, gap / 2 + 4 * s, 22 * s) + banded(x0 + gap * (i + 0.5), base - 198 * s, gap / 2 + 4 * s, 20 * s))
      + rep(k + 1, (i) => rect(x0 + gap * i - 8 * s, base - 200 * s, 16 * s, 64 * s, C.sand) + col(x0 + gap * i, base, s));
    return rect(0, 0, 600, 400, C.ink) + rect(0, 0, 600, 300, '#1B2F66') + ell(300, 214, 190, 120, '#2B4588')
      + `<g opacity=".55">${row(286, 0.62, 86, 42, 6)}</g>` + rect(0, 284, 600, 116, C.shade) + rep(9, (i) => line(`M${i * 75} 400L${300 + (i * 75 - 300) * 0.5} 286`, C.stone, 3)) + line('M0 318H600M0 356H600', C.stone, 3)
      + row(372, 1.18, 200, 0, 3);
  },
  sevilla() {
    const orange = (x, y, r) => rect(x - 5, y, 10, 70, C.shade) + circ(x, y - 12, r, C.leaf) + circ(x - r * 0.6, y + 4, r * 0.7, C.leaf) + circ(x + r * 0.6, y + 4, r * 0.7, C.olive)
      + [[-0.6, 0], [0.1, -0.6], [0.6, 0.1], [-0.1, 0.2], [-0.9, 0.3], [0.45, -0.4]].map(([a, b]) => circ(x + a * r, y - 6 + b * r, 6, C.sun)).join('');
    return rect(0, 0, 600, 400, C.dusk) + sun(470, 104, 48) + cloud(110, 74, 0.8)
      + rep(6, (i) => rect(i * 104 - 14, 232 + ((i * 41) % 34), 96, 130, [C.white, C.sand, C.pale][i % 3]) + rect(i * 104 - 18, 226 + ((i * 41) % 34), 104, 8, C.brick) + arch(i * 104 + 6, 256 + ((i * 41) % 34), 18, 34, C.cobalt) + arch(i * 104 + 44, 256 + ((i * 41) % 34), 18, 34, C.cobalt))
      + rect(248, 128, 104, 232, C.stone) + rect(240, 122, 120, 10, C.sand) + rect(240, 208, 120, 7, C.sand)
      + rep(3, (i) => arch(260 + i * 30, 140, 20, 60, C.shade)) + arch(286, 226, 28, 50, C.ink) + rect(258, 226, 18, 92, C.shade) + rect(324, 226, 18, 92, C.shade) + rect(286, 290, 28, 30, C.ink)
      + rect(258, 84, 84, 40, C.sand) + rep(4, (i) => arch(265 + i * 19, 92, 12, 30, C.ink)) + rect(272, 56, 56, 30, C.stone) + rep(3, (i) => arch(278 + i * 17, 62, 10, 22, C.ink)) + path('M282 57a18 20 0 0 1 36 0z', C.cobalt) + rect(298, 16, 4, 24, C.ink) + path('M302 18l16 7-16 7z', C.sun)
      + rect(0, 350, 600, 50, C.sand) + rep(10, (i) => poly([[i * 62 - 10, 375], [i * 62 + 21, 356], [i * 62 + 52, 375], [i * 62 + 21, 394]], i % 2 ? C.stone : C.mid))
      + orange(78, 296, 40) + orange(190, 312, 32) + orange(420, 310, 34) + orange(530, 294, 42);
  },
  cadiz() {
    return rect(0, 0, 600, 400, C.dusk) + rect(0, 170, 600, 70, '#F6D2A0') + rect(0, 200, 600, 40, C.sun) + circ(438, 176, 46, C.white)
      + rect(0, 232, 600, 168, C.cobalt) + rep(6, (i) => rect(438 - 46 + i * 6, 242 + i * 14, 92 - i * 12, 5, C.sun, 2))
      + path('M0 252V206H60V188H104V204H150V178H204V206H262V222H318V252z', C.white) + rep(9, (i) => rect(12 + i * 33, 218, 9, 16, C.mid))
      + rect(118, 150, 88, 56, C.sand) + path('M114 152a48 56 0 0 1 96 0z', C.sun) + path('M146 152a16 56 0 0 1 32 0z', C.gold) + rect(154, 78, 16, 20, C.sand) + rect(160, 58, 4, 20, C.ink)
      + [92, 232].map((x) => rect(x - 13, 122, 26, 92, C.pale) + arch(x - 5, 136, 10, 24, C.ink) + path(`M${x - 13} 122a13 18 0 0 1 26 0z`, C.stone) + rect(x - 1.5, 92, 3, 14, C.ink)).join('')
      + rect(0, 248, 330, 16, C.stone) + path('M0 264H330C316 280 300 288 270 290H0z', C.shade)
      + waves(290, C.mid, 7, 16)
      + path('M392 318h104l-20 26h-66z', C.wine) + rect(440, 236, 5, 84, C.ink) + path('M448 238C486 256 496 288 494 312H448z', C.white) + path('M436 246C412 270 404 292 402 312H436z', C.pale)
      + [[300, 90], [334, 112], [264, 124]].map(([x, y]) => line(`M${x - 13} ${y}q7 -9 13 0q6 -9 13 0`, C.ink, 3)).join('');
  },
  palma() {
    const pin = (x, y, h) => rect(x - 7, y - h, 14, h, C.stone) + poly([[x - 9, y - h], [x, y - h - 26], [x + 9, y - h]], C.shade);
    return rect(0, 0, 600, 400, C.sky) + sun(96, 84, 40) + cloud(250, 60, 0.8) + cloud(520, 84, 0.9)
      + path('M0 262C80 214 160 226 240 244H600V290H0z', C.olive)
      + rect(150, 142, 330, 142, C.sand) + poly([[204, 144], [315, 84], [426, 144]], C.stone)
      + rep(9, (i) => (i === 4 ? '' : rect(158 + i * 37, 150, 14, 134, C.stone))) + rep(8, (i) => (i > 2 && i < 5 ? '' : arch(177 + i * 37, 190, 13, 62, C.ink)))
      + [158, 195, 232, 398, 435, 472].map((x) => pin(x, 152, 26)).join('') + pin(204, 150, 62) + pin(426, 150, 62) + arch(296, 226, 38, 58, C.ink) + circ(315, 172, 34, C.stone) + circ(315, 172, 27, C.cobalt) + rep(8, (i) => { const a = (i * Math.PI) / 4; return circ(315 + 16 * Math.cos(a), 172 + 16 * Math.sin(a), 5.5, [C.sun, C.wine][i % 2]); }) + circ(315, 172, 6, C.white)
      + rect(0, 282, 600, 22, C.shade) + rep(20, (i) => rect(i * 31, 282, 2, 22, C.stone)) + rect(0, 302, 600, 98, C.mid) + waves(322, C.sky, 5, 17)
      + palm(66, 284, 92) + palm(540, 284, 78)
      + path('M418 366h112l-18 24h-78z', C.white) + rect(470, 296, 4, 70, C.ink) + path('M478 300C510 316 520 340 518 360H478z', C.wine);
  },
  logrono() {
    const vines = (y, s, c) => rep(9, (i) => path(`M${n(i * 74 * s - 20)} ${y}q${n(22 * s)} ${n(-34 * s)} ${n(44 * s)} 0z`, c) + rect(i * 74 * s - 1, y - 2, 4 * s, 13 * s, C.shade));
    return rect(0, 0, 600, 400, C.dusk) + sun(470, 92, 44) + cloud(150, 66, 0.9)
      + path('M0 214C90 150 170 176 250 150S430 176 600 132V300H0z', C.mid) + path('M0 238C140 200 300 214 420 196S560 204 600 190V320H0z', C.olive)
      + rect(204, 176, 120, 82, C.sand) + poly([[196, 178], [264, 150], [332, 178]], C.brick) + rep(3, (i) => arch(218 + i * 34, 200, 16, 30, C.ink))
      + [176, 330].map((x) => rect(x, 110, 34, 148, C.stone) + rect(x - 4, 140, 42, 6, C.sand) + arch(x + 11, 154, 12, 28, C.ink) + path(`M${x - 2} 112a19 24 0 0 1 38 0z`, C.shade) + rect(x + 15, 66, 4, 24, C.ink)).join('')
      + rep(5, (i) => rect(376 + i * 44, 218 + ((i * 13) % 12), 38, 44, [C.sand, C.white, C.dusk][i % 3]) + poly([[372 + i * 44, 219 + ((i * 13) % 12)], [395 + i * 44, 206 + ((i * 13) % 12)], [418 + i * 44, 219 + ((i * 13) % 12)]], C.brick))
      + rect(0, 256, 600, 144, C.leaf) + vines(286, 0.7, C.olive) + vines(318, 0.95, C.olive) + vines(360, 1.25, C.olive)
      + [[118, 324], [462, 320]].map(([x, y]) => path(`M${x - 6} ${y - 46}q10 -16 34 -14q-6 20 -34 14z`, C.olive) + rep(4, (r) => rep(4 - r, (i) => circ(x - 24 + i * 16 + r * 8, y - 26 + r * 14, 9.5, (i + r) % 2 ? C.wine : '#7E2340'))) + line(`M${x} ${y - 34}v-16`, C.shade, 4)).join('');
  },
  pamplona() {
    const floor = (y, i) => rep(4, (k) => rect(168 + k * 70, y, 38, 40, C.ink) + rect(172 + k * 70, y + 4, 14, 36, C.sky) + rect(188 + k * 70, y + 4, 14, 36, C.sky) + rect(160 + k * 70, y + 34, 54, 5, C.sun) + rep(7, (j) => rect(162 + k * 70 + j * 7.6, y + 20, 2, 15, C.sun)));
    const flag = (x0, y0, x1, y1, s) => line(`M${x0} ${y0}Q${(x0 + x1) / 2} ${y0 + s} ${x1} ${y1}`, C.white, 2) + rep(7, (i) => { const t = (i + 0.5) / 7; const x = x0 + (x1 - x0) * t; const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (y0 + s) + t * t * y1; return poly([[x - 11, y], [x + 11, y], [x, y + 22]], [C.wine, C.white, C.sun][i % 3]); });
    return rect(0, 0, 600, 400, C.sky) + cloud(76, 60, 0.7) + cloud(536, 70, 0.7)
      + rep(2, (i) => rect(i * 460 - 10, 152, 150, 210, [C.brick, C.dusk][i]) + rep(9, (k) => arch(8 + i * 460 + (k % 3) * 40, 172 + Math.floor(k / 3) * 58, 20, 36, C.ink)))
      + rect(142, 118, 316, 244, C.sand) + rect(134, 108, 332, 12, C.stone) + rect(142, 194, 316, 7, C.stone) + rect(142, 268, 316, 7, C.stone)
      + path('M230 110C232 72 262 70 270 44H330C338 70 368 72 370 110z', C.stone) + circ(300, 82, 18, C.white) + line('M300 82V70M300 82L308 86', C.ink, 3) + rect(288, 26, 24, 20, C.sand) + poly([[284, 28], [300, 6], [316, 28]], C.cobalt)
      + rep(5, (i) => circ(152 + i * 74, 103, 6, C.sun)) + floor(136) + floor(210)
      + [178, 283, 388].map((x) => arch(x, 292, 34, 70, C.ink)).join('') + rect(0, 356, 600, 44, C.stone)
      + flag(0, 132, 150, 122, 44) + flag(450, 122, 600, 132, 44)
      + rep(15, (i) => { const x = 18 + i * 40; const y = 372 + ((i * 23) % 14); return path(`M${x - 13} 400V${y}a13 13 0 0 1 26 0V400z`, C.white) + circ(x, y - 18, 9, [C.dusk, C.sand, C.shade][i % 3]) + path(`M${x - 10} ${y - 8}h20l-10 13z`, C.wine); });
  },
  santander() {
    const gable = (x, y, w, h) => rect(x, y, w, h, C.stone) + poly([[x - 5, y + 2], [x + w / 2, y - 34], [x + w + 5, y + 2]], C.ink) + rep(Math.floor(w / 26), (i) => rect(x + 9 + i * 26, y + 14, 11, 18, C.sky) + rect(x + 9 + i * 26, y + 48, 11, 20, C.sky));
    return rect(0, 0, 600, 400, C.pale) + cloud(120, 62) + cloud(330, 44, 0.8) + cloud(520, 84, 0.9)
      + rect(0, 214, 600, 190, C.mid) + waves(240, C.sky, 3, 14)
      + path('M0 400V300C60 226 170 196 300 196S520 214 560 262C580 300 574 350 566 400z', C.leaf) + path('M0 400V330C90 262 220 246 330 252S520 286 548 330L560 400z', C.olive)
      + gable(170, 142, 82, 84) + rect(246, 158, 122, 68, C.stone) + path('M242 160H372L356 138H258z', C.ink) + rep(4, (i) => rect(257 + i * 28, 172, 12, 18, C.sky) + rect(257 + i * 28, 202, 12, 24, C.sky)) + gable(362, 142, 82, 84)
      + rect(288, 104, 40, 122, C.sand) + poly([[282, 106], [308, 62], [334, 106]], C.ink) + arch(301, 118, 14, 26, C.sky) + arch(298, 192, 20, 34, C.ink)
      + rep(5, (i) => circ(150 - i * 24, 250 + i * 9, 15, i % 2 ? C.leaf : '#2F5232')) + rep(4, (i) => circ(470 + i * 22, 240 + i * 9, 14, i % 2 ? C.leaf : '#2F5232'))
      + path('M0 400V372C160 348 330 356 460 400z', C.sand)
      + [[80, 130], [116, 148], [500, 140]].map(([x, y]) => line(`M${x - 13} ${y}q7 -9 13 0q6 -9 13 0`, C.ink, 3)).join('');
  },
  oviedo() {
    const cow = (x, y, s, f = 1) => `<g transform="translate(${x} ${y}) scale(${s * f} ${s})">${rect(-30, -34, 58, 28, C.white, 10) + ell(-8, -24, 13, 9, C.brick) + ell(16, -16, 8, 6, C.brick) + rect(-26, -10, 7, 20, C.white) + rect(-12, -10, 7, 20, C.white) + rect(8, -10, 7, 20, C.white) + rect(20, -10, 7, 20, C.white) + rect(24, -46, 22, 20, C.brick, 7) + rect(38, -38, 14, 12, C.dusk, 5) + line('M28 -46q-3 -9 -9 -9M42 -46q3 -9 9 -9', C.sand, 3) + circ(37, -39, 2, C.ink)}</g>`;
    return rect(0, 0, 600, 400, C.sky) + sun(500, 70, 34) + cloud(96, 66, 0.9)
      + poly([[0, 236], [70, 130], [130, 178], [226, 70], [312, 168], [380, 108], [470, 196], [540, 140], [600, 200], [600, 300], [0, 300]], C.mid)
      + poly([[226, 70], [184, 118], [208, 112], [224, 130], [246, 110], [264, 114]], C.white) + poly([[70, 130], [48, 164], [68, 156], [86, 162], [94, 149]], C.white) + poly([[380, 108], [350, 134], [374, 132], [390, 142], [406, 134]], C.white)
      + path('M0 400V254C120 212 260 236 360 218S520 204 600 236V400z', C.leaf) + path('M0 400V318C140 280 330 296 600 270V400z', C.olive)
      + rect(214, 178, 172, 116, C.sand) + poly([[204, 180], [300, 138], [396, 180]], C.brick) + rep(4, (i) => rect(222 + i * 50, 186, 9, 108, C.stone))
      + [240, 289, 338].map((x, i) => arch(x, i === 1 ? 194 : 200, 24, i === 1 ? 40 : 34, C.ink)).join('') + [246, 256, 295, 305, 344, 354].map((x) => rect(x, 206, 2.500, 28, C.sand)).join('') + rect(222, 240, 160, 6, C.stone) + arch(284, 254, 34, 40, C.ink) + arch(240, 260, 18, 34, C.shade) + arch(344, 260, 18, 34, C.shade)
      + rep(4, (i) => rect(300 - 26 - i * 5, 294 + i * 6, 52 + i * 10, 6, i % 2 ? C.stone : C.sand))
      + [[60, 262], [112, 252], [500, 248], [556, 256]].map(([x, y]) => circ(x, y, 24, '#2F5232') + rect(x - 3, y + 16, 6, 20, C.shade)).join('')
      + cow(112, 356, 1.15) + cow(486, 348, 1, -1) + cow(236, 372, 0.8, -1);
  },
  salamanca() {
    return rect(0, 0, 600, 400, C.sky) + sun(94, 78, 36) + cloud(214, 58, 0.8) + cloud(540, 62, 0.7)
      + rect(0, 236, 600, 70, C.stone) + rep(12, (i) => rect(i * 52 - 6, 214 + ((i * 31) % 26), 46, 90, [C.sand, C.dusk, C.stone][i % 3]) + poly([[i * 52 - 10, 215 + ((i * 31) % 26)], [i * 52 + 17, 202 + ((i * 31) % 26)], [i * 52 + 44, 215 + ((i * 31) % 26)]], C.brick) + arch(i * 52 + 4, 236 + ((i * 31) % 26), 9, 18, C.ink) + arch(i * 52 + 22, 236 + ((i * 31) % 26), 9, 18, C.ink))
      + rect(214, 146, 220, 146, C.sand) + rep(6, (i) => arch(228 + i * 34, 170, 15, 44, C.ink)) + rect(214, 146, 220, 8, C.stone) + rep(7, (i) => poly([[214 + i * 34, 148], [222 + i * 34, 118], [230 + i * 34, 148]], C.stone))
      + rect(366, 116, 66, 40, C.stone) + rep(4, (i) => arch(371 + i * 15, 122, 9, 28, C.ink)) + path('M362 118C362 74 382 56 399 50C416 56 436 74 436 118z', C.shade) + rep(3, (i) => line(`M${382 + i * 17} 116C${383 + i * 16} 84 ${391 + i * 8} 62 399 54`, C.stone, 3)) + rect(396, 28, 6, 24, C.ink)
      + rect(232, 78, 60, 214, C.stone) + rect(226, 146, 72, 8, C.sand) + rect(226, 86, 72, 7, C.sand) + arch(242, 102, 14, 38, C.ink) + arch(268, 102, 14, 38, C.ink) + path('M234 80a28 30 0 0 1 56 0z', C.shade) + rect(255, 30, 14, 24, C.sand) + rect(260, 10, 4, 22, C.ink)
      + rect(0, 300, 600, 100, C.mid) + waves(334, C.sky, 5, 15) + path('M0 292H600V306H0z', C.leaf)
      + rect(0, 288, 600, 16, C.sand) + rep(8, (i) => path(`M${i * 78 - 20} 352V328a31 26 0 0 1 62 0V352z`, C.mid)) + path('M0 304H600V330H0z', C.stone) + rep(8, (i) => path(`M${i * 78 - 20} 352V334a31 28 0 0 1 62 0V352z`, C.mid) + rect(i * 78 + 42, 304, 16, 50, C.stone));
  },
  cartagena() {
    const tier = (r, c) => path(`M${300 - r * 1.5} 318A${r * 1.5} ${r} 0 0 1 ${300 + r * 1.5} 318z`, c);
    const lemon = (x, y, s = 1) => ell(x, y, 17 * s, 13 * s, C.sun) + ell(x + 16 * s, y, 5 * s, 4 * s, C.sun) + ell(x - 5 * s, y - 4 * s, 5 * s, 3 * s, '#F9D27E');
    return rect(0, 0, 600, 400, C.sky) + sun(300, 66, 36) + cloud(110, 72, 0.9) + cloud(496, 88, 0.8)
      + path('M0 210C70 140 130 160 190 186S330 150 430 176S560 130 600 160V330H0z', C.olive) + rect(74, 128, 66, 40, C.stone) + rep(4, (i) => rect(74 + i * 18, 120, 10, 10, C.stone)) + rect(468, 118, 5, 34, C.ink) + path('M473 118l30 10-30 10z', C.wine)
      + tier(172, C.shade) + rep(7, (i) => tier(164 - i * 16, i % 2 ? C.sand : C.stone))
      + rep(5, (i) => { const a = Math.PI * (0.14 + i * 0.18); return line(`M${n(300 - 72 * Math.cos(a))} ${n(318 - 48 * Math.sin(a))}L${n(300 - 246 * Math.cos(a))} ${n(318 - 164 * Math.sin(a))}`, C.shade, 4); }) + path('M222 318A78 52 0 0 1 378 318z', C.dusk)
      + rect(0, 316, 600, 84, C.sand) + rect(130, 330, 340, 12, C.stone) + rep(7, (i) => rect(146 + i * 50, 252, 13, 80, C.white) + rect(141 + i * 50, 244, 23, 10, C.pale) + rect(141 + i * 50, 326, 23, 7, C.pale)) + rect(138, 234, 130, 12, C.pale) + rect(388, 234, 76, 12, C.pale)
      + [[40, 330], [560, 326]].map(([x, y]) => rect(x - 5, y, 10, 50, C.shade) + circ(x, y - 24, 40, C.leaf) + circ(x - 24, y, 24, C.leaf) + circ(x + 24, y, 24, C.olive) + lemon(x - 18, y - 30, 0.6) + lemon(x + 14, y - 14, 0.6) + lemon(x - 4, y + 4, 0.6)).join('')
      + lemon(238, 376) + lemon(280, 384, 1.1) + lemon(326, 376) + path('M250 366q10 -12 22 -8q-6 12 -22 8z', C.leaf);
  },
  merida() {
    const stork = (x, y, f = 1) => `<g transform="translate(${x} ${y}) scale(${f} 1)">${line('M-3 0V22M4 0V22', C.wine, 2.5) + ell(0, -6, 17, 9, C.white) + path('M-17 -8L-28 -2L-8 1z', C.ink) + line('M12 -10C20 -18 14 -26 20 -32', C.white, 5) + circ(21, -33, 5, C.white) + line('M25 -33L42 -29', C.wine, 3)}</g>`;
    const pier = (x, top) => rect(x - 17, top, 34, 336 - top, C.stone) + rep(Math.floor((336 - top) / 34), (i) => rect(x - 17, top + 16 + i * 34, 34, 8, C.brick));
    const nest = (x, y) => ell(x, y, 26, 8, C.shade) + line(`M${x - 28} ${y - 2}l18 6M${x + 28} ${y - 3}l-20 7M${x - 12} ${y - 6}l22 9`, C.gold, 2);
    const span = (x, y) => path(`M${x} ${y + 34}V${y + 4}H${x + 76}V${y + 34}a38 34 0 0 0 -76 0z`, C.brick);
    return rect(0, 0, 600, 400, C.dusk) + rect(0, 210, 600, 60, '#F6D2A0') + sun(470, 196, 46) + cloud(520, 62, 0.8)
      + path('M0 270C160 236 300 262 420 248S560 252 600 244V340H0z', C.olive)
      + [92, 202, 312, 422].map((x, i) => pier(x, [106, 82, 82, 130][i])).join('') + [[109, 104], [219, 104], [329, 146]].map(([x, y]) => span(x, y)).join('') + [[109, 196], [219, 196], [329, 226]].map(([x, y]) => span(x, y)).join('')
      + pier(532, 176)
      + nest(92, 102) + stork(90, 74) + nest(202, 78) + stork(196, 50, -1) + nest(312, 78) + stork(306, 50) + stork(330, 52, -1) + nest(532, 172) + stork(530, 144, -1)
      + rect(0, 330, 600, 70, C.leaf) + rep(13, (i) => circ(i * 50 + 4, 334, 20, i % 2 ? C.leaf : '#2F5232')) + path('M0 400V372C160 350 440 350 600 372V400z', C.mid) + waves(376, C.sky, 2, 12);
  },
  tenerife() {
    const cone = (x, y, s) => path(`M${x - 8 * s} ${y}C${x - 6 * s} ${y - 60 * s} ${x - 2 * s} ${y - 120 * s} ${x} ${y - 138 * s}C${x + 2 * s} ${y - 120 * s} ${x + 6 * s} ${y - 60 * s} ${x + 8 * s} ${y}z`, C.wine) + rep(9, (i) => circ(x + (i % 2 ? 5 : -5) * s * (1 - i / 14), y - (14 + i * 12) * s, 3.4 * s, C.dusk)) + rep(5, (i) => line(`M${x} ${y}q${n((-22 + i * 11) * s)} ${n(-14 * s)} ${n((-34 + i * 17) * s)} ${n(-4 * s)}`, C.olive, 4 * s));
    return rect(0, 0, 600, 400, C.sky) + sun(486, 78, 42) + cloud(120, 70, 0.8)
      + path('M0 300L120 226L200 190L268 104L292 84H322L350 104L430 188L520 224L600 262V400H0z', C.cobalt) + path('M268 104L292 84H322L350 104L376 132L352 124L338 142L318 122L300 146L284 126L246 132z', C.white) + path('M292 84a15 5 0 0 0 30 0z', C.pale)
      + path('M430 188L350 104L322 84L336 128L380 196L420 270H600V262L520 224z', C.ink, 'opacity=".22"')
      + rep(8, (i) => ell(i * 86 - 6, 262 + ((i * 17) % 14), 66, 20, C.white)) + rect(0, 262, 600, 54, C.white) + rep(8, (i) => ell(i * 86 + 30, 292, 60, 13, C.pale))
      + path('M0 400V312C110 282 250 304 340 298S520 288 600 310V400z', C.brick) + path('M0 400V350C170 322 380 340 600 336V400z', C.gold)
      + rep(6, (i) => path(`M${i * 112 + 12} ${352 + ((i * 19) % 20)}q18 -22 40 0z`, C.shade))
      + cone(98, 376, 1) + cone(520, 380, 1.12) + cone(196, 360, 0.62) + cone(416, 356, 0.56);
  },
};

mkdirSync('img/cities', { recursive: true });
for (const [id, draw] of Object.entries(scene)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400"><clipPath id="c"><path d="M0 0H600V400H0z"/></clipPath><g clip-path="url(#c)">${draw()}</g></svg>\n`;
  writeFileSync(`img/cities/${id}.svg`, svg);
  console.log(id, svg.length);
}
