// dinamiche.js — le dinamiche si trascinano sotto un'altra nota della stessa voce, come in Dorico.
// Il dato resta lo slot 20 di bach: spostare un segno è toglierlo da un accordo e scriverlo su un
// altro, in un solo annulla. La forcella segue, perché bach la tira fino al segno seguente.
// Un clic senza trascinare sceglie il segno, o la forcella, e non la nota: Canc toglie solo quello.
// Doppio clic riapre il popover delle dinamiche su quella nota. Si trascina anche sotto le acciaccature.
import { piu } from './base.js';
import { allaFine, segnoScritto, velocita, CALCOLA } from './testi.js';

const CMD = 2;   // interazione.js
const SCRITTA = { '|': '' };
const chi = (a) => `${a.voce} ${a.misura} ${a.indice}`;

export function trascinaDinamiche(base) {
  const { motore, oggetto } = base;
  let preso = null, marcato = null;   // marcato: il segno o la forcella scelti, col posto dove disegnarli
  const accordi = () => base.musica().flat().flatMap((m) => m.accordi).filter((a) => !a.pausa);
  // L'accordo di bach di ciascuno (stessa voce, stesso ordine) e la x della sua testa: con delle acciaccature davanti
  // l'istante non basta, «posto» dà la x della prima di loro. Si rifanno a ogni gesto.
  let numeri = new Map();
  const conta = () => {
    const suoi = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce), passi = new Map();
    numeri = new Map(accordi().map((a) => { const i = passi.get(a.voce) ?? 0; passi.set(a.voce, i + 1); return [chi(a), suoi.get(a.voce)?.[i]?.id]; }));
  };
  const testa = (id) => (id ? motore.posizioni(oggetto, id, id).accordi.find((q) => q.id === id)?.note[0]?.[0] : undefined);
  // Le dinamiche possono essere scese per far posto alle note (spazio.js): le fasce dei segni scendono con loro.
  const giu_ = () => base.spazio?.scostamento ?? 0;
  const dove = (a, fine) => {
    const q = base.posto({ voce: a.voce, misura: a.misura, posizione: fine ? piu(a.posizione, a.durata) : a.posizione });
    if (q && !fine) q.x = testa(numeri.get(chi(a))) ?? q.x;
    return q;
  };
  const eForcella = (s) => !!s && (s[2] === '<' || s[2] === '>');
  const segniDi = (a) => (a.slot.get(20) ?? []).map(segnoScritto);
  // Dove arriva la forcella che parte da «segno»: [accordo, se alla sua fine].
  function arrivo(lista, i, segno) {
    const stesso = segniDi(lista[i]).find((s) => allaFine(s) && s.join(' ') !== segno.join(' '));
    if (stesso) return [lista[i], true];
    const b = lista.slice(i + 1).find((x) => segniDi(x).length);
    return b ? [b, segniDi(b).every(allaFine)] : [lista.at(-1), true];
  }
  // La forcella sotto il punto.
  function forcellaSotto(x, y) {
    const tutti = accordi(); conta();
    for (const voce of new Set(tutti.map((a) => a.voce))) {
      const lista = tutti.filter((a) => a.voce === voce);
      for (const [i, a] of lista.entries()) for (const segno of segniDi(a)) {
        if (!eForcella(segno) || allaFine(segno)) continue;
        const [b, fine] = arrivo(lista, i, segno), q = dove(a, false), z = dove(b, fine); if (!q || !z) continue;
        const sp = (q.y1 - q.y0) / 4;
        if (x > q.x + 1.2 * sp && x < Math.max(z.x - sp, q.x + 3 * sp) && y - giu_() >= q.y1 + 1.5 * sp && y - giu_() <= q.y1 + 8 * sp) return { a, segno, forcella: true, q, sp, b, fine };
      }
    }
    return null;
  }
  // Il segno scritto sotto il punto, o null. «sp» è uno spazio del rigo.
  function sotto(x, y) {
    let meglio = null; conta();
    for (const a of accordi()) for (const segno of (a.slot.get(20) ?? []).map(segnoScritto)) {
      const fine = allaFine(segno), q = dove(a, fine); if (!q) continue;
      // Il «|» che chiude una forcella non si vede: non si prende.
      if (segno[1] === '|' && (!segno[2] || segno[2] === '=')) continue;
      if (segno[0] !== 'auto' && !fine) continue;   // il segno a metà nota non si prende
      // Il segno di fine sta subito prima del punto in cui la nota finisce: a sinistra
      // della dinamica della nota dopo, che altrimenti sarebbe sotto lo stesso puntatore.
      const sp = (q.y1 - q.y0) / 4, dx = Math.abs(x - (fine ? q.x - 1.5 * sp : q.x));
      if (dx <= (fine ? 1 : 2) * sp && y - giu_() >= q.y1 + 1.5 * sp && y - giu_() <= q.y1 + 8 * sp && (!meglio || dx < meglio.dx)) meglio = { a, segno, fine, q, sp, dx };
    }
    return meglio;
  }
  const bersaglio = (x) => preso.posti.reduce((m, p) => (!m || Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m), null);

  function sposta(da, segno, verso) {
    if (chi(da) === chi(verso)) return;
    const fine = allaFine(segno), suoi = segniDi;
    const lista = accordi().filter((a) => a.voce === da.voce), posto = (a) => lista.findIndex((x) => chi(x) === chi(a));
    const i = posto(da), j = posto(verso), aperta = (s) => !!s && !allaFine(s) && (s[2] === '<' || s[2] === '>');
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
    const nuovi = new Map(), metti = (x, l) => nuovi.set(chi(x), [x, l]), ora = (x) => nuovi.get(chi(x))?.[1] ?? segniDi(x);
    const entrante = () => { for (let h = i - 1; h >= 0; h--) { const u = segniDi(lista[h]).at(-1); if (u) return eForcella(u) && !allaFine(u); } return false; };
    const chiusura = (s) => !eForcella(s) && (s[1] === '|' || (allaFine(s) && s[1] === 'o'));
    if (forcella) {
      const [b] = arrivo(lista, i, mio);
      metti(a, segniDi(a).flatMap((s) => (s.join(' ') !== segno ? [s] : s[1] === '|' ? [] : [s.slice(0, 2)])));
      // Il cerchio o la chiusura invisibile che la finivano non restano soli.
      metti(b, ora(b).filter((s) => !(chiusura(s) && (b === a || segniDi(b).every(chiusura)))));
    } else {
      const serve = allaFine(mio) ? entrante() || segniDi(a).some((s) => !allaFine(s) && eForcella(s)) : eForcella(mio) || entrante();
      metti(a, segniDi(a).flatMap((s) => (s.join(' ') !== segno ? [s] : serve ? [[s[0], '|', ...s.slice(2)]] : [])));
    }
    const scrivi = [...nuovi.values()].flatMap(([x, l]) => ['unsel all', `sel chord ${chi(x)}`, l.length ? `setslot [20 ${l.map((s) => `[${s.join(' ')}]`).join(' ')}]` : 'eraseslot 20']);
    let prima = false, dopo = false;
    const stato = lista.map((x) => { prima ||= segniDi(x).length > 0; dopo ||= ora(x).length > 0; return { a: x, prima, dopo }; });
    base.azione([...scrivi, 'unsel all', ...velocita([stato])]);
    base.ridisegna();
  }
  // Il segno o la forcella sotto il puntatore: con le note vicine i due si toccano, e la lettera vale solo da vicino.
  const scelto = (x, y) => { const t = sotto(x, y), f = forcellaSotto(x, y); return t && !(f && t.dx > 1.2 * t.sp) ? t : f; };
  const marca = (t) => ({ chiave: chi(t.a), segno: t.segno.join(' '), forcella: !!t.forcella, da: { voce: t.a.voce, id: numeri.get(chi(t.a)), misura: t.a.misura, posizione: t.a.posizione, fine: t.forcella ? false : t.fine },
    a: t.forcella ? { voce: t.b.voce, id: numeri.get(chi(t.b)), misura: t.b.misura, posizione: t.fine ? piu(t.b.posizione, t.b.durata) : t.b.posizione, fine: t.fine } : null });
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
      const t = scelto(x, y); if (!t) return false;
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
      if (t.forcella) { base.scegli([]); marcato = marca(t); base.ridisegna(); return true; }
      const posti = accordi().filter((a) => a.voce === t.a.voce).flatMap((a) => { const q = dove(a, t.fine); return q ? [{ a, x: q.x }] : []; });
      preso = { ...t, posti, x0: x, x, mosso: false };
      return true;
    },
    trascina(x) {
      if (!preso) return;
      preso.x = x; preso.mosso ||= Math.abs(x - preso.x0) > 4; base.ridisegna();
    },
    su(x, y, e) {
      const p = preso; preso = null; if (!p) return;
      if (e.type !== 'pointercancel') {
        if (!p.mosso) { base.scegli([]); marcato = marca(p); }
        else { const b = p.posti.reduce((m, q) => (!m || Math.abs(q.x - x) < Math.abs(m.x - x) ? q : m), null); if (b) sposta(p.a, p.segno, b.a); }
      }
      base.ridisegna();
    },
    muove(x, y) { return sotto(x, y) ? 'grab' : false; },
    disegna(ctx) {
      if (marcato) {
        const punto = (p) => { const q = base.posto(p); if (q && !p.fine) q.x = testa(p.id) ?? q.x; return q; };
        const q = punto(marcato.da), z = marcato.a && punto(marcato.a);
        if (q) {
          const sp = (q.y1 - q.y0) / 4, x0 = marcato.forcella ? q.x + sp : q.x - (marcato.da.fine ? 3 : 1.5) * sp, x1 = marcato.forcella ? Math.max((z?.x ?? q.x) - sp, x0 + 2 * sp) : x0 + 3 * sp;
          ctx.fillStyle = 'rgba(42, 120, 214, .18)'; ctx.strokeStyle = '#2a78d6'; ctx.fillRect(x0, q.y1 + giu_() + 2.5 * sp, x1 - x0, 3.5 * sp); ctx.strokeRect(x0, q.y1 + giu_() + 2.5 * sp, x1 - x0, 3.5 * sp);
        }
      }
      if (!preso?.mosso) return;
      const { segno, q, sp, x } = preso, b = bersaglio(x), forcella = segno[2] === '<' || segno[2] === '>' ? segno[2] : '';
      ctx.fillStyle = ctx.strokeStyle = '#2a78d6';
      ctx.font = `italic bold ${Math.round(2.4 * sp)}px "Times New Roman", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${SCRITTA[segno[1]] ?? segno[1]}${forcella}`, x, q.y1 + giu_() + 4 * sp);
      if (b) { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.x, q.y0); ctx.lineTo(b.x, q.y1 + giu_() + 2.5 * sp); ctx.stroke(); ctx.setLineDash([]); }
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
