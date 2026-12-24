// warp.js — i marker del warp nella pagina: una striscia sopra il roll, dove si mettono e si
// trascinano, e le loro linee sul livello sopra bach. I calcoli stanno in script/warp.js.
//
//   const marker = creaMarkerWarp(riquadro, livello, new Warp(motore, riquadro.oggetto));
//   marker.mostra(true); marker.visibili; marker.su(f)     f(visibili) quando W li mostra o li nasconde
//
// W mostra e nasconde. Nella striscia: doppio clic aggiunge, si trascina, Backspace toglie il
// marker scelto, Esc interrompe il trascinamento, clic destro apre il menu.
import { creaMenu } from './interazione.js';

const ALTA = 24, VICINO = 7;       // punti
const COLORI = { fondo: '#f6edcb', marker: '#a88600', scelto: '#1a1a1a', testo: '#1a1a1a', rapporto: '#6b5500' };
const FONT = '12px Arial, Helvetica, sans-serif', ms = (t) => String(Math.round(t));

export function creaMarkerWarp(riquadro, livello, warp) {
  const { motore, oggetto } = warp, { tela } = riquadro, casa = tela.parentElement, avvisati = new Set();
  const striscia = document.createElement('canvas'), ctx = striscia.getContext('2d');
  striscia.setAttribute('role', 'img'); striscia.setAttribute('aria-label', 'Warp markers');
  let visibili = false, scelto = -1, presa = null, attesa = 0, menu = null;

  // Dove cade un tempo. In bach.roll, su una riga sola, è una retta: bastano due punti chiesti a bach.
  const chiedi = (m) => Number(motore.chiedi(oggetto, m)?.[0]?.[1].split(' ')[1]);
  function misura() {
    const x0 = chiedi('timetopixel 0'), k = (chiedi('timetopixel 1000') - x0) / 1000;
    return { x: (t) => x0 + t * k, t: (x) => (x - x0) / k, k, inizio: chiedi('getdomainpixels') };
  }
  const inRiga = () => Number(motore.leggi(oggetto, 'view')) === 0;

  // ---- Disegno
  function linee(c, w, h) {
    dipingi(w); if (!visibili || !inRiga()) return;
    const g = misura(); c.setLineDash([5, 4]);
    warp.marker.forEach(([, t], i) => {
      const x = g.x(t); if (x < g.inizio - 1 || x > w) return;
      c.strokeStyle = i === scelto ? COLORI.scelto : COLORI.marker; c.lineWidth = i === scelto ? 2 : 1.5;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    });
  }
  function dipingi(w) {
    if (!visibili) return;
    const d = window.devicePixelRatio || 1, W = Math.round(w * d), H = Math.round(ALTA * d);
    if (striscia.width !== W || striscia.height !== H) { striscia.width = W; striscia.height = H; }
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, ALTA); ctx.font = FONT; ctx.textBaseline = 'middle';
    const scritta = (t, x, colore) => { ctx.fillStyle = colore; ctx.fillText(t, x, ALTA / 2 + 1); };
    if (!inRiga()) { ctx.fillStyle = COLORI.fondo; ctx.fillRect(0, 0, w, ALTA); return scritta('Warp markers are shown in scroll view only', 8, COLORI.testo); }
    const g = misura(), M = warp.marker;
    ctx.fillStyle = COLORI.fondo; ctx.fillRect(g.inizio, 0, w - g.inizio, ALTA);
    if (!M.length) return scritta('Double-click here to add a warp marker', g.inizio + 8, COLORI.rapporto);
    ctx.save(); ctx.beginPath(); ctx.rect(g.inizio - VICINO, 0, w, ALTA); ctx.clip();
    M.forEach(([o, t], i) => {
      const x = g.x(t), dopo = i + 1 < M.length ? g.x(M[i + 1][1]) : Infinity, [po, pt] = M[i - 1] ?? [0, 0], prima = Math.max(g.inizio, g.x(pt));
      ctx.fillStyle = i === scelto ? COLORI.scelto : COLORI.marker;
      ctx.beginPath(); ctx.moveTo(x - 6, 5); ctx.lineTo(x + 6, 5); ctx.lineTo(x, 15); ctx.closePath(); ctx.fill(); ctx.fillRect(x - .75, 14, 1.5, ALTA - 14);
      // Il testo più completo che entra prima del marker seguente.
      const testo = (ms(o) === ms(t) ? [`${ms(t)} ms`, ms(t)] : [`${ms(o)} → ${ms(t)} ms`, `${ms(o)} → ${ms(t)}`]).find((s) => x + 18 + ctx.measureText(s).width < dopo);
      if (testo && x > g.inizio - VICINO) scritta(testo, x + 9, COLORI.testo);
      const r = `× ${((t - pt) / (o - po)).toFixed(2)}`, largo = ctx.measureText(r).width, scritto = i ? ctx.measureText(`${ms(po)} → ${ms(pt)} ms`).width + 18 : 6;
      if (x - 12 - largo > prima + scritto) scritta(r, x - 12 - largo, COLORI.rapporto);
    });
    ctx.restore();
  }

  // ---- Mouse, nella striscia
  const punto = (e) => e.clientX - striscia.getBoundingClientRect().left;
  function sotto(x) { const g = misura(); let i = -1, meno = VICINO + 1; warp.marker.forEach(([, t], j) => { const q = Math.abs(g.x(t) - x); if (q < meno) { meno = q; i = j; } }); return i; }
  function scegli(i) { if (i === scelto) return; scelto = i; livello.chiedi(); }
  function chiudiMenu() { menu?.via(); menu = null; }
  function muovi() { cancelAnimationFrame(attesa); attesa = 0; if (presa?.verso !== undefined) { presa.mosso = true; warp.muovi(Math.round(presa.verso)); presa.verso = undefined; } }
  const interrompi = () => { cancelAnimationFrame(attesa); attesa = 0; presa = null; warp.interrompi(); };

  striscia.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !inRiga()) return;
    e.preventDefault(); tela.focus({ preventScroll: true });
    const x = punto(e), i = sotto(x); scegli(i); if (i < 0) return;
    // La misura resta quella dell'inizio: se la vista si sposta mentre si trascina, il marker non scappa.
    const g = misura(); striscia.setPointerCapture(e.pointerId); warp.inizia(i); presa = { x, k: g.k, da: warp.marker[i][1], mosso: false };
  });
  striscia.addEventListener('pointermove', (e) => {
    if (!presa) { striscia.style.cursor = inRiga() && sotto(punto(e)) >= 0 ? 'ew-resize' : 'default'; return; }
    const dx = punto(e) - presa.x; if (!presa.mosso && Math.abs(dx) < 3) return;
    presa.verso = presa.da + dx / presa.k; attesa ||= requestAnimationFrame(muovi);
  });
  striscia.addEventListener('pointerup', () => { if (presa) { muovi(); presa = null; warp.fine(); } });
  striscia.addEventListener('pointercancel', () => { if (presa) interrompi(); });
  striscia.addEventListener('dblclick', (e) => {
    e.preventDefault(); const x = punto(e), g = misura(); if (!inRiga() || x < g.inizio || sotto(x) >= 0) return;
    // Vicino a un attacco il marker va esattamente lì, altrimenti al millisecondo.
    const nota = warp.attacchi().reduce((a, t) => Math.abs(g.x(t) - x) < Math.abs(g.x(a) - x) ? t : a, Infinity);
    scegli(warp.aggiungi(Math.abs(g.x(nota) - x) < VICINO ? nota : Math.round(g.t(x))));
  });
  striscia.addEventListener('contextmenu', (e) => {
    e.preventDefault(); if (presa || !inRiga()) return;
    tela.focus({ preventScroll: true }); chiudiMenu(); const i = sotto(punto(e)); scegli(i);
    const slot = warp.slot(), voci = [{ testo: 'Delete Marker', id: 'togli', spenta: i < 0 }, { linea: true }];
    voci.push(slot.length ? { testo: 'Slots Following the Warp', voci: slot.map((s) => ({ testo: `${s.numero}  ${s.nome}`, id: s, segno: s.segue })) } : { testo: 'Slots Following the Warp', spenta: true });
    voci.push({ testo: 'Copy to bach Markers', id: 'copia', spenta: !warp.marker.length });
    menu = creaMenu(voci, e.clientX, e.clientY, (id) => {
      menu = null; tela.focus({ preventScroll: true }); if (!id) return;
      if (id === 'togli') { scegli(-1); warp.togli(i); } else if (id === 'copia') warp.esportaMarker(); else warp.scegliSlot(id.numero, !id.segue);
    });
  });

  // ---- Tastiera e livello
  const togli = livello.aggiungi({
    disegna: linee,
    giu() { scegli(-1); return false; },
    prima(e) {
      if (menu) { menu.tasto(e); return true; }
      if (presa) { if (e.key === 'Escape') interrompi(); return true; }
      if (scelto < 0 || e.metaKey || e.ctrlKey || e.altKey || !['Backspace', 'Delete'].includes(e.key)) return false;
      const i = scelto; scegli(-1); warp.togli(i); return true;
    },
    tasto(e) {
      if (e.key.toLowerCase() !== 'w' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return false;
      mostra(!visibili); return true;
    },
  });
  const smetti = warp.su(() => { if (scelto >= warp.marker.length) scelto = -1; livello.chiedi(); });

  function mostra(si) {
    if (si === visibili) return;
    visibili = si; scelto = -1; chiudiMenu(); if (presa) interrompi();
    if (si) {
      // Attaccata al roll anche se la pagina mette spazio fra i suoi elementi.
      const vuoto = parseFloat(getComputedStyle(casa.parentElement).rowGap) || 0;
      striscia.style.cssText = `display:block;flex:none;width:100%;height:${ALTA}px;margin-bottom:${-vuoto}px;touch-action:none`; casa.before(striscia);
    } else striscia.remove();
    livello.chiedi(); for (const f of avvisati) f(visibili);
  }
  return {
    mostra, striscia, get visibili() { return visibili; },
    su(f) { avvisati.add(f); return () => avvisati.delete(f); },
    chiudi() { mostra(false); togli(); smetti(); },
  };
}
