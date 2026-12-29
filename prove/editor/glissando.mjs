// Uso: APP=/percorso/app node prove/editor/glissando.mjs     (serve playwright; USCITA=cartella per le immagini)
// Glissandi nella pagina vera: comando, linea, note nascoste, punti, tagli, correzioni, annulla, suono registrato.
import assert from 'node:assert/strict';
import { pagina } from './pagina.mjs';
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [1/1 [6000 100]] ] ]', { opzioni: { viewport: { width: 1000, height: 420 }, deviceScaleFactor: 2 } });
let riuscite = 0, fallite = 0;
const solo = process.argv[2], prova = async (nome, f) => { if (solo && !nome.includes(solo)) return; try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); } };
const fai = (f, a) => p.evaluate(f, a), quiete = (ms = 450) => p.waitForTimeout(ms), invia = (m) => fai((m) => cbach.invia('score', m), m);
await fai(async () => {
  const s = await import('/editor/glissando.js'); window.G = s.glissandoDi(base); window.nascosto = s.nascosto;
  // Ciò che la pagina disegna: cerchi (punti di valore) e segmenti.
  window.disegni = []; const P = CanvasRenderingContext2D.prototype, arc = P.arc, m = P.moveTo, l = P.lineTo; let da = null;
  P.arc = function (x, y, r, ...a) { disegni.push({ punto: [x, y, r] }); return arc.call(this, x, y, r, ...a); };
  const im = P.drawImage; P.drawImage = function (...a) { if (a.length === 9) disegni.push({ toglie: a.slice(5) }); return im.apply(this, a); };
  P.moveTo = function (x, y) { da = [x, y]; return m.call(this, x, y); }; P.lineTo = function (x, y) { disegni.push({ da, a: [x, y], largo: this.lineWidth, tela: this.canvas }); return l.call(this, x, y); };
});
const carica = async (t, capo = '') => { await invia('zoom 180'); await invia('vzoom 130'); for (const m of ['clefs G', 'keys CM', ...capo ? [capo] : []]) await invia(m); await invia(t); await quiete(200); };
const collega = (l) => fai((l) => { base.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice }))); const r = G.comanda(); return { ok: r.ok, errore: r.errore }; }, l);
const nomi = () => fai(() => base.musica().map((v) => v.flatMap((m) => m.accordi).map((a) => (a.pausa ? 'r' : nascosto(a) ? '(' + a.note.map((n) => n.mostrato).join('+') + ')' : a.note.map((n) => n.mostrato).join('+'))).join(' ')).join(' / '));
// Tutta la musica com'è scritta in bach: altezze, durate, legature, slot e code.
const altezze = () => fai(() => JSON.stringify(base.musica().flat().map((m) => m.accordi.map((a) => a.llll))));
const visti = (t) => t.replace(/\([^)]*\)/g, '()');   // senza le altezze nascoste: sulla linea può andare bene più di un'altezza
const foto = async (n) => { if (process.env.USCITA) await p.locator('.bach').first().screenshot({ path: `${process.env.USCITA}/${n}.png` }); };
// Il disegno contro le regole: linee dritte da testa a testa, gambi fino alla linea, punti dalla parte del gambo, nessuna alterazione.
const regole = async () => {
  await fai(() => { disegni.length = 0; base.ridisegna(); }); await quiete(120);
  return fai(() => {
    const out = [], s = G.stato(), linee = disegni.filter((d) => d.da && Math.abs(d.a[0] - d.da[0]) > 1), punti = disegni.filter((d) => d.punto).map((d) => d.punto), m = base.motore, o = base.oggetto;
    for (const t of s.tratti) {
      const q = new Map(m.posizioni(o, t.da.id, t.a.id).accordi.map((x) => [x.id, x])), A = q.get(t.da.id), Z = q.get(t.a.id), k = Math.min(t.da.note.length, t.a.note.length);
      const f = Array.from({ length: k }, (_, l) => (x) => A.note[l][1] + (Z.note[l][1] - A.note[l][1]) * (x - A.note[l][0]) / (Z.note[l][0] - A.note[l][0]));
      for (const g of f) { const L = linee.find((d) => d.da[0] > A.note[0][0] && d.a[0] < Z.note[0][0] && Math.abs(d.da[1] - g(d.da[0])) < .6 && Math.abs(d.a[1] - g(d.a[0])) < .6);
        if (!L) out.push('manca una linea'); else for (const [x0, , x1] of Z.alterazioni) if (L.a[0] > x0) out.push('la linea tocca un’alterazione'); }
      for (const a of t.mezzo) { const h = q.get(a.id), x = h.x, y = f.map((g) => g(x)), fino = h.gambo > 0 ? Math.max(...y) : Math.min(...y);
        if (h.alterazioni.length) out.push('alterazione visibile'); if (a.note.some((n) => n.legata)) out.push('nota nascosta legata');
        if (h.gambo) { const nota = h.gambo > 0 ? h.note[0][1] : h.note.at(-1)[1], tratto = disegni.some((d) => d.da && d.largo < 2 && Math.abs(d.a[0] - x) < 1.5 && Math.abs(d.a[1] - fino) < .6); const tolto = disegni.some((d) => d.toglie && Math.abs(d.toglie[0] - x) < 3 && d.toglie[3] > Math.abs(nota - fino) - 1); if (x > 0 && !tratto && !tolto && Math.abs(nota - fino) > 1) out.push(`gambo lontano dalla linea di ${(nota - fino).toFixed(1)}`); }
        const miei = punti.filter(([px, py]) => px > x && px < x + 30 && Math.abs(py - f[0](px)) < 40); if (miei.length < a.punti) out.push(`punti ${miei.length} invece di ${a.punti}`);
        if (a.punti) for (const [px, py, r] of miei.slice(0, a.punti)) for (const g of f) if (h.gambo >= 0 ? py + r > g(px) - 1 : py - r < g(px) + 1) out.push('punto dalla parte sbagliata, o tocca la linea'); }
    }
    return { problemi: out, tratti: s.tratti.length, punti: punti.length };
  });
};
const inOrdine = async (n) => { const r = await regole(); assert.deepEqual(r.problemi, []); if (n) assert.equal(r.tratti, n); return r; };

const CASI = {
  'terzina, 5/4, catena di tre': ['', 'score [ [ [[4 4]] [1/4 [Db5 100]] [[1/12 [E5 100]] [1/6 [F5 100]]] [3/8 [A5 100]] [1/8 [C5 100]] ] [ [[5 4]] [1/4 [G5 100]] [1/4 [D6 100]] [1/4 [A4 100]] [1/2 [B5 100]] ] ]', [[1, 1, 1], [1, 1, 3], [1, 1, 5], [1, 2, 4]], 3],
  'salita con punti e tagli': ['', 'score [ [ [[4 4]] [1/4 [A4 100]] [3/8 [C5 100]] [1/8 [C5 100]] [1/4 [C5 100]] ] [ [[4 4]] [3/8 [C5 100]] [1/8 [C5 100]] [1/2 [C#7 100]] ] ]', [[1, 1, 1], [1, 2, 3]], 1],
  'note molto sopra il rigo': ['', 'score [ [ [[4 4]] [1/4 [G7 100]] [3/8 [C5 100]] [3/8 [C5 100]] ] [ [[4 4]] [7/16 [C5 100]] [1/16 [C5 100]] [1/2 [E7 100]] ] ]', [[1, 1, 1], [1, 2, 4]], 1],
  'note molto sotto il rigo': ['', 'score [ [ [[4 4]] [3/8 [E4 100]] [3/8 [C5 100]] [1/4 [C5 100]] ] [ [[4 4]] [3/4 [C5 100]] [1/4 [G4 100]] ] ]', [[1, 1, 1], [1, 2, 2]], 1],
  'armatura e alterazioni': ['keys DM', 'score [ [ [[4 4]] [1/4 [F#5 100]] [1/4 [C5 100]] [1/4 [F5 100]] [1/8 [C#5 100]] [1/8 [C5 100]] ] [ [[4 4]] [1/4 [C5 100]] [3/4 [G#6 100]] ] ]', [[1, 1, 1], [1, 2, 2]], 1],
  'due righi, Do centrale': ['clefs FG', 'score [ [ [[4 4]] [1/4 [C4 100]] [1/4 [C5 100]] [1/4 [C5 100]] [1/4 [C5 100]] ] [ [[4 4]] [1/1 [E6 100]] ] ]', [[1, 1, 1], [1, 2, 1]], 1],
  'accordi': ['', 'score [ [ [[4 4]] [1/4 [C5 100] [E5 100] [G5 100]] [3/8 [C5 100] [D5 100]] [1/8 [C5 100]] [1/4 [A5 100] [D6 100]] ] ]', [[1, 1, 1], [1, 1, 4]], 1],
  '5/8 con quintina e note con slot': ['', 'score [ [ [[5 8]] [1/8 [E5 100 0 [slots [22 stacc] [20 p]]]] [3/8 [C5 100 0 [slots [20 mf]]]] [1/8 [C5 100]] ] [ [[5 8]] [[1/20 [C5 100]] [1/20 [C5 100]] [1/20 [C5 100]] [1/20 [C5 100]] [1/20 [C5 100]]] [3/8 [C6 100 0 [slots [22 acc]]]] ] ]', [[1, 1, 1], [1, 2, 6]], 1],
};
for (const [n, [capo, t, scelte, quanti]] of Object.entries(CASI)) await prova(n, async () => {
  await carica(t, capo); const prima = await altezze(), r = await collega(scelte); assert.ok(r.ok, r.errore); await quiete(); const dopo = await nomi();
  await invia('unsel all'); await quiete(100); await foto(n.replaceAll(/[ /,]+/g, '-')); await inOrdine(quanti);
  // Un annulla solo, e ripeti.
  assert.ok((await fai(() => base.annulla())).ok); await quiete(); const tolto = await nomi(); assert.ok(!tolto.includes('('), tolto); assert.equal(await altezze(), prima);
  assert.ok((await fai(() => base.annulla(true))).ok); await quiete(); assert.equal(await nomi(), dopo); await inOrdine(quanti); return dopo;
});

const BASE = 'score [ [ [[4 4]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/4 [A5 100]] [1/4 [C5 100]] [1/2 [C5 100]] ] ]';
await prova('una nota sola: va alla seguente; di nuovo: si toglie', async () => {
  await carica(BASE); const prima = await altezze(); assert.ok((await collega([[1, 1, 2]])).ok); await quiete(); assert.equal((await regole()).tratti, 1); assert.equal(await nomi(), 'C4 D4 E4 F4 A4 C4 C4');
  assert.deepEqual(await fai(() => base.scelta().map((a) => a.indice)), [2]); assert.ok((await collega([[1, 1, 2]])).ok); await quiete(); assert.equal((await regole()).tratti, 0); assert.equal(await altezze(), prima);
});
await prova('errori: pausa in mezzo, niente dopo, nessuna scelta; il brano non cambia', async () => {
  await carica('score [ [ [[4 4]] [1/4 [C5 100]] [-1/4] [1/4 [E5 100]] [1/4 [F5 100]] ] ]'); const prima = await altezze();
  for (const [l, che] of [[[[1, 1, 1]], /after a rest/], [[[1, 1, 1], [1, 1, 3]], /rest between/], [[[1, 1, 4]], /no note after/], [[], /Select/]]) { if (!l.length) await invia('unsel all'); const r = l.length ? await collega(l) : await fai(() => { const r = G.comanda(); return { ok: r.ok, errore: r.errore }; }); assert.equal(r.ok, false); assert.match(r.errore, che); assert.match(await p.locator('[role=alert].editor-avviso').innerText(), che); }
  assert.equal(await altezze(), prima);
});
await prova('si sposta la partenza, poi l’arrivo, anche con i tasti e trascinando: le note nascoste seguono; un annulla per passo', async () => {
  await carica(BASE); await collega([[1, 1, 1], [1, 2, 1]]); await quiete(); const uno = await nomi();
  await fai(() => { base.scegli([{ voce: 1, misura: 2, indice: 1 }]); return base.azione('pitch = E6'); }); await quiete(); const due = await nomi(); assert.notEqual(due, uno); await inOrdine(1);
  await fai(() => base.scegli([{ voce: 1, misura: 1, indice: 1 }])); await p.mouse.move(500, 20); await p.locator('canvas').first().focus(); for (let i = 0; i < 4; i++) await p.keyboard.press('Alt+ArrowUp'); await quiete(); const tre = await nomi(); await inOrdine(1); assert.notEqual(tre, due);
  // Trascinando l'arrivo con il mouse: durante il gesto non si tocca nulla, alla fine torna tutto in riga.
  const q = await fai(() => { const s = G.stato().tratti[0], r = base.riquadro.tela.getBoundingClientRect(), z = base.motore.posizioni(base.oggetto, s.a.id, s.a.id).accordi[0].note[0]; return [r.left + z[0], r.top + z[1]]; });
  await p.mouse.move(...q); await p.mouse.down(); await p.mouse.move(q[0], q[1] + 12, { steps: 4 }); await p.mouse.move(q[0], q[1] + 30, { steps: 6 }); await quiete(200); await p.mouse.up(); await quiete(600); const quattro = await nomi(); assert.notEqual(quattro, tre); await inOrdine(1);
  await p.keyboard.press('Control+z'); await quiete(); assert.equal(visti(await nomi()), visti(tre)); await inOrdine(1); for (let i = 0; i < 4; i++) await p.keyboard.press('Control+z'); await quiete(); assert.equal(visti(await nomi()), visti(due));
  await p.keyboard.press('Control+z'); await quiete(); assert.equal(visti(await nomi()), visti(uno)); await p.keyboard.press('Control+z'); await quiete(); assert.equal(await nomi(), 'C4 D4 E4 F4 A4 C4 C4');
  await p.keyboard.press('Control+Shift+z'); await quiete(); assert.equal(visti(await nomi()), visti(uno)); await inOrdine(1); return [uno, due, tre, quattro].map((x) => x.split(' A4')[0]).join(' | ');
});
await prova('cambia la spaziatura: zoom, grandezza, scorrimento, una nota in più', async () => {
  await carica(CASI['salita con punti e tagli'][1]); await collega([[1, 1, 1], [1, 2, 3]]); await quiete();
  for (const m of ['zoom 90', 'zoom 320', 'vzoom 80', 'vzoom 220', 'inscreen [2]', 'zoom 180', 'vzoom 130']) { await invia(m); await quiete(); const r = await regole(); assert.deepEqual(r.problemi, [], m); }
  await fai(() => base.azione(['sel measure 1', 'overtype [[1 1 0]] [ [ [1/8 [A4 100]] [1/8 [A4 100]] ] ]'])); await quiete(); return nomi();
});
await prova('due voci: ognuna il suo glissando, l’altra voce non cambia', async () => {
  await invia('score [clefs G F] [ [ [[4 4]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [A5 100]] ] ] [ [ [[4 4]] [1/2 [C4 100]] [3/8 [D4 100]] [1/8 [G3 100]] ] ]'); await quiete(); await invia('unsel all');
  const altra = () => fai(() => JSON.stringify(base.musica()[0].map((m) => m.accordi.map((a) => a.llll)))), a = await altra(); assert.ok((await collega([[2, 1, 1], [2, 1, 3]])).ok); await quiete(); assert.equal(await altra(), a); await inOrdine(1);
  assert.ok((await collega([[1, 1, 1], [1, 1, 4]])).ok); await quiete(); await inOrdine(2); await invia('unsel all'); await foto('due-voci'); return nomi();
});
await prova('con una voce senza misure dopo quella del glissando', async () => {
  await invia(`${BASE} [ ]`); await quiete(); const n = await fai(() => base.musica().map((v) => v.length)); assert.deepEqual(n, [2, 0]); assert.ok((await collega([[1, 1, 1], [1, 2, 1]])).ok); await quiete(); await inOrdine(1); return nomi();
});
await prova('le code valgono la distanza vera fra le note, anche se lo score mostrato ne ha un’altra', async () => {
  // Una traduzione finta, come quella delle chiavi: ciò che si vede è due gradi sopra la musica vera.
  const code = () => fai(() => base.musica().flat().flatMap((m) => m.accordi).slice(0, 5).map((a, i, l) => { const b = a.note[0].llll.find((e) => e[0] === 'breakpoints'); return i < 4 ? [Number(b.at(-1)[1]), l[i + 1].note[0].cents - a.note[0].cents] : null; }).filter(Boolean));
  await carica(BASE); await collega([[1, 1, 1], [1, 2, 1]]); await quiete(); for (const [x, y] of await code()) assert.equal(x, y);
  await fai(() => { const L = 'CDEFGAB', sposta = (t, d) => t.replace(/\[ ([A-G])([#b]?)(\d) (?=\d)/g, (_, n, s, o) => { const g = Number(o) * 7 + L.indexOf(n) + d; return `[ ${L[g % 7]}${s}${Math.floor(g / 7)} `; }); window.via = base.traduci({ mostrata: (t) => sposta(t, 2), vera: (t) => sposta(t, -2) }); });
  try { await invia('unsel all'); await invia('sel chord 1 2 1'); await invia('pitch = F6'); await quiete(); const c = await code(); for (const [x, y] of c) assert.equal(x, y, JSON.stringify(c)); return JSON.stringify(c); } finally { await fai(() => via()); }
});
await prova('il file salvato riaperto è uguale, e i glissandi si ritrovano', async () => {
  await carica(BASE); await collega([[1, 1, 1], [1, 2, 1]]); await quiete(); const a = await altezze(), t = await fai(() => base.testo()); await invia('clear'); await invia(t); await quiete(); assert.equal(await altezze(), a); await inOrdine(1);
});

await prova('a editor spento: brano con glissandi disegnato e corretto, comandi spenti; brano senza glissandi uguale a prima', async () => {
  await carica(BASE); await collega([[1, 1, 1], [1, 2, 1]]); await quiete(); const t = await fai(() => base.testo());
  // Due score nuovi, mai accesi: uno con glissandi, uno senza.
  const r = await fai(async ([t, senza]) => {
    const dormi = (ms) => new Promise((f) => setTimeout(f, ms)), out = {};
    for (const [n, x] of [['con', t], ['senza', senza]]) { const d = document.createElement('div'); document.body.append(d); const m = cbach.crea('score', d, n); cbach.invia(n, x); await dormi(900); await m.editor.pronto; disegni.length = 0; m.riquadro?.chiedi?.(); cbach.invia(n, 'zoom 150'); await dormi(500);
      out[n] = { acceso: m.editor.acceso, linee: disegni.filter((s) => s.tela?.ariaHidden === 'true' && d.contains(s.tela)).filter((d) => d.da && Math.abs(d.a[0] - d.da[0]) > 20 && Math.abs(d.a[1] - d.da[1]) > 1).length, barra: [...d.querySelectorAll('.editor-segni')].filter((b) => b.offsetHeight).length, barre: d.querySelectorAll('.editor-segni').length };
      if (n === 'con') { const alte = () => m.editor.base.musica().flat().flatMap((b) => b.accordi).slice(0, 5).map((a) => a.note[0].mostrato).join(' '), prima = alte(); cbach.invia(n, 'unsel all'); cbach.invia(n, 'sel chord 1 2 1'); cbach.invia(n, 'pitch = E6'); await dormi(700); out.corretto = [prima, alte()]; } }
    return out;
  }, [t, BASE]);
  await fai(() => { for (const n of ['con', 'senza']) cbach.elimina(n); });
  assert.equal(r.con.acceso, false); assert.ok(r.con.linee >= 1, 'manca la linea'); assert.equal(r.con.barra, 0); assert.deepEqual(r.senza, { acceso: false, linee: 0, barra: 0, barre: 0 }); const [p0, p1] = r.corretto; assert.notEqual(p1.split(' ')[3], p0.split(' ')[3]); assert.equal(p1.split(' ')[4], 'E5'); return r.corretto.join(' → ');
});

// ---- Suono: ciò che esce davvero, prima del limitatore.
const prepara = async () => {
  await p.mouse.click(700, 380); return fai(async () => {
    const s = cbach.ascolto.suoni; await s.prepara('sine'); if (window.nodo) return;
    const codice = 'registerProcessor("registra", class extends AudioWorkletProcessor { process([i]) { this.port.postMessage([currentFrame, i[0]?.slice() ?? null]); return true; } });';
    await s.contesto.audioWorklet.addModule(URL.createObjectURL(new Blob([codice], { type: 'text/javascript' }))); window.nodo = new AudioWorkletNode(s.contesto, 'registra', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); s.uscita.connect(nodo);
    window.nastro = null; nodo.port.onmessage = ({ data }) => { window.nastro?.push(data); }; const v = s.suona; window.sonate = []; s.suona = function (...a) { if (a[2].amp > 1e-6) sonate.push([a[2].c.map(([t, k]) => `${t.toFixed(2)}:${k.toFixed(0)}`).join(' '), a[2].amp]); return v.apply(this, a); };
  });
};
// Altezza (cents di bach) e forza ogni 25 ms dal primo suono.
const registra = async (ms, avvio = 'a.suona(o)') => {
  await prepara();
  const r = await fai(async ([ms, avvio]) => {
    const a = cbach.ascolto, o = base.oggetto; window.nastro = []; sonate.length = 0; base.motore.invia(o, 0, 'setcursor 0'); new Function('a', 'o', avvio)(a, o); await new Promise((f) => setTimeout(f, ms)); const n = window.nastro; window.nastro = null; a.ferma(o);
    const y = new Float32Array(n.length * 128); n.forEach(([f, b]) => { if (b) y.set(b, f - n[0][0]); }); const sr = a.suoni.contesto.sampleRate, i0 = y.findIndex((v) => Math.abs(v) > .002), out = [];
    for (let t = 0; t < ms / 1000 - .15; t += .025) { const da = i0 + Math.round(t * sr), k = Math.round(.05 * sr), z = []; let e = 0; for (let i = da; i < Math.min(y.length, da + k); i++) { e += y[i] ** 2; if (y[i - 1] < 0 && y[i] >= 0) z.push(i - y[i] / (y[i] - y[i - 1])); }
      out.push([Math.round(t * 1000 + 25), z.length > 1 && e > 1e-4 ? 6900 + 1200 * Math.log2((z.length - 1) * sr / (z.at(-1) - z[0]) / 440) : null, Math.sqrt(e / k)]); }
    return { curva: out, note: sonate.length, sonate: sonate.map(String), tardi: a.conta.tardi };
  }, [ms, avvio]); return { ...r, a: (t) => r.curva.reduce((m, x) => (Math.abs(x[0] - t) < Math.abs(m[0] - t) ? x : m)) };
};
const TEMPO = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [G5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/4 [C5 100]] [1/4 [A5 100]] [1/2 [C5 100]] ] ]';
const vicino = (x, y, di, che) => assert.ok(x !== null && Math.abs(x - y) < di, `${che}: ${x?.toFixed(0)} invece di ${y}`);
await prova('suono: uno solo dalla partenza alla fine dell’ultimo arrivo, in catena, 60 ms prima', async () => {
  await carica(TEMPO); await collega([[1, 1, 1], [1, 1, 3], [1, 2, 1]]); await quiete(); const r = await registra(7200); await foto('suono');
  if (process.env.CURVA) console.log(r.sonate, r.curva.filter(([t]) => t < 5200 && (t > 4700 || (t > 1800 && t < 2100))).map((x) => [x[0], x[1]?.toFixed(0), x[2].toFixed(3)].join(':')).join(' '));
  const suoni = r.curva.filter(([t]) => t > 60 && t < 4900); vicino(r.a(500)[1], 6000 + 700 * 500 / 1940, 25, 'a 0,5 s'); vicino(r.a(1000)[1], 6000 + 700 * 1000 / 1940, 25, 'a 1 s'); vicino(r.a(1975)[1], 6700, 12, 'arrivato 60 ms prima'); vicino(r.a(3000)[1], 6700 - 700 * 1000 / 1940, 25, 'a 3 s'); vicino(r.a(4500)[1], 6000, 12, 'tenuto fino alla fine');
  const f = suoni.map((x) => x[2]), max = Math.max(...f);   assert.ok(Math.min(...f) > .6 * max, `buco nel suono: ${Math.min(...f)} su ${max}`); assert.equal(r.tardi, 0); vicino(r.a(5500)[1], 6900, 15, 'la nota dopo suona da sé'); assert.equal(r.note, 3); return `${r.note} suoni invece di 7`;
});
await prova('suono: anticipo cambiato a 400 ms', async () => {
  await carica(TEMPO); await collega([[1, 1, 1], [1, 1, 3]]); await quiete(); const x = await fai(() => { base.scegli([{ voce: 1, misura: 1, indice: 1 }]); const r = G.anticipo(400); return [r.ok, G.stato().tratti[0].anticipo]; }); assert.deepEqual(x, [true, 400]); await quiete(); const r = await registra(3000);
  vicino(r.a(1650)[1], 6700, 12, 'già arrivato a 1,65 s'); vicino(r.a(800)[1], 6350, 25, 'a metà a 0,8 s'); await fai(() => G.anticipo(60));
});
await prova('suono: Play da metà glissando e Play della selezione', async () => {
  await carica(TEMPO); await collega([[1, 1, 1], [1, 2, 2]]); await quiete(); await invia('unsel all'); const r = await registra(4200, "base.motore.invia(o, 0, 'setcursor 2000'); a.suona(o)"); const giusta = (t) => 6000 + 900 * t / 4940;
  vicino(r.a(100)[1], giusta(2100), 25, 'subito'); vicino(r.a(1500)[1], giusta(3500), 25, 'dopo 1,5 s'); vicino(r.a(3300)[1], 6900, 12, 'arrivo'); assert.equal(r.note, 2, r.sonate.join(' | '));   // il glissando e la nota dopo
  await invia('setcursor 0'); await fai(() => base.scegli([{ voce: 1, misura: 1, indice: 3 }])); const s = await registra(1500, 'a.suona(o, true)'); assert.ok(s.a(300)[1] !== null, 'selezione muta'); await invia('unsel all'); return `da metà: ${r.a(100)[1].toFixed(0)} → ${r.a(1500)[1]?.toFixed(0)}, ${r.note} suoni`;
});
await prova('suono: accordi, due linee insieme; anche a editor spento', async () => {
  await carica('score [ [ [[4 4] [[1/4 60]]] [1/4 [C5 100] [E5 100]] [1/4 [C5 100]] [1/2 [G5 100] [C6 100]] ] ]'); await collega([[1, 1, 1], [1, 1, 3]]); await quiete(); const r = await registra(2500); assert.equal(r.note, 2, r.sonate.join(' | '));
  await invia('cbach.editor 0'); const s = await registra(2500); await invia('cbach.editor 1'); await quiete(); assert.equal(s.note, 2, s.sonate.join(' | ')); return `${r.note} suoni, da spento ${s.note}`;
});
await prova('suono: il pianoforte non fa glissandi, tiene ogni nota visibile fino alla seguente', async () => {
  await carica(TEMPO); await collega([[1, 1, 1], [1, 1, 3], [1, 2, 1]]); await quiete(); await fai(() => cbach.ascolto.scegliSuono(base.oggetto, 'piano')); const r = await registra(6000); await fai(() => cbach.ascolto.scegliSuono(base.oggetto, 'sine'));
  assert.deepEqual(r.sonate.slice(0, 4).map((x) => x.split(',')[0].split(' ').map((y) => y.split(':')).flatMap(([t, k], i, l) => (i === l.length - 1 ? [t, k] : [])).join(' ')), ['2.00 6000', '2.00 6700', '1.00 6000', '1.00 6900']);
});
await prova('brano lungo: 3840 note, tempi', async () => {
  const mis = `[ [[4 4]] ${'[1/16 [6000 100]] '.repeat(16)}]`; await invia(`score [ ${mis.repeat(120)} ] [ ${mis.repeat(120)} ]`); await quiete(1500);
  const tempi = () => fai(() => { const t = (f) => { const a = performance.now(); f(); return +(performance.now() - a).toFixed(1); }; const c = document.createElement('canvas').getContext('2d'); return { stato: t(() => G.stato()), correzione: t(() => G.correggi()), firma: t(() => base.motore.firma(base.oggetto, 30)) }; });
  const a = await tempi(); assert.ok((await collega([[1, 1, 1], [1, 2, 1]])).ok); await quiete(1500); const b = await tempi(); return JSON.stringify([a, b]);
});

// ---- Comando nel campo degli ornamenti, anticipo nell'inspector
const DUE = 'score [ [ [[4 4]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6700 100]] ] [ [[4 4]] [1/2 [6900 100]] [1/2 [7200 100]] ] ]';
const scegli = (...l) => fai((l) => base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))), l);
const ornamento = async (t) => { await p.locator('canvas').first().focus(); await p.keyboard.press('Shift+O'); const c = p.getByLabel('Ornaments', { exact: true }); await c.fill(t); await c.press('Enter'); await quiete(200); return c; };
const anticipi = () => fai(() => G.stato().tratti.map((t) => t.anticipo).join(' '));
for (const t of ['gliss', 'gliss.', 'Glissando']) await prova(`Shift+O, «${t}»: un annulla, ripeti; di nuovo lo toglie`, async () => {
  await carica(DUE); await scegli([1, 1], [1, 4]); const a = await altezze(); await ornamento(t);
  assert.equal(await p.locator('.cbach-popover').count(), 0); const d = visti(await nomi()); assert.equal(d, 'C4 () () G4 A4 C5');
  await fai(() => base.annulla()); assert.equal(await altezze(), a); await fai(() => base.annulla(true)); await quiete(); assert.equal(visti(await nomi()), d);
  await scegli([1, 1], [1, 4]); await ornamento(t); assert.equal((await fai(() => G.stato().tratti.length)), 0);
});
await prova('Shift+O, «gliss» sull\'ultima nota: il campo resta aperto e dice perché', async () => { await carica(DUE); await scegli([2, 2]); const a = await altezze(), c = await ornamento('gliss'); assert.match(await p.locator('.cbach-popover [role=alert]').textContent(), /no note after/); assert.equal(await altezze(), a); await c.press('Escape'); });
await prova('gli altri ornamenti restano', async () => { await carica(DUE); await scegli([1, 1]); await ornamento('tr'); assert.match(await altezze(), /tr/); });
await prova('Shift+L apre il testo cantato, niente campo dell\'anticipo sopra lo score', async () => { await carica(DUE); await scegli([1, 1], [1, 4]); await p.locator('canvas').first().focus(); await p.keyboard.press('Shift+L'); await quiete(200); assert.equal(await fai(() => G.stato().tratti.length), 0); assert.equal(await p.getByText('Arrive early').count(), 0); assert.equal(await p.locator('.cbach-popover').count(), 1); await p.keyboard.press('Escape'); await quiete(100); });
const campo = p.locator('[data-misura=glissandoearly]'), scrivi = async (v) => { await campo.evaluate((c, v) => { c.value = v; c.dispatchEvent(new Event('change')); }, v); await quiete(200); }, mostrato = () => campo.evaluate((c) => c.value || c.placeholder);
await prova('inspector: tutti, solo i scelti, valori diversi, annulla, i prossimi', async () => {
  await carica(DUE); await invia('unsel all'); await collega([[1, 1, 1], [1, 1, 2]]); await collega([[1, 2, 1], [1, 2, 2]]); await invia('unsel all'); await quiete(200);
  assert.equal(await mostrato(), '60'); await scrivi('200'); assert.equal(await anticipi(), '200 200'); await fai(() => base.annulla()); await quiete(200); assert.equal(await anticipi(), '60 60'); assert.equal(await mostrato(), '60');
  await scegli([2, 1]); await scrivi('300'); assert.equal(await anticipi(), '60 300'); await quiete(200); assert.equal(await mostrato(), '300'); await scegli([1, 1]); await quiete(200); assert.equal(await mostrato(), '60'); await invia('unsel all'); await quiete(200); assert.equal(await mostrato(), 'mixed');
  await scrivi('80'); await collega([[1, 1, 3], [1, 1, 4]]); assert.equal(await anticipi(), '80 80 80');
});
await prova('inspector: valore sbagliato rifiutato e detto, messaggio cbach.glissandoearly', async () => { const a = await anticipi(); await scrivi('5000'); assert.match(await p.locator('.cbach-aggiunte [role=alert]').textContent(), /0 to 1000/); assert.equal(await anticipi(), a); assert.equal(await mostrato(), '80'); await invia('unsel all'); await invia('cbach.glissandoearly 120'); assert.equal(await anticipi(), '120 120 120'); await quiete(200); assert.equal(await mostrato(), '120'); await invia('cbach.glissandoearly 60'); });
await prova('l\'inspector non fa lavorare la pagina da ferma', async () => { await quiete(); const n = await fai(async () => { let n = 0; const via = base.motore.su('cambio', () => { n++; }); await new Promise((f) => setTimeout(f, 700)); via(); return n; }); assert.ok(n < 3, `${n} avvisi`); });
await carica(DUE); await collega([[1, 1, 1], [1, 1, 4]]); await collega([[1, 2, 1], [1, 2, 2]]); await invia('unsel all'); await quiete(); await foto('spesso');
// Dopo una correzione delle note nascoste ogni modifica di bach si annulla e si ripete, anche su quelle note.
const preme = async (t) => { await p.locator('canvas').first().focus(); await p.keyboard.press(t); await quiete(450); }, testo = () => fai(() => base.testo());
const nota = async (n) => { await invia('unsel all'); await invia(`sel chord 1 1 ${n}`); };
for (const n of [1, 2, 3, 4]) await prova(`annulla dopo una correzione, nota ${n}`, async () => {
  await carica(DUE); await collega([[1, 1, 1], [1, 1, 4]]); const t0 = await altezze();
  await nota(4); await preme('Alt+ArrowUp'); await preme('Alt+ArrowUp'); await preme('Alt+ArrowUp'); await preme('Alt+ArrowUp'); const a = await testo();
  await nota(n); await preme('Alt+s'); const b = await testo(); assert.notEqual(a, b);
  await preme('Control+z'); assert.equal(await testo(), a); for (let i = 0; i < 4; i++) await preme('Control+z'); assert.equal(await altezze(), t0);
  for (let i = 0; i < 4; i++) await preme('Control+Shift+z'); assert.equal(await testo(), a); await preme('Control+Shift+z'); assert.equal(await testo(), b);
});
await prova('annulla dopo una correzione, trascinando la partenza', async () => {
  await carica(DUE); await collega([[1, 1, 1], [1, 1, 4]]); const t0 = await altezze(); await nota(4); await preme('Alt+ArrowUp'); const a = await altezze();
  const [x, y] = await fai(() => { const l = base.motore.accordi(base.oggetto, 0)[0].id, q = base.motore.posizioni(base.oggetto, l, l).accordi.find((a) => a.id === l).note[0], r = base.riquadro.tela.getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; });
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 12, { steps: 4 }); await p.mouse.move(x, y - 24, { steps: 4 }); await p.mouse.up(); await quiete(500); const b = await altezze(); assert.notEqual(a, b);
  await preme('Control+z'); assert.equal(await altezze(), a); await preme('Control+z'); assert.equal(await altezze(), t0);
});
await prova('un clic su una nota corretta non costa un annulla a vuoto', async () => {
  await carica(DUE); await collega([[1, 1, 1], [1, 1, 4]]); const t0 = await altezze(); await nota(4); await preme('Alt+ArrowUp'); assert.notEqual(await altezze(), t0);
  const [x, y] = await fai(() => { const l = base.motore.accordi(base.oggetto, 0)[0].id, q = base.motore.posizioni(base.oggetto, l, l).accordi.find((a) => a.id === l).note[0], r = base.riquadro.tela.getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; });
  await p.mouse.click(x, y); await quiete(450); await preme('Control+z'); assert.equal(await altezze(), t0);
});
await prova('nessun errore nella pagina', () => { assert.deepEqual(errori, []); });
await chiudi(); console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
