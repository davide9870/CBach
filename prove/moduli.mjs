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
let riuscite = 0, fallite = 0;
async function prova(nome, f) {
  try { await f(); riuscite++; console.log(`ok      ${nome}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); }
}
// L'archivio finto è quello di pagina.mjs.
const sorgente = readFileSync(join(qui, 'prove/pagina.mjs'), 'utf8'), a = sorgente.indexOf('await contesto.addInitScript('), b = sorgente.indexOf('const pronta =');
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
  await p.locator('#roll-3').click({ position: { x: 300, y: 250 } });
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
  assert.match(await q.evaluate(() => { try { c.crea('roll', a, 'alto'); } catch (e) { return e.message; } }), /already/);
  assert.deepEqual(guai, []); await q.screenshot({ path: '/tmp/ospite.png' }); await q.close();
});
await prova('un messaggio di Claude ferma l\'ascolto e si esegue', async () => {
  await p.locator('section[aria-label="roll"]').getByRole('button', { name: 'Play' }).click();
  await p.waitForFunction(() => ascolto.staSuonando(riquadri.roll.oggetto), null, { timeout: 20000 });
  await scrivi('messaggi/roll', { n: 1, messaggi: ['velocity 60'] });
  await p.waitForFunction(() => localStorage.getItem('risposte/roll'), null, { timeout: 10000 });
  const r = await leggi('risposte/roll'); assert.deepEqual([r.fermato, r.rifiutato], [true, '']);
  assert.equal(await p.evaluate(() => ascolto.staSuonando(riquadri.roll.oggetto)), false);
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
