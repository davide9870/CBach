// Uso: APP=/percorso/app node prove/editor/segni.mjs     (serve playwright; USCITA=cartella per l'immagine)
// Teste (slot 23) e articolazioni (slot 22) nella pagina vera, con un annulla solo e i casi difficili.
import assert from 'node:assert/strict';
import { pagina } from './pagina.mjs';
const { p, errori, chiudi } = await pagina(`score [ [ [[5 8]] [1/8 [C5 100] [E5 100]] [1/8 [E5 100 0 [slots [22 accstacc] [20 mf] [7 0.5]]]] [3/8 [G5 100]] ] [ [[4 4]] [[1/12 [A5 100]] [1/12 [B5 100]] [1/12 [C6 100]]] [1/4 [D6 100]] [1/2 [E6 100]] ] ] [ [ [[5 8]] [5/8 [C4 100]] ] [ [[4 4]] [1/1 [D4 100]] ] ]`, { opzioni: { viewport: { width: 1000, height: 460 }, deviceScaleFactor: 2 } });
let riuscite = 0, fallite = 0;
const prova = async (nome, f) => { try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 700)}`); } };
const fai = (f, a) => p.evaluate(f, a), quiete = () => p.waitForTimeout(150);
await fai(async () => { cbach.invia('score', 'zoom 170'); cbach.invia('score', 'vzoom 130'); window.S = (await import('/editor/segni.js')).segniDi(base); });
const slot = (n) => fai((n) => base.musica().flat(2).flatMap((m) => m.accordi).map((a) => a.note.map((x) => (x.slot.get(n) ?? []).flat(9).join(' ')).join('+')).join('|'), n), tutto = () => fai(() => JSON.stringify(base.musica().flat().map((m) => m.accordi.map((a) => a.llll))));
const su = (voce, misura, indice) => fai((a) => base.scegli([a]), { voce, misura, indice }), art = (n) => fai((n) => { const r = S.articola(n); return [r.ok, r.errore]; }, n), testa = (n) => fai((n) => { const r = S.testa(n); return [r.ok, r.errore]; }, n);
const annulla = async (prima) => { const dopo = await tutto(); await fai(() => base.annulla()); assert.equal(await tutto(), prima); await fai(() => base.annulla(true)); assert.equal(await tutto(), dopo); };
for (const [n, dove] of [['stacc', [1, 1, 1]], ['stress', [1, 1, 3]], ['breath', [1, 2, 3]], ['caesura', [1, 2, 4]], ['mart', [1, 2, 1]], ['stress', [2, 2, 1]]]) await prova(`${n} su ${dove.join(' ')}: un annulla, ripeti`, async () => { const a = await tutto(); await su(...dove); assert.deepEqual((await art(n))[0], true); assert.match(await slot(22), new RegExp(n)); await annulla(a); });
await prova('segno già composto: staccato via, accento e altri slot restano', async () => { const altri = () => fai(() => JSON.stringify([...base.musica()[0][0].accordi[1].note[0].slot].filter(([n]) => n !== 22))), prima = await altri(); assert.match(prima, /mf/); await su(1, 1, 2); assert.ok((await art('stacc'))[0]); assert.equal(await altri(), prima); assert.equal((await slot(22)).split('|')[1], 'acc'); });
await prova('di nuovo: si toglie', async () => { await su(1, 1, 1); await art('stacc'); assert.equal((await slot(22)).split('|')[0].replace('+', ''), ''); });
for (const n of ['diamond', 'cross', 'default']) await prova(`testa ${n}, un annulla`, async () => { const a = await tutto(); await su(1, 2, 5); assert.ok((await testa(n))[0]); if (n !== 'default') { assert.match(await slot(23), new RegExp(n)); await annulla(a); } else assert.doesNotMatch(await slot(23), /cross/); });
await prova('senza note scelte: errore visibile, nulla cambia', async () => { const a = await tutto(); await fai(() => cbach.invia('score', 'unsel all')); assert.equal((await art('stacc'))[0], false); assert.ok(await p.locator('[role=alert].editor-avviso').isVisible()); assert.equal(await tutto(), a); });
await quiete(); await fai(() => { cbach.invia('score', 'unsel all'); }); await quiete(); if (process.env.USCITA) await p.screenshot({ path: `${process.env.USCITA}/segni.png` });
await prova('nessun errore nella pagina', () => { assert.deepEqual(errori, []); });
await chiudi(); console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
