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
  dinamicaSopra: { minimo: 2.5, vuoto: .75 },   // sopra il rigo: voci, e il rigo sotto di uno strumento a due righi
  accento: { minimo: 0, vuoto: .5 }, trillo: { minimo: 1, vuoto: .75 }, corona: { minimo: 1, vuoto: .25 }, arcata: { minimo: 1, vuoto: .25 },
  pedale: { minimo: 4, vuoto: .5 }, prova: { minimo: 3, vuoto: .75 },
  lettere: { su: 1.8, giu: .5 },         // quanto salgono e scendono le lettere dalla base
  forcella: { centro: -.5, meta: .6 },   // centro rispetto alla base, e mezza apertura
};

// Quelle che si possono regolare, con i nomi che hanno nel file delle impostazioni.
const NEL_FILE = { dynamicsBelow: 'dinamica', dynamicsAbove: 'dinamicaSopra', accent: 'accento', trill: 'trillo', fermata: 'corona', bowing: 'arcata', pedal: 'pedale', rehearsal: 'prova' };
export const leggiDistanze = () => Object.fromEntries(Object.entries(NEL_FILE).map(([n, k]) => [n, { fromStaff: DISTANZE[k].minimo, gap: DISTANZE[k].vuoto }]));
export function scriviDistanze(dati) {
  const buono = (v) => Number.isFinite(v) && v >= 0 && v <= 12;
  for (const [n, k] of Object.entries(NEL_FILE)) {
    const d = dati?.[n]; if (buono(d?.fromStaff)) DISTANZE[k].minimo = d.fromStaff; if (buono(d?.gap)) DISTANZE[k].vuoto = d.gap;
  }
}

const PASSO = 128;   // px: le scatole si cercano per colonne, se no in un brano lungo si guardano tutte per ogni segno
export function creaProfilo(scatole, stesso = (a, b) => a === b) {
  const l = [], colonne = new Map(), larghe = [];
  const colonna = (x) => Math.floor(x / PASSO);
  function metti(b) {
    l.push(b);
    if (!Number.isFinite(b.x0) || !Number.isFinite(b.x1) || b.x1 - b.x0 > 16 * PASSO) { larghe.push(b); return; }
    for (let c = colonna(b.x0); c <= colonna(b.x1); c++) { let d = colonne.get(c); if (!d) colonne.set(c, d = []); d.push(b); }
  }
  scatole.forEach(metti);
  function posa({ voce, lato = 'sotto', bordo, sp, minimo, vuoto, pezzi }) {
    const v = lato === 'sotto' ? 1 : -1;
    let quanto = minimo;
    for (const p of pezzi) {
      const conta = (b) => {
        if (!(b.x1 > p.x0 && b.x0 < p.x1) || !stesso(b.voce, voce)) return;
        // Il bordo del segno più interno visto dal rigo, e quanto il nostro pezzo si spinge verso di lui.
        const fuori = v > 0 ? b.y1 - bordo : bordo - b.y0, verso = v > 0 ? p.su : p.giu;
        quanto = Math.max(quanto, fuori / sp + vuoto + verso);
      };
      for (let c = colonna(p.x0); c <= colonna(p.x1); c++) colonne.get(c)?.forEach(conta);
      larghe.forEach(conta);
    }
    const base = bordo + v * quanto * sp;
    for (const p of pezzi) metti({ voce, x0: p.x0, x1: p.x1, y0: base - p.su * sp, y1: base + p.giu * sp, posato: true });
    return quanto;
  }
  return { posa, scatole: l };
}

// Quello che la pagina disegna si ferma dove comincia la musica, come fa bach: scorrendo non finisce su chiavi e nomi.
export function taglia(motore, oggetto, ctx, sp) {
  const x = Number(String(motore.chiedi(oggetto, 'getdomainpixels')?.[0]?.[1] ?? '').split(/\s+/)[1]);
  if (Number.isFinite(x)) { ctx.beginPath(); ctx.rect(x - sp, -1e4, 1e6, 2e4); ctx.clip(); }
  return Number.isFinite(x) ? x : -Infinity;
}
