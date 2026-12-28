// conti.mjs — le azioni di inserimento.js sul motore di bach, senza pagina (Node).
//   APP=/percorso/app node prove/editor-inserimento/conti.mjs       (vedi prove/editor/banco.mjs)
// Ogni caso: la musica prima, l'azione, la musica attesa; poi un solo annulla deve riportare tutto.
import { modulo, motore, score } from '../editor/banco.mjs';
const C = await modulo('editor/inserimento-calcoli.js');
let fatte = 0, guaste = 0; const vero = (v, nome, x = '') => { fatte++; if (!v) guaste++; console.log(v ? 'ok    ' : 'ERRORE', nome, v ? '' : `\n         ${x}`); };
const f = (t) => C.leggiFr(t), corpo = (o) => motore.chiedi(o, 'dump body').find(([n]) => n === 0)[1];
// Lettura breve: 1/4:C5~ (nota legata), -1/4, «!22» per uno slot, «g» davanti a chi ha acciaccature; | fra le misure.
export function breve(voci) {
  return voci.map((v) => v.misure.map((m) => v.eventi.filter((e) => C.cfr(e.da, m.da) >= 0 && C.cfr(e.da, C.piu(m.da, m.durata)) < 0).map((e) => {
    const d = e.d[1] === 1 ? String(e.d[0]) : C.testo(e.d); if (e.pausa) return `${'g'.repeat(e.grazie.length)}-${d}`;
    return 'g'.repeat(e.grazie.length) + `${d}:` + e.resto.filter(Array.isArray).filter((n) => n[0] !== 'slots').map((n) => { const s = n.find((x) => Array.isArray(x) && x[0] === 'slots'); return nomi(n[0]) + (n[2] === '1' ? '~' : '') + (s ? s.slice(1).map((x) => `!${x[0]}`).join('') : ''); }).join('+');
  }).join(' ')).join(' | ')).join(' // ');
}
const N = 'C C# D Eb E F F# G Ab A Bb B'.split(' '), nomi = (t) => { const c = C.cents(t), k = Math.round(c / 100); return Math.abs(c - k * 100) < 1 ? N[((k % 12) + 12) % 12] + Math.floor(k / 12) : t; };
const mus = (...voci) => `score ${voci.map((ms) => `[ ${ms.map((m) => { const [metro, ...e] = m.split(' ; '); return `[ [[${metro}]] ${e.join(' ')} ]`; }).join(' ')} ]`).join(' ')}`;
const n = (d, a, resto = '') => `[${d} [${a} 100${resto}]]`, r = (d) => `[-${d}]`, sl = (...s) => ` 0 [slots ${s.join(' ')}]`;
function caso(nome, testo, fai, atteso, { errore = false } = {}) {
  const s = score(testo), prima = corpo(s.oggetto), voci = C.leggiVoci(prima), a = fai({ voci });
  if (errore) { vero(!!a.errore && !a.messaggi, `${nome}: rifiutato (${a.errore})`, JSON.stringify(a)); return a; }
  if (a.errore) { vero(false, nome, a.errore); return a; }
  const e = s.base.azione(a.messaggi), dopo = breve(C.leggiVoci(corpo(s.oggetto)));
  vero(e.ok && dopo === atteso, nome, `${e.errore}\n         ${a.messaggi.join('\n         ')}\n         esce   ${dopo}\n         atteso ${atteso}`);
  s.manda('undo'); vero(breve(C.leggiVoci(corpo(s.oggetto))) === breve(voci), '  un solo annulla');
  s.base.chiudi(); motore.distruggi(s.oggetto); return a;
}
const ins = (voce, da, scritta, ...altezze) => (c) => C.inserisci(c, { voce, da: f(da) }, { scritta: f(scritta), altezze });
const Q = [n('1/4', 'C5'), n('1/4', 'D5'), n('1/4', 'E5'), n('1/4', 'F5')].join(' ; '), A = mus([`4 4 ; ${Q}`, `4 4 ; ${n('1/1', 'G5')}`]);

caso('nota al posto di un quarto', A, ins(1, '1/4', '1/4', 'A5'), '1/4:C5 1/4:A5 1/4:E5 1/4:F5 | 1:G5');
caso('nota dentro una nota lunga: il resto rimane nota', A, ins(1, '5/4', '1/4', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:G5 1/4:C6 1/2:G5');
caso('nota sull’attacco di una lunga: il resto rimane nota', A, ins(1, '1', '1/8', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/8:C6 1/8:G5~ 3/4:G5');
caso('nota oltre la stanghetta', A, ins(1, '3/4', '1/2', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:C6~ | 1/4:C6 3/4:G5');
caso('nota oltre l’ultima misura: se ne aggiunge una', A, ins(1, '7/4', '1/2', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 3/4:G5 1/4:C6~ | 1/4:C6 -3/4');
caso('nota subito dopo la fine', A, ins(1, '2', '1/4', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1:G5 | 1/4:C6 -3/4');
caso('pausa', A, ins(1, '1/4', '1/2'), '1/4:C5 -1/2 1/4:F5 | 1:G5');
caso('stessa altezza della nota tagliata: non si legano', A, ins(1, '5/4', '1/4', 'G5'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:G5 1/4:G5 1/2:G5');
caso('sulla seconda metà di una nota legata', mus([`4 4 ; ${n('1/2', 'C5')} ; ${n('1/2', 'E5', ' 1')}`, `4 4 ; ${n('1/2', 'E5')} ; ${n('1/2', 'F5')}`]), ins(1, '1', '1/4', 'E5'), '1/2:C5 1/2:E5 | 1/4:E5 1/4:E5 1/2:F5');
caso('prima di una nota con acciaccatura: l’acciaccatura resta', mus([`4 4 ; ${n('1/4', 'C5')} ; [g ${n('1/8', 'B5')}] ; ${n('1/4', 'D5')} ; ${n('1/2', 'E5')}`]), ins(1, '0', '1/4', 'G5'), '1/4:G5 g1/4:D5 1/2:E5');
caso('5/8, seconda voce', mus([`5 8 ; ${n('5/8', 'C6')}`, `5 8 ; ${n('5/8', 'D6')}`], [`5 8 ; ${n('5/8', 'C5')}`, `5 8 ; ${n('5/8', 'D5')}`]), ins(2, '3/8', '1/2', 'E5'), '3/8:C6~ 1/4:C6 | 3/8:D6~ 1/4:D6 // 3/8:C5 1/4:E5~ | 1/4:E5 1/8:D5~ 1/4:D5');
caso('due voci: la misura nuova va a tutte', mus([`3 4 ; ${n('3/4', 'C6')}`], [`3 4 ; ${n('3/4', 'C5')}`]), ins(2, '1/2', '1/2', 'E5'), '3/4:C6 | -3/4 // 1/2:C5 1/4:E5~ | 1/4:E5 -1/2');
const T3 = `[${n('1/12', 'C5')} ${n('1/12', 'D5')} ${n('1/12', 'E5')}]`, T = mus([`4 4 ; ${T3} ; ${n('1/4', 'F5')} ; ${n('1/2', 'G5')}`]);
caso('ottavo dentro una terzina: diventa di terzina', T, ins(1, '1/12', '1/8', 'A5'), '1/12:C5 1/12:A5 1/12:E5 1/4:F5 1/2:G5');
caso('quarto a metà terzina: esce dal gruppo senza romperlo', T, ins(1, '1/6', '1/4', 'A5'), '1/12:C5 1/12:D5 1/12:A5~ 1/8:A5 1/8:F5 1/2:G5');
caso('quarto prima di una terzina', mus([`4 4 ; ${n('1/8', 'B4')} ; ${n('1/8', 'C5')} ; ${T3} ; ${n('1/2', 'G5')}`]), ins(1, '1/8', '1/4', 'A5'), '1/8:B4 1/8:A5~ 1/12:A5 1/12:D5 1/12:E5 1/2:G5');

const agg = (voce, da, a) => (c) => C.aggiungiAltezza(c, { voce, da: f(da) }, a);
caso('accordo, slot conservati', mus([`4 4 ; ${n('1/4', 'C5', sl('[22 stacc]'))} ; ${n('3/4', 'D5')}`]), agg(1, '0', 'E5'), '1/4:C5!22+E5 3/4:D5');
caso('accordo su una nota legata oltre la stanghetta', mus([`4 4 ; ${n('1/2', 'C5')} ; ${n('1/2', 'E5', ' 1')}`, `4 4 ; ${n('1/2', 'E5')} ; ${n('1/2', 'F5')}`]), agg(1, '1/2', 'G5'), '1/2:C5 1/2:E5~+G5~ | 1/2:E5+G5 1/2:F5');
caso('altezza già presente', A, agg(1, '0', 'C5'), '', { errore: true });

const lega = (da, d) => (c) => C.lega(c, { voce: 1, da: f(da) }, f(d));
caso('legatura con la nota dopo uguale', mus([`4 4 ; ${n('1/4', 'C5')} ; ${n('3/8', 'C5')} ; ${n('3/8', 'D5')}`]), lega('1/4', '1/4'), '1/2:C5~ 1/8:C5 1/8:D5~ 1/4:D5');
caso('legatura: la nota si allunga', mus([`4 4 ; ${n('1/2', 'C5')} ; ${r('1/2')}`, `4 4 ; ${r('1/1')}`]), lega('1/2', '3/4'), '1:C5~ | 1/4:C5 -3/4');
caso('legatura senza nota prima', mus([`4 4 ; ${r('1/1')}`]), lega('1/2', '1/4'), '', { errore: true });

const cut = (da) => (c) => C.taglia(c, { voce: 1, da: f(da) });
caso('forbici', A, cut('11/8'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 3/8:G5 1/8:G5~ 1/2:G5');
caso('forbici fra due note legate', mus([`4 4 ; ${n('1/2', 'C5')} ; ${n('1/2', 'E5', ' 1')}`, `4 4 ; ${n('1/2', 'E5')} ; ${n('1/2', 'F5')}`]), cut('1'), '1/2:C5 1/2:E5 | 1/2:E5 1/2:F5');
caso('forbici su una pausa', mus([`4 4 ; ${r('1/1')}`]), cut('1/4'), '', { errore: true });

const mosse = (u, verso, ...s) => (c) => C.sposta(c, s.map(([voce, da]) => ({ voce, da: f(da) })), f(u), verso);
const S = mus([`4 4 ; ${n('1/4', 'C5')} ; ${n('1/4', 'Eb5', sl('[22 stacc]', '[24 dolce]'))} ; ${r('1/2')}`, `4 4 ; ${r('1/1')}`]);
caso('Alt → di 1/8, con slot', S, mosse('1/8', 1, [1, '1/4']), '1/4:C5 -1/8 1/8:Eb5~!22!24 1/8:Eb5!24 -1/8 -1/4 | -1');
caso('Alt ← di 1/8: accorcia chi sta prima', S, mosse('1/8', -1, [1, '1/4']), '1/8:C5 1/4:Eb5!22!24 -1/8 -1/2 | -1');
caso('Alt → oltre la stanghetta', mus([`4 4 ; ${r('3/4')} ; ${n('1/4', 'C5')}`, `4 4 ; ${r('1/1')}`]), mosse('1/8', 1, [1, '3/4']), '-3/4 -1/8 1/8:C5~ | 1/8:C5 -1/8 -3/4');
caso('Alt ← torna indietro oltre la stanghetta', mus([`4 4 ; ${r('7/8')} ; ${n('1/8', 'C5', ' 1')}`, `4 4 ; ${n('1/8', 'C5')} ; ${r('7/8')}`]), mosse('1/8', -1, [1, '1']), '-3/4 1/4:C5 | -1');
caso('Alt → oltre l’ultima misura, due voci', mus([`4 4 ; ${n('1/1', 'C6')}`], [`4 4 ; ${r('3/4')} ; ${n('1/4', 'C5')}`]), mosse('1/4', 1, [2, '3/4']), '1:C6 | -1 // -1 | 1/4:C5 -3/4');
caso('Alt → di due note vicine', mus([`4 4 ; ${n('1/4', 'C5')} ; ${n('1/4', 'D5')} ; ${r('1/2')}`]), mosse('1/4', 1, [1, '0'], [1, '1/4']), '-1/4 1/4:C5 1/4:D5 -1/4');
caso('Alt → di note lontane: in mezzo non cambia nulla', mus([`4 4 ; ${n('1/8', 'C5')} ; ${r('1/8')} ; ${n('1/4', 'D5', sl('[22 acc]'))} ; ${n('1/8', 'E5')} ; ${r('3/8')}`]), mosse('1/8', 1, [1, '0'], [1, '1/2']), '-1/8 1/8:C5 1/4:D5!22 -1/8 1/8:E5 -1/4');
caso('Alt → in due voci insieme', mus([`4 4 ; ${n('1/4', 'C6')} ; ${r('3/4')}`], [`4 4 ; ${n('1/4', 'C5')} ; ${r('3/4')}`]), mosse('1/4', 1, [1, '0'], [2, '0']), '-1/4 1/4:C6 -1/2 // -1/4 1/4:C5 -1/2');
caso('Alt → con acciaccatura', mus([`4 4 ; [g ${n('1/8', 'B5')}] ; ${n('1/4', 'C5')} ; ${r('3/4')}`]), mosse('1/4', 1, [1, '0']), '-1/4 g1/4:C5 -1/2');
caso('Alt → dentro una terzina: passo di terzina', mus([`4 4 ; [${n('1/12', 'C5')} ${r('1/6')}] ; ${r('3/4')}`]), mosse('1/8', 1, [1, '0']), '-1/12 1/12:C5 -1/12 -3/4');
caso('Alt → che romperebbe una terzina', T, mosse('1/8', 1, [1, '1/6']), '', { errore: true });
caso('Alt → sopra una terzina', mus([`4 4 ; ${n('1/4', 'C5')} ; ${T3} ; ${r('1/2')}`]), mosse('1/8', 1, [1, '0']), '', { errore: true });
caso('Alt → terzina intera', mus([`4 4 ; ${T3} ; ${r('3/4')}`]), mosse('1/4', 1, [1, '0'], [1, '1/12'], [1, '1/6']), '-1/4 1/12:C5 1/12:D5 1/12:E5 -1/2');
caso('Alt ← all’inizio del brano', A, mosse('1/8', -1, [1, '0']), '', { errore: true });

const G = [n('1/8', 'C5', sl('[22 stacc]')), n('1/8', 'Eb5'), n('1/4', 'F5'), n('1/16', 'G5'), n('1/16', 'A5'), n('1/8', 'Bb5'), n('1/4', 'C6')].join(' ; '), g = (da, t, voce = 1) => (c) => C.gruppi(c, [].concat(da).map((q) => ({ voce, da: f(q) })), C.leggiRapporto(t));
const coda = '1/16:G5 1/16:A5 1/8:Bb5 1/4:C6';
caso('3:2 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '3:2'), `1/12:C5!22 1/12:Eb5 -1/12 1/4:F5 ${coda}`);
caso('5:4 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '5:4'), `1/10:C5!22 1/10:Eb5 1/5:F5 1/20:G5 1/20:A5 -1/8 1/8:Bb5 1/4:C6`);
caso('6:4 sul primo sedicesimo', mus([`4 4 ; ${G}`]), g('1/2', '6:4'), '1/8:C5!22 1/8:Eb5 1/4:F5 1/24:G5 1/24:A5 1/12:Bb5 -1/12 1/4:C6');
caso('7:4 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '7:4'), `1/14:C5!22 1/14:Eb5 1/7:F5 1/28:G5 1/28:A5 1/14:Bb5 -1/14 -1/4 1/4:C6`);
caso('3:2 sul quarto', mus([`4 4 ; ${G}`]), g('1/4', '3:2'), '1/8:C5!22 1/8:Eb5 1/6:F5 1/24:G5 1/24:A5 1/12:Bb5 1/6:C6 -1/4');
caso('3:2 che esce dalla misura', mus([`4 4 ; ${G}`]), g('3/4', '3:2'), '', { errore: true });
caso('2:3 su un ottavo', mus([`4 4 ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5')} ; ${r('3/4')}`]), g('0', '2:3'), '3/16:C5 1/16:D5~ 1/8:D5 -1/8 -1/2');
caso('2:3 quando le note non ci stanno', mus([`4 4 ; ${G}`]), g('0', '2:3'), '', { errore: true });
caso('5:4 di sedicesimi in 5/8, seconda voce', mus([`5 8 ; ${n('5/8', 'C6')}`], [`5 8 ; ${n('1/8', 'C5')} ; ${n('1/16', 'D5')} ; ${n('1/16', 'E5')} ; ${n('1/8', 'F5')} ; ${n('1/4', 'G5')}`]), g('1/8', '5:4', 2), '3/8:C6~ 1/4:C6 // 1/8:C5 1/20:D5 1/20:E5 1/10:F5 -1/20 1/4:G5');
caso('gruppo che taglia una nota', A, g('3/4', '5:4'), '', { errore: true });
const Q5 = mus([`4 4 ; [${['C5', 'D5', 'E5', 'F5', 'G5'].map((a) => n('1/10', a)).join(' ')}] ; ${n('1/2', 'A5')}`]);
caso('3:2 dentro una quintina', Q5, g('1/5', '3:2'), '1/10:C5 1/10:D5 1/15:E5 1/15:F5 1/15:G5 -1/10 1/2:A5');

const OTTO = mus([`4 4 ; ${['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'].map((a) => n('1/8', a)).join(' ; ')}`]), tutte = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `${k}/8`);
caso('5:4 su otto crome: entrano cinque note, poi una pausa', OTTO, g('0', '5:4'), '1/10:C5 1/10:D5 1/10:E5 1/10:F5 1/10:G5 -1/8 1/8:A5 1/8:B5 1/8:C6');
{ const a = caso('3:2 su otto crome scelte: due terzine, le due che avanzano stanno ferme', OTTO, g(tutte, '3:2'), '1/12:C5 1/12:D5 1/12:E5 1/12:F5 1/12:G5 1/12:A5 -1/4 1/8:B5 1/8:C6'); vero(a.scelti?.map((q) => C.testo(q.da)).join(' ') === '0 1/12 1/6 1/4 1/3 5/12 3/4 7/8', '  restano scelte le stesse note', JSON.stringify(a.scelti)); }
caso('3:2 su cinque crome scelte: una terzina', OTTO, g(tutte.slice(0, 5), '3:2'), '1/12:C5 1/12:D5 1/12:E5 -1/8 1/8:F5 1/8:G5 1/8:A5 1/8:B5 1/8:C6');
caso('3:2 su due note lontane: ognuna al suo posto', OTTO, g(['0', '1/2'], '3:2'), '1/12:C5 1/12:D5 1/12:E5 -1/8 1/8:F5 1/12:G5 1/12:A5 1/12:B5 -1/8 1/8:C6');
caso('5:4 su due note, il secondo gruppo esce dalla misura', OTTO, g(['0', '3/4'], '5:4'), '', { errore: true });
caso('3:2 che prende note dalla misura dopo', mus([`4 4 ; ${r('3/4')} ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5')}`, `4 4 ; ${n('1/8', 'E5')} ; ${n('7/8', 'F5')}`]), g('3/4', '3:2'), '-3/4 1/12:C5 1/12:D5 1/12:E5 | -1/8 1/8:F5~ 3/4:F5');
caso('3:2 su una nota legata a pezzi: entra intera', mus([`4 4 ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5', ' 1')} ; ${n('1/8', 'D5')} ; ${n('5/8', 'E5')}`]), g('0', '3:2'), '1/12:C5 1/6:D5 -1/8 1/8:E5~ 1/2:E5');
caso('3:2 e una nota lunga dopo: resta fuori', mus([`4 4 ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5')} ; ${n('3/4', 'E5')}`]), g('0', '3:2'), '1/12:C5 1/12:D5 -1/12 3/4:E5');
caso('5:4 davanti a una terzina: non la apre', mus([`4 4 ; ${['C5', 'D5', 'E5', 'F5'].map((a) => n('1/8', a)).join(' ; ')} ; ${T3} ; ${n('1/4', 'G5')}`]), g('0', '5:4'), '1/10:C5 1/10:D5 1/10:E5 1/10:F5 -1/10 1/12:C5 1/12:D5 1/12:E5 1/4:G5');
caso('2:3 su quattro crome scelte, poi pausa', mus([`6 8 ; ${['C5', 'D5', 'E5', 'F5'].map((a) => n('1/8', a)).join(' ; ')} ; ${r('1/4')}`]), g(tutte.slice(0, 4), '2:3'), '3/16:C5 3/16:D5 3/16:E5 3/16:F5');
caso('3:2 con slot e acciaccature', mus([`4 4 ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5')} ; [g ${n('1/8', 'B5')}] ; ${n('1/8', 'E5', sl('[22 stacc]'))} ; ${r('5/8')}`]), g('0', '3:2'), '1/12:C5 1/12:D5 g1/12:E5!22 -3/4');

// Alt e frecce su altre note
caso('Alt → copre in parte la nota dopo: resta più corta', A, mosse('1/8', 1, [1, '0']), '-1/8 1/4:C5 1/8:D5 1/4:E5 1/4:F5 | 1:G5');
caso('Alt → copre tutta la nota dopo: è persa', A, mosse('1/4', 1, [1, '0']), '-1/4 1/4:C5 1/4:E5 1/4:F5 | 1:G5');
caso('Alt → coperta in parte, con slot: li tiene', mus([`4 4 ; ${n('1/4', 'C5')} ; ${n('1/4', 'D5', sl('[22 stacc]'))} ; ${r('1/2')}`]), mosse('1/8', 1, [1, '0']), '-1/8 1/4:C5 1/8:D5!22 -1/2');
caso('nota dentro una nota con slot: il seguito non li ripete', mus([`4 4 ; ${n('1/1', 'G5', sl('[22 stacc]'))}`]), ins(1, '1/4', '1/4', 'C6'), '1/4:G5!22 1/4:C6 1/2:G5');

// Acciaccature
const acc = (da, altezza, scritta = '1/8', insieme = false, voce = 1) => (c) => C.acciaccatura(c, { voce, da: f(da) }, { altezza, scritta: f(scritta), insieme });
caso('acciaccatura davanti a una nota', A, acc('1/4', 'B5'), '1/4:C5 g1/4:D5 1/4:E5 1/4:F5 | 1:G5');
caso('acciaccatura davanti a una pausa, a metà', mus([`4 4 ; ${n('1/4', 'C5')} ; ${r('3/4')}`]), acc('1/2', 'B5'), '1/4:C5 -1/4 g-1/2');
caso('acciaccatura dentro una nota lunga', A, acc('5/4', 'B5'), '', { errore: true });
caso('acciaccatura dopo la fine: una misura in più', A, acc('2', 'B5'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1:G5 | g-1');
caso('acciaccatura dentro una terzina', T, acc('1/12', 'B5'), '1/12:C5 g1/12:D5 1/12:E5 1/4:F5 1/2:G5');
{ const s = score(A), tutto = () => s.base.musica()[0][0].accordi.map((a) => (a.grazia ? 'g' : '') + C.testo(a.durata) + ':' + a.note.map((x) => nomi(String(x.cents))).join('+')).join(' '), leggi = () => C.daMusica(s.base.musica()), fa = (a) => { const e = s.base.azione(a({ voci: leggi() }).messaggi); if (!e.ok) vero(false, '  azione', e.errore); };
  fa(acc('1/4', 'B5')); fa(acc('1/4', 'C6', '1/16')); fa(acc('1/4', 'E6', '1/16', true)); vero(tutto() === '1/4:C5 g1/8:B5 g1/16:C6+E6 1/4:D5 1/4:E5 1/4:F5', 'due acciaccature, la seconda un accordo', tutto());
  fa(ins(1, '1/4', '1/4', 'A5')); vero(tutto() === '1/4:C5 g1/8:B5 g1/16:C6+E6 1/4:A5 1/4:E5 1/4:F5', 'una nota nuova al loro posto le tiene', tutto()); s.base.chiudi(); }

// Note già scritte, a inserimento spento
const su = (f_, ...l) => { const altro = typeof l.at(-1) === 'object' && !Array.isArray(l.at(-1)) ? l.pop().x : undefined; return (c) => C[f_](c, l.map(([voce, da]) => ({ voce, da: f(da) })), altro === undefined ? null : altro && f(altro)); }, val = (x) => ({ x });
const LEG = mus([`4 4 ; ${n('1/4', 'C5')} ; ${n('3/4', 'E5', ' 1')}`, `4 4 ; ${n('1/4', 'E5')} ; ${n('1/4', 'E5')} ; ${n('1/2', 'G5', sl('[22 stacc]'))}`]);
caso('forbici su una nota scelta: due metà', A, su('tagliaScelte', [1, '1/4']), '1/4:C5 1/8:D5 1/8:D5 1/4:E5 1/4:F5 | 1:G5');
caso('forbici: gli slot restano alla prima metà', LEG, su('tagliaScelte', [1, '3/2']), '1/4:C5 3/4:E5~ | 1/4:E5 1/4:E5 1/4:G5!22 1/4:G5');
caso('forbici su una nota legata scelta: si stacca', LEG, su('tagliaScelte', [1, '1']), '1/4:C5 3/4:E5 | 1/4:E5 1/4:E5 1/2:G5!22');
caso('forbici su due note scelte', A, su('tagliaScelte', [1, '0'], [1, '1']), '1/8:C5 1/8:C5 1/4:D5 1/4:E5 1/4:F5 | 1/2:G5 1/2:G5');
caso('forbici al cursore, all’inizio di una nota: a metà', A, cut('1/4'), '1/4:C5 1/8:D5 1/8:D5 1/4:E5 1/4:F5 | 1:G5');
caso('forbici in una terzina', T, su('tagliaScelte', [1, '1/12']), '1/12:C5 1/24:D5 1/24:D5 1/12:E5 1/4:F5 1/2:G5');
caso('T su una nota: si lega alla seguente uguale', LEG, su('legaScelte', [1, '1']), '1/4:C5 3/4:E5~ | 1/2:E5 1/2:G5!22');
caso('T sulla seconda di due uguali: si lega alla prima', LEG, su('legaScelte', [1, '5/4']), '1/4:C5 3/4:E5~ | 1/2:E5 1/2:G5!22');
caso('T oltre la stanghetta', mus([`4 4 ; ${n('1/1', 'C5')}`, `4 4 ; ${n('1/1', 'C5')}`, `4 4 ; ${n('1/1', 'C5')}`]), su('legaScelte', [1, '0'], [1, '1']), '1:C5~ | 1:C5 | 1:C5');
caso('T su due note diverse', A, su('legaScelte', [1, '0'], [1, '1/4']), '', { errore: true });
caso('T fra accordi: solo le altezze comuni', mus([`4 4 ; [1/2 [C5 100] [E5 100]] ; [1/2 [C5 100] [F5 100]]`]), su('legaScelte', [1, '0']), '1/2:C5~+E5 1/2:C5+F5');
caso('valore più breve: resta una pausa', A, su('cambiaFigura', [1, '1/4'], val('1/8')), '1/4:C5 1/8:D5 -1/8 1/4:E5 1/4:F5 | 1:G5');
caso('valore più lungo: copre chi segue', A, su('cambiaFigura', [1, '1/4'], val('1/2')), '1/4:C5 1/2:D5 1/4:F5 | 1:G5');
caso('valore più lungo, oltre la stanghetta: il resto rimane nota', A, su('cambiaFigura', [1, '3/4'], val('1/2')), '1/4:C5 1/4:D5 1/4:E5 1/4:F5~ | 1/4:F5 3/4:G5');
caso('valore più lungo in fondo: una misura in più', A, su('cambiaFigura', [1, '1'], val('2')), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1:G5~ | 1:G5');
caso('più note scelte: più brevi', A, su('cambiaFigura', [1, '0'], [1, '1/4'], [1, '1/2'], [1, '3/4'], val('1/16')), '1/16:C5 -3/16 1/16:D5 -3/16 1/16:E5 -3/16 1/16:F5 -3/16 | 1:G5');
caso('due note scelte: la prima si ferma alla seconda', A, su('cambiaFigura', [1, '0'], [1, '1/2'], val('1/1')), '1/2:C5 1/2:E5~ | 1/2:E5 1/2:G5');
caso('nota legata oltre la stanghetta: cambia tutta', LEG, su('cambiaFigura', [1, '1'], val('1/4')), '1/4:C5 1/4:E5 -1/2 | -1/4 1/4:E5 1/2:G5!22');
caso('punto messo', A, su('cambiaFigura', [1, '1/4'], val(null)), '1/4:C5 3/8:D5 1/8:E5 1/4:F5 | 1:G5');
caso('punto tolto', mus([`4 4 ; ${n('3/8', 'C5')} ; ${n('5/8', 'D5')}`]), su('cambiaFigura', [1, '0'], val(null)), '1/4:C5 -1/8 1/8:D5~ 1/2:D5');
caso('valore uguale: avviso', A, su('cambiaFigura', [1, '0'], val('1/4')), '', { errore: true });
caso('in una terzina il valore è scritto: 1/4', T, su('cambiaFigura', [1, '0'], val('1/4')), '1/6:C5 1/12:E5 1/4:F5 1/2:G5');
caso('valore con acciaccature e slot', mus([`4 4 ; [g ${n('1/8', 'B5')}] ; ${n('1/4', 'C5', sl('[22 stacc]'))} ; ${r('3/4')}`]), su('cambiaFigura', [1, '0'], val('1/2')), 'g1/2:C5!22 -1/2');
caso('valore in due voci', mus([`4 4 ; ${n('1/1', 'C6')}`], [`4 4 ; ${n('1/1', 'C5')}`]), su('cambiaFigura', [1, '0'], [2, '0'], val('2')), '1:C6~ | 1:C6 // 1:C5~ | 1:C5');
vero(C.nome(35, 'q', 'CM') === 'Cq5' && C.nome(35, '#q', 'CM') === 'C#q5' && C.nome(35, 'bd', 'CM') === 'Cbd5' && C.nome(35, 'd', 'CM') === 'Cd5', 'nomi in quarti di tono');

// Note più brevi dentro un gruppo irregolare: resta intero, con il suo numero, e la griglia ne segue la divisione
{ const p = (d, k) => Array(k).fill(n(d, 'C5')).join(' '), int = (x) => `[[leveltype 16] ${x}]`, F = C.testo;
  const gruppo = (nome, dentro, coda, passi, atteso, righe, unita = '1/8') => { const s = score(mus([`4 4 ; ${dentro} ; ${coda}`])), leggi = () => C.daMusica(s.base.musica(), s.base.testo()), prima = s.base.testo();
    for (const a of passi) { const r = a({ voci: leggi() }), e = r.errore ? r : s.base.azione(r.messaggi); if (e.errore) vero(false, `  ${nome}`, e.errore); }
    const v = leggi()[0], c = C.cornici(v).map((q) => `${F(q.da)}-${F(q.a)} ${q.x}:${q.y} n${q.numero}`).join(', '), l = C.linee(v, 1, f(unita), C.cornici(v)).filter((q) => q.gruppo).map((q) => F(q.p)).join(' ');
    const esce = `${v.eventi.map((e) => (e.pausa ? '-' : '') + F(e.d)).join(' ')} | ${c}`; vero(esce === atteso, nome, `esce   ${esce}\n         atteso ${atteso}`); vero(l === righe, '  griglia', `esce   ${l}\n         atteso ${righe}`);
    for (const _ of passi) s.manda('undo'); const t = leggi()[0]; vero(C.cornici(t).length === 1 && s.base.testo().replace(/leveltype \d+/g, '') === prima.replace(/leveltype \d+/g, ''), '  annullato, come prima'); s.base.chiudi(); };
  const T4 = int(p('1/6', 3)), Q = int(p('1/20', 5)), S6 = int(p('1/24', 6));
  gruppo('ottavi in una terzina di quarti', T4, n('1/2', 'C5'), [ins(1, '0', '1/8', 'D5')], '1/12 1/12 1/6 1/6 1/2 | 0-1/2 3:2 n3', '0 1/12 1/6 1/4 1/3 5/12');
  gruppo('sedicesimi in una terzina di quarti', T4, n('1/2', 'C5'), [ins(1, '1/6', '1/8', 'D5'), ins(1, '1/4', '1/16', 'E5')], '1/6 1/12 1/24 1/24 1/6 1/2 | 0-1/2 3:2 n3', '0 1/24 1/12 1/8 1/6 5/24 1/4 7/24 1/3 3/8 5/12 11/24');
  gruppo('quintina di sedicesimi, griglia a ottavi: 5 linee', Q, n('3/4', 'C5'), [], '1/20 1/20 1/20 1/20 1/20 3/4 | 0-1/4 5:4 n5', '0 1/20 1/10 3/20 1/5');
  gruppo('quintina di sedicesimi, griglia a 1/32: 10 linee', Q, n('3/4', 'C5'), [], '1/20 1/20 1/20 1/20 1/20 3/4 | 0-1/4 5:4 n5', '0 1/40 1/20 3/40 1/10 1/8 3/20 7/40 1/5 9/40', '1/32');
  gruppo('trentaduesimi in una quintina', Q, n('3/4', 'C5'), [ins(1, '1/20', '1/32', 'D5')], '1/20 1/40 1/40 1/20 1/20 1/20 3/4 | 0-1/4 5:4 n5', '0 1/40 1/20 3/40 1/10 1/8 3/20 7/40 1/5 9/40');
  gruppo('trentaduesimi in una sestina', S6, n('3/4', 'C5'), [ins(1, '0', '1/32', 'D5')], '1/48 1/48 1/24 1/24 1/24 1/24 1/24 3/4 | 0-1/4 3:2 n6', '0 1/48 1/24 1/16 1/12 5/48 1/8 7/48 1/6 3/16 5/24 11/48');
  gruppo('forbici in una terzina di quarti', T4, n('1/2', 'C5'), [su('tagliaScelte', [1, '1/6']), su('tagliaScelte', [1, '1/6'])], '1/6 1/24 1/24 1/12 1/6 1/2 | 0-1/2 3:2 n3', '0 1/24 1/12 1/8 1/6 5/24 1/4 7/24 1/3 3/8 5/12 11/24');
  gruppo('nota puntata in una terzina: il gruppo non si accorcia', int(p('1/12', 3)), n('3/4', 'C5'), [ins(1, '1/24', '1/8', 'D5'), ins(1, '1/8', '3/16', 'E5')], '1/24 1/12 1/8 3/4 | 0-1/4 3:2 n3', '0 1/24 1/12 1/8 1/6 5/24');
  gruppo('valore più breve in una quintina', Q, n('3/4', 'C5'), [su('cambiaFigura', [1, '1/10'], val('1/32'))], '1/20 1/20 1/40 -1/40 1/20 1/20 3/4 | 0-1/4 5:4 n5', '0 1/40 1/20 3/40 1/10 1/8 3/20 7/40 1/5 9/40'); }

// Un'alterazione vale fino a fine misura
{ const v = C.leggiVoci(corpo(score(mus([`4 4 ; ${n('1/4', 'F#5')} ; ${n('1/4', 'Bb5')} ; [g ${n('1/8', 'C#6')}] ; ${n('1/4', 'F5')} ; ${r('1/4')}`, `4 4 ; ${r('1/1')}`])).oggetto))[0], g = { F5: 38, F6: 45, B5: 41, C6: 42, D5: 36 }, a = (da, x, si) => C.alterazionePrima(v, f(da), g[x], si);
  vero(C.daGrado(38) === 'F5' && a('0', 'F5') === null && a('0', 'F5', true) === '#' && a('1/4', 'F5') === '#' && a('1/2', 'F5') === '#' && a('3/4', 'F5') === 'n' && a('1/2', 'F6') === null && a('3/4', 'B5') === 'b' && a('1/2', 'C6') === '#' && a('3/4', 'D5') === null && a('1', 'F5') === null, 'alterazione scritta prima nella misura: stessa riga, anche da un’acciaccatura; non passa la stanghetta',
    JSON.stringify([a('0', 'F5'), a('0', 'F5', true), a('1/4', 'F5'), a('3/4', 'F5'), a('1/2', 'F6'), a('3/4', 'B5'), a('1/2', 'C6'), a('1', 'F5')])); }

// In inserimento: gruppo dal cursore, più note di fila, la griglia lo segue.
{ const s = score(mus([`4 4 ; ${r('1/1')}`])); let attivo = null, da = f('1/4'); const leggi = () => C.leggiVoci(corpo(s.oggetto));
  for (const [t, d, u, note] of [['5:4', '1/16', 'quintina', ['C5', 'D5', null, 'F5', 'G5']], ['7:8', '1/16', '7:8', ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5']]]) {
    const a = C.gruppoAttivo({ voci: leggi(), attivo: null }, { voce: 1, da }, f(d), C.leggiRapporto(t)); vero(!!a.attivo, `gruppo attivo ${t}`, a.errore); attivo = a.attivo;
    const l = C.linee(leggi()[0], 1, f('1/16'), C.conAttivo(C.cornici(leggi()[0]), attivo)).filter((x) => x.gruppo && C.cfr(x.da, da) >= 0); vero(l.length === Number(t.split(':')[0]), `  griglia di ${l.length} linee`);
    for (const x of note) { const q = C.inserisci({ voci: leggi(), attivo }, { voce: 1, da }, { altezze: x ? [x] : [], scritta: f(d) }), e = s.base.azione(q.messaggi); if (!e.ok) vero(false, `  nota ${x}`, e.errore); da = q.da; attivo.nato = true; }
    console.log('       ', breve(leggi())); }
  vero(breve(leggi()) === '-1/4 1/20:C5 1/20:D5 -1/20 1/20:F5 1/20:G5 1/14:C5 1/14:D5 1/14:E5 1/14:F5 1/14:G5 1/14:A5 1/14:B5', 'quintina con pausa e 7:8 scritte nota per nota', breve(leggi())); s.base.chiudi(); }

// Altezze
vero(C.inArmatura('DM', 'F') === '#' && C.inArmatura('DM', 'G') === '' && C.inArmatura('Cm', 'E') === 'b' && C.inArmatura('F#m', 'G') === '#' && C.inArmatura('EbM', 'D') === '' && C.inArmatura('Abm', 'F') === 'b', 'alterazioni dell’armatura');
for (const chiave of ['G', 'F', 'FG', 'FFGG', 'FFG', 'FGG', 'GG', 'FF', 'Alto', 'Tenor', 'Soprano', 'Mezzo', 'Barytone', 'Percussion', 'G8va', 'G15ma', 'G8vb', 'G15mb', 'F8va', 'F15ma', 'F8vb', 'F15mb']) {
  const s = score(); motore.cambia(s.oggetto, 'clefs', chiave); if (motore.leggi(s.oggetto, 'clefs') !== chiave) { console.log('        chiave ignorata da bach:', chiave, motore.leggi(s.oggetto, 'clefs')); continue; }
  const nn = ['C3', 'A3', 'E4', 'G4', 'B4', 'C5', 'F5', 'D6']; s.manda(mus([`8 4 ; ${nn.map((a) => n('1/4', a)).join(' ; ')}`]));
  const px = C.parse(motore.chiedi(s.oggetto, 'dumpnotepixelpos')[0][1])[1][0].map((x) => +x[2][0]), m = C.parse(motore.chiedi(s.oggetto, 'dumpmeasurepixelpos')[0][1])[1][0][1].map(Number);
  const letti = px.map((y) => C.daGrado(C.gradoA(chiave, y, ...m))); vero(letti.join() === nn.join(), `altezza dal punto, chiave ${chiave}`, `${letti} rigo ${m} y ${px}`);
}
console.log(`\n${fatte} prove, ${guaste} errori`); process.exit(guaste ? 1 : 0);
