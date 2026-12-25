// Fabrique la version jouable (index.html, sw.js, dist/) a partir de src/.   Usage : node construire.mjs
// Aucune dependance. Les modules sont reunis en un script classique et les donnees mises en base64,
// parce qu'un navigateur refuse les modules et fetch() sur une page ouverte depuis le disque.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { PROTOS } from './src/modeles/modeles.mjs';
import { fabriquer as metro } from './src/modeles/metro.mjs';
const ROOT = fileURLToPath(new URL('./', import.meta.url)), SRC = ROOT+'src/', OUT = ROOT+'dist/';
const text = f => readFileSync(SRC+f, 'utf8'), b64 = f => readFileSync(SRC+f).toString('base64');
rmSync(OUT, { recursive:true, force:true }); mkdirSync(OUT);

// donnees, regroupees en paquets d'environ 2 Mo
const data = { 'world.json': b64('assets/world.json'), 'geo.gz': JSON.parse(text('assets/geo.json')).gz };
{ // objets remodeles : sculptes ici, ranges en binaire (lu par js/modeles.js)
  const poses = JSON.parse(text('modeles/poses.json')), protos = {}, L = []; for (const k of new Set(poses.map(p => p.proto).filter(Boolean))) { const { b, ...e } = PROTOS[k]().octets(); protos[k] = e; L.push(b); }
  const j = Buffer.from(JSON.stringify({ protos, poses })), t = Buffer.alloc(4); t.writeUInt32LE(j.length); data['modeles.gz'] = gzipSync(Buffer.concat([t, j, Buffer.alloc((4-(4+j.length)%4)%4), ...L]), { level:9 }).toString('base64');
}
{ // lieu cache : une dizaine de secondes de calcul, gardees en memoire tant que ses sources ne changent pas
  const h = createHash('sha256'); for (const f of ['modeles/metro.mjs','modeles/atelier.mjs','js/mannequins.js']) h.update(text(f)); const cache = `${tmpdir()}/hors-saison-metro-${h.digest('hex').slice(0,16)}`;
  if (!existsSync(cache)) writeFileSync(cache, gzipSync(metro(), { level:9 })); data['metro.gz'] = readFileSync(cache).toString('base64');
}
for (const [k, v] of Object.entries(JSON.parse(text('assets/lm.json')))) data[`lm/${k}.webp`] = v;
for (const f of readdirSync(SRC+'assets/tex').sort()) data[`tex/${f}`] = b64('assets/tex/'+f);
const packs = [{}]; let size = 0;
for (const k in data) { if (size && size+data[k].length > 2e6) { packs.push({}); size = 0; } packs.at(-1)[k] = data[k]; size += data[k].length; }
const files = {}; packs.forEach((p, i) => { files[`dist/donnees-${String(i).padStart(2,'0')}.js`] = `HS_DONNEES(${JSON.stringify(p)});\n`; });

// code : chaque module devient une fonction qui renvoie ses exports
const MODULES = ['shaders','donnees','mannequins','teles','objets','modeles','metro','porteur','doree','particules','ombre','engine','world','cameraman','audio','lens','ordi','gestes','main'];
let js = `'use strict';\nwindow.HS_PAQUETS = ${packs.length};\n`;
for (const m of MODULES) {
  const names = []; const code = text(`js/${m}.js`)
    .replace(/^import \* as (\w+) from '\.\/(\w+)\.js';/gm, 'const $1 = M_$2;')
    .replace(/^import (\{[^}]*\}) from '\.\/(\w+)\.js';/gm, 'const $1 = M_$2;')
    .replace(/^export (?=(?:const|let|class|function|async function) (\w+))/gm, (_, n) => { names.push(n); return ''; });
  if (/^\s*(import|export)\b/m.test(code)) throw Error(`import ou export non reconnu dans ${m}.js`);
  js += `const M_${m} = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();\n`;
}
files['dist/jeu.js'] = js;
files['index.html'] = text('index.html').replace('url(VT323.woff2)', `url(data:font/woff2;base64,${b64('VT323.woff2')})`);

const hash = createHash('sha256'); for (const f in files) hash.update(f).update(files[f]);
files['sw.js'] = text('sw.js').replace('__VERSION__', 'hors-saison-'+hash.digest('hex').slice(0,12)).replace('__FICHIERS__', JSON.stringify(['./', ...Object.keys(files)]));
for (const f in files) writeFileSync(ROOT+f, files[f]);
console.log(`${packs.length} paquets, ${(Object.values(files).reduce((a, s) => a+s.length, 0)/1e6).toFixed(1)} Mo`);
