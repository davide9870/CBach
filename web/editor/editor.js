// editor.js — accende l'editor in stile Dorico di uno score: la base e le sue parti.
// Ogni parte è un file di questa cartella che esporta
//   export function attacca(base) { …; return () => { /* smettere, facoltativo */ }; }
// attacca si chiama una volta sola, alla prima accensione; da spento i tasti e il disegno
// messi con la base non fanno nulla (per il resto: base.su('acceso', f), base.acceso).
//   modulo.editor.accendi(true)     come il messaggio «cbach.editor 1»
//   await modulo.editor.pronto      quando le parti sono caricate
//   modulo.editor.base              vedi base.js
import { creaBase } from './base.js';

// Nell'ordine in cui si attaccano: per tasti e gesti vince l'ultima.
const PARTI = ['scorrimento', 'chiavi', 'armature', 'glissando', 'segni', 'inserimento', 'popover'];

export function creaEditor({ motore, oggetto, riquadro, ascolto }) {
  let base = null, chiuso = false; const via = [], mancanti = [];
  const editor = {
    pronto: Promise.resolve(), mancanti,
    get base() { return base ??= creaBase({ motore, oggetto, riquadro, ascolto }); },
    get acceso() { return base?.acceso ?? false; },
    accendi(si = true) {
      if (si && !base) editor.base; if (!base) return false;
      if (si && !editor.caricato) { editor.caricato = true; editor.pronto = carica(); }
      return base.accendi(si);
    },
    chiudi() { chiuso = true; via.forEach((f) => f()); base?.chiudi(); },
  };
  async function carica() {
    const moduli = await Promise.all(PARTI.map((n) => import(`./${n}.js`).catch((e) => { mancanti.push(n); console.info(`Editor part not loaded: ${n}.js (${e.message})`); return null; })));
    if (chiuso) return;
    moduli.forEach((m, i) => {
      if (!m) return;
      try { const f = m.attacca(base); if (typeof f === 'function') via.push(f); } catch (e) { mancanti.push(PARTI[i]); console.error(`Editor part ${PARTI[i]}.js could not start: ${e.message}`); }
    });
  }
  return editor;
}
