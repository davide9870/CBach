// annulla-casi.mjs — i casi in cui «droplastundo» può fare danni, e che cosa non si annulla.
import { score, corto, motore } from './banco.mjs';
const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100]] ] ]';
const m = (p) => corto(p.corpo());
let p = score(T); const s0 = m(p);
p.m('overtype [[1 1 0]] [ [ [1/4 [5000 100]] ] ]'); const s1 = m(p);
p.m('overtype [[1 2 0]] [ [ [1/4 [5500 100]] ] ]'); 
const r = p.m('overtype [[1 9 0]] [ [ [1/4 [5500 100]] ] ]', 'droplastundo'); console.log('messaggio rifiutato e poi droplastundo:', r.errori);
p.m('undo'); console.log('  dopo un undo:', m(p) === s1 ? 'solo l’ultima azione' : m(p) === s0 ? 'SPARITA ANCHE L’AZIONE PRIMA' : m(p));
p = score(T); p.m('overtype [[1 1 0]] [ [ [1/4 [5000 100]] ] ]'); const a1 = m(p); p.m('overtype [[1 2 0]] [ [ [1/4 [5500 100]] ] ]', 'sel chord 1 1 1', 'cents = 5000', 'droplastundo');
p.m('undo'); console.log('messaggio che non cambia nulla e poi droplastundo:', m(p) === a1 ? 'solo l’ultima azione' : m(p) === s0 ? 'SPARITA ANCHE L’AZIONE PRIMA' : m(p));
// segno sull'ultimo passo (ponte/annulla.h): si vede se il messaggio ha fatto un passo
p = score(T); p.m('overtype [[1 1 0]] [ [ [1/4 [5000 100]] ] ]'); motore.segnaPasso(p.o, 77); console.log('segno dopo il passo', motore.segno(p.o)); p.m('sel chord 1 1 1'); console.log('  dopo sel', motore.segno(p.o)); p.m('cents = cents + 100'); console.log('  dopo un passo nuovo', motore.segno(p.o)); 
// Cmd Z come tasto; azione fallita a meta e ritorno
p = score(T); p.m('overtype [[1 1 0]] [ [ [1/4 [5000 100]] ] ]', 'slice [1 2 1/2]', 'droplastundo'); console.log('Cmd Z da tasto:', p.tasto('z', 2), m(p) === s0 ? 'come prima' : m(p)); console.log('Cmd Shift Z:', p.tasto('z', 3), m(p));
// che cosa non si annulla
for (const x of ['clefs F', 'keys D', 'numparts 2', 'tonedivision 4', 'thinannotations 2', 'linkannotationtoslot 7', 'autoparserhythm 0', 'insertvoice 2', 'deletevoice 1', 'addmarker [1 1 0] a', 'cleartempi', 'insertmeasure 1 2', 'setmeasureparameters 1 [barline t]', '[slotinfo [25 [type text] [name tecnica]]]', '[articulationinfo [[fullname stress] [shortname stress] [mainchar 58550]]]']) {
  p = score(x.startsWith('deletevoice') || x.startsWith('numparts') ? T.replace(/ \]$/, ' ] [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] [ [[4 4] []] [1/1 [6000 100]] ] ]'.slice(0, 0) + ' ]') : T); const t0 = p.tutto(), n = x.split(' ')[0], a0 = p.leggi(n); const r = p.m(x), t1 = p.tutto(), a1 = p.leggi(n); p.m('undo');
  console.log(x.padEnd(60), 'errori', r.errori.length, r.avvisi.join('|'), '· cambia:', t1 !== t0 || a1 !== a0, '· undo torna:', p.tutto() === t0 && p.leggi(n) === a0);
}
