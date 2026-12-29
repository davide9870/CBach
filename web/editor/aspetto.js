// aspetto.js — come in Dorico: note invisibili e punto di valore nascosto, nota per nota.
//   - Invisibile: la nota ha uno slot «invisibile» di tipo colore, con opacità 0, e bach è collegato a quello slot
//     per il colore delle note (linknotecolortoslot): testa, gambo, alterazione e punto spariscono da soli.
//     Scelta, la nota si vede nel colore della scelta, così la si ritrova e la si può rimostrare.
//   - Senza punto: la nota ha uno slot «senzapunto»; il punto lo copre la pagina. La durata non cambia.
// Sono slot di bach: si copiano con le note, si annullano, stanno nel file.
//   base.aspetto = { invisibile(), senzaPunto() }   sulle note scelte, e di nuovo per togliere
import { leggi, leggiFermo } from '../script/llll.js';
import { conAspetto } from '../script/musicxml.js';
import { fila } from './glissando.js';
import { barraDi, pulsante } from './segni.js';

const INVISIBILE = { nome: 'invisibile', tipo: 'color', valore: '0. 0. 0. 0.' }, SENZAPUNTO = { nome: 'senzapunto', tipo: 'int', valore: '1' }, ULTIMO = 30;

export function attacca(base) {
  const { motore, oggetto } = base;
  // Il numero dello slot con quel nome, e il primo libero dall'alto.
  const leggiSlot = (testo) => (leggi(testo).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
  let slot = { testo: null, info: [] };   // un disegno chiede più volte lo stesso testo, lungo quanto il brano
  function cerca({ nome, tipo }, testo) {
    if (slot.testo !== testo) slot = { testo, info: leggiSlot(testo) };
    const { info } = slot;
    const mio = info.find((s) => s.name === nome && s.type === tipo)?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  function commuta(che) {
    const scelti = base.scelta().filter((a) => !a.pausa);
    const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
    if (!scelti.length) return no('Select at least one note');
    const testo = base.testo(), { mio, libero } = cerca(che, testo), slot = mio || libero;
    if (!slot) return no('No free slot: free one of the 30 slots');
    const note = scelti.flatMap((a) => (a.note.length ? a.note : a.accordo.note.map((_, i) => i + 1)).map((n) => ({ a, n })));
    const ce = ({ a, n }) => (a.accordo.note[n - 1]?.slot.get(slot) ?? []).length > 0;
    const togli = !!mio && note.every(ce);
    const m = mio ? [] : [`score [slotinfo [${slot} [name ${che.nome}] [type ${che.tipo}]]]`];
    for (const { a, n } of note) m.push('unsel all', `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`, togli ? `eraseslot ${slot}` : `setslot [${slot} ${che.valore}]`);
    const r = base.azione(m); if (r.ok) { collega(); base.scegli(scelti); base.ridisegna(); } return r;
  }
  // L'attributo che fa usare a bach il colore dello slot. Non è un passo di annulla e non serve toglierlo.
  function collega() {
    const { mio } = cerca(INVISIBILE, base.testo()); if (!mio) return;
    if (Number(motore.leggi(oggetto, 'linknotecolortoslot')) !== mio) motore.cambia(oggetto, 'linknotecolortoslot', String(mio));
  }

  // ---- Punto di valore: si copre quello che bach disegna.
  const nascosti = () => {
    const testo = base.testo({ mostrato: true }), { mio } = cerca(SENZAPUNTO, testo); if (!mio) return null;
    return { slot: mio, testo };
  };
  const fondo = () => { const v = (motore.leggi(oggetto, 'bgcolor') ?? '').split(/\s+/).map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgb(${v.slice(0, 3).map((x) => Math.round(x * 255))})` : '#fff'; };
  // bach disegna i tagli addizionali anche sotto una nota invisibile: se tutto l'accordo lo è, si coprono.
  function tagli(c) {
    const testo = base.testo({ mostrato: true }), { mio } = cerca(INVISIBILE, testo); if (!mio) return;
    const scelti = new Set(motore.accordi(oggetto, 0).filter((a) => a.scelto).map((a) => a.id));
    for (const a of fila(base.musica(), '', motore.accordi(oggetto, mio)).flat()) {
      if (a.pausa || scelti.has(a.id) || !a.note.every((n) => (n.slot.get(mio) ?? []).length)) continue;
      const p = motore.posizioni(oggetto, a.id, a.id).accordi.find((q) => q.id === a.id), [y0, y1] = misuraY(a), sp = (y1 - y0) / 4; if (!p || !(sp > 0)) continue;
      c.fillStyle = fondo();
      for (const [x, y, largo] of p.note) for (const verso of [-1, 1]) for (let q = (verso < 0 ? y0 : y1) + verso * sp; verso * (y - q) > -.3 * sp; q += verso * sp) c.fillRect(x - (largo || sp * 1.2) / 2 - .5 * sp, q - 2, (largo || sp * 1.2) + sp, 4);
    }
  }
  function disegna(c) {
    tagli(c);
    const s = nascosti(); if (!s) return;
    const voci = fila(base.musica(), '', motore.accordi(oggetto, s.slot));
    for (const a of voci.flat()) {
      if (a.pausa || !a.note.some((n) => (n.slot.get(s.slot) ?? []).length)) continue;
      const p = motore.posizioni(oggetto, a.id, a.id).accordi.find((q) => q.id === a.id); if (!p) continue;
      const [, y0, y1] = [0, ...misuraY(a)], sp = (y1 - y0) / 4; if (!(sp > 0)) continue;
      c.fillStyle = fondo();
      a.note.forEach((n, j) => {
        if (!(n.slot.get(s.slot) ?? []).length || !p.note[j]) return;
        const [x, y, largo] = p.note[j], suRiga = Math.round((y1 - y) / (sp / 2)) % 2 === 0, yp = y - (suRiga ? sp / 2 : 0);
        c.fillRect(x + (largo || sp * 1.2) / 2 + .12 * sp, yp - .36 * sp, 1.6 * sp, .72 * sp);   // sta fra due righe: il rigo resta
      });
    }
  }
  function misuraY(a) {
    const m = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '')[a.voce]?.[a.misura - 1]?.[1];
    return m ? m.map(Number) : [0, 0];
  }

  // ---- MusicXML
  function perXml() {
    const testo = base.testo(), i = cerca(INVISIBILE, testo).mio, s = cerca(SENZAPUNTO, testo).mio;
    if (!i && !s) return null;
    const voci = base.musica().map((v) => v.flatMap((m) => m.accordi.filter((a) => !a.pausa).map((a) => a.note.map((n) => ({ nascosta: !!i && (n.slot.get(i) ?? []).length > 0, senzaPunto: !!s && (n.slot.get(s) ?? []).length > 0 }))))).filter((v) => v.length);
    return voci.some((v) => v.some((a) => a.some((n) => n.nascosta || n.senzaPunto))) ? voci : null;
  }

  const comandi = { invisibile: () => commuta(INVISIBILE), senzaPunto: () => commuta(SENZAPUNTO) };
  base.aspetto = comandi;
  const via = [() => { delete base.aspetto; }, base.riquadro?.livello?.aggiungi({ disegna }) ?? (() => {})];
  const b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    gruppo.append(pulsante('Hide', 'Make the selected notes invisible, or show them again', comandi.invisibile), pulsante('No dot', 'Hide the augmentation dot of the selected notes, or show it again', comandi.senzaPunto));
    b.append(gruppo); via.push(() => gruppo.remove());
  }
  if (base.chiavi?.xml) {
    const xml = (t) => { const v = perXml(); return v ? conAspetto(t, v) : t; }, serve = () => !!perXml();
    base.chiavi.xml.push(xml); base.chiavi.daCorreggere.push(serve);
    via.push(() => { for (const [l, f] of [[base.chiavi?.xml, xml], [base.chiavi?.daCorreggere, serve]]) { const k = l?.indexOf(f) ?? -1; if (k >= 0) l.splice(k, 1); } });
  }
  collega();
  return () => via.forEach((f) => f());
}
