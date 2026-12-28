// Uso: node prove/editor/chiavi-pagina.mjs     (serve uscita/web, vedi pagina.mjs)
// Cambi di chiave nella pagina, in Chromium, con mouse e tasti simulati.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pagina } from './pagina.mjs';
const T = 'score [ [ [[4 4] [[1/4 120]]] [1/4 [E5 100]] [1/4 [Bb4 100]] [1/8 [C4 100]] [1/8 [F#4 100]] [1/4 [G3 100 0 [slots [21 la] [22 stacc]]]] ] [ [[4 4]] [1/4 [A3 100]] [1/4 [A4 100] [C5 100]] [1/2 [D5 100]] ] [ [[4 4]] [1/4 [Bb5 100]] [3/4 [C6 100]] ] ]';
let riuscite = 0, fallite = 0;
// Finestra alta: con l'inspector aperto la pagina non deve scorrere, o i clic cadono fuori dallo score.
const { p, errori, chiudi } = await pagina(T, { opzioni: { acceptDownloads: true, viewport: { width: 1100, height: 1300 } } }), ev = (f, a) => p.evaluate(f, a), w = (ms = 200) => p.waitForTimeout(ms);
const prova = async (nome, f) => { try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 700)}`); } };
await ev(() => {
  window.B = base; const o = B.oggetto, m = B.motore;
  window.vere = () => B.musica().map((v) => v.map((b) => b.accordi.map((a) => a.note.map((n) => n.nome).join('+') || '-').join(' ')).join(' | ')).join(' // ');
  window.manda = (t) => { m.invia(o, 0, t); m.avanza(0); };
  window.testa = (i, k = 0) => { const a = m.accordi(o, 0), q = m.posizioni(o, a[0].id, a.at(-1).id).accordi[i].note[k], r = B.riquadro.tela.getBoundingClientRect(); return [q[0] + r.left, q[1] + r.top]; };
  window.K = (voce, misura, posizione, k) => B.cambiaChiave({ voce, misura, posizione }, k);
  window.chiavi = () => B.chiavi.cambi().map((q) => q.chiave).join();
});
const vere = () => ev(() => vere()), mostrato = () => ev(() => B.testo({ mostrato: true })), chiavi = () => ev(() => chiavi());
const tasto = async (t) => { await p.keyboard.press(t); await w(); };
const trascina = async (i, k, passi) => { const [x, y] = await ev(([i, k]) => testa(i, k), [i, k]); await p.mouse.move(x, y); await w(60); await p.mouse.down(); const visti = []; for (const d of passi) { await p.mouse.move(x, y - d); const q = await vere(); if (visti.at(-1) !== q) visti.push(q); } await p.mouse.up(); await w(); return visti; };
const v0 = await vere(); let s0;

await prova('tre cambi: la musica vera non cambia, tre chiavi disegnate', async () => {
  await ev(() => { K(1, 1, '1/2', 'F'); K(1, 2, '1/4', 'Alto'); K(1, 3, 0, 'G'); }); await w(400); s0 = await mostrato();
  assert.equal(await vere(), v0); assert.deepEqual(await ev(() => B.chiavi.disegnate().map((d) => d[1])), ['F', 'Alto', 'G']); assert.match(s0, /chiave-F-G/);
  assert.equal(await ev(() => [B.chiaveA({ voce: 1, misura: 1, posizione: '1/4' }), B.chiaveA({ voce: 1, misura: 1, posizione: [1, 2] }), B.chiaveA({ voce: 1, misura: 2, posizione: '1/4' })].join()), 'G,F,Alto');
});
// Il centro della chiave disegnata numero i, sullo schermo, e la x di un accordo dell'unica voce.
const chiave = (i) => ev((i) => { const k = B.chiavi.caselle()[i], r = B.riquadro.tela.getBoundingClientRect(); return [(k.x0 + k.x1) / 2 + r.left, (k.y0 + k.y1) / 2 + r.top]; }, i);
const dove = () => ev(() => B.chiavi.cambi().map((q) => `${q.m}:${q.t}:${q.chiave}`).join(' '));
await prova('una chiave si sceglie con un clic, si trascina su un\'altra nota e si toglie; ogni volta un solo annulla', async () => {
  const d0 = await dove(), scelta = () => ev(() => { const q = B.chiavi.scelta(); return q && `${q.misura}:${q.posizione.join('/')}:${q.chiave}`; });
  let [x, y] = await chiave(0); await p.mouse.click(x, y); await w(); assert.equal(await scelta(), '1:1/2:F'); assert.equal(await dove(), d0); assert.equal(await ev(() => B.scelta().length), 0);
  await p.getByRole('combobox', { name: 'Clef' }).selectOption('alto'); await w(); assert.equal((await dove()).split(' ')[0], d0.split(' ')[0].replace(':F', ':Alto'));   // il menu Clef cambia la chiave scelta
  await tasto('Control+z'); assert.equal(await dove(), d0); [x, y] = await chiave(0); await p.mouse.click(x, y); await w();
  await tasto('Escape'); assert.equal(await scelta(), null);
  // Fino alla seconda nota (1/4), per piccoli passi.
  const sposta = async (i, verso, fine = 'su') => { const [x, y] = await chiave(i), da = await ev(() => testa(2)), a = await ev((n) => testa(n), verso); await p.mouse.move(x, y); await p.mouse.down(); for (let n = 1; n <= 8; n++) await p.mouse.move(x + (a[0] - da[0]) * n / 8, y + 3); if (fine === 'esc') await p.keyboard.press('Escape'); await p.mouse.up(); await w(400); };
  await sposta(0, 1, 'esc'); assert.equal(await dove(), d0);
  await sposta(0, 1); assert.equal(await dove(), '1:0.25:F 2:0.25:Alto 3:0:G'); assert.equal(await vere(), v0); assert.equal(await scelta(), '1:1/4:F');
  await tasto('Control+z'); assert.equal(await dove(), d0); assert.equal(await vere(), v0); assert.equal(await mostrato(), s0);
  // Sopra un'altra chiave ne prende il posto; sulla prima nota di una misura finisce prima della stanghetta.
  await sposta(0, 6); assert.equal(await dove(), '2:0.25:F 3:0:G'); assert.equal(await vere(), v0); await tasto('Control+z'); assert.equal(await mostrato(), s0);
  await sposta(0, 5); assert.equal(await dove(), '2:0:F 2:0.25:Alto 3:0:G'); assert.equal(await vere(), v0); await tasto('Control+z'); assert.equal(await mostrato(), s0);
  [x, y] = await chiave(1); await p.mouse.click(x, y); await w(); await tasto('Backspace'); assert.equal(await dove(), '1:0.5:F 3:0:G'); assert.equal(await vere(), v0); await tasto('Control+z'); assert.equal(await mostrato(), s0);
  // Un clic su una nota lascia la chiave: Backspace non la tocca più.
  [x, y] = await chiave(1); await p.mouse.click(x, y); await w(); const n = await ev(() => testa(0)); await p.mouse.click(...n); await w(); assert.equal(await scelta(), null); await ev(() => manda('unsel all'));
});
await prova('trascinare passa per ogni semitono, e un solo annulla', async () => {
  const visti = await trascina(2, 0, Array.from({ length: 26 }, (_, i) => i + 1)); assert.deepEqual(visti.slice(0, 6).map((q) => q.split(' ')[2]), ['C4', 'C#4', 'D4', 'Eb4', 'E4', 'F4']);
  await tasto('Control+z'); assert.equal(await vere(), v0); assert.equal(await mostrato(), s0);
});
await prova('trascinare una nota di un accordo oltre l\'altra', async () => {
  const visti = await trascina(6, 0, Array.from({ length: 24 }, (_, i) => i + 1)), cents = await ev(() => B.musica()[0][1].accordi[1].note.map((n) => n.cents)); assert.equal(cents.length, 2); assert.ok(Math.max(...cents) > 6000 && Math.min(...cents) === 6000, cents.join());
  await tasto('Control+z'); assert.equal(await vere(), v0); return visti.at(-1).split(' | ')[1];
});
await prova('più note insieme, e andata e ritorno senza passi in più', async () => {
  await ev(() => B.scegli([{ voce: 1, misura: 1, indice: 1 }, { voce: 1, misura: 1, indice: 4 }, { voce: 1, misura: 2, indice: 2, note: [1] }]));
  await trascina(3, 0, [1, 2, 3]); assert.equal(await ev(() => B.scelta().length), 3); assert.notEqual(await vere(), v0); await tasto('Control+z'); assert.equal(await vere(), v0);
  await trascina(3, 0, [8, 0]); assert.equal(await vere(), v0); await tasto('Control+z'); assert.equal(await chiavi(), 'F,Alto'); await tasto('Control+Shift+z'); assert.equal(await mostrato(), s0);
});
await prova('frecce sui semitoni veri, Shift l\'ottava', async () => {
  await ev(() => B.scegli([{ voce: 1, misura: 1, indice: 3 }, { voce: 1, misura: 1, indice: 1 }])); await p.mouse.move(700, 60);
  for (let i = 0; i < 4; i++) await tasto('Alt+ArrowUp'); assert.match(await vere(), /^Ab5 Bb4 E4 /); await tasto('Shift+ArrowDown'); assert.match(await vere(), /^Ab4 Bb4 E3 /);
  for (let i = 0; i < 5; i++) await tasto('Control+z'); assert.equal(await vere(), v0);
});
const misura = (n) => ev((n) => { manda('unsel all'); manda(`sel measure 1 ${n}`); }, n);
await prova('copia, incolla, duplica e taglia misure', async () => {
  const [a, b] = v0.split(' | ');
  await misura(1); await tasto('Control+c'); await misura(3); await tasto('Control+v'); assert.equal(await vere(), `${a} | ${b} | ${a}`); await tasto('Control+z'); assert.equal(await vere(), v0);
  await misura(2); await tasto('Control+d'); assert.ok((await vere()).startsWith(`${a} | ${b} | ${b}`), await vere()); await tasto('Control+z'); assert.equal(await vere(), v0);
  await misura(2); await tasto('Control+x'); assert.notEqual(await vere(), v0); await tasto('Control+z'); assert.equal(await vere(), v0);
});
await prova('addmarker di bach, togliere, chiave inventata', async () => {
  await ev(() => cbach.invia('score', 'addmarker [1 2 1/2] clef-Tenor')); await w(500); assert.equal(await chiavi(), 'F,Alto,Tenor,G'); assert.equal(await vere(), v0); await tasto('Control+z'); assert.equal(await chiavi(), 'F,Alto,G');
  assert.equal(await ev(() => K(1, 2, '1/4', null).ok), true); assert.equal(await chiavi(), 'F,G'); assert.equal(await vere(), v0); await tasto('Control+z');
  assert.match(await ev(() => K(1, 2, '1/4', 'Pippo').errore), /unknown clef/); assert.equal(await mostrato(), s0);
});
await prova('nome vero sotto il puntatore', async () => {
  const [x, y] = await ev(() => testa(2)); await p.mouse.move(x, y); await w(); assert.equal(await ev(() => B.chiavi.nomeSotto()), 'C4');
});
await prova('inspector: mostra e cambia l\'altezza vera, con un annulla', async () => {
  await ev(() => cbach.invia('score', 'cbach.interface 1')); await w(); await p.getByRole('button', { name: 'Inspector' }).click(); await p.getByText('Selection', { exact: true }).click(); await ev(() => B.scegli([{ voce: 1, misura: 1, indice: 5 }])); await w(500);
  const i = p.locator('.editor-inspector-vero canvas').first(); await i.click({ position: { x: 200, y: 300 } }); await p.keyboard.press('Enter'); await w(300); await i.dblclick({ position: { x: 235, y: 117 } }); await w(300);
  const c = p.locator('[data-bach-testo]'); assert.equal(await c.inputValue(), 'G3'); await c.fill('A3'); await p.keyboard.press('Enter'); await w(400); assert.equal(await vere(), v0.replace('F#4 G3', 'F#4 A3')); assert.equal((await ev(() => B.scelta()))[0].indice, 5);
  await p.keyboard.press('Control+z'); await w(400); assert.equal(await vere(), v0); assert.equal(await mostrato(), s0);
});
await prova('menu del tasto destro: enarmonia, griglia e riscrittura sull\'altezza vera', async () => {
  const apri = async () => { const [x, y] = await ev(() => testa(3)); await p.mouse.click(x, y, { button: 'right' }); await w(); await p.getByRole('menuitem', { name: 'bach menu…' }).click(); await w(); }, voce = (t) => p.locator('[role=menu]').getByText(t, { exact: true });
  await apri(); await voce('Enharmonicity').hover(); await w(); assert.deepEqual(await p.locator('[role=menu]').last().locator('span:not([aria-hidden])').allTextContents(), ['F#3', 'Gb3', 'Ex3']);
  await voce('Gb3').click(); await w(300); assert.equal(await vere(), v0.replace('F#4', 'Gb4')); assert.equal(await ev(() => B.musica()[0][0].accordi[3].note[0].cents), 5400);
  await apri(); await voce('Snap Pitch To Grid').click(); await w(300); assert.equal(await vere(), v0.replace('F#4', 'Gb4')); await apri(); await voce('Retranscribe Pitches').click(); await w(300); assert.equal(await vere(), v0);
  await p.mouse.move(700, 60); while ((await mostrato()) !== s0) { await tasto('Control+z'); assert.equal(await chiavi(), 'F,Alto,G'); }
});
let salvato;
await prova('Export: .txt con le altezze vere e i cambi, MusicXML con le chiavi', async () => {
  const esporta = async (che) => { const [d] = await Promise.all([p.waitForEvent('download'), ev((che) => { const s = modulo.documento.elemento.querySelector('select'); s.value = [...s.options].find((o) => !o.hidden && o.textContent.includes(che)).value; s.dispatchEvent(new Event('change', { bubbles: true })); }, che)]); return readFile(await d.path(), 'utf8'); };
  salvato = await esporta('.txt'); assert.match(salvato, /clef-F/); assert.doesNotMatch(salvato, /chiave-|\u00a0/);
  const x = await esporta('MusicXML'), r = [...x.matchAll(/<sign>(\w)|<step>(\w)<\/step>\s*(?:<alter>[^<]*<\/alter>)?\s*<octave>(\d)/g)].map((m) => (m[1] ? `<${m[1]}>` : m[2] + m[3])).join(' '); assert.equal(r, '<G> E4 B3 <F> C3 F3 G2 A2 <C> A3 C4 D4 <G> B4 C5');
});
await prova('Export: immagine PNG con le chiavi, e la vista resta com\'era', async () => {
  const r = await ev(async () => {
    const { esporta } = await import('/esporta.js'), prima = B.riquadro.tela.toDataURL(), leggiPng = async (b) => { const i = await createImageBitmap(new Blob([b])), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); };
    const a = await leggiPng(esporta(B.motore, B.oggetto, 'png')), b = await leggiPng(await (await import('/editor/immagine.js')).immagine(B)); await new Promise((f) => setTimeout(f, 300));
    const x = new Set(); for (let i = 0; i < a.data.length; i += 4) if (a.data[i] - b.data[i] > 100) x.add(Math.floor((i / 4) % a.width / 12)); let zone = 0, q = -9; for (const n of [...x].sort((m, n) => m - n)) { if (n > q + 1) zone++; q = n; }
    return { misura: [a.width === b.width, a.height === b.height], zone, vista: prima === B.riquadro.tela.toDataURL() };
  });
  assert.deepEqual(r, { misura: [true, true], zone: 3, vista: true });
});
await prova('Export: con lo score scorso l\'immagine è la stessa, e la vista torna al punto', async () => {
  const d = await pagina(`score [ ${Array(16).fill('[ [[4 4]] [1/4 [C5 100]] [1/4 [E4 100]] [1/4 [C4 100]] [1/4 [F#4 100]] ]').join(' ')} ]`);
  try {
    assert.deepEqual(await d.p.evaluate(async () => {
      const { immagine } = await import('/editor/immagine.js'), dorme = () => new Promise((f) => setTimeout(f, 300)), foto = async () => (await immagine(base)).join(); base.cambiaChiave({ voce: 1, misura: 2, posizione: '1/2' }, 'F'); base.cambiaChiave({ voce: 1, misura: 9, posizione: 0 }, 'Alto'); await dorme();
      const inizio = await foto(); base.motore.invia(base.oggetto, 0, 'inscreenpos 0.2 [9]'); base.motore.avanza(0); await dorme(); const prima = base.riquadro.tela.toDataURL(), sopra = base.riquadro.livello.foglio.toDataURL(), poi = await foto(); await dorme();
      return [inizio === poi, prima === base.riquadro.tela.toDataURL(), sopra === base.riquadro.livello.foglio.toDataURL()];
    }), [true, true, true]); assert.deepEqual(d.errori, []);
  } finally { await d.chiudi(); }
});
await prova('tolti i cambi, tutto torna come in bach', async () => {
  await ev(() => { K(1, 1, '1/2', null); K(1, 2, '1/4', null); K(1, 3, 0, null); }); await w(400); assert.equal(await vere(), v0); assert.doesNotMatch(await mostrato(), /chiave-|\u00a0/);
  assert.deepEqual(await ev(() => ['legend', 'showmarkers', 'lyricsaffectspacing'].map((n) => B.motore.leggi(B.oggetto, n)).map((x) => x !== '0')), [true, true, true]); assert.deepEqual(await ev(() => B.chiavi.disegnate()), []);
});
await prova('chiave sulla prima nota del brano, e chiave di partenza cambiata dopo', async () => {
  await ev(() => { K(1, 1, 0, 'F'); K(1, 2, 0, 'Alto'); }); await w(400); assert.equal(await vere(), v0); assert.deepEqual(await ev(() => B.chiavi.disegnate().map((d) => d.join())).then((l) => l.map((x) => x.split(',')[1]).sort()), ['Alto', 'F']);
  await ev(() => manda('clefs F')); await ev(() => B.motore.cambia(B.oggetto, 'clefs', 'F')); await w(500); assert.equal(await vere(), v0);
});
await prova('legature di portamento: restano dopo un cambio', async () => {
  const l = (await ev(async (t) => { cbach.invia('score', t); await new Promise((f) => setTimeout(f, 300)); B.scegli([1, 2, 3, 4].map((indice) => ({ voce: 1, misura: 1, indice }))); const L = B.legature, prima = vere(); L.comanda(); const q = () => { L.aggiorna(); return L.archi.length; }, a = q(); K(1, 1, '1/4', 'F'); await new Promise((f) => setTimeout(f, 300)); return [a, q(), prima === vere()]; }, T));
  assert.equal(l[2], true); assert.equal(l[0], l[1]); assert.ok(l[0] >= 1, `legature: ${l}`);
});
await prova('alterazioni che bach tace dopo un cambio a metà misura', async () => {
  const r = await ev(async () => { cbach.invia('score', 'score [clefs G] [ [ [[4 4]] [1/4 [F#5 100]] [1/4 [F#5 100]] [1/4 [A#3 100]] [1/4 [A3 100]] ] [ [[4 4]] [1/4 [F#4 100]] [1/4 [F4 100]] [1/4 [F4 100]] [1/4 [F4 100]] ] ]'); K(1, 1, '1/2', 'F'); K(1, 2, 0, 'G'); K(1, 2, '1/4', 'F'); await new Promise((f) => setTimeout(f, 400)); return B.chiavi.alterate().map((a) => a.join(' ')); });
  assert.deepEqual(r, ['1 1 3 100', '1 2 2 0']);
});
await prova('chiave davanti a una pausa: non la copre, e la misura allargata torna com\'era', async () => {
  const l = await ev(async () => {
    const r = [], n = (d) => `[${d} [C5 100]]`;
    for (const [t, p] of [[`${n('1/2')} ${n('1/4')} [-1/4]`, '3/4'], [`${n('1/2')} [-1/2]`, '1/2'], [`${n('1/8')} [-1/8] ${n('1/4')} ${n('1/2')}`, '1/8'], [`${n('1/8')} ${n('1/16')} [-1/16] ${n('1/4')} ${n('1/2')}`, '3/16'], [`${n('1/12')} [-1/12] ${n('1/12')} ${n('3/4')}`, '1/12']]) {
      cbach.invia('score', `score [clefs G] [ [ [[4 4]] ${t} ] ]`); const prima = vere(); K(1, 1, p, 'F'); await new Promise((f) => setTimeout(f, 300));
      const x = B.motore.chiedi(B.oggetto, 'dumpnotepixelpos')[0][1].match(/\[ [\d.]+ [\d.]+ \[/g).map((s) => parseFloat(s.slice(2))), i = t.split('] ').findIndex((s) => s.startsWith('[-')), destra = B.chiavi.disegnate()[0][2];
      r.push([p, x[i] - destra, destra - x[i - 1], prima === vere()]);
    }
    return r;
  });
  for (const [p, dopo, prima, pari] of l) { assert.ok(dopo > 5, `${p}: la pausa è a ${dopo}`); assert.ok(prima > 15, `${p}: la nota prima è a ${prima}`); assert.equal(pari, true, p); }
  return l.map((x) => x.slice(1, 3).map(Math.round).join('/')).join(' ');
});
await prova('trascinare note legate dopo un cambio: salgono insieme e restano legate, anche in un accordo', async () => {
  const leg = () => ev(() => B.musica()[0].flatMap((m) => m.accordi.map((a) => a.note.map((n) => n.nome + (n.legata ? '~' : '')).join('+'))).join(' '));
  for (const [testo, armatura, casi] of [
    ['[ [[4 4]] [1/4 [C5 100]] [3/4 [E5 100 1]] ] [ [[4 4]] [1/1 [E5 100 1]] ] [ [[4 4]] [1/4 [E5 100]] [3/4 [A5 100]] ]', null, [[1, 0], [2, 0], [3, 0]]],
    ['[ [[4 4]] [1/4 [C5 100]] [3/4 [E5 100 1] [G5 100]] ] [ [[4 4]] [1/4 [E5 100] [C6 100]] [3/4 [A5 100]] ]', null, [[1, 0], [2, 0]]],
    ['[ [[4 4]] [1/4 [C5 100]] [3/4 [E5 100 1]] ] [ [[4 4]] [1/4 [E5 100]] [3/4 [A5 100]] ]', 'EbM', [[1, 0], [2, 0]]],
  ]) for (const [i, k] of casi) {
    await ev(async ([t, a]) => { cbach.invia('score', `score [ ${t} ]`); K(1, 1, '1/4', 'F'); if (a) B.cambiaArmatura(2, a); manda('unsel all'); await new Promise((f) => setTimeout(f, 300)); }, [testo, armatura]);
    const prima = await leg(); await trascina(i, k, Array.from({ length: 12 }, (_, n) => n + 1)); const dopo = await leg();
    assert.equal(dopo.replace(/(Bb5|A#5)/g, 'E5').split('E5').length, prima.split('E5').length, `${armatura} ${i}: ${prima} → ${dopo}`); assert.equal(dopo.split('~').length, prima.split('~').length, `legature, ${i}: ${dopo}`); assert.ok(!/E5/.test(dopo), dopo);
    await tasto('Control+z'); assert.equal(await leg(), prima);
  }
});
await prova('lista di annulla piena: un cambio dato con addmarker e un trascinamento si annullano ancora in un passo', async () => {
  const testo = () => ev(() => B.testo());
  await ev(async (t) => { cbach.invia('score', t); for (let i = 0; i < 60; i++) { manda('unsel all'); manda('sel chord 1 1 1'); manda(`velocity = ${40 + i}`); } manda('unsel all'); await new Promise((f) => setTimeout(f, 300)); }, T);
  const a = await testo(); await ev(() => manda('addmarker [1 1 1/2] clef-F')); await w(400); assert.equal(await chiavi(), 'F'); const b = await testo();
  await ev(() => B.scegli([{ voce: 1, misura: 1, indice: 1 }, { voce: 1, misura: 1, indice: 4 }])); await trascina(3, 0, [2, 4, 6, 8]); assert.notEqual(await testo(), b);
  await tasto('Control+z'); assert.equal(await testo(), b); await tasto('Control+z'); await w(300); assert.equal(await testo(), a); await tasto('Control+z'); assert.notEqual(await testo(), a);
});
await prova('a editor spento un brano con cambi si apre, si vede e si trascina', async () => {
  const d = await pagina(salvato, { acceso: false });
  try {
    await d.p.waitForTimeout(1500); const r = await d.p.evaluate(() => { const b = modulo.editor.base; return b?.chiavi && { d: b.chiavi.disegnate().map((x) => x[1]), acceso: b.acceso, v: b.musica().map((v) => v.map((m) => m.accordi.map((a) => a.note.map((n) => n.nome).join('+')).join(' ')).join(' | ')).join() }; });
    assert.deepEqual(r, { d: ['F', 'Alto', 'G'], acceso: false, v: v0 });
    const [x, y] = await d.p.evaluate(() => { const b = modulo.editor.base, a = b.motore.accordi(b.oggetto, 0), q = b.motore.posizioni(b.oggetto, a[0].id, a.at(-1).id).accordi[2].note[0], t = b.riquadro.tela.getBoundingClientRect(); return [q[0] + t.left, q[1] + t.top]; });
    await d.p.mouse.move(x, y); await d.p.mouse.down(); await d.p.mouse.move(x, y - 1); await d.p.mouse.move(x, y - 2); await d.p.mouse.up(); await d.p.waitForTimeout(200); assert.match(await d.p.evaluate(() => modulo.editor.base.musica()[0][0].accordi[2].note[0].nome), /^(C#|Db|D)4$/); assert.deepEqual(d.errori, []);
  } finally { await d.chiudi(); }
});
await prova('nessun errore nella pagina', () => assert.deepEqual(errori, []));
console.log(`\n${riuscite} riuscite, ${fallite} fallite`); await chiudi(); process.exit(fallite ? 1 : 0);
