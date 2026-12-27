// chiave-sopra.mjs — chiave e armatura diverse da una misura in poi, senza cambiare i dati:
// due score con la stessa llll, il secondo (nascosto) con altre chiavi; la pagina mostra il secondo da quella misura.
import { writeFile } from 'node:fs/promises';
import { pagina } from './immagini.mjs';
const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 } });
const esito = await p.evaluate(async () => {
  const { avvia } = await import('/motore.js'), m = await avvia(), W = 1050, H = 170, K = 2, usc = []; m.su('uscita', (o, n, t) => usc.push(t));
  const musica = '[ [ [[4 4] [[1/4 60]]] [1/4 [E5 100]] [1/4 [G5 100]] [1/2 [Bb5 100 0 [slots [22 stacc] [24 dolce]]]] ] [ [[4 4]] [1/8 [C5 100]] [1/8 [A4 100]] [1/4 [F#4 100]] [1/2 [D5 100]] ] [ [[4 4]] [1/8 [C4 100]] [1/8 [D4 100]] [1/8 [E4 100]] [1/8 [F#4 100]] [1/4 [G4 100]] [1/4 [Bb3 100 0 [slots [22 acc]]]] ] [ [[4 4]] [1/2 [C4 100] [G4 100]] [1/2 [A3 100]] ] ]';
  const fai = (titolo, chiave, arm) => { const h = document.createElement('h3'), t = document.createElement('canvas'), o = m.crea('score'); h.textContent = titolo; t.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, t); m.misura(o, W, H, K); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura');
    for (const x of [`score [clefs ${chiave}] [keys ${arm}] ${musica}`, 'zoom 130']) { const r = m.invia(o, 0, x); if (r.esito) usc.push('ERR ' + r.errore); m.avanza(600); m.disegna(o); }
    const s = m.schermo.registra(t); for (let i = 0; i < 2; i++) { m.schermo.prepara(s, W, H, K); m.disegna(o, s); m.avanza(50); }
    usc.length = 0; m.invia(o, 0, 'dumpmeasurepixelpos'); m.avanza(0); const mis = usc[0];
    const px = [1, 2, 3, 4].map((n) => { usc.length = 0; m.invia(o, 0, `timetopixel [1 ${n} 1/4]`); m.avanza(0); return usc[0]; }); return { t, mis, px, o }; };
  const a = fai('1. Score vero: chiave di violino, Do maggiore', 'G', 'CM'), b = fai('2. Copia nascosta: stessa llll, chiave di basso, Re maggiore', 'F', 'DM');
  // Pagina: misure 1-2 dallo score vero, poi chiave e armatura nuove, poi misure 3-4 dalla copia.
  const num = (r) => r.mis.match(/-?\d+(\.\d+)?/g).map(Number), A = num(a), B = num(b), cambio = 3, xa = A[(cambio - 1) * 4], xb = B[(cambio - 1) * 4], y0 = A[2], y1 = A[3], largo = 58;
  const h = document.createElement('h3'), t = document.createElement('canvas'); h.textContent = '3. Come si vedrebbe: dalla misura 3 la pagina mostra la copia, con «rit.» e «Lento» disegnati dalla pagina'; document.body.append(h, t);
  t.width = W * K; t.height = H * K; t.style.cssText = `display:block;width:${W}px;height:${H}px`; const c = t.getContext('2d'); c.scale(K, K); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.drawImage(a.t, 0, 0, (xa + 1) * K, H * K, 0, 0, xa + 1, H);
  c.drawImage(b.t, (xb + 1) * K, 0, (W - xb - 1 - largo) * K, H * K, xa + 1 + largo, 0, W - xb - 1 - largo, H);
  const passo = (y1 - y0) / 4; c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(xa, y0 + i * passo); c.lineTo(xa + largo + 2, y0 + i * passo); c.stroke(); }
  // Chiave e diesis copiati dalla copia: stesso font, stessa grandezza.
  const da = 6, w = 48; c.save(); c.globalCompositeOperation = 'multiply'; c.drawImage(b.t, da * K, (y0 - 4) * K, w * K, (y1 - y0 + 8) * K, xa + 5, y0 - 4, w, y1 - y0 + 8); c.restore();
  c.font = 'italic 14px serif'; c.fillText('rit.', 240, y0 - 22); c.font = 'bold 14px serif'; c.fillText('Lento', xa + 6, y0 - 22);
  return { a: A, b: B };
});
console.log(JSON.stringify(esito, null, 1)); console.log(errori);
await writeFile('/tmp/chiave1.png', await p.screenshot({ fullPage: true })); await chiudi();
