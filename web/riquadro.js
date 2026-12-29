// riquadro.js — un oggetto di bach dentro un elemento della pagina: tiene la
// misura uguale a quella dell'elemento e ridisegna quando bach lo chiede.
const DISEGNO = 0;   // PONTE_CAMBIA_DISEGNO

export function creaRiquadro(motore, oggetto, elemento) {
  const tela = document.createElement('canvas');
  tela.style.cssText = 'display:block;width:100%;height:100%';
  elemento.append(tela);
  const superficie = motore.schermo.registra(tela);
  const dopo = new Set();   // funzioni (larghezza, altezza, densità) chiamate dopo ogni disegno: le usa livello.js
  const prima = new Set();  // funzioni chiamate appena prima di ogni disegno (editor/voci.js)
  let attesa = 0, w = 0, h = 0, d = 0;
  // In Max, cambiando misura alla scatola, bach ricalcola la grandezza con vzoom «Auto» (messaggio "oksize"): il finto Max
  // non lo manda, e il rigo resterebbe grande come prima, per esempio un terzo del normale. Lo si richiede da qui.
  function adatta() {
    motore.misura(oggetto, w, h, d);
    if (/^auto$/i.test(String(motore.leggi(oggetto, 'vzoom')).trim())) motore.cambia(oggetto, 'vzoom', 'Auto');
  }
  function disegna() {
    attesa = 0; if (!w || !h) return;
    // Con altre chiavi o voci bach cambia l'altezza della propria scatola, come in Max: qui comanda la pagina.
    if (Math.abs(motore.altezza(oggetto) - h) > 0.5) adatta();
    for (const f of prima) f();
    motore.schermo.prepara(superficie, w, h, d);
    motore.disegna(oggetto, superficie);
    for (const f of dopo) f(w, h, d);
  }
  const chiedi = () => { attesa ||= requestAnimationFrame(disegna); };
  function misura() {
    const r = elemento.getBoundingClientRect(), nd = window.devicePixelRatio || 1;
    if (r.width === w && r.height === h && nd === d) return;
    [w, h, d] = [r.width, r.height, nd];
    if (w && h) { adatta(); chiedi(); }
  }
  const smetti = motore.su('cambio', (o, cosa) => { if (o === oggetto && cosa === DISEGNO) chiedi(); });
  const occhio = new ResizeObserver(misura); occhio.observe(elemento);
  window.addEventListener('resize', misura); misura();
  return {
    tela, oggetto, chiedi, disegna, prima, dopo,
    chiudi() { smetti(); occhio.disconnect(); window.removeEventListener('resize', misura); cancelAnimationFrame(attesa); motore.schermo.dimentica(superficie); tela.remove(); },
  };
}
