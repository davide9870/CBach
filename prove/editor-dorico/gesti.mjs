// gesti.mjs — griglia, clic, Alt frecce, popover, tasti, nella pagina vera (Chromium, tasti simulati).
import { corto, pulisci } from './banco.mjs';
import { pagina } from './immagini.mjs';
import { readFile, writeFile } from 'node:fs/promises';

const USCITA = process.env.USCITA ?? '/tmp';
{
const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1200, height: 520 }, deviceScaleFactor: 1.5 } });
await p.route('**/pagina-prova.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile('./pagina-prova.js') }));
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc]]]] [1/2 [Eb5 100 0 [slots [22 stacc] [24 dolce] [20 [auto p <]]]]] [1/4 [6400 100]] ] [ [[5 8] []] [[1/12 [6700 100]] [1/12 [6700 100]] [1/12 [6700 100]]] [3/8 [6100 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]  [ [ [[4 4] [[1/4 60]]] [1/1 [6200 100]] ] [ [[5 8] []] [5/8 [6200 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]`;
await p.evaluate(async (t) => { window.P = await (await import('/pagina-prova.js')).creaProva(t); }, T);
await p.waitForTimeout(500);
const dire = async (t) => console.log(t.padEnd(34), corto(pulisci(await p.evaluate(() => P.corpo()))));
await dire('inizio');
for (const u of ['1/4', '1/8', '1/16', '1/32', '1/12']) { await p.evaluate((u) => P.unita(u), u); await p.waitForTimeout(150); const g = await p.evaluate(() => P.griglia().filter((x) => x.voce === 1 && x.m === 1).map((x) => x.p.join('/') + '@' + x.x.toFixed(1))); console.log('griglia', u, g.length, g.slice(0, 9).join(' ')); await p.screenshot({ path: `${USCITA}/g-${u.replace('/', '-')}.png` }); }
// clic a meta fra due linee: dove si aggancia, e nota inserita
const tela = await p.locator('canvas').first().boundingBox();
const nota = async (voce, m, frac, dy, dur, dx) => { await p.evaluate((d) => { P.durata(d); P.attiva(); }, dur); const g = await p.evaluate(([v, m, f]) => P.griglia().find((x) => x.voce === v && x.m === m && x.p[0] / x.p[1] === f), [voce, m, frac]); await p.mouse.click(tela.x + g.x + dx, tela.y + (g.y0 + g.y1) / 2 + dy); await p.waitForTimeout(150); return p.evaluate(() => P.ultimo()); };
await p.evaluate(() => P.unita('1/8')); await p.waitForTimeout(150);
console.log('clic 6 px a destra della linea 3/8, voce 2:', JSON.stringify(await nota(2, 1, 3 / 8, -4, '1/8', 6))); await dire('  dopo');
console.log('clic a metà nota (1/8) voce 1, 1/4:', JSON.stringify(await nota(1, 1, 5 / 8, 8, '1/4', -5))); await dire('  dopo');
await p.keyboard.press('Control+z'); await p.waitForTimeout(100); await dire('Cmd Z');
await p.evaluate(() => P.unita('1/12')); await p.waitForTimeout(150);
console.log('clic su unità di terzina', JSON.stringify(await nota(1, 3, 1 / 12, 0, '1/12', 3))); await dire('  dopo');
await p.screenshot({ path: `${USCITA}/dopo-clic.png` });
console.log(errori); await chiudi();
}
{
const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1200, height: 520 }, deviceScaleFactor: 1.5 } });
await p.route('**/pagina-prova.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile('./pagina-prova.js') }));
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc]]]] [1/2 [Eb5 100 0 [slots [22 stacc] [24 dolce] [20 [auto p <]]]]] [1/4 [6400 100]] ] [ [[5 8] []] [[1/12 [6700 100]] [1/12 [6700 100]] [1/12 [6700 100]]] [3/8 [6100 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]  [ [ [[4 4] [[1/4 60]]] [1/1 [6200 100]] ] [ [[5 8] []] [5/8 [6200 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]`;
await p.evaluate(async (t) => { window.P = await (await import('/pagina-prova.js')).creaProva(t); }, T);
await p.waitForTimeout(400);
const dire = async (t) => console.log(t.padEnd(30), corto(pulisci(await p.evaluate(() => P.corpo()))).split('\n')[0]);
const inizio = await p.evaluate(() => P.corpo());
await dire('inizio'); await p.mouse.move(300, 60);
await p.evaluate(() => { P.unita('1/8'); P.scegli({ voce: 1, m: 1, p: [1, 4] }); });
for (let i = 0; i < 4; i++) { await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(80); await dire(`Alt → ${i + 1}`); }
for (let i = 0; i < 4; i++) { await p.keyboard.press('Alt+ArrowLeft'); await p.waitForTimeout(80); } await dire('Alt ← 4');
for (let i = 0; i < 8; i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(40); }
console.log('8 Cmd Z riportano all’inizio:', (await p.evaluate(() => P.corpo())) === inizio);
// terzina spostata di 1/8 e di 1/12; ultimo suono oltre la fine
await p.evaluate(() => { P.scegli({ voce: 1, m: 2, p: [1, 12] }); }); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(80); await dire('terzina +1/8'); await p.keyboard.press('Control+z');
await p.evaluate(() => { P.unita('1/12'); P.scegli({ voce: 1, m: 2, p: [1, 12] }); }); await p.waitForTimeout(80); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(80); await dire('terzina +1/12'); await p.keyboard.press('Control+z');
await p.evaluate(() => { P.unita('1/4'); P.scegli({ voce: 1, m: 3, p: [0, 1] }); }); await p.waitForTimeout(80); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(80); await dire('oltre la fine'); await p.keyboard.press('Control+z'); await dire('un Cmd Z');
// popover
const pop = async (tasto, g, testo) => { await p.evaluate((g) => { P.mettiPunto(P.griglia().find((x) => x.voce === g[0] && x.m === g[1] && x.k === g[2])); }, g); await p.waitForTimeout(80); await p.keyboard.press(tasto); await p.waitForTimeout(80); const c = p.locator('input[aria-label=metro],input[aria-label=tempo],input[aria-label=tecnica]'); console.log(' campo aperto', await c.count()); await p.keyboard.type(testo); return c; };
const prima = async () => p.evaluate(() => P.corpo());
let a = await prima(), c = await pop('Shift+M', [1, 2, 0], '7/9'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); console.log('metro 7/9: aperto ancora', await c.count(), 'invariato', (await prima()) === a, 'avviso', await p.evaluate(() => [...document.querySelectorAll('span')].map((x) => x.textContent).filter((x) => x.includes('valido')).join()));
await p.screenshot({ path: `${USCITA}/popover.png` });
await p.keyboard.press('Escape'); await p.waitForTimeout(50); console.log('Esc: chiuso', await c.count(), 'invariato', (await prima()) === a);
await pop('Shift+M', [1, 2, 0], '2+2+3/8'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await dire('metro 2+2+3/8'); await p.keyboard.press('Control+z'); await p.waitForTimeout(60); console.log('un Cmd Z:', (await prima()) === a);
await pop('Shift+T', [1, 1, 2], 'q=90'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await dire('tempo q=90 a metà'); 
await pop('Shift+P', [1, 2, 0], 'sul pont.'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); await dire('tecnica'); await p.keyboard.press('Control+z'); await p.waitForTimeout(60); await dire('Cmd Z tecnica');
console.log(errori.filter((x) => !/bell|SuperSonic/.test(x))); await chiudi();
}
{
const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1200, height: 620 }, deviceScaleFactor: 1.5 } });
await p.route('**/pagina-prova.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile('./pagina-prova.js') }));
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [Eb5 100 0 [slots [22 stacc] [24 dolce]]]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[5 8] []] [[1/12 [6700 100]] [1/12 [6700 100]] [1/12 [6700 100]]] [3/8 [6100 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]  [ [ [[4 4] [[1/4 60]]] [1/1 [6200 100]] ] [ [[5 8] []] [5/8 [6200 100]] ] [ [[4 4] []] [1/1 [6900 100]] ] ]`;
await p.evaluate(async (t) => { window.P = await (await import('/pagina-prova.js')).creaProva(t); }, T); await p.waitForTimeout(400);
const dire = async (t) => console.log(t.padEnd(30), corto(pulisci(await p.evaluate(() => P.corpo()))).split('\n')[0]);
await p.mouse.move(300, 60);
// legatura di portamento di cbach su note 1-3, poi Alt freccia sull'ultima e sulla prima
console.log('cbach.slur', await p.evaluate(() => { P.manda('sel chord 1 1 1'); P.manda('sel chord 1 1 2'); P.manda('sel chord 1 1 3'); const r = P.cbach.invia('score', 'cbach.slur'); P.manda('unsel all'); return r; })); await p.waitForTimeout(100); await dire('legatura 1-3');
const archi = () => p.evaluate(() => { const l = P.cbach.legature.legature.score; l.aggiorna(); return JSON.stringify(l.archi); });
console.log(await archi());
await p.evaluate(() => { P.unita('1/8'); P.scegli({ voce: 1, m: 1, p: [1, 2] }); }); await p.keyboard.press('Alt+ArrowRight'); await p.waitForTimeout(120); await dire('ultima +1/8'); console.log(await archi());
await p.screenshot({ path: `${USCITA}/slur.png` });
await p.keyboard.press('Control+z'); await p.waitForTimeout(80); console.log('Cmd Z', await archi());
// tecnica nel popover: solo voce 1
await p.evaluate(() => P.mettiPunto(P.griglia().find((x) => x.voce === 2 && x.m === 1 && x.k === 4))); await p.keyboard.press('Shift+P'); await p.keyboard.type('sul pont.'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); console.log('tecnica voce 2, metà nota lunga:\n', corto(pulisci(await p.evaluate(() => P.corpo()))));
// inspector: si vedono slot 22 e 24?
await p.evaluate(() => { P.cbach.interfaccia(true); P.manda('unsel all'); P.manda('sel chord 1 1 2'); P.cbach.fianco.mostra('score', 'inspector'); P.cbach.pannelli.score.apri('selection'); }); await p.waitForTimeout(500); await p.screenshot({ path: `${USCITA}/insp.png`, fullPage: true });
// dinamiche native con Cmd Shift D: si apre un campo di testo?
await p.evaluate(() => P.cbach.interfaccia(false)); await p.mouse.move(300, 60); await p.keyboard.press('Control+Shift+D'); await p.waitForTimeout(150); console.log('campo nativo dopo Cmd Shift D:', await p.locator('[data-bach-testo]').count()); await p.keyboard.type('p<f'); await p.keyboard.press('Escape'); await p.waitForTimeout(150); await dire('dinamiche native "p<f"'); await p.keyboard.press('Control+z'); await p.waitForTimeout(60); await dire('Cmd Z');
// Shift+D e Shift+T: chi li prende oggi
for (const k of ['Shift+D', 'Shift+T', 'Shift+K', 'Shift+C', 'Shift+H', 'Shift+B', 'Shift+R', 'Shift+O']) { await p.evaluate(() => { P.manda('unsel all'); P.manda('sel chord 1 1 2'); }); await p.mouse.move(300, 60); const a = await p.locator('canvas').first().screenshot(); await p.keyboard.press(k); await p.waitForTimeout(150); const b = await p.locator('canvas').first().screenshot(); console.log(k, a.equals(b) ? 'libero: non cambia niente' : 'usato: la vista cambia', 'campi', await p.locator('input[aria-label=tempo],input[aria-label=metro]').count()); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); }
// prestazioni della griglia su un brano lungo
const L = `score [ ${Array.from({ length: 60 }, (_, i) => `[ [[4 4] ${i ? '[]' : '[[1/4 60]]'}] ${'[1/8 [6400 100]] '.repeat(8)} ]`).join(' ')} ] [ ${Array.from({ length: 60 }, (_, i) => `[ [[4 4] ${i ? '[]' : '[[1/4 60]]'}] [1/1 [6000 100]] ]`).join(' ')} ]`;
console.log('60 misure, 2 voci, unità 1/16:', await p.evaluate((l) => { P.manda(l); P.unita('1/16'); const t = performance.now(), g = P.calcola(); const t1 = performance.now() - t; return `${g.length} linee in ${t1.toFixed(0)} ms; fuori vista ${g.filter((x) => x.x < 0 || x.x > 1200).length}`; }, L));
const sc = await p.evaluate(() => { const a = P.calcola().find((x) => x.m === 20 && x.voce === 1).x; P.manda('inscreenmeas 20'); const b = P.calcola().find((x) => x.m === 20 && x.voce === 1).x; return [a, b]; }); console.log('misura 20 prima e dopo lo scorrimento', sc); await p.waitForTimeout(200); await p.screenshot({ path: `${USCITA}/scorsa.png` });
console.log(errori.filter((x) => !/bell|SuperSonic/.test(x))); await chiudi();
}
{
const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1200, height: 620 }, deviceScaleFactor: 1 } });
await p.route('**/pagina-prova.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile('./pagina-prova.js') }));
const L = `score [ ${Array.from({ length: 60 }, (_, i) => `[ [[4 4] ${i ? '[]' : '[[1/4 60]]'}] ${'[1/8 [6400 100]] '.repeat(8)} ]`).join(' ')} ]`;
await p.evaluate(async (t) => { window.P = await (await import('/pagina-prova.js')).creaProva(t); }, L); await p.waitForTimeout(300);
console.log(await p.evaluate(() => { const x = () => P.calcola().find((g) => g.m === 20).x; const a = x(); P.manda('inscreen [20]'); const b = x(); const n = JSON.parse(JSON.stringify(P.chiedi('dumpnotepixelpos'))).length; return ['misura 20', a, 'dopo inscreen [20]', b]; }));
await p.waitForTimeout(200); await p.screenshot({ path: `${USCITA}/scorsa.png` });
// clic dopo lo scorrimento: finisce al posto giusto?
await p.evaluate(() => { P.unita('1/8'); P.durata('1/8'); P.attiva(); }); await p.waitForTimeout(150); const g = await p.evaluate(() => P.griglia().find((x) => x.m === 20 && x.k === 3)); const b = await p.locator('canvas').first().boundingBox(); await p.mouse.click(b.x + g.x + 3, b.y + (g.y0 + g.y1) / 2); await p.waitForTimeout(150); console.log('clic dopo scorrimento:', await p.evaluate(() => { const u = P.ultimo(); return [u.m, u.p.join('/'), JSON.stringify(P.voci()[0][19].e.map((e) => e.l[1][0]))]; }));
// chi usa i tasti con una nota scelta
await p.evaluate(() => P.manda('sel note 1 20 2 1')); await p.mouse.move(b.x + 500, b.y + 200);
for (const k of ['d', 'Shift+D', 'h', 'Shift+H', 't', 'Alt+ArrowUp', 'i', 'o', 'u', 'q', ',', '6', 'Shift+6', 'Shift+C']) { const a = await p.screenshot(); await p.keyboard.press(k); await p.waitForTimeout(120); const c = await p.screenshot(); console.log(k.padEnd(12), a.equals(c) ? 'niente' : 'cambia la vista'); await p.keyboard.press('Escape'); await p.waitForTimeout(80); await p.evaluate(() => { P.manda('unsel all'); P.manda('sel note 1 20 2 1'); }); await p.waitForTimeout(60); }
console.log(errori.filter((x) => !/bell|SuperSonic/.test(x))); await chiudi();
}
