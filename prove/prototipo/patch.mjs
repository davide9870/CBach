// Uso: node prove/prototipo/patch.mjs     (dopo compila/web.sh; serve playwright)
// Prende i roll e gli score veri salvati nelle patch di bach, circa 1170, e per ognuno:
// apri, esporta in .txt e in .llll, riapri. Il contenuto deve tornare uguale, numero per numero.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apri } from '../ascolto/banco.mjs';
const qui = new URL('../..', import.meta.url).pathname, cartella = mkdtempSync(join(tmpdir(), 'patch-'));
execFileSync('python3', ['-I', join(qui, 'strumenti/estrai-patch.py'), join(qui, 'esterni/bach'), cartella]);
const file = readdirSync(cartella).sort(), pagine = await Promise.all([1, 2, 3, 4].map(() => apri(join(qui, 'uscita/web'))));

// Qui è bach a non ridare lo stesso testo, anche con il suo formato .llll.
const NOTI = {
  'roll-0065.txt': 'valore iniziale di uno slot fuori dai suoi limiti: bach lo riporta nei limiti',
  'roll-0353.txt': 'accordi con lo stesso onset: si scambiano di posto a ogni apertura',
  'roll-0391.txt': 'come sopra', 'roll-0392.txt': 'come sopra', 'roll-0393.txt': 'come sopra',
  'score-0453.txt': 'durate legate: la prima apertura le divide in un altro modo, poi restano così',
};
const male = []; let prossimo = 0;
await Promise.all(pagine.map(async ({ p }) => {
  while (prossimo < file.length) {
    const f = file[prossimo++], t = f.split('-')[0], esito = await p.evaluate(async ([t, testo]) => {
      const { apriLlll, scriviLlll, testoLlll } = await import('./llll.js'), a = motore.crea(t), b = motore.crea(t);
      try {
        apriLlll(motore, a, t, new TextEncoder().encode(testo)); const prima = testoLlll(motore, a);
        for (const e of ['txt', 'llll']) {
          apriLlll(motore, b, t, scriviLlll(motore, a, e)); const dopo = testoLlll(motore, b); if (dopo === prima) continue;
          let i = 0; while (dopo[i] === prima[i]) i++; return `.${e}\n  prima …${prima.slice(Math.max(0, i - 80), i + 80)}…\n  dopo  …${dopo.slice(Math.max(0, i - 80), i + 80)}…`;
        }
      } catch (e) { return e.message; } finally { motore.distruggi(a); motore.distruggi(b); }
      return '';
    }, [t, readFileSync(join(cartella, f), 'utf8')]);
    if (esito && !NOTI[f]) male.push(`${f} ${esito}`); if (!esito && NOTI[f]) male.push(`${f} ora torna uguale: toglilo da NOTI`);
  }
}));
for (const m of male) console.log(`FALLITA ${m}`);
console.log(`${file.length} file: ${file.length - male.length - Object.keys(NOTI).length} identici, ${Object.keys(NOTI).length} con differenze note di bach, ${male.length} falliti`);
await Promise.all(pagine.map((b) => b.chiudi())); process.exit(male.length || file.length < 1000 ? 1 : 0);
