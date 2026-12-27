// Kartan alueet kolmioiksi 3D-piirtoa varten. Puhdasta laskentaa, testit kansiossa tests/.

/** Lukee js/data/spain.js:n polun ("M x y l dx dy …z") renkaiksi [[x, y], …]. */
export function rings(d) {
  return d.split('z').filter(Boolean).map((part) => {
    if (part.includes('a')) { // Ceuta ja Melilla ovat pieniä ympyröitä.
      const [x, y] = part.slice(1).match(/-?\d+/g).map(Number);
      return Array.from({ length: 10 }, (_, i) => [x + 4 + 4 * Math.cos((i * Math.PI) / 5), y + 4 * Math.sin((i * Math.PI) / 5)]);
    }
    const n = part.match(/-?\d+/g).map(Number);
    const out = [[n[0], n[1]]];
    for (let i = 2; i < n.length; i += 2) out.push([out.at(-1)[0] + n[i], out.at(-1)[1] + n[i + 1]]);
    return out;
  });
}

export const signedArea = (r) => r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2;

export function inside([x, y], ring) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

/** Ryhmittelee renkaat monikulmioiksi: [ulkoreuna, reikä, reikä, …]. */
export function polygons(list) {
  const sorted = [...list].sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
  const out = [];
  for (const r of sorted) {
    const [a, b] = r;
    const probe = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const home = out.find((p) => inside(probe, p[0]) && !p.slice(1).some((h) => inside(probe, h)));
    if (home) home.push(r); else out.push([r]);
  }
  return out;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Korvanleikkaus: monikulmio reikineen kolmioiksi [[p, p, p], …]. */
export function triangulate([outer, ...holes]) {
  let pts = signedArea(outer) > 0 ? [...outer] : [...outer].reverse();
  // Reikä liitetään ulkoreunaan sillalla sen oikeanpuoleisimmasta pisteestä.
  const right = (h) => Math.max(...h.map((p) => p[0]));
  for (const hole of [...holes].sort((a, b) => right(b) - right(a))) {
    const h = signedArea(hole) < 0 ? [...hole] : [...hole].reverse();
    const at = h.findIndex((p) => p[0] === right(h));
    const m = h[at];
    let best = -1;
    let near = Infinity;
    pts.forEach((p, i) => {
      const dist = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2;
      if (p[0] <= m[0] || dist >= near) return;
      const blocked = [pts, h].some((ring) => ring.some((a, k) => {
        const b = ring[(k + 1) % ring.length];
        if ([a, b].some((q) => (q[0] === p[0] && q[1] === p[1]) || (q[0] === m[0] && q[1] === m[1]))) return false;
        return cross(m, p, a) * cross(m, p, b) < 0 && cross(a, b, m) * cross(a, b, p) < 0;
      }));
      if (!blocked) { best = i; near = dist; }
    });
    pts = [...pts.slice(0, best + 1), ...h.slice(at), ...h.slice(0, at + 1), ...pts.slice(best)];
  }
  const tris = [];
  const left = pts;
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  let i = 0;
  let idle = 0;
  while (left.length > 2) {
    const n = left.length;
    const a = left[(i + n - 1) % n]; const b = left[i % n]; const c = left[(i + 1) % n];
    const turn = cross(a, b, c);
    const ear = turn > 0 && !left.some((p) => !same(p, a) && !same(p, b) && !same(p, c)
      && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0);
    // Suoralla oleva piste poistetaan ilman kolmiota. Jos korvaa ei löydy kierroksella, hyväksytään kupera kärki.
    if (ear || turn === 0 || (idle > n && turn > 0) || idle > 2 * n) {
      if (turn > 0) tris.push([a, b, c]);
      left.splice(i % n, 1);
      i = Math.max(0, (i % n) - 1);
      idle = 0;
    } else { i = (i + 1) % n; idle += 1; }
  }
  return tris;
}
