// Espanjan 3D-kartta: WebGL 2 ilman kirjastoja. Alueet ovat polttamatonta savea, ja jokainen harjoitus
// lasittaa niihin laattoja. Karttaa siirretään, lähennetään ja käännetään sormin, ja kaupunki valitaan napauttamalla.
// Kuva piirretään vain, kun jokin muuttuu, joten paikallaan oleva kartta ei kuluta akkua.

import { h } from './dom.js';
import { CITIES } from './data/cities.js';
import { INSET, POINTS, REGIONS } from './data/spain.js';
import { rings, polygons, triangulate, inside } from './geometry.js';
import { LANDMARKS, SUITCASE, faces } from './landmarks.js';
import { regionMotif } from './tile.js';

/* ---------- Mitat ---------- */

const U = 100; // karttayksikköä yhtä 3D-yksikköä kohti
const CELL = 40; // laatan sivu karttayksikköinä
const GRID = 26; // laattaruudukon sivu
const TEX = 256;
const HEIGHT = 0.14;
const RAISED = 0.24;
const SEA = [23, 53, 143];
const REGION_IDS = Object.keys(REGIONS);
const at = (id) => [(POINTS[id][0] - 500) / U, (POINTS[id][1] - 484) / U];
const PLACE = CITIES.map((c) => at(c.id));
const SIZE = CITIES.map((c) => (c.region === 'canarias' ? 0.42 : 0.48));
const TALL = CITIES.map((c) => Math.max(...faces(LANDMARKS[c.id]).flatMap((f) => f.slice(1).map((p) => p[1]))));

// Uniform-taulukon paikat: alueet, kaupungit, reitin osuudet, matkalaukku ja valintarengas.
const O = { city: REGION_IDS.length, leg: REGION_IDS.length + CITIES.length };
O.bag = O.leg + CITIES.length;
O.ring = O.bag + 1;
O.count = O.ring + 1;
const KIND = { top: 0, wall: 1, seam: 2, city: 3, bead: 4, bag: 5, ring: 6, sea: 7, inset: 8 };

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Laatat: kunkin kaupungin osuus alueestaan ---------- */

const outlines = Object.fromEntries(REGION_IDS.map((id) => [id, polygons(rings(REGIONS[id].d))]));

/** Kaupungin laatat lähimmästä kauimpaan. Alueen laatat jaetaan sen kaupungeille etäisyyden mukaan. */
const TILES = (() => {
  const out = CITIES.map(() => []);
  for (const region of REGION_IDS) {
    const own = CITIES.map((c, i) => i).filter((i) => CITIES[i].region === region);
    if (!own.length) continue;
    const [bx, by, bw, bh] = REGIONS[region].box;
    for (let y = Math.floor(by / CELL); y * CELL < by + bh; y += 1) {
      for (let x = Math.floor(bx / CELL); x * CELL < bx + bw; x += 1) {
        const probes = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((a) => [0.1, 0.3, 0.5, 0.7, 0.9].map((b) => [(x + a) * CELL, (y + b) * CELL]));
        const land = probes.some((p) => outlines[region].some(([o]) => inside(p, o)))
          || outlines[region].some(([o]) => o.some(([a, b]) => Math.floor(a / CELL) === x && Math.floor(b / CELL) === y));
        if (!land) continue;
        const dist = own.map((i) => Math.hypot((x + 0.5) * CELL - POINTS[CITIES[i].id][0], (y + 0.5) * CELL - POINTS[CITIES[i].id][1]));
        const best = dist.indexOf(Math.min(...dist));
        out[own[best]].push({ n: x + y * GRID, row: REGION_IDS.indexOf(region), dist: dist[best] });
      }
    }
  }
  return out.map((list) => list.sort((a, b) => a.dist - b.dist));
})();
const glazedCount = (i, share) => Math.round(TILES[i].length * share);

/** Kaupunkien välinen kaari: [x, y, z] kohdassa t. */
function arc(i, t) {
  const [x0, z0] = PLACE[i - 1];
  const [x1, z1] = PLACE[i];
  const lift = 0.35 + Math.hypot(x1 - x0, z1 - z0) * 0.22;
  return [lerp(x0, x1, t), HEIGHT + 0.06 + 4 * lift * t * (1 - t), lerp(z0, z1, t)];
}

/* ---------- Matriisit (sarakkeittain) ---------- */

const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function lookAt(eye, target, up) {
  const z = norm(eye.map((v, i) => v - target[i]));
  const x = norm(crossV(up, z));
  const y = crossV(z, x);
  return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]), x, y, z };
}

/* ---------- Kappaleet ---------- */

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const CLAY = hex('#D07A55');
const CLAY_SIDE = hex('#A9543A');
const SEAM = hex('#8F4530');

function buildMesh() {
  const pos = [];
  const nor = [];
  const col = [];
  const obj = [];
  const vertex = (p, n, c, o, k, t) => { pos.push(...p); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, t * 127); col.push(c[0], c[1], c[2], 255); obj.push(o, k); };
  const face = (pts, c, o, k, t = 0, n = null) => {
    const m = n ?? norm(crossV(pts[1].map((v, i) => v - pts[0][i]), pts[2].map((v, i) => v - pts[0][i])).map((v) => v || 1e-9));
    for (let i = 1; i < pts.length - 1; i += 1) for (const p of [pts[0], pts[i], pts[i + 1]]) vertex(p, m, c, o, k, t);
  };
  const g = ([x, y], up) => [(x - 500) / U, up, (y - 484) / U];
  const UP = [0, 1, 0];

  // Meri on omana ensimmäisenä palanaan, koska se ei heitä varjoa.
  const far = 60;
  face([[-far, 0, far], [far, 0, far], [far, 0, -far], [-far, 0, -far]], SEA, 0, KIND.sea, 0, UP);
  const [ix, iy, iw, ih] = INSET;
  const strip = (a, b, w, c, o, k, y) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dz) || 1;
    const [nx, nz] = [(-dz / l) * w, (dx / l) * w];
    face([g([a[0] + nx, a[1] + nz], y), g([b[0] + nx, b[1] + nz], y), g([b[0] - nx, b[1] - nz], y), g([a[0] - nx, a[1] - nz], y)], c, o, k, 0, UP);
  };
  const corner = [[ix - 20, iy], [iw - 40, iy], [iw, iy + 40], [iw, iy + ih + 20]];
  corner.slice(1).forEach((p, i) => strip(corner[i], p, 1, [255, 255, 255], 0, KIND.inset, 0.004));
  const seaCount = pos.length / 3;

  REGION_IDS.forEach((id, o) => {
    for (const poly of outlines[id]) {
      for (const t of triangulate(poly)) face(t.map((p) => g(p, 1)), CLAY, o, KIND.top, 0, UP);
      for (const ring of poly) {
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length];
          face([g(a, 0), g(b, 0), g(b, 1), g(a, 1)], CLAY_SIDE, o, KIND.wall);
          strip(a, b, 0.7, SEAM, o, KIND.seam, 1);
        });
      }
    }
  });
  // Jokainen maamerkki seisoo vaalealla aukiolla, jotta se erottuu laattakuvioista.
  const plaza = (i, r, y) => Array.from({ length: 24 }, (_, k) => [Math.sin((k * Math.PI) / 12) * r, y, Math.cos((k * Math.PI) / 12) * r]);
  CITIES.forEach((c, i) => { face(plaza(i, 0.66, 0.012), hex('#A9BCE3'), O.city + i, KIND.city, 0, UP); face(plaza(i, 0.62, 0.02), hex('#F3F7FF'), O.city + i, KIND.city, 0, UP); });
  CITIES.forEach((c, i) => faces(LANDMARKS[c.id]).forEach(([color, ...pts]) => face(pts, hex(color), O.city + i, KIND.city)));
  faces(SUITCASE).forEach(([color, ...pts]) => face(pts, hex(color), O.bag, KIND.bag));

  // Reitti on helminauha pieniä laattoja.
  for (let i = 1; i < CITIES.length; i += 1) {
    const n = Math.max(6, Math.round(Math.hypot(PLACE[i][0] - PLACE[i - 1][0], PLACE[i][1] - PLACE[i - 1][1]) / 0.11));
    for (let k = 1; k < n; k += 1) {
      const [x, y, z] = arc(i, k / n);
      const r = 0.017;
      const q = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a, z + b]);
      face([...q].reverse().map(([a, b]) => [a, y + r * 0.6, b]), [255, 255, 255], O.leg + i, KIND.bead, k / n, UP);
      q.forEach((a, j) => { const b = q[(j + 1) % 4]; face([[a[0], y - r * 0.6, a[1]], [b[0], y - r * 0.6, b[1]], [b[0], y + r * 0.6, b[1]], [a[0], y + r * 0.6, a[1]]].reverse(), [205, 218, 245], O.leg + i, KIND.bead, k / n); });
    }
  }
  for (let i = 0; i < 40; i += 1) {
    const p = (a, r) => [Math.sin((a * Math.PI) / 20) * r, 0, Math.cos((a * Math.PI) / 20) * r];
    face([p(i, 1), p(i + 1, 1), p(i + 1, 0.88), p(i, 0.88)], hex('#F5B335'), O.ring, KIND.ring, 0, UP);
  }
  return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), obj: new Uint8Array(obj), count: pos.length / 3, seaCount };
}

/** Piirtää alueen laattakuvion kankaalle. Kuvio on sama kuin tavallisissa laatoissa (tile.js). */
function paintMotif(ctx, region) {
  ctx.setTransform(TEX / 100, 0, 0, TEX / 100, 0, 0);
  const draw = (el) => {
    const a = (k) => Number(el.getAttribute(k) ?? 0);
    ctx.fillStyle = el.getAttribute('fill') ?? '#000';
    if (el.tagName === 'rect') ctx.fillRect(a('x'), a('y'), a('width'), a('height'));
    else if (el.tagName === 'circle') { ctx.beginPath(); ctx.arc(a('cx'), a('cy'), a('r'), 0, 7); ctx.fill(); }
    else if (el.tagName === 'path') ctx.fill(new Path2D(el.getAttribute('d')));
    else if (el.tagName === 'g') {
      ctx.save();
      ctx.translate(50, 50);
      ctx.rotate((parseFloat(el.getAttribute('transform').slice(7)) * Math.PI) / 180);
      ctx.translate(-50, -50);
      [...el.children].forEach(draw);
      ctx.restore();
    }
  };
  regionMotif(region, 'full').forEach(draw);
  // Laatan reuna, josta sauma erottuu.
  ctx.strokeStyle = 'rgb(20 34 74 / .28)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(0, 0, 100, 100);
}

/* ---------- Varjostimet ---------- */

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aCol; layout(location=3) in uvec2 aObj;
uniform mat4 uView, uSun; uniform vec4 uA[${O.count}], uB[${O.count}];
out vec3 vPos, vNor, vCol, vSun; flat out ivec2 vObj; flat out vec4 vA, vB;
void main() {
  int o = int(aObj.x), k = int(aObj.y); vec4 a = uA[o], b = uB[o]; vec3 p = aPos;
  if (k <= 2) p.y = aPos.y * a.x + (k == 2 ? .003 : 0.);
  else if (k == 3) p = vec3(b.x, a.x, b.y) + aPos * a.y;
  else if (k == 4) { if (aNor.w > a.x) p.y = -50.; }
  else if (k == 5) { float c = cos(b.y), s = sin(b.y); p = vec3(aPos.x * c + aPos.z * s, aPos.y, aPos.z * c - aPos.x * s) * b.x + a.xyz; }
  else if (k == 6) p = aPos * b.x + a.xyz;
  vPos = p; vNor = aNor.xyz; vCol = aCol.rgb; vObj = ivec2(o, k); vA = a; vB = b;
  vSun = (uSun * vec4(p + aNor.xyz * .012, 1.)).xyz * .5 + .5;
  gl_Position = uView * vec4(p, 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vPos, vNor, vCol, vSun; flat in ivec2 vObj; flat in vec4 vA, vB;
uniform sampler2DArray uTiles; uniform sampler2D uGlaze; uniform sampler2DShadow uShade; uniform vec3 uEye, uLight;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grid(vec2 q, float w) { vec2 g = abs(fract(q - .5) - .5) / max(fwidth(q), vec2(1e-5)); return 1. - clamp(min(g.x, g.y) / w, 0., 1.); }
void main() {
  int k = vObj.y; vec3 n = normalize(vNor), c = vCol; float gloss = 0.;
  vec3 V = normalize(uEye - vPos);
  vec2 q = (vPos.xz * 100. + vec2(500., 484.)) / ${CELL}.;
  vec3 glazed = texture(uTiles, vec3(q, float(vObj.x))).rgb;
  float joint = grid(q, 1.1), wide = grid(vPos.xz / .8, 1.);
  float wv = (vPos.z + .035 * sin(vPos.x * 11.)) / .2; float wave = 1. - clamp(abs(fract(wv) - .5) / fwidth(wv) - .2, 0., 1.);
  float haze = smoothstep(7.5, 15., length(vPos.xz));
  if (k == 8) { color = vec4(mix(vec3(${SEA.map((v) => (v / 255).toFixed(4)).join(',')}), vec3(1.), .45), 1.); return; }
  if (k == 0) {
    vec2 cell = floor(q); float g = texelFetch(uGlaze, ivec2(int(cell.x) + int(cell.y) * ${GRID}, vObj.x), 0).r;
    vec3 clay = c * (.95 + .09 * hash(cell)) * (1. + .12 * vA.y); clay *= 1. - .16 * joint;
    c = mix(clay, glazed, smoothstep(0., .6, g)) + .55 * g * (1. - g);
    gloss = g; n.xz += (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .1 * g;
  } else if (k == 3) c = mix(vec3(.93, .69, .57) * (.66 + .34 * dot(c, vec3(.3, .59, .11))), c, vA.z) * mix(1.14, 1., step(.99, n.y));
  else if (k == 7) {
    vec2 cell = floor(vPos.xz / .8); float near = 1. - haze;
    c *= 1. + (.10 * hash(cell) - .05) * near; c += (.045 * wide + .05 * wave * near) * near;
    gloss = .35 * near; n.xz += (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .05;
  }
  n = normalize(n); if (k != 7 && dot(n, V) < 0.) n = -n;
  float sh = 1.;
  if (k != 6 && all(lessThan(abs(vSun - .5), vec3(.5)))) {
    sh = 0.; float e = 1. / 2048.;
    for (int i = 0; i < 4; i++) sh += .25 * texture(uShade, vec3(vSun.xy + e * vec2(i % 2 == 0 ? -.7 : .7, i < 2 ? -.7 : .7), vSun.z - .0012));
  }
  float sun = max(dot(n, uLight), 0.) / uLight.y;
  c *= .60 + .06 * n.y + min(.34 * sun, .46) * sh;
  c += vec3(1., .96, .88) * pow(max(dot(n, normalize(uLight + V)), 0.), 140.) * gloss * .5 * sh;
  color = vec4(c, 1.);
}`;
const SHADE = '#version 300 es\nprecision mediump float; void main() {}';

/* ---------- Näyttämö: yksi kangas koko sovellukselle ---------- */

let stage = null;

function makeStage() {
  const canvas = h('canvas', { class: 'world-canvas', 'aria-hidden': 'true' });
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const mesh = buildMesh();
  const st = { canvas, gl, A: new Float32Array(O.count * 4), B: new Float32Array(O.count * 4), glaze: new Uint8Array(GRID * GRID * REGION_IDS.length), view: null, redraw: () => {} };

  const program = (fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x)).join('\n') || gl.getProgramInfoLog(p));
    }
    const names = ['uView', 'uSun', 'uA', 'uB', 'uTiles', 'uGlaze', 'uShade', 'uEye', 'uLight'];
    return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
  };

  // Aurinko paistaa vasemmalta edestä, joten katsojaan päin olevat seinät ovat valossa.
  const light = norm([-0.55, 0.95, 0.4]);
  const sunView = lookAt(light.map((v) => v * 12), [0, 0, 0], [0, 1, 0]).m;
  const r = 7.4;
  const sun = mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 22, 0, 0, 0, -24 / 22, 1]), sunView);

  let main;
  let shade;
  let depth;
  let glazeTex;
  const init = () => {
    main = program(FRAGMENT);
    shade = program(SHADE);
    gl.bindVertexArray(gl.createVertexArray());
    [[mesh.pos, 3, gl.FLOAT, false], [mesh.nor, 4, gl.BYTE, true], [mesh.col, 4, gl.UNSIGNED_BYTE, true]].forEach(([data, n, type, unit], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, type, unit, 0, 0);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.obj, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribIPointer(3, 2, gl.UNSIGNED_BYTE, 0, 0);

    const paper = h('canvas', { width: TEX, height: TEX });
    const ctx = paper.getContext('2d', { willReadFrequently: true });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, TEX, TEX, REGION_IDS.length);
    REGION_IDS.forEach((id, i) => {
      if (id !== 'ceutamelilla') paintMotif(ctx, id);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TEX, TEX, 1, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    });
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

    const plain = (target) => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(target, k, gl.CLAMP_TO_EDGE); };
    glazeTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glazeTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    plain(gl.TEXTURE_2D);

    gl.activeTexture(gl.TEXTURE2);
    const shadow = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadow);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    plain(gl.TEXTURE_2D);
    depth = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, depth);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(...SEA.map((v) => v / 255), 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    st.fresh = true;
  };
  init();
  // Android voi vapauttaa näytönohjaimen muistin taustalla. Silloin kaikki luodaan uudelleen.
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { init(); st.redraw(); });

  /** changed = kappaleet ovat muuttuneet, joten varjot ja laatat lasketaan uudelleen. */
  st.draw = (view, eye, changed) => {
    if (gl.isContextLost()) return;
    if (changed || st.fresh) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glazeTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GRID * GRID, REGION_IDS.length, 0, gl.RED, gl.UNSIGNED_BYTE, st.glaze);
      gl.useProgram(shade.p);
      gl.uniformMatrix4fv(shade.u.uView, false, sun);
      gl.uniform4fv(shade.u.uA, st.A);
      gl.uniform4fv(shade.u.uB, st.B);
      gl.bindFramebuffer(gl.FRAMEBUFFER, depth);
      gl.viewport(0, 0, 2048, 2048);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, mesh.seaCount, mesh.count - mesh.seaCount);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      st.fresh = false;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p);
    gl.uniformMatrix4fv(main.u.uView, false, view);
    gl.uniformMatrix4fv(main.u.uSun, false, sun);
    gl.uniform4fv(main.u.uA, st.A);
    gl.uniform4fv(main.u.uB, st.B);
    gl.uniform1i(main.u.uTiles, 0);
    gl.uniform1i(main.u.uGlaze, 1);
    gl.uniform1i(main.u.uShade, 2);
    gl.uniform3fv(main.u.uEye, eye);
    gl.uniform3fv(main.u.uLight, light);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  };
  return st;
}

/* ---------- Kartta näkymässä ---------- */

const FOV = Math.tan((30 * Math.PI) / 360);
const NEAR = 1.9;
const FAR = 11.5;

/**
 * trip: { leg, step, cards, done, at }
 * pad: { top, bottom } pikseleinä, eli kuinka paljon kartan päällä on muuta sisältöä
 * onPick(i): kaupunki napautettu. onMove(): käyttäjä liikutti karttaa.
 * Palauttaa null, jos laite ei tue WebGL 2:ta.
 */
export function openWorld(trip, { interactive = true, pad = { top: 0, bottom: 0 }, onPick = null, onMove = null, labels = true } = {}) {
  try { stage ??= makeStage(); } catch (e) { console.error(e); stage = null; }
  if (!stage) return null;
  const st = stage;
  st.view?.close();

  const done = Boolean(trip.done);
  const here = done ? Math.max(0, CITIES.findIndex((c) => c.id === (trip.at || 'tenerife'))) : trip.leg;
  const seen = new Set(done ? CITIES.map((c, i) => i) : trip.cards.map((c) => CITIES.findIndex((x) => x.id === c.id)));
  const cam = { x: 0, z: 0, span: FAR, yaw: 0 };
  let current = here;
  let selected = here;
  let changed = true;
  let queued = false;
  let open = true;
  let size = [1, 1];
  let matrix = null;
  let eye = [0, 0, 0];
  let tweens = [];
  let last = 0;
  let slow = 0;
  let follow = false; // seuraako kamera matkalaukkua

  const layer = h('div', { class: 'world-labels' });
  const el = h('div', { class: `world${interactive ? ' live' : ''}` }, st.canvas, layer);
  const names = CITIES.map((c, i) => {
    const b = h(interactive ? 'button' : 'span', { class: 'place-name', type: interactive ? 'button' : null, text: c.name,
      onclick: (e) => { if (e.detail === 0) onPick?.(i); } });
    layer.append(b);
    return b;
  });
  const flag = h('span', { class: 'here', text: done ? 'Olet täällä' : 'Olet tässä' });
  if (interactive) layer.append(flag);

  /* Kappaleiden tila */
  const setA = (o, ...v) => { st.A.set(v, o * 4); changed = true; };
  const setB = (o, ...v) => { st.B.set(v, o * 4); changed = true; };
  const ground = (i) => st.A[REGION_IDS.indexOf(CITIES[i].region) * 4];
  const glazeTo = (i, from, to, t) => {
    TILES[i].slice(from, to).forEach(({ n, row }, k) => {
      const p = clamp(t * (to - from + 5) - k, 0, 5) / 5;
      st.glaze[n + row * GRID * GRID] = Math.round(255 * p);
    });
    changed = true;
  };
  const setCity = (i, lit, grow = 1) => { setA(O.city + i, ground(i), SIZE[i] * grow, lit, 0); setB(O.city + i, PLACE[i][0], PLACE[i][1], 0, 0); };
  const setRegions = (raised, t = 1, other = -1) => REGION_IDS.forEach((id, o) => {
    const goal = (i) => (i >= 0 && CITIES[i].region === id ? 1 : 0);
    const up = done ? 0 : lerp(goal(other), goal(raised), t);
    setA(o, id === 'ceutamelilla' ? 0.08 : lerp(HEIGHT, RAISED, up), up, 0, 0);
  });
  const placeBag = (x, y, z, scale = 0.42) => { setA(O.bag, x, y, z, 0); setB(O.bag, scale, 0.5, 0, 0); };
  const beside = (i) => [PLACE[i][0] + SIZE[i] * 0.72, ground(i), PLACE[i][1] + SIZE[i] * 0.56];
  const ringAt = (i) => { setA(O.ring, PLACE[i][0], ground(i) + 0.006, PLACE[i][1], 0); setB(O.ring, interactive ? SIZE[i] * 0.92 : 0, 0, 0, 0); };

  st.glaze.fill(0);
  setRegions(current);
  CITIES.forEach((c, i) => {
    const share = seen.has(i) ? 1 : i === current ? trip.step / c.steps : 0;
    glazeTo(i, 0, glazedCount(i, share), 1);
    setCity(i, seen.has(i) || i === current ? 1 : 0, i === current ? 1.15 : 1);
    setA(O.leg + i, i > 0 && (done || i <= trip.leg) ? 1 : 0, 0, 0, 0);
  });
  if (interactive || !done) placeBag(...beside(current)); else placeBag(0, -9, 0);
  ringAt(selected);

  /* Kamera */
  const free = () => Math.max(0.3, 1 - (pad.top + pad.bottom) / size[1]);
  function camera() {
    const [w, hgt] = size;
    const aspect = w / hgt;
    const pitch = lerp(0.72, 1.08, clamp((cam.span - NEAR) / (FAR - NEAR), 0, 1));
    const dist = cam.span / (2 * FOV * Math.min(aspect, free() * 1.15));
    eye = [cam.x + dist * Math.sin(cam.yaw) * Math.cos(pitch), dist * Math.sin(pitch), cam.z + dist * Math.cos(cam.yaw) * Math.cos(pitch)];
    const [n, f] = [Math.max(0.1, dist * 0.15), dist * 5 + 30];
    const shift = (pad.bottom - pad.top) / hgt;
    const proj = new Float32Array([1 / FOV / aspect, 0, 0, 0, 0, 1 / FOV, 0, 0, 0, -shift, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
    const look = lookAt(eye, [cam.x, 0, cam.z], [0, 1, 0]);
    matrix = mul(proj, look.m);
    camera.ray = (px, py) => {
      const sx = ((2 * px) / w - 1) * FOV * aspect;
      const sy = (1 - (2 * py) / hgt - shift) * FOV;
      return look.x.map((v, i) => v * sx + look.y[i] * sy - look.z[i]);
    };
  }
  const project = (x, y, z) => {
    const v = [0, 1, 3].map((r) => matrix[r] * x + matrix[4 + r] * y + matrix[8 + r] * z + matrix[12 + r]);
    return [((v[0] / v[2] + 1) / 2) * size[0], ((1 - v[1] / v[2]) / 2) * size[1]];
  };
  const onGround = (px, py) => {
    const d = camera.ray(px, py);
    if (d[1] > -0.05) return null;
    const t = (HEIGHT - eye[1]) / d[1];
    return [eye[0] + d[0] * t, eye[2] + d[2] * t];
  };
  const hold = () => { cam.x = clamp(cam.x, -5, 5); cam.z = clamp(cam.z, -4.9, 4.9); cam.span = clamp(cam.span, NEAR, FAR); };

  /* Nimet: tärkeimmät ensin, päällekkäiset jäävät pois */
  function layout() {
    const boxes = [];
    const spots = CITIES.map((c, i) => [i, project(PLACE[i][0], ground(i), PLACE[i][1] + SIZE[i] * 0.8)]);
    const rank = ([i, [x, y]]) => (i === selected ? -2e5 : i === current ? -1e5 : 0) + Math.hypot(x - size[0] / 2, y - size[1] / 2);
    if (interactive) {
      const [x, y] = project(PLACE[current][0], ground(current) + TALL[current] * SIZE[current] * 1.15, PLACE[current][1]);
      flag.style.transform = `translate(${x.toFixed(1)}px, ${(y - 10).toFixed(1)}px) translate(-50%, -100%)`;
      boxes.push([x - 48, y - 44, x + 48, y - 8]);
    }
    for (const [i, [x, y]] of [...spots].sort((a, b) => rank(a) - rank(b))) {
      const half = 6 + CITIES[i].name.length * 4.3;
      const b = [x - half, y + 2, x + half, y + 25];
      const show = labels && (cam.span < 6.2 || i === selected || i === current) && x > -20 && x < size[0] + 20 && y > pad.top - 30 && y < size[1] - pad.bottom + 10
        && !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
      if (show) boxes.push(b);
      names[i].style.transform = `translate(${x.toFixed(1)}px, ${(y + 3).toFixed(1)}px) translateX(-50%)`;
      names[i].className = `place-name${show ? ' on' : ''}${i === selected ? ' picked' : ''}${seen.has(i) || i === current ? '' : ' ahead'}`;
    }
  }

  // Jos puhelin ei pysy liikkeen perässä, kuva piirretään karkeammin.
  function pace(now) {
    const ms = now - last;
    last = now;
    if (ms > 100) return;
    slow = ms > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 12 || st.ratio <= 1.25) return;
    slow = 0;
    st.ratio = Math.max(1.25, st.ratio * 0.8);
    fit();
  }
  function fit() {
    st.canvas.width = Math.round(size[0] * st.ratio);
    st.canvas.height = Math.round(size[1] * st.ratio);
  }

  function frame(now) {
    queued = false;
    if (!open) return;
    pace(now);
    tweens = tweens.filter((t) => t(now));
    hold();
    camera();
    st.draw(matrix, eye, changed);
    changed = false;
    layout();
    if (tweens.length) wake();
  }
  const wake = () => { if (!queued && open) { queued = true; requestAnimationFrame(frame); } };
  st.redraw = () => { changed = true; wake(); };

  /** Ajaa step(0…1) kuvissa. key korvaa saman nimisen kesken olevan liikkeen. */
  function tween(ms, step, key = null) {
    if (key) tweens = tweens.filter((t) => t.key !== key);
    if (ms <= 0 || calm() || document.hidden) { step(1); wake(); return Promise.resolve(); }
    return new Promise((resolve) => {
      let began = null;
      const run = (now) => {
        began ??= now;
        const t = Math.min(1, (now - began) / ms);
        step(t);
        if (t < 1) return true;
        resolve();
        return false;
      };
      run.key = key;
      tweens.push(run);
      wake();
    });
  }
  function fly(to, ms = 900) {
    follow = false;
    const a = { ...cam };
    const b = { ...cam, ...to };
    b.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    return tween(ms, (t) => { const e = ease(t); for (const k of ['x', 'z', 'span', 'yaw']) cam[k] = lerp(a[k], b[k], e); }, 'cam');
  }
  const spot = (i, span = 3.7) => ({ x: PLACE[i][0], z: PLACE[i][1] - 0.12, span });

  /* Ohjaus */
  const moved = () => { onMove?.(); wake(); };
  // Käyttäjä ottaa kameran haltuun. Matkalaukku jatkaa silti perille.
  const hands = () => { follow = false; tweens = tweens.filter((t) => t.key !== 'cam'); };
  if (interactive) {
    const fingers = new Map();
    let start = null;
    let trail = [];
    const local = (e) => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) * (size[0] / b.width), (e.clientY - b.top) * (size[1] / b.height)]; };
    const pan = (from, to) => { const a = onGround(...from); const b = onGround(...to); if (a && b) { cam.x += a[0] - b[0]; cam.z += a[1] - b[1]; hold(); camera(); } };
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, local(e));
      hands();
      start = fingers.size === 1 ? { p: local(e), t: e.timeStamp, far: false } : null;
      trail = [];
    });
    el.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId);
      if (!was || !matrix) return;
      const now = local(e);
      if (start && !start.far && Math.hypot(now[0] - start.p[0], now[1] - start.p[1]) < 8) return;
      if (start) start.far = true;
      if (fingers.size === 1) {
        if (e.pointerType === 'mouse' && (e.buttons === 2 || e.shiftKey)) cam.yaw -= (now[0] - was[0]) * 0.008;
        else { const before = [cam.x, cam.z]; pan(was, now); trail.push([e.timeStamp, cam.x - before[0], cam.z - before[1]]); trail = trail.slice(-6); }
      } else {
        const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
        const [d0, d1] = [was, now].map((p) => [p[0] - other[0], p[1] - other[1]]);
        const mid = (p) => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
        cam.span *= Math.hypot(...d0) / Math.max(20, Math.hypot(...d1));
        cam.yaw += Math.atan2(d1[1], d1[0]) - Math.atan2(d0[1], d0[0]);
        hold();
        camera();
        pan(mid(was), mid(now));
      }
      fingers.set(e.pointerId, now);
      moved();
    });
    const lift = (e) => {
      const last = fingers.get(e.pointerId);
      if (!fingers.delete(e.pointerId) || fingers.size) return;
      if (e.type === 'pointerup' && start && !start.far && e.timeStamp - start.t < 700) tap(last);
      else if (e.type === 'pointerup' && trail.length > 2 && e.timeStamp - trail.at(-1)[0] < 60 && !calm()) {
        const ms = Math.max(16, trail.at(-1)[0] - trail[0][0]);
        const v = [1, 2].map((k) => trail.slice(1).reduce((s, x) => s + x[k], 0) / ms);
        let past = 0;
        tween(700, (t) => { const go = 260 * (1 - (1 - t) ** 3); cam.x += v[0] * (go - past); cam.z += v[1] * (go - past); past = go; }, 'cam');
      }
      start = null;
    };
    el.addEventListener('pointerup', lift);
    el.addEventListener('pointercancel', lift);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      hands();
      const p = local(e);
      const a = onGround(...p);
      cam.span *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0016);
      hold();
      camera();
      const b = onGround(...p);
      if (a && b) { cam.x += a[0] - b[0]; cam.z += a[1] - b[1]; }
      moved();
    }, { passive: false });
    el.tabIndex = 0;
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Espanjan kartta. Siirrä nuolinäppäimillä, lähennä plussalla, loitonna miinuksella.');
    el.addEventListener('keydown', (e) => {
      const step = cam.span * 0.12;
      const go = { ArrowLeft: { x: cam.x - step }, ArrowRight: { x: cam.x + step }, ArrowUp: { z: cam.z - step }, ArrowDown: { z: cam.z + step }, '+': { span: cam.span * 0.75 }, '-': { span: cam.span * 1.33 } }[e.key];
      if (!go) return;
      e.preventDefault();
      fly(go, 200);
      onMove?.();
    });
  }

  function tap([px, py]) {
    let best = -1;
    let near = 46;
    CITIES.forEach((c, i) => {
      const a = project(PLACE[i][0], ground(i), PLACE[i][1]);
      const b = project(PLACE[i][0], ground(i) + TALL[i] * SIZE[i], PLACE[i][1]);
      const t = clamp(((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / (((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) || 1), 0, 1);
      const d = Math.hypot(px - lerp(a[0], b[0], t), py - lerp(a[1], b[1], t));
      if (d < near) { near = d; best = i; }
    });
    if (best < 0) {
      const p = onGround(px, py);
      const region = p && REGION_IDS.find((id) => outlines[id].some(([o]) => inside([p[0] * U + 500, p[1] * U + 484], o)));
      const own = CITIES.map((c, i) => i).filter((i) => CITIES[i].region === region);
      const gap = (i) => Math.hypot(PLACE[i][0] - p[0], PLACE[i][1] - p[1]);
      if (own.length) best = own.sort((a, b) => gap(a) - gap(b))[0];
    }
    if (best >= 0) onPick?.(best);
  }

  const watch = new ResizeObserver(() => {
    const [w, hgt] = [el.clientWidth, el.clientHeight];
    if (!w || !hgt) return;
    st.ratio ??= Math.min(2, devicePixelRatio || 1);
    size = [w, hgt];
    fit();
    wake();
    world.onResize?.();
  });
  watch.observe(el);

  const world = {
    el,
    get here() { return current; },
    close() { open = false; watch.disconnect(); if (st.view === world) st.view = null; },
    /** Jättää kortille tilaa kartan alareunasta. Vaaka-asennossa kortti on kartan vieressä eikä sen päällä. */
    makeRoom(top, card, below = 0) {
      const beside = card.getBoundingClientRect().left >= el.getBoundingClientRect().right - 1;
      pad = { top, bottom: (beside ? 0 : card.offsetHeight) + below };
      wake();
    },
    /** Koko kartta näkyviin. */
    overview: (ms = 0) => fly({ x: 0, z: 0.15, span: 10.3, yaw: 0 }, ms),
    /** Kamera kaupunkiin. ms = 0 siirtää heti. */
    visit: (i, ms = 900, span = undefined) => (ms ? fly({ ...spot(i, span ?? Math.min(cam.span, 4.2)), yaw: ms > 1000 ? 0 : cam.yaw }, ms) : (Object.assign(cam, spot(i, span), { yaw: 0 }), wake())),
    select(i) { selected = i; ringAt(i); wake(); },
    isAway: () => Math.hypot(cam.x - PLACE[current][0], cam.z - PLACE[current][1]) > cam.span * 0.3 || Math.abs(Math.sin(cam.yaw / 2)) > 0.12 || cam.span > 6.5,
    /** Laattojen lasitus askelesta toiseen. Viimeinen askel saa maamerkin pomppaamaan. */
    async glaze(i, from, to) {
      const n = CITIES[i].steps;
      const [a, b] = [glazedCount(i, from / n), glazedCount(i, to / n)];
      if (b > a) await tween(700 + 70 * (b - a), (t) => glazeTo(i, a, b, t));
      if (to < n) return;
      seen.add(i);
      await tween(650, (t) => setCity(i, 1, 1.15 + 0.35 * Math.sin(t * Math.PI) * (1 - t * 0.4)));
    },
    /** Matkalaukku hyppää kaupungista toiseen, ja kamera seuraa. */
    async travel(i) {
      const from = current;
      const direct = i === from + 1 && !done;
      const a = [...st.A.subarray(O.bag * 4, O.bag * 4 + 3)]; // laukku voi olla vielä edellisellä lennolla
      const b = beside(i);
      const gap = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const start = { ...cam };
      const goal = spot(i, 3.7);
      const wide = clamp(gap * 1.6, 4, 9);
      current = i;
      selected = i;
      layer.classList.add('busy');
      tweens = tweens.filter((t) => t.key !== 'cam');
      follow = true;
      await tween(1100 + gap * 260, (t) => {
        const e = ease(t);
        if (!done) setRegions(i, e, from);
        CITIES.forEach((c, k) => setCity(k, k === i ? Math.max(seen.has(k) ? 1 : 0, e) : seen.has(k) ? 1 : 0, k === i ? lerp(1, 1.15, e) : k === from ? lerp(1.15, 1, e) : 1));
        const lift = 4 * (0.35 + gap * 0.22) * e * (1 - e);
        placeBag(lerp(a[0], b[0], e), lerp(a[1], ground(i), e) + lift, lerp(a[2], b[2], e));
        if (direct) setA(O.leg + i, e, 0, 0, 0);
        ringAt(i);
        if (!follow) return;
        cam.x = lerp(start.x, goal.x, e);
        cam.z = lerp(start.z, goal.z, e);
        cam.yaw = lerp(start.yaw, 0, e);
        cam.span = lerp(start.span, goal.span, e) + (wide - 3.7) * Math.sin(e * Math.PI);
      }, 'travel');
      layer.classList.remove('busy');
    },
    turn: (yaw, ms) => fly({ yaw }, ms),
  };
  st.view = world;
  return world;
}
