// Uso: node prove/disegno/disegno.mjs [cartella dei risultati]
// Apre la pagina di uscita/web in Chromium, esporta gli 8 esempi con
// "exportimage" come fa il kit in Max, salva le immagini in uscita/immagini e le
// confronta con quelle di Max. Max e il browser sfumano i bordi in modo diverso:
// due immagini coincidono se hanno la stessa misura e se ogni pixel più scuro di
// metà in una ha inchiostro nell'altra, nello stesso punto o in uno dei vicini.
// Per ogni esempio salva anche <nome>-confronto.png: rosso = solo Max, blu = solo qui.
// FONT_NOTE=Bravura disegna con Bravura, e allora il confronto si salta.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const radice = resolve(import.meta.dirname, '../..'), web = join(radice, 'uscita/web'), fuori = resolve(process.argv[2] ?? join(radice, 'uscita/immagini'));
const FONT = process.env.FONT_NOTE, NOTE = FONT ?? '"November for bach"';   // quello di Max
const TIPI = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png' };
export const ESEMPI = ['roll-1-note-semplici', 'roll-2-quarti-e-ottavi', 'roll-3-slot-glissandi-curve', 'roll-4-marker-e-voci', 'score-1-metri', 'score-2-gruppi-e-travature', 'score-3-tempi-diversi', 'score-4-legature-e-segni'];
async function confronta({ max, qui }) {
  const apri = async b => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, i.width, i.height); g.drawImage(i, 0, 0);
    const p = g.getImageData(0, 0, i.width, i.height).data, n = new Float32Array(i.width * i.height);
    // Il canale più scuro: così conta anche ciò che è rosso o verde.
    for (let k = 0; k < n.length; k++) n[k] = 1 - Math.min(p[4 * k], p[4 * k + 1], p[4 * k + 2]) / 255;
    return { w: i.width, h: i.height, n };
  };
  const a = await apri(max), b = await apri(qui);
  if (a.w !== b.w || a.h !== b.h) return { esito: `misura ${b.w}x${b.h}, in Max ${a.w}x${a.h}` };
  const manca = (x, y, da, a) => {
    if (da.n[y * da.w + x] <= .5) return false;
    for (let v = Math.max(0, y - 1); v <= Math.min(da.h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(da.w - 1, x + 1); u++) if (a.n[v * a.w + u] > .15) return false;
    return true;
  };
  const c = document.createElement('canvas'); c.width = a.w; c.height = a.h; const g = c.getContext('2d'), im = g.createImageData(a.w, a.h);
  let soloMax = 0, soloQui = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const k = y * a.w + x; if (manca(x, y, a, b)) soloMax++; if (manca(x, y, b, a)) soloQui++;
    im.data.set([255 * (1 - b.n[k]), 255 * (1 - Math.max(a.n[k], b.n[k])), 255 * (1 - a.n[k]), 255], 4 * k);
  }
  g.putImageData(im, 0, 0);
  return { esito: soloMax + soloQui ? `${soloMax} pixel solo in Max, ${soloQui} solo qui` : '', immagine: c.toDataURL().split(',')[1] };
}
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
  pagina.on('console', m => { if (process.env.CONSOLE || (m.type() === 'error' && !m.text().startsWith('bach :'))) console.log(`  [${m.type()}] ${m.text()}`); });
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
    const r = await pagina.evaluate(({ nome, testo, attributi, misura, NOTE }) => {
      const m = window.motore, o = m.crea(nome.split('-')[0], `${attributi} @notationfont ${NOTE} @accidentalsfont ${NOTE} @articulationsfont ${NOTE}`), errori = [];
      const smetti = m.su('console', (x, l, t) => { if (l) errori.push(t); });
      m.misura(o, ...misura, 1); m.file.writeFile('/e.txt', testo);
      for (const c of ['clearall', 'read /e.txt']) { const e = m.invia(o, 0, c); if (e.esito) errori.push(`${c}: ${e.errore}`); m.avanza(600); }
      m.disegna(o); m.avanza(600);
      const e = m.invia(o, 0, 'exportimage /e.png @view line'); if (e.esito) errori.push(`exportimage: ${e.errore}`);
      m.avanza(600); smetti();
      let b = null; try { b = Array.from(m.file.readFile('/e.png')); m.file.unlink('/e.png'); } catch { errori.push('nessuna immagine'); }
      m.distruggi(o); return { b, errori };
    }, { nome, testo, attributi: scatole[nome][0], misura: scatole[nome][1], NOTE });
    let esito = r.b ? '' : 'nessuna immagine';
    if (r.b) await writeFile(join(fuori, nome + '.png'), Buffer.from(r.b));
    if (r.b && !FONT) {
      const max = (await readFile(join(radice, 'kit-max/risultati', nome + '.png'))).toString('base64'), qui = Buffer.from(r.b).toString('base64');
      const c = await pagina.evaluate(confronta, { max, qui });
      esito = c.esito; if (c.immagine) await writeFile(join(fuori, nome + '-confronto.png'), Buffer.from(c.immagine, 'base64'));
    }
    r.errori.push(...(esito ? [esito] : []));
    if (r.errori.length) guasti++;
    console.log(`${r.errori.length ? 'ERRORE' : 'ok    '} ${nome}${FONT ? ' (' + FONT + ')' : r.errori.length ? '' : ': coincide con Max'} ${[...new Set(r.errori)].slice(0, 6).join(' | ')}`);
  }
} finally { await browser.close(); server.close(); }
process.exit(guasti ? 1 : 0);
