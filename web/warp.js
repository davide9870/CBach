// warp.js — i marker del warp nella pagina: una striscia sopra il roll, dove si mettono e si
// trascinano, e le loro linee sul livello sopra bach. I calcoli stanno in script/warp.js.
//
//   const marker = creaMarkerWarp(riquadro, livello, new Warp(motore, riquadro.oggetto));
//   marker.mostra(true); marker.visibili; marker.su(f)     f(visibili) quando W li mostra o li nasconde
//
// W mostra e nasconde. Nella striscia: doppio clic nel vuoto aggiunge, su un marker o sulla sua
// etichetta cambia il testo come nei marker di bach; trascinando si sposta solo il marker, con
// Ctrl si applica il warp; Backspace toglie il marker scelto, Esc interrompe il trascinamento,
// clic destro apre il menu.
// Aggancio: il marker da solo va sull'attacco vicino (con Maiusc sul più vicino, anche lontano);
// Aggancio: il marker da solo va sull'attacco vicino; con Maiusc va al più vicino, anche lontano, fra
// attacchi, fine delle note e breakpoint;
// Riga sopra: le etichette. Riga sotto: i tempi e di quanto si allunga ogni tratto.
import { creaMenu } from './interazione.js';

const ALTA = 36, RIGA1 = 11, RIGA2 = 27, VICINO = 7;       // punti
const MAC = /Mac/.test(navigator.platform);
const COLORI = { fondo: '#f6edcb', marker: '#a88600', scelto: '#1a1a1a', testo: '#1a1a1a', rapporto: '#6b5500' };
const FONT = '12px Arial, Helvetica, sans-serif', GRASSETTO = `bold ${FONT}`, ms = (t) => String(Math.round(t));

export function creaMarkerWarp(riquadro, livello, warp) {
  const { motore, oggetto } = warp, { tela } = riquadro, casa = tela.parentElement, avvisati = new Set();
  const fascia = document.createElement('div'), striscia = document.createElement('canvas'), ctx = striscia.getContext('2d');
  striscia.setAttribute('role', 'img'); striscia.setAttribute('aria-label', 'Warp markers'); striscia.title = 'Drag: move the marker. Ctrl-drag: warp the notes.'; striscia.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; fascia.append(striscia);
  let visibili = false, scelto = -1, presa = null, attesa = 0, menu = null, campo = null, etichette = [];   // etichette: [da, a] per marker, dove sono scritte

  // Dove cade un tempo. In bach.roll, su una riga sola, è una retta: bastano due punti chiesti a bach.
  // Con «customspacing» acceso, prima della risposta bach manda anche le sue domande («timetopixel …»,
  // «pixeltotime …»): si prende la riga che comincia con la parola attesa.
  const chiedi = (m, parola) => Number(motore.chiedi(oggetto, m)?.find(([, t]) => t.startsWith(`${parola} `))?.[1].split(' ')[1]);
  function misura() {
    const x0 = chiedi('timetopixel 0', 'pixel'), k = (chiedi('timetopixel 1000', 'pixel') - x0) / 1000;
    return { x: (t) => x0 + t * k, t: (x) => (x - x0) / k, k, inizio: chiedi('getdomainpixels', 'domainpixels') };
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
    const scritta = (t, x, colore, y = ALTA / 2 + 1) => { ctx.fillStyle = colore; ctx.fillText(t, x, y); };
    etichette = [];
    if (!inRiga()) { ctx.fillStyle = COLORI.fondo; ctx.fillRect(0, 0, w, ALTA); return scritta('Warp markers are shown in scroll view only', 8, COLORI.testo); }
    const g = misura(), M = warp.marker;
    ctx.fillStyle = COLORI.fondo; ctx.fillRect(g.inizio, 0, w - g.inizio, ALTA);
    if (!M.length) return scritta('Double-click here to add a warp marker', g.inizio + 8, COLORI.rapporto);
    ctx.save(); ctx.beginPath(); ctx.rect(g.inizio - VICINO, 0, w, ALTA); ctx.clip();
    M.forEach(([o, t], i) => {
      const x = g.x(t), dopo = i + 1 < M.length ? g.x(M[i + 1][1]) : Infinity, [po, pt] = M[i - 1] ?? [0, 0], prima = Math.max(g.inizio, g.x(pt));
      ctx.fillStyle = i === scelto ? COLORI.scelto : COLORI.marker;
      ctx.beginPath(); ctx.moveTo(x - 6, 5); ctx.lineTo(x + 6, 5); ctx.lineTo(x, 15); ctx.closePath(); ctx.fill(); ctx.fillRect(x - .75, 14, 1.5, ALTA - 14);
      if (campo?.i === i) campo.posa(x);
      else if (x > g.inizio - VICINO) {
        ctx.font = GRASSETTO; const intero = M[i][2], entra = (n) => x + 15 + ctx.measureText(n).width < dopo; let nome = intero;
        for (let n = intero.length - 1; nome && !entra(nome); n--) nome = n > 0 ? `${intero.slice(0, n)}…` : '';
        if (nome) { scritta(nome, x + 9, i === scelto ? COLORI.scelto : COLORI.rapporto, RIGA1); etichette[i] = [x, x + 11 + ctx.measureText(nome).width]; }
        ctx.font = FONT;
      }
      // Il testo più completo che entra prima del marker seguente.
      const testo = (ms(o) === ms(t) ? [`${ms(t)} ms`, ms(t)] : [`${ms(o)} → ${ms(t)} ms`, `${ms(o)} → ${ms(t)}`]).find((s) => x + 18 + ctx.measureText(s).width < dopo);
      if (testo && x > g.inizio - VICINO) scritta(testo, x + 9, COLORI.testo, RIGA2);
      const r = `× ${((t - pt) / (o - po)).toFixed(2)}`, largo = ctx.measureText(r).width, scritto = i ? ctx.measureText(`${ms(po)} → ${ms(pt)} ms`).width + 18 : 6;
      if (x - 12 - largo > prima + scritto) scritta(r, x - 12 - largo, COLORI.rapporto, RIGA2);
    });
    ctx.restore();
  }

  // ---- Mouse, nella striscia
  const punto = (e) => e.clientX - striscia.getBoundingClientRect().left;
  // Il marker sotto il mouse: la sua linea, o la sua etichetta nella riga di sopra.
  function sotto(x, e) { const g = misura(); let i = -1, meno = VICINO + 1; warp.marker.forEach(([, t], j) => { const q = Math.abs(g.x(t) - x); if (q < meno) { meno = q; i = j; } });
    return i < 0 && e.clientY - striscia.getBoundingClientRect().top < (RIGA1 + RIGA2) / 2 ? etichette.findIndex((r) => r && x >= r[0] && x <= r[1]) : i;
  }
  function scegli(i) { if (i === scelto) return; scelto = i; livello.chiedi(); }
  function chiudiMenu() { menu?.via(); menu = null; }
  // ---- Aggancio
  // Il punto di griglia più vicino, se la griglia c'è e i marker vi si agganciano; altrimenti null.
  function sullaGriglia(t) {
    const n = (a) => Number(motore.leggi(oggetto, a)); if (!n('grid') || !n('snapmarkers') || n('rulermode')) return null;   // in «Smart» il passo lo sa solo bach
    const passo = n('gridperiodms') / n('numgridsubdivisions'); return Math.round(t / passo) * passo;
  }
  // Dove va il marker portato in t: su un attacco (se gli attacchi contano), sulla griglia, o al millisecondo.
  function aggancia(t, k, attacchi, sempre = false) {
    const nota = attacchi.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a, Infinity);
    if (Number.isFinite(nota) && (sempre || Math.abs(nota - t) * k < VICINO)) return nota;
    return sullaGriglia(t) ?? Math.round(t);
  }
  function muovi() { cancelAnimationFrame(attesa); attesa = 0; if (presa?.verso !== undefined) { presa.mosso = true; warp.muovi(aggancia(presa.verso, presa.k, presa.sempre ? presa.punti : presa.attacchi, presa.sempre)); presa.verso = undefined; } }
  const interrompi = () => { cancelAnimationFrame(attesa); attesa = 0; presa = null; warp.interrompi(); };

  let puntatore = null;
  function giu(e, id) {
    e.preventDefault(); tela.focus({ preventScroll: true });
    const x = punto(e), i = sotto(x, e); scegli(i); if (i < 0) return;
    // La misura resta quella dell'inizio: se la vista si sposta mentre si trascina, il marker non scappa.
    const g = misura(), solo = !e.ctrlKey; try { striscia.setPointerCapture(id); } catch {}
    warp.inizia(i, solo);
    // Nel warp le note si muovono insieme al marker: non sono un punto fermo a cui agganciarsi.
    presa = { x, k: g.k, da: warp.marker[i][1], attacchi: solo ? warp.attacchi() : [], punti: solo ? warp.punti() : [], sempre: false, mosso: false };
  }
  striscia.addEventListener('pointerdown', (e) => { puntatore = e.pointerId; if (e.button === 0 && inRiga() && !presa) giu(e, e.pointerId); });
  // Firefox su Mac, con Ctrl clic, non manda pointerdown: resta mousedown (vedi interazione.js).
  striscia.addEventListener('mousedown', (e) => { if (MAC && e.ctrlKey && e.button === 0 && inRiga() && !presa) giu(e, puntatore); });
  const su = () => { if (presa) { muovi(); presa = null; warp.fine(); } };
  window.addEventListener('mouseup', su);
  striscia.addEventListener('pointermove', (e) => {
    if (!presa) { striscia.style.cursor = inRiga() && sotto(punto(e), e) >= 0 ? 'ew-resize' : 'default'; return; }
    puntatore = e.pointerId; presa.sempre = e.shiftKey && presa.attacchi.length > 0;
    const dx = punto(e) - presa.x; if (!presa.mosso && Math.abs(dx) < 3) return;
    presa.verso = presa.da + dx / presa.k; attesa ||= requestAnimationFrame(muovi);
  });
  striscia.addEventListener('pointerup', su);
  striscia.addEventListener('pointercancel', () => { if (presa) interrompi(); });
  striscia.addEventListener('dblclick', (e) => {
    e.preventDefault(); const x = punto(e); if (!inRiga()) return;
    const i = sotto(x, e); if (i >= 0) scriviEtichetta(i); else if (x >= misura().inizio) aggiungi(x);
  });
  // Vicino a un attacco il marker va esattamente lì.
  function aggiungi(x) { const g = misura(); scegli(warp.aggiungi(aggancia(g.t(x), g.k, warp.attacchi()))); }

  // ---- Etichetta. Come il nome di un marker di bach: Invio, Esc o un clic altrove chiudono e tengono il testo.
  function scriviEtichetta(i) {
    const c = document.createElement('input'); c.value = warp.marker[i][2]; c.spellcheck = false; c.setAttribute('aria-label', 'Warp marker label');
    c.dataset.bachTesto = '';   // così il puntatore sul roll non gli toglie la tastiera
    c.style.cssText = `position:absolute;top:${RIGA1 - 8}px;height:17px;width:160px;box-sizing:border-box;margin:0;padding:0;border:0;outline:0;background:${COLORI.fondo};color:${COLORI.scelto};font:${GRASSETTO}`;
    campo = { i, c, posa(x) { c.style.left = `${x + 9}px`; } };
    c.addEventListener('keydown', (e) => { e.stopPropagation(); if (!e.isComposing && ['Enter', 'Escape'].includes(e.key)) { e.preventDefault(); chiudiEtichetta(true); tela.focus({ preventScroll: true }); } });
    c.addEventListener('blur', () => chiudiEtichetta(true));
    campo.posa(misura().x(warp.marker[i][1])); fascia.append(c); c.focus({ preventScroll: true }); c.select(); livello.chiedi();
  }
  function chiudiEtichetta(tieni) {
    if (!campo) return;
    const { i, c } = campo; campo = null; c.remove(); if (tieni) warp.rinomina(i, c.value.trim()); livello.chiedi();
  }
  striscia.addEventListener('contextmenu', (e) => {
    e.preventDefault(); if (presa || e.ctrlKey || !inRiga()) return;   // su Mac Ctrl clic chiede anche il menu: è il warp
    tela.focus({ preventScroll: true }); chiudiMenu(); const x = punto(e), i = sotto(x, e); scegli(i);
    // Un marker non può scavalcare i vicini: se uno occupa il suo posto originale, il menu dice quale.
    const m = warp.marker[i], vicino = m ? warp.ostacolo(i) : -1;
    const slot = warp.slot(), voci = [{ testo: 'Add Warp Marker', id: 'aggiungi', spenta: i >= 0 || x < misura().inizio }, { linea: true },
      { testo: vicino < 0 ? 'Reset Marker' : `Reset Marker (blocked by ${warp.marker[vicino][2] || 'another marker'})`, id: 'ripristina', spenta: !m || vicino >= 0 || m[0] === m[1] },
      { testo: 'Delete Marker', id: 'togli', spenta: !m }, { linea: true }];
    voci.push(slot.length ? { testo: 'Slots Following the Warp', voci: slot.map((s) => ({ testo: `${s.numero}  ${s.nome}`, id: s, segno: s.segue })) } : { testo: 'Slots Following the Warp', spenta: true });
    voci.push({ testo: 'Copy to bach Markers', id: 'copia', spenta: !warp.marker.length });
    menu = creaMenu(voci, e.clientX, e.clientY, (id) => {
      menu = null; tela.focus({ preventScroll: true }); if (!id) return;
      if (id === 'aggiungi') aggiungi(x); else if (id === 'ripristina') warp.ripristina(i); else if (id === 'togli') { scegli(-1); warp.togli(i); } else if (id === 'copia') warp.esportaMarker(); else warp.scegliSlot(id.numero, !id.segue);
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
  const smetti = warp.su(() => { chiudiEtichetta(false); if (scelto >= warp.marker.length) scelto = -1; livello.chiedi(); });

  function mostra(si) {
    if (si === visibili) return;
    visibili = si; scelto = -1; chiudiMenu(); chiudiEtichetta(true); if (presa) interrompi();
    if (si) {
      // Attaccata al roll anche se la pagina mette spazio fra i suoi elementi.
      const vuoto = parseFloat(getComputedStyle(casa.parentElement).rowGap) || 0;
      fascia.style.cssText = `position:relative;overflow:hidden;flex:none;width:100%;height:${ALTA}px;margin-bottom:${-vuoto}px`; casa.before(fascia);
    } else fascia.remove();
    livello.chiedi(); for (const f of avvisati) f(visibili);
  }
  return {
    mostra, striscia, get visibili() { return visibili; },
    su(f) { avvisati.add(f); return () => avvisati.delete(f); },
    chiudi() { mostra(false); togli(); smetti(); window.removeEventListener('mouseup', su); },
  };
}
