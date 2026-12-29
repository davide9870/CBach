// dinamiche.js — le dinamiche si trascinano sotto un'altra nota della stessa voce, come in Dorico.
// Il dato resta lo slot 20 di bach: spostare un segno è toglierlo da un accordo e scriverlo su un
// altro, in un solo annulla. La forcella segue, perché bach la tira fino al segno seguente.
// La forcella si trascina da sola: dal mezzo si sposta, dai capi si allunga o accorcia, sui punti della griglia.
// Un clic senza trascinare sceglie il segno, o la forcella, e non la nota: Canc toglie solo quello.
// Doppio clic riapre il popover delle dinamiche su quella nota. Si trascina anche sotto le acciaccature.
import { piu } from './base.js';
import { leggiFermo } from '../script/llll.js';
import { allaFine, segnoScritto, velocita, CALCOLA } from './testi.js';

const CMD = 2;   // interazione.js
const SCRITTA = { '|': '' };
const chi = (a) => `${a.voce} ${a.misura} ${a.indice}`;

export function trascinaDinamiche(base) {
  const { motore, oggetto } = base;
  let preso = null, marcato = null;   // marcato: il segno o la forcella scelti, col posto dove disegnarli
  // Finché il brano è lo stesso base.musica() dà lo stesso elenco: a ogni movimento del mouse non si rifà.
  let fatti = { musica: null, tutti: [], voci: new Map() };
  const dalBrano = () => { const m = base.musica(); if (m !== fatti.musica) { const tutti = m.flat().flatMap((x) => x.accordi).filter((a) => !a.pausa); fatti = { musica: m, tutti, voci: Map.groupBy(tutti, (a) => a.voce), segni: new Map() }; } return fatti; };
  const accordi = () => dalBrano().tutti;
  // L'accordo di bach di ciascuno (stessa voce, stesso ordine) e la x della sua testa: con delle acciaccature davanti
  // l'istante non basta, «posto» dà la x della prima di loro. Si rifanno a ogni gesto.
  let numeri = new Map();
  let contati = null;
  const conta = () => {
    const b = motore.brano?.(oggetto); if (b !== undefined && b === contati) return; contati = b;
    const suoi = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce), passi = new Map();
    numeri = new Map(accordi().map((a) => { const i = passi.get(a.voce) ?? 0; passi.set(a.voce, i + 1); return [chi(a), suoi.get(a.voce)?.[i]?.id]; }));
  };
  const testa = (id) => (id ? motore.posizioni(oggetto, id, id).accordi.find((q) => q.id === id)?.note[0]?.[0] : undefined);
  // Le dinamiche possono essere scese per far posto alle note (spazio.js): le fasce dei segni scendono con loro.
  const giu_ = (voce, x) => base.spazio?.scostamento(voce, x) ?? 0;
  const dove = (a, fine) => {
    const q = base.posto({ voce: a.voce, misura: a.misura, posizione: fine ? piu(a.posizione, a.durata) : a.posizione });
    if (q && !fine) q.x = testa(numeri.get(chi(a))) ?? q.x;
    return q;
  };
  const APERTE = ['<', '<<', '>'];   // «<<»: crescendo con la punta svasata
  const eForcella = (s) => !!s && APERTE.includes(s[2]);
  const segniDi = (a) => (a.slot.get(20) ?? []).map(segnoScritto);
  // ---- Le forcelle nel tempo. Un segno dello slot 20 può stare a metà nota ([0.5 | <]): bach tira la forcella da lì al
  // segno seguente, ovunque sia. Il tempo è la chiave misura*1000 + posto nella misura.
  const num = ([n, d]) => n / d;
  const quota = (s) => (s[0] === 'auto' ? 0 : Math.min(1, Number(s[0]) || 0));
  const chiaveT = (a, r) => a.misura * 1000 + num(a.posizione) + r * num(a.durata);
  const soloForcella = (s) => s[1] === '|' || (s[1] === 'o' && !eForcella(s) && allaFine(s));   // segni che esistono per la forcella
  const segniVoce = (voce) => { const f = dalBrano(); let l = f.segni.get(voce); if (!l) f.segni.set(voce, l = segniLetti(f.voci.get(voce) ?? [])); return l; };
  const segniLetti = (suoi) => suoi.flatMap((a) => segniDi(a).map((s) => ({ a, s, r: quota(s), t: chiaveT(a, quota(s)) }))).sort((p, q) => p.t - q.t || p.r - q.r);
  const puntoDi = (a, r) => piu(a.posizione, [Math.round(r * a.durata[0] * 1000), a.durata[1] * 1000]);
  function xDi(a, r) {
    const q = base.posto({ voce: a.voce, misura: a.misura, posizione: puntoDi(a, r) });
    if (q && !r) q.x = testa(numeri.get(chi(a))) ?? q.x;
    return q;
  }
  // y: solo le voci che possono averne una a quell'altezza.
  function forcelle(y = null) {
    const { voci } = dalBrano(), out = []; conta();
    const righi = y === null ? null : leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1);
    for (const [voce, sue] of voci) {
      if (righi) { const r = righi[voce - 1]?.[0]?.[1]?.map(Number); if (r && (y < r[0] || y > r[1] + 12 * (r[1] - r[0]))) continue; }
      const segni = segniVoce(voce), ultimo = sue.at(-1);
      segni.forEach((i, k) => {
        if (!eForcella(i.s)) return;
        const f = segni[k + 1] ?? { a: ultimo, r: 1, s: null, t: chiaveT(ultimo, 1) }, q = xDi(i.a, i.r), z = xDi(f.a, f.r); if (!q || !z) return;
        const sp = (q.y1 - q.y0) / 4, x0 = q.x + (i.s[1] === '|' ? 0 : 1.5 * sp), x1 = Math.max(z.x - (f.s && f.s[1] !== '|' ? sp : 0), x0 + 1.5 * sp);
        out.push({ voce, da: i, a: f, q, sp, x0, x1, segno: i.s, forcella: true });
      });
    }
    return out;
  }
  function forcellaSotto(x, y) {
    for (const f of forcelle(y)) if (x > f.x0 - .7 * f.sp && x < f.x1 + .7 * f.sp && y - giu_(f.voce, x) >= f.q.y1 + f.sp && y - giu_(f.voce, x) <= f.q.y1 + 6 * f.sp) {
      const maniglia = Math.min(1.5 * f.sp, (f.x1 - f.x0) / 3);
      return { ...f, presa: x < f.x0 + maniglia ? 'inizio' : x > f.x1 - maniglia ? 'fine' : 'tutta' };
    }
    return null;
  }
  // I punti della griglia di inserimento su cui un capo può stare: { a, r, t, x }. In più la fine di ogni nota.
  function punti(voce) {
    const lista = accordi().filter((a) => a.voce === voce), out = new Map();
    const metti = (a, r) => { const t = chiaveT(a, r), k = t.toFixed(4); if (out.has(k)) return; const q = xDi(a, r); if (q) out.set(k, { a, r, t, x: q.x }); };
    for (const l of base.inserimento?.calcola().linee ?? []) {
      if (l.voce !== voce) continue; const t = num(l.p);
      const a = lista.find((x) => x.misura === l.m && t >= num(x.posizione) - 1e-6 && t < num(x.posizione) + num(x.durata) - 1e-6);
      if (a) metti(a, Math.abs(t - num(a.posizione)) < 1e-6 ? 0 : (t - num(a.posizione)) / num(a.durata));
    }
    for (const a of lista) { metti(a, 0); if (!lista.some((b) => b.misura === a.misura && Math.abs(num(b.posizione) - num(a.posizione) - num(a.durata)) < 1e-6)) metti(a, 1); }
    return [...out.values()].sort((p, q) => p.t - q.t);
  }
  const vicino = (l, x) => l.reduce((m, p) => (!m || Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m), null);
  // Dove andrebbero i due capi trascinando: { inizio, fine } fra i punti, senza scavalcare gli altri segni.
  function mete(p, x) {
    const segni = segniVoce(p.voce), mio = (s, q) => s.a && chi(s.a) === chi(q.a) && q.s && s.s.join(' ') === q.s.join(' ');
    const altri = segni.filter((s) => !mio(s, p.da) && !(p.a.s && soloForcella(p.a.s) && !eForcella(p.a.s) && mio(s, p.a)));
    const prima = altri.filter((s) => s.t < p.da.t - 1e-6).at(-1), dopo = altri.find((s) => s.t > p.da.t + 1e-6);
    const tutti = punti(p.voce), dx = x - p.x0mouse;
    const inizi = tutti.filter((q) => (!prima || (eForcella(prima.s) ? q.t > prima.t + 1e-6 : q.t > prima.t - 1e-6)) && (!dopo || q.t < dopo.t - 1e-6));
    const da = p.presa === 'fine' ? p.da : vicino(inizi, p.q0 + dx); if (!da) return null;
    if (p.presa === 'inizio') return da.t < p.a.t - 1e-6 ? { inizio: da, fine: p.a } : null;
    const fini = tutti.filter((q) => q.t > da.t + 1e-6 && (!dopo || q.t < dopo.t + 1e-6));
    const fine = vicino(fini, p.q1 + dx); return fine ? { inizio: da, fine } : null;
  }
  const scriviSegni = (mappa) => [...mappa.values()].flatMap(([a, l]) => ['unsel all', `sel chord ${chi(a)}`, l.length ? `setslot [20 ${l.map((s) => `[${s.join(' ')}]`).join(' ')}]` : 'eraseslot 20']);
  const posizioneDi = (r) => (r <= 0 ? 'auto' : r >= .99 ? '1.' : String(Math.round(r * 10000) / 10000));
  // Toglie la forcella dai suoi due capi e, se «mete» c'è, la riscrive lì. Le dinamiche con la lettera restano dove sono.
  function cambiaForcella(p, nuove) {
    const lista = accordi().filter((a) => a.voce === p.voce), nuovi = new Map();
    const ora = (a) => nuovi.get(chi(a))?.[1] ?? segniDi(a), metti = (a, l) => nuovi.set(chi(a), [a, l]);
    const uguale = (s, t) => s.join(' ') === t.join(' ');
    const tipo = p.segno[2];
    metti(p.da.a, ora(p.da.a).flatMap((s) => (!uguale(s, p.da.s) ? [s] : s[1] === '|' || (nuove && s[1] === 'o') ? [] : [s.slice(0, 2)])));
    // Il cerchio o la chiusura invisibile che la finivano vanno con lei.
    if (p.a.s && soloForcella(p.a.s) && !eForcella(p.a.s)) metti(p.a.a, ora(p.a.a).filter((s) => !uguale(s, p.a.s)));
    if (nuove) {
      const scrivi = (punto, dyn, forc) => {
        const l = ora(punto.a), r = punto.r, qui = l.findIndex((s) => Math.abs(quota(s) - r) < 1e-3);
        if (qui >= 0) { if (forc) metti(punto.a, l.map((s, k) => (k === qui ? [s[0], s[1], forc] : s))); return; }
        metti(punto.a, [...l, forc ? [posizioneDi(r), dyn, forc] : [posizioneDi(r), dyn]].sort((x, y) => quota(x) - quota(y)));
      };
      scrivi(nuove.inizio, p.segno[1] === 'o' ? 'o' : '|', tipo);
      scrivi(nuove.fine, p.a.s && p.a.s[1] === 'o' && !eForcella(p.a.s) ? 'o' : '|');
    }
    let prima = false, dopo = false;
    const stato = lista.map((a) => { prima ||= segniDi(a).length > 0; dopo ||= ora(a).length > 0; return { a, prima, dopo }; });
    const r = base.azione([...scriviSegni(nuovi), 'unsel all', ...velocita([stato])]);
    base.ridisegna(); return r;
  }

  // Il segno scritto sotto il punto, o null. «sp» è uno spazio del rigo.
  function sotto(x, y) {
    let meglio = null; conta();
    for (const a of accordi()) for (const segno of (a.slot.get(20) ?? []).map(segnoScritto)) {
      const fine = allaFine(segno), q = dove(a, fine); if (!q) continue;
      // Il «|» che chiude una forcella non si vede: non si prende.
      if (segno[1] === '|') continue;
      if (segno[0] !== 'auto' && !fine) continue;   // il segno a metà nota non si prende
      // Il segno di fine sta subito prima del punto in cui la nota finisce: a sinistra
      // della dinamica della nota dopo, che altrimenti sarebbe sotto lo stesso puntatore.
      const sp = (q.y1 - q.y0) / 4, dx = Math.abs(x - (fine ? q.x - 1.5 * sp : q.x));
      if (dx <= (fine ? 1 : 2) * sp && y - giu_(a.voce, q.x) >= q.y1 + sp && y - giu_(a.voce, q.x) <= q.y1 + 6 * sp && (!meglio || dx < meglio.dx)) meglio = { a, segno, fine, q, sp, dx };
    }
    return meglio;
  }
  const bersaglio = (x) => preso.posti.reduce((m, p) => (!m || Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m), null);

  function sposta(da, segno, verso) {
    if (chi(da) === chi(verso)) return;
    const fine = allaFine(segno), suoi = segniDi;
    const lista = accordi().filter((a) => a.voce === da.voce), posto = (a) => lista.findIndex((x) => chi(x) === chi(a));
    const i = posto(da), j = posto(verso), aperta = (s) => !!s && !allaFine(s) && APERTE.includes(s[2]);
    // L'accordo da cui parte la forcella che arriva su quello in posizione «k», o -1.
    const partenza = (k) => {
      for (let h = k - 1; h >= 0; h--) { const u = suoi(lista[h]).at(-1); if (u) return aperta(u) ? h : -1; }
      return -1;
    };
    // La partenza della forcella che questo segno chiude, o -1.
    const chiusa = aperta(segno) ? -1 : fine && suoi(da).some(aperta) ? i : partenza(i);
    if (chiusa >= 0 && j < chiusa) return base.avvisa('The end of a hairpin cannot go before its start');
    if (aperta(segno)) {
      const h = lista.findIndex((a, k) => k > i && suoi(a).length);
      const arrivo = suoi(da).some(allaFine) ? i : h;
      if (arrivo >= 0 && j > arrivo) return base.avvisa('The start of a hairpin cannot go after its end');
    }
    let nuovo = segno;
    // Un segno messo a metà di una forcella, spostato, non se la porta dietro.
    const e = partenza(i);
    if (aperta(segno) && e >= 0 && suoi(lista[e]).at(-1)[2] === segno[2]) nuovo = segno.slice(0, 2);
    let arrivati = suoi(verso);
    // Sulla nota dove una forcella finiva col cerchio, il segno nuovo la chiude al posto del cerchio.
    if (!fine && !arrivati.some((s) => !allaFine(s)) && partenza(j) >= 0) arrivati = arrivati.filter((s) => !(s[1] === 'o' || s[1] === '|'));
    if (arrivati.some((s) => allaFine(s) === fine && !(s[1] === '|'))) return base.avvisa('That note already has a dynamic');
    // Portato dentro una forcella, un segno la lascia continuare.
    const dentro = partenza(j);
    if (!fine && !aperta(nuovo) && dentro >= 0 && dentro !== i && !suoi(verso).some((s) => !allaFine(s)) && lista.some((a, k) => k > j && k !== i && suoi(a).length))
      nuovo = [nuovo[0], nuovo[1], suoi(lista[dentro]).at(-1)[2]];
    const scrivi = (a, l) => ['unsel all', `sel chord ${chi(a)}`, l.length ? `setslot [20 ${l.map((s) => `[${s.join(' ')}]`).join(' ')}]` : 'eraseslot 20'];
    const resta = suoi(da).filter((s) => s.join(' ') !== segno.join(' '));
    // Il segno d'inizio sta prima di quello di fine.
    const nuovi = [...arrivati.filter((s) => allaFine(s) !== fine), nuovo].sort((a, b) => Number(allaFine(a)) - Number(allaFine(b)));
    let prima = false, dopo = false;
    const stato = lista.map((a) => {
      const ha = suoi(a).length > 0;
      prima ||= ha; dopo ||= chi(a) === chi(da) ? resta.length > 0 : chi(a) === chi(verso) || ha;
      return { a, prima, dopo };
    });
    base.azione([...scrivi(da, resta), ...scrivi(verso, nuovi), 'unsel all', ...velocita([stato])]);
    base.ridisegna();
  }

  // Canc sul segno scelto: la dinamica sola (la forcella che passa di lì resta, con un «|» invisibile), o la forcella sola.
  function togli({ chiave, segno, forcella }) {
    const tutti = accordi(), a = tutti.find((x) => chi(x) === chiave); if (!a) return;
    const lista = tutti.filter((x) => x.voce === a.voce), i = lista.findIndex((x) => chi(x) === chiave);
    const mio = segniDi(a).find((s) => s.join(' ') === segno); if (!mio) return;
    if (forcella) { const f = forcelle().find((x) => chi(x.da.a) === chiave && x.segno.join(' ') === segno); if (f) cambiaForcella(f, null); return; }
    const nuovi = new Map(), metti = (x, l) => nuovi.set(chi(x), [x, l]), ora = (x) => nuovi.get(chi(x))?.[1] ?? segniDi(x);
    const entrante = () => { for (let h = i - 1; h >= 0; h--) { const u = segniDi(lista[h]).at(-1); if (u) return eForcella(u) && !allaFine(u); } return false; };
    const serve = allaFine(mio) ? entrante() || segniDi(a).some((s) => !allaFine(s) && eForcella(s)) : eForcella(mio) || entrante();
    metti(a, segniDi(a).flatMap((s) => (s.join(' ') !== segno ? [s] : serve ? [[s[0], '|', ...s.slice(2)]] : [])));
    const scrivi = scriviSegni(nuovi);
    let prima = false, dopo = false;
    const stato = lista.map((x) => { prima ||= segniDi(x).length > 0; dopo ||= ora(x).length > 0; return { a: x, prima, dopo }; });
    base.azione([...scrivi, 'unsel all', ...velocita([stato])]);
    base.ridisegna();
  }
  // Il segno o la forcella sotto il puntatore: con le note vicine i due si toccano, e la lettera vale solo da vicino.
  const scelto = (x, y) => { const t = sotto(x, y), f = forcellaSotto(x, y); return t && !(f && t.dx > 1.2 * t.sp) ? t : f; };
  const marca = (t) => (t.forcella
    ? { chiave: chi(t.da.a), segno: t.segno.join(' '), forcella: true }
    : { chiave: chi(t.a), segno: t.segno.join(' '), forcella: false, da: { voce: t.a.voce, id: numeri.get(chi(t.a)), misura: t.a.misura, posizione: t.a.posizione, fine: t.fine } });
  const scriveNota = (a) => base.scegli([{ voce: a.voce, misura: a.misura, indice: a.indice }]);
  const cancellaMarcato = () => { if (!marcato || base.scorrimento?.attivo) return false; const m = marcato; marcato = null; togli(m); return true; };
  base.aggiungiTasto('Backspace', cancellaMarcato); base.aggiungiTasto('Delete', cancellaMarcato);

  return {
    // Un altro tasto lascia andare il segno; Shift D lavora sulla sua nota.
    prima(e) {
      if (!marcato || /^(Backspace|Delete|Shift|Control|Alt|Meta)$/.test(e.key)) return false;
      if (e.shiftKey && e.code === 'KeyD') { const a = accordi().find((x) => chi(x) === marcato.chiave); if (a) scriveNota(a); }
      marcato = null; base.ridisegna(); return false;
    },
    doppio(x, y) {
      let t = scelto(x, y); if (!t) return false;
      if (t.forcella) t = { ...t, a: t.da.a };
      const l = segniDi(t.a), inizio = l.find((s) => !allaFine(s)), fine = l.find(allaFine), vero = (s) => (s && s[1] !== '|' ? s[1] : '');
      marcato = null; scriveNota(t.a);
      base.popover?.apri('Shift+D', `${vero(inizio)}${eForcella(inizio) ? inizio[2] : ''}${vero(fine)}`);
      return true;
    },
    giu(x, y, e) {
      if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
      const t = scelto(x, y);
      if (marcato) { marcato = null; base.ridisegna(); }
      if (!t) return false;
      if (t.forcella) { base.scegli([]); preso = { ...t, x0mouse: x, x, q0: xDi(t.da.a, t.da.r).x, q1: xDi(t.a.a, t.a.r).x, mosso: false }; base.ridisegna(); return true; }
      const posti = accordi().filter((a) => a.voce === t.a.voce).flatMap((a) => { const q = dove(a, t.fine); return q ? [{ a, x: q.x }] : []; });
      preso = { ...t, posti, x0: x, x, mosso: false };
      return true;
    },
    trascina(x) {
      if (!preso) return;
      preso.x = x; preso.mosso ||= Math.abs(x - (preso.x0mouse ?? preso.x0)) > 4; base.ridisegna();
    },
    su(x, y, e) {
      const p = preso; preso = null; if (!p) return;
      if (p.forcella) {
        if (e.type !== 'pointercancel') {
          if (!p.mosso) marcato = marca(p);
          else { const m = mete(p, x); if (!m) base.avvisa('The hairpin cannot go there'); else if (cambiaForcella(p, m).ok) marcato = { chiave: chi(m.inizio.a), segno: [posizioneDi(m.inizio.r), p.segno[1] === 'o' ? 'o' : '|', p.segno[2]].join(' '), forcella: true }; }
        }
        base.ridisegna(); return;
      }
      if (e.type !== 'pointercancel') {
        if (!p.mosso) { base.scegli([]); marcato = marca(p); }
        else { const b = p.posti.reduce((m, q) => (!m || Math.abs(q.x - x) < Math.abs(m.x - x) ? q : m), null); if (b) sposta(p.a, p.segno, b.a); }
      }
      base.ridisegna();
    },
    muove(x, y) { const t = scelto(x, y); return !t ? false : t.forcella && t.presa !== 'tutta' ? 'ew-resize' : 'grab'; },
    disegna(ctx) {
      // Il riquadro della forcella scelta, con una maniglia a ogni capo.
      if (marcato?.forcella) {
        const f = forcelle().find((x) => chi(x.da.a) === marcato.chiave && (x.segno.join(' ') === marcato.segno || x.segno[2] === marcato.segno.split(' ')[2]));
        if (f) {
          const y = f.q.y1 + giu_(f.voce, f.x0) + f.sp; ctx.fillStyle = 'rgba(42, 120, 214, .18)'; ctx.strokeStyle = '#2a78d6'; ctx.fillRect(f.x0, y, f.x1 - f.x0, 3.5 * f.sp); ctx.strokeRect(f.x0, y, f.x1 - f.x0, 3.5 * f.sp);
          ctx.fillStyle = '#2a78d6'; for (const x of [f.x0, f.x1]) ctx.fillRect(x - .35 * f.sp, y + 1.4 * f.sp, .7 * f.sp, .7 * f.sp);
        }
      } else if (marcato) {
        const punto = (p) => { const q = base.posto(p); if (q && !p.fine) q.x = testa(p.id) ?? q.x; return q; };
        const q = punto(marcato.da);
        if (q) {
          const sp = (q.y1 - q.y0) / 4, x0 = q.x - (marcato.da.fine ? 3 : 1.5) * sp, x1 = x0 + 3 * sp;
          ctx.fillStyle = 'rgba(42, 120, 214, .18)'; ctx.strokeStyle = '#2a78d6'; ctx.fillRect(x0, q.y1 + giu_(marcato.da.voce, q.x) + sp, x1 - x0, 3.5 * sp); ctx.strokeRect(x0, q.y1 + giu_(marcato.da.voce, q.x) + sp, x1 - x0, 3.5 * sp);
        }
      }
      if (!preso?.mosso) return;
      if (preso.forcella) {
        const m = mete(preso, preso.x); if (!m) return;
        const { sp, q } = preso, y = q.y1 + giu_(preso.voce, preso.x) + 3 * sp, [x0, x1] = [m.inizio.x, m.fine.x], a = preso.segno[2] === '>' ? [.7 * sp, 0] : [0, .7 * sp];
        ctx.strokeStyle = '#2a78d6'; ctx.lineWidth = 1.5; ctx.beginPath(); for (const v of [-1, 1]) { ctx.moveTo(x0, y + v * a[0]); ctx.lineTo(x1, y + v * a[1]); } ctx.stroke();
        ctx.setLineDash([3, 3]); ctx.beginPath(); for (const x of [x0, x1]) { ctx.moveTo(x, q.y0); ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]); return;
      }
      const { segno, q, sp, x } = preso, b = bersaglio(x), forcella = APERTE.includes(segno[2]) ? segno[2] : '';
      ctx.fillStyle = ctx.strokeStyle = '#2a78d6';
      ctx.font = `italic bold ${Math.round(2.4 * sp)}px "Times New Roman", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${SCRITTA[segno[1]] ?? segno[1]}${forcella}`, x, q.y1 + giu_(preso.a.voce, x) + 3 * sp);
      if (b) { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.x, q.y0); ctx.lineTo(b.x, q.y1 + giu_(preso.a.voce, b.x) + 2.5 * sp); ctx.stroke(); ctx.setLineDash([]); }
    },
  };
}

// Anche cancellando o incollando note le velocity tornano a seguire le dinamiche, nello stesso annulla.
export function velocitaDopoTaglio(base, proteggi) {
  const conSegni = (a) => (a.slot.get(20) ?? []).length > 0;
  const tutti = () => base.musica().flat().flatMap((m) => m.accordi);
  // Ciò che passa da un'azione dell'editor (togliere misure, incollarne).
  const dopoAzione = base.rifinisci(({ dopo, scelti, messaggi, prova }) => {
    if (!messaggi.some((m) => /^(delete|cut|paste)\b/.test(m)) || messaggi.includes('dynamics2velocities') || !tutti().some(conSegni)) return null;
    let testo = prova(proteggi(dopo));
    for (const m of CALCOLA) testo = prova(m);
    return { testo, scelti };
  });
  // Canc e Backspace di bach non passano dall'editor: si prende il tasto solo se si cancella una dinamica.
  function cancella() {
    if (base.inserimento?.attivo || base.scorrimento?.attivo) return false;
    const scelti = base.scelta(), nomi = new Set(scelti.map(chi)), tolti = (a) => nomi.has(chi(a)) && conSegni(a);
    if (!tutti().some(tolti)) return false;
    const stato = base.musica().map((v) => {
      let prima = false, dopo = false;
      return v.flatMap((m) => m.accordi).filter((a) => !a.pausa && !a.grazia).map((a) => {
        prima ||= conSegni(a); dopo ||= conSegni(a) && !nomi.has(chi(a));
        return { a, prima, dopo };
      });
    });
    // Prima di cancellare: dopo, le pause possono cambiare i numeri degli accordi.
    const tornano = velocita(stato).slice(0, -CALCOLA.length);
    base.azione([...tornano, 'unsel all', ...scelti.map((a) => `sel chord ${chi(a)}`), 'delete', ...CALCOLA]);
    base.ridisegna();
    return true;
  }
  // Anche Cmd V di bach: lo fa lui, poi il risultato si riconsegna con le velocity ricalcolate, in un passo solo.
  function incolla() {
    const { motore, oggetto } = base;
    if (base.inserimento?.attivo || base.scorrimento?.attivo || base.chiavi?.attivo?.() || motore.leggi(oggetto, 'activeslot')) return false;
    const prima = base.testo(), usato = motore.tasto(oggetto, 'v'.codePointAt(0), CMD); motore.avanza(0); if (!usato) return false;
    const dopo = base.testo();
    if (dopo !== prima && tutti().some(conSegni)) {
      const scelti = base.scelta(); motore.invia(oggetto, 0, 'undo'); motore.avanza(0);
      base.azione([proteggi(dopo), ...CALCOLA]); base.scegli(scelti);
    }
    base.ridisegna(); return true;
  }
  return [dopoAzione, base.aggiungiTasto('Mod+V', incolla), base.aggiungiTasto('Backspace', cancella), base.aggiungiTasto('Delete', cancella)];
}
