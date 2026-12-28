// Uso: node prove/editor/base-pagina.mjs     (serve uscita/web e playwright)
// La base nella pagina vera: accensione, tasti, disegno, scorrimento, annulla, finestre aperte, ascolto.
import assert from 'node:assert/strict';
import { pagina } from './pagina.mjs';
const mis = `[ [[4 4] [[1/4 72]]] ${'[1/8 [6000 100]] '.repeat(8)}]`, T = `score [ ${mis.repeat(20)} ]`;
const { p, errori, chiudi } = await pagina(T, { acceso: false });
let riuscite = 0, fallite = 0;
const prova = async (nome, f) => { try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 700)}`); } };
const fai = (f, a) => p.evaluate(f, a), quiete = () => p.waitForTimeout(120), foto = () => p.locator('canvas').first().screenshot();
// Sopra lo score ci sono le barre delle parti: il punto si misura dalla tela, dovunque stia.
const sopra = async (dx = 0) => { const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(300 + dx, b.y + 50); };
const invia = (m) => fai((m) => cbach.invia('score', m), m);
await sopra();

await prova('da spento: aspetto e tasti di cbach uguali; da acceso e rispento ancora uguali', async () => {
  // Con la barra dell'inserimento (parte B) lo score si sposta: il puntatore va mosso, perché bach rilegga l'altezza sotto di lui.
  const intero = () => p.screenshot(), a = await intero();
  assert.match((await invia('cbach.help')).testo, /cbach\.editor/); assert.equal((await invia('cbach.editor')).testo, 'cbach.editor 0');
  await invia('cbach.editor 1'); await fai(async () => { await modulo.editor.pronto; window.base = modulo.editor.base; window.visti = []; base.aggiungiTasto('Shift+M', () => { visti.push('M'); }); base.aggiungiDisegno({ disegna(c) { c.fillStyle = 'red'; c.fillRect(200, 5, 30, 30); }, giu: (x, y) => { visti.push('giu'); return true; } }); });
  await quiete(); assert.ok(!a.equals(await intero())); await p.keyboard.press('Shift+M'); await sopra(); await p.mouse.down(); await p.mouse.up(); assert.deepEqual(await fai(() => visti), ['M', 'giu']);
  await invia('cbach.editor 0'); await quiete(); await sopra(1); await sopra(); await quiete(); assert.ok(a.equals(await intero()), 'il disegno resta'); await p.keyboard.press('Shift+M'); assert.deepEqual(await fai(() => visti), ['M', 'giu']);
  await invia('cbach.editor 1'); await fai(() => { modulo.editor.base.aggiungiDisegno({ giu: () => false }); });
  assert.equal((await fai(() => cbach.invia('score', 'cbach.editor 5'))).ok, false);
});
await prova('scorrimento e selezione dopo un’azione, Cmd Z e Cmd Shift Z, anche cambiando chiave e zoom', async () => {
  const dove = () => fai(() => base.posto({ voce: 1, misura: 12, posizione: [1, 8] }).x), out = [];
  for (const [z, m] of [[160, 12], [100, 11], [220, 12]]) {
    await invia(`zoom ${z}`); await invia(`inscreen [${m}]`); await quiete(); await fai(() => base.scegli([{ voce: 1, misura: 12, indice: 2 }]));
    const a = await dove(), r = await fai(() => base.azione(['setslot [22 acc]', 'velocity = 60'])); assert.ok(r.ok, r.errore); const b = await dove();
    await p.keyboard.press('Control+z'); await quiete(); const c = await dove(); await p.keyboard.press('Control+Shift+z'); await quiete(); const d = await dove(); await p.keyboard.press('Control+z');
    for (const x of [b, c, d]) assert.ok(Math.abs(x - a) < 1, `zoom ${z}: ${[a, b, c, d]}`); assert.equal(await fai(() => base.scelta().map((s) => s.indice).join()), '2'); out.push(Math.max(...[b, c, d].map((x) => Math.abs(x - a))).toFixed(3));
  }
  return `scarto massimo ${out.join(', ')} pixel`;
});
await prova('scorrimento anche con la prima voce vuota', async () => {
  await invia('zoom 160'); await invia('inscreen [12]'); await fai(() => base.azione('insertvoice 1')); await quiete(); await invia('inscreen [2 12 0]'); await quiete();
  const dove = () => fai(() => base.posto({ voce: 2, misura: 12, posizione: [1, 8] }).x), a = await dove(); assert.ok(a > 0 && a < 1100, `fuori vista: ${a}`);
  await fai(() => base.azione('addmarker [2 12 0] x')); const b = await dove(); await p.keyboard.press('Control+z'); await quiete(); const c = await dove();
  assert.ok(Math.abs(b - a) < 1 && Math.abs(c - a) < 1, [a, b, c].join()); await p.keyboard.press('Control+z'); await quiete(); assert.equal(await fai(() => base.musica().length), 1);
});
await prova('un errore si vede, e l’avviso è dentro lo score', async () => {
  await fai(() => base.azione('clefs boh')); assert.equal(await p.locator('[role=alert].editor-avviso').innerText(), 'unknown clef: boh');
  assert.equal((await fai(() => base.azione('clefs boh', { muto: true }))).ok, false);
});
await prova('con la finestra di uno slot aperta, e con l’inspector di bach aperto', async () => {
  await fai(() => base.scegli([{ voce: 1, misura: 12, indice: 2 }])); await invia('openslotwin 20'); await quiete();
  assert.ok((await fai(() => base.azione('overtype [[1 12 0]] [ [ [-1/1] ] ]'))).ok); await quiete(); await p.keyboard.press('Escape'); await p.mouse.move(420, 100); await sopra();
  await p.keyboard.press('Control+z'); await quiete();
  await fai(() => { cbach.interfaccia(true); base.scegli([{ voce: 1, misura: 12, indice: 2 }]); cbach.fianco.mostra('score', 'inspector'); cbach.pannelli.score.apri('selection'); }); await quiete();
  assert.ok((await fai(() => base.azione('overtype [[1 12 0]] [ [ [-1/1] ] ]'))).ok); await quiete(); await p.keyboard.press('Control+z'); await quiete();
  assert.equal(await fai(() => base.musica()[0][11].accordi.length), 8); await fai(() => { cbach.fianco.chiudi(); cbach.interfaccia(false); });
});
await prova('durante l’ascolto: l’azione lo ferma e riesce', async () => {
  await invia('play'); await p.waitForTimeout(400); assert.ok(await fai(() => cbach.ascolto.staSuonando(base.oggetto)));
  assert.ok((await fai(() => base.azione('clefs F'))).ok); await quiete(); assert.equal(await fai(() => cbach.ascolto.staSuonando(base.oggetto)), false); await p.keyboard.press('Control+z');
});
await prova('due score con l’editor acceso restano separati; eliminarne uno', async () => {
  await fai(async (t) => { const d = document.createElement('div'); document.body.append(d); window.m2 = cbach.crea('score', d, 'altro'); cbach.invia('altro', t); cbach.invia('altro', 'cbach.editor 1'); await m2.editor.pronto; }, T);
  const a = await fai(() => base.testo()); assert.ok((await fai(() => m2.editor.base.azione('clefs F'))).ok); assert.equal(await fai(() => base.testo()), a);
  await fai(() => cbach.elimina('altro')); assert.ok((await fai(() => base.azione('clefs F'))).ok); await fai(() => base.annulla());
});
await prova('un brano con un marker «chiave-F» fa caricare le parti anche da spento, gli altri no', async () => {
  await fai(async (t) => { const d = document.createElement('div'); document.body.append(d); window.m3 = cbach.crea('score', d, 'terzo'); cbach.invia('terzo', t); cbach.invia('terzo', 'addmarker [1 1 0] Lento'); }, T);
  await p.waitForTimeout(700); assert.equal(await fai(() => m3.editor.mancanti.length), 0, 'caricate senza motivo');
  await invia('cbach.editor'); await fai(() => cbach.invia('terzo', 'addmarker [1 3 0] chiave-F')); await p.waitForTimeout(700);
  const parti = await fai(async () => { await m3.editor.pronto; return [m3.editor.mancanti.length, m3.editor.acceso, !!m3.editor.base.documento && !!m3.editor.base.pannello && !!m3.editor.base.legature]; });
  assert.deepEqual(parti.slice(1), [false, true]); return `parti non ancora presenti: ${parti[0]}`;
});
await prova('lo stesso con lo slot «glissando»; un altro slot nuovo non basta', async () => {
  await fai((t) => { const d = document.createElement('div'); document.body.append(d); window.m4 = cbach.crea('score', d, 'quarto'); window.pronto4 = m4.editor.pronto; cbach.invia('quarto', t); cbach.invia('quarto', '[slotinfo [25 [name altro] [type text]]]'); }, T);
  await p.waitForTimeout(700); assert.ok(await fai(() => m4.editor.pronto === pronto4), 'caricate senza motivo');
  await fai(() => cbach.invia('quarto', '[slotinfo [26 [name glissando] [type llll]]]')); await p.waitForTimeout(700);
  assert.ok(await fai(() => m4.editor.pronto !== pronto4), 'non caricate'); assert.equal(await fai(() => m4.editor.acceso), false);
});
await prova('nessun errore nella pagina', () => { const e = errori.filter((x) => !/unknown clef|takes 0 or 1/.test(x)); assert.deepEqual(e, []); });
if (process.env.USCITA) await p.screenshot({ path: `${process.env.USCITA}/base.png` });
await chiudi(); console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
