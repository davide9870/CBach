// voci.js — le voci aggiunte su un rigo, come in Dorico: dove non hanno note le loro pause non si vedono, e «End Voice»
// chiude la voce alla fine della battuta (via anche le pause dopo l'ultima nota). La musica non cambia: le pause restano,
// la pagina non le disegna.
//
// Il dato di «End Voice» è uno slot di bach, «finevoce», di tipo int, sulle note dell'ultimo accordo (1). Lo stesso slot con
// 2 su una pausa la nasconde, in qualunque voce: lo scrive l'importazione da Dorico.
//   base.finevoce.stato()      null se non si applica; altrimenti { chiusa } per il menu
//   base.finevoce()            mette o toglie, sulle note scelte o (in inserimento) sull'ultima prima del cursore
import { leggiMusicaFermo } from './base.js';
import { leggi, leggiFermo } from '../script/llll.js';
import { barraDi, pulsante } from './segni.js';

const NOME = 'finevoce', ULTIMO = 30;

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  const chiedi = (m) => motore.chiedi(oggetto, m)?.[0]?.[1] ?? '';
  function slot() {
    const info = (leggiFermo(chiedi('dump header')).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'int')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  // Le voci aggiunte: tutte quelle di un rigo tranne la prima (attributo numparts).
  function aggiunte() {
    const out = new Set(); let v = 1;
    for (const n of (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0)) { for (let i = 1; i < n; i++) out.add(v + i); v += n; }
    return out;
  }
  const chiude = (a, s) => !a.pausa && a.note.some((n) => Number((n.slot.get(s) ?? [])[0]) === 1);

  // ---- Disegno: le pause in più non si disegnano. bach manda un segno per ogni pausa allo schermo della pagina, che
  // chiede qui se saltarlo: lo si riconosce dal posto, che bach dice con «dumpnotepixelpos» (di una pausa dà il centro).
  // Un punto di valore accanto a una pausa è un segno a parte, e si salta con lei.
  let posti = [], firma = '';
  function guarda() {
    const voci = aggiunte(), { mio } = slot(); let nuovi = [];
    const larga = base.riquadro.tela.clientWidth || 1e5;   // fuori dallo schermo bach non disegna pause
    if (voci.size || mio) {
      // Letto dal corpo: base.musica() nel disegno lo farebbe ripartire senza fine.
      const musica = leggiMusicaFermo((motore.chiedi(oggetto, 'dump body') ?? []).map(([, t]) => t).join(' ')), { x: xDi } = motore.puntiNote(oggetto), righi = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1);
      musica.forEach((voce, v) => voce.forEach((m, j) => {
        const aggiunta = voci.has(v + 1), fine = mio && aggiunta ? m.accordi.findLastIndex((a) => chiude(a, mio)) : -1, vuota = aggiunta && m.accordi.every((a) => a.pausa), y = righi[v]?.[j]?.[1]?.map(Number); if (!y) return;
        m.accordi.forEach((a, i) => { if (!a.pausa) return; const x = xDi(v + 1, j + 1, i + 1); if (x > -60 && x < larga + 60) nuovi.push({ x, y0: y[0], y1: y[1], via: vuota || (fine >= 0 && i > fine) || (!!mio && Number((a.slot.get(mio) ?? [])[0]) === 2) }); });
      }));
      if (!nuovi.some((p) => p.via)) nuovi = [];
    }
    const ora = nuovi.map((p) => `${Math.round(p.x)} ${Math.round(p.y0)} ${p.via}`).join(); posti = nuovi.map((p) => ({ ...p, presa: false }));
    motore.schermo.salta = posti.length ? salta : null; if (ora === firma) return false; firma = ora; return true;
  }
  // Due voci sullo stesso rigo possono avere una pausa nello stesso punto: bach le disegna nell'ordine delle voci.
  function salta(x, y) {
    const vicine = posti.filter((p) => { const alto = p.y1 - p.y0; return Math.abs(p.x - x) < alto / 4 && y > p.y0 - 1.5 * alto && y < p.y1 + 1.5 * alto; }); if (!vicine.length) return false;
    if (vicine.every((p) => p.presa)) for (const p of vicine) p.presa = false;   // un altro livello, o un altro disegno
    const p = vicine.filter((q) => !q.presa).reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) - .5 ? b : a)); p.presa = true; return p.via;
  }
  // bach tiene i livelli già disegnati: se è cambiato ciò che si nasconde, si rifanno.
  if (base.riquadro) {
    const dopo = () => { if (guarda()) { motore.invia(oggetto, 0, 'refresh'); base.riquadro.chiedi(); } };
    base.riquadro.prima.add(guarda); via.push(() => base.riquadro.prima.delete(guarda), base.riquadro.livello.aggiungi({ disegna: dopo }), () => { motore.schermo.salta = null; });
  }

  // ---- Comando
  function bersaglio() {
    const scelti = base.scelta().filter((a) => !a.pausa); if (scelti.length) return scelti.at(-1);
    const p = base.inserimento?.attivo && base.punto(); if (!p) return null;
    const m = base.musica()[p.voce - 1]?.[p.misura - 1]; if (!m) return null;
    const prima = m.accordi.filter((a) => !a.pausa && a.posizione[0] / a.posizione[1] < p.posizione[0] / p.posizione[1] - 1e-9).at(-1);
    return prima ? { voce: p.voce, misura: p.misura, indice: prima.indice } : null;
  }
  const accordo = (t) => base.musica()[t.voce - 1][t.misura - 1].accordi.find((a) => a.indice === t.indice);
  function stato() {
    const t = bersaglio(); if (!t || !aggiunte().has(t.voce)) return null;
    const { mio } = slot(); return { chiusa: !!mio && base.musica()[t.voce - 1][t.misura - 1].accordi.some((a) => chiude(a, mio)) };
  }
  function comando() {
    const t = bersaglio(); if (!t) return base.avvisa('Select the last note of the voice first');
    if (!aggiunte().has(t.voce)) return base.avvisa('The first voice of a staff cannot be ended: select a note of an added voice');
    const { mio, libero } = slot(), s = mio || libero; if (!s) return base.avvisa('No free slot: free one of the 30 slots');
    const battuta = base.musica()[t.voce - 1][t.misura - 1].accordi, chiuse = mio ? battuta.filter((a) => chiude(a, mio)) : [];
    const messaggi = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type int] [range 0 1]]]`];
    const nota = (a, m) => (accordo({ ...t, indice: a.indice }) ?? a).note.forEach((_, k) => messaggi.push('unsel all', `sel note ${t.voce} ${t.misura} ${a.indice} ${k + 1}`, m));
    if (chiuse.length) for (const a of chiuse) nota(a, `eraseslot ${s}`); else nota(accordo(t), `setslot [${s} 1]`);
    const scelti = base.scelta(), e = base.azione(messaggi); if (!e.ok) return e;
    base.scegli(scelti);
    // In inserimento, chiusa la voce, si riprende dalla prima voce del rigo alla battuta dopo.
    if (!chiuse.length && base.inserimento?.attivo) {
      let prima = t.voce; while (aggiunte().has(prima)) prima--;
      const quante = base.musica()[prima - 1].length;
      base.mettiPunto({ voce: prima, misura: Math.min(quante, t.misura + 1), posizione: [0, 1] });
    }
    base.ridisegna(); return e;
  }
  comando.stato = stato; comando.slot = () => slot().mio; base.finevoce = comando;
  const barra = barraDi(base);
  if (barra) {
    const b = pulsante('End Voice', 'End the added voice at the end of this bar: select its last note (again to restart it)', () => comando());
    barra.append(b); via.push(() => b.remove());
  } via.push(() => { if (base.finevoce === comando) delete base.finevoce; });
  return () => via.forEach((f) => f());
}
