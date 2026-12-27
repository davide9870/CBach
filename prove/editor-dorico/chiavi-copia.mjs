// chiavi-copia.mjs — molti cambi di chiave, anche a metà misura, con un solo score in più.
// Lo score vero tiene le altezze vere. Quello mostrato ha una chiave sola e le note spostate di gradi interi,
// così cadono sul rigo dove le vuole la chiave del momento. Lo spostamento si può sempre rovesciare.
import { writeFile } from 'node:fs/promises';
import { corto, parse, S, score } from './banco.mjs'; import { pagina } from './immagini.mjs';
const NOMI = 'CDEFGAB', BASSO = { G: 37, F: 25, Alto: 31, Tenor: 29 };   // grado della prima linea; C5 di bach è il Do centrale
const raz = (s) => { const [a, b = 1] = String(s).replace('-', '').split('/').map(Number); return a / b; };
const mossa = (nome, k) => nome.replace(/^([A-G])([^\d-]*)(-?\d+)/, (_, l, alt, o) => { const n = +o * 7 + NOMI.indexOf(l) + k; return NOMI[((n % 7) + 7) % 7] + alt + Math.floor(n / 7); });
// cambi: [{ m, p, chiave }] in ordine; verso 1: dal vero al mostrato, -1: ritorno.
export function sposta(corpo, base, cambi, verso = 1) {
  const l = parse(corpo);
  l.slice(1).filter(Array.isArray).forEach((voce) => voce.filter(Array.isArray).forEach((mis, i) => {
    let t = 0; const giu = (x) => { for (const c of x) if (Array.isArray(c)) { if (c[0] === 'g' || typeof c[0] !== 'string') { giu(c); continue; }
      const qui = cambi.filter((q) => q.m < i + 1 || (q.m === i + 1 && raz(q.p) <= t + 1e-9)).at(-1)?.chiave ?? base, k = (BASSO[base] - BASSO[qui]) * verso;
      for (const n of c.slice(1)) if (Array.isArray(n)) n[0] = mossa(n[0], k); t += raz(c[0]); } };
    giu(mis.slice(1)); })); return `score ${l.slice(1).map(S).join(' ')}`;
}
const vero = 'score [ [ [[4 4]] [1/4 [E5 100]] [1/4 [Bb4 100]] [1/8 [C4 100]] [1/8 [F#4 100]] [1/4 [G3 100 0 [slots [22 stacc]]]] ] [ [[4 4]] [ [1/12 [A3 100]] [1/12 [C#4 100]] [1/12 [E4 100]] ] [1/4 [A4 100] [C5 100]] [1/4 [D5 100]] [1/4 [F5 100]] ] [ [[4 4]] [1/4 [Bb5 100]] [1/4 [C6 100 1]] [1/2 [C6 100]] ] [ [[4 4]] [1/2 [Bb3 100]] [1/2 [Eb4 100]] ] ]';
const cambi = [{ m: 1, p: '1/2', chiave: 'F' }, { m: 2, p: '1/4', chiave: 'Alto' }, { m: 3, p: '0', chiave: 'G' }, { m: 4, p: '0', chiave: 'F' }, { m: 4, p: '1/2', chiave: 'Tenor' }];
const p = score(vero), pul = () => p.corpo(), c0 = pul(), mostrato = sposta(c0, 'G', cambi), q = score(mostrato);
console.log('andata e ritorno identici:', score(sposta(q.corpo(), 'G', cambi, -1)).corpo() === c0);
for (const m of ['velocity = 50', 'pitch = pitch + D0']) { p.m('unsel all', 'sel chord if measure == 2', m, 'unsel all'); q.m('unsel all', 'sel chord if measure == 2', m, 'unsel all');
  const r = score(sposta(q.corpo(), 'G', cambi, -1)); console.log(`modifica sulla copia mostrata («${m}») riportata su quello vero:`, r.corpo() === p.corpo()); if (r.corpo() !== p.corpo()) console.log('  vero:     ', corto(p.corpo()), '\n  riportato:', corto(r.corpo())); for (const z of [p, q]) z.m('undo'); }
{ // lungo
  const mis = `[ [[4 4]] ${'[1/16 [C5 100]] '.repeat(16)}]`, g = score(`score [ ${mis.repeat(240)} ]`), b = score('score [ [ [[4 4]] [1/1 [C5 100]] ] ]'), t = performance.now(); b.m(sposta(g.corpo(), 'G', Array.from({ length: 240 }, (_, i) => ({ m: i + 1, p: '1/2', chiave: i % 2 ? 'G' : 'F' })))); console.log('3840 note, 240 cambi:', Math.round(performance.now() - t), 'ms'); }
const { p: pg, chiudi } = await pagina({ opzioni: { viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 } });
const x = await pg.evaluate(async ([vero, mostrato, cambi]) => {
  const { avvia } = await import('/motore.js'), m = await avvia(), W = 1050, H = 170, K = 2; let usc = []; m.su('uscita', (o, n, t) => usc.push(t));
  const f = (titolo, testo) => { const h = document.createElement('h3'), t = document.createElement('canvas'), o = m.crea('score'); h.textContent = titolo; t.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, t); m.misura(o, W, H, K); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura');
    for (const y of [testo, 'zoom 130']) { m.invia(o, 0, y); m.avanza(600); m.disegna(o); } const s = m.schermo.registra(t); for (let i = 0; i < 2; i++) { m.schermo.prepara(s, W, H, K); m.disegna(o, s); m.avanza(50); } return { o, t }; };
  f('1. Score vero: tutto in chiave di violino, altezze vere (nascosto)', vero); const b = f('2. Quello mostrato: un solo score, 5 cambi di chiave, anche a metà misura', mostrato);
  usc = []; m.invia(b.o, 0, 'dumpmeasurepixelpos'); m.avanza(0); const N = usc[0].match(/-?\d+(\.\d+)?/g).map(Number), c = b.t.getContext('2d');
  await document.fonts.ready; const acc = m.accordi(b.o, 0), pos = m.posizioni(b.o, acc[0].id, acc.at(-1).id).accordi, esiti = [];
  for (const q of cambi) { const y0 = N[2], y1 = N[3], sp = (y1 - y0) / 4; let xx; usc = []; m.invia(b.o, 0, `timetopixel [1 ${q.m} ${q.p === '0' ? '1/100000' : q.p}]`); m.avanza(0); xx = Number(usc[0].slice(6));
    const a = pos.reduce((u, v) => (Math.abs(v.note[0][0] - xx) < Math.abs(u.note[0][0] - xx) ? v : u)), sin = q.p === '0' ? N[(q.m - 1) * 4] - 2 : Math.min(...a.alterazioni.map((r) => r[0]), a.note[0][0] - a.note[0][2] / 2) - 3;
    const G = { G: ['\uE07A', 3], F: ['\uE07C', 1], Alto: ['\uE07B', 2], Tenor: ['\uE07B', 1] }[q.chiave]; c.save(); c.setTransform(K, 0, 0, K, 0, 0); c.font = `${sp * 4}px Bravura`; c.textAlign = 'right'; c.fillStyle = '#000'; c.fillText(G[0], sin, y0 + G[1] * sp); esiti.push([q.chiave, sin, c.measureText(G[0]).width]); c.restore(); }
  return esiti; }, [vero, mostrato, cambi]);
await writeFile('/tmp/chiavi2.png', await pg.screenshot({ fullPage: true })); await chiudi();
