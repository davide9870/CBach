// dinamiche-grazie.js — bach disegna la dinamica (e il capo della forcella) di un'acciaccatura spostata dalla sua
// testa, di 5/7 della testa per ogni 100% di zoom orizzontale. Qui si rimette a posto mentre i segni vanno sul
// canvas: bach e lo score non cambiano. Lo scarto è lo stesso che motore.js corregge in «posizioni».
const TESTO = 5, LINEA = 4;                  // comandi di schermo.js
const MUSICALE = (c) => c >= 0xe520 && c <= 0xe54f;   // le dinamiche nel font (SMuFL)
const leggi = new TextDecoder();
const lungo = (n, i) => ({ 1: 5, 2: 2, 3: 7 + n[i + 6], 4: 8 + n[i + 7], 5: 15, 6: 12 })[n[i]];

// Le acciaccature: dove bach mette il loro segno (x) e di quanto va spostato (dx). E le altre note, che possono avere
// una dinamica propria in quello stesso posto (su un rigo più in basso). bach non dice chi ha lo slot 20: non serve,
// si sposta solo una dinamica che cade lì.
function bersagli(motore, o) {
  const tutti = motore.accordi(o, 0); if (!tutti.some((a) => a.durata === 0)) return null;
  const zoom = Number(motore.leggi(o, 'zoom')) / 100 || 1, grazie = new Set(tutti.filter((a) => a.durata === 0).map((a) => a.id));
  const lista = [], altre = [];
  for (const suoi of Map.groupBy(tutti, (a) => a.voce).values())
    for (const a of motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi) {
      if (!a.note.length) continue;
      const testa = Math.max(...a.note.map((n) => n[2])), x = a.note[0][0], y = Math.max(...a.note.map((n) => n[1])), dx = a.gambo * testa * 5 / 7 * zoom;
      if (!grazie.has(a.id)) altre.push({ x, y }); else if (dx) lista.push({ x: x - dx, dx, y, testa, mezza: 0 });
    }
  return { lista, altre };
}
// Sotto l'acciaccatura, sul suo rigo: non quella di una nota di un rigo più in basso, che sta fra le due.
const sua = (q, centro, y, altre) => y > q.y && y - q.y < 16 * q.testa && !altre.some((a) => a.y > q.y + q.testa && a.y < y && Math.abs(a.x - centro) <= .35 * q.testa);

function correggi(schermo, n, byte, { lista, altre }) {
  // La dinamica scritta: il suo centro cade sul posto sbagliato dell'acciaccatura, sotto le sue note.
  for (let i = 0; i < n.length; i += lungo(n, i)) {
    if (n[i] !== TESTO) continue;
    const testo = leggi.decode(byte.slice(n[i + 13], n[i + 13] + n[i + 14])); if (!MUSICALE(testo.codePointAt(0))) continue;
    const famiglia = leggi.decode(byte.slice(n[i + 11], n[i + 11] + n[i + 12]));
    const mezza = schermo.misura(testo, famiglia, n[i + 6], n[i + 7], n[i + 8]).larghezza / 2;
    const q = lista.find((b) => Math.abs(n[i + 9] + mezza - b.x) <= .6 * b.testa && sua(b, n[i + 9] + mezza, n[i + 10], altre)); if (!q) continue;
    n[i + 9] += q.dx; q.mezza = mezza; q.base = n[i + 10]; q.corpo = n[i + 8];
  }
  // Il capo di una forcella: una linea un poco inclinata che parte o arriva accanto a quel posto.
  for (let i = 0; i < n.length; i += lungo(n, i)) {
    if (n[i] !== LINEA) continue;
    const punti = [];
    for (let k = i + 8; k < i + 8 + n[i + 7];) { const che = n[k]; if (che === 3) { k++; continue; } if (che === 2) { punti.length = 0; break; } punti.push(k + 1); k += 3; }
    if (punti.length !== 2) continue;
    const [p, r] = punti, larga = Math.abs(n[r] - n[p]), alta = Math.abs(n[r + 1] - n[p + 1]);
    if (!alta || alta > .6 * larga) continue;   // righi, tagli e gambi sono diritti; la barretta dell'acciaccatura è ripida
    for (const k of [p, r]) {
      const q = lista.find((b) => {
        const corpo = b.corpo ?? 7 * b.testa, vicino = b.mezza + .11 * corpo;   // il margine di bach fra segno e forcella
        return (b.base === undefined ? n[k + 1] > b.y + 2 * b.testa && n[k + 1] - b.y < 16 * b.testa : Math.abs(n[k + 1] - b.base) < .8 * corpo)
          && Math.min(Math.abs(n[k] - b.x - vicino), Math.abs(n[k] - b.x + vicino)) <= .6 * b.testa;
      });
      if (q) n[k] += q.dx;
    }
  }
}

export function attacca(base) {
  const { motore, oggetto: o } = base, { schermo } = motore;
  // Solo i segni di questo score: si guarda chi bach sta disegnando.
  let mio = 0;
  const prima = { segni: schermo.segni, disegna: motore.disegna, invia: motore.invia };
  const segno = (f) => (...a) => { if (a[0] !== o) return f(...a); mio++; try { return f(...a); } finally { mio--; } };
  const nostri = {
    disegna: segno(prima.disegna),
    invia: segno(prima.invia),   // «exportimage» disegna mentre riceve il messaggio
    segni(n, byte) {
      if (mio) {
        const copia = n.slice(), testi = byte.slice();   // le domande a bach possono spostare la memoria
        const dove = bersagli(motore, o); if (dove) correggi(schermo, copia, testi, dove);
        return prima.segni.call(schermo, copia, testi);
      }
      return prima.segni.call(schermo, n, byte);
    },
  };
  motore.disegna = nostri.disegna; motore.invia = nostri.invia; schermo.segni = nostri.segni;
  base.riquadro?.chiedi();
  return () => {
    if (motore.disegna === nostri.disegna) motore.disegna = prima.disegna;
    if (motore.invia === nostri.invia) motore.invia = prima.invia;
    if (schermo.segni === nostri.segni) schermo.segni = prima.segni;
  };
}
