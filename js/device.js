// Puhelimen toiminnot: asennus aloitusnäytölle, offline-tila, muistutus ja tiedoston tallennus.

import { state } from './store.js';
import { fileUrls } from './audio.js';
import { toast } from './parts.js';

const AUDIO_CACHE = 'pocoapoco-audio';
const STATUS_CACHE = 'pocoapoco-tila';
const REMINDER = 'pocoapoco-muistutus';

let promptEvent = null;
let registration = null;
let changed = () => {};

export const standalone = () => matchMedia('(display-mode: standalone)').matches;
export const canInstall = () => promptEvent !== null;
export const canRemind = () => Boolean(registration && 'periodicSync' in registration && 'Notification' in window);

export async function install() {
  if (!promptEvent) return;
  const e = promptEvent;
  promptEvent = null;
  await e.prompt();
  changed();
}

export function persist() {
  navigator.storage?.persist?.().catch(() => {});
}

export async function initDevice(onChange) {
  changed = onChange;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; changed(); });
  addEventListener('appinstalled', () => { promptEvent = null; persist(); changed(); });
  if (!('serviceWorker' in navigator)) return;
  try {
    // Uusi versio otetaan käyttöön, kun sovellus seuraavan kerran avataan, ei kesken harjoituksen.
    await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
    registration = await navigator.serviceWorker.ready;
    changed();
    await syncStatus();
    warmAudio();
  } catch { /* sovellus toimii ilmankin, mutta vain verkossa */ }
}

/** Hakee ääntämiset talteen rauhassa taustalla, jotta ne toimivat ilman verkkoa. */
async function warmAudio() {
  const urls = fileUrls();
  if (!urls.length || !('caches' in window) || navigator.connection?.saveData) return;
  try {
    const cache = await caches.open(AUDIO_CACHE);
    const wanted = new Set(urls.map((u) => new URL(u, document.baseURI).href));
    const have = new Set();
    for (const r of await cache.keys()) {
      if (wanted.has(r.url)) have.add(r.url);
      else await cache.delete(r);
    }
    const missing = [...wanted].filter((u) => !have.has(u));
    for (let i = 0; i < missing.length; i += 6) {
      await Promise.all(missing.slice(i, i + 6).map(async (u) => {
        const res = await fetch(u);
        if (res.status === 200) await cache.put(u, res);
      }));
      await new Promise((r) => { setTimeout(r, 120); });
    }
  } catch { /* verkko katkesi: jatketaan seuraavalla kerralla */ }
}

/** Service worker ei näe localStoragea, joten sille kerrotaan vain viimeisin harjoituspäivä ja putki. */
export async function syncStatus() {
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open(STATUS_CACHE);
    const body = JSON.stringify({ remind: state.settings.remind, last: state.streak.last, count: state.streak.count });
    await cache.put('tila.json', new Response(body, { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* muistutus jää pois, muu toimii */ }
}

export async function setReminder(on) {
  if (!on) {
    await registration?.periodicSync.unregister(REMINDER).catch(() => {});
    state.settings.remind = false;
    await syncStatus();
    return false;
  }
  const allowed = await Notification.requestPermission();
  if (allowed !== 'granted') { toast('Ilmoitukset on estetty. Salli ne sovelluksen asetuksista.'); return false; }
  try {
    await registration.periodicSync.register(REMINDER, { minInterval: 12 * 60 * 60 * 1000 });
    state.settings.remind = true;
    await syncStatus();
    return true;
  } catch {
    toast('Muistutus vaatii, että sovellus on lisätty aloitusnäytölle.');
    return false;
  }
}

export async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Kopio on tallennettu latauksiin.');
}
