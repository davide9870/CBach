// Uso: APP=/percorso/app node prove/editor/tecniche.mjs [nome]     (serve playwright; USCITA=cartella per le immagini)
// Playing techniques: la finestra, il testo nello slot 24, il simbolo sulla nota, annulla, salvataggio, immagine.
import assert from 'node:assert/strict';
import { pagina } from './pagina.mjs';
const BRANO = 'score [clefs G F] [ [ [[4 4]] [1/4 [6000 100]] [1/4 [8100 100]] [1/4 [6400 100] [6700 100]] [1/4 [7700 100]] ] [ [[4 4]] [1/2 [7200 100]] [1/2 [6500 100]] ] ] [ [ [[4 4]] [1/1 [4800 100]] ] [ [[4 4]] [1/2 [5500 100]] [1/2 [4100 100]] ] ]';
const filtro = process.argv[2];
let P = await pagina(BRANO, { opzioni: { viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 } }), { p } = P;
let riuscite = 0, fallite = 0;
const prova = async (nome, f) => { if (filtro && !nome.includes(filtro)) return; try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 700)}`); await p.keyboard.press('Escape'); } };
const fai = (f, a) => p.evaluate(f, a), quiete = (n = 350) => p.waitForTimeout(n), invia = (...m) => fai((l) => { for (const x of l) cbach.invia('score', x); }, m);
const foto = async (n) => { if (process.env.USCITA) await p.locator('.bach').first().screenshot({ path: `${process.env.USCITA}/tecniche-${n}.png` }); };
const SNAP = 0xE631, ARCO = 0xE610, tecnica = (nome, altro = {}) => ({ nome, breve: '', font: 'Bravura', codice: 0, sotto: false, ...altro });
const testi = () => fai(() => base.musica().map((v) => v.flatMap((m) => m.accordi.map((a) => [...new Set(a.note.map(base.tecniche.testoSlot))].join('+'))).join('|')).join(' / '));
const elenco = () => fai(() => base.tecniche.elenco()), attributo = () => fai(() => base.motore.leggi(base.oggetto, 'showannotations'));
const salva = (l, c = []) => fai(([l, c]) => base.tecniche.salva(l, new Map(c)), [l, c]);
const scegli = (...l) => fai((l) => base.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice }))), l);
// Ciò che la pagina ha scritto per lo slot 24 nell'ultimo disegno: [segno o testo, x, y, font].
const TIPI = 'Bravura|November for bach|Arial';
const scritte = () => fai((TIPI) => {
  const c = CanvasRenderingContext2D.prototype, f = c.fillText, s = c.strokeText, out = []; let ultimo = null;
  c.strokeText = function (...a) { ultimo = `${a}`; return s.apply(this, a); };
  c.fillText = function (...a) { if (this.canvas === base.riquadro.livello.foglio && ultimo === `${a}`) { const q = this.measureText(a[0]); out.push({ testo: a[0], codice: a[0].codePointAt(0), x: a[1], y: a[2], font: this.font, su: a[2] - q.actualBoundingBoxAscent, giu: a[2] + q.actualBoundingBoxDescent, da: a[1] - q.actualBoundingBoxLeft, a: a[1] + q.actualBoundingBoxRight }); } return f.apply(this, a); };
  try { base.riquadro.disegna(); } finally { c.fillText = f; c.strokeText = s; } void TIPI; return out;
}, TIPI);
const viste = async () => (await scritte()).map((s) => (s.codice >= 0xE000 ? s.codice.toString(16).toUpperCase() : s.testo)).join(' ');
const D = () => p.locator('dialog.cbach-tecniche'), apri = async () => { await p.getByRole('button', { name: /Edit playing techniques/ }).click(); await D().waitFor(); }, bottone = (n) => D().getByRole('button', { name: n, exact: true });
const popover = async (t) => { await p.locator('canvas').first().focus(); await p.keyboard.press('Shift+P'); const c = p.getByLabel('Playing techniques', { exact: true }); await c.fill(t); await c.press('Enter'); await quiete(); return c; };
const pulisci = async () => { await quiete(100); if (await D().count()) await bottone('Cancel').click(); await invia('zoom 200', 'vzoom Auto', BRANO, 'unsel all'); await salva([]); await quiete(); };

await prova('un testo senza associazione resta testo; con l’editor acceso lo scrive la pagina, per poterlo spostare', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('sul pont.'); assert.equal((await testi()).split(' /')[0], 'sul pont.|||||'); assert.equal(await attributo(), '0'); assert.equal(await viste(), 'sul pont.');
});
await prova('finestra: New propone il testo della nota scelta, Search trova, OK associa', async () => {
  await pulisci(); await scegli([1, 1, 2]); await popover('pizz'); await scegli([1, 1, 2]); await apri(); assert.match(await D().textContent(), /No techniques in this score yet/);
  await bottone('New').click(); assert.equal(await D().getByLabel('Name', { exact: true }).inputValue(), 'pizz'); await D().getByLabel('Popover text').fill('pz');
  await D().getByLabel('Search symbols').fill('snap pizz above'); await D().locator('.glifi button').first().click(); assert.match(await D().locator('.nome').textContent(), /Snap pizzicato above/);
  if (process.env.USCITA) await p.screenshot({ path: `${process.env.USCITA}/tecniche-finestra.png` });
  await bottone('OK').click(); await quiete(); assert.equal(await D().count(), 0); assert.deepEqual(await elenco(), [tecnica('pizz', { breve: 'pz', codice: SNAP })]);
  assert.equal(await viste(), 'E631'); assert.equal(await attributo(), '0'); assert.equal((await testi()).split(' /')[0], '|pizz||||');
});
await prova('Shift+P con il testo breve o il nome, maiuscole comprese: nello slot va il nome', async () => {
  await scegli([1, 1, 1]); await popover('PZ'); await scegli([2, 1, 1]); await popover('Pizz'); assert.equal(await testi(), 'pizz|pizz|||| / pizz||'); assert.equal(await viste(), 'E631 E631 E631');
  await scegli([1, 1, 4]); await popover('sul pont.'); assert.equal(await viste(), 'E631 E631 sul pont. E631'); await foto('misto');
});
await prova('un annulla e un ripeti per ogni passo: testo, poi associazione', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('arco'); assert.ok((await salva([tecnica('arco', { codice: ARCO })])).ok); await quiete(); assert.equal(await viste(), 'E610');
  await fai(() => { base.annulla(); }); await quiete(); assert.deepEqual(await elenco(), []); assert.equal(await viste(), 'arco'); assert.equal(await attributo(), '0'); assert.match(await testi(), /^arco/);
  await fai(() => { base.annulla(); }); await quiete(); assert.doesNotMatch(await testi(), /arco/);
  await fai(() => { base.annulla(true); }); await quiete(); assert.deepEqual(await elenco(), []); await fai(() => { base.annulla(true); }); await quiete(); assert.equal((await elenco()).length, 1); assert.equal(await viste(), 'E610');
});
await prova('cambiare nome cambia anche le note scritte, in un passo solo', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('arco'); await scegli([2, 1, 1]); await popover('arco'); await salva([tecnica('arco', { codice: ARCO })]); await quiete();
  await apri(); await D().getByLabel('Name', { exact: true }).fill('con l\'arco [2]'); await bottone('OK').click(); await quiete(); assert.equal(await testi(), 'con l\'arco [2]||||| / con l\'arco [2]||'); assert.equal(await viste(), 'E610 E610');
  await fai(() => { base.annulla(); }); await quiete(); assert.equal(await testi(), 'arco||||| / arco||'); assert.equal((await elenco())[0].nome, 'arco'); assert.equal(await viste(), 'E610 E610');
});
await prova('Delete: sulle note resta il testo; Duplicate: un nome nuovo', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('arco'); await salva([tecnica('arco', { codice: ARCO, breve: 'ar' })]); await apri(); await bottone('Duplicate').click(); await bottone('OK').click(); await quiete();
  assert.deepEqual((await elenco()).map((t) => [t.nome, t.breve, t.codice]), [['arco', 'ar', ARCO], ['arco 2', '', ARCO]]);
  await apri(); await bottone('Delete').click(); await bottone('Delete').click(); await bottone('OK').click(); await quiete(); assert.deepEqual(await elenco(), []); assert.match(await testi(), /^arco/); assert.equal(await attributo(), '0'); assert.equal(await viste(), 'arco');
});
await prova('Cancel ed Esc non cambiano nulla', async () => {
  await pulisci(); const prima = await fai(() => base.testo());
  for (const chiudi of [() => bottone('Cancel').click(), () => p.keyboard.press('Escape')]) { await apri(); await bottone('New').click(); await D().getByLabel('Name', { exact: true }).fill('x'); await D().locator('.glifi button').first().click(); await chiudi(); await quiete(); assert.equal(await D().count(), 0); assert.equal(await fai(() => base.testo()), prima); }
});
await prova('errori: si leggono nella finestra, che resta aperta, e nulla cambia', async () => {
  await pulisci(); const prima = await fai(() => base.testo()); await apri(); await bottone('New').click(); const nome = D().getByLabel('Name', { exact: true }), errore = () => D().getByRole('alert').textContent(), ok = () => bottone('OK').click();
  await ok(); assert.match(await errore(), /Choose a symbol/); await D().locator('.glifi button').first().click();
  for (const [t, e] of [['', /Give the technique a name/], ['a "b"', /Quotes/], ['stacc', /already the name of an articulation/], ['none', /removes a technique/], ['x'.repeat(81), /at most 80/]]) { await nome.fill(t); await ok(); assert.match(await errore(), e, t); }
  await nome.fill('uno'); await D().getByLabel('Popover text').fill('u'); await bottone('Duplicate').click(); await D().getByLabel('Popover text').fill('UNO'); await ok(); assert.match(await errore(), /used by two/);
  assert.equal(await fai(() => base.testo()), prima); await bottone('Cancel').click();
});
await prova('nomi che bach non terrebbe (numeri, parentesi, nil) e oltre il suo limite: rifiutati, nulla cambia', async () => {
  await pulisci(); const prima = await fai(() => base.testo());
  for (const n of ['123', '0', '(x)', 'nil', 'a [b']) { const r = await salva([tecnica(n, { codice: ARCO })]); assert.equal(r.ok, false, n); assert.ok(r.errore, n); }
  const r = await salva(Array.from({ length: 120 }, (_, i) => tecnica('t' + i, { codice: ARCO }))); assert.match(r.errore, /keeps only \d+/);
  await quiete(); assert.equal(await fai(() => base.testo()), prima);
});
await prova('Type Text: sotto lo disegna la pagina, sopra bach', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('arco'); await salva([tecnica('arco', { breve: 'a' })]); await quiete(); assert.equal(await attributo(), '0'); assert.equal(await viste(), 'arco');
  await salva([tecnica('arco', { breve: 'a', sotto: true })]); await quiete(); const [s] = await scritte(); assert.equal(s.testo, 'arco'); const y1 = await fai(() => base.posto({ voce: 1, misura: 1, posizione: '0' }).y1); assert.ok(s.su > y1, `${s.su} ${y1}`);
});
await prova('November for bach', async () => {
  await pulisci(); await scegli([1, 1, 1]); await popover('arco'); await apri(); await bottone('New').click(); await D().getByLabel('Name', { exact: true }).fill('arco'); await D().getByLabel('Font').selectOption('November for bach'); assert.equal(await D().locator('.glifi button').count(), 135);
  await D().locator('.glifi button').nth(40).click(); await bottone('OK').click(); await quiete(); const [s] = await scritte(); assert.match(s.font, /November/);
});

// ---- Posto: niente sopra articolazioni, dinamiche, note e altre tecniche
const affolla = async () => {
  await pulisci(); await salva([tecnica('pizz', { codice: SNAP }), tecnica('arco', { codice: ARCO, sotto: true })]);
  await fai(() => { const i = (x) => cbach.invia('score', x); for (const [a, ...l] of [['1 1 1', '[24 pizz]', '[22 acc]', '[20 mf]'], ['1 1 2', '[24 pizz]', '[22 acc]'], ['1 1 3', '[24 arco]', '[22 stacc]', '[20 pp]'], ['1 1 4', '[24 pizz]', '[22 mart]'], ['1 2 1', '[24 arco]', '[22 stacc]', '[20 f]'], ['1 2 2', '[24 pizz]', '[22 ferm]'], ['2 1 1', '[24 pizz]'], ['2 2 2', '[24 arco]', '[20 mp]']]) { i('unsel all'); i(`sel chord ${a}`); for (const x of l) i(`setslot ${x}`); } i('unsel all'); }); await quiete();
};
// Quanti punti scuri di bach stanno sotto ogni segno (il righello, azzurro, non è di bach).
const sotto = async () => { const l = await scritte(); return fai((l) => { const t = base.riquadro.tela, d = t.width / t.clientWidth, k = new OffscreenCanvas(t.width, t.height).getContext('2d', { willReadFrequently: true }); k.drawImage(t, 0, 0); return l.map((s) => { const q = k.getImageData(s.da * d, s.su * d, Math.max(1, (s.a - s.da) * d), Math.max(1, (s.giu - s.su) * d)).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (q[i] + q[i + 1] + q[i + 2] < 400) n++; return n; }); }, l); };
for (const [z, v] of [[200, 'Auto'], [100, 60], [320, 160], [200, 100]]) await prova(`posto libero, zoom ${z}, vzoom ${v}`, async () => {
  await affolla(); await invia(`zoom ${z}`, `vzoom ${v}`); await quiete(); const l = await scritte(), n = await sotto(); await foto(`zoom-${z}-${v}`); assert.ok(l.length >= (z > 300 ? 5 : 7), `${l.length} segni`); assert.deepEqual(n.filter((x) => x > 0), [], `${n}`);
  for (const a of l) for (const b of l) if (a !== b) assert.ok(a.a <= b.da || b.a <= a.da || a.giu <= b.su || b.giu <= a.su, 'due segni sovrapposti');
});
await prova('scorrimento: i segni seguono le note e non escono sulla chiave', async () => {
  await affolla(); await invia('zoom 600'); await quiete(); const a = await scritte(); await invia('inscreenpos 0.2 [2]'); await quiete(); const b = await scritte(); assert.ok(b.length < a.length || b[0].x < a[0].x); await foto('scorso');
});

// ---- Salvare, riaprire, esportare
await prova('salvato e riaperto a editor spento: definizioni, testi e simboli tornano', async () => {
  await affolla(); const t = await fai(() => base.testo()), attese = await viste(), def = await elenco(), Q = await pagina('score [ [ [[4 4]] [1/1 [6000 100]] ] ]', { acceso: false, opzioni: { viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 } }), vecchio = p;
  try { p = Q.p; await invia('zoom 200', t, 'unsel all'); await quiete(1200); await fai(() => { window.base ??= modulo.editor.base; }); assert.equal(await fai(() => modulo.editor.acceso), false); assert.deepEqual(await elenco(), def); assert.equal(await viste(), attese); assert.deepEqual(Q.errori, []); } finally { p = vecchio; await Q.chiudi(); }
});
await prova('a editor spento un brano senza tecniche non carica nulla', async () => { const Q = await pagina(BRANO, { acceso: false }); try { await Q.p.waitForTimeout(700); assert.equal(await Q.p.evaluate(() => !!modulo.editor.base.tecniche), false); } finally { await Q.chiudi(); } });
await prova('un brano nuovo senza tecniche: tornano i testi di bach', async () => { await affolla(); assert.equal(await attributo(), '0'); await invia('score [articulationinfo []]', BRANO); await quiete(); assert.equal(await attributo(), '1'); assert.equal(await viste(), ''); });
await prova('immagine PNG esportata: con i simboli, e lo score torna com\'era', async () => {
  await affolla(); const r = await fai(async () => {
    const { immagine } = await import('/editor/immagine.js'), dati = async () => { const b = await createImageBitmap(new Blob([await immagine(base)])), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true }); c.drawImage(b, 0, 0); const q = c.getImageData(0, 0, 620, b.height).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (q[i] < 128) n++; return n; };
    const prima = base.riquadro.tela.toDataURL(), con = await dati(), dopo = base.riquadro.tela.toDataURL(); const l = base.tecniche.elenco(); for (const m of ['sel all', 'eraseslot 24', 'unsel all']) cbach.invia('score', m); await new Promise((f) => setTimeout(f, 300)); const senza = await dati(); return { con, senza, uguale: prima === dopo, l: l.length };
  }); assert.ok(r.con > r.senza + 100, JSON.stringify(r)); assert.ok(r.uguale); return `${r.con} punti scuri con, ${r.senza} senza`;
});
await prova('con glissando, respiro e tecnica insieme: le definizioni non si cancellano a vicenda', async () => {
  await affolla(); await scegli([1, 1, 4]); await fai(async () => { (await import('/editor/segni.js')).segniDi(base).articola('breath'); }); await scegli([1, 1, 1], [1, 1, 3]); await fai(() => { base.glissando(); }); await quiete(500);
  assert.equal((await elenco()).length, 2); await salva([...(await elenco()), tecnica('terza', { codice: ARCO })]); await quiete(); const t = await fai(() => base.testo()); assert.match(t, /fullname breath/); assert.match(t, /fullname "?terza/); assert.equal(await fai(() => base.glissando.parte.stato().tratti.length), 1);
});
await prova('da ferma la pagina non ridisegna', async () => { await affolla(); await quiete(600); const n = await fai(async () => { let n = 0; const via = base.motore.su('cambio', () => { n++; }); await new Promise((f) => setTimeout(f, 700)); via(); return n; }); assert.ok(n < 3, `${n} avvisi`); });
await prova('brano lungo: 1920 note, 240 tecniche', async () => {
  const misura = `[ [[4 4]] ${Array.from({ length: 16 }, (_, i) => `[1/16 [${6000 + i * 100} 100]]`).join(' ')} ]`; await invia(`score [ ${misura.repeat(120)} ]`, 'unsel all'); await salva([tecnica('pizz', { codice: SNAP })]);
  const ms = await fai(async () => { const o = base.oggetto, m = base.motore; m.invia(o, 0, 'inhibitundo 1'); for (let b = 1; b <= 120; b++) for (const i of [1, 9]) { m.invia(o, 0, 'unsel all'); m.invia(o, 0, `sel chord 1 ${b} ${i}`); m.invia(o, 0, 'setslot [24 pizz]'); } m.invia(o, 0, 'unsel all'); m.invia(o, 0, 'inhibitundo 0'); m.avanza(0); await new Promise((f) => setTimeout(f, 1500)); const t = []; for (let i = 0; i < 8; i++) { const a = performance.now(); base.riquadro.disegna(); t.push(performance.now() - a); } return t.sort((a, b) => a - b)[4]; });
  assert.ok((await scritte()).length >= 2); assert.ok(ms < 120, `${ms} ms`); return `${ms.toFixed(0)} ms per disegno`;
});
await prova('nessun errore nella pagina', async () => assert.deepEqual(P.errori, []));
console.log(`\n${riuscite} riuscite, ${fallite} fallite`); await P.chiudi(); process.exit(fallite ? 1 : 0);
