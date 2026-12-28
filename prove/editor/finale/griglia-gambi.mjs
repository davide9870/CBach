// «Flip Stem» non sposta la griglia: i tempi restano sulle note.
import { pagina } from '../pagina.mjs';
let male = 0; const ok = (nome, vero, altro = '') => { if (!vero) male++; console.log(`${vero ? 'ok ' : 'NO '} ${nome}${vero ? '' : ` ${altro}`}`); };
const n = (c, v) => `[${v} [${c} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4] [1/4 72]] ${n(7100, '1/4')}${n(7100, '1/4')}${n(7100, '1/2')} ] [ [[4 4]] ${n(7200, '1/8')}${n(7100, '1/8')}${n(6700, '1/4')}${n(6500, '1/2')} ] ] [ [ [[4 4] [1/4 72]] ${n(5500, '1/2')}${n(5700, '1/2')} ] [ [[4 4]] ${n(5500, '1/2')}${n(5700, '1/2')} ] ]`, { opzioni: { deviceScaleFactor: 2 } });
const w = () => p.waitForTimeout(1500), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => base.accendi(true)); await w();
await f(() => { base.motore.cambia(base.oggetto, 'clefs', 'G F'); base.motore.cambia(base.oggetto, 'vzoom', '200'); base.motore.avanza(0); }); await w();
// Dove sono le note (teste) e dove bach mette i tempi.
const stato = () => f(() => { const id = base.motore.accordi(base.oggetto, 0).filter((a) => a.voce === 1).map((a) => a.id); return { note: base.motore.posizioni(base.oggetto, id[0], id.at(-1)).accordi.map((a) => Math.round(a.note[0][0])), tempi: [[2, 0], [2, 1], [2, 2]].map(([m, q]) => Math.round(base.posto({ voce: 1, misura: m, posizione: [q, 4] }).x)) }; });
const foto = (n) => p.screenshot({ path: `/tmp/h/${n}.png`, clip: { x: 0, y: 130, width: 1100, height: 450 } });
const prima = await stato(); console.log(JSON.stringify(prima)); await foto('gr1');
await f(() => { base.scegli([1, 2, 3, 4].map((indice) => ({ voce: 1, misura: 2, indice }))); base.giraGambo(); base.scegli([]); }); await w();
const dopo = await stato(); console.log(JSON.stringify(dopo)); await foto('gr2');
ok('le note non si spostano', JSON.stringify(dopo.note) === JSON.stringify(prima.note));
ok('i tempi non si spostano', JSON.stringify(dopo.tempi) === JSON.stringify(prima.tempi));
ok('nessun errore', !errori.length, errori.join(' ').slice(0, 300)); await chiudi(); process.exit(male ? 1 : 0);
