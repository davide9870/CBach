// L'importazione da Dorico nella pagina, dal pulsante Open.   Uso: node prove/dorico/pagina.mjs brano.dorico [cartella per le immagini]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pagina } from '../editor/pagina.mjs';
const [, , file, dove] = process.argv; let male = 0;
const prova = async (nome, f) => { try { await f(); console.log('ok ', nome); } catch (e) { male++; console.log('NO ', nome, String(e.message).slice(0, 400)); } };
const inviate = { name: 'Prova.dorico', mimeType: 'application/octet-stream', buffer: readFileSync(file) };
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [1 [6000 100]] ] ]', { acceso: false, opzioni: { viewport: { width: 1500, height: 760 }, deviceScaleFactor: 2 } });
const stato = () => p.textContent('.doc-stato'), aspetta = async (re) => { for (let i = 0; i < 60; i++) { if (re.test(await stato())) return; await p.waitForTimeout(150); } throw new Error(`stato: ${await stato()}`); };
const leggi = () => p.evaluate(() => { const b = modulo.editor.base; return { voci: b.musica().length, testo: b.testo(), acceso: modulo.editor.acceso }; });
const prima = await leggi();
await p.setInputFiles('input[type=file]', inviate);
await prova('Open accende l’editor e dice che cosa manca', async () => { await aspetta(/^Opened from Dorico/); const x = await leggi(); assert.ok(x.acceso); assert.notEqual(x.testo, prima.testo); console.log('    ', await stato()); });
await prova('la pagina, ferma, smette di disegnare', async () => { await p.waitForTimeout(2500); const n = await p.evaluate(() => new Promise((ok) => { let n = 0; const b = modulo.editor.base, via = b.motore.su('cambio', () => n++); setTimeout(() => { via(); ok(n); }, 1500); })); assert.ok(n < 3, `${n} cambi`); });
if (dove) await p.screenshot({ path: `${dove}/inizio.png` });
await prova('un solo annulla riporta il brano di prima, un ripeti quello nuovo', async () => { const dopo = await leggi(); await p.evaluate(() => modulo.editor.base.annulla()); await p.waitForTimeout(300); assert.equal((await leggi()).voci, prima.voci); await p.evaluate(() => modulo.editor.base.annulla(true)); await p.waitForTimeout(300); assert.equal((await leggi()).voci, dopo.voci); });
await prova('salvato come llll e riaperto è lo stesso brano', async () => {
  const senza = (t) => t.replace(/\[ (inizio|fine) \d+/g, '[ $1 n');   // riaprendo, le legature prendono numeri nuovi
  const a = senza((await leggi()).testo), byte = await p.evaluate(async () => { const { scriviLlll } = await import('/llll.js'); return [...scriviLlll(modulo.editor.base.motore, modulo.editor.base.oggetto, 'txt')]; });
  await p.setInputFiles('input[type=file]', { name: 'ancora.txt', mimeType: 'text/plain', buffer: Buffer.from(byte) }); await aspetta(/^Opened\./); await p.waitForTimeout(800); const b = senza((await leggi()).testo), i = [...a].findIndex((c, k) => c !== b[k]); assert.ok(a === b, `da qui: ${a.slice(i - 60, i + 80)} ≠ ${b.slice(i - 60, i + 80)}`);
});
await prova('un file che non è di Dorico: errore, e il brano resta', async () => { const a = (await leggi()).testo; await p.setInputFiles('input[type=file]', { name: 'falso.dorico', mimeType: 'application/octet-stream', buffer: Buffer.from('non sono uno zip e non sono di Dorico') }); await aspetta(/not opened\. This is not a Dorico project/); assert.equal((await leggi()).testo, a); });
await prova('nessun errore nella pagina', async () => assert.deepEqual(errori.filter((e) => !/initial dynamics|microtonal approximation/.test(e)), []));
await chiudi();
const r = await pagina('', { tipo: 'roll', acceso: false });
await prova('in un roll: errore chiaro', async () => { await r.p.setInputFiles('input[type=file]', inviate); await r.p.waitForTimeout(800); assert.match(await r.p.textContent('.doc-stato'), /open in a score, not in a roll/); });
await r.chiudi(); process.exit(male ? 1 : 0);
