// gambi.js — «Flip Stem» come in Dorico: gira il verso del gambo delle note scelte; in una travatura girano tutti
// insieme. Di nuovo, e torna il verso che decide bach.
//
// Il dato è uno slot di bach, «gambo», di tipo int (1 in su, -1 in giù), sulle note. Il disegno lo fa il ponte
// (ponte/gambi.cpp): bach non ha un comando suo.
//   base.giraGambo()      sulle note scelte
//   base.giraGambo.si()   true se c'è qualcosa da girare
import { leggi } from '../script/llll.js';

const NOME = 'gambo', ULTIMO = 30;

export function attacca(base) {
  const { motore, oggetto } = base;
  function slot() {
    const testa = motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '';
    const info = (leggi(testa).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'int')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  const scelti = () => base.scelta().filter((a) => !a.pausa);
  function comando() {
    const note = scelti(); if (!note.length) return base.avvisa('Select the notes first');
    const { mio, libero } = slot(), s = mio || libero; if (!s) return base.avvisa('No free slot: free one of the 30 slots');
    const musica = base.musica(), messaggi = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type int] [range -1 1]]]`], fatti = new Set();
    for (const t of note) {
      if (fatti.has(`${t.voce} ${t.misura} ${t.indice}`)) continue;
      const [verso, ...gruppo] = motore.compagni(oggetto, t.voce, t.misura, t.indice).split(' ').map(Number);
      const accordi = musica[t.voce - 1][t.misura - 1].accordi.filter((a) => !a.pausa && gruppo.includes(a.indice));
      // Se la travatura è già girata a mano si torna al verso di bach, altrimenti si gira.
      const girata = !!mio && accordi.some((a) => a.note.some((n) => Number((n.slot.get(mio) ?? [])[0])));
      for (const a of accordi) {
        fatti.add(`${t.voce} ${t.misura} ${a.indice}`);
        a.note.forEach((_, k) => messaggi.push('unsel all', `sel note ${t.voce} ${t.misura} ${a.indice} ${k + 1}`, girata ? `eraseslot ${s}` : `setslot [${s} ${-verso}]`));
      }
    }
    const prima = base.scelta(), e = base.azione(messaggi); if (!e.ok) return e;
    base.scegli(prima); base.ridisegna(); return e;
  }
  comando.si = () => scelti().length > 0;
  base.giraGambo = comando;
  return () => { if (base.giraGambo === comando) delete base.giraGambo; };
}
