// voci.js — le voci aggiunte su un rigo, come in Dorico: dove non hanno note le loro pause non si vedono, e «End Voice»
// chiude la voce alla fine della battuta (via anche le pause dopo l'ultima nota). La musica non cambia: le pause restano,
// la pagina le toglie solo dal disegno.
//
// Il dato di «End Voice» è uno slot di bach, «finevoce», di tipo int, sulle note dell'ultimo accordo.
//   base.finevoce.stato()      null se non si applica; altrimenti { chiusa } per il menu
//   base.finevoce()            mette o toglie, sulle note scelte o (in inserimento) sull'ultima prima del cursore
import { leggiMusica } from './base.js';
import { leggi } from '../script/llll.js';
import { barraDi, pulsante } from './segni.js';

const NOME = 'finevoce', ULTIMO = 30;

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  const chiedi = (m) => motore.chiedi(oggetto, m)?.[0]?.[1] ?? '';
  function slot() {
    const info = (leggi(chiedi('dump header')).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'int')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  // Le voci aggiunte: tutte quelle di un rigo tranne la prima (attributo numparts).
  function aggiunte() {
    const out = new Set(); let v = 1;
    for (const n of (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0)) { for (let i = 1; i < n; i++) out.add(v + i); v += n; }
    return out;
  }
  const chiude = (a, s) => !a.pausa && a.note.some((n) => Number((n.slot.get(s) ?? [])[0]) === 1);

  // I punti di ciò che ha disegnato bach (la tela), non della griglia disegnata sopra.
  const banco = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function leggiPunti(x, y, w, h) {
    banco.canvas.width = w; banco.canvas.height = h; banco.drawImage(base.riquadro.tela, x, y, w, h, 0, 0, w, h);
    return banco.getImageData(0, 0, w, h).data;
  }

  // ---- Disegno: via le pause in più
  function disegna(c) {
    const voci = aggiunte(); if (!voci.size) return;
    // Letto dal corpo: base.musica() nel disegno lo farebbe ripartire senza fine.
    const musica = leggiMusica((motore.chiedi(base.oggetto, 'dump body') ?? []).map(([, t]) => t).join(' ')), { mio } = slot(), dove = leggi(chiedi('dumpnotepixelpos')).slice(1), righi = leggi(chiedi('dumpmeasurepixelpos')).slice(1);
    const tela = base.riquadro.tela, d = c.getTransform().a;
    const primo = motore.accordi(oggetto, 0)[0]?.id, sinistra = primo ? motore.posizioni(oggetto, primo, primo).sinistra ?? 0 : 0;
    for (const v of voci) (musica[v - 1] ?? []).forEach((m, j) => {
      const fine = mio ? m.accordi.findLastIndex((a) => chiude(a, mio)) : -1, vuota = m.accordi.every((a) => a.pausa);
      const y = righi[v - 1]?.[j]?.[1]?.map(Number); if (!y) return; const sp = (y[1] - y[0]) / 4;
      if (!m.accordi.some((a, i) => a.pausa && (vuota || (fine >= 0 && i > fine)))) return;
      const id = motore.accordi(oggetto, 0).map((a) => a.id), teste = id.length ? motore.posizioni(oggetto, id[0], id.at(-1)).accordi.flatMap((a) => a.note) : [];
      m.accordi.forEach((a, i) => {
        if (!a.pausa || !(vuota || (fine >= 0 && i > fine))) return;
        const p = dove[v - 1]?.[j]?.[i]; if (!p) return; const px = Number(p[0]);
        if (px < sinistra) return;   // scorsa via sotto chiavi e nomi: bach non la disegna, e qui si cancellerebbero loro
        // bach dà la x giusta della pausa ma non la sua altezza: si cerca il segno nella colonna, saltando il rigo.
        const [n, q] = a.durata, val = n / q, punti = [3 / 2, 7 / 4].includes(val / 2 ** Math.floor(Math.log2(val))) ? 1 : 0;
        const da = Math.round((y[0] - 5 * sp) * d), h = Math.round((y[1] - y[0] + 10 * sp) * d), x0 = Math.round((px - .3 * sp) * d), w = Math.max(1, Math.round(.6 * sp * d)), fonte = Math.round((px - 1.4 * sp) * d);
        if (fonte < 0 || da < 0) return;
        const qui = leggiPunti(x0, da, w, h), accanto = leggiPunti(fonte, da, 1, h), scuro = (t, k) => t[k + 3] > 100 && t[k] + t[k + 1] + t[k + 2] < 380;
        const tratti = [];
        for (let r = 0; r < h; r++) {
          let c1 = false; for (let k = 0; k < w && !c1; k++) c1 = scuro(qui, (r * w + k) * 4);
          if (!c1 || scuro(accanto, r * 4)) continue;
          const u = tratti.at(-1); if (u && r - u[1] <= (val >= .5 ? .2 : .45) * sp * d) u[1] = r; else tratti.push([r, r]);
        }
        // Fra i segni trovati si saltano le note delle voci del rigo che stanno nello stesso punto.
        // E la riga delle dinamiche: una forcella sotto la pausa non è la pausa.
        const libero = tratti.filter(([r0, r1]) => !base.spazio?.coperta(px, (da + r0) / d, px, (da + r1) / d) && !teste.some(([nx, ny]) => Math.abs(nx - px) < 1.6 * sp && ny * d > da + r0 - .6 * sp * d && ny * d < da + r1 + .6 * sp * d));
        // Dalla minima in su la pausa è un blocchetto alto mezzo spazio: un taglio addizionale o una linea più sottili non lo sono.
        const blocchi = val >= .5 ? libero.filter(([r0, r1]) => r1 - r0 >= .28 * sp * d && r1 - r0 <= .9 * sp * d) : [];
        const sua = (val >= .5 ? blocchi : libero).at(-1); if (!sua) return;   // le voci aggiunte stanno sotto
        const su = punti ? Math.round(.6 * sp * d) : 3, t0 = da + sua[0] - su, alto = sua[1] - sua[0] + su + 3, mezza = val >= .5 ? .58 : 1.1, sx = Math.round((px - mezza * sp) * d), dx = Math.round((px + (mezza + .9 * punti) * sp) * d);
        // Delle due colonne ai lati, quella con meno segni dentro: a sinistra può esserci un gambo o un taglio addizionale.
        const buona = [fonte, Math.round((px + (1.4 + .9 * punti) * sp) * d)].map((q) => { const z = leggiPunti(q, t0, 1, alto); let n = 0; for (let r = 0; r < alto; r++) n += scuro(z, r * 4); return [n, q]; }).sort((a, b) => a[0] - b[0])[0][1];
        // La colonna accanto, allungata sulla pausa: il rigo resta.
        c.save(); c.imageSmoothingEnabled = false; c.drawImage(tela, buona, t0, 1, alto, sx / d, t0 / d, (dx - sx) / d, alto / d); c.restore();
      });
    });
  }
  if (base.riquadro) via.push(base.riquadro.livello.aggiungi({ disegna }));

  // ---- Comando
  function bersaglio() {
    const scelti = base.scelta().filter((a) => !a.pausa); if (scelti.length) return scelti.at(-1);
    const p = base.inserimento?.attivo && base.punto(); if (!p) return null;
    const m = base.musica()[p.voce - 1]?.[p.misura - 1]; if (!m) return null;
    const prima = m.accordi.filter((a) => !a.pausa && a.posizione[0] / a.posizione[1] < p.posizione[0] / p.posizione[1] - 1e-9).at(-1);
    return prima ? { voce: p.voce, misura: p.misura, indice: prima.indice } : null;
  }
  const accordo = (t) => base.musica()[t.voce - 1][t.misura - 1].accordi.find((a) => a.indice === t.indice);
  function stato() {
    const t = bersaglio(); if (!t || !aggiunte().has(t.voce)) return null;
    const { mio } = slot(); return { chiusa: !!mio && base.musica()[t.voce - 1][t.misura - 1].accordi.some((a) => chiude(a, mio)) };
  }
  function comando() {
    const t = bersaglio(); if (!t) return base.avvisa('Select the last note of the voice first');
    if (!aggiunte().has(t.voce)) return base.avvisa('The first voice of a staff cannot be ended: select a note of an added voice');
    const { mio, libero } = slot(), s = mio || libero; if (!s) return base.avvisa('No free slot: free one of the 30 slots');
    const battuta = base.musica()[t.voce - 1][t.misura - 1].accordi, chiuse = mio ? battuta.filter((a) => chiude(a, mio)) : [];
    const messaggi = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type int] [range 0 1]]]`];
    const nota = (a, m) => (accordo({ ...t, indice: a.indice }) ?? a).note.forEach((_, k) => messaggi.push('unsel all', `sel note ${t.voce} ${t.misura} ${a.indice} ${k + 1}`, m));
    if (chiuse.length) for (const a of chiuse) nota(a, `eraseslot ${s}`); else nota(accordo(t), `setslot [${s} 1]`);
    const scelti = base.scelta(), e = base.azione(messaggi); if (!e.ok) return e;
    base.scegli(scelti);
    // In inserimento, chiusa la voce, si riprende dalla prima voce del rigo alla battuta dopo.
    if (!chiuse.length && base.inserimento?.attivo) {
      let prima = t.voce; while (aggiunte().has(prima)) prima--;
      const quante = base.musica()[prima - 1].length;
      base.mettiPunto({ voce: prima, misura: Math.min(quante, t.misura + 1), posizione: [0, 1] });
    }
    base.ridisegna(); return e;
  }
  comando.stato = stato; comando.slot = () => slot().mio; base.finevoce = comando;
  const barra = barraDi(base);
  if (barra) {
    const b = pulsante('End Voice', 'End the added voice at the end of this bar: select its last note (again to restart it)', () => comando());
    barra.append(b); via.push(() => b.remove());
  } via.push(() => { if (base.finevoce === comando) delete base.finevoce; });
  return () => via.forEach((f) => f());
}
