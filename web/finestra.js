// finestra.js — lo score in un riquadro con le sue due barre, indipendenti dalla pagina.
// In verticale scorre il riquadro, alto quanto ci sta nello schermo; in orizzontale la
// musica la muove bach, e la barra qui sotto dice e cambia dove si è.
import { creaScorri } from './scorri.js';
export function creaFinestra({ motore, oggetto, riquadro, casa }) {
  const finestra = document.createElement('div'), barra = document.createElement('div'), lungo = document.createElement('div');
  finestra.className = 'finestra'; barra.className = 'barra-o'; barra.setAttribute('aria-label', 'Horizontal scroll');
  casa.before(finestra); finestra.append(casa); finestra.after(barra); barra.append(lungo);
  // Chi mette comandi «prima del riquadro» (barre, righello delle misure) li mette fuori da ciò che scorre.
  casa.before = (...cose) => finestra.before(...cose);
  const fine = new AbortController();

  // Quanto ci sta: lo schermo meno ciò che sta sopra il riquadro (fino a 220 punti) e la barra sotto.
  function alta() {
    const sopra = Math.min(finestra.getBoundingClientRect().top + window.scrollY, 220);
    finestra.style.maxHeight = `${Math.max(300, window.innerHeight - sopra - 30)}px`;
  }
  let messo = 0;
  function allinea() {
    const parte = motore.vista(oggetto, 0), larga = barra.clientWidth;
    lungo.style.width = parte < 1 ? `${Math.min(larga / parte, 1e7)}px` : '100%';
    barra.scrollLeft = parte < 1 ? motore.vista(oggetto, 1) * (barra.scrollWidth - larga) : 0;
    messo = barra.scrollLeft;
    alta();
  }
  barra.addEventListener('scroll', () => {
    const corsa = barra.scrollWidth - barra.clientWidth;
    if (corsa <= 0 || Math.abs(barra.scrollLeft - messo) < 1.5) return;   // l'abbiamo mossa noi
    messo = barra.scrollLeft; if (moto?.vai(barra.scrollLeft / corsa)) return; motore.vistaVai(oggetto, barra.scrollLeft / corsa); riquadro.chiedi();
  }, { signal: fine.signal });
  const moto = globalThis.INTERA ? null : creaScorri({ motore, oggetto, riquadro, finestra, barra }); riquadro.moto = moto;
  riquadro.sposta = (pos, K) => { const x = K ? pos / K * (barra.scrollWidth - barra.clientWidth) : 0; if (Math.abs(barra.scrollLeft - x) > .5) { barra.scrollLeft = x; messo = barra.scrollLeft; } };
  riquadro.dopo.add(allinea);
  riquadro.guarda(() => [finestra.scrollTop, finestra.scrollTop + finestra.clientHeight]);
  finestra.addEventListener('scroll', () => riquadro.scorso(), { signal: fine.signal, passive: true });
  window.addEventListener('resize', alta, { signal: fine.signal });
  alta();
  return { chiudi() { fine.abort(); moto?.chiudi(); riquadro.moto = null; riquadro.dopo.delete(allinea); riquadro.guarda(null); barra.remove(); } };
}
