// annulla.mjs — più messaggi, un solo Cmd Z? Tre strade, su azioni di tipo diverso.
import { score, corto } from './banco.mjs';
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc]]]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100]] ] [ [[4 4] []] [1/2 [6900 100]] [1/2 [7100 100]] ] ]`;
const AZIONI = {
  'slot su due note': ['sel chord 1 1 1', 'setslot [22 stacc]', 'unsel all', 'sel chord 1 2 1', 'setslot [22 acc]', 'unsel all'],
  'due overtype, misure diverse': ['overtype [[1 1 1/4]] [ [ [1/4 [7200 100]] ] ]', 'overtype [[1 3 1/4]] [ [ [1/4 [7300 100]] ] ]'],
  'due overtype, stessa misura': ['overtype [[1 1 1/4]] [ [ [1/4 [7200 100]] ] ]', 'overtype [[1 1 3/4]] [ [ [1/4 [7300 100]] ] ]'],
  'misura aggiunta e overtype': ['appendmeasure 1 [[[4 4]]]', 'overtype [[1 3 1/2]] [ [ [1/1 [7200 100]] ] ]'],
  'taglio, overtype': ['slice [1 2 3/8]', 'overtype [[1 2 3/8]] [ [ [1/8 [7200 100]] ] ]'],
  'metro e overtype': ['sel measure 1 1', 'measureinfo [5 8]', 'unsel all', 'overtype [[1 2 0]] [ [ [3/8 [6400 100]] [5/8 [6500 100]] ] ]'],
  'tempo e slot': ['addtempo 2 [1/4 90]', 'sel chord 1 2 1', 'setslot [24 dolce]', 'unsel all'],
  'marker e slot': ['addmarker [1 2 0] rit.', 'sel chord 1 2 1', 'setslot [24 dolce]', 'unsel all'],
  'stanghetta e slot': ['setmeasureparameters 1 [barline t]', 'sel chord 1 2 1', 'setslot [24 dolce]', 'unsel all'],
  'chiave e armatura': ['clefs F', 'keys D'],
};
const inizio = (p) => p.tutto().replace(/\[ slotinfo[\s\S]*?\] \] \] /, '').replace(/leveltype \d+/g, 'leveltype');
const STRADE = {
  'ogni messaggio un passo': (m) => m,
  'inhibitundo tranne il primo': (m) => { const i = m.findIndex((x) => !/^(un)?sel /.test(x)); return [...m.slice(0, i + 1), 'inhibitundo 1', ...m.slice(i + 1), 'inhibitundo 0']; },
  'inhibitundo tranne l’ultimo': (m) => { const i = m.findLastIndex((x) => !/^(un)?sel /.test(x)); return ['inhibitundo 1', ...m.slice(0, i), 'inhibitundo 0', ...m.slice(i)]; },
  'droplastundo dopo ognuno, dal secondo': (m) => { let n = 0; return m.flatMap((x) => (/^(un)?sel /.test(x) ? [x] : n++ ? [x, 'droplastundo'] : [x])); },
};
for (const [azione, messaggi] of Object.entries(AZIONI)) {
  console.log(`\n${azione}`);
  for (const [strada, f] of Object.entries(STRADE)) {
    const p = score(T); p.m('overtype [[1 3 0]] [ [ [1/8 [5000 100]] ] ]');   // un passo vecchio, che non deve sparire
    const prima = inizio(p), r = p.m(...f(messaggi)), dopo = inizio(p); if (r.errori.length) console.log('   errori', r.errori);
    let n = 0; while (n < 8 && inizio(p) !== prima) { p.m('undo'); n++; }
    const torna = inizio(p) === prima; for (let i = 0; i < n; i++) p.m('redo');
    const rifa = inizio(p) === dopo;
    console.log(`  ${strada.padEnd(38)} ${torna ? `${n} undo` : 'NON TORNA'} · redo ${rifa ? 'giusto' : 'DIVERSO'}`);
    p.fine();
  }
}
