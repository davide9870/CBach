// Uso: node prove/legature/pagina-vera.mjs   (dopo compila/web.sh)
// Le legature nella pagina principale: tasto S, suono legato e, se c'è il comando, il MusicXML.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, resolve } from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const web = join(resolve(import.meta.dirname, '../..'), 'uscita/web'), TIPI = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const server = createServer(async (q, r) => { try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), b = await readFile(join(web, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TIPI[extname(p === '/' ? 'x.html' : p)] ?? 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
await new Promise((f) => server.once('listening', f));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1300, height: 1500 } }), errori = []; p.on('pageerror', (e) => errori.push(e.stack));
let fatte = 0, guaste = 0; const vero = (v, nome, x = '') => { fatte++; if (!v) guaste++; console.log(v ? 'ok    ' : 'ERRORE', nome, v ? '' : x); };
await p.addInitScript(() => { window.CBACH_INTERFACCIA = true; }); await p.goto(`http://localhost:${server.address().port}/`); await p.waitForFunction(() => window.ascolto && window.legature, null, { timeout: 20000 });
for (const [t, dato] of [['roll', 'roll [ [ 0. [ 6000. 500. 100 ] ] [ 1000. [ 6400. 500. 100 ] ] [ 2000. [ 6700. 500. 100 ] ] ]'], ['score', 'score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 6400. 100 ] ] [ 1/4 [ 6700. 100 ] ] [ 1/4 [ 7200. 100 ] ] ] ]']]) {
  await p.evaluate(([t, d]) => { const o = riquadri[t].oggetto; motore.invia(o, 0, 'clear'); motore.invia(o, 0, d); motore.invia(o, 0, 'sel all'); motore.avanza(0); riquadri[t].chiedi(); }, [t, dato]);
  await p.locator(`#${t} canvas`).first().scrollIntoViewIfNeeded(); await p.locator(`#${t} canvas`).first().focus(); await p.keyboard.press('s'); await p.waitForTimeout(200);
  const r = await p.evaluate((t) => ({ archi: legature.legature[t].archi.length, disegnati: legature.archi[t].disegnati.length }), t);
  vero(r.archi === 1 && r.disegnati === 1, `${t}: S mette un arco, disegnato`, JSON.stringify(r));
}
vero(await p.getByLabel('Slur overlap').count() === 2, 'le due misure del suono stanno nell’inspector di roll e score');
const x = await p.evaluate(async () => { const { musicxml } = await import('./legature-pagina.js'); return new TextDecoder().decode(musicxml(motore, legature.legature.score)); });
vero(/<slur type="start"/.test(x) && /<slur type="stop"/.test(x), 'MusicXML: l’arco c’è', x.slice(0, 200));
const voce = p.locator('select[aria-label="Export score"] option', { hasText: 'MusicXML' });
if (await p.locator('select[aria-label="Export score"]').count()) {
  const [scarico] = await Promise.all([p.waitForEvent('download'), p.locator('select[aria-label="Export score"]').selectOption(await voce.getAttribute('value'))]);
  vero(/\.musicxml$/.test(scarico.suggestedFilename()) && /<slur /.test((await readFile(await scarico.path())).toString()), 'Export: il file scaricato ha le legature', scarico.suggestedFilename());
} else console.log('      (in questa pagina non c’è ancora il comando Export)');
console.log(`${fatte} prove, ${guaste} fallite`, errori.join('\n')); await browser.close(); server.close(); process.exit(guaste || errori.length ? 1 : 0);
