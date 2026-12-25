// pagina.js — aggiunge il warp alla pagina di prova. Mostra anche come lo si usa in una pagina:
// un livello per riquadro, uno script Warp per roll, i marker, il pulsante.
import { creaLivello } from './livello.js';
import { creaMarkerWarp } from './warp.js';
import { Warp } from './script/warp.js';
while (!window.ascolto || !document.querySelector('#roll')?.parentElement.querySelector('button[aria-pressed=true]')) await new Promise((f) => setTimeout(f, 50));
document.querySelector('section[aria-label=Score]').style.display = 'none';
const riquadro = riquadri.roll, warp = new Warp(motore, riquadro.oggetto), marker = creaMarkerWarp(riquadro, creaLivello(riquadro), warp);
const pulsante = document.createElement('button'); pulsante.type = 'button'; pulsante.textContent = 'Warp markers'; pulsante.setAttribute('aria-pressed', 'false');
pulsante.addEventListener('click', () => { marker.mostra(!marker.visibili); riquadro.tela.focus({ preventScroll: true }); });
marker.su((si) => { pulsante.setAttribute('aria-pressed', si); pulsante.style.cssText = si ? 'background:#1a1a1a;color:#fff' : ''; });
const riga = document.getElementById('roll').parentElement.firstElementChild; riga.append(pulsante);
// Un altro esempio è un'altra musica: si riparte senza marker.
for (const b of riga.querySelectorAll('button')) if (b !== pulsante) b.addEventListener('click', () => warp.dimentica());
Object.assign(window, { warp, marker }); marker.mostra(true);
