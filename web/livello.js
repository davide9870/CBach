// livello.js — disegno trasparente sopra un riquadro di bach, per ciò che bach non ha
// (marker del warp, legature). bach non ne sa nulla. Si ridipinge dopo ogni disegno di bach.
//
//   const livello = creaLivello(riquadro);
//   const togli = livello.aggiungi({
//     disegna(ctx, larghezza, altezza) {},   // coordinate in punti, come in bach
//     giu(x, y, e) {},       // vero: il gesto è suo, bach non lo vede
//     trascina(x, y, e) {}, su(x, y, e) {},  // solo dopo un "giu" suo; su con e.type "pointercancel" se si interrompe
//     muove(x, y, e) {},     // a pulsante alzato; un testo è il cursore CSS da mostrare, e bach non vede il movimento
//     doppio(x, y, e) {},    // vero: è suo
//     prima(e) {},           // ogni tasto, prima di bach; vero: è suo. Per Backspace su un segno scelto qui
//     tasto(e) {},           // solo i tasti che bach non ha usato; vero: è suo
//   });
//   livello.chiedi();        // ridipinge senza ridisegnare bach
// Tutte le funzioni sono facoltative. Vince chi è stato aggiunto per ultimo.
export function creaLivello(riquadro) {
  const { tela } = riquadro, casa = tela.parentElement, fine = new AbortController(), parti = [];
  const foglio = document.createElement('canvas'), ctx = foglio.getContext('2d');
  foglio.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
  foglio.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(casa).position === 'static') casa.style.position = 'relative';
  tela.after(foglio);

  let w = 0, h = 0, d = 1, attesa = 0;
  // Con «da» si riprende dalla parte numero «da» e ci si ferma dopo «tempo» millisecondi: risponde da dove riprendere, o 0.
  function dipingi(quando, da = 0, tempo = Infinity) {
    cancelAnimationFrame(attesa); attesa = 0; if (riquadro.moto?.altrove) return;   // si scorre, o si preparano immagini: ripasserà il disegno vero
    const W = Math.round(w * d), su = tela.su ?? 0, H = su || tela.dataset.fascia ? tela.height : Math.round(h * d);
    const t0 = performance.now(); if (foglio.width !== W || foglio.height !== H) { foglio.width = W; foglio.height = H; da = 0; }
    if (!da) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); } foglio.su = su; foglio.style.objectFit = tela.style.objectFit; foglio.style.objectPosition = tela.style.objectPosition;
    for (let i = da; i < parti.length; i++) { const p = parti[i]; if (!p.disegna) continue; if (i > da && performance.now() - t0 > tempo) return i; ctx.save(); ctx.setTransform(d, 0, 0, d, 0, -su); p.disegna(ctx, w, h); ctx.restore(); }
    return 0;
  }
  // I segni della pagina sono cambiati senza che cambi il brano: le immagini pronte per lo scorrimento hanno quelli di prima.
  const chiedi = () => { riquadro.moto?.scorda?.(); if (w) attesa ||= requestAnimationFrame(dipingi); };
  // Dopo una modifica prima si vede il disegno di bach, poi (un attimo dopo) i segni della pagina. Scorrendo si dipinge subito.
  let brano = null, poi = 0;
  const segui = (...m) => {
    if (riquadro.moto?.dentro) { [w, h, d] = m; brano = riquadro.brano?.(); clearTimeout(poi); poi = 0; dipingi(); return; }
    const uguale = w === m[0] && h === m[1] && d === m[2]; [w, h, d] = m; const ora = riquadro.brano?.();
    if (globalThis.INTERA || !uguale) { clearTimeout(poi); poi = 0; brano = ora; dipingi(); return; }
    if (ora === brano) { if (!poi) dipingi(); return; }
    brano = ora; clearTimeout(poi); poi = setTimeout(() => { poi = 0; dipingi(); }, 30);
  };
  riquadro.dopo.add(segui); riquadro.chiedi();

  // Gli eventi si guardano prima che arrivino alla tela, e solo se sono per la tela.
  const punto = (e) => { const r = tela.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e]; };
  const primo = (nome, ...a) => { for (let i = parti.length - 1; i >= 0; i--) { const v = parti[i][nome]?.(...a); if (v) return [parti[i], v]; } return null; };
  let preso = null, premuto = false, cursore = null;
  const mostra = (c) => {
    if (c !== null) { cursore ??= tela.style.cursor; tela.style.cursor = c; }
    else if (cursore !== null) { tela.style.cursor = cursore; cursore = null; }
  };
  const guarda = (nome, f) => casa.addEventListener(nome, (e) => { if (e.target === tela && f(e)) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, signal: fine.signal });
  guarda('pointerdown', (e) => {
    if (preso) return true;
    if (premuto || e.button !== 0 && e.button !== 2) return false;
    preso = primo('giu', ...punto(e))?.[0] ?? null;
    if (!preso) { premuto = true; return false; }
    tela.focus({ preventScroll: true }); tela.setPointerCapture(e.pointerId); return true;
  });
  guarda('pointermove', (e) => {
    if (preso) { preso.trascina?.(...punto(e)); return true; }
    const c = premuto ? null : primo('muove', ...punto(e)); mostra(c ? c[1] : null); return !!c;
  });
  const alza = (e) => { premuto = false; if (!preso) return false; const p = preso; preso = null; p.su?.(...punto(e)); return true; };
  guarda('pointerup', alza); guarda('pointercancel', alza);
  guarda('dblclick', (e) => !!primo('doppio', ...punto(e)));
  guarda('keydown', (e) => !e.isComposing && !!primo('prima', e));
  // Non in anticipo: interazione.js ferma i tasti che bach ha usato, gli altri arrivano qui.
  casa.addEventListener('keydown', (e) => { if (e.target === tela && !e.defaultPrevented && !e.isComposing && primo('tasto', e)) { e.preventDefault(); e.stopPropagation(); } }, { signal: fine.signal });

  return {
    foglio, chiedi, get premuto() { return premuto; },   // il pulsante è giù su un gesto di bach (nota trascinata, rettangolo di selezione)
    dipingi(W = w, H = h, D = d, da = 0, tempo = Infinity) { const era = [w, h, d]; [w, h, d] = [W, H, D]; try { return dipingi(0, da, tempo); } finally { [w, h, d] = era; } },
    aggiungi(parte) { parti.push(parte); chiedi(); return () => { const i = parti.indexOf(parte); if (i >= 0) parti.splice(i, 1); if (preso === parte) preso = null; chiedi(); }; },
    chiudi() { fine.abort(); cancelAnimationFrame(attesa); riquadro.dopo.delete(segui); mostra(null); foglio.remove(); },
  };
}
