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
import { leggiFermo } from '../script/llll.js';

export async function immagine(base) {
  const { motore, oggetto: o, riquadro } = base, { tela } = riquadro, { foglio } = riquadro.livello;
  if (motore.occupato(o)) throw new Error('finish the mouse gesture first');
  // bach dispone il brano mentre disegna: dopo ogni cambio di misura o di posto serve un disegno prima di fidarsi.
  // Anche le parti cambiano la disposizione mentre disegnano (il posto dell'armatura a inizio rigo): si disegna con loro.
  const sistema = () => { for (let n = 0; n < 2; n++) { motore.avanza(0); riquadro.disegna(); } };
  riquadro.tutta(true); base.spazioFermo = true;   // spazio.js aspetta: con la misura dell'immagine cambierebbe lo spazio fra i righi, e non tornerebbe uguale
  try {
  const torna = vista(motore, o, sistema), lascia = fermaVerticale(motore, o, sistema); motore.invia(o, 0, 'scroll horizontal 0'); sistema();
  const b = esporta(motore, o, 'png'), v = new DataView(b.buffer, b.byteOffset), W = v.getUint32(16), H = v.getUint32(20);
  const sfondo = await createImageBitmap(new Blob([b], { type: 'image/png' })), uscita = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = uscita.getContext('2d');
  c.drawImage(sfondo, 0, 0);
  const w = tela.clientWidth, h = tela.clientHeight, stile = tela.style.cssText, punto = base.punto(), superficie = motore.schermo.registra(tela);
  base.perImmagine = true;
  try {
    if (punto) base.mettiPunto(null);
    tela.style.width = `${W}px`; tela.style.height = `${H}px`;
    motore.misura(o, W, H, 1); motore.avanza(0); motore.disegna(o); motore.invia(o, 0, 'scroll horizontal 0'); motore.avanza(0);
    motore.schermo.prepara(superficie, W, H, 1); motore.disegna(o, superficie);
    c0(tela).drawImage(sfondo, 0, 0);   // chi copia pezzi della tela trova l'immagine intera, non solo ciò che stava nel riquadro
    for (const f of riquadro.dopo) f(W, H, 1);
    c.drawImage(foglio, 0, 0);
  } finally {
    base.perImmagine = false; tela.style.cssText = stile; motore.schermo.dimentica(superficie); motore.misura(o, w, h, window.devicePixelRatio || 1); lascia(); sistema(); torna();
    // bach tiene i livelli già disegnati, con le stanghette e il posto dell'armatura di un attimo prima: «refresh» li rifà.
    if (punto) base.mettiPunto(punto); for (let n = 0; n < 2; n++) { motore.invia(o, 0, ' refresh'); motore.avanza(0); riquadro.disegna(); }
  }
  const fatto = await new Promise((f) => uscita.toBlob(f, 'image/png')); if (!fatto) throw new Error('the image is too large for this browser');
  return new Uint8Array(await fatto.arrayBuffer());
  } finally { base.spazioFermo = false; riquadro.tutta(false); riquadro.chiedi(); }
}
// Con vzoom «Auto» bach sceglie la grandezza dalla scatola e può cambiarla a metà strada: immagine e foglio non
// coinciderebbero. Per il tempo dell'esportazione si scrive il numero che vale adesso.
function fermaVerticale(motore, o, sistema) {
  const prima = motore.leggi(o, 'vzoom'); if (Number.parseFloat(prima) > 0) return () => {};
  const alto = () => { const r = leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '')[1]?.[0]?.[1]; return r ? r[1] - r[0] : 0; }, ora = alto();
  motore.cambia(o, 'vzoom', '100'); sistema(); const cento = alto();
  if (ora > 0 && cento > 0) { motore.cambia(o, 'vzoom', String(Math.round(ora / cento * 1e4) / 100)); sistema(); }
  return () => motore.cambia(o, 'vzoom', prima);
}
const c0 = (tela) => { const c = tela.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); return c; };
// La misura in cima alla vista, e dove sta: scorrendo all'inizio si perderebbe.
function vista(motore, o, sistema) {
  const chiedi = (m) => leggi(motore.chiedi(o, m)?.[0]?.[1] ?? ''), misure = () => (chiedi('dumpmeasurepixelpos')[1] ?? []).map((m) => Number(m[0][0])), x = misure(), [a, b] = chiedi('getdomainpixels').slice(1).map(Number);
  if (!x.length || !(b > a)) return () => {};
  const i = Math.max(0, x.findLastIndex((q) => q <= a + .5));
  // inscreenpos sbaglia di una frazione di punto: si ripete finché torna, perché può cambiare anche il posto dell'armatura.
  return () => { let dove = x[i]; for (let n = 0; n < 8 && (!n || Math.abs(x[i] - misure()[i]) > .001); n++) { motore.invia(o, 0, `inscreenpos ${((dove - a) / (b - a)).toFixed(9)} [${i + 1}]`); sistema(); dove += x[i] - misure()[i]; } };
}

const attaccate = new WeakSet();
export function attaccaImmagine(base) {
  const barra = base.documento?.elemento, menu = barra?.querySelector('select'); if (!menu || attaccate.has(base)) return () => {};
  attaccate.add(base); const fine = new AbortController();
  base.documento.aggiungiEsportazione({ etichetta: 'Image with page drawings', estensione: 'png', crea: () => immagine(base) }); const mia = menu.lastElementChild; mia.hidden = true;
  barra.addEventListener('change', (e) => { const v = menu.selectedOptions[0]; if (e.target === menu && v && !v.hidden && /PNG/.test(v.textContent)) menu.value = mia.value; }, { capture: true, signal: fine.signal });
  return () => { fine.abort(); attaccate.delete(base); mia.remove(); };
}
