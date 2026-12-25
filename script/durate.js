// durate.js — modificatore delle durate: fa suonare legate le note sotto un arco.
// Lavora sulle note già uscite da bach, prima dell'avvio: roll, score e disegno non cambiano.
// Si aggiunge ad ascolto.modificatori e vale per ogni player.
//
//   ascolto.modificatori.push(creaDurate((oggetto) => legature.get(oggetto), regole));
//
// regole, in ms: sovrapposizione, quanto una nota dura oltre l'inizio della seguente;
// vuoto, il silenzio più lungo che si riempie. Oltre, il silenzio resta.
export const REGOLE = { sovrapposizione: 20, vuoto: 100 };
const PARI = .01;    // due istanti più vicini di così sono lo stesso: bach scrive gli onset arrotondati
const PAUSA = 1;     // nello score fra due note c'è un vuoto solo se è scritta una pausa

export function creaDurate(dammi, regole = REGOLE) {
  return (note, oggetto) => {
    const legature = dammi(oggetto); if (!legature) return note;
    legature.aggiorna();
    return legato(note, legature.archi.map((x) => ({ voce: x.voce, inizio: x.inizio.onset, fine: x.fine.onset })), regole, legature.tipo === "score");
  };
}
// archi: [{ voce, inizio, fine }], in ms. Restituisce note nuove, nello stesso ordine.
export function legato(note, archi, { sovrapposizione, vuoto } = REGOLE, score = false) {
  const esito = note.map((n) => ({ ...n }));
  for (const arco of archi) {
    const sotto = esito.filter((n) => n.voce === arco.voce && n.onset >= arco.inizio - PARI && n.onset <= arco.fine + PARI);
    const istanti = [...new Set(sotto.map((n) => n.onset))].sort((a, b) => a - b);
    for (const n of sotto) {
      const dopo = istanti.find((t) => t > n.onset + PARI); if (dopo === undefined) continue;
      const finisce = n.onset + n.durata, manca = dopo - finisce;
      if (manca > (score ? Math.min(PAUSA, vuoto) : vuoto) || dopo + sovrapposizione <= finisce) continue;
      n.prolunga = dopo + sovrapposizione - finisce;
      // Mentre questa scende, le successive dello stesso arco salgono, nello stesso tempo.
      n.scende = sovrapposizione;
      for (const q of sotto) if (Math.abs(q.onset - dopo) <= PARI) q.sale = sovrapposizione;
    }
  }
  return esito;
}
