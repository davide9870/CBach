// Uso: node prove/moduli.mjs     (dopo compila/web.sh; serve playwright)
// Più roll e score nella stessa pagina: si aggiungono, restano indipendenti, si salvano
// ciascuno col suo nome, si nascondono e richiamano, e Claude li crea da «moduli/elenco».
// Poi il comando da usare in un altro programma (cbach.js).
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { apri } from './ascolto/banco.mjs';
const qui = new URL('..', import.meta.url).pathname, banco = await apri(join(qui, 'uscita/web')), indirizzo = banco.p.url();
const contesto = await banco.p.context().browser().newContext({ viewport: { width: 1360, height: 800 } }), p = await contesto.newPage(), errori = [];
await contesto.addInitScript(() => { window.CBACH_INTERFACCIA = true; });
let riuscite = 0, fallite = 0;
async function prova(nome, f) {
  try { await f(); riuscite++; console.log(`ok      ${nome}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); }
}
// L'archivio finto è quello di pagina.mjs.
const sorgente = readFileSync(join(qui, 'prove/pagina.mjs'), 'utf8'), a = sorgente.indexOf('await contesto.addInitScript(() => {\n'), b = sorgente.indexOf('const pronta =');
await new Function('contesto', `return (async () => { ${sorgente.slice(a, b)} })()`)(contesto);
p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('initializing bell')) errori.push(m.text()); });
const pronta = () => p.waitForFunction(() => window.cbach && document.getElementById('status').textContent === '', null, { timeout: 60000 });
const nomi = () => p.evaluate(() => [...cbach.moduli.keys()]);
const corpo = (n) => p.evaluate(async (n) => (await import('./llll.js')).testoLlll(motore, riquadri[n].oggetto), n);
const salvato = (n, testo) => p.waitForFunction(([n, testo]) => (localStorage.getItem(`stato/${n}`) ?? '').includes(testo), [n, testo], { timeout: 10000 });
const scrivi = (k, d) => p.evaluate(([k, d]) => archivioFinto.doc(k).set(d), [k, d]);
const leggi = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
await p.goto(indirizzo); await pronta();

await prova('si parte con un roll e uno score; «+ Roll» e «+ Score» ne aggiungono', async () => {
  assert.deepEqual(await nomi(), ['roll', 'score']);
  for (const t of ['+ Roll', '+ Roll', '+ Score']) await p.getByRole('button', { name: t }).click();
  assert.deepEqual(await nomi(), ['roll', 'score', 'roll-2', 'roll-3', 'score-2']);
});
await prova('ogni modulo ha la sua musica, salvata col suo nome, e la ritrova', async () => {
  const note = { roll: 6000, 'roll-2': 6200, 'roll-3': 6400 };
  for (const [n, c] of Object.entries(note)) await p.evaluate(([n, c]) => { motore.invia(riquadri[n].oggetto, 0, `roll [ [ 1000. [ ${c}. 500. 100 ] ] ]`); motore.avanza(600); }, [n, c]);
  for (const [n, c] of Object.entries(note)) await salvato(n, `${c}.`);
  const prima = await Promise.all(Object.keys(note).map(corpo));
  await p.reload(); await pronta();
  assert.deepEqual(await nomi(), ['roll', 'score', 'roll-2', 'roll-3', 'score-2']);
  assert.deepEqual(await Promise.all(Object.keys(note).map(corpo)), prima);
});
await prova('tutti disegnati; la finestra segue il modulo cliccato', async () => {
  await p.locator('#roll-3').click({ position: { x: 300, y: 60 } });
  assert.equal(await p.evaluate(() => fianco.attivo), 'roll-3');
  assert.equal(await p.getByRole('tab', { name: 'Roll', exact: true }).count(), 1);
  await p.screenshot({ path: '/tmp/moduli.png' });
  const vuote = await p.evaluate(() => [...document.querySelectorAll('.bach canvas')].filter((c) => !c.width).length); assert.equal(vuote, 0);
});
await prova('nascondere non cancella; si richiama dall\'elenco', async () => {
  await p.locator('section[aria-label="roll-2"]').getByRole('button', { name: 'Hide' }).click();
  assert.equal(await p.locator('#roll-2').isVisible(), false); assert.match(await corpo('roll-2'), /6200/);
  await p.getByLabel('Show a hidden module').selectOption('roll-2'); assert.equal(await p.locator('#roll-2').isVisible(), true);
});
await prova('Claude aggiunge un modulo con un suo nome e gli manda messaggi', async () => {
  const elenco = (await leggi('moduli/elenco')).moduli;
  await scrivi('messaggi/violini', { n: 1, messaggi: ['roll [ [ 0. [ 7100. 500. 100 ] ] ]'] });
  await scrivi('moduli/elenco', { moduli: [...elenco, { nome: 'violini', tipo: 'roll', aperto: true }] });
  await p.waitForFunction(() => localStorage.getItem('risposte/violini'), null, { timeout: 10000 });
  assert.match(await corpo('violini'), /7100/); assert.doesNotMatch(await corpo('roll'), /7100/);
});
await prova('un altro programma mette i moduli dove vuole (cbach.js)', async () => {
  const q = await contesto.newPage(), guai = []; q.on('pageerror', (e) => guai.push(e.message));
  await q.route('**/ospite.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!DOCTYPE html><div style="display:flex"><div id="a" style="width:400px"></div><p>host</p><div id="b" style="width:400px"></div></div><script type="module">
    import { creaCbach } from './cbach.js'; const c = await creaCbach(); c.crea('roll', a, 'alto'); c.crea('score', b, 'basso'); window.c = c;</script>` }));
  await q.goto(new URL('ospite.html', indirizzo).href); await q.waitForFunction(() => window.c, null, { timeout: 60000 });
  await q.waitForTimeout(500);
  assert.ok(await q.evaluate(() => [...document.querySelectorAll('.bach canvas')].every((x) => x.clientWidth > 300)));
  assert.equal(await q.getByRole('button').filter({ visible: true }).count(), 0);
  assert.match(await q.evaluate(() => { try { c.crea('roll', a, 'alto'); } catch (e) { return e.message; } }), /already/);
  assert.deepEqual(guai, []); await q.screenshot({ path: '/tmp/ospite.png' }); await q.close();
});
await prova('un messaggio di Claude ferma l\'ascolto e si esegue', async () => {
  await p.locator('section[aria-label="roll"]').getByRole('button', { name: 'Play' }).click();
  await p.waitForFunction(() => ascolto.staSuonando(riquadri.roll.oggetto), null, { timeout: 20000 });
  await scrivi('messaggi/roll', { n: 1, messaggi: ['velocity 60'] });
  await p.waitForFunction(() => localStorage.getItem('risposte/roll'), null, { timeout: 10000 });
  const r = await leggi('risposte/roll'); assert.deepEqual([r.fermato, r.rifiutato], [true, '']);
  // L'uscita «stop» di bach può arrivare dopo la risposta, se i suoni si stanno ancora caricando.
  await p.waitForFunction(() => !ascolto.staSuonando(riquadri.roll.oggetto), null, { timeout: 10000 });
});
await prova('parametri aggiunti: sezione segnata, messaggi cbach., nome che cambia, tasto di chiusura', async () => {
  await p.evaluate(() => fianco.mostra('roll', 'inspector'));
  await p.locator('#roll').click({ position: { x: 300, y: 60 } });
  const sez = p.locator('.lato[data-tipo=roll] .cbach-aggiunte');
  assert.match(await sez.locator('h3').textContent(), /Added by cbach/);
  await sez.getByLabel('Name').fill('archi'); await sez.getByLabel('Name').press('Enter');
  assert.equal(await p.evaluate(() => cbach.trova('archi').id), 'roll');
  assert.equal(await p.locator('section[aria-label="roll"] .nome').textContent(), 'archi');
  await sez.getByLabel('Slur overlap').fill('40'); await sez.getByLabel('Slur overlap').press('Enter');
  const prove = ['cbach.sound piano', 'cbach.grid 1', 'cbach.tempo 90', 'cbach.figure 1/8 triplet', 'cbach.snap 1', 'cbach.warpmarkers 1', 'cbach.warp add 1000', 'cbach.warp label 1 qui', 'cbach.warp move 1 1500', 'cbach.warp list', 'cbach.fillgaps 200', 'cbach.sluroverlap', 'cbach.help'];
  const esiti = await p.evaluate((l) => l.map((t) => cbach.invia('archi', t)), prove);
  assert.deepEqual(esiti.filter((e) => !e.ok), []);
  assert.match(esiti[9].testo, /1: qui at 1500 ms \(original 1000 ms\)/); assert.equal(esiti[11].testo, 'cbach.sluroverlap 40');
  assert.equal(await p.evaluate(() => cbach.invia('score', 'cbach.grid 1').ok), false);
  assert.equal(await p.evaluate(() => cbach.invia('archi', 'cbach.name score').ok), false);
  await scrivi('messaggi/roll', { n: 2, messaggi: ['cbach.name bassi', 'cbach.sound sine'] });
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('risposte/roll')).n === 2, null, { timeout: 10000 });
  assert.deepEqual((await leggi('risposte/roll')).esiti.map((e) => e.risposta), ['cbach.name bassi', 'cbach.sound sine']);
  await p.screenshot({ path: '/tmp/aggiunte.png' });
  await p.waitForFunction(() => localStorage.getItem('moduli/elenco').includes('bassi'));
  await p.reload(); await pronta();
  assert.deepEqual(await p.evaluate(() => [cbach.trova('bassi')?.id, cbach.regole()]), ['roll', { sluroverlap: 40, fillgaps: 200 }]);
  await p.evaluate(() => window.scrollTo(0, 2000));
  await p.getByRole('button', { name: 'Close inspector and console' }).click();
  assert.equal(await p.locator('.fianco').isVisible(), false);
  assert.equal(await p.getByRole('button', { name: /^Inspector/ }).isVisible(), true);
  await p.getByRole('button', { name: /^Inspector/ }).click(); assert.equal(await p.locator('.fianco').isVisible(), true);
});
await prova('eliminare: serve un secondo clic, il salvato sparisce e il nome si può riusare', async () => {
  const tasto = p.locator('section[aria-label="roll-2"]').getByRole('button', { name: /Delete/ });
  await tasto.click(); assert.ok((await nomi()).includes('roll-2'));
  await tasto.click();
  await p.waitForFunction(() => !localStorage.getItem('stato/roll-2') && localStorage.getItem('moduli/elenco').includes('"eliminati":["roll-2"]'), null, { timeout: 10000 }).catch(async (e) => { throw new Error(e.message + JSON.stringify(await p.evaluate(() => [localStorage.getItem('moduli/elenco'), !!localStorage.getItem('stato/roll-2'), [...cbach.moduli.keys()]]))); });
  assert.ok(!(await nomi()).includes('roll-2')); assert.equal(await p.locator('#roll-2').count(), 0);
  await p.evaluate(() => localStorage.removeItem('_turno/violini'));   // il turno di una copia chiusa scade in 10 s
  await scrivi('messaggi/violini', { n: 2, messaggi: ['cbach.delete'] });
  await p.waitForFunction(() => !cbach.moduli.has('violini') && !localStorage.getItem('stato/violini'), null, { timeout: 10000 }).catch(async (e) => { throw new Error(JSON.stringify(await p.evaluate(() => [localStorage.getItem('risposte/violini'), localStorage.getItem('messaggi/violini'), localStorage.getItem('turno/violini'), [...cbach.moduli.keys()], cbach.trova('violini')?.id, !!condivisioni.violini]))); });
  assert.equal((await leggi('risposte/violini')).esiti[0].riuscito, true);
  await p.reload(); await pronta(); assert.ok(!(await nomi()).some((n) => n === 'roll-2' || n === 'violini'));
  await p.getByRole('button', { name: '+ Roll' }).click(); assert.ok((await nomi()).includes('roll-2'));
  assert.doesNotMatch(await corpo('roll-2'), /6200/);
  await p.locator('#roll').click({ position: { x: 300, y: 60 } }); await p.evaluate(() => { motore.invia(riquadri.roll.oggetto, 0, 'addchord 1 [3000. [6000. 500. 100]]'); motore.avanza(600); });
});
await prova('l\'altezza segue i righi, e si può fissare', async () => {
  const alto = () => p.locator('#score').evaluate((e) => parseFloat(e.style.height));
  const uno = await alto(); assert.ok(uno > 100 && uno < 180, `una voce: ${uno}`);
  await p.evaluate(() => { motore.invia(riquadri.score.oggetto, 0, 'numvoices 3'); }); await p.waitForTimeout(200);
  const tre = await alto(); assert.ok(tre > uno + 100, `tre voci: ${tre}`);
  await p.screenshot({ path: '/tmp/alte.png' });
  assert.equal(await p.evaluate(() => cbach.invia('score', 'cbach.height 400').ok), true); assert.equal(await alto(), 400);
  await p.evaluate(() => cbach.invia('score', 'cbach.height auto')); assert.equal(await alto(), tre);
  await p.evaluate(() => { motore.invia(riquadri.score.oggetto, 0, 'numvoices 1'); }); await p.waitForTimeout(200); assert.equal(await alto(), uno);
});
await prova('di partenza solo la notazione e il suono; il resto si chiede', async () => {
  const visti = () => p.evaluate(() => [...document.querySelectorAll('button, select, input')].filter((e) => e.offsetParent && e.type !== 'file').map((e) => e.getAttribute('aria-label') ?? e.textContent));
  await p.evaluate(() => { cbach.invia('score', 'cbach.interface 0'); fianco.chiudi(); });
  assert.deepEqual([...new Set(await visti())], ['Sound']);
  await p.screenshot({ path: '/tmp/spoglio.png' });
  await p.locator('#roll').click({ position: { x: 300, y: 60 } }); await p.keyboard.press('Control+i'); await p.waitForTimeout(300);
  await p.getByRole('tab', { name: 'Roll', exact: true }).click(); await p.locator('.lato[data-tipo=roll]').getByLabel('Show buttons and menus').check();
  assert.ok((await visti()).includes('Play'));
  await p.evaluate(() => cbach.invia('score', 'cbach.interface 0'));
  await p.waitForFunction(() => localStorage.getItem('moduli/elenco').includes('"interfaccia":false'));
});
await prova('Cmd I e Cmd Shift M aprono e chiudono; nascondere i comandi lascia l\'inspector', async () => {
  const aperto = (s) => p.locator(s).isVisible();
  await p.evaluate(() => { fianco.chiudi(); motore.invia(riquadri.roll.oggetto, 0, 'clearselection'); });
  await p.locator('#roll').click({ position: { x: 600, y: 20 } });
  await p.keyboard.press('Control+i'); assert.equal(await aperto('.fianco .lato[data-tipo=roll]'), true);
  assert.equal(await p.locator('.lato[data-tipo=roll]').getByRole('tab', { name: 'Selection' }).getAttribute('aria-selected'), 'true');
  await p.keyboard.press('Control+i'); assert.equal(await aperto('.fianco'), false);
  await p.keyboard.press('Control+Shift+M'); assert.equal(await aperto('.fianco .console'), true);
  await p.keyboard.press('Control+Shift+M'); assert.equal(await aperto('.fianco'), false);
  await p.keyboard.press('Control+i');
  await p.evaluate(() => cbach.invia('roll', 'cbach.interface 1'));
  await p.locator('.lato[data-tipo=roll]').getByRole('tab', { name: 'Roll', exact: true }).click();
  await p.locator('.lato[data-tipo=roll]').getByLabel('Show buttons and menus').uncheck();
  assert.deepEqual([await aperto('.fianco .lato[data-tipo=roll]'), await aperto('.vista')], [true, false]);
});
await prova('«Added by cbach» è una categoria, e i numeri si trascinano', async () => {
  const L = p.locator('.lato[data-tipo=roll]');
  await L.getByLabel('Category').selectOption({ label: 'Added by cbach' });
  assert.deepEqual([await L.locator('.cbach-aggiunte').isVisible(), await L.locator('.bp-riga:not(.cbach-riga):visible').count()], [true, 0]);
  const trascina = async (campo, dy) => { await campo.scrollIntoViewIfNeeded(); const q = await campo.boundingBox(), x = q.x + 8, y = q.y + q.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 5 }); await p.mouse.up(); };
  const gap = L.getByLabel('Fill gaps'), prima = Number(await gap.inputValue());
  await trascina(gap, -40); assert.equal(Number(await gap.inputValue()), prima + 20);
  await trascina(gap, 40); assert.equal(await p.evaluate(() => cbach.regole().fillgaps), prima);
  await L.getByLabel('Category').selectOption('');
  const testa = L.locator('[data-attributo="playheadwidth"] input'); const v = Number(await testa.inputValue());
  await trascina(testa, -20); assert.equal(Number(await p.evaluate(() => motore.leggi(riquadri.roll.oggetto, 'playheadwidth'))), v + 10);
  // Dalla parte dei decimali il passo è più fine; il puntatore resta quello del testo.
  assert.equal(await testa.evaluate((e) => e.style.cursor), '');
  const n = Number(await testa.inputValue()), testo = await testa.inputValue(); assert.ok(testo.includes('.'), testo);
  const xPunto = await testa.evaluate((e) => { const s = getComputedStyle(e), c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontSize} ${s.fontFamily}`; return parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth) + c.measureText(e.value).width + 1; });
  const q = await testa.boundingBox(), y = q.y + q.height / 2;
  await p.mouse.move(q.x + xPunto, y); await p.mouse.down(); await p.mouse.move(q.x + xPunto, y - 20, { steps: 5 }); await p.mouse.up();
  assert.equal(Number(await p.evaluate(() => motore.leggi(riquadri.roll.oggetto, 'playheadwidth'))), +(n + 0.1).toFixed(2));
  await trascina(testa, 0); assert.equal(await testa.evaluate((e) => document.activeElement === e), true);
  await p.screenshot({ path: '/tmp/categoria.png' });
});
await prova('quanto costa: 8 roll e 8 score', async () => {
  const ms = await p.evaluate(async () => {
    const t = performance.now();
    const b = [...document.querySelectorAll('.vista button')], piu = (n) => b.find((x) => x.textContent === n);
    while ([...cbach.moduli.values()].filter((m) => m.tipo === 'roll').length < 8) piu('+ Roll').click();
    while ([...cbach.moduli.values()].filter((m) => m.tipo === 'score').length < 8) piu('+ Score').click();
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
    return performance.now() - t;
  });
  console.log(`        moduli: ${(await nomi()).length}, aggiunti in ${Math.round(ms)} ms`);
});
await prova('nessun errore nella pagina', async () => assert.deepEqual(errori, []));
console.log(`\n${riuscite} riuscite, ${fallite} fallite`);
await contesto.close(); await banco.chiudi?.(); process.exit(fallite ? 1 : 0);
