// warp-pagina.js — mette il warp del roll nella pagina principale: il pulsante «Warp markers»
// (anche con W), la striscia dei marker e le loro linee.
//
//   creaWarpPagina({ motore, riquadro, barra, documento });
// riquadro: quello del roll; barra: dove sta il pulsante; documento (facoltativo, documento.js):
// un file appena aperto è un'altra musica, e i marker di prima non valgono più.
import { creaLivello } from './livello.js';
import { creaMarkerWarp } from './warp.js';
import { Warp } from './script/warp.js';

export function creaWarpPagina({ motore, riquadro, barra, documento }) {
  const warp = new Warp(motore, riquadro.oggetto), marker = creaMarkerWarp(riquadro, riquadro.livello ??= creaLivello(riquadro), warp);
  const pulsante = document.createElement('button'); pulsante.type = 'button'; pulsante.textContent = 'Warp markers'; pulsante.setAttribute('aria-pressed', 'false');
  pulsante.addEventListener('click', () => { marker.mostra(!marker.visibili); riquadro.tela.focus({ preventScroll: true }); });
  marker.su((si) => { pulsante.setAttribute('aria-pressed', si); pulsante.style.cssText = `white-space:nowrap${si ? ';background:#1a1a1a;color:#fff' : ''}`; });
  barra.append(pulsante);
  documento?.alAprire(() => warp.dimentica());
  return { warp, marker };
}
