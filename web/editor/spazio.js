// spazio.js — le note molto alte o molto basse si fanno posto da sole: sopra il primo rigo, fra un rigo e l'altro
// e sotto l'ultimo. Conta il punto più stretto: una nota bassa sopra e una alta sotto si danno fastidio solo se sono vicine.
// Il dato è l'attributo «voicespacing» di bach; il riquadro cresce con lui (altezza.js). Il valore che c'era prima
// resta il minimo, e ci si torna quando le note rientrano.
// Con note mostrate sull'altro rigo lo spazio si adatta lo stesso: quelle note non contano (stanno nel rigo vicino
// apposta) e altrorigo.js le rimette al loro posto dopo ogni cambio.
// Come in Dorico le dinamiche stanno più in fuori delle note, delle legature e delle linee di 8vb, ogni catena alla
// sua quota: le disegna la pagina (segni-dinamici.js) nel posto che dà disposizione.js, e contano per lo spazio.
//   base.spazio.scostamento(voce, x)   di quanti pixel la dinamica lì è scesa sotto il suo posto normale
//   base.spazio.ingombri      Set di funzioni () => [{ voce, x0, x1, y0, y1 }]: altri segni da contare, in pixel
//   base.spazio.adatta()      subito, senza aspettare
import { leggiMusica } from './base.js';
import { DEFINITI } from './segni.js';
import { creaProfilo, DISTANZE } from './disposizione.js';
import { creaDinamiche } from './segni-dinamici.js';
import { creaSegniEsterni } from './segni-esterni.js';
import { leggi, leggiFermo } from '../script/llll.js';
import { ingombri as archi } from '../legature.js';

const RIGO = 24;         // l'altezza di un rigo di cinque righe, nell'unità di «voicespacing»
const MARGINE = .5;      // spazio libero minimo, in righi
const COLONNA = 1.5;     // larghezza delle colonne in cui si cercano gli incontri, in righi
const BARRA = 10;        // px in fondo, dove bach disegna la barra di scorrimento sopra le note
const ATTESA = 80;       // ms

export function attacca(base) {
  const { motore, oggetto: o } = base, ingombri = new Set(), via = []; let minimi = null, scritto = '', firma = '', attesa = 0;
  const dyn = creaDinamiche(base), esterni = creaSegniEsterni(base);
  const numeri = () => (motore.leggi(o, 'voicespacing') ?? '').trim().split(/\s+/).map(Number);
  const testo = (l) => l.map((v) => String(Math.round(v * 100) / 100)).join(' ');
  const righi = () => leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).map((v) => v?.[0]?.[1]?.map(Number)).filter((r) => r?.[1] > r?.[0]);

  // Le x degli accordi con questi numeri, tutti della stessa voce e in ordine: una domanda sola.
  const dove = (ids, visti = motore.posizioni(o, ids[0], ids.at(-1)).accordi) => { const s = new Set(ids); return visti.filter((q) => s.has(q.id)).map((q) => q.x); };
  const stessoRigo = (r, a, b) => a === b || (!!r[a - 1] && !!r[b - 1] && Math.abs(r[a - 1][0] - r[b - 1][0]) < 1);
  const cantato = (a) => String([a?.slot.get(21) ?? []].flat(9).join(' ')).replace(/[`"\u00a0\s]/g, '');
  function scatole() {
    // Sotto l'ultimo rigo e sopra il primo non c'è un rigo vicino con cui crescere (vedi «incrociate»): lì si conta sempre.
    const l = [], r = righi(), interno = (voce, sotto) => !stessoRigo(r, voce, sotto ? r.length : 1);
    for (const [voce, suoi] of Map.groupBy(motore.accordi(o, 0), (a) => a.voce))
      for (const a of motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi) {
        const y = a.note.map((n) => n[1]), r = Math.max(4, ...a.note.map((n) => n[2])) / 2; if (!y.length) continue;
        const cime = Number.isFinite(a.punta) ? [...y, a.punta] : y;
        l.push({ voce, nota: true, x0: a.x - r, x1: a.x + r, y0: Math.min(...cime) - r * .8, y1: Math.max(...cime) + r * .8 });
      }
    // Il testo cantato: bach lo scrive sotto il rigo, le dinamiche gli stanno più in fuori.
    // Dal corpo, non da base.musica(): con le chiavi a metà brano quella rifà i conti e rovina l'annulla.
    const voci = leggiMusica(motore.chiedi(o, 'dump body')?.[0]?.[1] ?? '');
    for (const [voce, suoi] of Map.groupBy(motore.accordi(o, 0), (a) => a.voce)) {
      const testi = voci[voce - 1]?.flatMap((m) => m.accordi).filter((a) => !a.pausa) ?? [];
      // Serve solo a tenere le dinamiche fuori dal testo: senza dinamiche non tocca lo spazio fra i righi.
      if (!testi.some((a) => cantato(a)) || !testi.some((a) => (a.slot.get(20) ?? []).length)) continue;
      const q = motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi;
      q.forEach((a, i) => {
        const t = cantato(testi[i]), fondo = t && righi()[voce - 1]; if (!fondo) return;
        const sp = (fondo[1] - fondo[0]) / 4, largo = t.length * .7 * sp;
        l.push({ voce, x0: a.x - largo, x1: a.x + largo, y0: fondo[1] + 2 * sp, y1: fondo[1] + 4.8 * sp, nota: true });
      });
    }
    // «nota»: seguono le note, quindi nelle misure con note sull'altro rigo non contano neanche loro (vedi «incrociate»).
    for (const f of ingombri) l.push(...f().map((b) => ({ nota: true, ...b })));
    // Le legature di portamento: come in Dorico le dinamiche stanno più in fuori.
    base.legature?.aggiorna?.();   // le tiene in pari il disegno, che può arrivare dopo
    if (base.legature?.archi?.length) for (const b of archi(motore, base.legature)) l.push({ ...b, nota: interno(b.voce, b.verso > 0) });
    // Le linee di 8va e 8vb (chiavi.js).
    for (const x of esterni.posti()) l.push({ voce: x.voce, x0: x.x - .8 * x.sp, x1: x.fine, y0: x.y0, y1: x.y1, nota: true });
    for (const x of base.chiavi?.postoOttave(undefined, true) ?? []) l.push({ voce: x.s.v, x0: x.x0, x1: x.x1, y0: x.y0, y1: x.y1, ottava: true, nota: interno(x.s.v, !x.su) });
    return l;
  }
  // Le misure con note sull'altro rigo: lì note, gambi e travature della voce vanno verso il rigo vicino e crescono con
  // lo spazio, quindi non contano né per lo spazio né per le dinamiche (contarle li allargherebbe senza fine).
  let incrociate = [];
  const incrociata = (b) => !!b.nota && incrociate.some((q) => q.voce === b.voce && b.x1 > q.x0 && b.x0 < q.x1);
  function cercaIncrocio() {
    incrociate = [];
    if (!base.altroRigo?.attive()) return;
    const mio = base.altroRigo.slot(), x = leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1);
    base.musica().forEach((voce, i) => voce.forEach((m, j) => {
      const q = x[i]?.[j]?.[0]?.map(Number);
      if (q && m.accordi.some((a) => a.note.some((n) => (n.slot.get(mio) ?? []).length))) incrociate.push({ voce: i + 1, x0: q[0], x1: q[1] });
    }));
  }
  // Corone, respiri e cesure: il segno Bravura è spostato in basso (segni.js, «mainyshift») e bach conta lo spostamento
  // come altezza, così una legatura che parte da lì volerebbe via. Si toglie, ma solo per l'ultimo segno della nota: chi
  // viene dopo bach lo disegna davvero lassù.
  const SPOSTATI = new Map(Object.entries(DEFINITI).filter(([, t]) => t.includes('[position abovenote]')).map(([n, t]) => [n, Number(/\[mainyshift (\d+)\]/.exec(t)[1]) - 12]));
  let alti = null, altiDi = null;
  function ritocca(accordi) {
    if (!base.acceso) return accordi;
    if (motore.brano === undefined || altiDi !== motore.brano(o)) {
      const tutti = Map.groupBy(motore.accordi(o, 0), (a) => a.voce); alti = new Map(); altiDi = motore.brano?.(o);
      base.musica().forEach((v, i) => v.flatMap((m) => m.accordi.filter((a) => !a.pausa)).forEach((a, k) => {
        const u = Math.max(0, ...a.note.map((n) => SPOSTATI.get(String((n.slot.get(22) ?? []).flat(9).at(-1))) ?? 0)); if (u) alti.set(tutti.get(i + 1)?.[k]?.id, u);
      }));
    }
    for (const a of accordi) {
      const u = alti.get(a.id), z = a.note[0]?.[2] / 7.5; if (!u || !z) continue;
      a.alto = Math.max(a.alto, Math.min(a.alto + u * z, a.gambo > 0 ? a.punta : Infinity, a.note.at(-1)[1] - 3 * z));
    }
    return esterni.ritocca(accordi);
  }
  if (base.legature) { base.legature.ritocca = ritocca; base.legature.dorico = () => base.acceso; }
  // Le dinamiche: ogni catena alla sua quota, sotto tutto ciò che ha sopra (segni-dinamici.js, disposizione.js).
  function dinamiche(r, s) {
    conTrillo = new Set();
    const tutti = Map.groupBy(motore.accordi(o, 0), (a) => a.voce);
    base.musica().forEach((v, i) => v.flatMap((m) => m.accordi).filter((a) => !a.pausa).forEach((a, k) => {
      if (a.note.some((n) => (n.slot.get(22) ?? []).flat(9).some((z) => /^(tr|trill)$/i.test(String(z))))) conTrillo.add(tutti.get(i + 1)?.[k]?.id);
    }));
    s.push(...trilli());
    if (!r.length) return;
    dyn.leggi();
    const profilo = creaProfilo(s.filter((b) => !b.suo && !incrociata(b)), (a, b) => stessoRigo(r, a, b));
    const prima = profilo.scatole.length;
    for (const p of dyn.posti()) {
      const c = p.catena, pezzi = dyn.pezzi(p); if (!pezzi.length) continue;
      c.D = profilo.posa({ voce: c.voce, lato: c.sopra ? 'sopra' : 'sotto', bordo: c.sopra ? p.q.y0 : p.q.y1, sp: p.sp, ...DISTANZE[c.sopra ? 'dinamicaSopra' : 'dinamica'], pezzi });
    }
    s.push(...profilo.scatole.slice(prima));
  }
  // La linea ondulata del trillo sta sopra il rigo (o la nota) fino alla nota seguente: conta nello spazio fra i righi.
  let conTrillo = new Set();
  function trilli() {
    const l = [], r = leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1);
    for (const [voce, suoi] of Map.groupBy(motore.accordi(o, 0), (a) => a.voce)) {
      if (!suoi.some((a) => conTrillo.has(a.id))) continue;
      const q = motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi;
      q.forEach((a, i) => {
        if (!conTrillo.has(a.id)) return;
        const m = (r[voce - 1] ?? []).find((z) => a.x >= Number(z[0][0]) && a.x <= Number(z[0][1])); if (!m) return;
        const [y0, y1] = m[1].map(Number), sp = (y1 - y0) / 4, cima = Math.min(y0, ...a.note.map((n) => n[1])), fine = Math.min(q[i + 1]?.x ?? Infinity, Number(m[0][1]));
        l.push({ voce, x0: a.x - 1.5 * sp, x1: fine - .5 * sp, y0: cima - 2.6 * sp, y1: cima - .4 * sp });
      });
    }
    return l;
  }
  // Vero se lì c'è un trillo o una dinamica: la griglia lascia il posto.
  // I posti si calcolano una volta per disegno: la griglia chiede per ogni sua lineetta.
  let posti = [], quando = null;
  function coperta(x0, y0, x1, y1) {
    if (!conTrillo.size && !dyn.catene().length) return false;
    if (motore.versione === undefined || quando?.v !== motore.versione || quando.t !== conTrillo || quando.d !== dyn.catene()) { posti = coperti(); quando = { v: motore.versione, t: conTrillo, d: dyn.catene() }; }
    return posti.some((b) => x1 >= b.x0 && x0 <= b.x1 && y1 >= b.y0 && y0 <= b.y1);
  }
  function coperti() {
    const l = conTrillo.size ? trilli() : [];
    for (const p of dyn.posti()) for (const z of dyn.pezzi(p)) { const y = dyn.riga(p); l.push({ x0: z.x0, x1: z.x1, y0: y - z.su * p.sp, y1: y + z.giu * p.sp }); }
    return l;
  }
  // Il metronomo e le scritte di tempo (rit., Lento) stanno sopra tutto ciò che il primo rigo ha sotto di loro:
  // salgono insieme, su una riga sola, con l'attributo «tempovadj» di bach (le scritte le disegna la pagina).
  let tempoMinimo = null, tempoScritto = '', alzata = 0;
  function tempi(r, s) {
    if (!r.length || !base.tempiScritti) return;
    const vadj = motore.leggi(o, 'tempovadj'); if (vadj !== tempoScritto) tempoMinimo = Number(vadj);
    const cima = r[0][0], alto = r[0][1] - cima, u = RIGO / alto, sp = alto / 4, sopra = s.filter((b) => r[b.voce - 1] && Math.abs(r[b.voce - 1][0] - cima) < 1);
    const extra = (tempoMinimo - 24) / u, segni = [];
    for (const t of base.tempiScritti()) {
      const x = base.posto({ voce: 1, misura: t.misura, posizione: t.pos })?.x; if (!Number.isFinite(x)) continue;
      const coda = t.fino && base.posto({ voce: 1, misura: t.fino.misura, posizione: t.fino.posizione })?.x;
      const z = t.testo ? base.scartoTempo?.(t) ?? 0 : 0;
      segni.push(t.testo
        ? { x0: x + z, x1: Math.max(x + z + 8 * t.testo.length + 6, coda ? coda - 8 : 0), y0: cima - 32 - extra, y1: cima - 12 - extra }
        : { x0: x - .5 * sp, x1: x + 7 * sp, y0: cima - 5.4 * sp - extra, y1: cima - 2.5 * sp - extra });
    }
    let serve = 0;
    for (const t of segni) for (const b of sopra) if (b.x1 > t.x0 && b.x0 < t.x1) serve = Math.max(serve, t.y1 - b.y0 + .3 * sp);
    const nuovo = Math.round((tempoMinimo + serve * u) * 10) / 10;
    if (Math.abs(nuovo - Number(vadj)) >= 1) { motore.cambia(o, 'tempovadj', String(nuovo)); motore.disegna(o); }
    tempoScritto = motore.leggi(o, 'tempovadj'); alzata = Math.max(0, (Number(tempoScritto) - tempoMinimo) / u);
    for (const t of segni) s.push({ voce: 1, x0: t.x0, x1: t.x1, y0: t.y0 - alzata, y1: t.y1 - alzata });
  }
  let basso = 0, ultime = [];   // fin dove arriva ciò che c'è, con il margine: il riquadro non è mai più basso (cbach.js)
  // Quanto manca (o avanza) in ogni posto, nell'unità di bach.
  function serve(ora) {
    const r = righi(), h = base.riquadro ? motore.altezza(o) : 0; if (!r.length) return null;
    const s = scatole(); cercaIncrocio(); dinamiche(r, s); tempi(r, s); ultime = s.filter((b) => !b.suo);
    const alto = r[0][1] - r[0][0], u = RIGO / alto, m = MARGINE * alto, largo = COLONNA * alto, nuovi = [...ora];
    while (nuovi.length <= r.length) nuovi.push(26);
    nuovi[0] += (m - Math.min(r[0][0] - m, s.reduce((y, b) => Math.min(y, b.y0), Infinity))) * u;
    const incrocio = !!base.altroRigo?.attive();
    for (let v = 1; v < r.length; v++) {
      // Due voci sullo stesso rigo non hanno uno spazio fra loro: contano insieme con il rigo vicino.
      const stesso = (a, b) => Math.abs(r[a - 1][0] - r[b - 1][0]) < 1; if (stesso(v, v + 1)) continue;
      const giu = new Map(), su = new Map(), stretto = [0];
      for (const b of s) for (let c = Math.floor(b.x0 / largo); c <= Math.floor(b.x1 / largo); c++) {
        // Una nota che entra nel rigo vicino è lì apposta: non chiede spazio.
        if (incrociata(b)) continue;
        if (b.voce <= r.length && stesso(b.voce, v)) giu.set(c, Math.max(giu.get(c) ?? 0, b.y1 - r[v - 1][1]));
        if (b.voce <= r.length && stesso(b.voce, v + 1)) su.set(c, Math.max(su.get(c) ?? 0, r[v][0] - b.y0));
      }
      for (const c of new Set([...giu.keys(), ...su.keys()])) stretto.push((giu.get(c) ?? 0) + (su.get(c) ?? 0));
      const manca = (Math.max(...stretto) + m - (r[v][0] - r[v - 1][1])) * u;
      // altrorigo.js allarga di poco per far coincidere i tagli addizionali: con note incrociate quel poco non si toglie.
      if (!incrocio || manca > 0 || manca < -8) nuovi[v] += manca;
    }
    basso = s.reduce((y, b) => Math.max(y, b.y1), r.at(-1)[1]) + m + BARRA;
    if (h) nuovi[r.length] += (basso - h) * u;
    return nuovi;
  }
  // Gli spazi scritti qui, con quelli scelti dalla persona da cui venivano: annulla e ripeti li riportano, e non sono una scelta sua.
  const suoi = new Map();
  function adatta() {
    clearTimeout(attesa); attesa = 0; if (!base.acceso) return;
    if (base.spazioFermo || motore.occupato(o) || base.ascolto?.staSuonando?.(o)) { chiedi(400); return; }
    const ora = numeri(), quasi = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < (i === a.length - 1 ? 6 : 1.5)); if (testo(ora) !== scritto) minimi = [...suoi.get(testo(ora)) ?? ora];
    // Con la grandezza su «Auto» il riquadro e i righi cambiano insieme: si ricontrolla finché torna.
    base.legature?.aggiorna?.(); esterni.aggiorna();   // prima le legature di adesso, poi i segni che ne escono
    for (let giro = 0; giro < 4; giro++) {
      const adesso = numeri(), vuole = serve(adesso)?.map((v, i) => Math.max(minimi[i] ?? 26, v)); if (!vuole) return;
      // Chi è già a posto resta fermo, se no a ogni giro si sposta di una frazione e lo score non torna mai uguale.
      vuole.forEach((v, i) => { if (v - (adesso[i] ?? 26) < 1.5 && v - (adesso[i] ?? 26) > (i === vuole.length - 1 ? -6 : -1.5)) vuole[i] = adesso[i] ?? 26; });
      if (vuole.every((v, i) => v === (adesso[i] ?? 26))) break;
      motore.cambia(o, 'voicespacing', testo(vuole)); scritto = testo(numeri()); suoi.delete(scritto); suoi.set(scritto, minimi); if (suoi.size > 100) suoi.delete(suoi.keys().next().value);
      motore.avanza(0); motore.disegna(o);
    }
    // Con «Auto» i giri possono finire a un passo da dove erano partiti: si torna lì, se no altrorigo.js rifà tutto per niente.
    const fine = numeri(); if (testo(fine) !== testo(ora) && quasi(fine, ora)) { motore.cambia(o, 'voicespacing', testo(ora)); scritto = testo(numeri()); suoi.set(scritto, minimi); motore.avanza(0); }
    firma = impronta(); base.riquadro?.chiedi(); base.ridisegna();
  }
  const impronta = () => `${motore.leggi(o, 'voicespacing')} ${motore.leggi(o, 'clefs')} ${motore.leggi(o, 'vzoom')} ${(motore.chiedi(o, 'dump body') ?? []).map(([, t]) => t).join(' ')}`;
  const chiedi = (ms = ATTESA) => { attesa ||= setTimeout(() => { attesa = 0; if (base.acceso && impronta() !== firma) adatta(); }, ms); };
  dyn.nascondi(base.acceso);
  via.push(base.aggiungiDisegno((c, w) => { esterni.disegna(c); dyn.disegna(c, w); }), () => { dyn.nascondi(false); esterni.chiudi(); });
  via.push(motore.su('cambio', (x) => { if (x === o) chiedi(); }), base.su('acceso', (si) => { dyn.nascondi(si); esterni.aggiorna(); if (si) { firma = ''; chiedi(); } }), base.su("azione", () => { firma = ""; chiedi(); }));
  // Come in Dorico le dinamiche non spostano le note: senza questo bach apre un buco dopo la nota che ne ha una.
  if (motore.leggi(o, 'dynamicsaffectspacing') === '2') motore.cambia(o, 'dynamicsaffectspacing', '0');
  base.spazio = { proprio: (era) => { const ora = testo(numeri()); if (era !== scritto || ora === scritto) return; scritto = ora; suoi.set(scritto, minimi); },   // altrorigo.js ha allargato uno spazio scritto qui: non è una scelta della persona
    ingombri, scatole: () => ultime, stesso: (a, b) => stessoRigo(righi(), a, b), coperta: (...z) => base.acceso && coperta(...z), get basso() { return base.acceso ? basso : 0; }, dinamiche: dyn, scostamento: (voce, x) => (base.acceso ? dyn.giu(voce, x) : 0), get alzataTempi() { return base.acceso ? alzata : 0; }, adatta, chiedi() { firma = ''; chiedi(); } };
  chiedi();
  return () => { clearTimeout(attesa); via.forEach((f) => f()); if (base.legature) { delete base.legature.ritocca; delete base.legature.dorico; } delete base.spazio; };
}
