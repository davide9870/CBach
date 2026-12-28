// dinamiche.js — le dinamiche si trascinano sotto un'altra nota della stessa voce, come in Dorico.
// Il dato resta lo slot 20 di bach: spostare un segno è toglierlo da un accordo e scriverlo su un
// altro, in un solo annulla. La forcella segue, perché bach la tira fino al segno seguente.
// Un clic senza trascinare sceglie la nota della dinamica.
import { piu } from './base.js';
import { allaFine } from './testi.js';

const SCRITTA = { '|': '', '=': '' };
const chi = (a) => `${a.voce} ${a.misura} ${a.indice}`;

export function trascinaDinamiche(base) {
  let preso = null;
  const accordi = () => base.musica().flat().flatMap((m) => m.accordi).filter((a) => !a.pausa && !a.grazia);
  const dove = (a, fine) => base.posto({ voce: a.voce, misura: a.misura, posizione: fine ? piu(a.posizione, a.durata) : a.posizione });
  // Il segno scritto sotto il punto, o null. «sp» è uno spazio del rigo.
  function sotto(x, y) {
    let meglio = null;
    for (const a of accordi()) for (const segno of a.slot.get(20) ?? []) {
      const fine = allaFine(segno), q = dove(a, fine); if (!q) continue;
      // Il «|» che chiude una forcella non si vede: non si prende.
      if (segno[1] === '|' && (!segno[2] || segno[2] === '=')) continue;
      // Il segno di fine sta subito prima del punto in cui la nota finisce: a sinistra
      // della dinamica della nota dopo, che altrimenti sarebbe sotto lo stesso puntatore.
      const sp = (q.y1 - q.y0) / 4, dx = Math.abs(x - (fine ? q.x - 1.5 * sp : q.x));
      if (dx <= (fine ? 1 : 2) * sp && y >= q.y1 + 1.5 * sp && y <= q.y1 + 8 * sp && (!meglio || dx < meglio.dx)) meglio = { a, segno, fine, q, sp, dx };
    }
    return meglio;
  }
  const bersaglio = (x) => preso.posti.reduce((m, p) => (!m || Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m), null);

  function sposta(da, segno, verso) {
    if (chi(da) === chi(verso)) return;
    const fine = allaFine(segno), suoi = (a) => a.slot.get(20) ?? [];
    if (suoi(verso).some((s) => allaFine(s) === fine && !(s[1] === '|'))) return base.avvisa('That note already has a dynamic');
    const scrivi = (a, lista) => ['unsel all', `sel chord ${chi(a)}`, lista.length ? `setslot [20 ${lista.map((s) => `[${s.join(' ')}]`).join(' ')}]` : 'eraseslot 20'];
    const resta = suoi(da).filter((s) => s !== segno);
    // Il segno d'inizio sta prima di quello di fine.
    const nuovi = [...suoi(verso).filter((s) => allaFine(s) !== fine), segno].sort((a, b) => Number(allaFine(a)) - Number(allaFine(b)));
    base.azione([...scrivi(da, resta), ...scrivi(verso, nuovi), 'unsel all']);
    base.ridisegna();
  }

  return {
    giu(x, y, e) {
      if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
      const t = sotto(x, y); if (!t) return false;
      const posti = accordi().filter((a) => a.voce === t.a.voce).flatMap((a) => { const q = dove(a, t.fine); return q ? [{ a, x: q.x }] : []; });
      preso = { ...t, posti, x0: x, x, mosso: false };
      return true;
    },
    trascina(x) {
      if (!preso) return;
      preso.x = x; preso.mosso ||= Math.abs(x - preso.x0) > 4; base.ridisegna();
    },
    su(x, y, e) {
      const p = preso; preso = null; if (!p) return;
      if (e.type !== 'pointercancel') {
        if (!p.mosso) base.scegli([{ voce: p.a.voce, misura: p.a.misura, indice: p.a.indice }]);
        else { const b = p.posti.reduce((m, q) => (!m || Math.abs(q.x - x) < Math.abs(m.x - x) ? q : m), null); if (b) sposta(p.a, p.segno, b.a); }
      }
      base.ridisegna();
    },
    muove(x, y) { return sotto(x, y) ? 'grab' : false; },
    disegna(ctx) {
      if (!preso?.mosso) return;
      const { segno, q, sp, x } = preso, b = bersaglio(x), forcella = segno[2] === '<' || segno[2] === '>' ? segno[2] : '';
      ctx.fillStyle = ctx.strokeStyle = '#2a78d6';
      ctx.font = `italic bold ${Math.round(2.4 * sp)}px "Times New Roman", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${SCRITTA[segno[1]] ?? segno[1]}${forcella}`, x, q.y1 + 4 * sp);
      if (b) { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.x, q.y0); ctx.lineTo(b.x, q.y1 + 2.5 * sp); ctx.stroke(); ctx.setLineDash([]); }
    },
  };
}
