// serie.mjs — serie di prove con esempi da guardare: ogni caso parte da un brano corto, fa ciò che farebbe una
// persona con tasti e mouse, e confronta il risultato con quello scritto a mano qui dentro prima della prova.
//   APP=/percorso/app USCITA=/tmp/serie [SOLO=A1,C] node prove/editor/finale/serie.mjs
// Esce il foglio HTML con l'immagine prima e dopo di ogni caso. I casi sono in serie-casi.mjs.
//
// In ogni caso, oltre al risultato atteso, si guarda: misure piene, riapertura del testo uguale, un solo
// Cmd Z che riporta tutto com'era, ripeti, nessun errore in console.
import { mkdir, writeFile } from 'node:fs/promises';
import { pagina } from '../pagina.mjs';
import { CASI, PARTI } from './serie-casi.mjs';
const USCITA = process.env.USCITA ?? '/tmp/serie', SOLO = process.env.SOLO?.split(','), PRIMA = !!process.env.PRIMA;
await mkdir(USCITA, { recursive: true });
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [-1/1] ] ]', { opzioni: { viewport: { width: 940, height: 420 }, deviceScaleFactor: 1.5 } });
const ev = (f, a) => p.evaluate(f, a), att = (t = 150) => p.waitForTimeout(t);

await ev(() => {
  const mcd = (a, b) => (b ? mcd(b, a % b) : a), somma = ([a, b], [c, d]) => { const n = a * d + c * b, m = b * d, g = mcd(n, m) || 1; return [n / g, m / g]; };
  const alt = (a) => a.note.map((n) => n.mostrato).sort().join('+');
  window.foto = () => {
    const m = base.musica(), piene = [];
    // Le note che si sentono: quelle legate sono una sola, e così le pause vicine.
    const suoni = m.map((v, i) => { const l = []; let lega = false;
      v.forEach((x, j) => { let s = [0, 1]; for (const a of x.accordi) {
        if (a.grazia) { l.push({ n: `g/${alt(a)}` }); lega = false; continue; }
        s = somma(s, a.durata.map(Number)); const n = a.pausa ? 'r' : alt(a), u = l.at(-1);
        if (u?.d && u.n === n && (a.pausa || lega)) u.d = somma(u.d, a.durata.map(Number)); else l.push({ n, d: a.durata.map(Number) });
        lega = !a.pausa && a.note.every((y) => y.legata);
      }
      const q = [x.metro[0]].flat().reduce((a, b) => a + Number(b), 0) / Number(x.metro[1]); if (Math.abs(s[0] / s[1] - q) > 1e-9) piene.push(`v.${i + 1} b.${j + 1}: ${s.join('/')}`); });
      return l.map((x) => (x.d ? `${x.n}:${x.d.join('/')}` : x.n)).join(' '); });
    return { suoni, piene, metri: m[0].map((x) => `${[x.metro[0]].flat().join('+')}/${x.metro[1]}`).join(' '),
      figure: m.map((v) => v.map((x) => x.accordi.map((a) => `${a.grazia ? 'g/' : ''}${a.pausa ? 'r' : a.note.map((n) => n.mostrato + (n.legata ? '~' : '')).sort().join('+')}${a.grazia ? '' : ':' + a.durata.join('/')}`).join(' ')).join(' | ')) };
  };
  // Ciò che arriva al suono: [altezza, inizio in ms, durata in ms]
  window.ascolta = async (ms) => { const a = base.ascolto, v = a.suoni, prima = v.suona, l = []; v.suona = (_, c, n, q) => l.push([Math.round(n.c[0][1] / 100), q, n.durata]); await v.prepara?.('sine');
    a.suona(base.oggetto, false); await new Promise((f) => setTimeout(f, ms)); a.ferma(base.oggetto); v.suona = prima; const t = Math.min(...l.map((x) => x[1])); return l.map(([c, q, d]) => [c, Math.round((q - t) * 1000), Math.round(d * 1000)]).sort((x, y) => x[1] - y[1] || x[0] - y[0]); };
});
// L'elenco delle articolazioni definite bach non lo annulla: resta dopo il primo segno nuovo, e nel confronto non conta.
const foto = () => ev(() => foto()), testo = () => ev(() => base.testo().replace(/\[ articulationinfo [^]*?(?=\[ noteheadinfo)/, ''));
const intero = () => ev(() => base.testo());
const scatta = async () => { await p.mouse.move(930, 415); await att(260); const q = await p.locator('canvas').first().boundingBox(), s = await p.locator('.editor-misure').first().boundingBox().catch(() => null); const y = Math.min(q.y, s?.y ?? q.y); return (await p.screenshot({ type: 'png', clip: { x: q.x, y, width: q.width, height: q.y + q.height - y } })).toString('base64'); };
const avviso = () => ev(() => { const a = document.querySelector('.editor-avviso'), c = document.querySelector('.cbach-popover [role=alert]'); return [a && !a.hidden ? a.textContent : '', c && c.offsetParent ? c.textContent : ''].filter(Boolean).join(' '); });
const fuoco = () => ev(() => base.riquadro.tela.focus());
const cella = async (i) => { const b = await p.locator(`.editor-misure i[data-misura="${i}"]`).boundingBox(); return [b.x + 12, b.y + 8]; };
const nome = (t) => t.replace('Control', 'Cmd').replace('Backspace', 'Backspace').replace(/\+/g, ' ');
const FA = {
  scegli: async (...l) => { await ev((l) => { const m = base.musica(); base.scegli(l.map(([v, b, i]) => m[v - 1][b - 1].accordi[i - 1])); }, l); await fuoco(); },
  tasti: async (...l) => { await fuoco(); for (const t of l) { await p.keyboard.press(t); await att(110); } },
  campo: async (t, x) => { await fuoco(); await p.keyboard.press(t); await p.keyboard.type(x); await p.keyboard.press('Enter'); await att(200); },
  punto: async (voce, misura, posizione) => { await ev((q) => { base.scegli([]); base.mettiPunto(q); base.inserimento.attiva(true); }, { voce, misura, posizione }); await fuoco(); await att(); },
  misure: async (da, a = da, come = 'shift') => {
    const u = await cella(da), z = await cella(a);
    if (come === 'trascina') { await p.mouse.move(...u); await p.mouse.down(); await p.mouse.move((u[0] + z[0]) / 2, u[1], { steps: 4 }); await p.mouse.move(...z, { steps: 4 }); await p.mouse.up(); }
    else { await p.mouse.click(...u); if (a !== da) { await p.keyboard.down('Shift'); await p.mouse.click(...z); await p.keyboard.up('Shift'); } } await att();
  },
  bottone: async (t) => { await p.locator('.editor-misure button', { hasText: t }).click(); await att(200); },
  chiama: async (che, f) => { await ev(f); await att(); },
};
const DICE = {
  scegli: (...l) => `scegli ${l.map(([v, b, n]) => `${v > 1 ? `voce ${v} ` : ''}b.${b} n.${n}`).join(', ')}`, tasti: (...l) => l.map(nome).join(', '), campo: (t, x) => `${nome(t)} «${x}»`,
  punto: (v, b, q) => `Shift N, cursore a b.${b}${q === '0' ? '' : ` dopo ${q}`}${v > 1 ? ` (voce ${v})` : ''}`, misure: (a, b = a, c = 'shift') => (a === b ? `clic sulla misura ${a} nella striscia` : c === 'trascina' ? `trascina da ${a} a ${b} nella striscia` : `clic su ${a} e Shift clic su ${b} nella striscia`), bottone: (t) => `pulsante ${t}`, chiama: (che) => che,
};
const esiti = [];
for (const c of CASI) {
  if (SOLO && !SOLO.some((s) => c.id === s || c.id.replace(/\d+$/, '') === s)) continue;
  const male = []; errori.length = 0;
  await p.keyboard.press('Escape'); await ev(() => { base.scorrimento.accendi(false); base.inserimento.attiva(false); base.forza.accendi(false); base.striscia.lascia(); document.querySelectorAll('.editor-avviso').forEach((a) => { a.hidden = true; }); });
  await ev(([t, z]) => { cbach.invia('score', t); base.motore.cambia(base.oggetto, 'zoom', String(z)); base.scegli([]); }, [c.brano, c.zoom ?? 100]); await att();
  for (const [f, ...a] of c.prima ?? []) await FA[f](...a);
  if (c.prima) { await ev(() => { base.inserimento.attiva(false); base.scorrimento.accendi(false); base.scegli([]); }); await att(); }
  const t0 = await testo(), f0 = await foto(), img0 = await scatta(); let dopo, img1, suono = null;
  try {
    for (const [f, ...a] of c.fai) await FA[f](...a);
    await att(); const t1 = await testo(); dopo = await foto(); const detto = await avviso(), y = c.atteso ?? {};
    await ev(() => { base.inserimento.attiva(false); }); img1 = await scatta();
    if (dopo.piene.length) male.push(`misure non piene: ${dopo.piene.join(', ')}`);
    const uguale = (che, a, b) => { if (b !== undefined && a !== b) male.push(`${che}: atteso «${b}», trovato «${a}»`); };
    if (y.rifiuta) { if (t1 !== t0) male.push('doveva restare tutto com’era'); if (!y.rifiuta.test(detto)) male.push(`avviso: «${detto}»`); }
    else if (t1 === t0 && !y.fermo) male.push(`non è cambiato nulla (avviso: «${detto}»)`);
    if (y.stessi) dopo.suoni.forEach((s, i) => uguale(`suoni voce ${i + 1}`, s.replace(/ r:\S+$/, ''), f0.suoni[i].replace(/ r:\S+$/, '')));
    [y.suoni ?? []].flat().forEach((s, i) => uguale(`suoni voce ${i + 1}`, dopo.suoni[i], s)); uguale('metri', dopo.metri, y.metri); [y.figure ?? []].flat().forEach((s, i) => s !== null && uguale(`scrittura voce ${i + 1}`, dopo.figure[i], s));
    if (y.guarda) { const r = await ev(y.guarda); if (r !== true) male.push(`${y.che ?? 'controllo'}: ${JSON.stringify(r)}`); }
    if (y.ascolto) { suono = await ev((ms) => ascolta(ms), y.ascolto.ms ?? 2500); const r = y.ascolto.vero(suono); if (r !== true) male.push(`ascolto: ${JSON.stringify(r)}`); }
    if (t1 !== t0) {
      await ev(() => base.scorrimento.accendi(false)); await FA.tasti('Escape'); const passi = c.passi ?? 1;
      for (let i = 0; i < passi; i++) await FA.tasti('Control+z'); await att(); if (await testo() !== t0) male.push(`${passi === 1 ? 'un Cmd Z' : `${passi} Cmd Z`} non riporta com’era`);
      for (let i = 0; i < passi; i++) await FA.tasti('Control+Shift+z'); await att(); if (await testo() !== t1) male.push('ripeti non riporta il risultato');
      await ev((t) => { cbach.invia('score', t); }, await intero()); await att(200); const r = await foto(); if (JSON.stringify(r) !== JSON.stringify(dopo)) male.push(`riaperto è diverso: ${JSON.stringify(r)}`);
    }
    errori.splice(0, errori.length, ...errori.filter((e) => !/no initial dynamics/.test(e)));
    if (errori.length) male.push(`console: ${errori.slice(0, 2).join(' · ').slice(0, 300)}`);
    esiti.push({ c, male, img0, img1, dopo, detto, suono, prima: f0 });
  } catch (e) { male.push(`la prova si è fermata: ${e.message.slice(0, 300)}`); esiti.push({ c, male, img0, img1: await scatta(), dopo, detto: '', prima: f0 }); }
  console.log(male.length ? 'NO ' : 'ok ', c.id, c.titolo, male.length ? `\n     ${male.join('\n     ')}` : ''); if (male.length && PRIMA) console.log(`     prima: ${JSON.stringify(f0.figure)}\n     dopo:  ${JSON.stringify(dopo?.figure)}`);
}
const no = esiti.filter((x) => x.male.length).length;
const h = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const blocco = ({ c, male, img0, img1, detto }) => `<section id="${c.id}"><h3>${c.id}. ${h(c.titolo)}</h3><p class="cmd">${[...(c.prima ?? []).map((x) => ['prima', x]), ...c.fai.map((x) => ['', x])].map(([q, [f, ...a]]) => `${q ? '<i>già fatto:</i> ' : ''}${h(DICE[f](...a))}`).join(' → ')}</p><p>${h(c.giusto)}${detto ? ` <span class="av">Avviso: «${h(detto)}»</span>` : ''}</p><div class="due"><figure><figcaption>Prima</figcaption><img alt="Prima" src="data:image/png;base64,${img0}"></figure><figure><figcaption>Dopo</figcaption><img alt="Dopo" src="data:image/png;base64,${img1}"></figure></div>${c.nota ? `<p class="nota">${h(c.nota)}</p>` : ''}<p class="${male.length ? 'no' : 'si'}">${male.length ? `Non torna: ${h(male.join(' — '))}` : 'Torna'}${c.corretto ? ` <span class="fix">Corretto durante le prove: ${h(c.corretto)}</span>` : ''}</p></section>`;
const parti = Object.entries(PARTI).filter(([k]) => esiti.some((x) => x.c.id.startsWith(k)));
await writeFile(`${USCITA}/foglio.html`, `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prove su misure, metri, durata forzata e tremoli</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#222;background:#fff}h1{font-size:24px}h2{margin-top:36px;font-size:20px}section{border-top:1px solid #ddd;padding:10px 0}h3{margin:6px 0;font-size:16px}p{margin:5px 0}
.cmd{color:#555}figure{margin:6px 0}figcaption{font-size:13px;color:#666}img{max-width:100%;border:1px solid #e5e5e5}.si{color:#0a6b2d;font-weight:600}.no{color:#b00020;font-weight:600}.fix{font-weight:400}.nota,.av{color:#7a5200}a{color:#1f5fbf}</style></head><body>
<h1>Prove su misure, metri, durata forzata e tremoli: ${esiti.length} casi</h1><p>${esiti.length - no} tornano, ${no} no. «b.1 n.2» vuol dire battuta 1, seconda nota o pausa. In ogni caso il risultato è stato scritto prima della prova. Si controlla anche che le misure siano piene, che ${h('Cmd Z')} riporti tutto com’era, che ripeti funzioni e che il brano riaperto sia uguale.</p><p>Fatte in Chromium con tasti e mouse simulati. <b>Non provato:</b> il tuo Mac, l’ascolto a orecchio, Max.</p><p>${parti.map(([k, v]) => `<a href="#${k}">${h(v)}</a>`).join(' · ')}</p>
${parti.map(([k, v]) => `<h2 id="${k}">${h(v)}</h2>${esiti.filter((x) => x.c.id.startsWith(k)).map(blocco).join('\n')}`).join('\n')}</body></html>`);
await writeFile(`${USCITA}/esiti.json`, JSON.stringify(esiti.map(({ c, male, prima, dopo, detto, suono }) => ({ id: c.id, male, prima, dopo, detto, suono })), null, 1));
console.log(`${esiti.length} casi, ${no} non tornano`); await chiudi(); process.exit(no ? 1 : 0);
