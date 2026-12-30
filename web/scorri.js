// scorri.js — scorrere lo score spostando immagini già pronte invece di ridisegnare a ogni passo.
// Una «tessera» è ciò che si vede in un punto del brano: il disegno di bach e i segni della pagina, insieme. Mentre si scorre
// si copiano sulla tela i pezzi delle tessere: la musica dal punto giusto, la colonna a sinistra (nomi e chiavi) sempre ferma.
// Quando manca un pezzo si disegna una tessera nuova. Fermo da poco: disegno vero, uguale a quello di sempre; poi, a riposo,
// si preparano le tessere vicine. bach non cambia: la sua vista si mette a posto con ponte_vista_vai.
const PASSO = 5 / 3;       // punti di musica per punto di rotella, come in bach
const FERMO = 140, RIPOSO = 350, CALMA = 1000, QUANTE = 6, PIXEL = 4e7, LARGA = 1.8;   // al più sei tessere e 40 milioni di pixel; una tessera è larga 1,8 volte ciò che si vede
export function creaScorri({ motore, oggetto, riquadro, finestra, barra }) {
  const { tela } = riquadro, fine = new AbortController(), S = { signal: fine.signal, capture: true, passive: true };
  let larga = 0, messa = null, tessere = [], chiave = '', moto = false, attesa = 0, quieto = 0, riposo = 0, dentro = false, tessera = false, sporco = false, K = 0, a = 0, b = 0, d = 1, w = 0, h = 0, pos = 0, versoX = 1, versoY = 1, traverso = false, mosso = false;
  const conta = { tessere: 0, copie: 0, veri: 0 };
  const foglio = () => riquadro.livello?.foglio, orlo = (x) => Math.round(x * d) / d;
  const ora = () => `${motore.forma(oggetto)} ${tela.clientWidth} ${tela.clientHeight} ${window.devicePixelRatio} ${finestra.clientHeight}`;
  const alto = () => finestra.clientHeight, vedi = () => finestra.scrollTop;
  function misure() {
    const parte = motore.vista(oggetto, 0); [w, h, d] = riquadro.grande();
    [a, b] = (motore.chiedi(oggetto, 'getdomainpixels')?.[0]?.[1] ?? '').split(/\s+/).slice(-2).map(Number);
    K = parte < 1 && b > a ? (b - a) * (1 / parte - 1) : 0; pos = orlo(motore.vista(oggetto, 1) * K);
  }
  const buona = () => { const k = ora(); if (k !== chiave) { butta(); chiave = k; } };
  const libere = [];
  function butta() { if (lavoro?.t) libere.push(lavoro.t.tela); lavoro = null; libere.push(...tessere.map((t) => t.tela)); libere.length = Math.min(libere.length, QUANTE); tessere = []; }
  // bach scrive in un angolo i cents sotto il puntatore e i dati della nota scelta: in una tessera scorrerebbero con la musica. Se
  // possono esserci, ciò che sta sulla tela non diventa una tessera: se ne disegna una senza.
  const scritte = () => Number(motore.leggi(oggetto, 'legend')) > 0 && ((tela.su ?? 0) < 25 * d || (tela.su ?? 0) + tela.height > (h - 40) * d);
  // Le cose che stanno sulla tela adesso, come tessera nel punto px.
  const ritrai = () => { if (!scritte() && !tessere.some((t) => t.px === pos && t.su === (tela.su ?? 0))) fotografa(pos); };
  function fotografa(px, D = d, W = w, intera = true) {
    while (tessere.length && (tessere.length >= QUANTE || tessere.reduce((n, t) => n + t.tela.width * t.tela.height, tela.width * tela.height) > PIXEL)) { let i = 0, m = -1; tessere.forEach((t, k) => { const q = Math.abs(t.px - pos) + 1.5 * Math.abs(t.su / t.D - vedi()); if (q > m) { m = q; i = k; } }); libere.push(tessere.splice(i, 1)[0].tela); }
    const t = { px, D, w: W, b: b + W - w, su: tela.su ?? 0, alta: tela.height, tela: libere.pop() ?? document.createElement('canvas') }, g = t.tela.getContext('2d');
    if (t.tela.width !== tela.width || t.tela.height !== tela.height) { t.tela.width = tela.width; t.tela.height = tela.height; } else g.clearRect(0, 0, tela.width, tela.height);
    g.drawImage(tela, 0, 0); if (!intera) return t; const f = foglio(); if (f) g.drawImage(f, 0, 0); tessere.push(t); return t;
  }
  // La fascia di una tessera che contenga da v0 a v1 (in punti), più avanti nel verso in cui si va.
  function fascia(v0, v1, D) {
    const l = v1 - v0; if (h <= 2.6 * l) return null; // Scorrendo solo di lato basta poco più di ciò che si vede: la tessera costa la metà.
    const q = traverso ? 1.12 : mosso ? 2.4 : 1.8, su = Math.max(0, Math.min(h - q * l, v0 - (traverso ? .06 : versoY > 0 ? .15 : q - 1.15) * l));
    return { oggetto, h, d: D, vista: Math.round(l), su: Math.round(su * D), alta: Math.round(q * l * D) };
  }
  // Porta bach nel punto px. Dopo un cambio di larghezza bach conta ancora con quella vecchia, finché non disegna.
  function va(px) {
    const k = () => { const parte = motore.vista(oggetto, 0), [p, q] = (motore.chiedi(oggetto, 'getdomainpixels')?.[0]?.[1] ?? '').split(/\s+/).slice(-2).map(Number); return parte < 1 && q > p ? (q - p) * (1 / parte - 1) : 0; };
    let l = k(); if (px > l + .5) { motore.vistaVai(oggetto, 1); motore.disegna(oggetto); l = k(); }
    motore.vistaVai(oggetto, l > 0 ? Math.min(1, px / l) : 0);
  }
  // Per un momento bach e la pagina stanno nel punto px, nella fascia f, con quella densità e quella larghezza.
  function nel({ px, f, D, W }, fa) {
    messa = null; larga = W; const altra = D !== d || W !== w; dentro = tessera = true; motore.muovendo = { o: oggetto, px, b: b + W - w, chiave: `${W} ${h}` };
    if (altra) motore.misura(oggetto, W, h, D);
    try { va(px); if (altra && W > w) motore.disegna(oggetto); /* allargato, bach al primo disegno lascia fuori le note del tratto in più */ motore.schermo.fascia = f; riquadro.posa(f); return fa(); }
    finally { dentro = tessera = false; motore.muovendo = null; if (altra) motore.misura(oggetto, w, h, d); larga = w; }
  }
  const soloBach = (D, W) => motore.senzaScritte(oggetto, () => { motore.invia(oggetto, 0, 'refresh'); riquadro.dipingi(D, W); });
  // Sempre a piena finezza: con tessere meno nitide, fermandosi l'immagine sembrava messa a fuoco.
  function progetta(px, v0, v1) {
    const D = d, W = mosso && px !== pos ? Math.round(Math.min(w * LARGA, w + K)) : w; px = Math.max(0, Math.min(K - (W - w), px));
    return { px: px === pos ? px : orlo(px), D, W, f: fascia(v0, v1, D), da: -1, tempo: 0 };
  }
  // Una tessera si fa a pezzetti, uno per fotogramma: prima bach, poi i segni della pagina, a gruppi. Vero quando è finita.
  let lavoro = null; const PEZZO = 9;
  function pezzetto(l, tempo = PEZZO) {
    const t0 = performance.now(); let fine = false;
    nel(l, () => {
      if (l.da < 0) { soloBach(l.D, l.W); l.t = fotografa(l.px, l.D, l.W, false); l.da = 0; if (tempo < Infinity) return; }
      else { const { tela: q } = l.t; if (tela.width !== q.width || tela.height !== q.height) { tela.width = q.width; tela.height = q.height; } tela.su = l.t.su; const g = tela.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(q, 0, 0); g.globalCompositeOperation = 'source-over'; }
      l.da = riquadro.livello?.dipingi(l.W, h, l.D, l.da, tempo) ?? 0; fine = !l.da;
      if (fine) { const F = foglio(); if (F) l.t.tela.getContext('2d').drawImage(F, 0, 0); }
    });
    sporco = true; l.tempo += performance.now() - t0; 
    if (fine) { conta.tessere++; tessere.push(l.t); if (lavoro === l) lavoro = null; }
    return fine;
  }
  const finisci = () => { const l = lavoro; while (lavoro === l && l) pezzetto(l, Infinity); };
  function nuova(px, v0, v1) { const l = progetta(px, v0, v1); while (!pezzetto(l, Infinity)); return l.t; }
  // Il tratto di musica (in punti dall'inizio) che una tessera mostra bene: ai bordi bach taglia ciò che entra e ciò che esce.
  // Nel suo punto esatto invece è buona tutta.
  const da = (t) => t.px + (t.px > 0 && t.px !== pos ? 24 : 0), fino = (t) => (t.px === pos || t.px + t.w - w >= K - .5 ? t.px + t.w - a : Math.floor(t.px + (t.b - a) - 70)), ampia = () => b - a + (mosso ? Math.min(w * (LARGA - 1), K) : 0);
  const copre = (t, x, v0, v1) => da(t) <= x + .01 && fino(t) > x + 1 && t.su <= v0 * t.D + 1 && t.su + t.alta >= v1 * t.D - 1;
  // In anticipo: dove si sarà fra poco, alla velocità di adesso, manca qualcosa? Se sì si comincia quella tessera, un pezzetto per
  // fotogramma, invece di fermarsi a farla tutta quando serve.
  let inAnticipo = false, fermandosi = false, vx = 0, vy = 0, ultimo = null; const ANTICIPO = 420;
  function velocita(t) {
    const u = ultimo; ultimo = { t, x: pos, y: vedi() }; if (!u || t - u.t > 250) { vx = vy = 0; return; }
    const q = Math.max(1, t - u.t), m = Math.min(1, q / 60); vx += ((ultimo.x - u.x) / q - vx) * m; vy += ((ultimo.y - u.y) / q - vy) * m;
  }
  function anticipa() {
    const larga = w - a, l = alto(), P = Math.max(0, Math.min(K, pos + Math.max(-.9 * larga, Math.min(.9 * larga, vx * ANTICIPO)))), v0 = Math.max(0, Math.min(h - l, vedi() + Math.max(-.9 * l, Math.min(.9 * l, vy * ANTICIPO)))), v1 = Math.min(h, v0 + l);
    if (Math.abs(P - pos) < 1 && Math.abs(v0 - vedi()) < 1) return;
    let x = P; for (let n = 0; n < 6 && x < P + larga - 90; n++) {
      const t = tessere.filter((t) => copre(t, x, v0, v1)).sort((p, q) => fino(q) - fino(p))[0]; if (t) { x = fino(t); continue; }
      const e = Math.min(P + larga, ...tessere.filter((t) => da(t) > x && t.su <= v0 * t.D + 1 && t.su + t.alta >= v1 * t.D - 1).map(da)), indietro = e + 80 - ampia();
      lavoro = progetta(versoX < 0 && indietro < x - 30 ? indietro : x - 30, v0, v1); return true;
    }
  }
  function passo(quando) {
    velocita(typeof quando === 'number' ? quando : performance.now()); const fatte = conta.tessere;
    attesa = 0; if (!moto) return; buona();
    if (inAnticipo) { inAnticipo = false; if (!lavoro) anticipa(); if (lavoro) pezzetto(lavoro, 60 /* pezzi più piccoli costano più copie, e si scorre peggio */); }
    const v0 = vedi(), v1 = Math.min(h, v0 + alto()), ampio = w - a, pezzi = []; let x = pos;
    // Solo in verticale: finché ciò che si vede è già sulla tela, la sposta il browser.
    if (messa && messa.pos === pos && messa.chiave === chiave && messa.n === conta.tessere && messa.p0 <= v0 * d + .5 && messa.p1 >= v1 * d - .5) return;
    for (let n = 0; n < 6 && x < pos + ampio - .5; n++) {
      let t = tessere.filter((t) => copre(t, x, v0, v1)).sort((p, q) => q.D - p.D || fino(q) - fino(p))[0];
      if (!t && lavoro) { finisci(); t = tessere.find((t) => copre(t, x, v0, v1)); }
      if (!t) {
        // Tornando indietro la tessera nuova finisce dove comincia quella che c'è già.
        const e = Math.min(pos + ampio, ...tessere.filter((t) => da(t) > x && t.su <= v0 * t.D + 1 && t.su + t.alta >= v1 * t.D - 1).map(da)), indietro = e + 80 - ampia();
        t = nuova(!mosso ? pos : versoX < 0 && indietro < x - 30 ? indietro : x - 30, v0, v1);
      }
      if (!copre(t, x, v0, v1)) { t = nuova(x - 30, v0, v1); if (!copre(t, x, v0, v1)) break; }
      const e = t.px >= pos && fino(t) >= pos + ampio - 90 ? pos + ampio : Math.min(fino(t), pos + ampio);   // l'orlo destro di una tessera più avanti: può mancare solo una nota che sta entrando
      pezzi.push([t, x, e]); x = e;
    }
    // Si copia solo ciò che si vede, con un piccolo margine.
    const tutto = !mosso && pezzi.length, p0 = Math.max(0, tutto ? Math.ceil(Math.max(...pezzi.map(([t]) => t.su / t.D * d))) : Math.floor(v0 * d) - 8), p1 = Math.min(Math.round(h * d), tutto ? Math.floor(Math.min(...pezzi.map(([t]) => (t.su + t.alta) / t.D * d))) : Math.ceil(v1 * d) + 8), g = tela.getContext('2d'), W = Math.round(w * d), H = p1 - p0;
    if (tela.width !== W) tela.width = W; if (tela.height !== H) tela.height = H; tela.su = p0; tela.dataset.fascia = '1'; tela.style.objectFit = 'contain'; tela.style.objectPosition = `0 ${p0 / d}px`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); const f = foglio(); if (f) f.style.visibility = 'hidden';
    const copia = (t, sx, dx, l) => { const r = t.D / d, y0 = Math.max(p0, Math.ceil(t.su / r)), y1 = Math.min(p1, Math.floor((t.su + t.alta) / r)); if (l > 0 && y1 > y0) g.drawImage(t.tela, sx * r, y0 * r - t.su, l * r, (y1 - y0) * r, dx, y0 - p0, l, y1 - y0); };
    const a1 = Math.round(a), A = a1 * d; if (pezzi[0]) copia(pezzi[0][0], 0, 0, A - Math.round(4 * d) * (pos > 0));
    if (pezzi[0] && pos > 0) { const l = Math.round(4 * d); copia(pezzi[0][0], A - l, A - l, l); }
    for (const [t, x0, x1] of pezzi) { const p = Math.round((x0 - pos + a1) * d), q = Math.min(W, Math.round((x1 - pos + a1) * d)); copia(t, Math.round((x0 - t.px + a1) * d), p, q - p); }
    conta.copie++; sporco = true; messa = { pos, chiave, n: conta.tessere, p0, p1 }; if (conta.tessere === fatte && !fermandosi) inAnticipo = true; riquadro.sposta?.(pos, K); for (const f of riquadro.passi) f(pos, w);
  }
  const chiedi = () => { attesa ||= requestAnimationFrame(passo); };
  // Il disegno vero, com'è sempre: bach nel punto giusto e tutti i segni al loro posto.
  function ferma() {
    clearTimeout(quieto); cancelAnimationFrame(attesa); attesa = 0; if (!moto && !sporco) return; const era = moto; moto = false; if (lavoro?.t) libere.push(lavoro.t.tela); lavoro = null; sporco = false; messa = null; conta.veri++;
    dentro = true; try { va(pos); riquadro.tutto(); } finally { dentro = false; }
    const f = foglio(); if (f) f.style.visibility = ''; buona(); if (era) ritrai();
    if (era) { clearTimeout(riposo); riposo = setTimeout(prepara, RIPOSO); }
  }
  // A riposo: due tessere grandi intorno a dove si è, prima verso dove si andava e poi dall'altra parte. Ognuna copre di lato,
  // in verticale e in obliquo. Un pezzetto per volta, e alla fine il disegno vero.
  function prepara() {
    if (moto || dentro) return; if (riquadro.impegnato?.() || !K) { ferma(); return; } buona();
    if (!lavoro) {
      const v0 = vedi(), l = Math.min(alto(), h), largo = w - a, era = [versoX, versoY, traverso, mosso];
      traverso = false; mosso = true;
      for (const s of [1, -1]) {
        [versoX, versoY] = [s * era[0], s * era[1]]; const x = Math.max(0, Math.min(K, pos + versoX * .5 * largo)), y = Math.max(0, Math.min(h - l, v0 + versoY * .7 * l));
        const punti = [[x, v0], [pos, y], [x, y]].flatMap(([x, y]) => [[x + 30, y], [x + largo - 100, y]]);
        if (punti.every(([x, y]) => tessere.some((t) => copre(t, x, y, y + l)))) continue;
        lavoro = progetta(versoX > 0 ? pos - 30 : pos + largo + 80 - ampia(), v0, v0 + l); break;
      }
      [versoX, versoY, traverso, mosso] = era;
    }
    if (lavoro) { pezzetto(lavoro); rimetti(); riposo = setTimeout(prepara, 24); return; }
    if (sporco) ferma();
  }
  // Dopo una tessera fatta a riposo si rimette sulla tela ciò che c'era, senza aspettare il disegno vero.
  function rimetti() { va(pos); const m = moto; moto = true; fermandosi = true; passo(); fermandosi = false; moto = m; clearTimeout(attesa); }
  function parte() {
    clearTimeout(riposo); if (moto) return true; if (riquadro.impegnato?.()) return false;
    if (sporco) { moto = true; return true; }
    if (riquadro.pronto?.() === false) riquadro.disegna(); misure(); if (!K && h <= alto()) return false; buona();
    ritrai(); moto = true; return true;
  }
  // Anche senza aver scorso: aperto un brano o finita una modifica, dopo un po' di calma si preparano le tessere, così il primo gesto parte subito.
  const calmo = () => { if (moto || dentro) return; clearTimeout(riposo); riposo = setTimeout(() => { if (moto || sporco || dentro || riquadro.impegnato?.() || riquadro.pronto?.() === false) return; misure(); if (!K) return; buona(); ritrai(); prepara(); }, CALMA); };
  riquadro.dopo.add(calmo);
  const dopo = () => { clearTimeout(quieto); quieto = setTimeout(ferma, FERMO); chiedi(); };
  for (const n of ['pointerdown', 'keydown']) window.addEventListener(n, () => { clearTimeout(riposo); if (moto || sporco) ferma(); }, S);
  tela.addEventListener('pointermove', () => { if (!moto && sporco) { clearTimeout(riposo); ferma(); } }, S);
  return {
    conta, ferma, get moto() { return moto || dentro; }, get dentro() { return dentro; }, get altrove() { return !dentro && (moto || sporco); }, get tessera() { return tessera; }, get larga() { return tessera ? larga : 0; }, get pos() { if (!moto && !sporco) misure(); return pos; },
    rotella(dx, dy) { if (!parte()) return false; if (dx || dy) { traverso = Math.abs(dy) < .05 * Math.abs(dx); mosso = Math.abs(dx) > .05 * Math.abs(dy); } if (dx) { versoX = Math.sign(dx); pos = orlo(Math.max(0, Math.min(K, pos + dx * PASSO))); } if (dy) { versoY = Math.sign(dy); finestra.scrollTop += dy; } dopo(); return true; },
    vai(posizione) { if (!parte()) return false; traverso = mosso = true; const p = orlo(posizione * K); if (p !== pos) versoX = Math.sign(p - pos); pos = p; dopo(); return true; },
    verticale() { if (dentro) return true; if (!parte()) return false; dopo(); return true; },
    // Un disegno chiesto da altri mentre si scorre: se il brano non è cambiato lo farà «ferma».
    // Anche fra una tessera e l'altra, da fermi: bach è in un altro punto, e si vedrebbe quello, senza i segni della pagina.
    trattieni() { if (!moto && !sporco || dentro) return false; if (ora() === chiave) return true; ferma(); return true; },
    scorda() { if (dentro || !tessere.length && !lavoro) return; butta(); messa = null; if (moto || sporco) ferma(); else calmo(); },
    chiudi() { fine.abort(); riquadro.dopo.delete(calmo); clearTimeout(quieto); clearTimeout(riposo); cancelAnimationFrame(attesa); butta(); },
  };
}
