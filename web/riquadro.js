// riquadro.js — un oggetto di bach dentro un elemento della pagina: tiene la
// misura uguale a quella dell'elemento e ridisegna quando bach lo chiede.
const DISEGNO = 0;   // PONTE_CAMBIA_DISEGNO
// bach lascia vuoti gli ultimi punti a destra della sua scatola. Dove si scorre con le immagini pronte la musica arriva al bordo, e
// fermandosi comparirebbe un margine bianco: lì bach crede la scatola un po' più larga, e la tela taglia ciò che esce.
const OLTRE = 7;

export function creaRiquadro(motore, oggetto, elemento) {
  const tela = document.createElement('canvas');
  tela.style.cssText = 'display:block;width:100%;height:100%';
  elemento.append(tela);
  const superficie = motore.schermo.registra(tela);
  const dopo = new Set();   // funzioni (larghezza, altezza, densità) chiamate dopo ogni disegno: le usa livello.js
  const prima = new Set();  // funzioni chiamate appena prima di ogni disegno (editor/voci.js)
  let attesa = 0, w = 0, h = 0, d = 0, moto = null;
  // In Max, cambiando misura alla scatola, bach ricalcola la grandezza con vzoom «Auto» (messaggio "oksize"): il finto Max
  // non lo manda, e il rigo resterebbe grande come prima, per esempio un terzo del normale. Lo si richiede da qui.
  const scatola = (W = w, D = d) => motore.misura(oggetto, W + (moto ? OLTRE : 0), h, D);
  function adatta() {
    scatola();
    if (/^auto$/i.test(String(motore.leggi(oggetto, 'vzoom')).trim())) motore.cambia(oggetto, 'vzoom', 'Auto');
  }
  // Con molti righi la tela intera sarebbe di decine di milioni di pixel, e così ogni livello di bach: si disegna solo la
  // fascia che si vede, con un margine sopra e sotto. «vedi» (finestra.js) dice da dove a dove si vede, in punti.
  let vedi = null, intera = false;
  function fascia(obbligo = false) {
    const f = motore.schermo.fascia, mia = f?.oggetto === oggetto ? f : null, v = !intera && vedi?.();
    let nuova = null;
    if (v && h > 2.2 * (v[1] - v[0])) {
      const alto = v[1] - v[0], su = Math.max(0, Math.min(h - 1.8 * alto, v[0] - .4 * alto));
      // Finché ciò che si vede sta dentro, la fascia resta dov'è: muoverla vuol dire ridisegnare tutto.
      if (mia && !obbligo && mia.h === h && mia.d === d && mia.vista === Math.round(alto) && mia.su <= v[0] * d + 1 && mia.su + mia.alta >= v[1] * d - 1) return false;
      nuova = { oggetto, h, d, vista: Math.round(alto), su: Math.round(su * d), alta: Math.round(1.8 * alto * d) };
    } else if (!mia) return false;
    motore.schermo.fascia = nuova; tela.dataset.fascia = nuova ? '1' : '';
    tela.style.objectFit = nuova ? 'contain' : ''; tela.style.objectPosition = nuova ? `0 ${nuova.su / d}px` : '';
    motore.invia(oggetto, 0, 'refresh');   // bach tiene i livelli già disegnati, che sono della fascia di prima
    return true;
  }
  const posa = (f) => { tela.dataset.fascia = f ? '1' : ''; tela.style.objectFit = f ? 'contain' : ''; tela.style.objectPosition = f ? `0 ${f.su / d}px` : ''; };
  // solo bach, sulla tela, nella fascia e nel punto che ci sono adesso.
  function dipingi(dd = d, W = w) { for (const f of prima) f(); motore.schermo.prepara(superficie, W, h, dd); motore.disegna(oggetto, superficie); }
  function disegna() {
    attesa = 0; if (!w || !h || moto?.trattieni()) return;
    // Con altre chiavi o voci bach cambia l'altezza della propria scatola, come in Max: qui comanda la pagina.
    if (Math.abs(motore.altezza(oggetto) - h) > 0.5) adatta();
    fascia(); for (const f of prima) f();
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
    tela, oggetto, chiedi, disegna, prima, dopo, posa, dipingi, passi: new Set(), pronto: () => !attesa, larga: () => moto?.larga || tela.clientWidth,   // quanto è largo ciò che si disegna adesso
    // I punti in verticale che si stanno disegnando adesso, o null se è tutta la scatola.
    banda: () => { const f = motore.schermo.fascia; return f && tela.dataset.fascia ? [f.su / f.d, (f.su + f.alta) / f.d] : null; }, grande: () => [w, h, d], tutto() { cancelAnimationFrame(attesa); attesa = 0; fascia(true); disegna(); },
    get moto() { return moto; }, set moto(m) { const era = !!moto; moto = m; if (era !== !!m && w && h) { scatola(); chiedi(); } }, scatola, brano: () => motore.brano?.(oggetto),
    guarda(f) { vedi = f; chiedi(); },
    scorso() { if (moto?.verticale()) return; if (fascia()) chiedi(); },              // il riquadro è scorso in verticale
    tutta(si) { intera = si; fascia(true); },          // immagine.js: la tela intera per un momento
    chiudi() { smetti(); occhio.disconnect(); window.removeEventListener('resize', misura); cancelAnimationFrame(attesa); motore.schermo.dimentica(superficie); tela.remove(); },
  };
}
