// clic.js — Cmd clic su una nota la aggiunge alla scelta, o la toglie dalla scelta, come in Dorico.
// In bach Cmd clic la cancellerebbe; sul vuoto e sulle pause resta quello di bach.
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

export function attacca(base) {
  const { motore, oggetto } = base;
  function sotto(x, y) {
    let meglio = null, d = 1;
    for (const [voce, suoi] of Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce)) {
      const dove = new Map(motore.posizioni(oggetto, suoi[0].id, suoi.at(-1).id).accordi.map((a) => [a.id, a]));
      suoi.forEach((a, i) => dove.get(a.id)?.note.forEach(([nx, ny, largo], k) => {
        const q = Math.hypot((nx - x) / (largo * .7), (ny - y) / (largo * .5)); if (q <= d) { d = q; meglio = { voce, i, nota: k + 1 }; }
      }));
    }
    const a = meglio && base.musica()[meglio.voce - 1]?.flatMap((m, k) => m.accordi.map((q) => ({ voce: meglio.voce, misura: k + 1, indice: q.indice, pausa: q.pausa, quante: q.note.length }))).filter((q) => !q.pausa)[meglio.i];
    return a ? { ...a, nota: meglio.nota } : null;
  }
  return base.aggiungiDisegno({ giu(x, y, e) {
    if (e.button !== 0 || !(MAC ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey || (MAC && e.ctrlKey)) return false;
    const n = sotto(x, y); if (!n) return false;
    const scelti = base.scelta().map(({ voce, misura, indice, note }) => ({ voce, misura, indice, note: [...note] })), suo = scelti.find((a) => a.voce === n.voce && a.misura === n.misura && a.indice === n.indice);
    if (!suo) scelti.push({ voce: n.voce, misura: n.misura, indice: n.indice, note: [n.nota] });
    else { const note = suo.note.length ? suo.note : Array.from({ length: n.quante }, (_, k) => k + 1); suo.note = note.includes(n.nota) ? note.filter((k) => k !== n.nota) : [...note, n.nota].sort((a, b) => a - b); }
    base.scegli(scelti.filter((a) => a !== suo || a.note.length)); base.ridisegna(); return true;
  } });
}
