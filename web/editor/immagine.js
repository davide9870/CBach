// immagine.js — l'esportazione PNG con ciò che la pagina disegna sopra bach: chiavi e armature a metà brano,
// glissandi, segni, legature di portamento. Non sa che cosa sono: prende il foglio di livello.js com'è.
//
//   const byte = await immagine(base);     i byte del PNG
//   const smetti = attaccaImmagine(base);  «Image (PNG)» del menu Export passa di qui; una volta sola per score
//   base.perImmagine                       vero mentre si disegna per il file: chi disegna aiuti per la mano
//                                          (cursori, anteprime, nomi sotto il puntatore) in quel momento non lo fa
//
// L'immagine è quella di bach, stessa misura, con sopra il foglio. Per avere il foglio giusto lo score sullo schermo
// si dispone un attimo con la misura dell'immagine, dall'inizio, e torna com'era prima che si possa vedere.
import { esporta } from '../esporta.js';
import { leggi } from './mostrato.js';

export async function immagine(base) {
  const { motore, oggetto: o, riquadro } = base, { tela } = riquadro, { foglio } = riquadro.livello;
  if (motore.occupato(o)) throw new Error('finish the mouse gesture first');
  const b = esporta(motore, o, 'png'), v = new DataView(b.buffer, b.byteOffset), W = v.getUint32(16), H = v.getUint32(20);
  const sfondo = await createImageBitmap(new Blob([b], { type: 'image/png' })), uscita = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = uscita.getContext('2d');
  c.drawImage(sfondo, 0, 0);
  const w = tela.clientWidth, h = tela.clientHeight, stile = tela.style.cssText, punto = base.punto(), torna = vista(motore, o), superficie = motore.schermo.registra(tela);
  base.perImmagine = true;
  try {
    if (punto) base.mettiPunto(null);
    tela.style.width = `${W}px`; tela.style.height = `${H}px`;
    motore.misura(o, W, H, 1); motore.invia(o, 0, 'scroll horizontal 0'); motore.avanza(0);
    motore.schermo.prepara(superficie, W, H, 1); motore.disegna(o, superficie); for (const f of riquadro.dopo) f(W, H, 1);
    c.drawImage(foglio, 0, 0);
  } finally {
    base.perImmagine = false; tela.style.cssText = stile; motore.schermo.dimentica(superficie); motore.misura(o, w, h, window.devicePixelRatio || 1); torna();
    if (punto) base.mettiPunto(punto); riquadro.disegna();
  }
  const fatto = await new Promise((f) => uscita.toBlob(f, 'image/png')); if (!fatto) throw new Error('the image is too large for this browser');
  return new Uint8Array(await fatto.arrayBuffer());
}
// La misura in cima alla vista, e dove sta: scorrendo all'inizio si perderebbe.
function vista(motore, o) {
  const chiedi = (m) => leggi(motore.chiedi(o, m)?.[0]?.[1] ?? ''), x = (chiedi('dumpmeasurepixelpos')[1] ?? []).map((m) => Number(m[0][0])), [a, b] = chiedi('getdomainpixels').slice(1).map(Number);
  if (!x.length || !(b > a)) return () => {};
  const i = Math.max(0, x.findLastIndex((q) => q <= a + .5)), dove = (x[i] - a) / (b - a);
  return () => { motore.invia(o, 0, `inscreenpos ${dove.toFixed(6)} [${i + 1}]`); motore.avanza(0); };
}

const attaccate = new WeakSet();
export function attaccaImmagine(base) {
  const barra = base.documento?.elemento, menu = barra?.querySelector('select'); if (!menu || attaccate.has(base)) return () => {};
  attaccate.add(base); const fine = new AbortController();
  base.documento.aggiungiEsportazione({ etichetta: 'Image with page drawings', estensione: 'png', crea: () => immagine(base) }); const mia = menu.lastElementChild; mia.hidden = true;
  barra.addEventListener('change', (e) => { const v = menu.selectedOptions[0]; if (e.target === menu && v && !v.hidden && /PNG/.test(v.textContent)) menu.value = mia.value; }, { capture: true, signal: fine.signal });
  return () => { fine.abort(); attaccate.delete(base); mia.remove(); };
}
