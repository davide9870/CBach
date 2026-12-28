// tempi.js — i tempi scritti sopra il rigo: «rit.», «Lento» (marker di bach [tempotext …]) e le cifre di metronomo
// (i tempi di bach). Con l'editor acceso si trascinano su un'altra nota; il primo tempo del brano resta dov'è.
// «rit.», «rall.», «accel.» dati a più note hanno la linea tratteggiata col gancio in giù, come in Dorico:
// la lunghezza sta nel nome del marker, [tempotext "rit." 3/4].
import { raz, piu, meno, confronta, testoRaz } from './base.js';
import { leggi } from '../script/llll.js';

const RE = /\[\s*(\d+)\s+(\d+)\s+(-?[\d./]+)\s*\]\s*\[\s*tempotext\s+("(?:[^"\\]|\\.)*"|[^\s\[\]]+)(?:\s+(\d+(?:\/\d+)?))?\s*\]/g;
const scritta = (n) => (n.startsWith('"') ? n.slice(1, -1).replace(/\\(.)/g, '$1') : n);

// «testo» è la risposta a «dump markers» o l'intestazione.
export function testiDiTempo(testo) {
  return [...testo.matchAll(RE)].map((m) => ({ voce: Number(m[1]), misura: Number(m[2]), pos: raz(m[3]), testo: scritta(m[4]), nome: m[4], lunga: m[5] ? raz(m[5]) : null }));
}

// Dove finisce una linea lunga «lunga» che parte da (misura, pos): le misure sono quelle della prima voce.
function fine(misure, { misura, pos, lunga }) {
  let m = misura, p = piu(pos, lunga);
  while (misure[m - 1] && misure[m] && confronta(p, misure[m - 1].durata) > 0) { p = meno(p, misure[m - 1].durata); m++; }
  return { misura: m, posizione: p };
}

export function tempi(base) {
  // Dove c'è anche la cifra di metronomo le parole le stanno prima, come in Dorico («Lento ♩= 50»): di quanto spostarle.
  const misuratore = globalThis.document?.createElement('canvas').getContext('2d');
  const scarto = (t) => {
    if (t.lunga || !cifre().some((u) => u.misura === t.misura && confronta(u.pos, t.pos) === 0)) return 0;
    misuratore.font = 'italic bold 14px "Times New Roman", serif';
    return -(misuratore.measureText(t.testo).width + 16);
  };
  base.scartoTempo = scarto;
  const { motore, oggetto } = base;
  let tirato = null, letto = { chiave: null };
  const marcatori = () => (motore.chiedi(oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ');
  const corpo = () => (motore.chiedi(oggetto, 'dump body') ?? []).map(([, t]) => t).join(' ');
  // Voci, misure e tempi letti dal corpo, senza base.musica(): quella fa ridisegnare.
  function stato() {
    const t = corpo(); if (t === letto.chiave) return letto;
    const voci = leggi(t).filter(Array.isArray).map((v) => v.filter(Array.isArray).map((m) => {
      const [metro, lista = []] = m[0], [num, den] = metro;
      const suoni = m.slice(1).filter((x) => Array.isArray(x) && x[0] !== 'leveltype');
      return { durata: raz([[num].flat().reduce((a, x) => a + Number(x), 0), Number(den)]), tempi: lista.filter(Array.isArray).map(([figura, bpm, pos = '0']) => ({ figura, bpm, pos: raz(pos) })), suoni };
    }));
    return letto = { chiave: t, voci };
  }
  const cifre = () => {
    const tutte = new Map();   // una per posto e valore, con le voci che l'hanno
    stato().voci.forEach((v, i) => v.forEach((m, k) => m.tempi.forEach((x) => {
      const chiave = `${k + 1} ${testoRaz(x.pos)} ${x.figura} ${x.bpm}`;
      if (!tutte.has(chiave)) tutte.set(chiave, { ...x, misura: k + 1, voci: [] });
      tutte.get(chiave).voci.push(i + 1);
    })));
    return [...tutte.values()].sort((a, b) => a.misura - b.misura || confronta(a.pos, b.pos));
  };
  const tratto = (t) => (t.lunga ? { ...t, fino: fine(stato().voci[0] ?? [], t) } : t);
  base.tempiScritti = () => [...cifre(), ...testiDiTempo(marcatori()).filter((t) => t.voce === 1).map(tratto)];
  const dove = (misura, posizione) => base.posto({ voce: 1, misura, posizione });
  const su = () => base.spazio?.alzataTempi ?? 0;   // di quanto sono saliti (spazio.js)
  function sotto(x, y) {
    if (!base.acceso) return null;
    for (const t of testiDiTempo(marcatori())) {
      if (t.lunga) {                                          // il gancio in fondo alla linea: la allunga o la accorcia
        const z = tratto(t).fino, a = dove(z.misura, z.posizione);
        if (a && x >= a.x - 18 && x <= a.x - 2 && y >= a.y0 - 25 - su() && y <= a.y0 - 6 - su()) return { coda: t, x: a.x };
      }
      const q = dove(t.misura, t.pos), z = scarto(t); if (q && x >= q.x + z - 4 && x <= q.x + z + 8 + 8 * t.testo.length && y >= q.y0 - 32 - su() && y <= q.y0 - 10 - su()) return { marker: t, x: q.x };
    }
    for (const [i, t] of cifre().entries()) {
      const q = dove(t.misura, t.pos); if (!q || (i === 0 && t.misura === 1 && !t.pos[0])) continue;   // il primo tempo, se sta all'inizio, non si sposta
      const sp = (q.y1 - q.y0) / 4;
      if (x >= q.x - 1.5 * sp && x <= q.x + 8 * sp && y >= q.y0 - 9 * sp - su() && y <= q.y0 - 2.5 * sp - su()) return { cifra: t, x: q.x };
    }
    return null;
  }
  // I posti dove si può lasciare: l'inizio di ogni nota o pausa della prima voce.
  function mete() {
    const musica = base.musica()[0] ?? [];
    return musica.flatMap((m, k) => m.accordi.filter((a) => !a.grazia).map((a) => ({ misura: k + 1, posizione: a.posizione, x: dove(k + 1, a.posizione)?.x }))).filter((p) => Number.isFinite(p.x));
  }
  // Quanto è lunga la linea che da «t» arriva in «meta»; 0 se la meta non viene dopo l'inizio.
  function lunghezza(t, meta) {
    const misure = stato().voci[0] ?? [];
    if (meta.misura < t.misura) return null;
    let l = meno(meta.posizione, t.pos); for (let m = t.misura; m < meta.misura; m++) l = piu(l, misure[m - 1].durata);
    return confronta(l, [0, 1]) > 0 ? l : null;
  }
  function code() {
    const l = mete(), misure = stato().voci[0] ?? [], n = misure.length; if (!n) return l;
    const x = dove(n, misure[n - 1].durata)?.x;
    return Number.isFinite(x) ? [...l, { misura: n, posizione: misure[n - 1].durata, x }] : l;
  }
  function sposta(preso, meta) {
    const messaggi = [], lunga = preso.coda && lunghezza(preso.coda, meta);
    if (preso.coda && !lunga) return;
    if (preso.marker || preso.coda) {
      const t = preso.marker ?? preso.coda, tutti = testiDiTempo(marcatori()), uguali = tutti.filter((u) => u.testo === t.testo);
      // bach toglie il primo marker con quel nome: si tolgono tutti gli uguali e si rimettono.
      for (let i = 0; i < uguali.length; i++) messaggi.push(`deletemarker tempotext ${t.nome}`);
      for (const u of uguali) {
        const mio = u.misura === t.misura && confronta(u.pos, t.pos) === 0, d = mio && preso.marker ? { misura: meta.misura, pos: meta.posizione } : u;
        const lungo = mio && preso.coda ? lunga : u.lunga;
        messaggi.push(`addmarker [${d.misura} ${testoRaz(d.pos)}] [tempotext ${u.nome}${lungo ? ` ${testoRaz(lungo)}` : ''}]`);
      }
      messaggi.push('showmarkers 0');
    } else {
      const t = preso.cifra;
      if (cifre().some((u) => u.misura === meta.misura && confronta(u.pos, meta.posizione) === 0)) return base.avvisa('There is already a tempo there');
      messaggi.push('cleartempi');
      for (const u of cifre()) {
        const mio = u.misura === t.misura && confronta(u.pos, t.pos) === 0 && u.bpm === t.bpm, d = mio ? { misura: meta.misura, pos: meta.posizione } : u;
        messaggi.push(`addtempo ${d.misura} [${u.figura} ${u.bpm} ${testoRaz(d.pos)}] @voices ${u.voci.join(' ')}`);
      }
    }
    const scelti = base.scelta(), vista = messaggi.filter((m) => m.startsWith('showmarkers '));
    const r = base.azione(messaggi.filter((m) => !vista.includes(m)), { muto: true });
    if (r.ok) { for (const m of vista) motore.cambia(oggetto, 'showmarkers', m.split(' ')[1]); base.scegli(scelti); } else base.avvisa(r.errore);
    letto.chiave = null; base.ridisegna();
  }
  return {
    giu(x, y, e) {
      if (e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const t = sotto(x, y); if (!t) return false;
      tirato = { ...t, x0: x, meta: null, mete: null }; return true;
    },
    trascina(x) {
      if (!tirato || Math.abs(x - tirato.x0) <= 4) return;
      tirato.mete ??= tirato.coda ? code() : mete(); const arrivo = tirato.x + x - tirato.x0;
      tirato.meta = tirato.mete.reduce((a, b) => (!a || Math.abs(b.x - arrivo) < Math.abs(a.x - arrivo) ? b : a), null); base.riquadro.livello.chiedi();
    },
    su(x, y, e) { const t = tirato; tirato = null; if (t?.meta && e.type !== 'pointercancel') sposta(t, t.meta); base.riquadro.livello.chiedi(); },
    muove: (x, y) => { const t = sotto(x, y); return t ? (t.coda ? 'ew-resize' : 'grab') : false; },
    disegna(c) {
      const testi = testiDiTempo(marcatori());
      if (testi.some((t) => t.lunga)) {
        const misure = stato().voci[0] ?? [];
        c.save(); c.strokeStyle = '#000'; c.lineWidth = 1.2; c.font = 'italic bold 14px "Times New Roman", serif';
        for (const t of testi) {
          if (!t.lunga) continue;
          const nuova = tirato?.coda && tirato.meta && tirato.coda.misura === t.misura && confronta(tirato.coda.pos, t.pos) === 0;
          const da = dove(t.misura, t.pos), z = nuova ? tirato.meta : fine(misure, t), a = dove(z.misura, z.posizione); if (!da || !a) continue;
          const x0 = da.x + c.measureText(t.testo).width + 5, x1 = Math.max(a.x - 10, x0 + 12), y = da.y0 - 19 - su();
          c.setLineDash([6, 4]); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
          c.setLineDash([]); c.beginPath(); c.moveTo(x1, y); c.lineTo(x1, y + 8); c.stroke();
        }
        c.restore();
      }
      if (tirato?.meta && !tirato.coda) {
        const q = dove(tirato.meta.misura, tirato.meta.posizione); if (!q) return;
        c.save(); c.strokeStyle = '#2a78d6'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(q.x, q.y0 - 40 - su()); c.lineTo(q.x, q.y1); c.stroke(); c.restore();
      }
    },
  };
}
