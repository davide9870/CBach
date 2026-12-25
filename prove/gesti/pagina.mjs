// Uso: node prove/gesti/pagina.mjs [-v]     (dopo compila/web.sh; serve playwright)
// Mouse e tasti veri di Chromium sulla pagina di uscita/web: controlla la traduzione
// di web/interazione.js. Che cosa fa bach con ogni tasto lo provano i copioni .txt.
// Con PIATTAFORMA=MacIntel (il valore normale qui) Cmd è Meta, come su un Mac.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const radice = resolve(import.meta.dirname, '../..'), web = join(radice, 'uscita/web'), foto = join(radice, 'uscita/immagini');
const TIPI = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png' };
const server = createServer(async (q, r) => {
  try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const b = await readFile(join(web, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'text/html' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((f) => server.once('listening', f)); await mkdir(foto, { recursive: true });
const browser = await chromium.launch(); let righe = 0, guasti = 0, errori = [];
const piattaforma = process.env.PIATTAFORMA ?? 'MacIntel';
const p = await browser.newPage({ viewport: { width: 1100, height: 1300 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => errori.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); if (process.argv[2]) console.log('  ', m.text()); });
await p.addInitScript((v) => Object.defineProperty(navigator, 'platform', { get: () => v }), piattaforma);
await p.goto(`http://localhost:${server.address().port}/`);
await p.waitForFunction(() => window.riquadri?.score || /Could not/.test(document.getElementById('status').textContent));
await p.waitForTimeout(300);
await p.evaluate(() => {
  window.ultimi = []; addEventListener('keydown', (e) => ultimi.push([e.key, e.defaultPrevented]));
  window.invia = (t, m) => { motore.disegna(riquadri[t].oggetto); motore.avanza(0); const u = [], s = motore.su('uscita', (o, n, x) => u.push(x)); const e = motore.invia(riquadri[t].oggetto, 0, m); motore.avanza(0); motore.disegna(riquadri[t].oggetto); s(); if (e.esito) throw new Error(e.errore); return u.join('\n'); };
});
const invia = (t, m) => p.evaluate(([t, m]) => invia(t, m), [t, m]);
const testo = (t) => invia(t, 'dump body');
const ROLL = '[ [0 [6000 500 100]] [1000 [6400 500 100]] [2000 [6700 500 100] [7000 500 100]] ]';
const SCORE = '[ [ [[4 4]] [1/4 [6000 100]] [1/4 [6400 100]] [1/2 [6700 100] [7000 100]] ] [ [[4 4]] [1/1 [6900 100]] ] ]';
// Punto della pagina di una testa: voce, accordo, nota (nello score voce, misura, accordo, nota).
async function testa(t, ...n) {
  const s = await invia(t, 'dumpnotepixelpos'), j = JSON.parse(s.split('\n').find((r) => r.startsWith('notepixelpos')).slice(12).trim().replace(/\]\s+(?=\[)/g, '],').replace(/([\d.])\s+(?=[\d.\[-])/g, '$1,').replace(/\]\s+(?=[\d-])/g, '],').replace(/(\d)\.(?=[,\s\]])/g, '$1').replace(/^/, '[').replace(/$/, ']'));
  const q = await p.locator(`#${t} canvas[role=application]`).boundingBox(); let c = j; for (const i of n.slice(0, -1)) c = c[i - 1];
  return [q.x + c[0], q.y + c[2][n.at(-1) - 1]];
}
async function prova(nome, f) {
  righe++; errori = [];
  try { for (const [t, m] of [['roll', ROLL], ['score', SCORE]]) await invia(t, m); await f(); if (errori.length) throw new Error(errori.join('\n')); console.log('ok    ', nome); }
  catch (e) { guasti++; console.log('ERRORE', nome, '\n   ', e.message.slice(0, 600)); }
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
}
const ha = async (t, x) => { const s = await testo(t); if (!s.includes(x)) throw new Error(`manca ${x}\n    ${s}`); };
const vero = (v, x) => { if (!v) throw new Error(x); };
const clicca = async (t, n, o) => p.mouse.click(...await testa(t, ...n), o);
const premi = async (...k) => { for (const x of k) await p.keyboard.press(x); };

await prova('clic su una nota, frecce', async () => { await clicca('roll', [1, 1, 1]); await premi('ArrowUp', 'Shift+ArrowUp'); await ha('roll', '[ 0. [ 7300.'); });
await prova('trascina una testa', async () => { const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 15, y); await p.mouse.move(x + 30, y); await p.mouse.up(); vero(!(await testo('roll')).includes('[ 0. [ 6000.'), 'la nota è ferma'); });
await prova('Cmd clic: aggiungi una nota', async () => { await p.keyboard.down('Meta'); const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.click(x + 500, y - 10); await p.keyboard.up('Meta'); vero((await testo('roll')).split(' 0 ] 0 ]').length === 5, await testo('roll')); });
await prova('Ctrl clic sul rigo: inserimento lineare, senza menu', async () => { const [x, y] = await testa('roll', 1, 1, 1); await p.keyboard.down('Control'); await p.mouse.click(x + 500, y - 22); await p.keyboard.up('Control'); await premi('a'); await ha('roll', '[ A'); vero(!await p.locator('[role=menu]').count(), 'menu aperto'); });
await prova('Ctrl clic come in Firefox su Mac: solo mousedown, senza pointerdown', async () => {
  const [x, y] = await testa('roll', 1, 1, 1);
  await p.evaluate(([x, y]) => { const t = riquadri.roll.tela, d = { bubbles: true, cancelable: true, clientX: x, clientY: y, ctrlKey: true };
    t.dispatchEvent(new PointerEvent('pointermove', { ...d, pointerId: 1, buttons: 1 })); t.dispatchEvent(new MouseEvent('mousedown', { ...d, button: 0, buttons: 1 }));
    t.dispatchEvent(new PointerEvent('pointerup', { ...d, pointerId: 1, button: 0 })); t.dispatchEvent(new MouseEvent('mouseup', { ...d, button: 0 })); }, [x + 500, y - 22]);
  await premi('a'); await ha('roll', '[ A'); vero(!await p.locator('[role=menu]').count(), 'menu aperto');
});
await prova('clic destro: menu, sottomenu, scelta', async () => {
  await clicca('roll', [1, 1, 1], { button: 'right' }); await p.getByRole('menuitem', { name: 'Copy', exact: false }).first().hover();
  vero(await p.locator('[role=menu]').count() === 2, 'manca il sottomenu'); await p.screenshot({ path: join(foto, 'menu.png') });
  await p.getByRole('menuitem', { name: 'Delete Selection', exact: true }).click(); vero(!(await testo('roll')).includes('6000.'), 'la nota c’è ancora'); vero(!await p.locator('[role=menu]').count(), 'menu aperto');
});
await prova('menu dalla tastiera, Esc lo chiude', async () => { await clicca('roll', [1, 1, 1], { button: 'right' }); await premi('ArrowDown', 'ArrowDown', 'Enter'); vero(!(await testo('roll')).includes('6000.'), 'la nota c’è ancora'); await clicca('roll', [1, 1, 1], { button: 'right' }); await premi('Escape'); vero(!await p.locator('[role=menu]').count(), 'menu aperto'); });
await prova('testo: Cmd Shift L, scrivi, Tab, Esc', async () => { await clicca('roll', [1, 1, 1]); await premi('Meta+Shift+l'); await p.keyboard.type('can'); await premi('Tab'); await p.keyboard.type('to'); await p.screenshot({ path: join(foto, 'testo.png') }); await premi('Escape'); await ha('roll', '[ 21 can ]'); await ha('roll', '[ 21 to ]'); await premi('ArrowUp'); });
await prova('testo: un clic fuori lo conferma', async () => { await clicca('score', [1, 1, 1, 1]); await premi('Meta+Shift+l'); await p.keyboard.type('la'); const q = await p.locator('#score canvas[role=application]').boundingBox(); await p.screenshot({ path: join(foto, 'testo2.png') }); await p.mouse.click(q.x + 800, q.y + 20); await ha('score', '[ 21 la ]'); await clicca('score', [1, 1, 2, 1]); await premi('Meta+Shift+l'); await p.keyboard.type('mi'); await p.mouse.click(q.x + 800, q.y - 15); await ha('score', '[ 21 mi ]'); await p.screenshot({ path: join(foto, 'testo3.png') }); vero(!await p.locator('.bach textarea, .bach input').count(), 'campo aperto'); });
await prova('dinamiche: Cmd Shift D', async () => { await clicca('roll', [1, 1, 1]); await premi('Meta+Shift+d'); await p.keyboard.type('p<'); await premi('Tab'); await p.keyboard.type('f'); await premi('Escape'); await ha('roll', 'p < ]'); });
await prova('Alt e lettera, anche quando il Mac dà un simbolo', async () => { await clicca('roll', [1, 1, 1]); await premi('Alt+s'); await ha('roll', '[ 22 stacc ]'); await p.evaluate(() => riquadri.roll.tela.dispatchEvent(new KeyboardEvent('keydown', { key: 'å', code: 'KeyA', altKey: true, bubbles: true, cancelable: true }))); await ha('roll', 'acc'); });
await prova('slot: 1 apre, doppio clic, Esc chiude', async () => { await clicca('roll', [1, 1, 1]); await premi('7'); await p.waitForTimeout(50); const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.dblclick(x + 14, y + 28); await p.waitForTimeout(50); if (!await p.locator('.bach textarea, .bach input').count()) { await p.screenshot({ path: join(foto, 'slot.png') }); throw new Error('nessun campo di testo'); } await p.keyboard.type('ciao'); await premi('Escape'); await ha('roll', '[ 7 ciao ]'); });
await prova('inspector: con Selection davanti si apre da sé e la tastiera resta alla notazione', async () => {
  const lato = p.locator('section:has(#score)'); await lato.getByRole('tab', { name: 'Selection' }).click(); await clicca('score', [1, 1, 1, 1]); await p.waitForTimeout(100);
  vero(await lato.locator('[role=tabpanel] canvas').isVisible(), 'inspector chiuso'); vero(await p.evaluate(() => document.activeElement === riquadri.score.tela), 'tastiera altrove');
});
await prova('inspector: Cmd I, doppio clic su un campo, Invio', async () => {
  await clicca('roll', [1, 1, 1]); await premi('Meta+i'); await p.waitForTimeout(100); const q = await p.locator('section:has(#roll) [role=tabpanel] canvas').boundingBox();
  await p.mouse.dblclick(q.x + 325, q.y + 97); await p.waitForTimeout(50); await p.keyboard.type('250'); await p.screenshot({ path: join(foto, 'inspector.png') }); await premi('Enter'); await ha('roll', '[ 250. [ 6000.');
});
await prova('cursore: cambia sopra una nota', async () => { const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.move(x + 500, y + 60); await p.mouse.move(x, y); const c = await p.evaluate(() => getComputedStyle(riquadri.roll.tela).cursor); vero(c.includes('cursor_note'), c); });
await prova('Cmd rotella: zoom', async () => { const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.click(x + 500, y + 60); const a = await invia('roll', 'getdomain'); await p.keyboard.down('Meta'); await p.mouse.wheel(0, -200); await p.keyboard.up('Meta'); await p.waitForTimeout(100); vero(a !== await invia('roll', 'getdomain'), a); });
await prova('rotella senza aver scelto il riquadro: scorre la notazione, e la pagina solo se quella non può', async () => {
  const pausa = () => p.waitForTimeout(260), alto = () => p.evaluate(() => scrollY), scorre = (t, v) => p.evaluate(([t, v]) => motore.scorre(riquadri[t].oggetto, v), [t, v]);
  await p.setViewportSize({ width: 1100, height: 900 });
  try {
    for (const t of ['roll', 'score']) {
      const com = await p.evaluate((t) => motore.leggi(riquadri[t].oggetto, 'vzoom'), t); await invia(t, 'vzoom 100'); await invia(t, 'zoom 400'); await p.evaluate((t) => { document.activeElement.blur(); document.getElementById(t).scrollIntoView(); }, t);
      const q = await p.locator(`#${t} canvas[role=application]`).boundingBox(); await p.mouse.move(q.x + 400, q.y + 60); await pausa();
      const a = await invia(t, 'getdomain'), y0 = await alto(); await p.mouse.wheel(200, 0); await pausa();
      vero(a !== await invia(t, 'getdomain'), t + ': in orizzontale è ferma'); vero(await alto() === y0, t + ': la pagina si è mossa');
      vero(!await scorre(t, 1) && !await scorre(t, -1), t + ': non deve poter scorrere'); await p.evaluate(() => scrollTo(0, 100)); await pausa();
      const y1 = await alto(); await p.mouse.wheel(0, 60); await pausa(); vero(await alto() !== y1, t + ': la pagina è ferma');
      await invia(t, 'vzoom 700'); await p.evaluate((t) => document.getElementById(t).scrollIntoView(), t); await pausa(); await invia(t, 'getdomain');
      vero(await scorre(t, 1), t + ': deve poter scendere'); const y2 = await alto(), prima = await p.evaluate((t) => riquadri[t].tela.toDataURL(), t);
      await p.mouse.wheel(0, 60); await pausa(); vero(prima !== await p.evaluate((t) => riquadri[t].tela.toDataURL(), t), t + ': in verticale è ferma'); vero(await alto() === y2, t + ': la pagina si è mossa in verticale');
      vero(await scorre(t, -1), t + ': deve poter risalire');
      for (let i = 0; i < 60 && await scorre(t, 1); i++) await p.mouse.wheel(0, 300);
      vero(!await scorre(t, 1), t + ': non arriva in fondo'); vero(await alto() === y2, t + ': la pagina è partita durante il gesto');
      vero(await p.evaluate((t) => document.activeElement === riquadri[t].tela, t), t + ': la tastiera non ha seguito il puntatore');
      await invia(t, `vzoom ${com}`); await invia(t, 'zoom 100');
    }
  } finally { await p.setViewportSize({ width: 1100, height: 1300 }); await p.evaluate(() => scrollTo(0, 0)); }
});
await prova('tastiera e mouse senza cliccare: basta il puntatore sopra', async () => {
  await p.evaluate(() => document.activeElement.blur());
  for (const [t, n] of [['roll', [1, 1, 1]], ['score', [1, 1, 1, 1]]]) {
    const [x, y] = await testa(t, ...n); await p.mouse.move(5, 5); await p.mouse.move(x + 300, y + 40);
    vero(await p.evaluate((t) => document.activeElement === riquadri[t].tela, t), t + ': niente tastiera');
    const a = await testo(t); await invia(t, 'sel all'); await premi('ArrowUp'); vero(a !== await testo(t), t + ': la freccia non arriva');
  }
  const campo = p.getByPlaceholder('addmarker 2000 A').first(); await campo.fill('ciao'); const [x, y] = await testa('roll', 1, 1, 1); await p.mouse.move(5, 5); await p.mouse.move(x + 300, y + 40);
  vero(await campo.evaluate((e) => e === document.activeElement), 'il campo con del testo ha perso la tastiera'); await campo.fill(''); await p.mouse.move(5, 5); await p.mouse.move(x + 300, y + 40);
  vero(await p.evaluate(() => document.activeElement === riquadri.roll.tela), 'il campo vuoto tiene la tastiera');
});
await prova('Cmd T, Cmd Shift T e le sostituzioni con Ctrl (score)', async () => {
  for (const k of ['Meta+t', 'Control+t']) { await invia('score', '[ [ [[4 4]] [1/2 [6000 100]] [1/2 [6000 100]] ] ]'); await clicca('score', [1, 1, 1, 1]); await premi(k); await ha('score', '[ 1 [ 6000. 100 0'); }
  for (const k of ['Meta+Shift+t', 'Control+Shift+t']) { await invia('score', SCORE); await invia('score', 'sel measure 1'); await p.evaluate(() => riquadri.score.tela.focus()); await premi(k); await ha('score', '] 8 ]'); }
});
await prova('Cmd 2 … 9 e Ctrl 2 … 9 dividono allo stesso modo (score)', async () => {
  const esiti = [];
  for (let n = 2; n <= 9; n++) { const v = []; for (const m of ['Meta', 'Control']) { await invia('score', '[ [ [[4 4]] [1/2 [6000 100]] [1/2 [6400 100]] ] ]'); await clicca('score', [1, 1, 1, 1]); await premi(`${m}+${n}`); v.push(await testo('score')); } vero(v[0] === v[1], `${n}: ${v}`); esiti.push(v[0]); }
  vero(new Set(esiti).size === 8, 'due divisioni uguali');
});
// Lo stesso gesto con Option e con Z tenuta premuta: bach deve dare lo stesso risultato, diverso da prima.
const stato = async (t) => [await testo(t), await invia(t, 'getdomain'), await invia(t, 'dump markers')].join('\n');
const vista = async (t) => { await invia(t, 'zoom 100'); await invia(t, t === 'roll' ? 'inscreenpos 0. 0' : 'inscreenpos 0. 1 0'); };
async function comeOption(t, preparazione, altri, gesto) {
  const v = [];
  for (const o of ['Alt', 'z']) {
    await vista(t); await invia(t, 'clearmarkers'); for (const m of [t === 'roll' ? ROLL : SCORE, ...preparazione]) await invia(t, m);
    await p.evaluate((t) => { document.activeElement?.blur(); riquadri[t].tela.focus(); }, t);
    if (!v.length) v.push(await stato(t));
    await p.keyboard.down(o); for (const k of altri) await p.keyboard.down(k);
    await gesto();
    for (const k of altri) await p.keyboard.up(k); await p.keyboard.up(o);
    v.push(await stato(t));
  }
  await vista(t);
  vero(v[0] !== v[1], `il gesto con Option non fa nulla\n${v[0]}`); vero(v[1] === v[2], `Option: ${v[1]}\n    Z: ${v[2]}`);
}
const trascina = async (x, y, dx, dy) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 4, y + dy / 4); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); };
const angolo = async (t) => { const q = await p.locator(`#${t} canvas[role=application]`).boundingBox(); return [q.x, q.y]; };
for (const [t, n] of [['roll', [1, 1, 1]], ['score', [1, 1, 1, 1]]]) {
  if (t === 'roll') {
    await prova('Z come Option, roll: copia in un nuovo accordo', () => comeOption(t, [], [], async () => trascina(...await testa(t, ...n), 60, -10)));
    await prova('Z come Option, roll: con Shift copia nello stesso accordo', () => comeOption(t, [], ['Shift'], async () => trascina(...await testa(t, ...n), 0, -12)));
  } else {
    await prova('Z come Option, score: copia nello stesso accordo', () => comeOption(t, [], [], async () => trascina(...await testa(t, ...n), 0, -12)));
    await prova('Z come Option, score: Cmd clic sul rigo, nuovo tempo', () => comeOption(t, [], ['Meta'], async () => { const [x, y] = await testa(t, ...n); await p.mouse.click(x + 10, y - 40); }));
  }
  await prova(`Z come Option, ${t}: nuovo punto sulla linea di durata`, () => comeOption(t, t === 'score' ? ['showdurations 1'] : [], [], async () => { const [x, y] = await testa(t, ...n); await p.mouse.click(x + 25, y); }));
  await prova(`Z come Option, ${t}: Shift clic, nuovo marker`, () => comeOption(t, [], ['Shift'], async () => { const [x, y] = await angolo(t); await p.mouse.click(x + 500, y + 30); }));
  await prova(`Z come Option, ${t}: Cmd trascina, zoom sulla zona`, () => comeOption(t, [], ['Meta'], async () => { const [x, y] = await angolo(t); await trascina(x + 100, y + 20, 200, 0); }));
}
await prova('Z come Option: articolazioni e altri tasti', async () => {
  await p.evaluate(() => { if (window.tasti) return; window.tasti = []; const f = motore.tasto; motore.tasto = (o, c, m, k) => { tasti.push(`${c} ${m}`); return f(o, c, m, k); }; });
  for (const [t, n] of [['roll', [1, 1, 1]], ['score', [1, 1, 1, 1]]])
    for (const k of ['s', 'a', 'w', 'j', 't', 'm', 'n', 'b', 'r', 'f', 'p', 'g', 'h', 'v', 'Shift+s', 'Shift+j', 'Shift+m', 'Shift+b', 'Shift+r', 'Shift+v', 'Control+Shift+r', 'Shift+Tab', '3', 'Backspace', 'ArrowLeft', 'ArrowRight', 'Control+ArrowRight']) {
      const v = [];
      for (const o of ['Alt', 'z']) {
        await invia(t, t === 'roll' ? ROLL : SCORE); await clicca(t, n); await p.keyboard.down(o); await p.evaluate(() => { tasti.length = 0; });
        await premi(k); await p.keyboard.up(o); v.push(await p.evaluate(() => tasti.join()) + '\n' + await testo(t)); await premi('Escape');
      }
      vero(v[0] === v[1] && !v[0].startsWith('\n'), `${t} ${k}\n${v.join('\n')}`);
    }
});
await prova('Z lasciata, con Cmd o senza: torna tutto normale', async () => {
  for (const giu of [['z'], ['z', 'Meta']]) {
    for (const k of giu) await p.keyboard.down(k); await p.keyboard.up(giu.at(-1));   // sul Mac, con Cmd, la Z lasciata non si annuncia
    await invia('roll', ROLL); await trascina(...await testa('roll', 1, 1, 1), 60, 0); vero(!(await testo('roll')).includes('[ 0. [ 6000.'), 'ha copiato invece di spostare');
    for (const k of giu) await p.keyboard.up(k);
  }
});
await prova('Z e Cmd Z: annulla e ripeti funzionano, la ripetizione della Z no', async () => {
  const z = (repeat) => p.evaluate((repeat) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', metaKey: true, repeat, bubbles: true, cancelable: true })), repeat);
  await clicca('roll', [1, 1, 1]); await premi('ArrowUp'); await ha('roll', '[ 0. [ 6100.');
  await premi('Meta+z'); await ha('roll', '[ 0. [ 6000.'); await premi('Meta+Shift+z'); await ha('roll', '[ 0. [ 6100.');
  await p.keyboard.down('z'); await p.keyboard.down('Meta');
  vero(!await z(true) && !await z(true), 'la ripetizione arriva al browser'); await ha('roll', '[ 0. [ 6100.');
  await z(false); await ha('roll', '[ 0. [ 6000.');   // Z lasciata e ripremuta con Cmd ancora giù
  await p.keyboard.up('Meta'); await p.keyboard.up('z');
});
await prova("Z come Option nell'inserimento lineare dello score", async () => {
  const v = [];
  for (const o of ['Alt', 'z']) {
    await invia('score', '[ [ [[4 4]] ] ]'); const q = await p.locator('#score canvas[role=application]').boundingBox(); await p.keyboard.down('Control'); await p.mouse.click(q.x + 300, q.y + q.height / 2); await p.keyboard.up('Control');
    await p.keyboard.down(o); await premi('3'); await p.keyboard.up(o); await premi('4', '4', '4'); await ha('score', '1/12'); v.push(await testo('score')); await premi('Escape'); await premi('Escape');
  }
  vero(v[0] === v[1], v.join('\n'));
});
await prova('Z in un campo di testo resta una lettera', async () => { await clicca('roll', [1, 1, 1]); await premi('Meta+Shift+l'); await p.keyboard.type('zeze'); await premi('Escape'); await ha('roll', '[ 21 zeze ]'); });
await prova('i tasti di bach non arrivano al browser', async () => {
  await clicca('score', [1, 1, 1, 1]); await p.evaluate(() => { ultimi.length = 0; });
  // La pagina di prova ascolta dopo il riquadro: ciò che vede è ciò che il browser userebbe.
  for (const k of ['Meta+2', 'Meta+9', 'Meta+Alt+3', 'Meta+r', 'Meta+Shift+r', 'Meta+p', 'Meta+l', 'Meta+Shift+l', 'Escape', 'Meta+f', 'Meta+g', 'Meta+y', 'Meta+d', 'Meta+j', 'Meta+Shift+j', 'Meta+Shift+h', 'Meta+Shift+g', 'Meta+Shift+f', 'Meta+Shift+y', 'Meta+Alt+Shift+i', 'Meta+ArrowLeft', 'Meta+ArrowRight', 'Backspace', 'Space']) await premi(k);
  const v = await p.evaluate(() => ultimi); const liberi = v.filter(([k, d]) => !d && !['Meta', 'Shift', 'Alt', 'Control', 'Escape'].includes(k)); vero(!liberi.length, JSON.stringify(liberi));
});
await prova('i tasti non di bach restano al browser', async () => { await clicca('roll', [1, 1, 1]); await p.evaluate(() => { ultimi.length = 0; }); await premi('Meta+w', 'Meta+n', 'F5'); const v = (await p.evaluate(() => ultimi)).filter(([k]) => k !== 'Meta'); vero(v.length === 3 && v.every(([, d]) => !d), JSON.stringify(v)); });
await p.screenshot({ path: join(foto, 'pagina-2b.png') });
console.log(`${righe} righe provate, ${guasti} con errori`);
await browser.close(); server.close(); process.exit(guasti ? 1 : 0);
