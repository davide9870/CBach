// Prova i pannelli nella pagina vera, in Chromium, con bach in WebAssembly.
// Uso: bash compila/web.sh && node prove/pannelli.mjs [cartella per le immagini]
// Serve Playwright. Ogni attributo si cambia dal suo controllo, come farebbe una
// persona, e poi il valore si chiede a bach.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const radice = path.resolve(import.meta.dirname, '..'), immagini = process.argv[2];
const chiedi = createRequire(import.meta.url);
let playwright; try { playwright = chiedi('playwright'); } catch { playwright = chiedi(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); }

const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer(async (q, r) => {
  const f = path.join(radice, 'uscita/web', path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  try { const d = await readFile(f); r.writeHead(200, { 'content-type': tipi[path.extname(f)] || 'application/octet-stream' }); r.end(d); }
  catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));

let riuscite = 0, fallite = 0;
const prova = (nome, ok, dettaglio = '') => { ok ? riuscite++ : fallite++; console.log(`${ok ? 'ok    ' : 'FALLITA'} ${nome}`); if (!ok && dettaglio !== '') console.log('        ' + (typeof dettaglio === 'string' ? dettaglio : JSON.stringify(dettaglio, null, 1))); };

const browser = await playwright.chromium.launch(), guai = [];
// Roll e score in due pagine, insieme.
await Promise.all(['roll', 'score'].map(async (tipo) => {
const pagina = await browser.newPage({ viewport: { width: 1360, height: 720 } });
pagina.on('pageerror', (e) => guai.push(String(e))); pagina.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) guai.push(`${r.status()} ${r.url()}`); });
await pagina.addInitScript(() => { window.CBACH_INTERFACCIA = true; });
await pagina.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await pagina.waitForFunction(() => window.pannelli?.score || /Could not/.test(document.getElementById('status').textContent));
await pagina.evaluate(() => { window.prova = { motore }; for (const t of ['roll', 'score']) { prova[t] = { oggetto: riquadri[t].oggetto, pannelli: pannelli[t] }; pannelli[t].apri('object'); } });
const foto = async (nome) => { if (immagini) { await mkdir(immagini, { recursive: true }); await pagina.screenshot({ path: path.join(immagini, nome + '.png') }); } };

// Valori per gli attributi che vogliono una forma precisa; gli altri si ricavano dal tipo.
const VALORI = { dumpplaycmd: 'v', pitcheditrange: '6000 7200', defaultnoteslots: '[ 5 42 ]', maxundosteps: '20', clefs: 'F', keys: 'DM', enharmonictable: 'default',
  voicenames: '"Violin I"', stafflines: '4', vzoom: '80', slotwinalpha: '50', numparts: '1', preventedit: 'onset', automessage: 'dump',  spacingproportionality: '0.25', voicespacing: '3. 20.' };

  // La pagina mostra inspector o console: qui si tengono aperti tutti e due, del riquadro in prova.
  await pagina.addStyleTag({ content: `.fianco { height: 1300px !important; max-height: none !important } .fianco .lato[data-tipo=${tipo}][hidden], .fianco .console[hidden] { display: flex !important } .fianco .sotto[data-tipo=${tipo}][hidden] { display: block !important }` });
  const C = pagina.locator('.console'), S = pagina.locator(`.fianco [data-tipo=${tipo}]`), leggi = (n) => pagina.evaluate(([t, n]) => prova.motore.leggi(prova[t].oggetto, n), [tipo, n]);
  const uguali = (a, b) => { const p = (s) => s.split(/\s+/).map((x) => (x !== '' && !isNaN(x) ? Number(x) : x)); const [x, y] = [p(a), p(b)]; return x.length === y.length && x.every((v, i) => typeof v === 'number' && typeof y[i] === 'number' ? Math.abs(v - y[i]) < 1e-5 : v === y[i]); };
  await S.first().scrollIntoViewIfNeeded();
  const attributi = (await pagina.evaluate((t) => prova.motore.attributi(prova[t].oggetto), tipo)).filter((a) => a.categoria && !a.alias_di);
  await S.getByLabel('Category').selectOption('');
  prova(`${tipo}: ${attributi.length} attributi nel pannello`, await S.locator('.bp-riga:not(.cbach-riga)').count() === attributi.length);
  await foto(`${tipo}-inspector`);

  // ---- ogni attributo, dal suo controllo
  const male = [], scritti = [], strani = [], inizio = {};
  for (const a of attributi) inizio[a.nome] = await leggi(a.nome);
  for (const a of attributi) {
    // Cambiare le voci cambia anche altri attributi: si prova a parte.
    if (a.nome === 'numvoices') continue;
    const riga = S.locator(`[data-attributo="${a.nome}"]`); await riga.scrollIntoViewIfNeeded();
    const prima = await leggi(a.nome); let atteso, mostrato;
    if (a.stile === 'onoff') {
      const c = riga.locator('input'); await c.click(); atteso = prima === '1' ? '0' : '1'; mostrato = (await c.isChecked()) ? '1' : '0';
    } else if (a.stile === 'rgba') {
      await riga.locator('input[type=color]').fill('#336699'); await riga.locator('.bp-opaco').fill('40'); await riga.locator('.bp-opaco').press('Tab');
      atteso = '0.2 0.4 0.6 0.4'; mostrato = (await riga.locator('input[type=color]').inputValue()) === '#336699' && (await riga.locator('.bp-opaco').inputValue()) === '40' ? atteso : 'altro';
    } else if (a.scelte) {
      const c = riga.locator('select'); const nomi = a.stile !== 'enumindex', i = nomi ? a.scelte.indexOf(prima.replaceAll('"', '')) : Number(prima);
      const nuovo = (i + 1) % a.scelte.length; await c.selectOption(nomi ? a.scelte[nuovo] : String(nuovo)); mostrato = await c.inputValue();
      const comeBach = (t) => (/\s/.test(t) ? `"${t}"` : t); atteso = comeBach(nomi ? a.scelte[nuovo] : String(nuovo)); mostrato = comeBach(mostrato);
    } else {
      const numerico = !['symbol', 'atom'].includes(a.tipo), simbolo = a.tipo === 'symbol' && a.quanti === 1;
      const scrivi = a.nome === 'out' ? prima.replace('n', 'm') : VALORI[a.nome] ?? (a.stile === 'font' ? 'Two Words' : simbolo ? 'some text' : numerico ? (prima || '3').split(' ').map((x) => Number(x) + 1).join(' ') : a.nome === 'loop' ? (tipo === 'roll' ? '100. 900.' : '[ 1 1 1/4 ] [ 1 1 1/2 ]') : 'x');
      const c = riga.locator('input'); await c.fill(scrivi); await c.press('Enter');
      atteso = simbolo && /\s/.test(scrivi) ? `"${scrivi}"` : scrivi; mostrato = await c.inputValue(); if (simbolo && /\s/.test(mostrato)) mostrato = `"${mostrato}"`;
    }
    const dopo = await leggi(a.nome), nota = await riga.locator('.bp-nota').textContent();
    if (dopo === prima && !uguali(atteso, prima)) male.push([a.nome, `resta ${prima}, atteso ${atteso}`, nota]);
    else if (!uguali(dopo, atteso)) strani.push([a.nome, `scritto ${atteso}, bach dà ${dopo}`, nota]);
    else if (!uguali(mostrato, dopo)) male.push([a.nome, `bach dà ${dopo}, il pannello mostra ${mostrato}`]);
    else scritti.push(a.nome);
  }
  prova(`${tipo}: ${scritti.length} attributi cambiati dal pannello e riletti uguali da bach`, !male.length && !strani.length && scritti.length > attributi.length - 8, { male, strani });
  await foto(`${tipo}-cambiati`);

  // ---- ripristino
  await S.getByRole('button', { name: 'Reset to defaults' }).click();
  const resto = []; for (const a of attributi) { const v = await leggi(a.nome); if (!uguali(v, inizio[a.nome])) resto.push(a.nome); }
  prova(`${tipo}: «Reset to defaults» rimette tutto, tranne ciò che è salvato con la musica`,
    resto.every((n) => ['clefs', 'keys', 'voicenames', 'stafflines', 'midichannels', 'numparts', 'voicespacing', 'hidevoices', 'loop'].includes(n)) && (await S.locator('.bp-piede').first().textContent()).startsWith('No values changed'), [resto, await S.locator('.bp-piede').first().textContent()]);

  // ---- il ripristino non tocca la musica
  const musica = tipo === 'roll' ? 'roll [ clefs G F ] [ keys DM DM ] [ voicenames Violin Cello ] [ [ 0. [ 6000. 500. 100 0 ] 0 ] 0 ] [ [ 0. [ 4800. 500. 100 0 ] 0 ] 0 ]'
    : 'score [ clefs G F ] [ keys DM DM ] [ voicenames Violin Cello ] [ [ [ [ 4 4 ] ] [ 1 [ 6000. 100 ] ] ] ] [ [ [ [ 4 4 ] ] [ 1 [ 4800. 100 ] ] ] ]';
  const campo = S.getByLabel(`Message to ${tipo}`), registro = C.getByRole('log'), ultima = () => registro.locator('.bp-risposta').first();
  const manda = async (t) => { await campo.fill(t); await campo.press('Enter'); return ultima().evaluate((e) => ({ messaggio: e.querySelector('strong')?.textContent, righe: [...e.querySelectorAll('p')].map((p) => p.textContent), errore: !!e.querySelector('.bp-errore'), avviso: !!e.querySelector('.bp-avviso') })); };
  const dump = () => pagina.evaluate((t) => { let x = ''; const f = prova.motore.su('uscita', (o, n, s) => { if (!n) x = s; }); prova.motore.invia(prova[t].oggetto, 0, 'dump'); f(); return x; }, tipo);
  await manda(musica); await manda('zoom 150'); const prima = await dump();
  await S.getByRole('button', { name: 'Reset to defaults' }).click();
  prova(`${tipo}: il ripristino lascia voci, chiavi, nomi e note`, await dump() === prima && await leggi('zoom') === '100.', [await leggi('clefs'), await leggi('zoom')]);

  // ---- le voci: cambiano anche gli attributi che hanno un valore per voce
  const voci3 = S.locator('[data-attributo="numvoices"] input'); await voci3.fill('3'); await voci3.press('Enter');
  prova(`${tipo}: numvoices si cambia dal pannello, e le chiavi mostrate seguono`, await leggi('numvoices') === '3' && await voci3.inputValue() === '3'
    && (await leggi('clefs')).split(' ').length === 3 && await S.locator('[data-attributo="clefs"] input').inputValue() === await leggi('clefs'), await leggi('clefs'));
  await manda(musica);

  // ---- riga dei messaggi
  const risposta = async (t, ok) => { const r = await manda(t); prova(`${tipo}: «${t}» → ${r.righe[0]?.slice(0, 90)}`, r.messaggio === t && ok(r), r); return r; };
  await risposta('nonesiste 1', (r) => r.errore && r.righe.length === 1 && r.righe[0] === `bach.${tipo} doesn't understand “nonesiste”.`);
  await risposta('zoom pippo', (r) => r.errore && r.righe[0].includes('expects a number') );
  prova(`${tipo}: un valore sbagliato non cambia nulla`, await leggi('zoom') === '100.');
  await risposta('zoom 130', (r) => !r.errore && r.righe[0].startsWith('zoom is now 130'));
  await risposta('zoom', (r) => !r.errore && r.righe[0].startsWith('zoom is 130'));
  await risposta('bgcolor 1 0', (r) => r.errore && r.righe[0].includes('four numbers'));
  await risposta('slotwinalpha 900', (r) => !/is now 900/.test(r.righe[0]));
  await risposta('addmarker', (r) => r.avviso && /expects: position/.test(r.righe[0]));
  await risposta('addmarker [2', (r) => r.errore && r.righe.length === 1 && /bracket/.test(r.righe[0]));
  await risposta('addmarker 2000 A', (r) => !r.errore && !r.avviso);
  prova(`${tipo}: il marker c'è`, /2000\. A/.test(await dump()));
  await risposta('getzoom', (r) => /^Outlet \d: zoom 130\./.test(r.righe[0]));
  prova(`${tipo}: ogni voce ha data e ora`, /^\d\d\/\d\d\/\d{4}, \d\d:\d\d:\d\d$/.test(await ultima().locator('time').textContent()), await ultima().locator('time').textContent());
  await risposta('zoom 100, vzoom 90', (r) => !r.errore);
  prova(`${tipo}: due messaggi divisi da una virgola`, await leggi('zoom') === '100.' && await leggi('vzoom') === '90.', [await leggi('zoom'), await leggi('vzoom')]);
  await risposta('<b>x</b>', (r) => r.errore && r.righe[0].includes('<b>x</b>'));
  await risposta('dump', (r) => r.righe.some((x) => x.startsWith('Outlet 1: ' + tipo)));
  await ultima().getByRole('button', { name: /Show all/ }).first().click();
  prova(`${tipo}: «Show all» mostra la risposta intera`, (await ultima().locator('p').allTextContents()).some((t) => t.length > 3000));
  // console: 3 righe, Copy, Clear
  const alte = () => ultima().locator('.bp-corpo').evaluate((e) => Math.round(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight))), tasto = (n) => ultima().getByRole('button', { name: n, exact: true });
  const aperta = await alte(); await tasto('Show less').click();
  prova(`${tipo}: chiuso occupa 3 righe`, aperta > 3 && await alte() === 3, [aperta, await alte()]);
  // Le due pagine hanno gli stessi appunti: si guarda che cosa ci va, non che cosa c'è.
  const copiato = async (rifiuta) => {
    await pagina.evaluate((rifiuta) => {
      const vero = Clipboard.prototype.writeText; prova.copiato = null;
      navigator.clipboard.writeText = (t) => { if (rifiuta) return Promise.reject(new Error('vietato')); prova.copiato = t; return vero.call(navigator.clipboard, t); };
      document.addEventListener('copy', () => { prova.copiato = document.activeElement.value; }, { once: true, capture: true });
    }, rifiuta);
    await tasto('Copy').click(); await tasto('Copied').waitFor({ timeout: 3000 }); await tasto('Copy').waitFor({ timeout: 3000 });
    return pagina.evaluate(() => prova.copiato);
  };
  const intero = await copiato(false);
  prova(`${tipo}: «Copy» di dump dà solo l'llll che legge Max, intero anche da chiuso`, intero.startsWith(tipo + ' [') && !intero.includes('Outlet') && intero.length > 3000 && !intero.includes('…'), intero.slice(0, 200));
  prova(`${tipo}: «Copy» funziona anche se il browser rifiuta gli appunti`, await copiato(true) === intero);
  await foto(`${tipo}-console`);
  await risposta('nonesiste ' + 'parola '.repeat(150).trim(), (r) => r.errore);
  prova(`${tipo}: un messaggio lungo non nasconde l'errore`, await alte() <= 3 && await ultima().locator('p').evaluate((e) => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return a.bottom <= b.bottom + 1; }) && await tasto('Show all').isVisible());
  await risposta('zoom 100', (r) => !r.errore);
  prova(`${tipo}: un messaggio corto non ha «Show all»`, !await tasto('Show all').isVisible() && await tasto('Copy').isVisible());
  await C.getByRole('button', { name: 'Clear', exact: true }).click();
  prova(`${tipo}: «Clear» svuota la console`, await registro.locator('.bp-risposta').count() === 0 && (await registro.textContent()) === 'Replies appear here.' && await C.getByRole('button', { name: 'Clear', exact: true }).isDisabled());
  await risposta('zoom 100', (r) => !r.errore);
  // un cambio fatto altrove arriva al pannello
  await S.getByRole('tab', { name: 'Reference' }).click();
  await S.getByRole('tab', { name: tipo === 'roll' ? 'Roll' : 'Score' }).click();
  await pagina.evaluate((t) => prova.motore.cambia(prova[t].oggetto, 'tonedivision', '8'), tipo); await pagina.waitForTimeout(60);
  prova(`${tipo}: un cambio fatto fuori dal pannello si vede`, await S.locator('[data-attributo="tonedivision"] input').inputValue() === '8');

  // uno stesso errore a ogni ridisegno sta su una riga sola
  await registro.evaluate((e) => { e.dataset.righe = e.childElementCount; });
  await pagina.evaluate((t) => { for (let i = 0; i < 5; i++) prova.motore.invia(prova[t].oggetto, 0, 'nonesiste'); }, tipo);
  prova(`${tipo}: un errore ripetuto sta su una riga, con il conto`, await registro.evaluate((e) => e.childElementCount - e.dataset.righe) === 1 && (await ultima().textContent()).includes('(5 times)'), await ultima().textContent());

  // ---- riferimento
  await S.locator('[data-attributo="tonedivision"] .bp-aiuto').click();
  const voce = S.getByRole('tabpanel', { name: 'Reference' });
  prova(`${tipo}: «?» apre la voce giusta, con il valore attuale`, await voce.locator('h2').textContent() === 'tonedivision' && (await voce.locator('dl').textContent()).includes('Current value8'), await voce.textContent());
  await foto(`${tipo}-voce`);
  await voce.getByRole('button', { name: 'Edit in inspector' }).click();
  prova(`${tipo}: «Edit in inspector» porta all'attributo`, await S.locator('.bp-riga:not(.cbach-riga):visible').count() >= 1 && await S.locator('[data-attributo="tonedivision"]').isVisible());
  await S.getByRole('tab', { name: 'Reference' }).click(); await voce.getByRole('button', { name: '‹ List' }).click(); await voce.getByRole('button', { name: /^Messages/ }).click();
  await foto(`${tipo}-riferimento`);
  const voci = await voce.locator('.bp-voce strong').allTextContents(), vuote = [];
  for (const n of voci) {
    const r = await pagina.evaluate(([t, n]) => { const L = document.querySelector(`.fianco .lato[data-tipo=${t}]`); prova[t].pannelli.apri('reference', n); return { h: L.querySelector('h2').textContent, testo: L.querySelector('.bp-testo p')?.textContent || '', sunto: L.querySelector('.bp-titolo p').textContent }; }, [tipo, n]);
    if (r.h !== n || (!r.testo && !/^Not described/.test(r.sunto))) vuote.push(n);
  }
  prova(`${tipo}: si aprono tutte le ${voci.length} voci dei messaggi, comprese mouse e tastiera`, !vuote.length && voci.includes('(mouse)') && voci.includes('(keyboard)'), vuote);
  await pagina.evaluate((t) => prova[t].pannelli.apri('reference', 'addmarker'), tipo); await foto(`${tipo}-addmarker`);
  await voce.getByRole('button', { name: 'Use in message' }).click();
  prova(`${tipo}: «Use in message» scrive il nome e porta lì il cursore`, await campo.inputValue() === 'addmarker ' && await campo.evaluate((e) => e === document.activeElement));
  await voce.getByRole('button', { name: '‹ List' }).click(); await voce.getByLabel('Search the reference').fill('marker');
  prova(`${tipo}: la ricerca trova i messaggi sui marker`, (await voce.locator('.bp-voce strong').allTextContents()).includes('addmarker') && await voce.locator('.bp-voce').count() < 20);
  // ---- schede con la tastiera, e contatto con il Filo 2B
  await S.getByRole('tab', { name: 'Reference' }).focus(); await pagina.keyboard.press('ArrowRight');
  prova(`${tipo}: le frecce cambiano scheda`, await S.getByRole('tab', { name: 'Selection' }).getAttribute('aria-selected') === 'true');
  prova(`${tipo}: apri('selection') mostra l'elemento del Filo 2B`, await pagina.evaluate((t) => { const p = prova[t].pannelli; p.apri('object'); p.selezione.textContent = 'x'; p.apri('selection'); return p.selezione.offsetParent !== null; }, tipo));
}));
prova('nessun errore nella pagina', !guai.length, guai);
console.log(`${riuscite} prove riuscite, ${fallite} fallite`);
await browser.close(); server.close(); process.exit(fallite ? 1 : 0);
