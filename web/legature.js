// legature.js — gli archi di portamento sopra bach: disegno, clic, tasti e menu.
// Quali archi esistono lo decide script/legature.js.
//
//   const legature = creaLegature(motore, oggetto, tipo);
//   const archi = creaArchi({ motore, riquadro, livello, legature });   // livello: creaLivello(riquadro)
//   archi.chiudi();
import { creaMenu } from './interazione.js';

const SPAZIO = .3, LARGO = 5;   // distanza da ciò che sta sotto, in larghezze di testa; mira del clic, in punti
const MANIGLIA = 4.5, PRESA = 9;   // raggio disegnato e mira delle maniglie, in punti
const rgba = (t, altro) => { const v = (t ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };

// ---- Forma. verso: -1 sopra le note, 1 sotto. Dà le curve, di solito una; una per rigo se l'arco va a capo.
// seguente: l'accordo dopo l'arco; molto rimpiccioliti, le sue alterazioni arrivano sopra l'ultima nota.
// dentro: le curve degli archi già disegnati che stanno sotto questo, da lasciare fuori.
// fuori: rettangoli [x0, su, x1, giu] di altro da lasciare dentro l'arco (le ottave più corte di lui).
// dorico: la forma misurata nei PDF di Dorico invece di quella semplice (la chiede l'editor).
export function forma(accordi, tipo, lato = null, seguente = null, dentro = [], fuori = [], dorico = false) {
  if (accordi.length < 2) return [];
  const gambi = new Set(accordi.map((a) => a.gambo).filter(Boolean));
  const verso = lato ? (lato === 'above' ? -1 : 1) : tipo === 'score' && gambi.size === 1 && gambi.has(1) ? 1 : -1;
  const righi = Map.groupBy(accordi, (a) => a.sistema), curve = [];
  for (const [n, qui] of [...righi].sort((a, b) => a[0] - b[0])) curve.push({ sistema: n, ...curva(qui, verso, qui[0] === accordi[0], qui.at(-1) === accordi.at(-1), [...(seguente?.sistema === n ? seguente.alterazioni : []), ...fuori], dentro.filter((c) => c.sistema === n && c.verso === verso), dorico) });
  return curve;
}
// La forma di Dorico (mediane di 465 legature, in spazi del rigo, lunghezza L): il colmo è alto 0,4·√L e al più 3,3; i due
// punti di controllo sono alla stessa altezza, rientrati dagli estremi del 16% di L e al più di 5,5 spazi.
const DORICO = { alta: .4, massima: 3.3, rientro: .16, fin: 5.5 };
function curva(accordi, verso, comincia, finisce, vicine, dentro, dorico) {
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
  // Un arco interno che comincia o finisce sulla stessa nota: questo parte appena più fuori, se no per lasciarlo
  // dentro la curva dovrebbe gonfiarsi a dismisura.
  for (const { p, spessore } of dentro) {
    const fuori = verso * (spessore + SPAZIO * .8 * largo);
    if (Math.abs(p[0] - x0) < .5 * largo) y0 = verso * Math.max(verso * y0, verso * (p[1] + fuori));
    if (Math.abs(p[6] - x1) < .5 * largo) y1 = verso * Math.max(verso * y1, verso * (p[7] + fuori));
  }
  const L = Math.max(1, x1 - x0), sp = testa / 1.25;
  const piega = dorico ? Math.min(DORICO.rientro, DORICO.fin * sp / L) : .28;
  const base = dorico ? Math.min(DORICO.massima, DORICO.alta * Math.sqrt(L / sp)) * sp / .75 : largo * (.7 + Math.min(1.5, .04 * L / largo));
  // Ciò che la curva deve lasciare fuori: angoli di teste, gambi e alterazioni.
  const ostacoli = [], metti = (x, y) => { if (x > x0 - .15 * largo && x < x1 + .15 * largo) ostacoli.push([Math.max(x0, Math.min(x1, x)), y]); };
  const segni = (l) => { for (const [s, su, d, giu] of l) for (const x of [s, (s + d) / 2, d]) metti(x, verso < 0 ? su : giu); };
  segni(vicine);
  for (const c of dentro) for (let i = 0; i <= 16; i++) { const [x, y] = sulla(c.p, i / 16); metti(x, y + verso * c.spessore); }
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
  // Il colmo può crescere fino a un tetto; gli estremi si allontanano dalle note solo per la parte che non basta.
  const tetto = dorico ? Math.max(base * 2.5, base + 2.5 * sp) : Infinity;
  for (let giro = 0; dorico && giro < 400; giro++) {
    let peggio = null, manca = .05;
    for (const r of righe) { const m = r.serve - r.c.reduce((s, c, i) => s + c * v[i], 0); if (m > manca) { manca = m; peggio = r; } }
    if (!peggio) break;
    // I due punti di controllo salgono insieme.
    const [a, b, c, d] = peggio.c, meta = v[1] < tetto - .01 ? b + c : 0, E = .08, n = E * (a * a + d * d) + meta * meta;
    if (n < 1e-9) break;
    v[0] += manca * E * a / n; v[3] += manca * E * d / n; if (meta) v[1] = v[2] = Math.min(tetto, v[1] + manca * meta / n);
  }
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

// Il posto di tutti gli archi, anche fuori dallo schermo, a pezzi: [{ voce, x0, x1, y0, y1 }]. Per lo spazio fra i righi.
// Con «quali» solo gli archi che la fanno vera.
export function ingombri(motore, { oggetto, archi: tutti, accordi, tipo, ritocca = (l) => l, fuori, dorico }, quali = () => true) {
  const archi = tutti.filter(quali);
  const voci = new Map(), out = [];
  for (const v of Map.groupBy(archi, (x) => x.voce).values()) {
    // Tutta la voce: di un tratto tutto fuori dallo schermo il ponte non dà i posti.
    const suoi = accordi.filter((a) => a.voce === v[0].voce); voci.set(v[0].voce, new Map(ritocca(motore.posizioni(oggetto, suoi[0].id, suoi.at(-1).id).accordi).map((a) => [a.id, a])));
  }
  const fatti = [], lungo = (x) => x.fine.posto - x.inizio.posto;
  for (const x of [...archi].sort((a, b) => lungo(a) - lungo(b))) {
    const dove = voci.get(x.voce), l = accordi.slice(x.inizio.posto, x.fine.posto + 1).map((a) => dove.get(a.id)).filter(Boolean), dopo = accordi[x.fine.posto + 1]; if (l.length < 2) continue;
    const dentro = fatti.filter(({ x: q }) => q.voce === x.voce && q.inizio.posto >= x.inizio.posto && q.fine.posto <= x.fine.posto).flatMap((q) => q.curve);
    const curve = forma(l, tipo, x.lato, dopo?.voce === x.voce ? dove.get(dopo.id) ?? null : null, dentro, fuori?.(x), dorico?.()); fatti.push({ x, curve });
    for (const { p, spessore, verso } of curve) for (let i = 0; i < 8; i++) {
      const [ax, ay] = sulla(p, i / 8), [bx, by] = sulla(p, (i + 1) / 8), s = verso * spessore;
      out.push({ voce: x.voce, verso, x0: ax, x1: bx, y0: Math.min(ay, by, ay + s, by + s), y1: Math.max(ay, by, ay + s, by + s) });
    }
  }
  return out;
}

// ---- Sopra il riquadro
export function creaArchi({ motore, riquadro, livello, legature }) {
  const { oggetto, tela } = riquadro, casa = tela.parentElement, fine = new AbortController();
  let disegnati = [], scelto = null, menu = null, tirata = null;   // tirata: l'estremo che si sta trascinando
  function disegna(ctx, w, h) {
    legature.aggiorna(); legature.completa();
    if (scelto !== null && !legature.archi.some((x) => x.id === scelto)) scelto = null;
    disegnati = []; if (!legature.archi.length) { tirata = null; return; }
    if (tirata && tirata.id !== scelto) tirata = null;
    const nero = rgba(motore.leggi(oggetto, 'notecolor'), '#000'), rosso = rgba(motore.leggi(oggetto, 'selectioncolor'), '#c00');
    // Prima i più corti: l'arco che ne contiene altri passa sopra di loro.
    const forme = new Map(), lungo = (x) => x.fine.posto - x.inizio.posto;
    for (const x of [...legature.archi].sort((a, b) => lungo(a) - lungo(b))) {
      const dopo = legature.accordi[x.fine.posto + 1], altro = dopo?.voce === x.voce ? dopo : null;
      const { sinistra, accordi } = motore.posizioni(oggetto, x.inizio.id, (altro ?? x.fine).id), seguente = altro && accordi.at(-1)?.id === altro.id ? accordi.pop() : null; if (accordi.length < 2) continue;
      legature.ritocca?.(accordi);   // l'editor sa quanto sono alte davvero corone, respiri e cesure
      const dentro = [...forme].filter(([q]) => q.voce === x.voce && q.inizio.posto >= x.inizio.posto && q.fine.posto <= x.fine.posto).flatMap(([, f]) => f.curve);
      forme.set(x, { curve: forma(accordi, legature.tipo, x.lato, seguente, dentro, legature.fuori?.(x), legature.dorico?.()), sinistra });
    }
    for (const x of legature.archi) {
      if (!forme.has(x)) continue; const { curve, sinistra } = forme.get(x); disegnati.push({ x, curve });
      ctx.save(); ctx.beginPath(); ctx.rect(sinistra - 2, 0, w, h); ctx.clip();
      ctx.fillStyle = ctx.strokeStyle = x.id === scelto ? rosso : nero; ctx.lineJoin = 'round';
      if (x.tratteggiata) for (const { p, spessore: s, verso } of curve) {   // come in Dorico: una linea sola, di spessore uguale
        ctx.lineWidth = s * .8; ctx.setLineDash([s * 4, s * 3]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(p[2], p[3] + verso * s / 2, p[4], p[5] + verso * s / 2, p[6], p[7]); ctx.stroke(); ctx.setLineDash([]);
      } else for (const { p, spessore: s, verso } of curve) {
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(...p.slice(2));
        ctx.bezierCurveTo(p[4], p[5] + verso * s, p[2], p[3] + verso * s, p[0], p[1]); ctx.closePath();
        ctx.lineWidth = s * .35; ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    const q = disegnati.find((d) => d.x.id === scelto); if (!q) return;
    ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = rosso; ctx.lineWidth = 1.5;
    const tondo = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); };
    if (tirata) {   // l'arco che segue il mouse, e un cerchio sulla nota a cui si aggancerà
      const [fx, fy] = tirata.fermo, v = tirata.verso, alza = Math.min(30, 8 + Math.hypot(tirata.x - fx, tirata.y - fy) / 8);
      ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo((fx + tirata.x) / 2, (fy + tirata.y) / 2 + v * alza * 2, tirata.x, tirata.y); ctx.stroke(); ctx.setLineDash([]);
      if (tirata.meta) { tondo(...tirata.meta.testa, 2 * MANIGLIA); ctx.stroke(); }
      tondo(tirata.x, tirata.y, MANIGLIA); ctx.fill(); ctx.stroke();
    } else for (const m of maniglie()) { tondo(m.x, m.y, MANIGLIA); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // Le due maniglie dell'arco scelto: l'inizio della prima curva e la fine dell'ultima.
  function maniglie() {
    const q = disegnati.find((d) => d.x.id === scelto); if (!q?.curve.length) return [];
    const a = q.curve[0], b = q.curve.at(-1);
    return [{ quale: 'inizio', x: a.p[0], y: a.p[1], verso: a.verso }, { quale: 'fine', x: b.p[6], y: b.p[7], verso: b.verso }];
  }
  const maniglia = (x, y) => maniglie().map((m) => ({ ...m, d: Math.hypot(m.x - x, m.y - y) })).filter((m) => m.d <= PRESA).sort((p, q) => p.d - q.d)[0] ?? null;
  // La nota più vicina al mouse, fra quelle su cui l'estremo si può portare.
  function vicina(x, y) {
    let meglio = null, d = Infinity;
    for (const m of tirata.mete) { const r = Math.hypot(m.testa[0] - x, (m.testa[1] - y) * (m.sistema === tirata.sistema(y) ? .25 : 1)); if (r < d) { d = r; meglio = m; } }
    return meglio;
  }
  function prendi(m, x, y) {
    const q = disegnati.find((d) => d.x.id === scelto), buone = new Map(legature.mete(scelto, m.quale).map((a) => [a.id, a]));
    const voce = legature.accordi.filter((a) => a.voce === q.x.voce), qui = motore.posizioni(oggetto, voce[0].id, voce.at(-1).id).accordi;
    const mete = qui.filter((p) => buone.has(p.id)).map((p) => ({ a: buone.get(p.id), sistema: p.sistema, testa: m.verso < 0 ? p.note.at(-1) : p.note[0] }));
    const altra = maniglie().find((o) => o.quale !== m.quale);
    const sistema = (y) => mete.reduce((s, c) => (Math.abs(c.testa[1] - y) < Math.abs(s.testa[1] - y) ? c : s), mete[0])?.sistema;
    tirata = { id: scelto, quale: m.quale, verso: m.verso, fermo: [altra.x, altra.y], mete, sistema, x, y, meta: null, mossa: false, da: [x, y] };
    livello.chiedi();
  }
  const lascia = () => { tirata = null; livello.chiedi(); };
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
      const m = semplice(e) && e.button === 0 ? maniglia(x, y) : null;
      if (m) { prendi(m, x, y); return true; }
      const q = semplice(e) || e.button === 2 ? sotto(x, y) : null; scegli(q?.id ?? null); if (!q) return false;
      motore.invia(oggetto, 0, 'clearselection'); motore.avanza(0);   // così Backspace riguarda solo l'arco
      if (e.button === 2) apriMenu(q, e);
      return true;
    },
    trascina(x, y) {
      if (!tirata) return;
      tirata.x = x; tirata.y = y; tirata.mossa ||= Math.hypot(x - tirata.da[0], y - tirata.da[1]) > 3;
      tirata.meta = tirata.mossa ? vicina(x, y) : null; livello.chiedi();
    },
    su(x, y, e) {
      const t = tirata; if (!t) return;
      if (e.type !== 'pointercancel' && t.mossa && t.meta) { scelto = legature.sposta(t.id, t.quale, t.meta.a) ?? scelto; motore.avanza(0); }
      lascia();
    },
    doppio: (x, y) => !!maniglia(x, y) || !!sotto(x, y),
    muove: (x, y) => (maniglia(x, y) ? 'grab' : sotto(x, y) ? 'pointer' : null),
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
    else if (tirata) { ferma(); if (e.key === 'Escape') lascia(); }   // durante il trascinamento i tasti non fanno altro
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
