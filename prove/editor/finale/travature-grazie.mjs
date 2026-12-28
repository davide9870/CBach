// Uso: node prove/editor/finale/travature-grazie.mjs     (serve uscita/web e playwright)
// Make Unbeamed, Beam Together e Reset Beaming sulle acciaccature.
import { pagina } from '../pagina.mjs';
import { leggi } from '../../../script/llll.js';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const q = (n) => `[0 [${n} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4]] [g ${[7200, 7400, 7600, 7700].map(q).join('')}] [1/8 [6000 100]] [1/8 [6200 100]] [-3/4] ] ]`);
const w = () => p.waitForTimeout(900), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => base.accendi(true)); await w();
// Quante acciaccature in ogni gruppo, e il flag della misura.
// Quante acciaccature per tratto: ciò che bach ha nell'albero.
const gruppi = async () => {
  const fuori = [], nota = (x) => Array.isArray(x) && /^-?\d+\/\d+$/.test(x[0]);
  const cerca = (x) => {
    if (!Array.isArray(x)) return; if (!x.includes('g')) return x.forEach(cerca);
    let sciolte = 0; const chiudi = () => { if (sciolte) fuori.push(sciolte); sciolte = 0; };
    for (const y of x) { if (nota(y)) sciolte++; else if (Array.isArray(y) && y[0] !== 'leveltype') { chiudi(); fuori.push(y.filter(nota).length); } }
    chiudi();
  };
  cerca(leggi(await f(() => base.testo()))); return fuori.join(' ');
};
const note = () => f(() => base.musica()[0][0].accordi.map((a) => a.note.map((n) => n.cents).join()).join(' '));
const cambia = async (come, indici) => { const r = await f(([c, i]) => { base.scegli(i.map((indice) => ({ voce: 1, misura: 1, indice }))); return base.travature.cambia(c); }, [come, indici]); await w(); return r.ok; };
const foto = (n) => p.screenshot({ path: `/tmp/h/tg-${n}.png`, clip: { x: 0, y: 100, width: 600, height: 200 } });
const prima = await note(), primo = await gruppi(); await foto(1);
ok(primo === '4', 'all’inizio un gruppo di quattro', primo);
ok(await cambia('break', [1, 2, 3, 4]) && await gruppi() === '1 1 1 1', 'Make Unbeamed: quattro codette', await gruppi()); await foto(2);
ok(await note() === prima, 'note invariate', await note());
ok(await cambia('join', [2, 3]) && await gruppi() === '1 2 1', 'Beam Together sulle due di mezzo', await gruppi()); await foto(3);
ok(await cambia('reset', [1]) && await gruppi() === '4', 'Reset Beaming le ridà unite', await gruppi());
ok(await cambia('break', [2]) && await gruppi() === '1 1 2', 'si stacca una sola nota', await gruppi());
await f(() => base.annulla()); await w();
ok(await gruppi() === '4', 'un Cmd Z torna indietro', await gruppi());
ok(await cambia('break', [5, 6]) , 'le note vere continuano a funzionare');
ok(!errori.length, 'nessun errore', errori.join(' '));
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
