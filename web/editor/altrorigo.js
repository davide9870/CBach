// altrorigo.js — come in Dorico: una nota (anche una sola di un accordo) si mostra sul rigo della voce di sopra o di
// sotto e resta della sua voce. Sullo score mostrato l'altezza è spostata di gradi interi; musica, ascolto ed
// esportazione usano quella vera (come per le chiavi a metà brano, chiavi.js).
//
// Il dato è uno slot di bach, «altrorigo», di tipo int: di quanti gradi la nota si mostra spostata (più: in su).
// Nello score mostrato il numero ha 1000 in più, per sapere che lo spostamento è già stato fatto.
//
//   base.altroRigo.sposta(-1 | 1)   sopra o sotto le note scelte; sulle note già spostate le riporta a casa
import { leggi, leggiFermo, scrivi } from '../script/llll.js';
import { leggiMusica } from './base.js';
import { proteggi } from '../condividi.js';
import { accordi, sposta as spostaNota, spostaNome } from './mostrato.js';
import { barraDi, pulsante } from './segni.js';

const NOME = 'altrorigo', ULTIMO = 30, GIA = 1000;
// Il grado della riga più bassa di ogni chiave (Do centrale di bach = 35).
const FONDO = { G: 37, F: 25, Alto: 31, Tenor: 29, Soprano: 35, Mezzo: 33 };

export function attacca(base) {
  const { motore, oggetto: o } = base, via = [];
  function slot(score) {
    const info = (score.find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'int')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  const voceSlot = (nota, s) => nota.find((x) => Array.isArray(x) && x[0] === 'slots')?.find((x) => Array.isArray(x) && Number(x[0]) === s);
  // La voce del rigo vicino (verso: -1 sopra, 1 sotto). Su un rigo possono stare più voci (attributo numparts): sono da saltare.
  // Dà la prima del rigo di sotto o l'ultima di quello di sopra, 0 se non c'è.
  function vicina(voce, verso) {
    let a = 1; const n = (motore.leggi(o, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0);
    for (const q of n) { if (voce < a + q) return verso < 0 ? a - 1 : a + q; a += q; }
    return voce + verso;
  }
  const gradi = (nota, s) => Number(voceSlot(nota, s)?.[1] ?? 0) || 0;

  // ---- Da vero a mostrato e ritorno
  function converti(testo, verso) {
    if (!testo.includes(NOME)) return testo;
    const score = leggi(testo), { mio } = slot(score); if (!mio) return testo;
    let cambiato = false;
    for (const x of accordi(score)) for (const n of x.note) {
      const v = gradi(n, mio), fatto = Math.abs(v) >= GIA; if (!v || fatto === (verso > 0)) continue;
      const d = fatto ? v - Math.sign(v) * GIA : v; spostaNota(n, verso * d); voceSlot(n, mio)[1] = String(verso > 0 ? d + Math.sign(d) * GIA : d); cambiato = true;
    }
    return cambiato ? scrivi(score) : testo;
  }
  via.push(base.traduci({ vera: (t) => converti(t, -1), mostrata: (t) => converti(t, 1) }));

  // Uno score appena arrivato con le altezze vere (un file riaperto) si mostra come si deve.
  let attesa = 0, da = 0, letto = '';
  // Le chiavi con cui sono stati calcolati gli spostamenti: se cambiano, le note sull'altro rigo si rimettono al loro posto.
  let viste = null;
  const chiavi = () => `${motore.leggi(o, 'vzoom') ?? ''} ${motore.leggi(o, 'clefs') ?? ''} ${motore.leggi(o, 'voicespacing') ?? ''} ${(base.chiavi?.cambi?.() ?? []).map((q) => `${q.v},${q.m},${q.p},${q.chiave}`).join(';')}`;
  function secondoChiavi(testo) {
    const score = leggi(testo), { mio } = slot(score); if (!mio) return testo;
    const distanze = new Map(); let cambiato = false;
    for (const x of accordi(score)) for (const n of x.note) {
      const v = gradi(n, mio); if (Math.abs(v) < GIA) continue;
      const d = v - Math.sign(v) * GIA, verso = d > 0 ? -1 : 1, altra = vicina(x.v, verso), su = Math.min(x.v, altra);
      if (!distanze.has(su)) distanze.set(su, allinea(su, Math.max(x.v, altra)));
      const mia = FONDO[chiave(x.v, x.m, [x.t, 1])], sua = FONDO[chiave(altra, x.m, [x.t, 1])], dist = distanze.get(su);
      if (dist === null || mia === undefined || sua === undefined) continue;
      const nuovo = mia - sua - verso * dist; if (nuovo === d) continue;
      spostaNota(n, nuovo - d); voceSlot(n, mio)[1] = String(nuovo + Math.sign(nuovo) * GIA); cambiato = true;
    }
    return cambiato ? scrivi(score) : testo;
  }
  function rimetti() {
    attesa = da = 0; if (motore.occupato(o) || base.ascolto?.staSuonando?.(o)) return;
    const t = base.testo({ mostrato: true }), ora = chiavi();
    let nuovo = converti(t, 1); if (ora !== viste && nuovo.includes(NOME)) nuovo = secondoChiavi(nuovo);
    viste = ora; if (nuovo === t) return;
    motore.invia(o, 0, 'inhibitundo 1');
    try { if (!base.riscrivi(o, t, nuovo)) motore.invia(o, 0, proteggi(nuovo)); motore.avanza(0); } finally { motore.invia(o, 0, 'inhibitundo 0'); }
    base.ridisegna(); base.riquadro?.chiedi();
  }
  via.push(motore.su('cambio', (x) => { // Dopo ogni cambiamento lo spazio fra i righi si assesta in più passi: si aspetta l'ultimo, perché qui si riconsegna il brano.
    if (x === o) { da ||= performance.now(); clearTimeout(attesa); attesa = setTimeout(rimetti, performance.now() - da > 1500 ? 0 : 160); } }), () => clearTimeout(attesa));

  // C'è almeno una nota sull'altro rigo? Allora ascolto, tasti di bach ed esportazione passano dalle altezze vere.
  let ultimo = '', si = false;
  function attive() {
    const t = motore.chiedi(o, 'dump body')?.map(([, x]) => x).join(' ') ?? '';
    if (t !== ultimo) { ultimo = t; const { mio } = slot(leggi(motore.chiedi(o, 'dump header')?.[0]?.[1] ?? '').flatMap((e) => (Array.isArray(e?.[0]) ? e : [e]))); si = !!mio && new RegExp(`\\[ ${mio} -?1\\d{3} \\]`).test(t); }
    return si;
  }
  if (base.chiavi) {
    base.chiavi.attivi.push(attive);
    base.chiavi.perTesta.push((nome, nota) => { const { mio } = slot(leggi(base.testo({ mostrato: true }))), v = mio && nota ? gradi(nota, mio) : 0; return v ? spostaNome(nome, Math.abs(v) >= GIA ? v - Math.sign(v) * GIA : v) : nome; });
    via.push(() => { const i = base.chiavi?.attivi.indexOf(attive) ?? -1; if (i >= 0) base.chiavi.attivi.splice(i, 1); });
  }

  // ---- Il comando
  const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
  const righe = () => leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).map((v) => v.map((m) => m.map((l) => l.map(Number))));
  const chiave = (v, m, posizione) => base.chiavi?.alPunto(v, m, posizione[0] / posizione[1]) ?? (motore.leggi(o, 'clefs') ?? '').split(' ')[v - 1];
  // Fra i due righi ci deve stare un numero intero di spazi: così le righe dei tagli dei due righi coincidono.
  function allinea(su, giu) {
    // Con la grandezza su «Auto» bach rimpicciolisce i righi mentre lo spazio cresce: il mezzo spazio si rilegge ogni volta.
    const quanti = () => { const r = righe(), a = r[su - 1]?.[0]?.[1], b = r[giu - 1]?.[0]?.[1]; return a && b ? (b[1] - a[1]) * 4 / (a[1] - a[0]) : null; };
    const giusto = (q) => Math.abs(q - Math.round(q)) <= .05; let q = quanti(); if (q === null) return null;
    if (!giusto(q)) {
      // bach arrotonda ai pixel: si allarga a mezzo punto per volta finché torna; se non torna, resta com'era.
      const spazi = (motore.leggi(o, 'voicespacing') ?? '').trim().split(/\s+/).map(Number), era = spazi.map((v) => String(Math.round(v * 100) / 100)).join(' ');
      while (spazi.length <= giu) spazi.push(spazi.at(-1) ?? 26);
      const da = spazi[giu - 1], prova = (v) => { spazi[giu - 1] = v; motore.cambia(o, 'voicespacing', spazi.join(' ')); motore.disegna(o); q = quanti(); };
      for (let k = 1; k <= 24 && !giusto(q); k++) prova(da + k / 2);
      if (!giusto(q)) prova(da);
      base.spazio?.proprio?.(era); base.riquadro?.chiedi();
    }
    return Math.round(q * 2);   // in gradi
  }
  function comando(verso) {   // verso: -1 il rigo di sopra, 1 quello di sotto
    const scelti = base.scelta().filter((a) => !a.pausa); if (!scelti.length) return no('Select at least one note');
    const testa = leggi(base.testo()), { mio, libero } = slot(testa), s = mio || libero; if (!s) return no('No free slot: free one of the 30 slots');
    const note = scelti.flatMap((a) => (a.note.length ? a.note : a.accordo.note.map((_, i) => i + 1)).map((n) => ({ a, n })));
    const ce = ({ a, n }) => (a.accordo.note[n - 1]?.slot.get(s) ?? []).length > 0;
    const m = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type int] [range -2000 2000]]]`], distanze = new Map(), voci = base.musica().length;
    for (const x of note) {
      const { a, n } = x, indirizzo = `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`;
      if (ce(x)) { m.push('unsel all', indirizzo, `eraseslot ${s}`); continue; }
      const altra = vicina(a.voce, verso); if (altra < 1 || altra > voci) return no(verso < 0 ? 'There is no staff above' : 'There is no staff below');
      const su = Math.min(a.voce, altra), giu = Math.max(a.voce, altra);
      if (!distanze.has(su)) distanze.set(su, allinea(su, giu));
      const d = distanze.get(su), mia = FONDO[chiave(a.voce, a.misura, a.posizione)], sua = FONDO[chiave(altra, a.misura, a.posizione)];
      if (d === null || mia === undefined || sua === undefined) return no('Cross-staff notes need G, F or C clefs on both staves');
      // La riga più bassa dell'altro rigo sta d mezzi spazi sotto (o sopra) la nostra.
      m.push('unsel all', indirizzo, `setslot [${s} ${mia - sua - verso * d}]`);
    }
    if (m.length === (mio ? 0 : 1)) return { ok: true, errore: '' };
    const r = base.azione(m); if (r.ok) { base.scegli(scelti); base.ridisegna(); } return r;
  }

  // Il disegno lo fa bach (modifiche-bach/02-altro-rigo.patch e ponte/altrorigo.cpp): tagli addizionali del rigo
  // d'arrivo, gambi di misura normale, testa rossa.
  base.altroRigo = { sposta: comando, attive, slot: () => (attive() ? slot(leggi(base.testo({ mostrato: true }))).mio : 0) };
  // Grandezza, chiavi o spazio fra i righi cambiati: le distanze si rifanno, o le teste non stanno sui tagli.
  if (base.riquadro) via.push(base.riquadro.livello.aggiungi({ disegna() { if (attive() && chiavi() !== viste) attesa ||= setTimeout(rimetti, 60); } }));
  const b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    gruppo.append(pulsante('Staff ↑', 'Show the selected notes on the staff above (again to bring them back)', () => comando(-1)), pulsante('Staff ↓', 'Show the selected notes on the staff below (again to bring them back)', () => comando(1)));
    b.append(gruppo); via.push(() => gruppo.remove());
  }
  rimetti();
  return () => { via.forEach((f) => f()); delete base.altroRigo; };
}
