#!/usr/bin/env node
// quantizza.mjs — dal roll allo score con i due quantizzatori di bach-notazione (cartella ../quantizza).
// Ingresso e uscita sono llll di bach. Non usa il motore di bach: lo score prodotto va controllato con bach.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const carica = createRequire(import.meta.url);
const M = carica('../quantizza/musica.js'), Q = carica('../quantizza/quantizza.js'), X = carica('../quantizza/esporta.js'), P = carica('../quantizza/da-pulsazioni.js');

const USO = `Uso:
  quantizza.mjs soluzioni roll.txt [opzioni]          elenca le soluzioni, con tempo e scarti
  quantizza.mjs score roll.txt --n 0 -o score.txt     scrive l'llll dello score della soluzione n
Opzioni:
  --modo find|given|pulses   (find: Find tempo; given: Given tempo, vuole --tempo; pulses: Pulses, dalle curve d'ampiezza)
  --tempo 60   --ts 4   --bpm 48-108   --div 1,2,3,4   --peso 1 (più alto = più leggibile)
Il roll si dà come llll di bach ('-' = dall'ingresso standard).`;
// nomi mostrati, in inglese; gli algoritmi restano invariati
const NOMI = { unico: 'single tempo', curva: 'tempo curve', sezioni: 'sections', dominante: 'dominant voice', dato: 'given tempo' };
const fine = (t) => { console.error(t); process.exit(1); };
const [comando, file, ...resto] = process.argv.slice(2), op = {};
for (let i = 0; i < resto.length; i += 2) { if (!/^(--(modo|tempo|ts|bpm|div|peso|n)|-o)$/.test(resto[i]) || resto[i + 1] === undefined) fine(USO); op[resto[i].replace(/^-+/, '')] = resto[i + 1]; }
if (!['soluzioni', 'score'].includes(comando) || !file) fine(USO);

try {
  const d = M.daRoll(readFileSync(file === '-' ? 0 : file, 'utf8'));
  for (const a of d.avvisi ?? []) console.error(`avviso: ${a}`);
  const modo = op.modo ?? (op.tempo ? 'given' : 'find'), note = M.effettive(d, true).filter((n) => !n.mute);
  if (!note.length) fine('il roll non ha note da quantizzare');
  const [bpm0, bpm1] = (op.bpm ?? '48-108').split('-').map(Number);
  const o = { bpm0, bpm1, ts: +(op.ts ?? 4), peso: +(op.peso ?? 1), div: (op.div ?? '1,2,3,4').split(',').map(Number) };
  let sol;
  if (modo === 'given') { if (!op.tempo) fine('il modo given vuole --tempo'); sol = Q.data(note, { bpm: +op.tempo, ts: o.ts }, o); }
  else if (modo === 'find') { const L = Q.cerca(note, o); sol = L.filter((x) => x.punti < L[0].punti + .9).slice(0, 6); }
  else if (modo === 'pulses') {
    const p = P(d), c = p.pulsa(note) && p.curve(note); if (!c) fine('nessuna curva d\'ampiezza pulsa abbastanza: usa il modo find');
    sol = p.Q.quantizza(c.P, c.end, { bpm0, bpm1, peso: Math.max(.05, o.peso) }).R.filter((x) => x.modo !== 'secondi' && x.modo !== 'voci').map((x) => p.daPulsazioni(x, c));
    if (!sol.length) fine('le pulsazioni sono troppo irregolari per una griglia: usa il modo find');
  } else fine(USO);

  if (comando === 'soluzioni') console.log(JSON.stringify(sol.map((s, n) => ({ n, modo: NOMI[s.modo] ?? s.modo, tempo: s.bpm, medianoMs: Math.round(s.mediano), massimoMs: s.puls ? undefined : Math.round(s.massimo), quartiIrregolari: s.irregolari, quarti: s.quarti, battute: s.score.battute.length })), null, 1));
  else {
    const s = sol[+(op.n ?? 0)] ?? fine(`ci sono ${sol.length} soluzioni, da 0 a ${sol.length - 1}`);
    s.score.voci ??= d.voci;
    const testo = X.bachScore(s.score, s.puls ? { ...d, voci: s.score.voci } : d);
    op.o ? writeFileSync(op.o, testo) : process.stdout.write(testo);
  }
} catch (e) { fine(`errore: ${e.message}`); }
