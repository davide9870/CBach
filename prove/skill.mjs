// Uso: node prove/skill.mjs   (dopo bash compila/web.sh)
// Esegue ogni esempio di skill/riferimenti/formato.md nel motore: nessun errore,
// nessun avviso, almeno una nota, e lo stesso contenuto dopo un giro completo.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { avviaNode } from '../skill/strumenti/motore-node.mjs';
const radice = fileURLToPath(new URL('..', import.meta.url)), pagina = radice + 'uscita/web';
const motore = await avviaNode(pagina), { leggiBrano, unisci } = await import(pagina + '/condividi.js');
const testo = readFileSync(radice + 'skill/riferimenti/formato.md', 'utf8');
let avvisi = [], fallite = 0, n = 0; motore.su('console', (o, l, t) => { if (l) avvisi.push(t); });
for (const [, genere, , tipoM, corpo] of testo.matchAll(/^```(roll|score|(messaggi) (roll|score))\n([\s\S]*?)^```/gm)) {
  const tipo = tipoM ?? genere, o = motore.crea(tipo); motore.misura(o, 1000, 400); avvisi = []; n++;
  for (const m of tipoM ? corpo.trim().split('\n') : [corpo.replace(/\s+/g, ' ').trim()]) {
    const prima = avvisi.length, r = motore.invia(o, 0, m); motore.avanza(600); motore.disegna(o);
    if (r.esito || avvisi.length > prima) { fallite++; console.log('NO ', m, r.errore, avvisi.slice(prima)); }
  }
  const b = leggiBrano(motore, o), p = motore.crea(tipo); motore.invia(p, 0, unisci(b)); motore.avanza(600);
  if (!/\d{4}\. /.test(b.corpo) || leggiBrano(motore, p).corpo !== b.corpo) { fallite++; console.log('NO  il giro cambia', b.corpo.slice(0, 300)); }
  else console.log('ok ', tipo, b.corpo.slice(0, 330));
}
console.log(`${n} esempi, ${fallite} errori`); process.exitCode = fallite || n < 10 ? 1 : 0;
