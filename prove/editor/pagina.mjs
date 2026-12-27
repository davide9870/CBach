// pagina.mjs — la pagina di cbach in Chromium, con uno score e l'editor acceso.
//   const { p, errori, chiudi } = await pagina(testo);    in p: window.base, window.modulo, window.cbach
// I file di web/ e script/ del repository vincono su quelli del pacchetto (APP, vedi banco.mjs):
// dopo una modifica non serve rifare nulla.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const RADICE = new URL('../..', import.meta.url).pathname, APP = process.env.APP ?? join(RADICE, 'uscita/web');
const TIPI = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
export async function pagina(testo, { opzioni = {}, acceso = true, tipo = 'score' } = {}) {
  let chromium; try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/usr/lib/x.js')('playwright')); }
  const servo = createServer(async (q, r) => {
    const f = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (f === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><meta charset=utf-8><title>editor</title><style>body{margin:8px;background:#fff}</style>');
    for (const x of [join(RADICE, 'web', f), join(RADICE, f), join(APP, f)]) try { if (x === join(RADICE, f) && !f.startsWith('/script/')) continue; const b = await readFile(x); return r.writeHead(200, { 'content-type': TIPI[extname(f)] ?? 'application/octet-stream' }).end(b); } catch {}
    r.writeHead(404).end();
  });
  await new Promise((f) => servo.listen(0, '127.0.0.1', f));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 600 }, ...opzioni }), errori = [];
  p.on('pageerror', (e) => errori.push(String(e))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/404|SuperSonic|bell/.test(m.text())) errori.push(m.text()); });
  await p.goto(`http://127.0.0.1:${servo.address().port}/`);
  await p.evaluate(async ([testo, acceso, tipo]) => {
    const { creaCbach } = await import('/cbach.js'), casa = document.createElement('div'); document.body.append(casa);
    window.cbach = await creaCbach(); window.modulo = cbach.crea(tipo, casa);
    if (testo) cbach.invia(tipo, testo);
    if (acceso && tipo === 'score') { cbach.invia(tipo, 'cbach.editor 1'); await modulo.editor.pronto; window.base = modulo.editor.base; }
  }, [testo, acceso, tipo]);
  await p.waitForTimeout(300);
  return { p, errori, chiudi: async () => { await b.close(); servo.close(); } };
}
