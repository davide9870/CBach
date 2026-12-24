// legature.js — gli archi di portamento sopra bach: disegno, clic, tasti e menu.
// Quali archi esistono lo decide script/legature.js.
//
//   const legature = creaLegature(motore, oggetto, tipo);
//   const archi = creaArchi({ motore, riquadro, livello, legature });   // livello: creaLivello(riquadro)
//   archi.chiudi();
import { creaMenu } from './interazione.js';

const SPAZIO = .3, LARGO = 5;   // distanza da ciò che sta sotto, in larghezze di testa; mira del clic, in punti
const rgba = (t, altro) => { const v = (t ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };

// ---- Forma. verso: -1 sopra le note, 1 sotto. Dà le curve, di solito una; una per rigo se l'arco va a capo.
// seguente: l'accordo dopo l'arco; molto rimpiccioliti, le sue alterazioni arrivano sopra l'ultima nota.
export function forma(accordi, tipo, lato = null, seguente = null) {
  if (accordi.length < 2) return [];
  const gambi = new Set(accordi.map((a) => a.gambo).filter(Boolean));
  const verso = lato ? (lato === 'above' ? -1 : 1) : tipo === 'score' && gambi.size === 1 && gambi.has(1) ? 1 : -1;
  const righi = Map.groupBy(accordi, (a) => a.sistema), curve = [];
  for (const [n, qui] of [...righi].sort((a, b) => a[0] - b[0])) curve.push(curva(qui, verso, qui[0] === accordi[0], qui.at(-1) === accordi.at(-1), seguente?.sistema === n ? seguente.alterazioni : []));
  return curve;
}
function curva(accordi, verso, comincia, finisce, vicine) {
  const testa = accordi[0].note[0][2] || 8, largo = Math.max(...accordi.flatMap((a) => a.note.map((n) => n[2])), testa * .5);
  // Un estremo sta al centro della testa, o sul gambo se è da quella parte.
  const punto = (a) => {
    const n = verso < 0 ? a.note.at(-1) : a.note[0], gambo = a.gambo && a.gambo === -verso;
    return [gambo ? a.x : n[0], (verso < 0 ? a.alto : a.basso) + verso * SPAZIO * largo];
  };
  let [x0, y0] = punto(accordi[0]), [x1, y1] = punto(accordi.at(-1));
  // Va a capo: qui l'arco comincia o finisce fuori dal rigo, un poco oltre l'ultima nota.
  if (!comincia) { x0 -= 3 * largo; if (accordi.length === 1) y0 = y1; }
  if (!finisce) { x1 += 3 * largo; if (accordi.length === 1) y1 = y0; }
  const L = Math.max(1, x1 - x0), piega = .28, base = largo * (.7 + Math.min(1.5, .04 * L / largo));
  // Ciò che la curva deve lasciare fuori: angoli di teste, gambi e alterazioni.
  const ostacoli = [], metti = (x, y) => { if (x > x0 - .15 * largo && x < x1 + .15 * largo) ostacoli.push([Math.max(x0, Math.min(x1, x)), y]); };
  const segni = (l) => { for (const [s, su, d, giu] of l) for (const x of [s, (s + d) / 2, d]) metti(x, verso < 0 ? su : giu); };
  segni(vicine);
  accordi.forEach((a, i) => {
    const primo = comincia && i === 0, ultimo = finisce && i === accordi.length - 1, y = verso < 0 ? a.alto : a.basso;
    if (!primo) segni(a.alterazioni);
    for (const [x, ny, w] of a.note) { const t = ny + verso * w * .42; for (const d of primo ? [.5] : ultimo ? [-.5] : [-.5, 0, .5]) metti(x + d * w, t); }
    if (!primo && !ultimo) { const xs = a.gambo ? [a.x - .15 * largo, a.x + .15 * largo] : []; for (const x of [...xs, a.note[0][0]]) metti(x, y); }
    else if (a.gambo && a.gambo !== -verso) metti(a.x, ny0(a, verso, largo));
  });
  // Altezza dei due punti di controllo e, se non basta, degli estremi: la correzione più
  // piccola che lascia fuori ogni ostacolo. Si corregge ogni volta quello che manca di più.
  const v = [0, base, base, 0], peso = [.06, 1, 1, .06];
  const righe = ostacoli.map(([x, y]) => {
    let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (ascissa(m, piega) * L + x0 < x) a = m; else b = m; }
    const t = (a + b) / 2, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], linea = y0 + (y1 - y0) * ascissa(t, piega);
    return { c, serve: verso * (y - linea) + SPAZIO * .8 * largo };
  });
  for (let giro = 0; giro < 400; giro++) {
    let peggio = null, manca = .05;
    for (const r of righe) { const m = r.serve - r.c.reduce((s, c, i) => s + c * v[i], 0); if (m > manca) { manca = m; peggio = r; } }
    if (!peggio) break;
    const n = peggio.c.reduce((s, c, i) => s + c * c * peso[i], 0); peggio.c.forEach((c, i) => { v[i] += manca * peso[i] * c / n; });
  }
  const y = (q, h) => y0 + (y1 - y0) * q + verso * h;
  return { verso, spessore: largo * .2, p: [x0, y(0, v[0]), x0 + piega * L, y(piega, v[1]), x0 + (1 - piega) * L, y(1 - piega, v[2]), x1, y(1, v[3])] };
}
const ny0 = (a, verso, largo) => (verso < 0 ? a.note.at(-1)[1] - largo * .42 : a.note[0][1] + largo * .42);
const ascissa = (t, k) => { const u = 1 - t; return 3 * u * u * t * k + 3 * u * t * t * (1 - k) + t * t * t; };
const sulla = ([a, b, c, d, e, f, g, h], t) => { const u = 1 - t, q = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [q[0] * a + q[1] * c + q[2] * e + q[3] * g, q[0] * b + q[1] * d + q[2] * f + q[3] * h]; };

// ---- Sopra il riquadro
export function creaArchi({ motore, riquadro, livello, legature }) {
  const { oggetto, tela } = riquadro, casa = tela.parentElement, fine = new AbortController();
  let disegnati = [], scelto = null, menu = null;
  function disegna(ctx, w, h) {
    legature.aggiorna(); legature.completa();
    if (scelto !== null && !legature.archi.some((x) => x.id === scelto)) scelto = null;
    disegnati = []; if (!legature.archi.length) return;
    const nero = rgba(motore.leggi(oggetto, 'notecolor'), '#000'), rosso = rgba(motore.leggi(oggetto, 'selectioncolor'), '#c00');
    for (const x of legature.archi) {
      const dopo = legature.accordi[x.fine.posto + 1], altro = dopo?.voce === x.voce ? dopo : null;
      const { sinistra, accordi } = motore.posizioni(oggetto, x.inizio.id, (altro ?? x.fine).id), seguente = altro && accordi.at(-1)?.id === altro.id ? accordi.pop() : null; if (accordi.length < 2) continue;
      const curve = forma(accordi, legature.tipo, x.lato, seguente); disegnati.push({ x, curve });
      ctx.save(); ctx.beginPath(); ctx.rect(sinistra - 2, 0, w, h); ctx.clip();
      ctx.fillStyle = ctx.strokeStyle = x.id === scelto ? rosso : nero; ctx.lineJoin = 'round';
      for (const { p, spessore: s, verso } of curve) {
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(...p.slice(2));
        ctx.bezierCurveTo(p[4], p[5] + verso * s, p[2], p[3] + verso * s, p[0], p[1]); ctx.closePath();
        ctx.lineWidth = s * .35; ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function sotto(x, y) {
    let meglio = null, d = LARGO;
    for (const q of disegnati) for (const { p } of q.curve) {
      if (x < Math.min(p[0], p[6]) - LARGO || x > Math.max(p[0], p[6]) + LARGO) continue;
      const n = Math.max(24, Math.min(400, Math.abs(p[6] - p[0]) / 4)); let prima = sulla(p, 0);
      for (let i = 1; i <= n; i++) {   // distanza dal segmento
        const ora = sulla(p, i / n), [ax, ay] = prima, dx = ora[0] - ax, dy = ora[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), r = Math.hypot(ax + t * dx - x, ay + t * dy - y);
        if (r < d) { d = r; meglio = q.x; } prima = ora;
      }
    }
    return meglio;
  }
  const scegli = (id) => { if (id !== scelto) { scelto = id; livello.chiedi(); } };
  const semplice = (e) => !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey;
  function apriMenu(x, e) {
    const segno = (l) => x.lato === l || undefined;
    menu?.via(); menu = creaMenu([{ testo: 'Above', id: 1, segno: segno('above') }, { testo: 'Below', id: 2, segno: segno('below') }, { testo: 'Automatic side', id: 3, segno: segno(null) }, { linea: true }, { testo: 'Delete slur', id: 4 }],
      e.clientX, e.clientY, (id) => { menu = null; if (id === 4) legature.togli(x.id); else if (id) legature.lato(x.id, [, 'above', 'below', 'auto'][id]); motore.avanza(0); livello.chiedi(); tela.focus({ preventScroll: true }); });
  }
  const togli = livello.aggiungi({
    disegna,
    giu(x, y, e) {
      const q = semplice(e) || e.button === 2 ? sotto(x, y) : null; scegli(q?.id ?? null); if (!q) return false;
      motore.invia(oggetto, 0, 'clearselection'); motore.avanza(0);   // così Backspace riguarda solo l'arco
      if (e.button === 2) apriMenu(q, e);
      return true;
    },
    doppio: (x, y) => !!sotto(x, y),
    muove: (x, y) => (sotto(x, y) ? 'pointer' : null),
    // Arrivano solo i tasti che bach non ha usato: uno slot o un comando dell'utente con la S vince.
    tasto(e) {
      if (!semplice(e) || e.repeat || e.key.toLowerCase() !== 's') return false;
      const fatto = legature.comanda(); motore.avanza(0); livello.chiedi(); return fatto;
    },
  });
  // Con un arco scelto Backspace e Canc sono suoi; altrimenti restano di bach. Il menu aperto ha i tasti per sé.
  casa.addEventListener('keydown', (e) => {
    if (e.target !== tela) return; const ferma = () => { e.preventDefault(); e.stopPropagation(); };
    if (menu) { menu.tasto(e); ferma(); }
    else if (scelto !== null && semplice(e) && (e.key === 'Backspace' || e.key === 'Delete')) { ferma(); legature.togli(scelto); scelto = null; motore.avanza(0); livello.chiedi(); }
    else if (scelto !== null && e.key === 'Escape') { ferma(); scegli(null); }
  }, { capture: true, signal: fine.signal });
  return { get scelto() { return scelto; }, get disegnati() { return disegnati; }, scegli, chiudi() { fine.abort(); menu?.via(); togli(); } };
}

// Le due misure del modificatore delle durate, da mettere vicino a Play. Valgono dal Play seguente.
export function creaRegole(regole) {
  const b = document.createElement('span'); b.style.cssText = 'display:inline-flex;gap:8px;align-items:center';
  for (const [nome, testo, aiuto] of [['sovrapposizione', 'Slur overlap', 'How long a slurred note goes on after the next one starts'], ['vuoto', 'Fill gaps up to', 'Longer silences between slurred notes are kept']]) {
    const l = document.createElement('label'), i = document.createElement('input'); l.title = aiuto;
    Object.assign(i, { type: 'number', min: 0, max: 1000, step: 5, value: regole[nome] }); i.style.width = '56px';
    i.addEventListener('change', () => { const v = i.valueAsNumber; if (v >= 0 && v <= 1000) regole[nome] = v; i.value = regole[nome]; });
    l.append(`${testo} `, i, ' ms'); b.append(l);
  }
  return b;
}
