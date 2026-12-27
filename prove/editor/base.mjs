// Uso: node prove/editor/base.mjs     (serve uscita/web, vedi banco.mjs)
// La base dell'editor senza pagina: azione, annulla, filtro, lettura, selezione, traduzione, tempi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modulo, motore, score } from './banco.mjs';
const { centsDi, mostrato, raz, piu, meno, per, confronta } = await modulo('editor/base.js'), { controlla, segni } = await modulo('editor/filtro.js');
const { creaLegature } = await modulo('script/legature.js');
let riuscite = 0, fallite = 0;
const prova = (nome, f) => { try { const r = f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 700)}`); } };
const scelti = (b) => b.scelta().map((a) => `${a.voce}.${a.misura}.${a.indice}${a.note.length ? `:${a.note.join('')}` : ''}`).join(' ');
const T = 'score [clefs G F] [keys CM DM] [ [ [[4 4] [[1/4 60]]] [1/4 [Eb5 100 0 [slots [22 stacc] [24 dolce]]] [6400 100]] [g [1/8 [6200 100]]] [1/12 [6700 100]] [1/12 [6750 100]] [1/12 [6700 100]] [-1/4] [1/4 [6000 100 1]] ] [ [[[2 2 3] 8] []] [1/8 [6000 100]] [3/4 [6100 100]] ] ] [ [ [[4 4] [[1/4 60]]] [1/1 [4800 100]] ] [ [[[2 2 3] 8] []] [7/8 [4800 100]] ] ]';

prova('frazioni e altezze', () => {
  assert.deepEqual(piu([1, 4], [1, 12]), [1, 3]); assert.deepEqual(meno([1, 4], [1, 4]), [0, 1]); assert.deepEqual(per([1, 4], [2, 3]), [1, 6]); assert.deepEqual(raz('6/8'), [3, 4]); assert.equal(confronta([1, 3], [1, 4]), 1);
  assert.deepEqual(['C5', 'Eb5', 'F#4', 'Dx5', 'Cq5', 'Dd5', 'C-1', 'C5+25c'].map(centsDi), [6000, 6300, 5400, 6400, 6050, 6150, -1200, 6025]);
  assert.deepEqual(['C5', 'Eb5', 'Bb-1', 'C5+25c'].map(mostrato), ['C4', 'Eb4', 'Bb-2', 'C4+25c']);
});
prova('musica: posizioni, acciaccature, gruppi, pause, 2+2+3/8, slot', () => {
  const { base } = score(T), m = base.musica(), a = m[0][0].accordi;
  assert.deepEqual(a.map((x) => [x.posizione.join('/'), x.durata.join('/'), x.pausa, x.grazia].join(' ')), ['0/1 1/4 false false', '1/4 1/8 false true', '1/4 1/12 false false', '1/3 1/12 false false', '5/12 1/12 false false', '1/2 1/4 true false', '3/4 1/4 false false']);
  assert.deepEqual(m[0][1].durata, [7, 8]); assert.deepEqual(a[0].slot.get(22), ['stacc']); assert.deepEqual(a[0].note.map((n) => n.mostrato), ['Eb4', 'E4']); assert.equal(m.length, 2);
});
prova('sestupletti e gruppi con figure doppie: posizioni giuste', () => {
  for (const g of [`[[leveltype 16] ${'[1/24 [6000 100]] '.repeat(6)}] [3/4 [7000 100]]`, `${'[1/12 [6000 100]] '.repeat(6)} [1/2 [7000 100]]`, `${'[1/20 [6000 100]] '.repeat(5)} [3/4 [7000 100]]`]) {
    const { base } = score(`score [ [ [[4 4]] ${g} ] ]`), a = base.musica()[0][0].accordi; let t = [0, 1];
    a.forEach((x, i) => { assert.deepEqual(x.posizione, t); assert.equal(x.indice, i + 1); t = piu(t, x.durata); }); assert.deepEqual(t, [1, 1]);
    base.scegli([a[2]]); assert.equal(base.scelta()[0].indice, 3);
  }
});
prova('una voce senza misure conta: prima, in mezzo e in fondo', () => {
  for (const v of [1, 2, 3]) {
    const { base, manda, oggetto } = score(T); assert.ok(base.azione(`insertvoice ${v}`).ok); const m = base.musica(), piena = v === 1 ? 2 : 1;
    assert.equal(m.length, 3); assert.deepEqual(m.map((x) => x.length), [1, 2, 3].map((n) => (n === v ? 0 : 2))); assert.equal(m[piena - 1][0].accordi[0].note[0].cents, 6300);
    base.scegli([{ voce: piena, misura: 1, indice: 3 }]); assert.equal(scelti(base), `${piena}.1.3:1`);
    assert.ok(base.azione('setslot [22 acc]').ok); assert.equal(scelti(base), `${piena}.1.3:1`); assert.deepEqual(base.musica()[piena - 1][0].accordi[2].slot.get(22), ['acc']);
    const a = base.posto({ voce: piena, misura: 2, posizione: [0, 1] }); assert.ok(a && a.y1 > a.y0); assert.equal(base.posto({ voce: v, misura: 1, posizione: [0, 1] }), null);
    base.annulla(); base.annulla(); assert.equal(base.musica().length, 2);
  }
});
prova('selezione: note, pause, note legate, e ritorno', () => {
  const { base, manda } = score(T);
  for (const s of [[[1, 1, 1, 2]], [[1, 1, 6]], [[1, 1, 7, 1]], [[1, 2, 2, 1]], [[1, 1, 2, 1], [2, 2, 1, 1]]]) { base.scegli(s.map(([voce, misura, indice, n]) => ({ voce, misura, indice, note: n ? [n] : [] }))); assert.equal(scelti(base), s.map(([v, b, i, n]) => `${v}.${b}.${i}${n ? `:${n}` : ''}`).join(' ')); }
  manda('sel all'); return `sel all: ${base.scelta().length} accordi`;
});
prova('azione composta: chiavi, armature, slot, numparts; un annulla e un ripeti; la selezione resta', () => {
  const { base, manda, oggetto } = score(T), t0 = base.testo(); base.scegli([{ voce: 1, misura: 1, indice: 1, note: [2] }]);
  const r = base.azione(['clefs F G', 'keys EbM CM', 'numparts 2', 'setslot [22 acc]', 'overtype [[2 2 0]] [ [ [1/8 [5500 100]] ] ]']), t1 = base.testo();
  assert.ok(r.ok && r.cambiato, r.errore); assert.equal(scelti(base), '1.1.1:2'); assert.equal(motore.leggi(oggetto, 'clefs'), 'F G');
  assert.deepEqual(base.musica()[0][0].accordi[0].note.map((n) => String(n.slot.get(22))), ['stacc', 'acc']);
  base.annulla(); assert.equal(base.testo(), t0); assert.equal(scelti(base), '1.1.1:2'); base.annulla(true); assert.equal(base.testo(), t1); manda('undo'); assert.equal(base.testo(), t0);
});
prova('un errore non cambia nulla e non mangia il passo prima', () => {
  const { base, manda } = score(T), t0 = base.testo(); manda('overtype [[1 2 0]] [ [ [1/8 [6500 100]] ] ]'); const t1 = base.testo();
  for (const m of [['clefs F F', 'overtype [[1 9 0]] [ [ [1/4 [5500 100]] ] ]'], 'clefs boh', 'undo', 'zoom 200', 'nonesiste 3', []]) { const r = base.azione(m); assert.equal(r.ok, false, String(m)); assert.ok(r.errore); assert.equal(base.testo(), t1); }
  const nulla = base.azione(['sel chord 1 1 1', 'clefs G F']); assert.ok(nulla.ok); assert.equal(nulla.cambiato, false);   // nessun passo
  base.annulla(); assert.equal(base.testo(), t0);
});
prova('dieci azioni e un passo di bach in mezzo, avanti e indietro', () => {
  const { base, manda } = score(T), testi = [base.testo()];
  for (let i = 0; i < 10; i++) { if (i === 5) manda('addmarker [1 1 1/8] mio'); else assert.ok(base.azione(`addmarker [1 1 ${i}/16] m${i}`).ok); testi.push(base.testo()); }
  for (let i = 9; i >= 0; i--) { base.annulla(); assert.equal(base.testo(), testi[i], `annulla ${i}`); }
  for (let i = 1; i <= 10; i++) { base.annulla(true); assert.equal(base.testo(), testi[i], `ripeti ${i}`); }
});
prova('la consegna non tocca altro: esempi del kit e brano a due voci', () => {
  const via = (t) => t.replace(/\[ markers .*?(?=\[ stafflines)/, '');
  for (const f of ['kit-max/esempi/score-1-metri.txt', 'kit-max/esempi/score-2-gruppi-e-travature.txt', 'kit-max/esempi/score-3-tempi-diversi.txt', 'kit-max/esempi/score-4-legature-e-segni.txt', 'prove/esempi/due-voci.txt']) {
    const { base } = score(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')), t = base.testo(); assert.ok(base.azione('addmarker [1 1 0] a').ok); assert.equal(via(base.testo()), via(t), f); assert.notEqual(base.testo(), t); base.annulla(); assert.equal(base.testo(), t);
  }
});
prova('quarti di tono e grafie scritte a mano restano', () => {
  const { base, oggetto, manda } = score(''); motore.cambia(oggetto, 'tonedivision', '4'); manda('score [ [ [[4 4] [[1/4 60]]] [1/4 [6050 100]] [1/4 [Fq5 100]] [1/4 [6150 100]] [1/4 [Gb5 100]] ] ]');
  const c = () => base.musica()[0][0].accordi.map((a) => `${a.note[0].nome} ${a.note[0].cents}`).join(', '), prima = c(); base.azione('addmarker [1 1 0] a'); assert.equal(c(), prima); return prima;
});
prova('testi con barre e virgolette negli slot', () => {
  const { base, manda } = score('score [ [ [[4 4]] [1/1 [6000 100]] ] ]'); manda('sel all'); assert.ok(base.azione('setslot [24 "sul pont. \\"x\\" a\\\\b"]').ok);
  const s = () => JSON.stringify(base.musica()[0][0].accordi[0].slot.get(24)), a = s(); base.azione('addmarker [1 1 0] a'); base.azione('clearmarkers'); assert.equal(s(), a); return a;
});
prova('legature di portamento: restano dopo azioni, annulla e ripeti', () => {
  const { base, manda, oggetto } = score('score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4]] [1/2 [6000 100]] [1/2 [6100 100]] ] ]');
  const l = creaLegature(motore, oggetto, 'score'), archi = () => { l.aggiorna(); return JSON.stringify(l.archi.map((x) => [x.inizio.posto, x.fine.posto, x.lato])); };
  for (const [a, b] of [['1 1 1', '1 1 3'], ['1 1 3', '1 2 1']]) { manda('unsel all'); manda(`sel chord ${a}`); manda(`sel chord ${b}`); l.comanda(); }
  l.lato(l.archi[0].id, 'below'); const a = archi();
  for (const m of ['setslot [22 acc]', 'clefs F', 'overtype [[1 2 1/2]] [ [ [1/8 [7200 100]] ] ]']) { assert.ok(base.azione(m).ok); assert.equal(archi(), a, m); }
  for (let i = 0; i < 3; i++) { base.annulla(); assert.equal(archi(), a); } for (let i = 0; i < 3; i++) { base.annulla(true); assert.equal(archi(), a); }
});
prova('filtro', () => {
  const no = ['clefs pippo', 'clefs G boh', 'clefs', 'keys H', 'keys B#M', 'numparts 0', 'measureinfo [7 9]', 'measureinfo [0 4]', 'measureinfo [a 4]', 'measureinfo [barline z]', 'setslot [22 inventata]', 'setslot [22 stacc boh]', 'setslot [20 [auto xyz]]', 'setslot [22 stacc'];
  const si = ['clefs G', 'clefs FGG G8vb', 'clefs auto', 'keys EbM', 'keys F#m CM', 'keys D', 'measureinfo [7 8]', 'measureinfo [[2 2 3] 8]', 'measureinfo [4 4] [[1/4 90]]', 'measureinfo [barline d]', 'setslot [22 stacc acc]', 'setslot [22]', 'setslot [20 [auto p <]]', 'setslot [20 sffz]', 'setslot [24 "sul pont."]', 'overtype [[1 1 0]] [ [ [1/4 [6000 100]] ] ]'];
  for (const m of no) assert.ok(controlla(m), `${m} passa`); for (const m of si) assert.equal(controlla(m), null, m);
  const { base, manda } = score('score [articulationinfo [[fullname stress] [shortname stress] [mainchar 58550]]] [ [ [[4 4]] [1/1 [6000 100]] ] ]'); manda('sel all');
  assert.ok(base.controlla('setslot [22 boh]')); assert.equal(base.controlla('setslot [22 stress]'), null); assert.ok(!segni.has('stress'));
});
prova('traduci: coppie in fila, e la musica che si legge è quella vera', () => {
  const { base } = score('score [ [ [[4 4]] [1/1 [6000 100]] ] ]'), piu_ = (n) => (t) => t.replace(/\[ (\d+)\. 100/g, (_, c) => `[ ${Number(c) + n}. 100`).replace(/\[ ([A-G][#b]*\d) 100/g, (_, c) => `[ ${centsDi(c) + n}. 100`);
  const ordine = []; const via = base.traduci({ vera: (t) => { ordine.push('v1'); return piu_(-1200)(t); }, mostrata: (t) => { ordine.push('m1'); return piu_(1200)(t); } });
  base.traduci({ vera: (t) => { ordine.push('v2'); return t; }, mostrata: (t) => { ordine.push('m2'); return t; } }, { prima: true });
  assert.equal(base.musica()[0][0].accordi[0].note[0].cents, 4800); assert.deepEqual(ordine.slice(0, 2), ['v1', 'v2']); ordine.length = 0;
  assert.ok(base.azione('addmarker [1 1 0] a').ok); assert.deepEqual(ordine.filter((x) => x[0] === 'm'), ['m2', 'm1']);
  assert.match(base.testo({ mostrato: true }), /\[ 6000\. 100/); assert.match(base.testo(), /\[ 4800\. 100/); via(); assert.equal(base.musica()[0][0].accordi[0].note[0].cents, 6000);
});
prova('funzioni degli altri fili: assenti lo dicono, registrate rispondono', () => {
  const { base } = score(T); assert.match(base.cambiaMetro(1, '3/4').errore, /cambiaMetro/); assert.equal(base.offerto('cambiaMetro'), false);
  const via = base.offri('cambiaMetro', (m, x) => ({ ok: true, errore: '', dati: [m, x] })); assert.deepEqual(base.cambiaMetro(1, '3/4').dati, [1, '3/4']); via(); assert.equal(base.offerto('cambiaMetro'), false);
  base.mettiPunto({ voce: 1, misura: 2, posizione: '2/8' }); assert.deepEqual(base.punto(), { voce: 1, misura: 2, posizione: [1, 4] });
});
prova('tempi', () => {
  const brano = (mis, voci) => score(`score [ ${'[ [[4 4] [[1/4 60]]] '.replace(/ $/, '')} ${'[1/16 [6000 100 0 [slots [22 stacc]]]] '.repeat(16)}] ${`[ [[4 4]] ${'[1/16 [6000 100]] '.repeat(16)}] `.repeat(mis - 1)}]`.replace('score ', '').replace(/^/, 'score ').replace(/(\[ .*\])$/, (v) => Array(voci).fill(v).join(' ')));
  const out = []; for (const [m, v] of [[15, 1], [60, 4]]) { const { base } = brano(m, v); base.azione('keys DM'); const t = performance.now(); assert.ok(base.azione(['sel chord 1 1 2', 'setslot [22 acc]']).ok); out.push(`${m * v * 16} note: ${Math.round(performance.now() - t)} ms`); } return out.join(', ');
});
console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
