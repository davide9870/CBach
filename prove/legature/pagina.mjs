// Uso: node prove/legature/pagina.mjs [pixel|gesti]   (dopo prove/legature/pagina.sh; serve playwright)
// Sulla pagina vera: gli archi non toccano le note a tre zoom (si contano i pixel),
// poi S, clic, Backspace, Esc, menu, trascinamento e copia con mouse e tasti veri di Chromium.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const radice = resolve(import.meta.dirname, '../..'), web = join(radice, 'uscita/legature'), foto = join(radice, 'uscita/immagini');
const TIPI = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const server = createServer(async (q, r) => {
  try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), b = await readFile(join(web, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'text/html' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((f) => server.once('listening', f)); await mkdir(foto, { recursive: true });
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1200, height: 1500 }, deviceScaleFactor: 2 });
let fatte = 0, guaste = 0, errori = [];
const vero = (v, nome, x = '') => { fatte++; if (!v) guaste++; console.log(v ? 'ok    ' : 'ERRORE', nome, v ? '' : x); };
p.on('pageerror', (e) => errori.push(e.stack));
await p.addInitScript(() => Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }));
await p.goto(`http://localhost:${server.address().port}/`); await p.waitForFunction(() => window.legaturePronte, null, { timeout: 12000 });
const attimo = () => p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(f, 30)))));

// ---- Pixel: tutto ciò che bach disegna di nero, tolti rigo, stanghette, numeri di misura e linee di durata.
await p.evaluate(() => {
  let seme = 7; const caso = (n) => { seme = (seme * 1103515245 + 12345) % 2147483648; return Math.floor(seme / 65536) % n; };
  window.brano = (tipo) => {
    let a = 6600; const passo = () => { a = Math.max(5300, Math.min(8400, a + (caso(17) - 8) * 100)); return a; };
    const note = (x) => { const n = [passo()]; if (caso(4) === 0) n.push(n[0] + 300 + 100 * caso(9)); return n.map((c) => `[ ${c}. ${x} ]`).join(' '); };
    if (tipo === 'roll') return `roll [ ${Array.from({ length: 24 }, (_, i) => `[ ${i * 250}. ${note('200. 100')} ]`).join(' ')} ]`;
    return `score [ ${Array.from({ length: 6 }, () => `[ [ [ 4 4 ] ] ${Array.from({ length: 4 }, () => (caso(2) ? `[ 1/8 ${note(100)} ] [ 1/8 ${note(100)} ]` : `[ 1/4 ${note(100)} ]`)).join(' ')} ]`).join(' ')} ]`;
  };
  // Nello score: voce, misura e posto; ogni misura è lunga 4 quarti a 60, cioè 4000 ms.
  window.numeri = (q) => { let m = -1, n = 0; return q.map((a) => { const k = Math.floor((a.onset + 1) / 4000); if (k !== m) { m = k; n = 0; } return `1 ${k + 1} ${++n}`; }); };
  window.sovrapposti = (tipo) => {
    const l = livelli[tipo].foglio, b = riquadri[tipo].tela, prendi = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, B = prendi(b), A = prendi(l); let n = 0, arco = 0;
    if (l.width !== b.width) throw new Error('misure diverse');
    for (let i = 0; i < A.length; i += 4) if (A[i + 3] > 128) { arco++; if (B[i + 3] > 128 && B[i] + B[i + 1] + B[i + 2] < 300) n++; } return [n, arco];
  };
});
// Il primo zoom è il più piccolo in cui le note non si coprono fra loro. Sotto (roll 40, score 45) anche
// teste e alterazioni si sovrappongono, e lì qualche arco sfiora ancora l'alterazione di una nota vicina.
const ZOOM = { roll: [[65, 90], [100, 100], [250, 160]], score: [[70, 45], [100, 70], [180, 100]] };
const PARTE = process.argv[2] ?? '';   // «pixel» o «gesti»: solo quella parte
if (PARTE !== 'gesti') for (const tipo of ['roll', 'score']) {
  await p.evaluate((t) => { for (const a of ['staffcolor', 'mainstaffcolor', 'auxstaffcolor', 'keysigcolor']) try { motore.invia(riquadri[t].oggetto, 0, `${a} 0 0 0 0`); } catch {} motore.invia(riquadri[t].oggetto, 0, 'showdurations 0'); motore.invia(riquadri[t].oggetto, 0, 'showmeasurenumbers 0'); if (t === 'score') motore.invia(riquadri[t].oggetto, 0, 'showbarlines 0'); }, tipo);
  for (const [i, [z, v]] of ZOOM[tipo].entries()) for (const lato of ['auto', 'above', 'below']) {
    let peggio = 0, archi = 0, dove = null;
    for (let k = 0; k < 8; k++) {
      await p.evaluate(([t, z, v, lato]) => {
        const o = riquadri[t].oggetto, l = legature[t], di = (m) => motore.invia(o, 0, m); di('clear'); di(brano(t)); di(`zoom ${z}`); di(`vzoom ${v}`); motore.avanza(0); motore.disegna(o);
        l.aggiorna(); const q = l.accordi, posti = t === 'roll' ? q.map((_, i) => `1 ${i + 1}`) : numeri(q), salti = [2, 5, 3, 8, 6]; let da = 0;
        for (const s of salti) { if (da + s >= q.length) break; di('clearselection'); for (const x of [da, da + s]) di(`sel chord ${posti[x]}`); l.comanda(); da += s; }
        di('clearselection'); if (lato !== 'auto') for (const x of l.archi) l.lato(x.id, lato); di('setcursor 0'); motore.avanza(0); riquadri[t].chiedi();
      }, [tipo, z, v, lato]);
      await attimo(); const [n, a] = await p.evaluate((t) => sovrapposti(t), tipo); archi += a; if (n > peggio) { peggio = n; dove = k; await p.locator(`#${tipo}`).screenshot({ path: join(foto, `legature-tocca-${tipo}-${i}-${lato}.png`) }); }
      if (k === 0) await p.locator(`#${tipo}`).screenshot({ path: join(foto, `legature-${tipo}-${i}-${lato}.png`) });
    }
    vero(peggio === 0 && archi > 500, `${tipo}, zoom ${z}, lato ${lato}: gli archi non toccano teste, gambi e alterazioni`, `${peggio} pixel comuni, brano ${dove}, pixel d'arco ${archi}`);
  }
}

// ---- Gesti: tasti e mouse veri. Il brano è fisso, gli archi si leggono come posti nella voce.
const dato = { roll: `roll [ ${[6000, 6400, 6700, 7200, 6900, 6500].map((c, i) => `[ ${i * 1000}. [ ${c}. 500. 100 ] ]`).join(' ')} ]`, score: 'score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 6400. 100 ] ] [ 1/4 [ 6700. 100 ] ] [ 1/4 [ 7200. 100 ] ] ] [ [ [ 4 4 ] ] [ 1/2 [ 6900. 100 ] ] [ 1/2 [ 6500. 100 ] ] ] ]' };
const nomi = { roll: (n) => `1 ${n}`, score: (n) => (n < 5 ? `1 1 ${n}` : `1 2 ${n - 4}`) };
const stato = (t) => p.evaluate((t) => { const l = legature[t]; l.aggiorna(); return l.archi.map((x) => `${x.inizio.posto + 1}-${x.fine.posto + 1}${x.lato ? ' ' + x.lato : ''}`).join(' '); }, t);
const invia = (t, m) => p.evaluate(([t, m]) => { const e = motore.invia(riquadri[t].oggetto, 0, m); motore.avanza(0); riquadri[t].chiedi(); if (e.esito) throw new Error(e.errore); }, [t, m]);
const corpo = (t) => p.evaluate((t) => motore.chiedi(riquadri[t].oggetto, 'dump body')[0][1], t);
const casa = async (t) => { const r = await p.locator(`#${t} canvas`).first().boundingBox(); return [r.x, r.y]; };
const testa = async (t, n) => { const [x, y] = await casa(t); const q = await p.evaluate(([t, n]) => { const a = legature[t].accordi[n - 1]; return motore.posizioni(riquadri[t].oggetto, a.id, a.id).accordi[0].note[0]; }, [t, n]); return [x + q[0], y + q[1]]; };
const mezzo = async (t, i = 0) => { const [x, y] = await casa(t), c = await p.evaluate(([t, i]) => archi[t].disegnati[i].curve[0].p, [t, i]); return [x + (c[0] + 3 * c[2] + 3 * c[4] + c[6]) / 8, y + (c[1] + 3 * c[3] + 3 * c[5] + c[7]) / 8]; };
const scegli = async (t, ...n) => { await p.mouse.click(...await testa(t, n[0])); await p.keyboard.down('Shift'); for (const k of n.slice(1)) await p.mouse.click(...await testa(t, k)); await p.keyboard.up('Shift'); };
const premi = async (...k) => { for (const x of k) await p.keyboard.press(x); await attimo(); };
const uguale = (a, b, nome) => vero(a === b, nome, `«${a}» invece di «${b}»`);
await p.reload(); await p.waitForFunction(() => window.legaturePronte, null, { timeout: 12000 });
if (PARTE !== 'pixel') for (const t of ['roll', 'score']) {
  const pulito = async () => { await premi('Escape', 'Escape'); await invia(t, 'clear'); await invia(t, dato[t]); await invia(t, 'clearselection'); await attimo(); };
  const pronto = async (a = 1, b = 4) => { await pulito(); await scegli(t, a, b); await premi('s'); };
  const e = (x) => `${t}: ${x}`;
  await pronto(); uguale(await stato(t), '1-4', e('due clic e S fanno un arco'));
  await premi('s'); uguale(await stato(t), '', e('S di nuovo lo toglie'));
  await premi('Meta+z'); uguale(await stato(t), '1-4', e('Cmd Z lo riporta')); await premi('Meta+z'); uguale(await stato(t), '', e('un altro Cmd Z toglie il primo S'));
  await pulito(); await p.mouse.click(...await testa(t, 2)); await premi('s'); uguale(await stato(t), '2-3', e('una nota sola: arco fino alla seguente'));
  await pulito(); await scegli(t, 1); const prima = await corpo(t); await p.keyboard.down('z'); await p.keyboard.press('s'); await p.keyboard.up('z'); await attimo();
  uguale(await stato(t), '', e('Z tenuta e S non fa archi')); vero(await corpo(t) !== prima && /stacc/.test(await corpo(t)), e('Z tenuta e S mette lo staccato di bach'), await corpo(t));
  await pronto(); await p.mouse.click(...await mezzo(t)); await attimo(); vero(await p.evaluate((t) => archi[t].scelto !== null, t), e('un clic sceglie l’arco'));
  const quante = await p.evaluate((t) => legature[t].accordi.length, t); await premi('Backspace');
  uguale(await stato(t), '', e('Backspace cancella l’arco scelto')); vero(await p.evaluate((t) => legature[t].accordi.length, t) === quante, e('e non le note'));
  await premi('Meta+z'); uguale(await stato(t), '1-4', e('Cmd Z lo riporta'));
  await p.mouse.click(...await mezzo(t)); await premi('Escape'); vero(await p.evaluate((t) => archi[t].scelto === null, t), e('Esc lascia l’arco'));
  for (const [voce, atteso] of [['Below', '1-4 below'], ['Above', '1-4 above'], ['Automatic side', '1-4']]) { await p.mouse.click(...await mezzo(t), { button: 'right' }); await p.getByText(voce, { exact: true }).last().click(); await attimo(); uguale(await stato(t), atteso, e(`menu ${voce}`)); }
  await p.mouse.click(...await mezzo(t), { button: 'right' }); await p.getByText('Delete slur', { exact: true }).click(); await attimo(); uguale(await stato(t), '', e('menu Delete slur'));
  // Muovere un estremo con il mouse: l'arco lo segue, e Cmd Z lo rimette a posto.
  await pronto(); await premi('Escape'); const A = await testa(t, 4), P0 = await p.evaluate((t) => archi[t].disegnati[0].curve[0].p.join(), t);
  await p.mouse.move(...A); await p.mouse.down(); await p.mouse.move(A[0], A[1] + 6, { steps: 4 }); await p.mouse.move(A[0], A[1] + 14, { steps: 4 }); await p.mouse.up(); await attimo();
  vero(await stato(t) === '1-4' && await p.evaluate((t) => archi[t].disegnati[0].curve[0].p.join(), t) !== P0, e('l’arco segue la nota trascinata')); await premi('Meta+z');
  uguale(await p.evaluate((t) => archi[t].disegnati[0].curve[0].p.join(), t), P0, e('Cmd Z rimette nota e arco dov’erano'));
  if (t === 'roll') {   // Z e trascinamento copiano le note scelte, come Option in bach
    await pronto(1, 2); const B = await testa(t, 2); await p.keyboard.down('z'); await p.mouse.move(...B); await p.mouse.down(); await p.mouse.move(B[0], B[1] - 20, { steps: 6 }); await p.mouse.up(); await p.keyboard.up('z'); await attimo();
    const n = await p.evaluate((t) => [legature[t].accordi.length, legature[t].archi.length, new Set(legature[t].archi.map((x) => x.id)).size].join(), t); uguale(n, '8,2,2', e('copia con Z e trascinamento: due archi distinti'));
  }
  // Maniglie: trascinare un estremo e lasciarlo vicino a una nota.
  const capoArco = async (i, fine) => { const [x, y] = await casa(t), c = await p.evaluate(([t, i]) => archi[t].disegnati[i].curve[0].p, [t, i]); return fine ? [x + c[6], y + c[7]] : [x + c[0], y + c[1]]; };
  const tira = async (da, a) => { await p.mouse.move(...da); await p.mouse.down(); await p.mouse.move(a[0], a[1], { steps: 6 }); await p.mouse.up(); await attimo(); };
  const vicino = async (n) => { const [x, y] = await testa(t, n); return [x + 7, y - 25]; };   // non proprio sulla nota
  await pronto(1, 3); await p.mouse.click(...await mezzo(t)); await attimo();
  await tira(await capoArco(0, true), await vicino(5)); uguale(await stato(t), '1-5', e('maniglia: la fine si aggancia alla nota più vicina'));
  vero(await p.evaluate((t) => archi[t].scelto !== null, t), e('maniglia: l’arco resta scelto'));
  await tira(await capoArco(0, false), await vicino(2)); uguale(await stato(t), '2-5', e('maniglia: si sposta anche l’inizio'));
  await premi('Meta+z'); uguale(await stato(t), '1-5', e('maniglia: un Cmd Z per ogni spostamento')); await premi('Meta+z'); uguale(await stato(t), '1-3', e('maniglia: secondo Cmd Z'));
  await p.mouse.click(...await mezzo(t)); await attimo(); await tira(await capoArco(0, false), await vicino(5)); uguale(await stato(t), '2-3', e('maniglia: l’inizio non scavalca la fine'));
  const q = await capoArco(0, true); await p.mouse.move(...q); await p.mouse.down(); await p.mouse.move(...await vicino(5), { steps: 6 }); await attimo();
  await p.locator(`#${t}`).screenshot({ path: join(foto, `legature-maniglia-${t}.png`) });
  await p.keyboard.press('Escape'); await p.mouse.up(); await attimo(); uguale(await stato(t), '2-3', e('maniglia: Esc annulla il trascinamento'));
  // Gli archi possono incrociarsi; due sulle stesse note no.
  await pronto(1, 3); await scegli(t, 2, 4); await premi('s'); uguale(await stato(t), '1-3 2-4', e('S aggiunge un arco incrociato'));
  await p.mouse.click(...await mezzo(t, 1)); await attimo(); await tira(await capoArco(1, false), await vicino(1)); uguale(await stato(t), '1-3 1-4', e('maniglia: un estremo in comune va bene'));
  await p.mouse.click(...await mezzo(t, 1)); await attimo(); await tira(await capoArco(1, true), await vicino(3)); vero(!/1-3.*1-3/.test(await stato(t)), e('maniglia: mai due archi uguali'), await stato(t));
  // Fuori vista: scorrendo, l'arco resta dentro il riquadro e non copre la chiave.
  await pulito(); for (const n of [1, 6]) await invia(t, `sel chord ${nomi[t](n)}`); await p.locator(`#${t} canvas`).first().focus(); await premi('s'); uguale(await stato(t), '1-6', e('arco fino a una nota fuori vista')); await invia(t, 'zoom 200'); await invia(t, 'clearselection'); await attimo(); await invia(t, 'scroll horizontal 330'); await p.waitForTimeout(150); await attimo();
  const f = await p.evaluate((t) => { const c = livelli[t].foglio, l = legature[t], d = c.width / c.clientWidth, sx = motore.posizioni(riquadri[t].oggetto, l.archi[0].inizio.id, l.archi[0].fine.id).sinistra, D = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let min = 1e9, max = 0; for (let i = 3; i < D.length; i += 4) if (D[i] > 60) { const x = ((i - 3) / 4) % c.width / d; min = Math.min(min, x); max = Math.max(max, x); } return { sx, min, max, largo: c.clientWidth }; }, t);
  vero(f.min >= f.sx - 3 && f.min < f.sx + 3 && f.max > f.sx + 100, e('estremo sinistro fuori vista: l’arco esce dal bordo e non copre la chiave'), JSON.stringify(f));
  await p.locator(`#${t}`).screenshot({ path: join(foto, `legature-fuori-${t}.png`) });
}
// Uno slot dell'utente con la S vince sul tasto delle legature.
if (PARTE !== 'pixel') { await invia('roll', 'zoom 100'); await invia('roll', 'clear'); await invia('roll', dato.roll); await attimo(); await invia('roll', '[slotinfo [5 [name mio] [type float] [key s]]]'); await p.mouse.click(...await testa('roll', 1)); await premi('s'); uguale(await stato('roll'), '', 'roll: uno slot dell’utente con il tasto S vince'); }
console.log(`${fatte} prove, ${guaste} fallite`, errori.join('\n')); await browser.close(); server.close(); process.exit(guaste || errori.length ? 1 : 0);
