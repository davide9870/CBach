// immagini.mjs — disegna una serie di score nella pagina vera e ne fa un foglio PNG.
//   foglio('a.png', [{ titolo, messaggi: ['score …', 'tie 1'], attributi, larga, alta }])
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const CBACH = process.env.CBACH ?? '/tmp/alpha/cbach';
const TIPI = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
export async function pagina({ opzioni = {}, html = '' } = {}) {
  const { chromium } = createRequire('/usr/lib/x.js')('playwright');
  const servo = createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(`<!DOCTYPE html><meta charset=utf-8><title>prova</title><style>body{margin:8px;font:13px sans-serif;background:#fff}h3{margin:10px 0 2px;font-size:13px}pre{margin:0;font-size:11px;white-space:pre-wrap;color:#555}</style>${html}`);
    try { const b = await readFile(join(CBACH, 'app', p)); r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
  });
  await new Promise((f) => servo.listen(0, '127.0.0.1', f));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1.5, ...opzioni });
  const errori = []; p.on('pageerror', (e) => errori.push(String(e))); p.on('console', (m) => { if (m.type() !== 'log') errori.push(m.text()); });
  await p.goto(`http://127.0.0.1:${servo.address().port}/`);
  return { p, errori, chiudi: async () => { await b.close(); servo.close(); } };
}
export async function foglio(file, casi, { larga = 1050, alta = 150 } = {}) {
  const { p, errori, chiudi } = await pagina();
  try {
    const esiti = await p.evaluate(async ([casi, larga, alta]) => {
      const { avvia } = await import('/motore.js'), m = await avvia(), out = []; let avvisi = [];
      m.su('console', (o, l, t) => { if (l) avvisi.push(t); });
      for (const c of casi) {
        const o = m.crea('score'), t = document.createElement('canvas'), h = document.createElement('h3'), W = c.larga ?? larga, H = c.alta ?? alta;
        h.textContent = c.titolo; t.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, t); avvisi = [];
        m.misura(o, W, H, 1.5); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura');
        for (const [n, v] of Object.entries(c.attributi ?? {})) m.cambia(o, n, String(v));
        for (const x of c.messaggi) { const r = m.invia(o, 0, x); if (r.esito) avvisi.push(r.errore); m.avanza(600); m.disegna(o); }
        m.misura(o, W, H, 1.5); const s = m.schermo.registra(t); m.schermo.prepara(s, W, H, 1.5); m.disegna(o, s); m.avanza(100); m.schermo.prepara(s, W, H, 1.5); m.disegna(o, s);
        out.push([c.titolo, avvisi]);
      }
      return out;
    }, [casi, larga, alta]);
    await writeFile(file, await p.screenshot({ fullPage: true }));
    for (const [t, a] of esiti) if (a.length) console.log(`${t}: ${a.join(' | ')}`);
    if (errori.length) console.log('pagina:', errori.join('\n'));
  } finally { await chiudi(); }
}
