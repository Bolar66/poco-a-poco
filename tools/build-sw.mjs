// Päivittää sw.js:n tiedostolistan ja version: node tools/build-sw.mjs
// Versio lasketaan sisällöstä, joten puhelin hakee päivityksen vain, kun jokin on oikeasti muuttunut.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(join(dirname(fileURLToPath(import.meta.url)), '..'));

const walk = (dir) => readdirSync(dir).sort().flatMap((f) => {
  const p = `${dir}/${f}`;
  return statSync(p).isDirectory() ? walk(p) : [p];
});

const files = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'fonts', 'icons', 'img'].flatMap(walk)]
  .filter((f) => !/\/[_.]/.test(f));
if (existsSync('audio/index.json')) files.push('audio/index.json');

const sw = readFileSync('sw.js', 'utf8');
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(f));
hash.update(sw.replace(/^const (VERSION|FILES) = .*$/gm, ''));
const version = hash.digest('hex').slice(0, 12);

writeFileSync('sw.js', sw
  .replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`)
  .replace(/^const FILES = .*$/m, `const FILES = ${JSON.stringify(files)};`));
console.log(`Versio ${version}, ${files.length} tiedostoa.`);
