// Uso: node prove/editor/finale/filo-e-insoliti.mjs    (serve uscita/web e playwright)
// Chiavi e segni di ottava insieme a tremoli, glissandi, gruppi, metri e misure: MusicXML e PNG.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { pagina } from '../pagina.mjs';
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, m = (x, t = '4 4') => `[ [[${t}]] ${x}] `;
const BRANO = `score [clefs G F] [ ${m(q(6000) + q(6200) + q(6400) + q(6500))}${m(q(6700) + q(6900) + q(7100) + q(7200))}${m(q(7400) + q(7600) + q(7700) + q(7900))}${m(q(7200, '1/1'))}] [ ${m(q(4800, '1/1'))}${m(q(5000, '1/1'))}${m(q(5200, '1/1'))}${m(q(5300, '1/1'))}]`;
let ok = 0, no = 0;
const { p, errori, chiudi } = await pagina(BRANO), ev = (f, a) => p.evaluate(f, a), w = (n = 150) => p.waitForTimeout(n);
const prova = async (nome, f) => { try { await f(); assert.deepEqual(errori, []); ok++; console.log('ok      ' + nome); } catch (e) { no++; console.log('FALLITA ' + nome + '\n        ' + e.message.slice(0, 700)); errori.length = 0; } };
await ev(() => { window.scegli = (...l) => { base.scegli(l.map(([misura, indice, voce = 1]) => ({ voce, misura, indice, note: [] }))); base.riquadro.tela.focus(); }; });
const pop = async (scelte, tasto, testo) => { await ev((l) => scegli(...l), scelte); await w(50); const e = await ev(([t, x]) => base.popover.esegui(t, x), [tasto, testo]); assert.ok(!e, `${tasto} ${testo}: ${e}`); await w(); };
const xml = () => ev(() => new TextDecoder().decode(base.chiavi.musicxml()));
const conta = (t, r) => [...t.matchAll(r)].length;
await prova('brano di partenza: chiave, 8va, 15ma, 8vb, tremolo, glissando, terzina', async () => {
  await pop([[1, 3]], 'Shift+C', 'alto');
  await pop([[2, 1], [2, 2]], 'Shift+C', '8va');
  await pop([[3, 1], [3, 2]], 'Shift+C', '15ma');
  await pop([[2, 1, 2]], 'Shift+C', '8vb');
  await pop([[1, 1], [1, 2]], 'Shift+R', '3');
  await pop([[3, 3], [4, 1]], 'Shift+O', 'gliss');
});
await prova('MusicXML: segni di ottava aperti e chiusi, chiavi, altezze che suonano', async () => {
  const t = await xml(); writeFileSync('/tmp/filo-e.musicxml', t);
  assert.equal(conta(t, /<octave-shift type="(down|up)"/g), 3, 'aperture');
  assert.equal(conta(t, /<octave-shift type="stop"/g), 3, 'chiusure');
  assert.ok(/<sign>C<\/sign>\s*<line>3<\/line>/.test(t), 'manca la chiave di contralto');
  const p1 = t.split(/<part\s/)[1], misure = p1.split(/<measure[\s>]/).slice(1);
  const ottave = (x) => [...x.matchAll(/<octave>(\d)<\/octave>/g)].map((a) => +a[1]);
  assert.deepEqual(ottave(misure[1]), [5, 5, 4, 5], 'misura 2 sotto 8va: ' + ottave(misure[1]));   // G5 A5 (8va), B4 C5
  assert.deepEqual(ottave(misure[2]).slice(0, 2), [7, 7], 'misura 3 sotto 15ma: ' + ottave(misure[2]));
});
await prova('misura aggiunta all\'inizio e metro 2/4: i segni restano sulle stesse note, XML coerente', async () => {
  await ev(() => base.scorrimento.aggiungiMisure(1, 1)); await w();
  let t = await xml(); assert.equal(conta(t, /<octave-shift type="stop"/g), 3);
  await ev(() => base.cambiaMetro(1, '2/4')); await w();
  t = await xml(); writeFileSync('/tmp/filo-e2.musicxml', t);
  assert.equal(conta(t, /<octave-shift type="(down|up)"/g), conta(t, /<octave-shift type="stop"/g), 'aperture e chiusure');
  assert.ok(conta(t, /<octave-shift type="stop"/g) >= 3);
});
await prova('gruppo irregolare sotto 8va (o rifiuto con avviso): XML con le stesse aperture e chiusure', async () => {
  const n = await ev(() => base.musica()[0].length); const ultima = n;
  await ev((m) => scegli([m, 1]), ultima); await w(50);
  const e = await ev(() => base.popover.esegui('Shift+G', '3:2')); await w();
  await pop([[ultima, 1], [ultima, 2]], 'Shift+C', '8va');
  const t = await xml(); assert.equal(conta(t, /<octave-shift type="(down|up)"/g), conta(t, /<octave-shift type="stop"/g));
  assert.ok(!e || /tuplet|split|rest|select|fit/i.test(String(e)), 'errore strano: ' + e);
});
await prova('PNG: si fa, non è vuota, la pagina resta com\'era', async () => {
  const prima = await ev(() => base.testo({ mostrato: true }));
  const n = await ev(async () => { const { immagine } = await import('/editor/immagine.js'); const b = await immagine(base); return b.length ?? b.byteLength; });
  assert.ok(n > 3000, 'immagine di ' + n + ' byte'); await w(500);
  assert.equal(await ev(() => base.testo({ mostrato: true })), prima);
});
await ev(() => base.riquadro.tela.scrollIntoView()); await p.screenshot({ path: '/tmp/fe.png' });
await prova('tutto annullato con Cmd Z: si torna al brano di partenza', async () => {
  for (let i = 0; i < 20 && await ev(() => base.chiavi.cambi().length + base.chiavi.linee().length); i++) { await ev(() => base.riquadro.tela.focus()); await p.keyboard.press('Control+z'); await w(200); }
  assert.deepEqual(await ev(() => [base.chiavi.cambi().length, base.chiavi.linee().length]), [0, 0]);
});
await chiudi(); console.log(`${ok} ok, ${no} no`); process.exit(no ? 1 : 0);
