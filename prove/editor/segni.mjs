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

// ---- Note legate di valore: un segno solo per suono (Dorico: forza sulla prima, durata sull'ultima)
const LEGATE = 'score [ [ [[4 4]] [5/8 [C5 100]] [3/8 [E5 100 1]] ] [ [[4 4]] [5/8 [E5 100]] [3/8 [G4 100 1] [E5 100 1]] ] [ [[4 4]] [1/1 [G4 100 1] [E5 100 1]] ] [ [[4 4]] [1/4 [G4 100] [E5 100]] [3/4 [B4 100 1]] ] [ [[4 4]] [1/4 [B4 100]] [3/4 [E5 100 1]] ] [ [[4 4]] [1/2 [C5 100] [E5 100]] [1/2 [A4 100]] ] ]';
const nuovo = async () => { await fai((t) => { cbach.invia('score', t); cbach.invia('score', 'unsel all'); }, LEGATE); await quiete(); };
// Dove sono i segni: «misura.accordo segni», solo gli accordi che ne hanno.
const dove = () => fai(() => base.musica().flat(2).flatMap((m) => m.accordi).flatMap((a) => { const s = a.note.flatMap((n) => (n.slot.get(22) ?? []).flat(9)); return s.length ? [`${a.misura}.${a.indice} ${s.join(' ')}`] : []; }).join(', '));
const scegli = (...l) => fai((l) => base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))), l);
const uno = (nome, scelta, segni, atteso) => prova(nome, async () => { await nuovo(); const a = await tutto(); await scegli(...scelta); for (const x of [segni].flat()) assert.deepEqual(await art(x), [true, '']); assert.equal(await dove(), atteso); if (!Array.isArray(segni)) await annulla(a); });
const MI = [[1, 3], [1, 4], [2, 1], [2, 2]], ACCORDO = [[2, 3], [2, 4], [3, 1], [4, 1]];   // bach divide così le due catene; 5.2 è legato solo a metà di 6.1
await uno('legate, scelte tutte: accento sulla prima', MI, 'acc', '1.3 acc');
await uno('legate, scelte tutte: staccato sull\'ultima', MI, 'stacc', '2.2 stacc');
await uno('legate, scelta solo una in mezzo', [[2, 1]], 'stacc', '2.2 stacc');
await uno('legate, scelta l\'ultima: accento sulla prima', [[2, 2]], 'acc', '1.3 acc');
await uno('accordo legato oltre due stanghette: un segno, nota alta', ACCORDO, 'port', '4.1 port');
await uno('segni che definiamo noi: stress prima, respiro ultima', ACCORDO, ['stress', 'breath'], '2.3 stress, 4.1 breath');
await uno('due catene insieme, un annulla', [...MI, ...ACCORDO], 'mart', '1.3 mart, 2.3 mart');
await uno('accento e staccato insieme, poi tenuto al posto dello staccato', MI, ['acc', 'stacc', 'port'], '1.3 acc, 2.2 port');
await uno('secondo clic da un\'altra nota della catena: si toglie', MI, ['acc', 'stacc', 'acc'], '2.2 stacc');
await uno('nota legata solo in parte dell\'accordo seguente: resta un suono a sé', [[5, 2], [6, 1]], 'acc', '5.2 acc, 6.1 acc');
await prova('segni ripetuti su ogni nota legata (come li mette bach): tornano uno', async () => { await nuovo(); await fai((l) => base.azione(['unsel all', ...l.map(([m, i]) => `sel chord 1 ${m} ${i}`), 'setslot [22 accstacc ferm]']), MI); await scegli(...MI); await art('stacc'); assert.equal(await dove(), '1.3 acc ferm, 1.4 acc ferm, 2.1 acc ferm, 2.2 acc ferm'); await art('mart'); assert.equal(await dove(), '1.3 ferm mart, 1.4 ferm, 2.1 ferm, 2.2 ferm'); });
// I tasti di bach: su note legate passano dall'editor, sulle altre restano a bach.
const tasto = async (t, ...scelta) => { await nuovo(); await p.locator('canvas').first().focus(); await scegli(...scelta); const a = await tutto(); await p.keyboard.press(t); await quiete(); return a; };
await prova('Alt S, Alt A e Alt Z su note legate, un annulla', async () => { for (const [t, atteso] of [['Alt+KeyS', '2.2 stacc'], ['Alt+KeyA', '1.3 acc'], ['Alt+KeyZ', '1.3 acc, 2.2 stacc']]) { const a = await tasto(t, ...MI); assert.equal(await dove(), atteso, t); await annulla(a); } });
await prova('Z tenuta e S, come Alt S', async () => { await nuovo(); await p.locator('canvas').first().focus(); await scegli(...MI); await p.keyboard.down('KeyZ'); await p.keyboard.press('KeyS'); await p.keyboard.up('KeyZ'); await quiete(); assert.equal(await dove(), '2.2 stacc'); await p.keyboard.press('KeyS'); await quiete(); assert.equal(await dove(), '2.2 stacc'); });
await prova('Alt S su una nota non legata: la fa bach', async () => { await tasto('Alt+KeyS', [6, 2]); assert.match(await dove(), /^6\.2 stac/); });
await prova('a editor spento Alt S resta di bach', async () => { await fai(() => cbach.invia('score', 'cbach.editor 0')); await tasto('Alt+KeyS', ...MI); const d = await dove(); await fai(() => cbach.invia('score', 'cbach.editor 1')); assert.equal(d.split(', ').length, 4, d); });
await nuovo(); await scegli(...MI); await art('acc'); await art('stacc'); await scegli(...ACCORDO); await art('mart'); await art('port');
await quiete(); await fai(() => { cbach.invia('score', 'unsel all'); }); await quiete(); if (process.env.USCITA) await p.screenshot({ path: `${process.env.USCITA}/segni.png` });
await prova('nessun errore nella pagina', () => { assert.deepEqual(errori, []); });
await chiudi(); console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
