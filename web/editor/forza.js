// forza.js — durata forzata («force duration»): una nota o una pausa si scrive con la figura voluta anche dove
// bach la dividerebbe. Il calcolo e dove sta il dato sono in forza-calcolo.js.
//
// Tasto provvisorio, lo stesso di Dorico:
const TASTO = 'O';   // con note o pause scelte: le forza, o le libera se lo sono già. Senza, o in inserimento: accende il modo
//
// Per gli altri file dell'editor, base.forza:
//   .attivo, .accendi(si)      il modo: ciò che si scrive nel punto prende una figura sola
//   .premi()                   come il tasto O e il pulsante della barra
//   .cambia(accordi)           accordi di base.scelta() -> { ok, errore, forzata }
import { proteggi } from '../condividi.js';
import { cambia, figuraScritta, impagina } from './forza-calcolo.js';
import { Errore } from './scorrimento-calcolo.js';
import { confronta, leggiMusica, piu } from './base.js';

import { musicaAPezzi } from './parziale.js';
const ora_ = (t) => musicaAPezzi(leggiMusica, t, 'forza');
export function attacca(base) {
  const via = [], scrive = () => base.inserimento?.attivo ?? true; let attivo = false;
  const forza = {
    get attivo() { return attivo && base.acceso; },
    accendi(si = true) { attivo = !!si; base.ridisegna(); return attivo; },
    // Il tasto e il pulsante: con note scelte e inserimento spento le forza (o le libera), altrimenti il modo.
    premi() {
      const l = base.scelta().filter((a) => !a.grazia);
      if (l.length && !base.inserimento?.attivo) forza.cambia(l); else forza.accendi(!attivo);
    },
    cambia(accordi) {
      let r; try { r = cambia(proteggi(base.testo()), accordi); } catch (e) { if (!(e instanceof Errore)) console.error(e); base.avvisa(e.message); return { ok: false, errore: e.message }; }
      const e = base.azione([r.testo]); if (e.ok) base.scegli(ritrova(accordi)); return { ...e, forzata: r.forzata };
    },
  };
  base.forza = forza;
  // Gli accordi che ora contengono i punti di quelli di prima: unendo i pezzi cambiano di numero.
  function ritrova(l, m = base.musica()) {
    const visti = new Map();
    for (const a of l) { const x = in_(m, a.voce, a.misura, a.posizione); if (x) visti.set(`${x.voce} ${x.misura} ${x.indice}`, x); }
    return [...visti.values()];
  }
  const in_ = (m, v, b, t) => m[v - 1]?.[b - 1]?.accordi.find((x) => !x.grazia && confronta(x.posizione, t) <= 0 && confronta(t, piu(x.posizione, x.durata)) < 0);

  via.push(base.rifinisci(({ prima, dopo, scelti, messaggi, prova }) => {
    let nuova = null; const p = forza.attivo && scrive() && base.punto();
    if (p) {
      const figura = figuraScritta(messaggi, p), scorre = base.scorrimento?.attivo;
      // Si forza ciò che è appena stato scritto nel punto, non ciò che c'era già.
      const ora = in_(ora_(dopo), p.voce, p.misura, p.posizione), era = in_(ora_(prima), p.voce, p.misura, p.posizione);
      if (figura || (ora && scorre && !ora.pausa && JSON.stringify([ora.posizione, ora.durata, ora.llll]) !== JSON.stringify([era?.posizione, era?.durata, era?.llll]))) nuova = { ...p, figura };
    }
    const testo = impagina(prima, dopo, { prova: (t) => prova(proteggi(t)), nuova }); if (!testo) return null;
    senzaSegno();
    const vecchia = ora_(dopo), m = ora_(testo);
    // La selezione segue le note, non i numeri.
    const accordi = scelti.accordi.flatMap(([v, b, i, n]) => { const a = vecchia[v - 1]?.[b - 1]?.accordi[i - 1]; if (!a) return []; if (a.grazia) return [[v, b, i, n].filter(Boolean)]; const x = in_(m, v, b, a.posizione); return x ? [[v, b, x.indice, ...(n && !x.pausa ? [n] : [])]] : []; });
    return { testo, scelti: { ...scelti, accordi } };
  }));

  via.push(base.aggiungiTasto(TASTO, () => { forza.premi(); }));
  via.push(base.aggiungiDisegno((ctx, w) => {
    if (!attivo || base.perImmagine) return;
    ctx.save(); ctx.fillStyle = '#1f5fbf'; ctx.font = '11px Arial, Helvetica, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('Force duration', w - 8, base.scorrimento?.attivo ? 18 : 4); ctx.restore();
  }));
  // bach segna con una travatura rossa sbarrata ogni misura bloccata: qui il blocco è un mezzo, non una scelta di chi scrive.
  const senzaSegno = () => { if (base.motore.leggi(base.oggetto, 'showrhythmictreelocks') !== '0') base.motore.cambia(base.oggetto, 'showrhythmictreelocks', '0'); };
  return () => { via.forEach((f) => f?.()); if (base.forza === forza) delete base.forza; };
}
