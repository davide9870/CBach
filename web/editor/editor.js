// editor.js — accende l'editor in stile Dorico di uno score: la base e le sue parti.
// Ogni parte è un file di questa cartella che esporta
//   export function attacca(base) { …; return () => { /* smettere, facoltativo */ }; }
// attacca si chiama una volta sola, alla prima accensione o quando il brano ne ha bisogno (SERVONO); da spento i tasti e il disegno
// messi con la base non fanno nulla (per il resto: base.su('acceso', f), base.acceso).
//   modulo.editor.accendi(true)     come il messaggio «cbach.editor 1»
//   await modulo.editor.pronto      quando le parti sono caricate
//   modulo.editor.base              vedi base.js
import { creaBase } from './base.js';
import { leggi } from '../script/llll.js';

// Nell'ordine in cui si attaccano: per tasti e gesti vince l'ultima.
const PARTI = ['scorrimento', 'forza', 'chiavi', 'armature', 'metro', 'glissando', 'segni', 'aspetto', 'altrorigo', 'spazio', 'dinamiche-grazie', 'teste', 'tremolo', 'frecce', 'suona', 'clic', 'travature', 'inserimento', 'popover', 'misure-chiavi', 'misure', 'tecniche', 'scritte', 'voci', 'gambi', 'trillo', 'simboli', 'righi', 'linee', 'impostazioni'];

// Con questi marker lo score mostrato non è la musica vera (chiavi e armature a metà brano): le parti
// si attaccano anche a editor spento, altrimenti si vedrebbero note spostate senza la loro chiave.
// Lo stesso con lo slot «glissando» di glissando.js: senza, le note nascoste non avrebbero la linea.
// E con le playing techniques di tecniche.js: senza, non si vedrebbero i loro simboli.
const SERVONO = /^(staffgroup$|(chiave|clef|armatura|key|timesig)-)/, OGNI = 250;   // ms fra due controlli

export function creaEditor({ motore, oggetto, ...altro }) {
  let base = null, caricato = false, chiuso = false, attesa = 0; const via = [], mancanti = [];
  const editor = {
    pronto: Promise.resolve(), mancanti,
    get base() { return base ??= creaBase({ motore, oggetto, ...altro }); },
    get glissando() { return base?.glissando?.parte ?? null; },   // per l'inspector (aggiunte.js)
    get linee() { return base?.linee ?? null; },
    get acceso() { return base?.acceso ?? false; },
    accendi(si = true) { if (si) attacca(); return base ? base.accendi(si) : false; },
    chiudi() { chiuso = true; clearTimeout(attesa); smetti(); via.forEach((f) => f()); base?.chiudi(); },
  };
  function attacca() {
    if (caricato) return;
    caricato = true; clearTimeout(attesa); smetti(); editor.pronto = carica(editor.base);
  }
  async function carica(base) {
    const moduli = await Promise.all(PARTI.map((n) => import(`./${n}.js`).catch((e) => { mancanti.push(n); console.info(`Editor part not loaded: ${n}.js (${e.message})`); return null; })));
    if (chiuso) return;
    moduli.forEach((m, i) => {
      if (!m) return;
      try { const f = m.attacca(base); if (typeof f === 'function') via.push(f); } catch (e) { mancanti.push(PARTI[i]); console.error(`Editor part ${PARTI[i]}.js could not start: ${e.message}`); }
    });
  }
  function guarda() {
    attesa = 0; if (chiuso || caricato) return;
    const testa = leggi(motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? ''), parte = (n) => testa.find((e) => Array.isArray(e) && e[0] === n) ?? [];
    const glissandi = parte('slotinfo').some((s) => Array.isArray(s) && s.some((c) => Array.isArray(c) && c[0] === 'name' && (c[1] === 'glissando' || c[1] === 'senzapunto' || c[1] === 'altrorigo' || c[1] === 'line' || /^"?free text"?$/.test(c.slice(1).join(' ')))));
    const simboli = parte('slotinfo').some((s) => Array.isArray(s) && s.some((c) => Array.isArray(c) && c[0] === 'name' && /^"?(pedal|arpeggio|rehearsal|technique line|dynamic words)"?$/.test(c.slice(1).join(' '))));
    const tecniche = parte('articulationinfo').some((a) => Array.isArray(a) && a.some((c) => Array.isArray(c) && c[1] === 'playingtechnique'));
    const tremoli = parte('articulationinfo').some((s) => Array.isArray(s) && s.some((c) => Array.isArray(c) && c[0] === 'fullname' && /^dtrem\d$/.test(c[1])));   // fra due note: le teste da sole ingannano
    if (glissandi || simboli || tremoli || tecniche || parte('numparts').slice(1).some((n) => Number(n) > 1) || parte('markers').flat(3).some((x) => SERVONO.test(x))) attacca();
  }
  const smetti = motore.su('cambio', (o) => { if (o === oggetto) attesa ||= setTimeout(guarda, OGNI); });
  return editor;
}
