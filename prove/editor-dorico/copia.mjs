// copia.mjs — azione preparata su una copia nascosta dello score e consegnata con un solo messaggio «score …».
// Domande: un solo annulla anche per chiavi e armature? un errore tocca lo score vero? resta la vista? quanto ci mette?
import { score, corto } from './banco.mjs';
const BASE = 'score [clefs G G] [keys CM CM] [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [3/4 [Eb5 100 0 [slots [22 stacc] [24 dolce]]]] ] [ [[4 4]] [1/1 [6700 100]] ] ] [ [ [[4 4]] [1/1 [5000 100]] ] [ [[4 4]] [1/1 [5200 100]] ] ]';
const capo = (p) => ['clefs', 'keys', 'numparts'].map((a) => `${a} ${p.leggi(a)}`).join(' · ');
export function azioneSuCopia(p, copia, ...m) {
  copia.m(p.tutto()); const r = copia.m(...m.map((x) => x)); if (r.errori.length) return r;
  return p.m(copia.tutto());
}
const p = score(BASE), copia = score(BASE);
p.m('overtype [[1 2 0]] [ [ [1/4 [6500 100]] ] ]');                       // un passo normale, più vecchio
const vecchio = p.tutto(), capoVecchio = capo(p);
for (const [nome, ...m] of [
  ['chiavi e armature', 'clefs F G', 'keys DM DM'],
  ['numparts', 'numparts 2'],
  ['chiave, metro, nota e marker', 'clefs G F', 'sel measure 1 2', 'measureinfo [3 4]', 'overtype [[1 1 0]] [ [ [1/8 [7200 100]] ] ]', 'addmarker [1 1 0] Lento'],
]) {
  const r = azioneSuCopia(p, copia, ...m), dopo = p.tutto(), c = capo(p);
  p.m('undo'); const u = p.tutto() === vecchio && capo(p) === capoVecchio; const cu = capo(p); p.m('redo'); const rd = p.tutto() === dopo && capo(p) === c; p.m('undo');
  console.log(`${nome}\n  errori ${r.errori.length} · dopo: ${c}\n  un undo riporta tutto: ${u} (${cu}) · redo giusto: ${rd}`);
}
const r = azioneSuCopia(p, copia, 'clefs F F', 'overtype [[1 9 0]] [ [ [1/4 [5500 100]] ] ]');
console.log('azione con un messaggio sbagliato: errori', r.errori, '· score vero intatto:', p.tutto() === vecchio && capo(p) === capoVecchio);
p.m('undo'); console.log('un altro undo toglie solo il passo più vecchio:', corto(p.corpo()));
// Tempo su un brano lungo
const mis = '[ [[4 4]] ' + '[1/16 [6000 100 0 [slots [22 stacc]]]] '.repeat(16) + ']', g = score(`score [clefs G G G G] ${`[ ${mis.repeat(60)} ]`.repeat(4)}`), h = score(BASE);
let t = performance.now(); azioneSuCopia(g, h, 'clefs F G G G'); console.log('60 misure, 4 voci, 3840 note:', Math.round(performance.now() - t), 'ms;', g.leggi('clefs'));
// La nota può stare sul rigo in un punto diverso dalla sua altezza?
const q = score('score [ [ [[4 4]] [1/1 [4800 100 0 [graphic 6900 0]]] ] ]'); q.m('sel all'); console.log('graphic 6900 su 4800 diventa', corto(q.corpo()), '| cents:', q.m('dumpselection').uscite.join(' ').slice(0, 200));
