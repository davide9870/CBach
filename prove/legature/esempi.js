// Aggiunge alla pagina vera le legature e alcuni esempi, per provarle a mano.
import { creaLivello } from './livello.js';
import { creaLegature } from './script/legature.js';
import { creaDurate, REGOLE } from './script/durate.js';
import { creaArchi, creaRegole } from './legature.js';

const n = (t, c, d, v = 100) => `[ ${t}. [ ${c}. ${d}. ${v} ] ]`;
const voce = (note, d, passo, primo = 0) => `[ ${note.map((c, i) => n(primo + i * passo, c, d)).join(' ')} ]`;
const ESEMPI = {
  roll: [
    ['Melody', `roll ${voce([6000, 6400, 6700, 7200, 7100, 6700, 6900, 6500, 6400, 6200, 6000], 500, 500)}`, [['1 1', '1 5'], ['1 5', '1 8'], ['1 8', '1 11']]],
    ['Gaps: 0, 60, 100, 300 ms', `roll [ ${n(0, 6000, 500)} ${n(500, 6400, 440)} ${n(1000, 6700, 400)} ${n(1500, 7200, 200)} ${n(2000, 6700, 600)} ]`, [['1 1', '1 5']]],
    ['Two voices, microtones', `roll ${voce([7250, 7100, 6925, 6750, 6900], 480, 500)} ${voce([5000, 5325, 5500, 5250, 5000], 500, 500)}`, [['1 1', '1 3'], ['1 3', '1 5'], ['2 1', '2 5']]],
  ],
  score: [
    ['Melody', 'score [ [ [ [ 4 4 ] [ [ 1/4 96 ] ] ] [ 1/8 [ 6000. 100 ] ] [ 1/8 [ 6200. 100 ] ] [ 1/8 [ 6400. 100 ] ] [ 1/8 [ 6600. 100 ] ] [ 1/4 [ 7200. 100 ] ] [ 1/4 [ 7900. 100 ] ] ] [ [ [ 4 4 ] ] [ 1/4 [ 8100. 100 ] ] [ 1/8 [ 7700. 100 ] ] [ 1/8 [ 7400. 100 ] ] [ 1/4 [ 7100. 100 ] ] [ -1/8 ] [ 1/8 [ 6700. 100 ] ] ] [ [ [ 4 4 ] ] [ 1/4 [ 6500. 100 1 ] ] [ 1/16 [ 6500. 100 ] ] [ 3/16 [ 6350. 100 ] ] [ 1/2 [ 6000. 100 ] [ 6400. 100 ] ] ] ]', [['1 1 1', '1 1 6'], ['1 2 1', '1 2 4'], ['1 3 1', '1 3 4']]],
    ['Two voices', 'score [ [ [ [ 3 4 ] ] [ 1/4 [ 7200. 100 ] ] [ 1/4 [ 7600. 100 ] ] [ 1/4 [ 7400. 100 ] ] ] [ [ [ 3 4 ] ] [ 1/2 [ 7100. 100 ] ] [ 1/4 [ 6700. 100 ] ] ] ] [ [ [ [ 3 4 ] ] [ 3/4 [ 5200. 100 ] ] ] [ [ [ 3 4 ] ] [ 1/4 [ 5000. 100 ] ] [ 1/4 [ 4800. 100 ] ] [ 1/4 [ 4300. 100 ] ] ] ]', [['1 1 1', '1 2 2'], ['2 1 1', '2 2 3']]],
  ],
};
while (!window.ascolto) await new Promise((f) => setTimeout(f, 50));
const { motore, ascolto, riquadri } = window; window.archi = {};
// L'ascolto rifà l'elenco delle note a ogni ridisegno, e nel farlo bach scorre la vista all'inizio. Finché non
// è corretto nel ponte (vedi DIARIO.md, Filo 6L) qui catchplay, che segue il cursore, è acceso solo mentre si suona.
for (const { oggetto } of Object.values(riquadri)) motore.cambia(oggetto, 'catchplay', '0');
motore.su('uscita', (o, n, testo) => { const p = testo.split(' ', 1)[0]; if (n !== (o === riquadri.roll.oggetto ? 6 : 7)) return; if (p === 'play') motore.cambia(o, 'catchplay', '1'); else if (['stop', 'pause', 'end'].includes(p)) motore.cambia(o, 'catchplay', '0'); });
window.archi = {}; window.legature = {}; window.livelli = {};
for (const tipo of ['roll', 'score']) {
  const riquadro = riquadri[tipo], o = riquadro.oggetto, l = legature[tipo] = creaLegature(motore, o, tipo), casa = document.getElementById(tipo);
  const livello = livelli[tipo] = creaLivello(riquadro); archi[tipo] = creaArchi({ motore, riquadro, livello, legature: l });
  const riga = document.createElement('div'); riga.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap';
  const apri = window[`apri_${tipo}`] = (i) => {
    const [, testo, coppie] = ESEMPI[tipo][i], r = casa.getBoundingClientRect(); ascolto.ferma(o);
    motore.invia(o, 0, 'clear'); motore.invia(o, 0, testo); motore.misura(o, r.width, r.height, devicePixelRatio); motore.avanza(0); motore.disegna(o);
    for (const c of coppie) { motore.invia(o, 0, 'clearselection'); for (const q of c) motore.invia(o, 0, 'sel chord ' + q); l.comanda(); }
    motore.invia(o, 0, 'clearselection'); motore.invia(o, 0, 'setcursor 0'); motore.avanza(0); riquadro.chiedi();
  };
  ESEMPI[tipo].forEach(([nome], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = nome; b.addEventListener('click', () => { apri(i); riquadro.tela.focus({ preventScroll: true }); }); riga.append(b); });
  casa.before(riga); apri(0);
}
ascolto.modificatori.push(creaDurate((o) => Object.values(legature).find((l) => l.oggetto === o), REGOLE));
document.querySelector('section').before(creaRegole(REGOLE));
window.legaturePronte = true;
