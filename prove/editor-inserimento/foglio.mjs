// foglio.mjs — serie di test dell'inserimento nella pagina vera: mouse e tasti simulati in Chromium, casi insoliti compresi.
//   APP=/percorso/app node prove/editor-inserimento/foglio.mjs [parola] [--foglio cartella]
// parola: solo i casi che la contengono. --foglio: scrive foglio-inserimento.html, con le immagini prima e dopo.
// Ogni caso ha il risultato atteso scritto a mano: voci separate da « // », misure da « | », gruppi irregolari fra parentesi
// graffe con il loro numero, ~ per la legatura, ! per gli slot, g per le acciaccature. Le altezze sono quelle di bach (Do centrale = C5).
import { writeFile, mkdir } from 'node:fs/promises';
import { pagina } from '../editor/pagina.mjs';
import { CASI } from './casi.mjs';
const argomenti = process.argv.slice(2), dove = argomenti.includes('--foglio') ? argomenti.splice(argomenti.indexOf('--foglio'), 2)[1] : null, parola = argomenti[0]?.toLowerCase();
const quota = /^(\d+)\/(\d+)$/.exec(parola ?? '');   // «2/4»: la seconda di quattro parti, per farle insieme
const scelti = CASI.filter((c, i) => (quota ? i % quota[2] === quota[1] - 1 :  !parola || `${c.parte} ${c.nome}`.toLowerCase().includes(parola)));
const s = await pagina('score [ [ [[4 4]] [-1/1] ] ]', { opzioni: { deviceScaleFactor: 1.5, viewport: { width: 1100, height: 520 } } }), { p } = s;
await p.evaluate(() => { modulo.alta(210); for (const k of ['vzoom', 'zoom']) cbach.motore.cambia(modulo.oggetto, k, 120); cbach.motore.avanza(0); modulo.riquadro.chiedi(); window.partenza = Object.fromEntries(['clefs', 'tonedivision'].map((k) => [k, cbach.motore.leggi(modulo.oggetto, k)])); });
const tela = p.locator('.bach canvas').first();
const dice = () => p.evaluate(async () => {
  const C = await import('/editor/inserimento-calcoli.js'), m = base.musica(), v = C.daMusica(m, base.testo());
  return m.map((voce, i) => { const cs = C.cornici(v[i]), bordi = (l, da, quale) => l.flatMap((c) => [...(C.cfr(c[quale], da) === 0 ? [c] : []), ...bordi(c.dentro, da, quale)]);
    return voce.map((mis, j) => { let qui = v[i].misure[j].da; return mis.accordi.map((a) => {
      const d = C.testo(a.durata).replace(/\/1$/, ''), note = a.note.map((n) => n.nome + (n.legata ? '~' : '') + [...n.slot.keys()].map((k) => `!${k}`).join('') + (n.llll.some((x) => x[0] === 'graphic') ? '?' : '')).join('+');
      if (a.grazia) return `g${d}:${note}`; const prima = bordi(cs, qui, 'da').map((c) => `${c.numero ?? c.x}{`).join(''); qui = C.piu(qui, a.durata); return prima + (a.pausa ? `-${d}` : `${d}:${note}`) + bordi(cs, qui, 'a').map(() => '}').join(''); }).join(' '); }).join(' | '); }).join(' // ');
});
const avviso = () => p.evaluate(() => { const a = document.querySelector('.editor-avviso'); return a && !a.hidden ? a.textContent : ''; });
const linee = (m = 1, voce = 1) => p.evaluate(([m, voce]) => base.inserimento.calcola().linee.filter((l) => l.m === m && l.voce === voce).map((l) => (l.p[0] ? l.p.join('/') : '0')).join(' '), [m, voce]);
async function fa(a) {
  if (typeof a === 'string') { for (const k of a.split(' ')) { await p.keyboard.press(k); await p.waitForTimeout(25); } return; }
  if (a.scegli) await p.evaluate((l) => base.scegli(l.map(([voce, misura, indice, ...note]) => ({ voce, misura, indice, ...(note.length ? { note } : {}) }))), a.scegli);
  if (a.punto) await p.evaluate(([voce, misura, t]) => { const [n, d = 1] = t.split('/').map(Number); base.mettiPunto({ voce, misura, posizione: [n, d] }); base.inserimento.stato.grado = null; base.inserimento.stato.gruppo = null; }, a.punto);
  if (a.pulsante) { await p.locator(`.editor-inserimento button[aria-label^="${a.pulsante}"]`).click(); }
  if (a.gruppo) { await p.locator('button[aria-label^=Tuplet]').click(); if (await p.locator('.elenco button', { hasText: a.gruppo }).count()) await p.locator('.elenco button', { hasText: a.gruppo }).click(); else { await p.locator('.elenco input').fill(a.gruppo); await p.keyboard.press('Enter'); } }
  if (a.unita) await p.evaluate((u) => { const x = document.querySelector('select[aria-label="Rhythmic grid"]'); x.value = u; x.dispatchEvent(new Event('change')); }, a.unita);
  if (a.clic) { const [voce, m, t, gradi] = a.clic, l = await p.evaluate(([voce, m, t]) => { const l = base.inserimento.calcola().linee.find((x) => x.voce === voce && x.m === m && (x.p[0] ? x.p.join('/') : '0') === t); return l && { x: l.x, y0: l.y0, y1: l.y1 }; }, [voce, m, t]); if (!l) throw new Error(`nessuna linea ${t}`); const casa = await tela.boundingBox(); await p.mouse.click(casa.x + l.x + 3, casa.y + l.y1 - gradi * (l.y1 - l.y0) / 8); }
  if (a.messaggio) await p.evaluate((m) => { cbach.invia('score', m); }, a.messaggio);
  if (a.codice) await p.evaluate(`(async () => { ${a.codice} })()`);
  await p.waitForTimeout(60);
}
const foto = async () => { const [w, h] = await p.evaluate(() => { const b = cbach.motore.chiedi(modulo.oggetto, 'dumpmeasurepixelpos')?.[0]?.[1]?.match(/\d+(\.\d+)?/g)?.map(Number) ?? [], r = document.querySelector('.bach canvas').getBoundingClientRect(); return [Math.min(r.width, Math.max(420, Math.max(0, ...b) + 60)), r.height]; }); const c = await tela.boundingBox(); return (await p.screenshot({ clip: { x: c.x, y: c.y, width: w, height: h }, type: 'jpeg', quality: 82 })).toString('base64'); };
let guasti = 0; const righe = [];
for (const [i, c] of scelti.entries()) {
  let inizioErrori = s.errori.length, esce = '', righeGriglia = '', dopo = '', messaggio = '', note = [];
  try {
    await p.evaluate(([t, c]) => { const { motore } = cbach, o = modulo.oggetto; base.inserimento.attiva(false); base.scegli([]); cbach.invia('score', 'score [ [ [[4 4]] [-1/1] ] ]'); for (const [k, v] of Object.entries(partenza)) motore.cambia(o, k, v); if (/[A-G][#b]?[qd]\d/.test(t)) motore.cambia(o, 'tonedivision', '4'); cbach.invia('score', t); base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); motore.avanza(0); const x = document.querySelector('select[aria-label="Rhythmic grid"]'); x.value = '1/8'; x.dispatchEvent(new Event('change')); Object.assign(base.inserimento.stato, { figura: [1, 4], punto: false }); base.scegli([]); const a = document.querySelector('.editor-avviso'); if (a) a.hidden = true; motore.invia(o, 0, 'inscreenpos 0 [1]'); modulo.riquadro.chiedi(); document.querySelector('.bach canvas').focus(); }, [c.score]);
    const casa = await tela.boundingBox(); await p.mouse.move(casa.x + casa.width - 12, casa.y + 4); await p.waitForTimeout(80);
    const prima = await dice(); inizioErrori = s.errori.length; if (dove) c.prima = await foto();
    for (const a of c.fa.slice(0, -1)) await fa(a); const penultimo = await dice(); await fa(c.fa.at(-1)); await p.waitForTimeout(40);
    esce = await dice(); messaggio = await avviso(); if (c.linee) righeGriglia = await linee(c.misura, c.voce); if (dove) dopo = await foto();
    if (c.atteso !== undefined && esce !== (c.atteso === '=' ? prima : c.atteso)) note.push(`atteso ${c.atteso === '=' ? prima : c.atteso}`);
    if (c.linee && righeGriglia !== c.linee) note.push(`linee ${righeGriglia}, attese ${c.linee}`);
    if (c.avviso ? !c.avviso.test(messaggio) : messaggio) note.push(`avviso «${messaggio}»`);
    if (c.annulla !== false && esce !== penultimo && !(typeof c.fa.at(-1) === 'string' && c.fa.at(-1).includes(' '))) { await fa('Control+z'); const t = await dice(); if (t !== penultimo) note.push(`dopo un Cmd Z ${t}`); }
  } catch (e) { note.push(String(e).split('\n')[0]); }
  const guai = s.errori.slice(inizioErrori).filter((x) => !/loosening tone division/.test(x)); note.push(...guai);   // quello viene dal rimettere i semitoni fra un caso e l'altro
  const ok = !note.length; if (!ok) guasti++;
  console.log(ok ? 'ok    ' : 'ERRORE', `${c.parte}: ${c.nome}`, ok ? '' : `\n         esce   ${esce}\n         ${note.join('\n         ')}`);
  righe.push({ ...c, ok, esce, dopo, messaggio, note });
}
if (dove) {
  const f = (x) => String(x).replace(/[&<>]/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[k]); let parte = '';
  const corpo = righe.map((r, i) => { const capo = r.parte === parte ? '' : `<h2>${f(parte = r.parte)}</h2>`; return `${capo}<section><h3>${i + 1}. ${f(r.nome)} <span class="${r.ok ? 'si' : 'no'}">${r.ok ? 'riuscita' : 'da correggere'}</span></h3><p class="cmd">${f(r.come)}</p><div class="due"><figure><figcaption>Prima</figcaption><img alt="Prima" src="data:image/jpeg;base64,${r.prima}"></figure><figure><figcaption>Dopo</figcaption><img alt="Dopo" src="data:image/jpeg;base64,${r.dopo}"></figure></div>${r.guarda ? `<p>${f(r.guarda)}</p>` : ''}${r.messaggio ? `<p class="cmd">Avviso mostrato: ${f(r.messaggio)}</p>` : ''}${r.ok ? '' : `<p class="no">${f(r.note.join('; '))}</p>`}</section>`; }).join('\n');
  await mkdir(dove, { recursive: true });
  await writeFile(`${dove}/foglio-inserimento.html`, `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prove dell’inserimento</title><style>
body{font:15px/1.45 system-ui,sans-serif;max-width:1000px;margin:24px auto;padding:0 16px;color:#222;background:#fff}
section{border-top:1px solid #ddd;padding:8px 0} h2{margin:28px 0 8px} h3{margin:6px 0;font-size:16px} img{max-width:100%;border:1px solid #eee} .due{display:flex;flex-wrap:wrap;gap:8px 16px} figure{margin:0;max-width:100%} figcaption{color:#666;font-size:13px}
.cmd{color:#555;margin:4px 0} .si{color:#0a6b2d;font-size:13px;font-weight:600} .no{color:#a11;font-weight:600}
</style></head><body><h1>Prove dell’inserimento: ${righe.length} casi, ${righe.length - guasti} riusciti</h1>
<p>«b.1 n.2» vuol dire battuta 1, seconda nota. Il risultato è confrontato con quello atteso, scritto prima a mano; dove l’ultimo gesto è uno solo si prova anche che un Cmd Z lo annulli. Le immagini vengono dalla pagina in Chromium, con mouse e tasti simulati: non dal tuo Mac.</p>
${corpo}</body></html>`);
}
console.log(`\n${scelti.length} casi, ${guasti} errori`); await s.chiudi(); process.exit(guasti ? 1 : 0);
