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
 * others = muut sanaston sanat: jos vastaus on jokin niistä, se on eri sana eikä kirjoitusvirhe (junio ja julio).
 * Palauttaa { result: 'ok' | 'almost' | 'wrong', note }.
 */
export function checkTyped(input, accepted, { strict = false, others = [] } = {}) {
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

  const mix = others.find((x) => plain(x.es) === plain(given));
  if (mix) return { result: 'wrong', note: `Kirjoitit: ${mix.es} = ${mix.fi.join(', ')}` };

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

// Lauseet, joissa toinenkin sanajärjestys on hyvää espanjaa.
export const ORDERS = {
  '¿Puedo dejar aquí la maleta?': '¿Puedo dejar la maleta aquí?',
  '¿Está incluido el servicio?': '¿Está el servicio incluido?',
  '¿Está incluido el desayuno?': '¿Está el desayuno incluido?',
  '¿Hay un cajero automático por aquí?': '¿Hay por aquí un cajero automático?',
  'No, gracias, solo estoy mirando.': 'No, gracias, estoy solo mirando.',
  'Los niños están jugando en el parque.': 'Los niños están en el parque jugando.',
  'Mi hermano es alto y simpático.': 'Mi hermano es simpático y alto.',
  'En la nevera hay leche y queso.': 'En la nevera hay queso y leche.',
};

// "Por favor" ja "gracias" voivat olla lauseen alussa tai lopussa sekä heti sanan no tai sí jälkeen.
function politeMoved(a, b) {
  return ['por favor', 'gracias'].some((p) => {
    const rest = (s) => ` ${s} `.replace(` ${p} `, ' ').trim();
    return rest(a) !== a && rest(b) !== b && rest(a) === rest(b)
      && (a.endsWith(p) || ['', 'no ', 'sí '].some((x) => a.startsWith(x + p)));
  });
}

export function checkChips(chips, sentence) {
  const a = norm(chips.join(' '));
  if (a === norm(sentence)) return { result: 'ok', note: '' };
  const also = [sentence, ORDERS[sentence]].filter(Boolean).map(norm);
  if (also.includes(a) || also.some((b) => politeMoved(a, b))) return { result: 'ok', note: 'Myös sinun sanajärjestyksesi on oikein.' };
  return { result: 'wrong', note: '' };
}
