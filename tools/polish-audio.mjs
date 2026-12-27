// Viimeistelee Azuren äänitteet: node tools/polish-audio.mjs   (tarvitsee ffmpegin)
//  - leikkaa turhan hiljaisuuden alusta ja lopusta
//  - poistaa ylimääräisen äänen, jonka HD-ääni joskus jättää lyhyen sanan perään
//  - tasaa äänenvoimakkuuden, jotta sanat kuuluvat yhtä kovaa
// Alkuperäiset siirtyvät kansioon audio/_raaka, joten skriptin voi ajaa uudelleen ilman laadun heikkenemistä.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allSpeech } from '../js/speech-list.js';

process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));

const RATE = 24000;
const FRAME = RATE / 100; // 10 ms
const TARGET_DB = -20;
const PEAK = 0.89;
const RAW = 'audio/_raaka';
const sha8 = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 8);
const db = (x) => 20 * Math.log10(Math.max(x, 1e-6));

function ffmpeg(args, input) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-v', 'error', ...args], { stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [];
    let err = '';
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', () => reject(new Error('ffmpeg puuttuu. Asennus: winget install Gyan.FFmpeg')));
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(err.slice(0, 200)))));
    p.stdin.on('error', () => {});
    p.stdin.end(input);
  });
}

function polish(x, text) {
  const n = Math.floor(x.length / FRAME);
  const level = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    for (let k = i * FRAME; k < (i + 1) * FRAME; k += 1) sum += x[k] * x[k];
    level[i] = Math.sqrt(sum / FRAME);
  }
  const max = Math.max(...level);
  const floor = Math.max(max * 0.03, 0.002);

  // Puhejaksot, joiden välissä on vähintään 250 ms hiljaisuutta.
  const parts = [];
  for (let i = 0; i < n; i += 1) {
    if (level[i] <= floor) continue;
    const last = parts.at(-1);
    if (last && i - last.to <= 25) last.to = i;
    else parts.push({ from: i, to: i });
  }
  for (const p of parts) p.peak = Math.max(...level.subarray(p.from, p.to + 1));
  let cut = 0;
  // Yhden sanan sisällä ei ole näin pitkää taukoa. Pidemmässä tekstissä poistetaan vain hiljainen, lyhyt ääni.
  const single = !text.includes(' ');
  const noise = (p) => single || (p.to - p.from < 20 && db(p.peak) < db(max) - 9);
  while (parts.length > 1 && noise(parts.at(-1))) { parts.pop(); cut += 1; }

  // Loppuun jää 120 ms, jotta heikko loppuäänne ei katkea.
  const from = Math.max(0, parts[0].from - 5) * FRAME;
  const to = Math.min(n, parts.at(-1).to + 13) * FRAME;
  const y = x.slice(from, to);

  const loud = [...level.subarray(parts[0].from, parts.at(-1).to + 1)].filter((v) => v > max * 0.1);
  const rms = Math.sqrt(loud.reduce((s, v) => s + v * v, 0) / loud.length);
  let top = 0;
  for (const v of y) top = Math.max(top, Math.abs(v));
  const gain = Math.min(10 ** ((TARGET_DB - db(rms)) / 20), PEAK / top);
  const fade = Math.min(FRAME * 3, y.length);
  for (let i = 0; i < y.length; i += 1) y[i] *= gain * Math.min(1, (y.length - i) / fade, (i + 1) / FRAME);
  return { y, cut };
}

const state = JSON.parse(readFileSync('audio/_tila.json', 'utf8'));
const speech = allSpeech();
mkdirSync(RAW, { recursive: true });
const hashes = {};
const cuts = [];
const missing = [];
const queue = speech.values();

async function work() {
  for (const { id, text } of queue) {
    const file = `audio/${id}.mp3`;
    const raw = `${RAW}/${id}.mp3`;
    // Tiiviste kertoo, onko tiedosto suoraan Azuresta vai jo viimeistelty.
    if (existsSync(file) && sha8(readFileSync(file)) === state[id]?.split(' ')[1]) renameSync(file, raw);
    if (!existsSync(raw)) { missing.push(text); continue; }
    const pcm = await ffmpeg(['-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), 'pipe:1'], readFileSync(raw));
    const { y, cut } = polish(new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length)), text);
    if (cut) cuts.push(text);
    const out = await ffmpeg(['-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', 'pipe:0',
      '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', 'pipe:1'], Buffer.from(y.buffer));
    writeFileSync(file, out);
    hashes[id] = sha8(out);
  }
}

try {
  await Promise.all(Array.from({ length: 8 }, work));
  const ids = Object.keys(hashes).sort();
  const v = createHash('sha256').update(ids.map((id) => id + hashes[id]).join()).digest('hex').slice(0, 8);
  writeFileSync('audio/index.json', JSON.stringify({ v, source: 'Microsoft Azure Speech', ids }));
  console.log(`${ids.length} äänitettä viimeistelty. Ylimääräinen ääni poistettu: ${cuts.join(', ') || 'ei yhtään'}.`);
  if (missing.length) console.log(`Puuttuu ${missing.length}: ${missing.slice(0, 10).join(', ')}`);
  console.log('Aja vielä: node tools/build-sw.mjs');
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
