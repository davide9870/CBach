// linee.js — la linea ondulata fra due note (Lines di Dorico): orizzontale dalla nota di partenza a quella d'arrivo, e si
// sente: la partenza suona com'è scritta, poi la voce scorre svelta fra un semitono sopra e uno sotto fino all'arrivo.
//
// La velocità (giri su e giù al secondo) è la stessa per tutte le linee e cambia un poco a caso a ogni mezzo giro.
// Il dato sta in bach: «wavy k [v]» nello slot «line» (tipo llll) sulla nota di partenza; k è quante note più avanti
// arriva, v la velocità se non è quella solita. La musica non cambia: la linea la disegna la pagina, il suono lo cambia un modificatore dell'ascolto.
//   base.linea()     sulle note scelte: dalla prima all'ultima (se è una sola, su quella nota: k = 0); se c'è già, la toglie
import { leggiMusicaFermo } from './base.js';
import { fila } from './glissando.js';
import { conGlissandi } from '../script/musicxml.js';
import { leggi, leggiFermo } from '../script/llll.js';
import { barraDi, pulsante } from './segni.js';

const NOME = 'line', ULTIMO = 30, SEMITONO = 100, PARTENZA = 150, VELOCITA = 8;   // cents; ms; giri al secondo
const CASO = .4, TRATTI = 56, INCROCIO = 20;   // quanto varia un mezzo giro; mezzi giri per pezzo di sinusoide; ms
const SEGMENTO = '\uEAAF';   // «wiggleGlissando»

export function attacca(base) {
  const { motore, oggetto, ascolto } = base, via = [];
  const chiedi = (m) => (motore.chiedi(oggetto, m) ?? []).map(([, t]) => t).join(' ');
  function slot() {
    const info = (leggiFermo(chiedi('dump header')).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'llll')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    // Dal 29 in giù: il 30 è il primo che prende il glissando.
    let libero = 0; for (let n = ULTIMO - 1; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  // Le voci in fila, con il numero e l'inizio di ogni accordo. Si legge il corpo: base.musica() nel disegno lo farebbe ripartire.
  const voci = (s) => fila(leggiMusicaFermo(chiedi('dump body')), null, motore.accordi(oggetto, s));
  const segno = (a, s) => { for (const n of a.note) { const p = (n.slot.get(s) ?? []).flat(9).map(String); if (p[0] === 'wavy') return Math.max(0, Number(p[1]) || 0); } return -1; };
  // Le linee di una voce: { da, a }, fra accordi che suonano.
  function linee(s) {
    if (!s) return [];
    return voci(s).flatMap((f, v) => {
      const suoni = f.filter((a) => !a.pausa);
      return suoni.flatMap((a, i) => { const k = segno(a, s), z = suoni[i + k]; return k >= 0 && z ? [{ voce: v + 1, i, k, da: a, a: z }] : []; });
    });
  }
  const no = (t) => { base.avvisa(t); return { ok: false, errore: t }; };
  function comanda() {
    const scelti = base.scelta().filter((a) => !a.pausa); if (!scelti.length) return no('Select the first note, or the first and the last note, of the line');
    const musica = base.musica(), { mio, libero } = slot(), s = mio || libero; if (!s) return no('No free slot for the line: free one of the 30 slots');
    const messaggi = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type llll]]]`], di = (a) => `sel chord ${a.voce} ${a.misura} ${a.indice}`;
    const da = scelti[0], suoni = musica[da.voce - 1].flatMap((m, j) => m.accordi.map((a) => ({ ...a, voce: da.voce, misura: j + 1 }))).filter((a) => !a.pausa);
    const i = suoni.findIndex((a) => a.misura === da.misura && a.indice === da.indice), gia = segno(suoni[i], s) >= 0;
    if (gia) messaggi.push('unsel all', di(suoni[i]), `eraseslot ${s}`);
    else {
      const ultimo = scelti.filter((a) => a.voce === da.voce).at(-1);
      let j = suoni.findIndex((a) => a.misura === ultimo.misura && a.indice === ultimo.indice);
      // Con una sola nota scelta la linea sta su quella nota sola, lunga quanto lei (k = 0).
      messaggi.push('unsel all', di(suoni[i]), `setslot [${s} [wavy ${j - i}${voluta && voluta !== VELOCITA ? ` ${voluta}` : ''}]]`);
    }
    const r = base.azione(messaggi); if (r.ok) { base.scegli(scelti); base.ridisegna(); } return r;
  }
  base.linea = comanda;

  // La velocità di tutte le linee: senza argomento la dice, con un numero la scrive su tutte (e su quelle nuove).
  let voluta = null;
  const scritta = (a, s) => { for (const n of a.note) { const p = (n.slot.get(s) ?? []).flat(9).map(String); if (p[0] === 'wavy') return Number(p[2]) || VELOCITA; } return VELOCITA; };
  function velocita(v) {
    const s = slot().mio, tutte = linee(s);
    if (v === undefined) return tutte.length ? scritta(tutte[0].da, s) : voluta ?? VELOCITA;
    if (!(v >= 1 && v <= 20)) return no('The wavy line speed takes a number from 1 to 20 slides per second');
    voluta = v;
    const m = tutte.filter((l) => scritta(l.da, s) !== v).flatMap((l) => ['unsel all', `sel chord ${l.voce} ${l.da.misura} ${l.da.indice}`, `setslot [${s} [wavy ${l.k} ${v}]]`]);
    if (!m.length) return { ok: true, errore: '' };
    const scelti = base.scelta(), r = base.azione(m); if (r.ok) base.scegli(scelti); return r;
  }

  // ---- Disegno
  // Dove finisce il tempo di una nota: la nota seguente, o la stanghetta della sua misura.
  function fine(l) {
    const suoni = voci(slot().mio)[l.voce - 1].filter((a) => !a.pausa), dopo = suoni[l.i + 1];
    const m = leggiFermo(chiedi('dumpmeasurepixelpos'))[l.voce]?.[l.da.misura - 1]?.[0]?.map(Number);
    const x = dopo && dopo.misura === l.da.misura ? motore.posizioni(oggetto, dopo.id, dopo.id).accordi.find((q) => q.id === dopo.id)?.note[0]?.[0] : null;
    const pausa = voci(slot().mio)[l.voce - 1].find((a) => a.misura === l.da.misura && a.indice === l.da.indice + 1 && a.pausa);
    const xp = pausa ? Number(leggiFermo(chiedi('dumpnotepixelpos'))[l.voce]?.[l.da.misura - 1]?.[pausa.indice - 1]?.[0]) : NaN;
    return Number.isFinite(xp) ? xp : x ?? m?.[1] ?? 0;
  }
  function disegna(ctx) {
    const tutte = linee(slot().mio); if (!tutte.length) return;
    const righe = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1).filter((v) => Array.isArray(v?.[0])).map((v) => v[0][1].map(Number)); if (!righe.length) return;
    const sp = Math.min(...righe.map(([a, b]) => (b - a) / 4));
    // Il segno del glissando ondulato di Bravura, ripetuto: resta orizzontale all'altezza della nota di partenza,
    // perché la voce gira attorno a quella nota.
    ctx.save(); ctx.fillStyle = '#000'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = `${5.5 * sp}px Bravura`;
    const m = ctx.measureText(SEGMENTO), passo = m.width, mezzo = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    for (const l of tutte) {
      const q = new Map(motore.posizioni(oggetto, l.da.id, l.a.id).accordi.map((p) => [p.id, p])), A = q.get(l.da.id), Z = q.get(l.a.id); if (!A || !Z || !passo) continue;
      for (const [ax, ay] of A.note) {
        // Su una nota sola la linea arriva poco prima di quello che viene dopo: nota, stanghetta o fine del rigo.
        const x0 = ax + 1.2 * sp, x1 = l.k ? Z.note[0][0] - (Z.alterazioni.length ? 2.6 : 1.2) * sp : fine(l) - 1.2 * sp;
        for (let k = 0, n = Math.floor((x1 - x0) / passo); k < n; k++) ctx.fillText(SEGMENTO, x0 + k * passo + (x1 - x0 - n * passo) / 2, ay + mezzo);
      }
    }
    ctx.restore();
  }
  via.push(base.aggiungiDisegno(disegna));

  // ---- Ascolto
  function modifica(note, o) {
    if (o !== oggetto) return note;
    const tutte = linee(slot().mio); if (!tutte.length) return note;
    const per = Map.groupBy(note, (n) => `${n.voce} ${n.onset.toFixed(1)}`), sue = (a, v) => per.get(`${v} ${a.onset.toFixed(1)}`) ?? [];
    const nuove = new Map(), piano = ascolto?.oggetti.get(oggetto)?.suono === 'piano';
    for (const l of tutte) {
      const mezzo = 500 / scritta(l.da, slot().mio);
      sue(l.da, l.voce).forEach((n) => {
        if (n.colpi || Object.getOwnPropertyDescriptor(n, 'durata')?.get) return;   // già tremolo o glissando
        const D = n.durata, punti = [[0, 0], [Math.min(PARTENZA, D / 4), 0]];
        // Ogni mezzo giro dura un poco di più o di meno, a caso.
        for (let k = 0, t = punti[1][0], q = mezzo / 2; t + q < D - 1; k++) { t += q; punti.push([t, (k % 2 ? -1 : 1) * SEMITONO]); q = mezzo * (1 - CASO + 2 * CASO * Math.random()); }
        punti.push([D, 0]);
        let cambio;
        if (piano) {   // il pianoforte non fa glissandi: alterna i due semitoni
          cambio = { colpi: { value: punti.slice(1, -1).map(([t, y], k, p) => ({ inizio: k ? t : 0, durata: (p[k + 1]?.[0] ?? D) - (k ? t : 0), cents: n.cents + (k ? y : 0), vel: n.vel })), enumerable: true } };
        } else if (punti.length <= TRATTI + 2) {
          cambio = { breakpoints: { value: punti.map(([t, y]) => [t / D, y, 0]), enumerable: true } };
        } else {   // la sinusoide regge 64 tratti: le note lunghe si suonano a pezzi che si incrociano
          const pezzi = [];
          for (let i = 0; i < punti.length - 1; i += TRATTI) {
            const p = punti.slice(i, i + TRATTI + 1), t0 = p[0][0], fine = p.at(-1)[0], coda = fine < D ? INCROCIO : 0, lungo = fine - t0 + coda;
            pezzi.push({ inizio: t0, durata: lungo, cents: n.cents, vel: n.vel, sale: i ? INCROCIO : 0, scende: coda, breakpoints: [...p.map(([t, y]) => [(t - t0) / lungo, y, 0]), ...(coda ? [[1, p.at(-1)[1], 0]] : [])] });
          }
          cambio = { colpi: { value: pezzi, enumerable: true } };
        }
        nuove.set(n, Object.create(Object.getPrototypeOf(n), { ...Object.getOwnPropertyDescriptors(n), ...cambio }));
      });
    }
    return note.map((n) => nuove.get(n) ?? n);
  }
  if (ascolto) ascolto.modificatori.push(modifica);
  via.push(() => { const m = ascolto?.modificatori, i = m?.indexOf(modifica) ?? -1; if (i >= 0) m.splice(i, 1); });
  base.linee = { modifica, velocita, stato: () => linee(slot().mio) };

  // ---- MusicXML: per Dorico è un glissando con linea ondulata.
  function perXml() {
    const s = slot().mio, tutte = linee(s); if (!tutte.length) return { tratti: [] };
    const piene = voci(s).map((f) => f.filter((a) => !a.pausa)).map((f, v) => ({ v: v + 1, f })).filter((x) => x.f.length);
    return { quanti: piene.map((x) => x.f.length), tratti: tutte.map((l) => ({ voce: piene.findIndex((x) => x.v === l.voce), da: l.i, a: l.i + l.k, note: Math.min(l.da.note.length, l.a.note.length), tipo: 'wavy', numero: 2 })) };
  }
  if (base.chiavi?.xml) {
    const xml = (testo) => { const { tratti, quanti } = perXml(); return conGlissandi(testo, tratti, quanti); }, serve = () => perXml().tratti.length > 0;
    base.chiavi.xml.push(xml); base.chiavi.daCorreggere.push(serve);
    via.push(() => { for (const [l, f] of [[base.chiavi?.xml, xml], [base.chiavi?.daCorreggere, serve]]) { const i = l?.indexOf(f) ?? -1; if (i >= 0) l.splice(i, 1); } });
  }

  const b = barraDi(base);
  if (b) { const p = pulsante('Wavy line', 'Wavy line between the selected notes: it plays a fast slide around the note', comanda); b.prepend(p); via.push(() => p.remove()); }
  return () => { via.forEach((f) => f()); delete base.linea; delete base.linee; };
}
