// dinamiche.js — le dinamiche si trascinano sotto un'altra nota della stessa voce, come in Dorico.
// Il dato resta lo slot 20 di bach: spostare un segno è toglierlo da un accordo e scriverlo su un
// altro, in un solo annulla. La forcella segue, perché bach la tira fino al segno seguente.
// Un clic senza trascinare sceglie la nota della dinamica.
import { piu } from './base.js';
import { allaFine, segnoScritto, velocita, CALCOLA } from './testi.js';

const CMD = 2;   // interazione.js
const SCRITTA = { '|': '' };
const chi = (a) => `${a.voce} ${a.misura} ${a.indice}`;

export function trascinaDinamiche(base) {
  let preso = null;
  const accordi = () => base.musica().flat().flatMap((m) => m.accordi).filter((a) => !a.pausa && !a.grazia);
  const dove = (a, fine) => base.posto({ voce: a.voce, misura: a.misura, posizione: fine ? piu(a.posizione, a.durata) : a.posizione });
  // Il segno scritto sotto il punto, o null. «sp» è uno spazio del rigo.
  function sotto(x, y) {
    let meglio = null;
    for (const a of accordi()) for (const segno of (a.slot.get(20) ?? []).map(segnoScritto)) {
      const fine = allaFine(segno), q = dove(a, fine); if (!q) continue;
      // Il «|» che chiude una forcella non si vede: non si prende.
      if (segno[1] === '|' && (!segno[2] || segno[2] === '=')) continue;
      if (segno[0] !== 'auto' && !fine) continue;   // il segno a metà nota non si prende
      // Il segno di fine sta subito prima del punto in cui la nota finisce: a sinistra
      // della dinamica della nota dopo, che altrimenti sarebbe sotto lo stesso puntatore.
      const sp = (q.y1 - q.y0) / 4, dx = Math.abs(x - (fine ? q.x - 1.5 * sp : q.x));
      if (dx <= (fine ? 1 : 2) * sp && y >= q.y1 + 1.5 * sp && y <= q.y1 + 8 * sp && (!meglio || dx < meglio.dx)) meglio = { a, segno, fine, q, sp, dx };
    }
    return meglio;
  }
  const bersaglio = (x) => preso.posti.reduce((m, p) => (!m || Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m), null);

  function sposta(da, segno, verso) {
    if (chi(da) === chi(verso)) return;
    const fine = allaFine(segno), suoi = (a) => (a.slot.get(20) ?? []).map(segnoScritto);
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

  return {
    giu(x, y, e) {
      if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
      const t = sotto(x, y); if (!t) return false;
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
        if (!p.mosso) base.scegli([{ voce: p.a.voce, misura: p.a.misura, indice: p.a.indice }]);
        else { const b = p.posti.reduce((m, q) => (!m || Math.abs(q.x - x) < Math.abs(m.x - x) ? q : m), null); if (b) sposta(p.a, p.segno, b.a); }
      }
      base.ridisegna();
    },
    muove(x, y) { return sotto(x, y) ? 'grab' : false; },
    disegna(ctx) {
      if (!preso?.mosso) return;
      const { segno, q, sp, x } = preso, b = bersaglio(x), forcella = segno[2] === '<' || segno[2] === '>' ? segno[2] : '';
      ctx.fillStyle = ctx.strokeStyle = '#2a78d6';
      ctx.font = `italic bold ${Math.round(2.4 * sp)}px "Times New Roman", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`${SCRITTA[segno[1]] ?? segno[1]}${forcella}`, x, q.y1 + 4 * sp);
      if (b) { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(b.x, q.y0); ctx.lineTo(b.x, q.y1 + 2.5 * sp); ctx.stroke(); ctx.setLineDash([]); }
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
