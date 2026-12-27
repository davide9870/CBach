// gruppo-da-nota.mjs — pulsante x:y: il gruppo nasce sulla nota scelta e la sua figura è l'unità (x figure nel tempo di y).
// Le note coperte entrano nel gruppo in ordine, con i loro slot; il resto è pausa. Se non ci stanno, non cambia nulla.
//   CBACH=/percorso/cbach node gruppo-da-nota.mjs     (immagine in /tmp/gruppo.png)
import { writeFile } from 'node:fs/promises';
import { score, corto, parse, S } from './banco.mjs';
import { pagina } from './immagini.mjs';
const mcd = (a, b) => (b ? mcd(b, a % b) : a), fr = (n, d) => { const g = mcd(n, d); return [n / g, d / g]; }, piu = ([a, b], [c, d]) => fr(a * d + c * b, b * d), min = ([a, b], [c, d]) => a * d < c * b, t = ([a, b]) => `${a}/${b}`, leggi = (x) => { const [a, b = 1] = x.split('/').map(Number); return [a, b]; };
function accordi(corpo, misura) { const r = []; let qui = [0, 1]; const giro = (e) => { if (!Array.isArray(e)) return; if (/^-?\d+(\/\d+)?$/.test(e[0])) { const pausa = e[0][0] === '-', d = leggi(e[0].replace('-', '')); r.push({ da: qui, d, pausa, note: e.slice(1).filter(Array.isArray) }); qui = piu(qui, d); } else if (Array.isArray(e[0])) e.forEach(giro); }; parse(corpo).slice(1).filter(Array.isArray)[0].filter(Array.isArray)[misura - 1].slice(1).forEach(giro); return r; }
export function gruppo(corpo, misura, indice, x, y) {
  const a = accordi(corpo, misura), n = a[indice], [un, ud] = n.d, fine = piu(n.da, fr(y * un, ud)), d = fr(y * un, x * ud);
  if (min([1, 1], fine)) return { errore: 'non entra nella misura' };   // qui le misure sono tutte di 4/4
  const coperti = a.filter((q) => !min(q.da, n.da) && min(q.da, fine)); let usate = 0; const pezzi = [];
  for (const q of coperti) { if (min(fine, piu(q.da, q.d))) return { errore: 'una nota esce dal gruppo' }; const [k, r] = fr(q.d[0] * ud, q.d[1] * un); if (r !== 1) return { errore: 'una nota non è un multiplo dell’unità' }; usate += k; if (!q.pausa) pezzi.push([k, q]); else pezzi.push([k, null]); }
  while (usate > x && pezzi.at(-1)?.[1] === null) usate -= pezzi.pop()[0]; if (usate > x) return { errore: 'le note coperte non entrano nel gruppo' };
  for (; usate < x; usate++) pezzi.push([1, null]);
  return { messaggio: `overtype [[1 ${misura} ${t(n.da)}]] [ [ [${pezzi.map(([k, q]) => { const v = t(fr(k * d[0], d[1])); return q ? `[${v} ${q.note.map(S).join(' ')}]` : `[-${v}]`; }).join(' ')}] ] ]` };
}
const T = 'score [ [ [[4 4] [[1/4 60]]] [1/8 [C5 100 0 [slots [22 stacc]]]] [1/8 [Eb5 100]] [1/4 [F5 100]] [1/16 [G5 100]] [1/16 [A5 100]] [1/8 [Bb5 100]] [1/4 [C6 100]] ] ]', immagini = [['Prima', T]];
for (const [nome, i, x, y] of [['3:2 sul primo ottavo', 0, 3, 2], ['5:4 sul primo ottavo', 0, 5, 4], ['3:2 sul quarto (Fa)', 2, 3, 2], ['5:4 sul primo sedicesimo (Sol)', 3, 5, 4], ['6:4 sul primo sedicesimo (Sol)', 3, 6, 4], ['7:4 sul primo ottavo', 0, 7, 4], ['3:2 sull’ultimo quarto (Do)', 6, 3, 2], ['7:8 sul primo ottavo', 0, 7, 8]]) {
  const p = score(T), prima = p.corpo(), g = gruppo(prima, 1, i, x, y); if (g.errore) { console.log(nome, '-> rifiutato:', g.errore); continue; }
  const r = p.m(g.messaggio); console.log(nome, '->', corto(p.corpo()), r.errori, r.avvisi); immagini.push([nome, p.tutto()]); p.m('undo'); console.log('   un annulla riporta com’era:', p.corpo() === prima); p.fine(); }
const { p, chiudi } = await pagina({ opzioni: { viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 } });
await p.evaluate(async (righe) => { const { avvia } = await import('/motore.js'), m = await avvia();
  for (const [titolo, musica] of righe) { const W = 1050, H = 130, h = document.createElement('h3'), c = document.createElement('canvas'), o = m.crea('score'); h.textContent = titolo; h.style.margin = '6px 0'; c.style.cssText = `display:block;width:${W}px;height:${H}px`; document.body.append(h, c);
    m.misura(o, W, H, 2); m.cambia(o, 'showfocus', '0'); m.cambia(o, 'notationfont', 'Bravura'); for (const x of [musica, 'zoom 130']) { m.invia(o, 0, x); m.avanza(500); m.disegna(o); }
    const s = m.schermo.registra(c); for (let i = 0; i < 2; i++) { m.schermo.prepara(s, W, H, 2); m.disegna(o, s); m.avanza(50); } } }, immagini);
await writeFile('/tmp/gruppo.png', await p.screenshot({ fullPage: true })); await chiudi(); process.exit(0);
