// Ääntäminen. Ensisijaisesti valmiiksi tuotettu äänitiedosto, varalla puhelimen oma espanjan ääni.

import { audioId, voiceOf } from './speech-list.js';

let files = new Set();
let version = '';
let source = '';
let voices = [];
let player = null;
let token = 0;

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => /^es([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a));
}

function score(v) {
  let s = 0;
  if (/es[-_]es/i.test(v.lang)) s += 10;
  if (/natural|neural|elvira|alvaro|álvaro/i.test(v.name)) s += 5;
  if (/google/i.test(v.name)) s += 3;
  if (!v.localService) s += 1;
  return s;
}

export async function initAudio() {
  loadVoices();
  synth?.addEventListener?.('voiceschanged', loadVoices);
  try {
    const res = await fetch('audio/index.json');
    if (res.ok) {
      const data = await res.json();
      if (/^[0-9a-f]{1,16}$/.test(data.v)) version = data.v;
      if (typeof data.source === 'string') source = data.source.slice(0, 80);
      if (Array.isArray(data.ids)) files = new Set(data.ids.filter((x) => /^[0-9a-f]{16}$/.test(x)));
    }
  } catch { /* äänitiedostoja ei ole: käytetään puhelimen ääntä */ }
}

export const hasFiles = () => files.size > 0;
export const audioSource = () => source;
// Versio osoitteessa: uudelleen tuotettu ääni ohittaa puhelimeen jääneen vanhan.
const url = (id) => `audio/${id}.mp3?v=${version}`;
export const fileUrls = () => [...files].map(url);
export const canSpeak = () => files.size > 0 || voices.length > 0;

export function stop() {
  token += 1;
  if (player) player.pause();
  synth?.cancel();
}

function speak(text, slow) {
  if (!synth || !voices.length) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voices[0];
  u.lang = voices[0].lang;
  u.rate = slow ? 0.65 : 0.92;
  synth.speak(u);
  return true;
}

/** Palauttaa false, jos ääntä ei voitu soittaa millään tavalla. */
export async function say(text, voice = voiceOf(text), { slow = false } = {}) {
  stop();
  const mine = token;
  const id = audioId(text, voice);
  if (files.has(id)) {
    player ??= new Audio();
    player.src = url(id);
    player.preservesPitch = true;
    player.playbackRate = slow ? 0.72 : 1;
    try {
      await player.play();
      return true;
    } catch (e) {
      // Uusi toisto keskeytti tämän, tai selain esti automaattisen toiston: ei varaääntä.
      if (mine !== token || e.name === 'AbortError' || e.name === 'NotAllowedError') return true;
    }
  }
  return mine !== token || speak(text, slow);
}
