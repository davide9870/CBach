// Uso: node prove/pagina.mjs     (dopo compila/web.sh; serve playwright)
// La pagina della skill in Chromium, con un archivio finto che resta fra un'apertura e l'altra:
// si salva da sola, si riapre uguale, esegue i messaggi di Claude, esporta. Il visore vero è un'altra prova.
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { apri } from './ascolto/banco.mjs';
const qui = new URL('..', import.meta.url).pathname, banco = await apri(join(qui, 'uscita/web')), indirizzo = banco.p.url();
const contesto = await banco.p.context().browser().newContext({ viewport: { width: 1100, height: 700 }, acceptDownloads: true }), p = await contesto.newPage(), errori = banco.console;
await contesto.addInitScript(() => { window.CBACH_INTERFACCIA = true; });
let riuscite = 0, fallite = 0;
async function prova(nome, f) {
  try { await f(); riuscite++; console.log(`ok      ${nome}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); }
}
await prova('senza archivio la pagina parte lo stesso e non promette di salvare', async () => {
  assert.equal(await banco.p.locator('.doc-salvato').first().textContent(), '');
});
// L'archivio: localStorage, che avvisa anche le altre schede come fa «db».
await contesto.addInitScript(() => {
  const ascolta = new Map(), leggi = (k) => { const t = localStorage.getItem(k); return { exists: t !== null, data: () => t === null ? undefined : JSON.parse(t), metadata: { fromCache: false, hasPendingWrites: false } }; };
  const avvisa = (k) => { for (const f of ascolta.get(k) ?? []) f(leggi(k)); };
  addEventListener('storage', (e) => avvisa(e.key));
  const doc = (k) => ({
    get: async () => leggi(k), set: async (d) => { localStorage.setItem(k, JSON.stringify(d)); setTimeout(() => avvisa(k)); }, delete: async () => localStorage.removeItem(k),
    onSnapshot: (f) => { if (!ascolta.has(k)) ascolta.set(k, new Set()); ascolta.get(k).add(f); setTimeout(() => f(leggi(k))); return () => ascolta.get(k).delete(f); },
    acquire: async ({ holder, ttlMs }) => { const c = JSON.parse(localStorage.getItem(`_${k}`) ?? 'null'); if (c && c.holder !== holder && c.fine > Date.now()) return { acquired: false }; localStorage.setItem(`_${k}`, JSON.stringify({ holder, fine: Date.now() + ttlMs })); return { acquired: true }; },
  });
  window.claude = { use: async (che) => { if (che === 'downloads') return { save: async (f) => { (window.salvati ??= []).push({ nome: f.filename, inizio: String.fromCharCode(...new Uint8Array(f.data.buffer ?? f.data).subarray(0, 300)) }); } }; if (che !== 'db') throw new Error(che); return { doc }; } }; window.archivioFinto = { doc };
});
const pronta = (q) => q.waitForFunction(() => window.condivisioni?.roll && window.condivisioni?.score, null, { timeout: 30000 });
const contenuto = (q, t) => q.evaluate(async (t) => (await import('./llll.js')).testoLlll(motore, riquadri[t].oggetto), t);
const documento = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
const sezione = (q, t) => q.locator('section', { has: q.locator(`#${t}`) });
const salvato = (q, t, testo) => q.waitForFunction(([t, testo]) => (localStorage.getItem(`stato/${t}`) ?? '').includes(testo), [t, testo], { timeout: 8000 });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errori.push(m.text()); }); p.on('pageerror', (e) => errori.push(e.message));
await p.goto(indirizzo); await pronta(p);

await prova('una sola finestra per inspector e console, con Cmd I e la console comune', async () => {
  const visibile = (sel) => p.locator(sel).evaluateAll((e) => e.filter((x) => x.offsetParent).length), tasto = (n) => p.getByRole('button', { name: new RegExp(`^${n}`) });
  assert.deepEqual([await visibile('.fianco .lato'), await visibile('.console')], [1, 0]);
  await tasto('Console').click(); assert.deepEqual([await visibile('.fianco .lato'), await visibile('.console'), await visibile('.bp-messaggi')], [0, 1, 1]);
  await p.getByLabel('Message to roll').fill('getnumvoices'); await p.keyboard.press('Enter');
  await p.locator('#score').click({ position: { x: 300, y: 60 } }); await p.getByLabel('Message to score').fill('pippo'); await p.keyboard.press('Enter');
  assert.deepEqual(await p.locator('.console .bp-risposta span.bp-ora').allTextContents(), ['score', 'roll']);
  await tasto('Console').click(); assert.equal(await visibile('.fianco'), 0);
  await p.evaluate(() => motore.invia(riquadri.roll.oggetto, 0, 'pippo')); assert.equal(await tasto('Console').textContent(), 'Console •');
  await p.evaluate(() => { motore.invia(riquadri.roll.oggetto, 0, 'addchord 1 [1000. [6000. 500. 100]], sel all'); motore.avanza(0); });
  await p.locator('#roll').hover({ position: { x: 300, y: 60 } }); await p.keyboard.press('Control+i'); await p.waitForTimeout(300);
  assert.equal(await visibile('.fianco .lato'), 1); assert.equal(await p.evaluate(() => fianco.attivo), 'roll');
  await p.screenshot({ path: '/tmp/inspector.png' }); await tasto('Console').click(); await p.screenshot({ path: '/tmp/console.png' }); await tasto('Inspector').click();
  await p.evaluate(() => motore.invia(riquadri.roll.oggetto, 0, 'clear'));
});
errori.length = 0;   // i messaggi sbagliati della prova qui sopra sono voluti

for (const [t, f] of [['roll', 'roll-3-slot-glissandi-curve'], ['score', 'score-4-legature-e-segni']]) await prova(`${f}: aperto, salvato da solo e ritrovato uguale, titolo compreso`, async () => {
  await sezione(p, t).locator('input[type=file]').setInputFiles(join(qui, `kit-max/risultati/${f}.txt`));
  await salvato(p, t, f); const prima = await contenuto(p, t); await p.waitForTimeout(1500);
  assert.equal(await sezione(p, t).locator('.doc-salvato').textContent(), 'Saved');
  await p.reload(); await pronta(p); assert.equal(await contenuto(p, t), prima);
  assert.match(await sezione(p, t).locator('.doc-titolo').textContent(), new RegExp(f));
});
await prova('un file appena aperto si vede dall\'inizio; dopo, la vista resta dove la si lascia', async () => {
  for (const [t, f] of [['roll', 'roll-3-slot-glissandi-curve']]) {   // lo scorrimento dello score qui non si riesce a provocare
    const vista = () => p.evaluate((t) => motore.chiedi(riquadri[t].oggetto, 'getdomain').map(([, s]) => s).join(' '), t);
    await p.evaluate((t) => { const o = riquadri[t].oggetto; motore.invia(o, 0, 'roll [ [ 0. [ 6000. 500. 100 ] ] [ 30000. [ 6400. 500. 100 ] ] ]'); motore.avanza(0); motore.disegna(o); }, t);
    await p.waitForTimeout(1000); await p.evaluate((t) => { motore.invia(riquadri[t].oggetto, 0, 'scroll horizontal 60'); motore.avanza(0); motore.disegna(riquadri[t].oggetto); }, t);
    await p.waitForTimeout(600); const scorsa = await vista(); assert.doesNotMatch(scorsa, /^domain 0[. ]/);
    await sezione(p, t).locator('input[type=file]').setInputFiles(join(qui, `kit-max/risultati/${f}.txt`));
    await p.waitForTimeout(1500); assert.match(await vista(), /^domain 0[. ]/, t);
  }
});
await prova('messaggi di Claude: eseguiti nella pagina aperta, e undo li annulla', async () => {
  const s = await documento('stato/roll'), prima = await contenuto(p, 'roll');
  await p.evaluate((su) => archivioFinto.doc('messaggi/roll').set({ n: 1, su, messaggi: ['addchord 1 [9000. [6150. 500. 90]]'] }), s.versione);
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('risposte/roll') ?? '{}').n === 1, null, { timeout: 8000 });
  assert.equal((await documento('risposte/roll')).esiti[0].riuscito, true); assert.match(await contenuto(p, 'roll'), /6150/);
  await p.evaluate(() => { motore.invia(riquadri.roll.oggetto, 0, 'undo'); motore.avanza(50); }); assert.equal(await contenuto(p, 'roll'), prima);
});
await prova('due schede della stessa pagina: un messaggio solo, e le due copie restano uguali', async () => {
  const q = await contesto.newPage(); await q.goto(p.url()); await pronta(q); await p.waitForTimeout(2500);   // l'undo di prima si salva dopo un secondo
  const s = await documento('stato/roll');
  await p.evaluate((su) => archivioFinto.doc('messaggi/roll').set({ n: 2, su, messaggi: ['addchord 1 [9500. [6050. 500. 90]]'] }), s.versione);
  await salvato(p, 'roll', '6050').catch(async (e) => { throw new Error(`${JSON.stringify(await documento('risposte/roll'))}, versione letta ${s.versione}`); }); await p.waitForTimeout(2500);
  const a = await contenuto(p, 'roll'), b = await contenuto(q, 'roll'); assert.equal(a, b); assert.equal(a.match(/\[ 6050\. /g).length, 1); await q.close();
});
for (const [t, voci] of [['roll', { MIDI: 'MThd', Image: '\x89PNG' }], ['score', { MusicXML: '<?xml', MIDI: 'MThd', Image: '\x89PNG' }]]) for (const [voce, inizio] of Object.entries(voci)) await prova(`${t}: Export ${voce}`, async () => {
  const scelta = sezione(p, t).getByLabel(`Export ${t}`), nomi = await scelta.locator('option').allTextContents(), nome = nomi.find((n) => n.includes(voce));
  assert.ok(nome, `manca ${voce} in: ${nomi.join(', ')}`);
  await p.evaluate(() => { window.salvati = []; }); await scelta.selectOption({ label: nome });
  await p.waitForFunction(() => window.salvati.length, null, { timeout: 5000 }); const [f] = await p.evaluate(() => window.salvati);
  assert.match(f.nome, voce === 'Image' ? /\.png$/ : /\.(mid|musicxml)\.zip$/); assert.ok(f.inizio.includes(inizio), f.inizio.slice(0, 80));
});
await prova('nessun errore nella console', async () => assert.deepEqual(errori.filter((e) => !/initializing bell|maxNodes/.test(e)), []));
await banco.chiudi(); console.log(`${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
