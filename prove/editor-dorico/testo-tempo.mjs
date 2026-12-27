// «Lento» e «rit.»: marker di bach nascosti (showmarkers 0) e disegnati dalla pagina; oppure slot 24.
import { score } from './banco.mjs';
const p = score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] [ [[4 4]] [1/1 [6000 100]] ] ]');
const r = p.m('addmarker [1 1 0] Lento', 'addmarker [2 1 1/2] rit.', 'showmarkers 0'); console.log(r.errori, r.avvisi);
console.log('showmarkers', p.leggi('showmarkers')); console.log(p.m('dump markers').uscite.join(' ').slice(0, 300)); console.log(/\[ ?markers[^\n]{0,160}/.exec(p.tutto())?.[0]);
console.log(p.m('timetopixel [1 1 1/100000]', 'timetopixel [1 2 1/2]').uscite);
const q = score(p.tutto()); console.log('riaperto:', /\[ ?markers[^\n]{0,160}/.exec(q.tutto())?.[0]); p.m('undo'); console.log('undo:', p.m('dump markers').uscite.join(' ').slice(0, 200));
