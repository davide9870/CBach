// segni-esterni.js — i segni che una legatura di portamento deve lasciare dentro di sé: accenti e marcato ai due capi,
// trillo, corona e arcate sotto tutta la legatura. bach li mette attaccati alla nota: con l'editor acceso, solo per le
// note dove serve, il suo segno non va sulla pagina e lo si ridisegna più in fuori, nell'ordine di disposizione.js.
import { creaProfilo, DISTANZE, taglia } from './disposizione.js';
import { ingombri as archi } from '../legature.js';
import { leggiFermo } from '../script/llll.js';

// Nell'ordine in cui si allontanano dalla nota. «ai capi»: fuori solo se la nota comincia o finisce la legatura.
const SEGNI = [
  { nomi: ['acc', 'accent'], glifo: '\uE4A0', sotto: '\uE4A1', dist: 'accento', alto: 1, capi: true },
  { nomi: ['mart', 'martellato'], glifo: '\uE4AC', sotto: '\uE4AD', dist: 'accento', alto: 1, capi: true },
  { nomi: ['tr', 'trill'], glifo: '\uE566', dist: 'trillo', alto: 1.5 },
  { nomi: ['fermup', 'ferm', 'fermata'], glifo: '\uE4C0', sotto: '\uE4C1', dist: 'corona', alto: 1.3 },
  { nomi: ['fermshort'], glifo: '\uE4C4', sotto: '\uE4C5', dist: 'corona', alto: 1.5 },
  { nomi: ['fermlong'], glifo: '\uE4C6', sotto: '\uE4C7', dist: 'corona', alto: 1.3 },
  { nomi: ['ubow'], glifo: '\uE612', dist: 'arcata', alto: 1.6 },
  { nomi: ['dbow'], glifo: '\uE610', dist: 'arcata', alto: 1.3 },
];
const di = (nome) => SEGNI.findIndex((s) => s.nomi.includes(String(nome).toLowerCase()));
const DI_BACH = (c) => (c >= 0xe4a0 && c <= 0xe4cf) || c === 0xe566 || c === 0xe610 || c === 0xe612 || (c >= 0xeaa0 && c <= 0xeaaf);
const lungo = (n, i) => ({ 1: 5, 2: 2, 3: 7 + n[i + 6], 4: 8 + n[i + 7], 5: 15, 6: 12 })[n[i]];
const testi = new TextDecoder();

export function creaSegniEsterni(base) {
  const { motore, oggetto: o } = base, { schermo } = motore ?? {};
  // id dell'accordo -> { voce, segni: [indici in SEGNI] }
  let scelti = new Map(), firma = '';
  function leggi() {
    const nuovi = new Map(), l = base.legature;
    if (base.acceso && l?.archi?.length) {
      const suoi = Map.groupBy(motore.accordi(o, 0), (a) => a.voce);
      const scritti = new Map();   // id -> nomi dello slot 22
      base.musica().forEach((v, i) => v.flatMap((m) => m.accordi).filter((a) => !a.pausa).forEach((a, k) => {
        const id = suoi.get(i + 1)?.[k]?.id; if (id !== undefined) scritti.set(id, a.note.flatMap((n) => n.slot.get(22) ?? []).flat(9));
      }));
      for (const x of l.archi) for (let p = x.inizio.posto; p <= x.fine.posto; p++) {
        const id = l.accordi[p]?.id, capo = p === x.inizio.posto || p === x.fine.posto;
        const segni = [...new Set((scritti.get(id) ?? []).map(di).filter((s) => s >= 0 && (capo || !SEGNI[s].capi)))].sort((a, b) => a - b);
        if (segni.length) nuovi.set(id, { voce: x.voce, segni });
      }
    }
    const ora = JSON.stringify([...nuovi]); const cambiato = ora !== firma; scelti = nuovi; firma = ora;
    return cambiato;
  }
  // La legatura deve passare vicino alla nota: il segno che ne esce non conta più nell'altezza dell'accordo.
  function ritocca(accordi) {
    for (const a of accordi) {
      if (!scelti.has(a.id) || !a.note.length) continue;
      const testa = a.note[0][2], y = a.note.map((n) => n[1]);
      a.alto = Math.min(...y, a.gambo > 0 ? a.punta : Infinity) - testa * .5;
      a.basso = Math.max(...y, a.gambo < 0 ? a.punta : -Infinity) + testa * .5;
    }
    return accordi;
  }
  // Dove vanno, in pixel: [{ id, voce, x, y0, y1, sp, glifo }].
  function posti() {
    if (!scelti.size || !base.legature) return [];
    const note = new Map(), dopo = new Map();   // dopo: la x della nota che segue, dove finisce la linea del trillo
    for (const suoi of Map.groupBy(motore.accordi(o, 0), (a) => a.voce).values()) {
      if (!suoi.some((a) => scelti.has(a.id))) continue;
      const l = motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi;
      l.forEach((a, i) => { if (scelti.has(a.id)) { note.set(a.id, a); dopo.set(a.id, l[i + 1]?.x); } });
    }
    if (!note.size) return [];
    const curve = archi(motore, base.legature), ottave = (base.chiavi?.postoOttave(undefined, true) ?? []).map((q) => ({ voce: q.s.v, x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y1 }));
    const profilo = creaProfilo([...curve, ...ottave]), out = [];
    // La linea del trillo si ferma prima della stanghetta, anche se la nota dopo è nella misura seguente.
    const righi = leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? ''), stanghetta = (voce, x) => righi[voce]?.map((m) => m?.[0]?.map(Number)).find((m) => m && x >= m[0] && x < m[1])?.[1] ?? Infinity;
    for (const [id, { voce, segni }] of scelti) {
      const a = note.get(id); if (!a?.note.length) continue;
      const testa = a.note[0][2], sp = testa / 1.25, X = a.note[0][0];
      const suo = curve.find((c) => c.voce === voce && c.x1 > X - testa && c.x0 < X + testa), lato = suo?.verso > 0 ? 'sotto' : 'sopra', v = lato === 'sopra' ? -1 : 1;
      const y = a.note.map((n) => n[1]), bordo = v < 0 ? Math.min(...y, a.gambo > 0 ? a.punta : Infinity) - testa / 2 : Math.max(...y, a.gambo < 0 ? a.punta : -Infinity) + testa / 2;
      for (const i of segni) {
        const s = SEGNI[i], su = v < 0 ? s.alto : 0, giu = v < 0 ? 0 : s.alto;
        const fine = s.nomi[0] === 'tr' ? Math.max(X + 3 * sp, Math.min(dopo.get(id) ?? X + 5 * sp, stanghetta(voce, X)) - sp) : X + .8 * sp;
        const quanto = profilo.posa({ voce, lato, bordo, sp, ...DISTANZE[s.dist], pezzi: [{ x0: X - .8 * sp, x1: fine, su, giu }] });
        const riga = bordo + v * quanto * sp;
        out.push({ id, voce, fine, onda: s.nomi[0] === 'tr', x: X, y0: riga - su * sp, y1: riga + giu * sp, sp, glifo: v > 0 ? s.sotto ?? s.glifo : s.glifo });
      }
    }
    return out;
  }
  function disegna(ctx) {
    const tutti = posti(); if (!tutti.length) return;
    ctx.save(); const inizio = taglia(motore, o, ctx, tutti[0].sp);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#000';
    for (const s of tutti) {
      if (s.fine < inizio) continue;
      ctx.font = `${4 * s.sp}px Bravura`;
      const m = ctx.measureText(s.glifo);
      const x = s.x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y = s.y1 - m.actualBoundingBoxDescent;
      ctx.fillText(s.glifo, x, y);
      if (!s.onda) continue;
      const passo = ctx.measureText('\uEAA4').width;
      for (let w = x + m.actualBoundingBoxRight; passo > 0 && w + passo <= s.fine; w += passo) ctx.fillText('\uEAA4', w, y - .4 * s.sp);
    }
    ctx.restore();
  }
  // Il segno di bach di quelle note non va sul canvas.
  let mio = 0; const prima = { segni: schermo?.segni, disegna: motore.disegna, invia: motore.invia };
  const segno = (f) => (...a) => { if (a[0] !== o) return f(...a); mio++; try { return f(...a); } finally { mio--; } };
  function togli(n, byte) {
    const teste = [];
    for (const suoi of Map.groupBy(motore.accordi(o, 0), (a) => a.voce).values()) {
      if (suoi.some((a) => scelti.has(a.id))) for (const a of motore.visibili(o, suoi)) if (scelti.has(a.id) && a.note.length) teste.push({ x: a.note[0][0], y: a.note[0][1], testa: a.note[0][2], segni: scelti.get(a.id).segni });
    }
    for (let i = 0; i < n.length; i += lungo(n, i)) {
      if (n[i] !== 5) continue;
      const t = testi.decode(byte.slice(n[i + 13], n[i + 13] + n[i + 14])), c = t.codePointAt(0); if (!DI_BACH(c)) continue;
      const trillo = c >= 0xeaa0 || c === 0xe566;
      const qui = teste.find((q) => Math.abs(n[i + 10] - q.y) < 20 * q.testa && n[i + 9] > q.x - 1.5 * q.testa && n[i + 9] < q.x + (c >= 0xeaa0 ? 12 : 1) * q.testa
        && q.segni.some((s) => (trillo ? SEGNI[s].nomi[0] === 'tr' : SEGNI[s].glifo === t || SEGNI[s].sotto === t)));
      if (qui) n[i + 10] = -1e4;
    }
  }
  const nostri = schermo && {
    disegna: segno(prima.disegna), invia: segno(prima.invia),
    segni(n, byte) {
      if (!mio || !scelti.size) return prima.segni.call(schermo, n, byte);
      const copia = n.slice(), t = byte.slice(); togli(copia, t); return prima.segni.call(schermo, copia, t);
    },
  };
  function attacca() { if (nostri) { motore.disegna = nostri.disegna; motore.invia = nostri.invia; schermo.segni = nostri.segni; } }
  function stacca() {
    if (!nostri) return;
    if (motore.disegna === nostri.disegna) motore.disegna = prima.disegna;
    if (motore.invia === nostri.invia) motore.invia = prima.invia;
    if (schermo.segni === nostri.segni) schermo.segni = prima.segni;
  }
  attacca();
  // bach tiene i livelli già disegnati: quando cambiano le note scelte li rifà.
  function aggiorna() {
    if (!leggi()) return;
    motore.invia(o, 0, 'refresh'); motore.avanza(0); base.riquadro?.chiedi();
  }
  return { aggiorna, ritocca, posti, disegna, chiudi() { scelti = new Map(); firma = ''; stacca(); } };
}
