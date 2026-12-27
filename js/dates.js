// Päivät käsitellään paikallisina merkkijonoina VVVV-KK-PP, jotta aikavyöhyke tai
// kesäaika ei koskaan siirrä harjoitusta väärälle päivälle.

const pad = (n) => String(n).padStart(2, '0');

export const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

let clock = () => new Date();
export const setClock = (fn) => { clock = fn; };
export const now = () => clock();
export const today = () => toDay(clock());

const parts = (day) => day.split('-').map(Number);

export function addDays(day, n) {
  const [y, m, d] = parts(day);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function diffDays(from, to) {
  const [a, b, c] = parts(from);
  const [x, y, z] = parts(to);
  return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86400000);
}

// 0 = maanantai ... 6 = sunnuntai
export function weekday(day) {
  const [y, m, d] = parts(day);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export const fiDate = (day) => { const [y, m, d] = parts(day); return `${d}.${m}.${y}`; };
