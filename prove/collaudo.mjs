// Collaudo di tutti gli attributi dell'inspector e di tutti i messaggi, nella pagina vera in Chromium.
// Uso: bash compila/web.sh && node prove/collaudo.mjs [cartella dei risultati] [roll|score]
// Circa 1100 pagine nuove: dura parecchio. Roll e score si possono lanciare insieme.
// Ogni attributo: si cambia, si rilegge, si guarda se il disegno cambia, si rimette e si controlla che la
// musica sia la stessa. Ogni messaggio: si mandano gli esempi della documentazione di bach (o il solo nome)
// su un contenuto ricco e tutto selezionato, e si registra che cosa succede. Scrive risultati.json.
// Non giudica se il risultato musicale è giusto. Serve Playwright.
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const radice = path.resolve(import.meta.dirname, '..'), dove = process.argv[2] ?? path.join(radice, 'uscita/collaudo');
const richiedi = createRequire(import.meta.url);
let playwright; try { playwright = richiedi('playwright'); } catch { playwright = richiedi(path.join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')); }

const tipi = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer(async (q, r) => {
  const f = path.join(radice, 'uscita/web', path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  try { const d = await readFile(f); r.writeHead(200, { 'content-type': tipi[path.extname(f)] || 'application/octet-stream' }); r.end(d); }
  catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));

const riferimento = JSON.parse(await readFile(path.join(radice, 'uscita/web/riferimento.json'), 'utf8'));
const SLOT = '[ slots [ 1 [ 0. 0. 0. ] [ 0.5 90. 0.2 ] [ 1. 10. 0. ] ] [ 3 10 64 127 ] [ 5 42 ] [ 6 0.75 ] [ 7 "due parole" ] [ 20 [ auto mf > ] ] [ 21 su ] [ 22 staccato ] ]';
const BP = '[ breakpoints [ 0. 0. 0. ] [ 0.5 -500. 0.6 ] [ 1. 200. -0.6 ] ]';
const CONTENUTO = {
  roll: `roll [ clefs G F ] [ keys DM DM ] [ voicenames Violin Cello ] [ [ 0. [ 6000. 1400. 100 ${BP} ${SLOT} 0 ] [ 6433. 500. 80 0 ] 0 ] [ 1500. [ 7250. 300. 40 [ name anna ] 0 ] 0 ] [ 2000. [ 7300. 400. 127 0 ] 0 ] 0 ] [ [ 500. [ 4800. 1000. 64 ${SLOT} 1 ] 0 ] [ 1800. [ 3600. 900. 90 0 ] 0 ] 0 ]`,
  score: `score [ clefs G F ] [ keys DM DM ] [ voicenames Violin Cello ] [ [ [ [ 4 4 ] [ [ 1/4 80 ] ] ] [ 1/4 [ 6000. 100 1 ${SLOT} ] ] [ 1/4 [ 6000. 100 0 ${BP} ] [ 6433. 80 ] ] [ 1/12 [ 6250. 90 ] ] [ 1/12 [ 6300. 90 ] ] [ 1/12 [ 6300. 90 ] ] [ -1/4 ] ] ] [ [ [ [ 3 4 ] ] [ 1/2 [ 6100. 100 [ name anna ] ] ] [ 1/4 [ 6500. 90 ] ] ] ] [ [ [ [ 4 4 ] ] [ 1/2 [ 4800. 100 ] ] [ 1/2 [ 4300. 60 ] ] ] ]`,
};
const VALORI = { dumpplaycmd: 'v', pitcheditrange: '6000 7200', defaultnoteslots: '[ 5 42 ]', maxundosteps: '20', clefs: 'F F', keys: 'EbM EbM', voicenames: 'Uno Due', stafflines: '4', vzoom: '80', slotwinalpha: '50', numparts: '1', preventedit: 'onset', automessage: 'dump', spacingproportionality: '0.25', voicespacing: '3. 20.', numvoices: '3', zoom: '150', tonedivision: '8', enharmonictable: 'default' };

const browser = await playwright.chromium.launch();
let pagina; const guaiPagina = [];
async function apri() {
  await pagina?.close().catch(() => {});
  pagina = await browser.newPage({ viewport: { width: 1360, height: 720 } });
  pagina.on('pageerror', (e) => guaiPagina.push(String(e)));
  await pagina.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await pagina.waitForFunction(() => window.pannelli?.score);
  await pagina.evaluate((CONTENUTO) => {
    const C = window.C = { console: [], uscite: [], richieste: [] };
    motore.su('console', (o, l, t) => C.console.push(`${l}: ${t}`));
    motore.su('uscita', (o, n, s) => C.uscite.push([n, s]));
    motore.su('richiesta', (o, c) => C.richieste.push(String(c)));
    C.o = (t) => riquadri[t].oggetto;
    C.dump = (t) => motore.chiedi(C.o(t), 'dump')?.find(([u]) => u === 0)?.[1] ?? '';
    C.carica = (t) => { for (const m of ['stop', 'unlock', 'clear', 'clearmarkers', CONTENUTO[t], 'addmarker 700 Foo']) motore.invia(C.o(t), 0, m.startsWith('addmarker') && t === 'score' ? 'addmarker [ 1 2 ] Foo' : m); motore.avanza(0); };
    C.foto = async (t) => { motore.avanza(0); riquadri[t].chiedi(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); return riquadri[t].tela.toDataURL(); };
  }, CONTENUTO);
}

const esiti = { attributi: [], messaggi: [], guaiPagina };
for (const tipo of process.argv[3] ? [process.argv[3]] : ['roll', 'score']) {
  // ---- attributi
  await apri();
  const attributi = (await pagina.evaluate((t) => motore.attributi(C.o(t)), tipo)).filter((a) => a.categoria && !a.alias_di);
  for (const a of attributi) {
    process.stderr.write('.'); await apri(); // pagina nuova: un attributo non sporca il successivo
    try {
      esiti.attributi.push(await pagina.evaluate(async ([t, a, dato]) => {
        C.carica(t); motore.invia(C.o(t), 0, 'sel chord 1'); motore.avanza(0);
        const o = C.o(t), prima = motore.leggi(o, a.nome), musica = C.dump(t), foto = await C.foto(t);
        let nuovo;
        if (a.stile === 'onoff') nuovo = prima === '1' ? '0' : '1';
        else if (a.stile === 'rgba') nuovo = '0.2 0.4 0.6 0.4';
        else if (dato !== undefined && a.nome !== 'spacingproportionality') nuovo = dato;
        else if (a.scelte) { const nomi = a.stile !== 'enumindex', i = nomi ? a.scelte.indexOf(prima.replaceAll('"', '')) : Number(prima), j = (i + 1) % a.scelte.length; nuovo = nomi ? a.scelte[j] : String(j); if (/\s/.test(nuovo)) nuovo = `"${nuovo}"`; }
        else if (dato !== undefined) nuovo = dato;
        else if (a.stile === 'font') nuovo = 'Courier';
        else if (a.nome === 'loop') nuovo = t === 'roll' ? '100. 900.' : '[ 1 1 1/4 ] [ 1 1 1/2 ]';
        else if (['symbol', 'atom'].includes(a.tipo)) nuovo = a.nome === 'out' ? prima.replace('n', 'm') : 'x';
        else nuovo = (prima || '3').split(' ').map((x) => Number(x) + 1).join(' ');
        const grigio = motore.disattivato(o, a.nome);
        C.console.length = 0;
        const r = motore.cambia(o, a.nome, nuovo), dopo = motore.leggi(o, a.nome), fotoDopo = await C.foto(t), musicaDopo = C.dump(t);
        const avvisi = C.console.slice(0, 3);
        motore.cambia(o, a.nome, prima === '' ? 'null' : prima); const tornato = motore.leggi(o, a.nome), musicaTornata = C.dump(t);
        const p = (s) => s.split(/\s+/).map((x) => (x !== '' && !isNaN(x) ? Number(x) : x)).join(' ');
        return { tipo: t, nome: a.nome, categoria: a.categoria, prima, scritto: nuovo, letto: dopo, preso: p(dopo) === p(nuovo), cambiato: p(dopo) !== p(prima), disegno: foto !== fotoDopo, grigio, errore: r.errore, avvisi,
          musicaCambia: musica !== musicaDopo, valoreTorna: p(tornato) === p(prima), musicaTorna: musica === musicaTornata };
      }, [tipo, a, VALORI[a.nome]]));
    } catch (e) { esiti.attributi.push({ tipo, nome: a.nome, categoria: a.categoria, caduto: String(e).slice(0, 300) }); }
  }
  // ---- messaggi
  for (const [nome, , , testo] of riferimento[tipo].m) {
    if (nome.startsWith('(')) continue;
    let esempi = [];
    if (testo.includes('Examples:')) for (const x of testo.split('Examples:')[1].matchAll(/^ *• (.*?)(?: →|$)/gm)) { const m = x[1].replace(/\s+/g, ' ').trim(); if (m.split(' ')[0] === nome) esempi.push(m); }
    esempi = [...new Set(esempi)];
    const daDoc = esempi.length > 0;
    if (!daDoc) esempi = [nome];
    for (const m of esempi) {
      await apri();
      try {
        esiti.messaggi.push(await pagina.evaluate(([t, nome, m, daDoc]) => {
          C.carica(t); motore.invia(C.o(t), 0, 'sel all'); motore.avanza(0);
          const o = C.o(t), musica = C.dump(t); C.console.length = 0; C.uscite.length = 0; C.richieste.length = 0;
          const r = motore.invia(o, 0, m); motore.avanza(200); motore.disegna(o); 
          const out = { uscite: C.uscite.length, prima: C.uscite[0] ? `${C.uscite[0][0]}: ${C.uscite[0][1].slice(0, 120)}` : '', console: C.console.slice(0, 4).map((x) => x.slice(0, 200)), richieste: [...new Set(C.richieste)] };
          motore.invia(o, 0, 'stop');
          return { tipo: t, nome, messaggio: m, daDoc, errore: r.errore, contenutoCambia: C.dump(t) !== musica, ...out };
        }, [tipo, nome, m, daDoc]));
      } catch (e) { esiti.messaggi.push({ tipo, nome, messaggio: m, daDoc, caduto: String(e).slice(0, 300) }); }
    }
  }
}
await mkdir(dove, { recursive: true });
await writeFile(path.join(dove, `risultati${process.argv[3] ? `-${process.argv[3]}` : ''}.json`), JSON.stringify(esiti, null, 1));
const conta = (v, f) => v.filter(f).length, A = esiti.attributi, M = esiti.messaggi;
for (const t of process.argv[3] ? [process.argv[3]] : ['roll', 'score']) {
  const a = A.filter((x) => x.tipo === t), m = M.filter((x) => x.tipo === t);
  console.log(`${t}: attributi ${a.length}, presi ${conta(a, (x) => x.preso)}, disegno cambiato ${conta(a, (x) => x.disegno)}, caduti ${conta(a, (x) => x.caduto)}; messaggi ${new Set(m.map((x) => x.nome)).size} (${m.length} invii), con errore ${conta(m, (x) => x.errore)}, caduti ${conta(m, (x) => x.caduto)}`);
}
await browser.close(); server.close();
