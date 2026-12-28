// Uso: node prove/editor/finale/incroci.mjs     (serve uscita/web e playwright)
// Gli incroci fra le parti unite, nella pagina vera: chiavi a metà brano con metri, inserimento e popover.
import { pagina } from '../pagina.mjs';
const m = (x) => `[ [[4 4] [[1/4 72]]] ${x} ]`, q = (n) => `[1/4 [${n} 100]] `;
const T = `score [ ${m(q(6000) + q(6200) + q(6400) + q(6500))} ${m(q(5300) + q(5500) + q(5700) + q(5900))} ${m('[-1/1]')} ]`;
const { p, errori, chiudi } = await pagina(T);
let fallite = 0; const attendi = (c, n) => { console.log(c ? 'ok ' : 'NO ', n); if (!c) fallite++; };
const w = () => p.waitForTimeout(350), f = (g, a) => p.evaluate(g, a);
const suoni = () => f(() => base.musica()[0].flatMap((m) => m.accordi).flatMap((a) => a.note.map((n) => n.cents)));
const chiavi = () => f(() => base.chiavi.cambi().map((c) => `${c.chiave}`));
const stato = () => f(() => base.testo({ mostrato: true }));
const annulla = async () => { await f(() => base.annulla()); await w(); };
await f(() => base.cambiaChiave({ voce: 1, misura: 2, posizione: [0, 1] }, 'F')); await w();
const s0 = await suoni(), t0 = await stato();
attendi((await chiavi()).join() === 'F', 'chiave di basso dalla misura 2');

let r = await f(() => base.cambiaMetro(1, '3/4')); await w();
attendi(r.ok && String(await suoni()) === String(s0), `metro 3/4 con la chiave a metà brano: le altezze vere restano ${r.errore}`);
attendi((await chiavi()).join() === 'F' && await f(() => base.chiaveA({ voce: 1, misura: 2, posizione: [1, 4] })) === 'F' && await f(() => base.chiaveA({ voce: 1, misura: 2, posizione: [0, 1] })) === 'G', 'il cambio di chiave resta sulla stessa nota (misura 2, secondo quarto)');
await annulla(); attendi(await stato() === t0, 'metro: un solo annulla');

await f(() => { base.mettiPunto({ voce: 1, misura: 3, posizione: [0, 1] }); base.inserimento.attiva(true); }); await w();
r = await f(() => base.inserimento.lettera('c', 0)); await w();
const nuova = (await suoni()).slice(s0.length);
attendi(r.ok && nuova.length === 1 && nuova[0] % 1200 === 0 && nuova[0] <= 6000, `lettera C dopo il cambio: altezza vera nel registro del basso (${nuova}) ${r.errore}`);
attendi(String((await suoni()).slice(0, s0.length)) === String(s0), 'le note di prima non cambiano');
await annulla(); attendi(await stato() === t0, 'nota scritta: un solo annulla');
await f(() => base.inserimento.attiva(false));

await f(() => { base.scrollX = 0; base.scorrimento.accendi(true); base.scegli([{ voce: 1, misura: 1, indice: 1 }]); base.riquadro.tela.focus(); }); await w();
await p.mouse.move(600, 200); await p.keyboard.press('Backspace'); await w();
attendi(String(await suoni()) === String(s0.slice(1)), `modo inserimento, Canc prima del cambio: le note dopo scorrono con la loro altezza (${await suoni()})`);
attendi(await f(() => base.chiaveA({ voce: 1, misura: 1, posizione: [3, 4] })) === 'G' && await f(() => base.chiaveA({ voce: 1, misura: 2, posizione: [0, 1] })) === 'F', 'e il cambio di chiave resta fermo, come in Dorico');
await annulla(); attendi(await stato() === t0, 'canc: un solo annulla');
await f(() => base.scorrimento.accendi(false));
// Glissando (parte C) che attraversa il cambio di chiave, con base.glissando().
await f(() => { base.scegli([{ voce: 1, misura: 1, indice: 3 }, { voce: 1, misura: 2, indice: 2 }]); base.riquadro.tela.focus(); }); await w();
const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(600, b.y + 60); await f(() => { base.glissando(); }); await p.waitForTimeout(900);
const g = await suoni();
attendi(/gliss/.test(await f(() => base.testo())) && g[2] === s0[2] && g[5] === s0[5], `glissando attraverso il cambio di chiave: partenza e arrivo restano (${g})`);
// Le note nascoste stanno sulla linea disegnata (altezza sul rigo mostrato), quindi la loro altezza vera non si controlla: non suonano.
attendi(await f(() => base.musica()[0].slice(0, 2).flatMap((m) => m.accordi).filter((a) => a.slot.get(23)).length) === 2, 'due note nascoste sotto la linea');
await p.screenshot({ path: '/tmp/incroci-gliss.png' });
await annulla(); attendi(await stato() === t0, 'glissando: un solo annulla');
// Armatura a metà brano (parte H) insieme a popover, glissando, legatura di portamento, chiave e PNG.
await p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 2, posizione: [0, 1] }); base.scegli([]); base.riquadro.tela.focus(); });
await p.mouse.move(600, (await p.locator('canvas').first().boundingBox()).y + 60); await p.keyboard.press('Shift+K'); await p.keyboard.type('D'); await p.keyboard.press('Enter'); await w();
attendi(await f(() => base.armaturaA({ voce: 1, misura: 2 })) === 'DM' && String(await suoni()) === String(s0), 'Shift+K dalla misura 2: armatura messa, altezze vere invariate');
await f(() => base.scegli([{ voce: 1, misura: 1, indice: 1 }, { voce: 1, misura: 1, indice: 2 }])); r = await f(() => cbach.invia('score', 'cbach.slur')); await w();
await f(() => base.scegli([{ voce: 1, misura: 1, indice: 3 }, { voce: 1, misura: 2, indice: 2 }])); await f(() => { base.glissando(); }); await p.waitForTimeout(900);
attendi(r.ok && /gliss/.test(await f(() => base.testo())), 'legatura e glissando insieme ad armatura e chiave');
await f(() => base.scegli([])); await w();
const png = await f(async () => Array.from(await (await import('/editor/immagine.js')).immagine(base)));
(await import('node:fs')).writeFileSync('/tmp/incroci-export.png', Buffer.from(png));
await p.screenshot({ path: '/tmp/incroci-tutto.png' });
await annulla(); await annulla(); await annulla();
attendi(await stato() === t0, 'glissando, legatura e armatura: un annulla ciascuno');
await p.screenshot({ path: process.env.IMMAGINE ?? '/tmp/incroci.png' });
attendi(!errori.length, `nessun errore nella pagina ${errori.join(' | ')}`);
await chiudi(); process.exit(fallite ? 1 : 0);
