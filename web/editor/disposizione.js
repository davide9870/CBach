// disposizione.js — l'unico posto dove si decide quanto un segno sta lontano dal rigo (regole anticollisione:
// Behind Bars per le priorità, Dorico per le distanze). Ogni segno si appoggia a ciò che ha già più vicino:
// gli strati si posano in ordine, dal più interno, e ognuno lascia un vuoto dal profilo di quelli prima.
// Solo calcoli, senza pagina: le misure sono in spazi del rigo, i posti in pixel.
//
//   const profilo = creaProfilo(scatole, stesso)     scatole: [{ voce, x0, x1, y0, y1 }]; stesso(a, b): stesso rigo?
//   profilo.posa({ voce, lato: 'sotto' | 'sopra', bordo, sp, minimo, vuoto, pezzi })
//       bordo: la linea del rigo da quella parte (y in pixel); pezzi: [{ x0, x1, su, giu }], su e giu in spazi
//       rispetto alla linea di base comune (quella delle lettere di una dinamica). Restituisce la distanza della
//       linea di base dal rigo, in spazi, e aggiunge i pezzi al profilo: lo strato seguente starà più in fuori.

// Le distanze di Dorico, misurate nelle partiture di Davide (spazi del rigo).
export const DISTANZE = {
  dinamica: { minimo: 3, vuoto: .75 },   // alla base delle lettere; la forcella ha il centro mezzo spazio sopra
  lettere: { su: 1.8, giu: .5 },         // quanto salgono e scendono le lettere dalla base
  forcella: { centro: -.5, meta: .6 },   // centro rispetto alla base, e mezza apertura
};

export function creaProfilo(scatole, stesso = (a, b) => a === b) {
  const l = [...scatole];
  function posa({ voce, lato = 'sotto', bordo, sp, minimo, vuoto, pezzi }) {
    const v = lato === 'sotto' ? 1 : -1;
    let quanto = minimo;
    for (const p of pezzi) for (const b of l) {
      if (!(b.x1 > p.x0 && b.x0 < p.x1) || !stesso(b.voce, voce)) continue;
      // Il bordo del segno più interno visto dal rigo, e quanto il nostro pezzo si spinge verso di lui.
      const fuori = v > 0 ? b.y1 - bordo : bordo - b.y0, verso = v > 0 ? p.su : p.giu;
      quanto = Math.max(quanto, fuori / sp + vuoto + verso);
    }
    const base = bordo + v * quanto * sp;
    for (const p of pezzi) l.push({ voce, x0: p.x0, x1: p.x1, y0: base - p.su * sp, y1: base + p.giu * sp, posato: true });
    return quanto;
  }
  return { posa, scatole: l };
}
