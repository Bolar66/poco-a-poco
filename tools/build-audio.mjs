// Tuottaa ääntämiset Azure Speechillä. Ohjeet: AANET.md
//   node tools/build-audio.mjs --naytteet            muutama näyte kummallakin äänellä
//   node tools/build-audio.mjs                       kaikki äänet (jatkaa siitä, mihin jäi)
//   node tools/build-audio.mjs --uudestaan "el pan|hola"  valitut tekstit uudelleen
//   node tools/build-audio.mjs --lista               mitä tuotettaisiin, ei yhteyttä Azureen
// Valinnat: --nainen <ääni> --mies <ääni> --alue <alue> --tahti <pyyntöä minuutissa>
//
// Avain kysytään terminaalissa tai luetaan ympäristömuuttujasta AZURE_SPEECH_KEY.
// Sitä ei kirjoiteta tiedostoon eikä tulosteta.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync, renameSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allSpeech } from '../js/speech-list.js';

process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const VOICES = { f: opt('nainen', 'es-ES-Ximena:DragonHDLatestNeural'), m: opt('mies', 'es-ES-Tristan:DragonHDLatestNeural') };
const FORMAT = 'audio-24khz-96kbitrate-mono-mp3';
const BYTES_PER_SECOND = 12000;
const DIR = 'audio';
const STATE = `${DIR}/_tila.json`;
const perMinute = Math.max(1, Number(opt('tahti', 200)) || 200);
const WORKERS = 4;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

for (const v of Object.values(VOICES)) {
  if (!/^es-ES-[A-Za-z0-9:.-]+$/.test(v)) { console.error(`Ääni ${v} ei ole Espanjan espanjan (es-ES) ääni.`); process.exit(1); }
}

const speech = allSpeech();
if (flag('lista')) {
  const chars = speech.reduce((n, s) => n + s.text.length, 0);
  console.log(speech.map((s) => `${s.id} ${s.voice} ${s.text}`).join('\n'));
  console.log(`\n${speech.length} äänitettä, ${chars} merkkiä.`);
  process.exit(0);
}

async function askHidden(question) {
  process.stdout.write(question);
  if (!process.stdin.isTTY) throw new Error('Aja skripti omassa terminaalissa tai aseta AZURE_SPEECH_KEY.');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  let value = '';
  return new Promise((resolve) => {
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (ch === '\r' || ch === '\n') {
          process.stdin.off('data', onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write(`(${value.length} merkkiä)\n`);
          resolve(value);
          return;
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    process.stdin.on('data', onData);
  });
}

async function credentials() {
  let region = opt('alue', process.env.AZURE_SPEECH_REGION || '');
  if (!region) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    region = (await rl.question('Alue (Enter = swedencentral): ')).trim() || 'swedencentral';
    rl.close();
  }
  region = region.toLowerCase().replace(/\s+/g, '');
  if (!/^[a-z0-9]+$/.test(region)) throw new Error('Alueen nimi on esimerkiksi swedencentral.');
  const key = (process.env.AZURE_SPEECH_KEY || await askHidden('Avain, KEY 1 (ei näy ruudulla): ')).trim();
  if (!/^[A-Za-z0-9]{20,}$/.test(key)) throw new Error('Avain ei näytä oikealta. Kopioi KEY 1 uudelleen.');
  return { base: `https://${region}.tts.speech.microsoft.com/cognitiveservices`, key };
}

const xml = (s) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

const isHd = (voice) => voice.includes(':');

function ssml(text, voice) {
  const word = text.split(' ').length <= 2;
  // Piste päättää irrallisen sanan laskevaan sävelkulkuun, kuten puheessa.
  const said = xml(/[.!?…]$/.test(text) ? text : `${text}.`);
  // HD-äänet päättelevät kielen tekstistä. <lang> pakottaa espanjan, ettei esimerkiksi "once" tule englanniksi.
  // Ne eivät tue prosody-elementtiä. Matala temperature pitää yksittäiset sanat tasaisina.
  const [params, body] = isHd(voice)
    ? [` parameters="temperature=${word ? 0.5 : 0.8}"`, `<lang xml:lang="es-ES">${said}</lang>`]
    : ['', `<prosody rate="${word ? '-10%' : '-4%'}">${said}</prosody>`];
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="es-ES"><voice name="${voice}"${params}>${body}</voice></speak>`;
}

// Bittinopeus on vakio, joten kesto saadaan koosta. Rajat ovat väljät: ne paljastavat
// katkenneen äänen tai ylimääräisen puheen, joita HD-äänet joskus tuottavat.
const seconds = (buf) => buf.length / BYTES_PER_SECOND;
const oddLength = (buf, text) => seconds(buf) < 0.25 + 0.03 * text.length || seconds(buf) > 2.2 + 0.14 * text.length;

async function synthChecked(auth, text, voice) {
  let buf;
  for (let i = 0; i < 3; i += 1) {
    buf = await synth(auth, text, voice);
    if (!oddLength(buf, text)) return { buf, odd: false };
  }
  return { buf, odd: true };
}

let nextSlot = 0;
async function pace() {
  const at = Math.max(Date.now(), nextSlot);
  nextSlot = at + 60000 / perMinute;
  await wait(at - Date.now());
}

async function synth({ base, key }, text, voice) {
  for (let attempt = 1; ; attempt += 1) {
    let res;
    await pace();
    try {
      res = await fetch(`${base}/v1`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: {
        'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': FORMAT, 'User-Agent': 'audio-builder',
      }, body: ssml(text, voice) });
    } catch (e) {
      if (attempt >= 5) throw new Error(`Yhteys ei toimi: ${e.message}`);
      await wait(3000 * attempt);
      continue;
    }
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 500) return buf;
      throw new Error(`Ääni jäi tyhjäksi: ${text}`);
    }
    if (res.status === 401) throw new Error('Azure hylkäsi avaimen. Tarkista KEY 1 ja alue.');
    if (attempt >= 8 || (res.status !== 429 && res.status < 500)) {
      const why = (await res.text().catch(() => '')).slice(0, 200) || res.headers.get('x-microsoft-reason') || '';
      const hint = isHd(voice) && [400, 403].includes(res.status) ? '\nHD-äänet voivat vaatia Standard S0 -tason (AANET.md, kohta 2).' : '';
      throw new Error(`Azure vastasi virheellä ${res.status} tekstiin "${text}". ${why}${hint}`);
    }
    await wait(res.status === 429 ? 15000 : 3000 * attempt);
  }
}

function writeIndex(done) {
  // Versio vaihtuu, kun äänet vaihtuvat, jotta puhelin ei soita vanhoja tiedostoja.
  const ids = speech.map((s) => s.id).filter((id) => done[id]).sort();
  const v = createHash('sha256').update(ids.map((id) => id + done[id]).join()).digest('hex').slice(0, 8);
  writeFileSync(`${DIR}/index.json`, JSON.stringify({ v, source: 'Microsoft Azure Speech', ids }));
}

try {
  const auth = await credentials();

  if (flag('naytteet')) {
    mkdirSync('aaninaytteet', { recursive: true });
    const texts = ['el pan', 'once', 'la cerveza', 'gracias', '¿Dónde está el baño?', 'Buenos días. ¿Qué va a tomar?', 'Un café con leche y una tostada, por favor.'];
    for (const [who, voice] of [['nainen', VOICES.f], ['mies', VOICES.m]]) {
      for (const [i, text] of texts.entries()) {
        const { buf } = await synthChecked(auth, text, voice);
        const name = `${who}-${i + 1}-${text.normalize('NFD').replace(/[^A-Za-z ]/g, '').trim().replace(/ +/g, '-').toLowerCase()}.mp3`;
        writeFileSync(`aaninaytteet/${name}`, buf);
        console.log(name);
      }
    }
    console.log('\nNäytteet ovat kansiossa aaninaytteet.');
    process.exit(0);
  }

  mkdirSync(DIR, { recursive: true });
  // Tilatiedosto muistaa, millä äänellä mikin tiedosto on tehty, ja tiedoston tiivisteen.
  const done = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
  for (const id of Object.keys(done)) if (!existsSync(`${DIR}/${id}.mp3`) || statSync(`${DIR}/${id}.mp3`).size < 500) delete done[id];
  const again = opt('uudestaan', '');
  const todo = again ? speech.filter((s) => again.split('|').includes(s.text)) : speech.filter((s) => done[s.id]?.split(' ')[0] !== VOICES[s.voice]);
  if (again && !todo.length) throw new Error(`Sovelluksessa ei ole tekstiä "${again}". Kaikki tekstit: --lista`);
  console.log(`${speech.length} äänitettä, tehdään ${todo.length}. Keskeytä: Ctrl+C. Sama komento jatkaa siitä, mihin jäi.`);

  const odd = [];
  let ready = 0;
  const queue = todo.values();
  const work = async () => {
    for (const s of queue) {
      const r = await synthChecked(auth, s.text, VOICES[s.voice]);
      if (r.odd) odd.push(`${seconds(r.buf).toFixed(1)} s  ${s.text}  (audio/${s.id}.mp3)`);
      writeFileSync(`${DIR}/_${s.id}.osa`, r.buf);
      renameSync(`${DIR}/_${s.id}.osa`, `${DIR}/${s.id}.mp3`);
      done[s.id] = `${VOICES[s.voice]} ${createHash('sha256').update(r.buf).digest('hex').slice(0, 8)}`;
      writeFileSync(STATE, JSON.stringify(done));
      ready += 1;
      if (ready % 10 === 0) writeIndex(done);
      process.stdout.write(`\r${ready}/${todo.length}  ${s.text.slice(0, 50).padEnd(50)}`);
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, work));
  const valid = new Set(speech.map((s) => s.id));
  for (const f of readdirSync(DIR)) if (/^[0-9a-f]{16}\.mp3$/.test(f) && !valid.has(f.slice(0, 16))) unlinkSync(`${DIR}/${f}`);
  writeIndex(done);
  console.log('\nKaikki äänet ovat valmiina. Aja vielä: node tools/polish-audio.mjs');
  if (odd.length) {
    writeFileSync(`${DIR}/_tarkista.txt`, `${odd.join('\n')}\n`);
    console.log(`Kesto on epätavallinen ${odd.length} äänitteessä. Kuuntele ne: audio/_tarkista.txt`);
  }
} catch (e) {
  console.error(`\n${e.message}`);
  process.exit(1);
}
