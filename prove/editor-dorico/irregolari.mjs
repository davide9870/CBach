// irregolari.mjs — gruppi irregolari di 5, 6, 7, 9 e annidati, scritti con overtype come farebbe l'editor.
//   CBACH=/percorso/cbach node irregolari.mjs     (immagine in /tmp/irregolari.png)
import { writeFile } from 'node:fs/promises';
import { CBACH, prova, score, corto, motore } from './banco.mjs';
import { pagina } from './immagini.mjs';
const note = (n, d, da = 7200) => `[${Array.from({ length: n }, (_, i) => `[${d} [${da + i * 100} 100]]`).join(' ')}]`;
const B = 'score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] [ [[4 4] []] [1/1 [6200 100]] ] ]';
const mettere = (pos, g) => `overtype [[1 1 ${pos}]] [ [ ${g} ] ]`;
const casi = {
  '5:4 di sedicesimi in 1/4': [mettere('1/4', note(5, '1/20'))], '6:4 di sedicesimi in 1/4': [mettere('1/4', note(6, '1/24'))], '7:4 di sedicesimi in 1/4': [mettere('1/4', note(7, '1/28'))],
  '5:4 di ottavi in 1/2': [mettere('1/2', note(5, '1/10'))], '7:4 di ottavi in 1/2': [mettere('1/2', note(7, '1/14'))], '9:8 di sedicesimi in 1/2': [mettere('1/2', note(9, '1/18'))], '5:4 di quarti in 4/4': [mettere('0', note(5, '1/5'))],
  'valori misti nella quintina': [mettere('1/4', '[[1/10 [7200 100]] [1/20 [7300 100]] [-1/20] [1/20 [7400 100]]]')],
  'terzina dentro quintina (1/2)': [mettere('1/2', '[[1/10 [7200 100]] [1/10 [7300 100]] [[1/30 [7400 100]] [1/30 [7500 100]] [1/30 [7600 100]]] [1/10 [7700 100]] [1/10 [7800 100]]]')],
  'due terzine vicine restano due?': [mettere('1/4', note(3, '1/24') + ' ' + note(3, '1/24', 7500))],
  'quintina a cavallo della stanghetta': [mettere('7/8', note(5, '1/20'))],
  'nota nella quintina, da sola (terza nota)': [mettere('1/4', note(5, '1/20')), 'overtype [[1 1 7/20]] [ [ [1/20 [8400 100]] ] ]'],
  'due quintine vicine': [mettere('1/4', note(5, '1/20') + ' ' + note(5, '1/20', 7700))],
};
for (const [t, m] of Object.entries(casi)) prova(t, B, m, { undo: true });
for (const k of ['3', '5', '6', '7']) { const p = score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] ]'); console.log('ciclo salva/riapri', k); const g = note(+k, `1/${k * 4}`); p.m(mettere('1/4', g)); const a = p.tutto(), q = score(a); console.log('  uguale:', corto(p.corpo()) === corto(q.corpo())); p.fine(); q.fine(); }
// terzina dentro una quintina: bach la spezza sul quarto; con autoparserhythm 0 resta intera, anche riaprendo
for (const v of [1, 0]) { const p = score(B, { autoparserhythm: v }); p.m(casi['terzina dentro quintina (1/2)'][0]); const q = score(p.tutto(), { autoparserhythm: v }); console.log(`annidata, autoparserhythm ${v}:`, corto(p.corpo()), '| riaperta uguale:', corto(p.corpo()) === corto(q.corpo())); p.fine(); q.fine(); }
// MusicXML: rapporto scritto per ogni nota
{ const { esporta } = await import(`${CBACH}/app/esporta.js`); for (const n of [5, 6, 7]) { const p = score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] ]'); p.m(mettere('1/4', note(n, `1/${n * 4}`))); const x = new TextDecoder().decode(esporta(motore, p.o, 'musicxml', ''));
  console.log(`MusicXML ${n}:`, (x.match(/<actual-notes>\d+<\/actual-notes>\s*<normal-notes>\d+<\/normal-notes>/g) ?? []).map((y) => y.replace(/<[^>]*>|\s+/g, ' ').trim().replace(/\s+/, ':')).join(' '), '| parentesi:', (x.match(/<tuplet /g) ?? []).length); p.fine(); } }
const { p, chiudi } = await pagina({ opzioni: { viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 } });
await p.evaluate(async (righe) => { const { avvia } = await import('/motore.js'), m = await avvia();
  for (const [titolo, musica] of righe) { const W = 1050, H = 150, h = document.createElement('h3'), t = document.createElement('canvas'), o = m.crea('score'); h.textContent = titolo; t.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, t);
    m.misura(o, W, H, 2); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura'); for (const x of [`score ${musica}`, 'zoom 130']) { m.invia(o, 0, x); m.avanza(500); m.disegna(o); }
    const s = m.schermo.registra(t); for (let i = 0; i < 2; i++) { m.schermo.prepara(s, W, H, 2); m.disegna(o, s); m.avanza(50); } } },
[['5, 6 e 7 sedicesimi in un quarto', `[ [ [[4 4]] ${note(5, '1/20', 6700)} ${note(6, '1/24', 6700)} ${note(7, '1/28', 6700)} [1/4 [7200 100]] ] ]`],
 ['5 e 7 ottavi in una metà', `[ [ [[4 4]] ${note(5, '1/10', 6700)} ${note(7, '1/14', 6700)} ] ]`],
 ['5 quarti in una misura; 9 sedicesimi in una metà', `[ [ [[4 4]] ${note(5, '1/5', 6700)} ] [ [[4 4]] ${note(9, '1/18', 6700)} [1/2 [7200 100]] ] ]`],
 ['Valori misti e pausa; terzina dentro una quintina', `[ [ [[4 4]] [[1/10 [7200 100]] [1/20 [7300 100]] [-1/20] [1/20 [7400 100]]] [1/4 [7200 100]] [[1/10 [7200 100]] [1/10 [7300 100]] [[1/30 [7400 100]] [1/30 [7500 100]] [1/30 [7600 100]]] [1/10 [7700 100]] [1/10 [7800 100]]] ] ]`]]);
await writeFile('/tmp/irregolari.png', await p.screenshot({ fullPage: true })); await chiudi(); process.exit(0);
