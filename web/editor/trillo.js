// trillo.js — il trillo (articolazione «tr» di bach) si sente: nell'ascolto la nota si alterna con quella di sopra, come
// in Dorico. Il numero delle note non cambia, cambiano i colpi (vedi ascolto.js). La nota di sopra è il nome seguente
// senza alterazioni (C → D, E → F, Bb → C). Lo score non cambia.
import { centsDi } from './base.js';

const COLPO = 80, TRILLO = /^(tr|trill)$/i, NOMI = 'CDEFGAB';

export function sopra(nome, cents) {
  const m = /^([A-G])[^-\d]*(-?\d+)/i.exec(nome ?? '');
  if (m) { const i = NOMI.indexOf(m[1].toUpperCase()); if (i >= 0) return centsDi(`${NOMI[(i + 1) % 7]}${Number(m[2]) + (i === 6 ? 1 : 0)}`); }
  let c = Math.floor(cents / 100) * 100 + 100; while (![0, 200, 400, 500, 700, 900, 1100].includes(((c % 1200) + 1200) % 1200)) c += 100;
  return c;
}

export function attacca(base) {
  const { motore, oggetto } = base;
  function modifica(note, o) {
    if (o !== oggetto) return note;
    const testo = motore.chiedi(oggetto, 'dump body')?.map(([, t]) => t).join(' ') ?? '';
    if (!/\[ 22 [^\][]*\btr(ill)?\b/.test(testo)) return note;
    // Le note con il trillo: per voce e inizio, le altezze col loro nome.
    const per = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce), con = new Map();
    base.musica().forEach((v, i) => v.flatMap((m) => m.accordi).filter((a) => !a.pausa).forEach((a, k) => {
      const onset = per.get(i + 1)?.[k]?.onset;
      if (onset !== undefined && a.note.some((n) => (n.slot.get(22) ?? []).flat(9).some((s) => TRILLO.test(String(s))))) con.set(`${i + 1} ${onset.toFixed(1)}`, a.note);
    }));
    return note.map((n) => {
      const sue = con.get(`${n.voce} ${n.onset.toFixed(1)}`);
      if (!sue || n.colpi || Object.getOwnPropertyDescriptor(n, 'durata')?.get) return n;   // col tremolo o dentro un glissando il trillo tace
      // In un accordo trilla la nota più alta.
      if (n.cents < Math.max(...sue.map((q) => q.cents)) - 1) return n;
      let quanti = Math.floor(n.durata / COLPO); if (quanti % 2 === 0) quanti--;   // dispari: finisce sulla nota scritta
      if (quanti < 3) return n;
      const alta = sopra(sue.reduce((a, b) => (b.cents > a.cents ? b : a)).nome, n.cents), lungo = n.durata / quanti;
      const colpi = Array.from({ length: quanti }, (_, k) => ({ inizio: k * lungo, durata: lungo, cents: k % 2 ? alta : n.cents, vel: n.vel }));
      return Object.create(Object.getPrototypeOf(n), { ...Object.getOwnPropertyDescriptors(n), colpi: { value: colpi, enumerable: true } });
    });
  }
  if (base.ascolto) base.ascolto.modificatori.push(modifica);
  base.trillo = { modifica };
  return () => { const m = base.ascolto?.modificatori, i = m?.indexOf(modifica) ?? -1; if (i >= 0) m.splice(i, 1); delete base.trillo; };
}
