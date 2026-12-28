// Uso: node prove/editor/chiavi.mjs     (serve uscita/web, vedi banco.mjs)
// Cambi di chiave e segni di ottava, senza pagina: dalla musica vera allo score mostrato e ritorno, e i <clef> nel MusicXML.
import assert from 'node:assert/strict';
import { modulo, motore, score } from './banco.mjs';
const M = await modulo('editor/mostrato.js'), { leggiBrano, unisci } = await modulo('condividi.js');
let riuscite = 0, fallite = 0;
const prova = (nome, f) => { try { const r = f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); } };
// Il testo che bach scrive dopo aver letto quello dato.
function bach(testo, attributi = {}) {
  const x = motore.crea('score'); motore.misura(x, 900, 400, 1); for (const [n, v] of Object.entries({ outputpitchesgathered: 1, ...attributi })) motore.cambia(x, n, String(v));
  const r = motore.invia(x, 0, testo); motore.avanza(0); assert.equal(r.esito, 0, r.errore); const t = unisci(leggiBrano(motore, x)); motore.distruggi(x); return t;
}
const conNomi = (a = {}) => (t) => bach(t, { ...a, outputpitchesgathered: 2 });
const altezze = (testo, a = {}) => [...M.accordi(M.leggi(bach(testo, { ...a, outputpitchesgathered: 0 })))].flatMap((x) => x.note.map((n) => Number(n[0])));
const uguali = (a, b, cosa) => { assert.equal(a.length, b.length, cosa); a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-3, `${cosa}: nota ${i + 1}, ${x} invece di ${b[i]}`)); };
const VOCE = '[ [[4 4]] [1/4 [E5 100]] [1/4 [C#5 100 0 [slots [21 ciao] [22 stacc]]]] [1/8 [C4 100]] [1/8 [F#4 100]] [1/4 [G3 100 1]] ] [ [[4 4]] [1/4 [G3 100]] [1/4 [A4 100] [C5 100]] [g [1/8 [Eb5 80]]] [1/2 [D5 100]] ]';

prova('andata e ritorno: testo identico, anche con testo cantato, legature e acciaccature', () => {
  const v = bach(`score [clefs G G] [markers [[1 1 1/2] clef-F none] [[1 2 1/4] clef-Alto none]] [ ${VOCE} ] [ [ [[4 4]] [1/1 [C5 100]] ] [ [[4 4]] [1/1 [6030. 100]] ] ]`);
  const m = bach(M.mostrata(v)); assert.match(m, /chiave-F-G/); assert.notEqual(m, v); assert.equal(bach(M.vera(m)), v);
});
prova('andata e ritorno: chiavi davanti a pause, a inizio misura e a metà, con la misura già allargata', () => {
  const n = (d) => `[${d} [C5 100]]`, w = `[[4 4] [] [widthfactor 1.3]]`;
  const v = bach(`score [clefs G] [markers [[1 1 1/8] clef-F none] [[1 1 5/16] clef-G none] [[1 2 0] clef-Alto none] [[1 2 1/12] clef-F none]] [ [ ${w} ${n('1/8')} [-1/8] ${n('1/16')} [-1/16] ${n('1/8')} ${n('1/4')} ${n('1/8')} ${n('1/8')} ] [ [[4 4]] ${n('1/12')} [-1/12] ${n('1/12')} ${n('3/4')} ] ]`);
  const m = bach(M.mostrata(v)); assert.match(m, /chiave-F-G-\d+/); assert.equal(bach(M.vera(m)), v);
});
prova('altezze vere esatte: 15 chiavi, tonedivision 2, 4 e 8, alterazioni doppie e cents', () => {
  const n = [...'CDEFGAB'].flatMap((l) => ['', '#', 'b', 'x', 'bb', 'q', 'd', '^', 'v', '#q', 'bd'].map((a) => `${l}${a}5`)).concat(['C5+1/7t', 'C5+3/20t', 6030, 6111.3, 6150, 7175, 2400]); let quante = 0;
  for (const tonedivision of [2, 4, 8]) for (const k of Object.keys(M.CHIAVI)) {
    const a = { tonedivision }, v = bach(`score [markers [[1 1 0] clef-${k} none]] [ ${n.map((x) => `[ [[1 4]] [1/4 [${x} 100]] ]`).join(' ')} ]`, a);
    const m = bach(M.mostrata(M.nomina(v, conNomi(a))), a); uguali(altezze(M.vera(M.nomina(m, conNomi(a))), a), altezze(v, a), `${k}, ${tonedivision}`); quante += n.length;
  }
  return `${quante} note`;
});
prova('la nota sta sul rigo dove la metterebbe la chiave nuova', () => {
  // C4 di bach con la chiave F sta sul secondo spazio, dove in G sta A5.
  const m = M.leggi(M.mostrata('score [ clefs G ] [ markers [ [ 1 1 0 ] clef-F none ] ] [ [ [ [ 4 4 ] ] [ 1/1 [ C4 100 ] ] ] ]')); assert.equal([...M.accordi(m)][0].note[0][0], 'A5');
});
prova('un cambio dentro una nota legata comincia dopo la legatura, per tutto il rigo', () => {
  const s = M.leggi('score [ clefs G G ] [ numparts 2 ] [ markers [ [ 1 1 1/2 ] clef-F none ] ] [ [ [ [ 4 4 ] ] [ 1/4 [ C5 100 ] ] [ 1/4 [ C5 100 1 ] ] [ 1/4 [ C5 100 ] ] [ 1/4 [ C5 100 ] ] ] ] [ [ [ [ 4 4 ] ] [ 1/4 [ C5 100 ] ] [ 1/4 [ C5 100 ] ] [ 1/4 [ C5 100 ] ] [ 1/4 [ C5 100 ] ] ] ]');
  assert.deepEqual([...M.conCambio(s)].map(([, q]) => q?.chiave ?? '-').join(''), '---F---F');
});
prova('errori: chiave inventata, punto inesistente, voce su due righi', () => {
  const t = `score [ clefs FG ] [ ${VOCE} ]`, u = `score [ clefs G ] [ ${VOCE} ]`, p = (m) => ({ voce: 1, misura: m, posizione: '0' });
  assert.throws(() => M.mettiCambio(u, p(1), 'Pippo'), /unknown clef/); assert.throws(() => M.mettiCambio(u, p(9), 'F'), /no measure 9/); assert.throws(() => M.mettiCambio(u, p(1), null), /no clef change/); assert.throws(() => M.mettiCambio(t, p(1), 'F'), /more than one staff/);
});
prova('MusicXML: chiavi al loro posto, una volta sola con due voci sul rigo, ottava', () => {
  const nota = (s, d, x = '') => `<note>${x}<pitch><step>${s}</step></pitch><duration>${d}</duration></note>`, mis = (n, c) => `<measure number="${n}">${c}</measure>`;
  const testo = `<part id="P1">${mis(1, `<attributes><divisions>2</divisions></attributes>${nota('A', 2)}${nota('B', 2, '<chord/>')}${nota('C', 2)}${nota('D', 4)}<backup><duration>8</duration></backup>${nota('E', 8)}`)}${mis(2, nota('F', 8))}</part><part id="P2">${mis(1, nota('G', 8))}${mis(2, nota('A', 8))}</part>`;
  const q = [{ v: 2, m: 1, t: .5, chiave: 'F' }, { v: 1, m: 2, t: 0, chiave: 'G8vb' }, { v: 3, m: 2, t: 0, chiave: 'Alto' }];
  const r = [...M.conChiavi(testo, q, [2, 1]).matchAll(/<part (id="P\d")|<sign>(\w)<\/sign><line>(\d)<\/line>(<clef-octave-change>-1)?|<step>(\w)|<backup/g)].map((x) => (x[1] ? `|${x[1].at(-2)}` : x[2] ? `<${x[2]}${x[3]}${x[4] ? '-8' : ''}>` : x[5] ?? '&')).join('');
  assert.equal(r, '|1ABC<F4>D&E<G2-8>F|2G<C3>A');
});
// Le altezze scritte e sonanti di un testo, e una scelta per numero d'ordine nella voce.
const nomi = (t) => [...M.accordi(M.leggi(t))].map((x) => x.note.map((n) => n[0].replace(/\.$/, '')).join('+') || (x.grazia ? 'g' : '-')).join(' ');
const FRAZIONI = { 0: '0', .25: '1/4', .5: '1/2', .75: '3/4', .125: '1/8', .375: '3/8' };
const metti = (t, scelti, tipo) => M.mettiOttava(t, scelti.map(([v, m, a]) => ({ v, m, a })), tipo, (x) => FRAZIONI[x.t]);
prova('segni di ottava: sul rigo le note restano, il suono si sposta; tolti, tutto torna identico', () => {
  const v = bach(`score [clefs G G] [markers [[1 1 1/2] clef-F none] [[1 2 1/4] clef-Alto none]] [ ${VOCE} ] [ [ [[4 4]] [1/1 [C5 100]] ] [ [[4 4]] [1/1 [6030. 100]] ] ]`), rigo = nomi(M.mostrata(v));
  for (const tipo of ['8va', '8vb', '15ma']) for (const scelti of [[[1, 1, 2], [1, 1, 4]], [[1, 1, 5], [1, 2, 4]], [[1, 1, 1]], [[2, 2, 1]], [[1, 1, 1], [1, 2, 4], [2, 1, 1]]]) {
    const n = bach(metti(v, scelti, tipo)); assert.equal(nomi(M.mostrata(n)), rigo, `${tipo} ${scelti}`); assert.notEqual(nomi(n), nomi(v));
    const m = bach(M.mostrata(n)); assert.equal(bach(M.vera(m)), n, 'andata e ritorno'); assert.equal(bach(metti(n, scelti, null)), v, 'tolto');
  }
});
prova('segni di ottava: catena legata intera, acciaccature con la loro nota, un segno dentro un altro, errori', () => {
  const v = `score [ clefs G ] [ ${VOCE} ]`, dove = (t) => M.ottave(M.leggi(t)).map((q) => `${q.m}:${q.t}:${q.tipo}`).join(' ');
  assert.equal(dove(metti(v, [[1, 2, 1]], '8va')), '1:0.75:8va 2:0.25:loco');   // Sol legato oltre la stanghetta
  assert.equal(dove(metti(v, [[1, 2, 4]], '8va')), '2:0.5:8va'); assert.match(nomi(metti(v, [[1, 2, 4]], '8va')), /Eb6 D6$/);
  let t = metti(v, [[1, 1, 1], [1, 1, 4]], '8va'); assert.equal(dove(t), '1:0:8va 1:0.75:loco');
  t = metti(t, [[1, 1, 2]], '8vb'); assert.equal(dove(t), '1:0:8va 1:0.25:8vb 1:0.5:8va 1:0.75:loco'); assert.match(nomi(t), /^E6 C#4 C5 F#5 G3/);
  t = metti(t, [[1, 1, 2]], '8va'); assert.equal(dove(t), '1:0:8va 1:0.75:loco');
  assert.throws(() => metti(v, [[1, 1, 1]], null), /no octave line/); assert.throws(() => metti(v, [[1, 1, 1]], '22ma'), /unknown octave line/);
});
prova('MusicXML: octave-shift dalla prima all\'ultima nota, nella voce giusta', () => {
  const nota = (s, d, x = '') => `<note>${x}<pitch><step>${s}</step></pitch><duration>${d}</duration></note>`;
  const testo = `<part id="P1"><measure number="1"><attributes><divisions>2</divisions></attributes>${nota('A', 2)}${nota('B', 2)}${nota('C', 2, '<chord/>')}${nota('D', 4)}<backup><duration>8</duration></backup>${nota('E', 8)}</measure><measure number="2">${nota('F', 8)}<backup><duration>8</duration></backup>${nota('G', 8)}</measure></part>`;
  const r = [...M.conOttaveXml(testo, [{ v: 1, tipo: '8va', da: { m: 1, t: .25 }, a: { m: 1, t: .25 } }, { v: 2, tipo: '15ma', da: { m: 1, t: 0 }, a: { m: 2, t: 0 } }], [2]).matchAll(/type="(\w+)" size="(\d+)"|<step>(\w)/g)].map((x) => x[3] ?? `<${x[1]}${x[2]}>`).join('');
  assert.equal(r, 'A<down8>BC<stop8>D<down15>EFG<stop15>');
});
console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
