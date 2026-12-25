#!/usr/bin/env node
// bach.mjs — bach.roll e bach.score da riga di comando, con lo stesso motore
// della pagina. Serve a Claude per controllare un llll prima di mostrarlo, per
// modificarlo con i messaggi di bach e per esportarlo.
import { existsSync } from 'node:fs';
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { avviaNode } from './motore-node.mjs';

const USO = `Uso:
  bach.mjs roll|score [file.txt|file.llll|-] [opzioni]
  bach.mjs aiuto roll|score [parola]
  bach.mjs pagina cartella      copia la pagina lì e stampa l'elenco dei file, per creare l'artifact

  -a nome=valore   attributo, impostato prima di aprire il file (tonedivision=8)
  -m "messaggio"   messaggio di bach; si ripete, nell'ordine
  -o file          .txt .llll .musicxml .xml .mid .png; si ripete
  -e "opzioni"     attributi per l'esportazione che segue ("@view scroll")
  --tutto          stampa anche l'intestazione (chiavi, voci, slot)
Senza -o stampa il contenuto. Le risposte di bach precedono il contenuto.`;

const qui = fileURLToPath(new URL('.', import.meta.url));
// Nella skill la pagina è in app/; nel repository in uscita/web.
const pagina = [join(qui, '../app'), join(qui, '../../uscita/web')].find((c) => existsSync(join(c, 'motore.js')));
const FORMATI = { '.musicxml': 'musicxml', '.xml': 'musicxml', '.mid': 'midi', '.midi': 'midi', '.png': 'png' };
const fine = (testo) => { console.error(testo); process.exit(1); };
const modulo = (nome) => import(pathToFileURL(join(pagina, nome)).href);

async function aiuto(tipo, parola = '') {
  const r = JSON.parse(await readFile(join(pagina, 'riferimento.json'), 'utf8'))[tipo] ?? fine(USO), p = parola.toLowerCase();
  const esatte = [...r.m, ...r.a].filter((x) => x[0].toLowerCase() === p);
  for (const [nome, sunto, ...resto] of esatte) {
    const testo = resto.filter((x) => typeof x === 'string' && x).join('\n  ');
    const argomenti = (Array.isArray(resto[0]) ? resto[0] : []).map(([n, t, f]) => `${n} (${t}${f === '1' ? ', facoltativo' : ''})`).join(', ');
    console.log(`${nome} — ${sunto}${argomenti ? `\n  argomenti: ${argomenti}` : ''}\n  ${testo}\n`);
  }
  if (esatte.length) return;
  for (const [titolo, elenco] of [['Messaggi', r.m], ['Attributi', r.a]]) {
    const v = elenco.filter((x) => `${x[0]} ${x[1]}`.toLowerCase().includes(p));
    if (v.length) console.log(`${titolo}\n${v.map(([n, s]) => `  ${n} — ${s}`).join('\n')}`);
  }
}

// Le immagini le disegna un browser: qui solo Chromium di Playwright, se c'è.
async function immagine(tipo, attributi, testo, opzioni) {
  let chromium;
  try { const { createRequire } = await import('node:module'); ({ chromium } = createRequire(join(process.cwd(), 'x.js'))('playwright')); } catch { throw new Error('per il PNG serve Playwright; in alternativa si esporta dalla pagina'); }
  const { createServer } = await import('node:http');
  const TIPI = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png' };
  const servo = createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><title>bach</title>');
    try { const b = await readFile(join(pagina, p)); r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
  });
  await new Promise((f) => servo.listen(0, '127.0.0.1', f));
  const b = await chromium.launch();
  try {
    const p = await b.newPage(); await p.goto(`http://127.0.0.1:${servo.address().port}/`);
    return Buffer.from(await p.evaluate(async ([tipo, attributi, testo, opzioni]) => {
      const [{ avvia }, { esporta }] = await Promise.all([import('/motore.js'), import('/esporta.js')]);
      const m = await avvia(), o = m.crea(tipo); m.misura(o, 1000, 400);
      for (const [n, v] of attributi) m.cambia(o, n, v);
      const r = m.invia(o, 0, testo); if (r.esito) throw new Error(r.errore);
      m.avanza(600); m.disegna(o); return Array.from(esporta(m, o, 'png', opzioni));
    }, [tipo, attributi, testo, opzioni]));
  } finally { await b.close(); servo.close(); }
}

async function copiaPagina(dove) {
  if (!dove) fine(USO);
  const radice = resolve(dove); if (existsSync(radice) && (await readdir(radice)).length) fine(`${radice} non è vuota`);
  await cp(pagina, radice, { recursive: true });
  const voci = (await readdir(radice, { recursive: true, withFileTypes: true })).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name)).sort();
  console.log(JSON.stringify(voci.map((path) => ({ as: path.slice(radice.length + 1).split(sep).join('/'), path }))));
}

async function lavora([tipo, ...resto]) {
  const attributi = [], messaggi = [], uscite = []; let file = null, tutto = false, opzioni = '';
  while (resto.length) {
    const x = resto.shift(), valore = () => resto.shift() ?? fine(`manca il valore di ${x}`);
    if (x === '-a') { const v = valore(), i = v.indexOf('='); if (i < 1) fine('-a vuole nome=valore'); attributi.push([v.slice(0, i), v.slice(i + 1)]); }
    else if (x === '-m') messaggi.push(valore());
    else if (x === '-e') opzioni = valore();
    else if (x === '-o') { uscite.push([valore(), opzioni]); opzioni = ''; }
    else if (x === '--tutto') tutto = true;
    else if (file === null && (x === '-' || !x.startsWith('-'))) file = x;
    else fine(USO);
  }
  for (const [f] of uscite) if (!FORMATI[extname(f)] && !['.txt', '.llll'].includes(extname(f))) fine(`formato sconosciuto: ${f}`);

  const registro = console.error; console.error = () => {};   // bach saluta all'avvio
  const motore = await avviaNode(pagina); console.error = registro;
  const [{ apriLlll, scriviLlll }, { esporta }, { leggiBrano, unisci, creaAttributi }] = await Promise.all(['llll.js', 'esporta.js', 'condividi.js'].map(modulo));
  let errori = 0;
  motore.su('console', (o, livello, testo) => { if (livello) console.error(`bach: ${testo}`); });
  const o = motore.crea(tipo); motore.misura(o, 1000, 400);
  for (const [n, v] of attributi) { const r = motore.cambia(o, n, v); if (r.esito) fine(`${n}: ${r.errore}`); }
  if (file !== null) {
    const byte = file === '-' ? Buffer.concat(await Array.fromAsync(process.stdin)) : await readFile(file);
    await apriLlll(motore, o, tipo, new Uint8Array(byte));
  }
  motore.avanza(600); motore.disegna(o);
  motore.su('uscita', (x, uscita, testo) => { if (x === o) console.log(`uscita ${uscita}: ${testo}`); });
  for (const m of messaggi) {
    const r = motore.invia(o, 0, m); motore.avanza(600); motore.disegna(o);
    if (r.esito) { errori++; console.error(`non riuscito: ${m}\n  ${r.errore}`); }
  }
  for (const [f, op] of uscite) {
    const nome = FORMATI[extname(f)];
    const byte = !nome ? await scriviLlll(motore, o, extname(f).slice(1))
      : nome === 'png' ? await immagine(tipo, Object.entries(creaAttributi(motore, tipo)(o)), unisci(leggiBrano(motore, o)), op) : esporta(motore, o, nome, op);
    await writeFile(f, byte); console.log(`scritto ${f} (${byte.length} byte)`);
  }
  if (!uscite.length) { const b = leggiBrano(motore, o); console.log(tutto ? unisci(b) : b.corpo); }
  process.exitCode = errori ? 1 : 0;
}

const [primo, ...altri] = process.argv.slice(2);
if (!pagina) fine('manca la pagina: nella skill è in app/, nel repository si crea con compila/web.sh');
try {
  if (primo === 'aiuto') await aiuto(...altri);
  else if (primo === 'pagina') await copiaPagina(...altri);
  else if (primo === 'roll' || primo === 'score') await lavora([primo, ...altri]);
  else fine(USO);
} catch (e) { fine(`errore: ${e.message}`); }
