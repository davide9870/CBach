// scorrimento-pagina.mjs — la musica che scorre nella pagina vera: tasti simulati, legature, vista, immagini.
//   APP=/percorso/app USCITA=/tmp node prove/editor/scorrimento-pagina.mjs
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
// Sopra lo score ci sono le barre delle parti: il punto si misura dalla tela, dovunque stia.
const sopra = async (dx = 0) => { const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(400 + dx, b.y + 55); };
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc] [20 [auto p <]]]]] [1/4 [6200 100]] [1/2 [Eb5 100 0 [slots [20 [auto f =]]]]] ] [ [[4 4] []] [[1/12 [6500 100]] [1/12 [6600 100]] [1/12 [6700 100 0 [slots [22 stacc]]]]] [g [1/8 [7400 100]]] [1/4 [6900 100]] [1/2 [7000 100]] ] ] [ [ [[4 4] [[1/4 60]]] [1/1 [5000 100]] ] [ [[4 4] []] [1/2 [5000 100]] [1/2 [5200 100]] ] ]`;
const { p, errori, chiudi } = await pagina(T, { opzioni: { viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 } });
const testo = () => p.evaluate(() => base.testo()), note = () => p.evaluate(() => base.musica().map((v) => v.map((m) => `${[m.metro[0]].flat().join('+')}/${m.metro[1]}: ${m.accordi.map((a) => `${a.grazia ? 'g' : ''}${a.durata.join('/')}${a.pausa ? 'r' : ' ' + a.note.map((n) => n.mostrato + (n.legata ? '~' : '')).join('+')}`).join(', ')}`).join(' | ')));
const archi = () => p.evaluate(() => { const l = cbach.legature?.legature?.score ?? modulo.legature?.legature ?? modulo.legature; l?.aggiorna?.(); const a = base.musica()[0].flatMap((m) => m.accordi); return (l?.archi ?? []).map((x) => [l.accordi.indexOf(x.inizio), l.accordi.indexOf(x.fine)].map((i) => a[i]?.note[0]?.mostrato).join('→')); });
const scatta = async (n) => { await p.mouse.move(5, 400); await p.waitForTimeout(250); await p.screenshot({ path: `${USCITA}/scorre-${n}.png` }); };
const preme = async (t) => { await p.keyboard.press(t); await p.waitForTimeout(120); };
await sopra(); await p.waitForTimeout(100);
await p.evaluate(() => { cbach.invia('score', 'sel chord 1 1 1'); cbach.invia('score', 'sel chord 1 2 1'); cbach.invia('score', 'sel chord 1 1 2'); cbach.invia('score', 'cbach.slur'); base.scegli([]); });
const inizio = await testo(), arcoPrima = await archi(); ok('legatura C4→F4', arcoPrima.join() === 'C4→F4', arcoPrima.join());
await scatta('1-prima'); await sopra();
await preme('i'); ok('I accende il modo', await p.evaluate(() => base.scorrimento.attivo));
const r = await p.evaluate(() => { const r = base.scorrimento.inserisci({ voce: 1, misura: 1, posizione: '1/4' }, '[1/8 [8400 100]]'); if (r.ok) base.mettiPunto(r.punto); return r; });
ok('inserisce', r.ok, r.errore); console.log((await note()).join('\n')); ok('la legatura resta sulle sue note', (await archi()).join() === 'C4→F4', (await archi()).join());
await scatta('2-inserito'); await sopra();
await preme('Control+z'); ok('un Cmd Z', (await testo()) === inizio); ok('legatura dopo Cmd Z', (await archi()).join() === 'C4→F4');
await p.evaluate(() => base.scegli([{ voce: 1, misura: 1, indice: 2 }])); await preme('Backspace');
ok('Backspace chiude il buco', (await note())[0].startsWith('4/4: 1/4 C4, 1/2 '), (await note())[0]); await preme('Control+z'); ok('un Cmd Z', (await testo()) === inizio);
await p.evaluate(() => base.scegli([{ voce: 1, misura: 2, indice: 2 }])); await preme('Backspace'); ok('una nota di terzina: rifiutata e detta', (await testo()) === inizio && await p.evaluate(() => /whole tuplet/.test(document.querySelector('.editor-avviso')?.textContent)));
await scatta('3-errore'); await sopra();
await preme('i'); ok('I spegne il modo', !(await p.evaluate(() => base.scorrimento.attivo)));
await p.evaluate(() => base.scegli([{ voce: 1, misura: 1, indice: 2 }])); await preme('Backspace'); ok('fuori dal modo Backspace è quello di bach', (await note())[0].startsWith('4/4: 1/4 C4, 1/4r'), (await note())[0]); await preme('Control+z');
for (const [m, n] of [['5/8', 4], ['2+2+3/8', 5], ['3/4', 6]]) {
  const q = await p.evaluate((m) => base.cambiaMetro(1, m), m); ok(`metro ${m}`, q.ok, q.errore); console.log((await note()).join('\n')); await scatta(`${n}-metro`); await sopra();
  ok('  legatura', (await archi()).join() === 'C4→F4', (await archi()).join()); await preme('Control+z'); ok('  un Cmd Z', (await testo()) === inizio);
}
{ const q = await p.evaluate(() => { const c = document.querySelector('.editor-avviso'); c.hidden = true; const r = base.cambiaMetro(1, '7/9', { muto: true }), zitto = c.hidden; base.cambiaMetro(1, '7/9'); return { ok: r.ok, errore: r.errore, zitto, dice: !c.hidden }; }); ok('muto: errore solo nella risposta', !q.ok && q.errore && q.zitto && q.dice, JSON.stringify(q)); }
// Brano lungo: tempo e vista
const lungo = `score ${Array.from({ length: 2 }, () => `[ ${'[ [[4 4]] [[1/12 [6000 100]] [1/12 [6200 100]] [1/12 [6400 100]]] [1/8 [6500 100 0 [slots [22 stacc]]]] [1/8 [6700 100]] [1/4 [6900 100]] [1/16 [6000 100]] [1/16 [6000 100]] [1/16 [6000 100]] [1/16 [6000 100]] ] '.repeat(60)} ]`).join(' ')}`;
const t = await p.evaluate((l) => { cbach.invia('score', l); cbach.invia('score', 'inscreen [30]'); const x = () => Math.round(base.posto({ voce: 1, misura: 30, posizione: '0' }).x), a = x(); let t = performance.now(); const r = base.scorrimento.inserisci({ voce: 1, misura: 31, posizione: '1/4' }, '[1/8 [8400 100]]'); const t1 = performance.now() - t, b = x(); t = performance.now(); const q = base.cambiaMetro(1, '2/4'); return { a, b, r: r.ok, q: q.ok, e: r.errore + q.errore, inserire: Math.round(t1), metro: Math.round(performance.now() - t) }; }, lungo);
console.log('120 misure, 1200 note:', JSON.stringify(t)); ok('la vista non salta', t.a > 0 && t.a < 1100 && Math.abs(t.a - t.b) < 30, `${t.a} ${t.b}`);
// Da spento
await p.evaluate(() => { cbach.invia('score', 'cbach.editor 0'); }); ok('spento: I non fa nulla', await p.evaluate(() => { const a = base.scorrimento.attivo; return !a; }));
ok('nessun errore in console', !errori.length, errori.join(' | ')); await chiudi(); process.exit(no ? 1 : 0);
