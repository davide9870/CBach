// gliss-suono.mjs — il glissando «testa all'inizio, teste nascoste, arrivo»: dati nativi, linea della pagina, un suono solo.
// Dati: messaggio «glissando» (la coda di ogni nota va all'altezza della successiva) e slot delle teste a none.
// Usa il banco del suono del ramo della alpha:  PR3=/percorso/del/ramo node gliss-suono.mjs
const PR3 = process.env.PR3 ?? '/tmp/pr3', { apri } = await import(`${PR3}/prove/ascolto/banco.mjs`);
const b = await apri(`${process.env.CBACH ?? '/tmp/alpha/cbach'}/app`), h = '[slots [23 none]]';
const brano = `score [ [ [[4 4] [[1/4 60]]] [1/4 [Db5 100]] [ [1/12 [E5 100 0 ${h}]] [1/6 [F5 100]] ] [3/8 [E5 100 0 ${h}]] [1/8 [C5 100]] ] [ [[4 4]] [1/4 [D5 100 0 ${h}]] [1/4 [E5 100 0 ${h}]] [1/4 [G5 100]] [1/4 [A5 100]] ] ]`;
await b.p.evaluate(async (brano) => {
  const r = riquadri.score, o = r.oggetto, m = motore; m.invia(o, 0, brano); m.avanza(600); m.invia(o, 0, 'unsel all'); m.invia(o, 0, 'sel chord if measure == 1 || (measure == 2 && chordindex <= 2)'); m.invia(o, 0, 'glissando'); m.invia(o, 0, 'unsel all'); m.invia(o, 0, 'zoom 160'); m.avanza(100);
  const ANTICIPO = 60, PARI = 1;   // ms: il glissando arriva un poco prima della nota d'arrivo
  const coda = (n) => (n.breakpoints.length > 1 ? n.breakpoints.at(-1)[1] : 0), nascosta = (n) => (n.slots[23] ?? n.slots.notehead ?? [])[0] === 'none';
  // Una catena: comincia da una nota con la testa e una coda che porta alla seguente; continua finché ogni nota porta alla prossima.
  window.catene = (note) => { const voci = Map.groupBy(note.map((n, i) => ({ n, i })), (x) => x.n.voce), out = [];
    for (const v of voci.values()) { let c = []; for (const [k, x] of v.entries()) { c.push(x); const y = v[k + 1]; if (y && coda(x.n) && Math.abs(x.n.cents + coda(x.n) - y.n.cents) < 1 && Math.abs(x.n.onset + x.n.durata - y.n.onset) < PARI) continue; if (c.length > 1) out.push(c); c = []; } } return out; };
  ascolto.modificatori.push((note) => { const e = note.map((n) => ({ ...n }));
    for (const c of catene(note)) { const a = c[0].n, z = c.at(-1).n, D = z.onset + z.durata - a.onset, pt = [[0, 0, 0]], teste = c.filter((x) => !nascosta(x.n)); let y = a;
      for (const t of teste.slice(1)) { pt.push([(t.n.onset - ANTICIPO - a.onset) / D, t.n.cents - a.cents, 0], [(t.n.onset) / D - a.onset / D, t.n.cents - a.cents, 0]); y = t.n; }
      pt.push([1, y.cents - a.cents, 0]); e[c[0].i].durata = D; e[c[0].i].breakpoints = pt; for (const x of c.slice(1)) e[x.i].vel = 0; }
    return e; });
  const { creaLivello } = await import('/livello.js'), liv = r.livello ??= creaLivello(r);
  liv.aggiungi({ disegna(c) { const nn = [...m.chiedi(o, 'dump body')[0][1].matchAll(/\[ -?\d+(?:\/\d+)? \[ (?:-?\d|[A-G])(?:(?!\[ -?\d+(?:\/\d+)? \[ (?:-?\d|[A-G])).)*/g)].map((x) => /\[ 23 none \]/.test(x[0])), acc = m.accordi(o, 0), pos = m.posizioni(o, acc[0].id, acc.at(-1).id).accordi, teste = pos.filter((q, i) => !nn[i]);
    c.save(); c.strokeStyle = '#000'; c.lineWidth = 2.5; for (let i = 0; i < teste.length - 2; i++) { const [a, z] = [teste[i], teste[i + 1]], x0 = a.note[0][0] + a.note[0][2] * .5 + 3, x1 = Math.min(z.note[0][0] - z.note[0][2] * .5, ...z.alterazioni.map((q) => q[0])) - 3, f = (x) => a.note[0][1] + (z.note[0][1] - a.note[0][1]) * (x - a.note[0][0]) / (z.note[0][0] - a.note[0][0]); c.beginPath(); c.moveTo(x0, f(x0)); c.lineTo(x1, f(x1)); c.stroke(); } c.restore(); window.dbg = [acc, pos]; } });
}, brano);
const cdp = await b.p.context().newCDPSession(b.p); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 3, mobile: false }); await b.p.waitForTimeout(900);
await b.p.screenshot({ path: '/tmp/gliss2.png', clip: { x: 10, y: 305, width: 570, height: 136 } });
console.log(JSON.stringify((await b.p.evaluate(() => dbg)).map((x) => x.slice(0, 2))));
const r = await b.registra('score', 9500, [[300, "(o, a) => a.suona(o)"]]);
// Altezza ogni 100 ms dai passaggi per lo zero, e forza del suono: un attacco nuovo si vede come un buco.
const { y, sr } = r; let primo = y.findIndex((v) => Math.abs(v) > .002), righe = [];
for (let t = 0; t < 8; t += .1) { const da = primo + Math.round(t * sr), n = Math.round(.05 * sr); let e = 0, z = [], q = 0; for (let i = da; i < da + n; i++) { e += y[i] ** 2; if (y[i - 1] < 0 && y[i] >= 0) z.push(i - y[i] / (y[i] - y[i - 1])); }
  const hz = z.length > 1 ? (z.length - 1) * sr / (z.at(-1) - z[0]) : 0; righe.push(`${t.toFixed(1)}s ${hz ? Math.round(6900 + 1200 * Math.log2(hz / 440)) : '-'} ${Math.sqrt(e / n).toFixed(3)}`); }
console.log(righe.join(' | ')); let buchi = []; const w = Math.round(.004 * sr); for (let i = primo + sr * .05; i < primo + sr * 7.9; i += w) { let e = 0; for (let k = 0; k < w; k++) e = Math.max(e, Math.abs(y[Math.round(i) + k])); if (e < .3 * Math.max(...y.subarray(primo + sr, primo + 2 * sr))) buchi.push(((i - primo) / sr).toFixed(2)); } console.log('istanti quasi muti:', buchi.join(' ') || 'nessuno'); console.log(r.uscite.length, r.conta, b.console.slice(0, 5)); await b.chiudi();
