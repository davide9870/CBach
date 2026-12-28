// gesti.mjs — inserimento e griglia nella pagina vera: mouse e tasti simulati in Chromium.
//   APP=/percorso/app USCITA=/tmp node prove/editor-inserimento/gesti.mjs     (immagini in USCITA)
import { pagina } from '../editor/pagina.mjs';
// Con un numero (0-13) fa solo quella parte: le parti non dipendono l'una dall'altra.
const PARTE = process.argv[2], USCITA = process.env.USCITA ?? '/tmp';
let fatte = 0, guaste = 0; const vero = (v, nome, x = '') => { fatte++; if (!v) guaste++; console.log(v ? 'ok    ' : 'ERRORE', nome, v ? '' : `\n         ${x}`); };
const N = 'C C# D Eb E F F# G Ab A Bb B'.split(' ');
async function apri(testo, alta = 200, zoom = 130) {
  const q = await pagina(testo, { opzioni: { deviceScaleFactor: 2, viewport: { width: 1100, height: 420 } } }), { p } = q;
  await p.evaluate(([a, z]) => { modulo.alta(a); cbach.motore.cambia(modulo.oggetto, 'vzoom', z); cbach.motore.cambia(modulo.oggetto, 'zoom', z); cbach.motore.avanza(0); modulo.riquadro.chiedi(); }, [alta, zoom]);
  await p.waitForTimeout(400);
  const casa = await p.locator('.bach canvas').first().boundingBox(); await p.mouse.move(casa.x + casa.width - 30, casa.y + 6);
  const s = { ...q, casa,
    tasti: async (...k) => { for (const x of k) { await p.keyboard.press(x); await p.waitForTimeout(30); } },
    dice: () => p.evaluate((N) => base.musica().map((v) => v.map((m) => m.accordi.map((a) => { const d = a.durata[1] === 1 ? `${a.durata[0]}` : a.durata.join('/'); return (a.grazia ? 'g' : '') + (a.pausa ? `-${d}` : `${d}:` + a.note.map((n) => N[((Math.round(n.cents / 100) % 12) + 12) % 12] + Math.floor(n.cents / 1200 + 1e-6) + (n.legata ? '~' : '') + [...n.slot.keys()].map((k) => `!${k}`).join('')).join('+')); }).join(' ')).join(' | ')).join(' // '), N),
    linea: (voce, m, t) => p.evaluate(([voce, m, t]) => { const l = base.inserimento.calcola().linee.find((x) => x.voce === voce && x.m === m && x.p.join('/') === t); return l && { x: l.x, y0: l.y0, y1: l.y1 }; }, [voce, m, t]),
    // Clic vicino a una linea della griglia (dx pixel più in là), all'altezza di un grado sopra la riga bassa del rigo.
    clic: async (voce, m, t, gradi, dx = 0, tasto = {}) => { const l = await s.linea(voce, m, t); if (!l) throw new Error(`nessuna linea ${voce} ${m} ${t}`); await p.mouse.click(casa.x + l.x + dx, casa.y + l.y1 - gradi * (l.y1 - l.y0) / 8, tasto); await p.waitForTimeout(60); },
    punto: () => p.evaluate(() => { const q = base.punto(); return q && `${q.voce} ${q.misura} ${q.posizione.join('/')}`; }),
    avviso: () => p.evaluate(() => { const a = document.querySelector('.editor-avviso'); return a && !a.hidden ? a.textContent : ''; }),
    foto: (n) => p.screenshot({ path: `${USCITA}/${n}.png` }), scegli: (...l) => p.evaluate((l) => base.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice }))), l) };
  return s;
}
const uguale = async (s, atteso, nome) => { const d = await s.dice(); vero(d === atteso, nome, `esce   ${d}\n         atteso ${atteso}\n         avviso ${await s.avviso()}`); };
const fine = async (s) => { vero(!s.errori.length, 'nessun errore nella pagina', s.errori.join('\n')); await s.chiudi(); };
const VUOTO = 'score [clefs G F] [ [ [[4 4] [[1/4 60]]] [-1/1] ] [ [[5 8]] [-5/8] ] ] [ [ [[4 4]] [-1/1] ] [ [[5 8]] [-5/8] ] ]';

if (PARTE === undefined || PARTE === '0') { console.log('— Tasti, due voci, 4/4 e 5/8');
  const s = await apri(VUOTO), inizio = await s.dice();
  await s.tasti('c', '4'); vero(await s.dice() === inizio, 'prima di entrare in inserimento le lettere non scrivono'); await s.tasti('Escape');
  await s.tasti('Shift+N', '4', 'c', 'd', 'e', '5', 'f'); await uguale(s, '1/8:C6 1/8:D6 1/8:E6 1/8:F6~ 1/8:F6 -1/8 -1/4 | -5/8 // -1 | -5/8', 'ottavi e quarti con i numeri');
  vero(await s.punto() === '1 1 5/8', 'il cursore va avanti', await s.punto());
  await s.tasti('.', 'g', ','); console.log('       ', await s.dice(), await s.punto());
  await s.tasti('Control+z'); vero(await s.punto() === '1 1 5/8', 'annullando il cursore torna indietro', await s.punto());
  await s.tasti('.', '=', 'c', '-', 'b'); console.log('       ', await s.dice());
  { const x = await s.p.evaluate(() => { const l = base.inserimento.calcola().linee; return [1, 2].map((v) => l.filter((q) => q.voce === v).map((q) => q.x.toFixed(1)).join(' ')); }); vero(x[0] === x[1], 'le linee delle due voci coincidono, anche dove una ha solo pause', x.join('\n         ')); }
  await s.foto('ins-1'); await s.tasti('ArrowDown'); vero((await s.punto()).startsWith('2 '), 'freccia in giù: voce sotto', await s.punto());
  await s.tasti('Escape'); const ora = await s.dice(); await s.tasti('Escape', 'c'); vero(await s.dice() === ora, 'dopo Esc le lettere non scrivono più'); await fine(s); }

if (PARTE === undefined || PARTE === '1') { console.log('— Clic agganciato');
  const s = await apri(VUOTO); await s.tasti('Shift+N', '4');
  await s.clic(1, 1, '3/8', 0, 4); await uguale(s, '-3/8 1/8:E5 -1/2 | -5/8 // -1 | -5/8', 'clic 4 px a destra della linea 3/8, sul rigo in basso: Mi');
  await s.clic(2, 2, '1/8', 8, -4); await uguale(s, '-3/8 1/8:E5 -1/2 | -5/8 // -1 | -1/8 1/8:A4 -1/8 -1/4', 'voce sotto, chiave di Fa, 5/8: La');
  await s.clic(1, 1, '3/8', -4); await uguale(s, '-3/8 1/8:A4 -1/2 | -5/8 // -1 | -1/8 1/8:A4 -1/8 -1/4', 'clic sotto il rigo, con i tagli addizionali');
  await s.tasti('q'); await s.clic(1, 1, '3/8', 2); await s.clic(1, 1, '3/8', 4); console.log('       ', await s.dice());
  await s.tasti('q'); await s.clic(1, 1, '3/8', 13); console.log('       ', await s.dice());
  const l = await s.linea(1, 1, '1/2'); await s.p.mouse.move(s.casa.x + l.x + 3, s.casa.y + l.y0 - 14); await s.p.waitForTimeout(80); await s.foto('ins-2');
  // oltre l'ultima stanghetta
  await s.tasti('5'); const z = await s.p.evaluate(() => { const r = base.inserimento.calcola().righi.findLast((x) => x.voce === 1); return [r.x1, (r.y0 + r.y1) / 2]; });
  await s.p.mouse.click(s.casa.x + z[0] + 30, s.casa.y + z[1]); await s.p.waitForTimeout(80); vero((await s.dice()).split(' // ').every((v) => v.split(' | ').length === 3), 'clic dopo la fine: una misura in più in tutte e due le voci', await s.dice());
  await fine(s); }

if (PARTE === undefined || PARTE === '2') { console.log('— Accordi, legature, forbici');
  const s = await apri('score [ [ [[4 4] [[1/4 60]]] [1/1 [6700 100 0 [slots [22 stacc]]]] ] [ [[4 4]] [-1/1] ] ]'); await s.tasti('Shift+N');
  await s.tasti('ArrowRight', 'ArrowRight', 'u'); await uguale(s, '1/4:G5!22 3/4:G5!22 | -1', 'U taglia al cursore');
  await s.tasti('ArrowLeft', 'ArrowLeft', 'q', 'b'); await uguale(s, '1/4:G5!22+B5 3/4:G5!22 | -1', 'Q e una lettera: accordo'); vero(await s.punto() === '1 1 0/1', 'in un accordo il cursore resta', await s.punto());
  await s.tasti('q', 'ArrowRight', 'ArrowRight', '5', 'c', 't'); await uguale(s, '1/4:G5!22+B5 1/2:C6 1/4:G5!22 | -1', 'C e T: il Do si allunga di un quarto');
  await s.p.locator('button[aria-label^=Scissors]').click(); await s.clic(1, 1, '3/8', 4); await uguale(s, '1/4:G5!22+B5 1/8:C6 1/8:C6~ 1/4:C6 1/4:G5!22 | -1', 'forbici con il mouse'); await s.clic(1, 2, '7/8', 4); vero(/No note/.test(await s.avviso()), 'forbici su una pausa: avviso', await s.avviso()); await s.foto('ins-3'); await fine(s); }

if (PARTE === undefined || PARTE === '3') { console.log('— Alt e frecce');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [Eb5 100 0 [slots [22 stacc] [7 dolce]]]] [-1/2] ] [ [[5 8]] [-1/8] [1/2 [6700 100]] ] ] [ [ [[4 4]] [1/1 [6400 100]] ] [ [[5 8]] [5/8 [6200 100]] ] ]';
  const s = await apri(T), inizio = await s.dice(); await s.scegli([1, 1, 2]);
  for (let i = 0; i < 6; i++) await s.tasti('Alt+ArrowRight'); console.log('       ', await s.dice()); vero((await s.dice()).includes('| 1/4:Eb5!7!22') || (await s.dice()).includes('| 1/4:Eb5!22!7'), 'sei volte Alt →: il Mib passa la stanghetta con i suoi slot', await s.dice());
  const scelti = await s.p.evaluate(() => base.scelta().map((a) => `${a.voce} ${a.misura} ${a.posizione.join('/')}`).join()); vero(scelti === '1 2 0/1', 'resta scelto', scelti);
  for (let i = 0; i < 6; i++) await s.tasti('Control+z'); vero(await s.dice() === inizio, 'sei Cmd Z riportano tutto', await s.dice());
  await s.scegli([1, 1, 1]); await s.tasti('Alt+ArrowLeft'); vero(await s.dice() === inizio && /start of the score/.test(await s.avviso()), 'all’inizio del brano: avviso', await s.avviso()); await fine(s); }

if (PARTE === undefined || PARTE === '4') { console.log('— Gruppi irregolari');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/8 [C5 100 0 [slots [22 stacc]]]] [1/8 [Eb5 100]] [1/4 [F5 100]] [1/4 [G5 100]] [1/4 [A5 100]] ] [ [[5 8]] [-5/8] ] ]';
  const s = await apri(T), inizio = await s.dice(), bottone = async (r) => { await s.p.locator('button[aria-label^=Tuplet]').click(); if (r === 'foto') return; await s.p.locator('.elenco button', { hasText: r }).click(); await s.p.waitForTimeout(80); };
  await s.scegli([1, 1, 5]); const zitti = await s.p.evaluate(() => ['7:4', 'x'].map((t) => base.gruppo(t, { muto: true }))); vero(zitti.every((e) => !e.ok && e.errore) && !await s.avviso() && await s.dice() === inizio, 'con muto l’errore torna a chi chiama, senza avviso', JSON.stringify(zitti) + await s.avviso());
  await s.scegli([1, 1, 1]); await bottone('foto'); await s.foto('ins-4'); await s.p.locator('.elenco button', { hasText: '5:4' }).click(); await s.p.waitForTimeout(80);
  await uguale(s, '1/10:C5!22 1/10:Eb5 1/5:F5 -1/10 1/4:G5 1/4:A5 | -5/8', 'pulsante 5:4 sul primo ottavo'); await s.foto('ins-5');
  await s.tasti('Control+z'); vero(await s.dice() === inizio, 'un solo Cmd Z');
  await s.scegli([1, 1, 5]); await bottone('3:2'); vero(await s.dice() === inizio && /does not fit/.test(await s.avviso()), '3:2 sull’ultimo quarto: avviso e nulla cambia', await s.avviso());
  await s.p.locator('button[aria-label^=Tuplet]').click(); await s.p.locator('.elenco input').fill('7:4'); await s.p.keyboard.press('Enter'); await s.p.waitForTimeout(50); vero(/does not fit/.test(await s.avviso()), 'rapporto scritto a mano: arriva', await s.avviso());
  // in inserimento, 5/8
  await s.scegli([1, 2, 1]); await s.tasti('Shift+N', '3'); await bottone('5:4'); await s.p.waitForTimeout(80); await s.foto('ins-6'); await s.tasti('c', 'd', ',', 'e', 'f'); console.log('       ', await s.dice(), await s.punto());
  vero((await s.dice()).endsWith('| 1/20:C6 1/20:D6 -1/20 1/20:E6 1/20:F6 -1/8 -1/4'), 'quintina scritta nota per nota in 5/8', await s.dice());
  await s.tasti('g', 'a'); console.log('       ', await s.dice(), await s.punto()); await s.foto('ins-7');
  vero(await s.p.evaluate(() => base.gruppo('abc').ok === false), 'gruppo(«abc») rifiutato'); await fine(s); }

if (PARTE === undefined || PARTE === '5') { console.log('— Due voci sullo stesso rigo, spento, brano lungo');
  const s = await apri('score [numparts 2] [clefs G G] [ [ [[4 4] [[1/4 60]]] [1/1 [7600 100]] ] ] [ [ [[4 4]] [1/1 [6400 100]] ] ]', 140);
  await s.tasti('Shift+N', 'ArrowDown'); await s.clic(2, 1, '1/2', 0); await uguale(s, '1:E6 // 1/2:E5 1/4:E5 1/4:E5', 'il clic scrive nella voce del cursore'); await s.foto('ins-8');
  const prima = await s.dice(); await s.p.evaluate(() => cbach.invia('score', 'cbach.editor 0')); await s.tasti('Shift+N', '5', 'c'); vero(await s.dice() === prima && await s.p.locator('.editor-inserimento').isHidden(), 'editor spento: niente tasti e niente pulsanti'); await fine(s);
  const L = `score ${[8, 1].map((n) => `[ ${Array.from({ length: 60 }, () => `[ [[4 4]] ${`[1/${n} [6700 100]] `.repeat(n)} ]`).join(' ')} ]`).join(' ')}`, q = await apri(L);
  console.log('        60 misure, 2 voci:', await q.p.evaluate(() => { const i = base.inserimento; i.stato.unita = [1, 32]; let t = performance.now(); const n = i.calcola().linee.length; const a = performance.now() - t; t = performance.now(); i.calcola(); const b = performance.now() - t; i.attiva(true); t = performance.now(); i.lettera('c', 0); return `${n} linee a 1/32 in ${a.toFixed(0)} ms, rilette in ${b.toFixed(1)} ms, una nota in ${(performance.now() - t).toFixed(0)} ms`; }));
  await q.p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 40, posizione: [0, 1] }); base.inserimento.stato.unita = [1, 8]; }); await q.tasti('ArrowRight'); await q.p.waitForTimeout(200); const l = await q.linea(1, 40, '1/8'); vero(l && l.x > 0 && l.x < 1080, 'il cursore fuori vista fa scorrere lo score', JSON.stringify(l));
  if (l) { await q.clic(1, 40, '1/4', 8, 2); vero((await q.dice()).split(' | ')[39].split(' ')[2].startsWith('1/4:F6'), 'clic dopo lo scorrimento', (await q.dice()).split(' | ')[39]); } await q.foto('ins-9'); await fine(q); }
if (PARTE === undefined || PARTE === '6') { console.log('— Con la musica che scorre (scorrimento.js)');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100 0 [slots [22 stacc]]]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/1 [G5 100]] ] ] [ [ [[4 4]] [1/1 [C4 100]] ] [ [[4 4]] [1/1 [D4 100]] ] ]';
  const s = await apri(T), inizio = await s.dice(), c = () => s.dice().then((d) => d.split(' // ')[0]);
  if (!await s.p.evaluate(() => !!base.scorrimento)) console.log('saltata: scorrimento.js non c’è in questa copia');
  else {
    const passo = async (nome, atteso, punto, ...k) => { await s.tasti(...k); const d = await c(); vero(d === atteso, nome, `esce   ${d}\n         atteso ${atteso}\n         avviso ${await s.avviso()}`); vero(await s.punto() === punto, `${nome}: cursore`, await s.punto()); };
    await s.tasti('Shift+N', 'ArrowRight', 'ArrowRight', 'i'); vero(await s.p.evaluate(() => base.scorrimento.attivo), 'I accende il modo inserimento anche mentre si scrive');
    await passo('una lettera: il seguito scorre', '1/4:C5!22 1/4:A4 1/4:D5 1/4:E5 | 1/4:F5 3/4:G5~ | 1/4:G5 -3/4', '1 1 1/2', '5', 'a');
    const due = (await s.dice()).split(' // ')[1]; vero(due.startsWith('1:C4 | 1:D4'), 'l’altra voce non si muove', due);
    await s.tasti('Control+z'); vero(await s.dice() === inizio, 'un Cmd Z toglie nota e scorrimento', await s.dice()); vero(await s.punto() === '1 1 1/4', 'e il cursore torna', await s.punto());
    await passo('una pausa: il seguito scorre', '1/4:C5!22 -1/4 1/4:D5 1/4:E5 | 1/4:F5 3/4:G5~ | 1/4:G5 -3/4', '1 1 1/2', ','); await s.tasti('Control+z');
    await s.tasti('ArrowLeft', 'ArrowLeft', 'q', 'e'); vero((await c()).startsWith('1/4:C5!22+E6 1/4:D5'), 'aggiungere a un accordo non sposta nulla', await c()); await s.tasti('Control+z', 'q');
    await s.clic(1, 1, '1/4', 4); vero(/^1\/4:C5!22 1\/4:B5 1\/4:D5 1\/4:E5 \| /.test(await c()), 'anche con il clic il seguito scorre', await c()); await s.tasti('Control+z');
    await s.tasti('4'); await s.p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 4] }); base.inserimento.gruppo('3:2'); }); await passo('una terzina nota per nota: il seguito scorre una volta sola', '1/4:C5!22 1/12:C5 1/12:D5 1/12:E5 1/4:D5 1/4:E5 | 1/4:F5 3/4:G5~ | 1/4:G5 -3/4', '1 1 1/2', 'c', 'd', 'e'); await s.foto('ins-10');
    await s.tasti('i', 'Escape'); }
  await fine(s); }

if (PARTE === undefined || PARTE === '7') { console.log('— Con le chiavi a metà brano (chiavi.js)');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/4 [C4 100 0 [slots [22 stacc]]]] [1/4 [D4 100]] [-1/2] ] ]';
  const s = await apri(T);
  if (!await s.p.evaluate(() => !!base.chiaveA)) console.log('saltata: chiavi.js non c’è in questa copia');
  else {
    const e = await s.p.evaluate(() => base.cambiaChiave({ voce: 1, misura: 2, posizione: [0, 1] }, 'F')); await s.p.waitForTimeout(200); vero(e.ok, 'cambio di chiave alla misura 2', e.errore); const inizio = await s.dice();
    await s.tasti('Shift+N', '5'); await s.clic(1, 2, '1/2', 0, 3); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:C4!22 1/4:D4 1/4:G3 -1/4', 'clic sul rigo in basso dopo il cambio: Sol della chiave di Fa'); await s.foto('ins-11');
    await s.tasti('a'); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:C4!22 1/4:D4 1/4:G3 1/4:A3', 'poi una lettera');
    await s.tasti('Control+z', 'Control+z'); vero(await s.dice() === inizio, 'due Cmd Z', await s.dice());
    await s.clic(1, 1, '1/4', 0, 3); await uguale(s, '1/4:C5 1/4:E5 1/4:E5 1/4:F5 | 1/4:C4!22 1/4:D4 -1/2', 'prima del cambio vale la chiave di Sol'); await s.tasti('Control+z', 'Escape');
    await s.scegli([1, 1, 4]); await s.tasti('Alt+ArrowRight', 'Alt+ArrowRight'); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 -1/4 | 1/4:F5 1/4:D4 -1/2', 'Alt → oltre il cambio: stessa altezza'); await s.tasti('Control+z', 'Control+z');
    await s.scegli([1, 2, 1]); await s.p.evaluate(() => base.gruppo('3:2')); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/6:C4!22 1/6:D4 -1/6 -1/2', '3:2 dopo il cambio'); vero(await s.p.evaluate(() => base.chiaveA({ voce: 1, misura: 2, posizione: [0, 1] })) === 'F', 'la chiave resta'); }
  await fine(s); }

if (PARTE === undefined || PARTE === '8') { console.log('— Con le armature a metà brano (armature.js)');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/4 [F#5 100]] [-3/4] ] ]';
  const s = await apri(T);
  if (!await s.p.evaluate(() => !!base.armaturaA)) console.log('saltata: armature.js non c’è in questa copia');
  else {
    const e = await s.p.evaluate(() => base.cambiaArmatura(2, 'D')); await s.p.waitForTimeout(200); vero(e.ok, 'Re maggiore dalla misura 2', e.errore); const inizio = await s.dice();
    await s.tasti('Shift+N', '5'); await s.clic(1, 2, '1/4', 1, 3); await s.tasti('c', '0', 'f'); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 1/4:F5 | 1/4:F#5 1/4:F#5 1/4:C#5 1/4:F5', 'clic e lettere prendono i diesis di Re; il bequadro vale'); await s.foto('ins-12');
    await s.tasti('Control+z', 'Control+z', 'Control+z'); vero(await s.dice() === inizio, 'tre Cmd Z', await s.dice());
    await s.clic(1, 1, '1/4', 1, 3); await uguale(s, '1/4:C5 1/4:F5 1/4:E5 1/4:F5 | 1/4:F#5 -3/4', 'prima del cambio niente diesis'); await s.tasti('Control+z', 'Escape');
    await s.scegli([1, 1, 4]); await s.tasti('Alt+ArrowRight', 'Alt+ArrowRight', 'Alt+ArrowRight', 'Alt+ArrowRight'); await uguale(s, '1/4:C5 1/4:D5 1/4:E5 -1/4 | -1/4 1/4:F5 -1/2', 'Alt → oltre il cambio: il Fa resta Fa'); }
  await fine(s); }

if (PARTE === undefined || PARTE === '9') { console.log('— Una voce senza misure');
  const s = await apri('score [ [ [[4 4] [[1/4 60]]] [1/1 [C5 100]] ] ] [ ]'); await s.tasti('Shift+N', '5', 'c', 'ArrowDown', 'd'); await uguale(s, '1/4:C6 1/4:D6 1/2:C5 // ', 'freccia in giù: la voce senza misure si salta');
  await s.tasti('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'e'); const d = await s.dice(); vero(d.startsWith('1/4:C6 1/4:D6 1/2:C5 | 1/4:E5'), 'oltre la fine si aggiunge una misura', d); await fine(s); }

if (PARTE === undefined || PARTE === '10') { console.log('— Come nelle prove in Dorico: alterazioni, ottava, acciaccature, più gruppi');
  const s = await apri(VUOTO), segni = () => s.p.evaluate(() => { const { motore } = cbach, o = modulo.oggetto; motore.disegna(o); const id = motore.accordi(o, 0); return motore.posizioni(o, id[0].id, id.at(-1).id).accordi.map((a) => a.alterazioni.length).join(' '); });
  await s.tasti('Shift+N', '4', '=', 'f', 'f', ',', 'f', 'g', 'f', '0', 'f', 'f'); await uguale(s, '1/8:F#5 1/8:F#5 -1/8 1/8:F#5 1/8:G5 1/8:F#5 1/8:F5 1/8:F5 | -5/8 // -1 | -5/8', 'dopo un Fa♯ la lettera F scrive Fa♯; il bequadro lo toglie, e vale anche lui');
  vero(await segni() === '1 0 1 0 1 1 0', 'segno nascosto sul Fa♯ ripetuto, mostrato dopo una pausa e dopo un’altra nota', await segni()); await s.foto('ins-13');
  await s.tasti('f'); vero((await s.dice()).includes('| 1/8:F5 -'), 'nella misura dopo l’alterazione non vale più', await s.dice());
  const prima = await s.dice(); await s.tasti('Shift+E'); await s.tasti('Escape'); vero(await s.dice() === prima, 'Shift e una lettera non scrive note'); if (!await s.p.evaluate(() => base.inserimento.attivo)) await s.tasti('Shift+N');
  await s.p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 2, posizione: [1, 8] }); base.inserimento.stato.grado = null; }); await s.tasti('Shift+Alt+KeyE'); vero((await s.dice()).includes('| 1/8:F5 1/8:E6 -'), 'Shift Alt e la lettera: il Mi sopra, non quello più vicino', await s.dice());
  await s.p.evaluate(() => { base.mettiPunto({ voce: 2, misura: 1, posizione: [0, 1] }); base.inserimento.stato.grado = null; });
  const grazie = async (atteso, nome) => { const d = (await s.dice()).split(' // ')[1].split(' | ')[0]; vero(d === atteso, nome, `esce   ${d}\n         atteso ${atteso}\n         avviso ${await s.avviso()}`); };
  await s.tasti('/', 'c', '3', 'd'); await grazie('g1/8:C4 g1/16:D4 -1', '/ e due lettere: due acciaccature davanti alla pausa'); vero(await s.punto() === '2 1 0/1', 'il cursore resta', await s.punto());
  await s.tasti('q', 'e', 'g', 'q'); await grazie('g1/8:C4 g1/16:D4 g1/16:E4+G4 -1', 'con Q un accordo di acciaccature'); const ora = await s.dice(); await s.tasti(','); vero(await s.dice() === ora && /cannot be a rest/.test(await s.avviso()), 'una pausa: avviso', await s.avviso()); await s.foto('ins-14');
  await s.tasti('/', '6', 'a'); await grazie('g1/8:C4 g1/16:D4 g1/16:E4+G4 1/2:A4 -1/2', 'spento /, la nota nuova tiene le acciaccature'); await s.tasti('Control+z', 'Control+z'); await grazie('g1/8:C4 g1/16:D4 g1/16:E4 -1', 'ogni Cmd Z ne toglie una');
  await s.p.locator('button[aria-label^="Grace notes"]').click(); await s.clic(2, 1, '1/2', 4, 2); await grazie('g1/8:C4 g1/16:D4 g1/16:E4 -1/2 g1/2:D4 -1/2', 'dal pulsante e con il clic, alla linea più vicina'); await s.foto('ins-15'); await s.tasti('Escape');
  await s.p.evaluate(() => cbach.invia('score', 'cbach.editor 0')); await s.p.waitForTimeout(60); vero(await s.p.evaluate(() => cbach.motore.leggi(modulo.oggetto, 'showaccidentalspreferences')) === '0', 'editor spento: le alterazioni si vedono come prima'); await fine(s);
  const O = 'score [ [ [[4 4] [[1/4 60]]] ' + ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'].map((a) => `[1/8 [${a} 100]]`).join(' ') + ' ] ]', q = await apri(O); await q.scegli(...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => [1, 1, i]));
  await q.p.locator('button[aria-label^=Tuplet]').click(); await q.p.locator('.elenco button', { hasText: '3:2' }).click(); await q.p.waitForTimeout(80); await uguale(q, '1/12:C5 1/12:D5 1/12:E5 1/12:F5 1/12:G5 1/12:A5 -1/4 1/8:B5 1/8:C6', 'otto crome e 3:2: due terzine'); await q.foto('ins-16');
  await q.tasti('Control+z'); await uguale(q, '1/8:C5 1/8:D5 1/8:E5 1/8:F5 1/8:G5 1/8:A5 1/8:B5 1/8:C6', 'un solo Cmd Z'); await fine(q); }

if (PARTE === undefined || PARTE === '11') { console.log('— Note già scritte, a inserimento spento; quarti di tono');
  const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100]] [3/4 [E5 100 1]] ] [ [[4 4]] [1/4 [E5 100]] [1/4 [F5 100]] [1/2 [G5 100]] ] ]', s = await apri(T), inizio = await s.dice(), slot = () => s.p.evaluate(() => cbach.motore.leggi(modulo.oggetto, 'activeslot'));
  const testa = (m, i) => s.p.evaluate(([m, i]) => { const { motore } = cbach, o = modulo.oggetto, tutti = motore.accordi(o, 0), n = base.musica()[0].flatMap((x) => x.accordi).filter((a) => !a.pausa).findIndex((a) => a.misura === m && a.indice === i); return motore.posizioni(o, tutti[0].id, tutti.at(-1).id).accordi[n].note[0]; }, [m, i]);
  const clic = async (m, i) => { const [x, y] = await testa(m, i); await s.p.mouse.click(s.casa.x + x, s.casa.y + y); await s.p.waitForTimeout(80); };
  for (const [m, i] of [[1, 2], [2, 1]]) {
    await clic(m, i); await s.tasti('Alt+ArrowUp'); await uguale(s, '1/4:C5 3/4:F5~ | 1/4:F5 1/4:F5 1/2:G5', `Alt e freccia su dalla nota legata ${m}.${i}: si muovono tutte e due`); await s.tasti('Control+z'); vero(await s.dice() === inizio, 'un solo Cmd Z', await s.dice());
    const [x, y] = await testa(m, i); await s.p.mouse.move(s.casa.x + x, s.casa.y + y); await s.p.mouse.down(); for (let d = 1; d <= 12; d++) await s.p.mouse.move(s.casa.x + x, s.casa.y + y - d); await s.p.mouse.up(); await s.p.waitForTimeout(120);
    const q = /^1\/4:C5 3\/4:(\S+)~ \| 1\/4:(\S+) 1\/4:F5/.exec(await s.dice()); vero(q && q[1] === q[2] && q[1] !== 'E5', 'trascinata: si muovono tutte e due, ancora legate', await s.dice()); await s.tasti('Control+z'); vero(await s.dice() === inizio, 'un solo Cmd Z', await s.dice()); }
  await clic(1, 1); await s.tasti('4'); await uguale(s, '1/8:C5 -1/8 3/4:E5~ | 1/4:E5 1/4:F5 1/2:G5', '5 su una nota scelta: croma'); await s.tasti('.'); await uguale(s, '3/16:C5 -1/16 3/4:E5~ | 1/4:E5 1/4:F5 1/2:G5', 'poi il punto: la nota resta scelta');
  await s.p.locator('button[aria-label^="Half note"]').click(); await s.p.waitForTimeout(60); await uguale(s, '1/2:C5 1/2:E5~ | 1/4:E5 1/4:F5 1/2:G5', 'dal pulsante: metà'); await s.foto('ins-17');
  await s.tasti('u'); await uguale(s, '1/4:C5 1/4:C5 1/2:E5~ | 1/4:E5 1/4:F5 1/2:G5', 'U la divide a metà'); await s.tasti('t'); await uguale(s, '1/2:C5 1/2:E5~ | 1/4:E5 1/4:F5 1/2:G5', 'T le unisce di nuovo'); vero(await slot() === '0' || !await slot(), 'nessuno slot aperto', await slot());
  await clic(2, 1); await s.tasti('u'); await uguale(s, '1/2:C5 1/2:E5 | 1/4:E5 1/4:F5 1/2:G5', 'U su una nota legata: la stacca'); await clic(2, 1); await s.tasti('t'); await uguale(s, '1/2:C5 1/2:E5~ | 1/4:E5 1/4:F5 1/2:G5', 'T sulla seconda: la lega di nuovo');
  await clic(2, 2); await s.tasti('t'); vero(/same pitch/.test(await s.avviso()), 'T fra note diverse: avviso, nessuno slot', await s.avviso() + await slot());
  await s.p.evaluate(() => base.scegli([])); await s.tasti('Shift+N'); await s.clic(1, 1, '0/1', 8, 0); const v = await s.dice();
  await s.p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); }); await s.tasti('u'); vero((await s.dice()).split(' ').length === v.split(' ').length + 1, 'U al cursore, all’inizio della nota: la divide', `${v}\n         ${await s.dice()}`);
  // Quarti di tono
  await s.p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 2, posizione: [0, 1] }); }); await s.tasti('4', '=', '=', 'c', ',', '-', '-', 'd', '=', '=', '=', 'f'); await s.p.locator('button[aria-label^="Three quarter tones flat"]').click(); await s.tasti('b', 'b');
  const nomi = await s.p.evaluate(() => base.musica()[0][1].accordi.filter((a) => !a.pausa).slice(0, 5).map((a) => a.note[0].nome + (a.note[0].llll.some((x) => x[0] === 'graphic') ? '!' : '')).join(' ')); vero(/^Cq\d Dd\d F#q\d Bbd\d Bbd\d$/.test(nomi), 'quarti di tono con i tasti ripetuti e dal pulsante; il segno vale anche per la nota dopo', nomi);
  vero(await s.p.evaluate(() => cbach.motore.leggi(modulo.oggetto, 'tonedivision')) === '4', 'bach passa ai quarti di tono'); await s.foto('ins-18'); await fine(s); }

if (PARTE === undefined || PARTE === '12') { console.log('— Note più brevi in un gruppo irregolare; griglia nel gruppo');
  const n = (d, a) => `[${d} [${a} 100]]`, s = await apri(`score [ [ [[4 4] [[1/4 60]]] [[leveltype 16] ${n('1/6', 'C5')} ${n('1/6', 'D5')} ${n('1/6', 'E5')}] [[leveltype 16] ${['C5', 'D5', 'E5', 'F5', 'G5'].map((a) => n('1/20', a)).join(' ')}] ${n('1/4', 'A5')} ] ]`), inizio = await s.dice();
  const linee = () => s.p.evaluate(() => base.inserimento.calcola().linee.map((l) => l.p.join('/')).join(' ')), gruppi = () => s.p.evaluate(() => (base.testo().match(/leveltype (1[6-9]|2[0-9]|3[01]|27[2-9]|28\d) /g) ?? []).length);
  vero(await linee() === '0/1 1/12 1/6 1/4 1/3 5/12 1/2 11/20 3/5 13/20 7/10 3/4 7/8', 'griglia a ottavi: 6 linee nella terzina di quarti, 5 nella quintina', await linee()); await s.foto('ins-19');
  await s.scegli([1, 1, 1]); await s.tasti('4'); await uguale(s, '1/12:C5 -1/12 1/6:D5 1/6:E5 1/20:C5 1/20:D5 1/20:E5 1/20:F5 1/20:G5 1/4:A5', 'croma sulla prima nota scelta: il gruppo resta'); vero(await gruppi() === 2, 'due gruppi, interi', String(await gruppi())); await s.tasti('Control+z'); vero(await s.dice() === inizio, 'un solo Cmd Z', await s.dice());
  await s.p.evaluate(() => { base.scegli([]); base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); }); await s.tasti('Shift+N', '4', 'g', 'a', '3', 'g', 'a', 'g', 'a'); await uguale(s, '1/12:G5 1/12:A5 1/24:G5 1/24:A5 1/24:G5 1/24:A5 1/6:E5 1/20:C5 1/20:D5 1/20:E5 1/20:F5 1/20:G5 1/4:A5', 'crome e semicrome scritte nella terzina di quarti'); vero(await gruppi() === 2, 'due gruppi, interi', String(await gruppi()));
  await s.clic(1, 1, '3/5', 4, 2); await s.tasti('2'); await s.clic(1, 1, '7/10', 4, 2); await uguale(s, '1/12:G5 1/12:A5 1/24:G5 1/24:A5 1/24:G5 1/24:A5 1/6:E5 1/20:C5 1/20:D5 1/20:B4 1/20:F5 1/40:B4 1/40:G5 1/4:A5'.replaceAll('B4', (await s.dice()).split(' ')[9].split(':')[1]), 'clic nella quintina: semicroma, poi biscroma'); vero(await gruppi() === 2, 'due gruppi, interi', String(await gruppi()));
  await s.foto('ins-20'); await s.tasti('Escape'); await fine(s); }

if (PARTE === undefined || PARTE === '13') { console.log('— Alterazioni sulle note già scritte');
  const s = await apri('score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100] [E5 90]] [1/4 [D5 100]] [g [1/8 [G5 100]]] [1/2 [Bb5 100 1 [slots [22 stacc]]]] ] [ [[4 4]] [1/4 [Bb5 100]] [3/4 [F#5 100]] ] ]');
  const nomi = () => s.p.evaluate(() => base.musica()[0].flatMap((m) => m.accordi).map((a) => (a.grazia ? 'g' : '') + a.note.map((n) => n.nome + (n.legata ? '~' : '') + (n.llll.some((x) => x[0] === 'graphic') ? '?' : '')).join('+')).join(' ')), vale = async (atteso, nome) => { const d = await nomi(); vero(d === atteso, nome, `esce   ${d}\n         atteso ${atteso}`); };
  const scegli = (...l) => s.p.evaluate((l) => base.scegli(l.map(([misura, indice, ...note]) => ({ voce: 1, misura, indice, ...(note.length ? { note } : {}) }))), l), B = (t) => s.p.locator(`button[aria-label^="${t}"]`), inizio = await nomi();
  vero(await B('Sharp').isDisabled(), 'senza note scelte i pulsanti sono spenti'); await scegli([1, 1, 2]); await s.tasti('=', '='); await vale('C5+Eq5 D5 gG5 Bb5~ Bb5 F#5', '= due volte su una nota di un accordo: un quarto sopra'); await s.tasti('=', '='); await vale(inizio, 'altre due volte: di nuovo naturale');
  await scegli([1, 2]); await s.tasti('-', '-', '-'); await vale('C5+E5 Dbd5 gG5 Bb5~ Bb5 F#5', '- tre volte: tre quarti sotto'); await s.tasti('0'); await vale(inizio, '0: naturale'); await s.tasti('Control+z'); await vale('C5+E5 Dbd5 gG5 Bb5~ Bb5 F#5', 'un passo di annulla'); await s.tasti('0');
  await scegli([1, 3]); await s.tasti('='); await vale('C5+E5 D5 gG#5 Bb5~ Bb5 F#5', 'acciaccatura'); await s.tasti('Control+z');
  await scegli([2, 1]); await B('Quarter tone flat').click(); await s.p.waitForTimeout(60); await vale('C5+E5 D5 gG5 Bd5~ Bd5 F#5', 'pulsante su una nota legata: cambiano tutte e due, ancora legate'); vero((await s.dice()).includes('!22'), 'lo slot resta', await s.dice()); await s.tasti('Control+z');
  await scegli([1, 1], [1, 2], [2, 2]); await B('Quarter tone sharp').click(); await s.p.waitForTimeout(60); await vale('Cq5+Eq5 Dq5 gG5 Bb5~ Bb5 Fq5', 'più note scelte: ognuna sulla sua riga'); await s.foto('ins-21'); await s.tasti('Control+z'); await vale(inizio, 'un solo Cmd Z');
  await s.tasti('Escape'); await s.p.evaluate(() => base.scegli([])); await s.tasti('=', '-'); await vale(inizio, 'senza note scelte i tasti non fanno niente'); await fine(s); }

console.log(`\n${fatte} prove, ${guaste} errori`); process.exit(guaste ? 1 : 0);
