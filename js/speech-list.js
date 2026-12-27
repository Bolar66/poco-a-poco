// Mitä ääneen luetaan, millä äänellä ja minkä nimisestä tiedostosta.
// Samaa listaa käyttävät sovellus ja tools/build-audio.mjs, joten ne eivät voi erkaantua.

import { WORDS } from './data/words.js';
import { SENTENCES, RULES, CONJ } from './data/verbs.js';
import { PHRASES, DIALOGUES } from './data/phrases.js';
import { CITIES } from './data/cities.js';

function fnv(text, seed) {
  let h = seed;
  for (const c of new TextEncoder().encode(text)) {
    h ^= c;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const audioId = (text, voice) =>
  fnv(`${voice}|${text}`, 0x811c9dc5) + fnv(`${text}|${voice}`, 0x1b873593);

// Sanat ja irralliset lauseet jakautuvat kahdelle äänelle, jotta korva tottuu useampaan puhujaan.
export const voiceOf = (text) => (parseInt(fnv(text, 0x811c9dc5).slice(-2), 16) % 2 ? 'm' : 'f');
export const other = (voice) => (voice === 'm' ? 'f' : 'm');

export const lineVoice = (who) => (who === 's' ? 'f' : 'm');

export function allSpeech() {
  const seen = new Map();
  const add = (text, voice = voiceOf(text)) => seen.set(audioId(text, voice), { text, voice });
  WORDS.forEach((w) => add(w.es));
  SENTENCES.forEach((s) => add(s.full));
  CONJ.forEach((c) => add(c.form));
  add('hay');
  Object.values(RULES).forEach((r) => r.ex.forEach(([es]) => add(es)));
  PHRASES.forEach((p) => {
    add(p.q, lineVoice(p.who));
    add(p.a, other(lineVoice(p.who)));
  });
  DIALOGUES.forEach((d) => {
    d.turns.forEach((t) => {
      add(t.s[0], d.voice);
      add(t.o[0][0], other(d.voice));
    });
    add(d.end[0], d.voice);
  });
  CITIES.forEach((c) => add(c.es));
  return [...seen].map(([id, v]) => ({ id, ...v }));
}
