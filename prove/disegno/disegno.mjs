// Uso: node prove/disegno/disegno.mjs [cartella dei risultati]
// Apre la pagina di uscita/web in Chromium, esporta gli 8 esempi con
// "exportimage" come fa il kit in Max, e salva le immagini in uscita/immagini.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const radice = resolve(import.meta.dirname, '../..'), web = join(radice, 'uscita/web'), fuori = resolve(process.argv[2] ?? join(radice, 'uscita/immagini'));
const FONT = process.env.FONT_NOTE;      // per esempio Bravura
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png' };
export const ESEMPI = ['roll-1-note-semplici', 'roll-2-quarti-e-ottavi', 'roll-3-slot-glissandi-curve', 'roll-4-marker-e-voci', 'score-1-metri', 'score-2-gruppi-e-travature', 'score-3-tempi-diversi', 'score-4-legature-e-segni'];
await mkdir(fuori, { recursive: true });
const server = createServer(async (q, r) => {
  try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const b = await readFile(join(web, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TIPI[extname(p)] ?? 'text/html' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise(f => server.once('listening', f));
const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text'] });
let guasti = 0;
try {
  const pagina = await browser.newPage({ viewport: { width: 1200, height: 600 } });
  pagina.on('console', m => { if (process.env.CONSOLE || m.type() === 'error') console.log(`  [${m.type()}] ${m.text()}`); });
  pagina.on('pageerror', e => { guasti++; console.log('  ERRORE', e.stack); });
  await pagina.goto(`http://localhost:${server.address().port}/`);
  await pagina.waitForFunction(() => window.riquadri?.score || /Could not/.test(document.getElementById('status').textContent));
  await pagina.waitForTimeout(300);
  await pagina.screenshot({ path: join(fuori, 'pagina.png') });
  // Gli attributi con cui il kit crea ogni scatola in Max.
  const scatole = Object.fromEntries(JSON.parse(await readFile(join(radice, 'kit-max/kit.maxpat'), 'utf8')).patcher.boxes.map(b => b.box).filter(b => b.maxclass.startsWith('bach.'))
      .map(b => [b.varname, [['vzoom', 'zoom', 'tonedivision', 'bgslots'].filter(a => a in b).map(a => `@${a} ${[b[a]].flat().join(' ')}`).join(' '), b.patching_rect.slice(2)]]));
  for (const nome of ESEMPI) {
    const testo = await readFile(join(radice, 'kit-max/esempi', nome + '.txt'), 'utf8');
    const r = await pagina.evaluate(({ nome, testo, attributi, misura, FONT }) => {
      const m = window.motore, o = m.crea(nome.split('-')[0], attributi + (FONT ? ` @noteheadsfont ${FONT} @accidentalsfont ${FONT} @articulationsfont ${FONT}` : '')), errori = [];
      const smetti = m.su('console', (x, l, t) => { if (l) errori.push(t); });
      m.misura(o, ...misura, 1); m.file.writeFile('/e.txt', testo);
      for (const c of ['clearall', 'read /e.txt']) { const e = m.invia(o, 0, c); if (e.esito) errori.push(`${c}: ${e.errore}`); m.avanza(600); }
      m.disegna(o); m.avanza(600);
      const e = m.invia(o, 0, 'exportimage /e.png @view line'); if (e.esito) errori.push(`exportimage: ${e.errore}`);
      m.avanza(600); smetti();
      let b = null; try { b = Array.from(m.file.readFile('/e.png')); m.file.unlink('/e.png'); } catch { errori.push('nessuna immagine'); }
      m.distruggi(o); return { b, errori };
    }, { nome, testo, attributi: scatole[nome][0], misura: scatole[nome][1], FONT });
    if (r.b) await writeFile(join(fuori, nome + '.png'), Buffer.from(r.b)); else guasti++;
    console.log(nome, r.b ? 'esportato' : 'NON esportato', [...new Set(r.errori)].slice(0, 6).join(' | '));
  }
} finally { await browser.close(); server.close(); }
process.exit(guasti ? 1 : 0);
