// Kirjoitettujen vastausten tarkistus.

const strip = (s) => s
  .toLowerCase()
  .replace(/\([^)]*\)/g, ' ')
  .replace(/[¿?¡!.,;:…"'’´`]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const norm = (s) => strip(String(s).normalize('NFC'));

// Poistaa aksentit mutta pitää ñ:n erillään, koska se on oma kirjaimensa.
export const plain = (s) => norm(s)
  .replace(/ñ/g, '\u0001')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/\u0001/g, 'ñ');

const loose = (s) => plain(s).replace(/ñ/g, 'n');
const ART = /^(el|la|los|las|un|una|unos|unas) /;

export function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/**
 * Vertaa vastausta hyväksyttyihin muotoihin.
 * Palauttaa { result: 'ok' | 'almost' | 'wrong', note }.
 */
export function checkTyped(input, accepted, { strict = false } = {}) {
  const given = norm(input);
  if (!given) return { result: 'wrong', note: '' };
  const forms = accepted.map(norm);

  if (forms.includes(given)) return { result: 'ok', note: '' };
  if (accepted.some((a) => loose(a) === loose(given))) {
    // Ser- ja estar-muodoissa aksentti erottaa sanat toisistaan (esta ja está), joten siitä huomautetaan aina.
    const tilde = accepted.some((a) => plain(a) !== plain(given) && loose(a) === loose(given));
    return { result: 'ok', note: tilde ? 'Muista ñ: se on eri kirjain kuin n.' : 'Muista aksentti.' };
  }

  for (const f of accepted) {
    const nf = norm(f);
    if (!ART.test(nf)) continue;
    const bare = nf.replace(ART, '');
    const givenBare = given.replace(ART, '');
    if (loose(bare) === loose(givenBare)) {
      return ART.test(given)
        ? { result: 'almost', note: 'Sana on oikein, mutta artikkeli on väärä.' }
        : { result: 'almost', note: 'Sana on oikein. Opettele se artikkelin kanssa.' };
    }
  }

  if (!strict) {
    const near = accepted.some((a) => {
      const x = loose(a);
      return x.length >= 5 && distance(x, loose(given)) === 1;
    });
    if (near) return { result: 'almost', note: 'Yksi kirjain on pielessä.' };
  }
  return { result: 'wrong', note: '' };
}

// Lauseen sanat paloiksi: välimerkit pois, lauseen alkukirjain pieneksi paitsi nimissä.
const NAMES = new Set(['Anna', 'Ana', 'Juan', 'Carmen', 'Sevilla', 'Finlandia', 'Madrid', 'España', 'María', 'Pablo',
  'Málaga', 'Pedro', 'Lucía', 'La', 'Rioja', 'Virtanen']);

export function toChips(sentence) {
  const words = sentence.replace(/[¿?¡!.,;:]/g, ' ').split(/\s+/).filter(Boolean);
  return words.map((w, i) => (i === 0 && !(NAMES.has(w) && w !== 'La') ? w[0].toLowerCase() + w.slice(1) : w));
}

const noPorFavor = (s) => norm(s).replace(/\bpor favor\b/, '').replace(/\s+/g, ' ').trim();

export function checkChips(chips, sentence) {
  const a = norm(chips.join(' '));
  const b = norm(sentence);
  if (a === b) return { result: 'ok', note: '' };
  // Por favor voi olla lauseen alussa tai lopussa.
  if (/\bpor favor\b/.test(a) && /\bpor favor\b/.test(b) && noPorFavor(a) === noPorFavor(b)
    && /^por favor\b|\bpor favor$/.test(a)) return { result: 'ok', note: '' };
  return { result: 'wrong', note: '' };
}
