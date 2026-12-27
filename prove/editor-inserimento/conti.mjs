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
    const d = e.d[1] === 1 ? String(e.d[0]) : C.testo(e.d); if (e.pausa) return `-${d}`;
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
caso('nota dentro una nota lunga: il resto è pausa', A, ins(1, '5/4', '1/4', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:G5 1/4:C6 -1/2');
caso('nota sull’attacco di una lunga: il resto è pausa', A, ins(1, '1', '1/8', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/8:C6 -1/8 -3/4');
caso('nota oltre la stanghetta', A, ins(1, '3/4', '1/2', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:C6~ | 1/4:C6 -3/4');
caso('nota oltre l’ultima misura: se ne aggiunge una', A, ins(1, '7/4', '1/2', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 3/4:G5 1/4:C6~ | 1/4:C6 -3/4');
caso('nota subito dopo la fine', A, ins(1, '2', '1/4', 'C6'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1:G5 | 1/4:C6 -3/4');
caso('pausa', A, ins(1, '1/4', '1/2'), '1/4:C5 -1/2 1/4:F5 | 1:G5');
caso('stessa altezza della nota tagliata: non si legano', A, ins(1, '5/4', '1/4', 'G5'), '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:G5 1/4:G5 -1/2');
caso('sulla seconda metà di una nota legata', mus([`4 4 ; ${n('1/2', 'C5')} ; ${n('1/2', 'E5', ' 1')}`, `4 4 ; ${n('1/2', 'E5')} ; ${n('1/2', 'F5')}`]), ins(1, '1', '1/4', 'E5'), '1/2:C5 1/2:E5 | 1/4:E5 -1/4 1/2:F5');
caso('prima di una nota con acciaccatura: l’acciaccatura resta', mus([`4 4 ; ${n('1/4', 'C5')} ; [g ${n('1/8', 'B5')}] ; ${n('1/4', 'D5')} ; ${n('1/2', 'E5')}`]), ins(1, '0', '1/4', 'G5'), '1/4:G5 g1/4:D5 1/2:E5');
caso('5/8, seconda voce', mus([`5 8 ; ${n('5/8', 'C6')}`, `5 8 ; ${n('5/8', 'D6')}`], [`5 8 ; ${n('5/8', 'C5')}`, `5 8 ; ${n('5/8', 'D5')}`]), ins(2, '3/8', '1/2', 'E5'), '3/8:C6~ 1/4:C6 | 3/8:D6~ 1/4:D6 // 3/8:C5 1/4:E5~ | 1/4:E5 -1/8 -1/4');
caso('due voci: la misura nuova va a tutte', mus([`3 4 ; ${n('3/4', 'C6')}`], [`3 4 ; ${n('3/4', 'C5')}`]), ins(2, '1/2', '1/2', 'E5'), '3/4:C6 | -3/4 // 1/2:C5 1/4:E5~ | 1/4:E5 -1/2');
const T3 = `[${n('1/12', 'C5')} ${n('1/12', 'D5')} ${n('1/12', 'E5')}]`, T = mus([`4 4 ; ${T3} ; ${n('1/4', 'F5')} ; ${n('1/2', 'G5')}`]);
caso('ottavo dentro una terzina: diventa di terzina', T, ins(1, '1/12', '1/8', 'A5'), '1/12:C5 1/12:A5 1/12:E5 1/4:F5 1/2:G5');
caso('quarto a metà terzina: esce dal gruppo senza romperlo', T, ins(1, '1/6', '1/4', 'A5'), '1/12:C5 1/12:D5 1/12:A5~ 1/8:A5 -1/8 1/2:G5');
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
caso('forbici dove comincia una nota', A, cut('1/4'), '', { errore: true });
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

const G = [n('1/8', 'C5', sl('[22 stacc]')), n('1/8', 'Eb5'), n('1/4', 'F5'), n('1/16', 'G5'), n('1/16', 'A5'), n('1/8', 'Bb5'), n('1/4', 'C6')].join(' ; '), g = (da, t, voce = 1) => (c) => C.gruppoDaNota(c, { voce, da: f(da) }, C.leggiRapporto(t));
const coda = '1/16:G5 1/16:A5 1/8:Bb5 1/4:C6';
caso('3:2 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '3:2'), `1/12:C5!22 1/12:Eb5 -1/12 1/4:F5 ${coda}`);
caso('5:4 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '5:4'), `1/10:C5!22 1/10:Eb5 1/5:F5 -1/10 ${coda}`);
caso('6:4 sul primo sedicesimo', mus([`4 4 ; ${G}`]), g('1/2', '6:4'), '1/8:C5!22 1/8:Eb5 1/4:F5 1/24:G5 1/24:A5 1/24:Bb5~ 1/24:Bb5 -1/12 1/4:C6');
caso('7:4 sul primo ottavo', mus([`4 4 ; ${G}`]), g('0', '7:4'), `1/14:C5!22 1/14:Eb5 1/7:F5 -3/14 ${coda}`);
caso('3:2 sul quarto', mus([`4 4 ; ${G}`]), g('1/4', '3:2'), '1/8:C5!22 1/8:Eb5 1/6:F5 1/24:G5 1/24:A5 1/12:Bb5 -1/6 1/4:C6');
caso('3:2 che esce dalla misura', mus([`4 4 ; ${G}`]), g('3/4', '3:2'), '', { errore: true });
caso('2:3 su un ottavo', mus([`4 4 ; ${n('1/8', 'C5')} ; ${n('1/8', 'D5')} ; ${r('3/4')}`]), g('0', '2:3'), '3/16:C5 1/16:D5~ 1/8:D5 -1/8 -1/2');
caso('2:3 quando le note non ci stanno', mus([`4 4 ; ${G}`]), g('0', '2:3'), '', { errore: true });
caso('5:4 di sedicesimi in 5/8, seconda voce', mus([`5 8 ; ${n('5/8', 'C6')}`], [`5 8 ; ${n('1/8', 'C5')} ; ${n('1/16', 'D5')} ; ${n('1/16', 'E5')} ; ${n('1/8', 'F5')} ; ${n('1/4', 'G5')}`]), g('1/8', '5:4', 2), '3/8:C6~ 1/4:C6 // 1/8:C5 1/20:D5 1/20:E5 1/10:F5 -1/20 1/4:G5');
caso('gruppo che taglia una nota', A, g('3/4', '5:4'), '', { errore: true });
const Q5 = mus([`4 4 ; [${['C5', 'D5', 'E5', 'F5', 'G5'].map((a) => n('1/10', a)).join(' ')}] ; ${n('1/2', 'A5')}`]);
caso('3:2 dentro una quintina', Q5, g('1/5', '3:2'), '1/10:C5 1/10:D5 1/15:E5 1/15:F5 -1/15 1/10:G5 1/2:A5');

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
