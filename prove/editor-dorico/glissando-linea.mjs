// glissando-linea.mjs — regole di Davide: linea sempre dritta fra le due teste; le note senza testa si ricalcolano sulla linea;
// il punto di valore e i tagli addizionali non devono toccarla. Solo messaggi di bach e disegno della pagina.
import { writeFile } from 'node:fs/promises';
import { pagina } from './immagini.mjs';
const { p, chiudi } = await pagina({ opzioni: { viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 } });
const esito = await p.evaluate(async () => {
  const { avvia } = await import('/motore.js'), m = await avvia(), W = 1050, H = 190, K = 2, NOMI = 'CDEFGAB', out = []; const N = '[slots [23 none]]';
  const casi = [
    ['Salita con punto e gruppo irregolare', `[ [ [[4 4]] [1/4 [Db5 100]] [ [1/12 [C5 100 0 ${N}]] [1/6 [F5 100]] ] [3/8 [C5 100 0 ${N}]] [1/8 [C5 100]] ] [ [[5 4]] [1/4 [C5 100 0 ${N}]] [1/4 [C5 100 0 ${N}]] [1/4 [C5 100 0 ${N}]] [1/2 [B5 100]] ] ]`],
    ['Dai tagli addizionali sotto a quelli sopra, con due punti', `[ [ [[4 4]] [1/4 [G4 100]] [3/8 [C5 100 0 ${N}]] [1/8 [C5 100 0 ${N}]] [1/4 [C5 100 0 ${N}]] ] [ [[4 4]] [3/8 [C5 100 0 ${N}]] [1/8 [C5 100 0 ${N}]] [1/2 [C#7 100]] ] ]`],
    ['Discesa sotto il rigo', `[ [ [[4 4]] [1/4 [A5 100]] [3/8 [C5 100 0 ${N}]] [3/8 [C5 100 0 ${N}]] ] [ [[4 4]] [3/8 [C5 100 0 ${N}]] [1/8 [C5 100 0 ${N}]] [1/2 [E4 100]] ] ]`]];
  for (const [titolo, musica] of casi) for (const sistemato of [false, true]) {
    const h = document.createElement('h3'), t = document.createElement('canvas'), o = m.crea('score'); h.textContent = `${titolo} — ${sistemato ? 'corretto' : 'com’era'}`; t.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, t);
    m.misura(o, W, H, K); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura'); m.cambia(o, 'legend', '0'); for (const x of [`score ${musica}`, 'zoom 160']) { m.invia(o, 0, x); m.avanza(500); m.disegna(o); }
    const nascoste = () => [...m.chiedi(o, 'dump body')[0][1].matchAll(/\[ -?\d+(?:\/\d+)? \[ (?:-?\d|[A-G])(?:(?!\[ -?\d+(?:\/\d+)? \[ (?:-?\d|[A-G])).)*/g)].map((x) => /\[ 23 none \]/.test(x[0]));   // lo slot si legge dalla llll: motore.accordi non dà quello delle teste
    const leggi = () => { const nn = nascoste(), acc = m.accordi(o, 0), pos = m.posizioni(o, acc[0].id, acc.at(-1).id).accordi; return pos.map((q, i) => ({ ...q, onset: acc[i].onset, durata: acc[i].durata, nasc: nn[i], X: q.note[0][0], Y: q.note[0][1] })); };
    const q0 = m.chiedi(o, 'dumpmeasurepixelpos')[0][1].match(/-?\d+(\.\d+)?/g).map(Number), y0 = q0[2], y1 = q0[3], sp = (y1 - y0) / 4, primaLinea = 37, yDi = (g) => y1 - (g - primaLinea) * sp / 2;
    const catena = (a) => { const r = []; let da = null; for (const [i, x] of a.entries()) if (!x.nasc) { if (da !== null && i > da) r.push([da, i]); da = i; } return r; };
    const retta = (a, z) => (x) => a.Y + (z.Y - a.Y) * (x - a.X) / (z.X - a.X);
    if (sistemato) for (let giro = 0; giro < 3; giro++) { const a = leggi(), scelti = [];
      for (const [i, j] of catena(a)) for (let k = i + 1; k < j; k++) { const f = retta(a[i], a[j]), xg = a[k].gambo ? a[k].x : a[k].X, g = primaLinea + (y1 - f(xg)) / (sp / 2);
        // il gambo deve finire sulla linea o poco prima, mai attraversarla: si arrotonda verso la punta
        const gg = a[k].gambo >= 0 ? Math.ceil(g - .05) : Math.floor(g + .05); scelti.push([k + 1, NOMI[((gg % 7) + 7) % 7] + Math.floor(gg / 7)]); }
      const id = m.accordi(o, 0); let n = 0; const mis = []; { const c = m.chiedi(o, 'dump body')[0][1]; let mm = 0, cc = 0; for (const w of c.matchAll(/\[ \[ \[ \d+ \d+ \]|\[ -?\d+(?:\/\d+)? (?=\[ (?:-?\d|[A-G]))/g)) if (/^\[ \[ \[/.test(w[0])) { mm++; cc = 0; } else mis.push([mm, ++cc]); }
      for (const [k, nome] of scelti) { const [mm, cc] = mis[k - 1]; m.invia(o, 0, 'unsel all'); m.invia(o, 0, `sel chord 1 ${mm} ${cc}`); m.invia(o, 0, `pitch = ${nome}`); } m.invia(o, 0, 'unsel all'); m.avanza(300); m.disegna(o); }
    const s = m.schermo.registra(t); for (let i = 0; i < 2; i++) { m.schermo.prepara(s, W, H, K); m.disegna(o, s); m.avanza(50); }
    const c = t.getContext('2d'), a = leggi(); c.setTransform(K, 0, 0, K, 0, 0); let scarti = [], punti = [];
    const meta = (q) => { const fuori = q.Y < y0 - sp * .75 || q.Y > y1 + sp * .75; return q.note[0][2] / 2 + (fuori && sistemato ? sp * .45 : 0); };
    for (const [i, j] of catena(a)) { const f = retta(a[i], a[j]), A = a[i], Z = a[j];
      if (sistemato) for (let k = i + 1; k < j; k++) { const q = a[k], xg = q.x, yl = f(xg); 
        // tagli addizionali delle note nascoste: via, poi il gambo si ridisegna fino alla linea
        if (q.Y > y1 + sp * .75 || q.Y < y0 - sp * .75) { c.fillStyle = '#fff'; const giu = q.Y > y1; c.fillRect(xg - sp * 1.6, giu ? y1 + 1 : q.Y - sp * .6, sp * 3.4, giu ? q.Y - y1 + sp * .6 : y0 - 1 - q.Y + sp * .6); }
        c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.moveTo(xg, q.punta); c.lineTo(xg, yl); c.stroke(); scarti.push(+(Math.abs(q.Y - yl) / sp).toFixed(2));
        // punto di valore: si copre quello di bach e si mette dalla parte del gambo (gambo in su: sopra la linea), nello spazio libero più vicino
        const quarti = q.durata / 1000; if (Math.abs(quarti - 1.5) < .01 || Math.abs(quarti - .75) < .01 || Math.abs(quarti - 3) < .01) { const g = Math.round((y1 - q.Y) / (sp / 2)), yb = y1 - (g % 2 === 0 ? g + 1 : g) * sp / 2, xb = xg + sp * .55; c.fillStyle = '#fff'; for (const yy of [yb, yb + sp]) c.fillRect(xb - sp * .4, yy - sp * .32, sp * 1.3, sp * .64);
          const xp = xg + sp * .85, su = Array.from({ length: 24 }, (_, n) => y1 + 5.5 * sp - n * sp).filter((yy) => (q.punta < yl ? f(xp) - yy : yy - f(xp)) > sp * .5).sort((u, v) => Math.abs(u - f(xp)) - Math.abs(v - f(xp)) || u - v)[0]; punti.push([xp, su]); } }
      const x0 = A.X + meta(A) + 2.5, x1 = Math.min(Z.X - meta(Z), ...Z.alterazioni.map((r) => r[0])) - 2.5; c.strokeStyle = '#000'; c.lineWidth = sp * .28; c.beginPath(); c.moveTo(x0, f(x0)); c.lineTo(x1, f(x1)); c.stroke(); }
    c.fillStyle = '#000'; for (const [x, y] of punti) { c.beginPath(); c.arc(x, y, sp * .2, 0, 7); c.fill(); }
    out.push([h.textContent, 'scarto testa nascosta–linea, in spazi del rigo:', scarti]);
  }
  return out; });
for (const e of esito) console.log(e[0], e[2].length ? `${e[1]} ${e[2].join(' ')}` : ''); await writeFile('/tmp/glinea.png', await p.screenshot({ fullPage: true })); await chiudi();
