// scorrimento.js — la musica che scorre: modo inserimento e cambio di metro.
// Il calcolo è in scorrimento-calcolo.js; qui si legge lo score, si riscrive e si
// consegna con un messaggio «score …» solo, quindi un Cmd Z annulla tutto.
//
// Tasti (provvisori, si verificano alla fine tutti insieme):
const TASTI = {
  modo: 'I',                          // accende e spegne il modo inserimento
  togli: ['Backspace', 'Delete'],     // nel modo inserimento: toglie le note scelte e chiude il buco
};
//
//   base.cambiaMetro(misura, '5/8')            anche '2+2+3/8' o [['2','2','3'],'8']
//   base.cambiaMetro(misura, metro, { muto: true })   errori e avvisi solo nella risposta, senza cartello
//       vale fino al prossimo cambio di metro, in tutte le voci. Le misure sono tutte intere: l'ultima si completa
//       con pause e il seguito si sposta. Lo stesso metro (4/4 su 4/4) resta come cambio vero (metro.js).
// Per gli altri file dell'editor, base.scorrimento:
//   .attivo, .accendi(si)                      il modo inserimento
//   .inserisci(punto, contenuto)               punto { voce, misura, posizione }; contenuto come in overtype:
//                                              '[1/4 [Eb5 100]]', '[[1/12 …] [1/12 …] [1/12 …]]'. Il seguito scorre
//   .sostituisci(punto, quanto, contenuto)     al posto di «quanto» musica (una durata) dopo il punto
//   .durata(accordo, durata)                   accordo di base.scelta(); il seguito scorre
//   .togli(accordi)                            accordi di base.scelta(); il buco si chiude
//   .togliMetro(misura, { muto })              il cambio di metro che sta lì: torna a valere quello di prima
//   .aggiungiMisure(dopo, quante, { muto })    misure vuote dopo la misura «dopo» (0: all'inizio), con il suo metro
//   .togliMisure(da, a, { muto })              le misure da «da» ad «a» comprese, in tutte le voci
// Rispondono { ok, errore, avvisi, cambiato, punto }: punto è dove finisce ciò che si è scritto.
import { creaAttributi, leggiBrano, proteggi, unisci } from '../condividi.js';
import { centsDi } from './base.js';
import * as calcolo from './scorrimento-calcolo.js';

// Metro nuovo più corto o più lungo della musica che c'è. false: misure tutte intere, il seguito si sposta.
// true: come in Dorico a Insert spento, il seguito resta fermo e l'ultima misura può essere più corta.
const CORTE = false;

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  let attivo = false, banco = 0, cambiati = null;

  // ---- Uno score nascosto per i glissandi: una nota che comincia in levare bach la divide sul
  // quarto e ricopia il glissando intero su ogni pezzo. Dove la divide si vede solo caricandola.
  function apri(testo) {
    if (!banco) { banco = motore.crea('score'); motore.misura(banco, 900, 400, 1); motore.invia(banco, 0, 'inhibitundo 1'); cambiati = creaAttributi(motore, 'score'); }
    for (const [n, v] of Object.entries(cambiati(oggetto))) if (motore.leggi(banco, n) !== v) motore.cambia(banco, n, v);
    motore.cambia(banco, 'outputpitchesgathered', '1');
    invia(testo);
  }
  function invia(m) { const r = motore.invia(banco, 0, m); motore.avanza(0); motore.disegna(banco); if (r.esito) throw new calcolo.Errore(r.errore || 'bach refused the message'); }
  const rileggi = () => proteggi(unisci(leggiBrano(motore, banco)));

  // Un passo del calcolo su un testo. Con i glissandi si guarda in quanti pezzi li mette
  // bach, e a ogni pezzo si dà la sua parte.
  function passo(testo, f) {
    const esito = f(calcolo.leggiScore(testo));
    if (!calcolo.haGlissandi(esito.score, esito.voci)) return esito;
    apri(calcolo.scriviScore(esito.score));
    return { ...esito, score: calcolo.dividiGlissandi(calcolo.leggiScore(rileggi()), esito.voci, (n) => (Number.isNaN(Number(n)) ? centsDi(n) : Number(n))) };
  }
  // f riceve lo score letto e restituisce i passi: funzioni da score a { score, … }.
  function esegui(f, { muto = false } = {}) {
    try {
      const inizio = proteggi(base.testo()); let testo = inizio, u = null; const avvisi = [];
      for (const p of f(calcolo.leggiScore(inizio))) { u = passo(testo, p); testo = calcolo.scriviScore(u.score); avvisi.push(...u.avvisi ?? []); }
      if (!u) throw new calcolo.Errore('Nothing is selected');
      const r = base.azione([testo], { muto }); r.avvisi = [...avvisi, ...r.avvisi];
      if (r.ok && avvisi.length && !muto) base.avvisa(avvisi.join('. '));
      return { ...r, punto: u.punto ?? null };
    } catch (e) {
      if (!(e instanceof calcolo.Errore)) console.error(e);
      if (!muto) base.avvisa(e.message); return { ok: false, errore: e.message, avvisi: [], cambiato: false, punto: null };
    }
  }

  const con = (voce, r) => (r.punto ? { ...r, punto: { voce, ...r.punto } } : r);
  const sostituisci = (p, quanto, contenuto) => con(p.voce, esegui(() => [(s) => { const da = calcolo.raz(p.posizione); return calcolo.inserisci(s, { voce: p.voce, misura: p.misura, da, a: calcolo.piu(da, calcolo.raz(quanto)), contenuto }); }]));
  const scorrimento = {
    get attivo() { return attivo && base.acceso; },
    accendi(si = true) { attivo = !!si; base.ridisegna(); return attivo; },
    inserisci: (p, contenuto) => sostituisci(p, '0', contenuto),
    sostituisci,
    durata: (a, durata) => con(a.voce, esegui(() => [(s) => calcolo.cambiaDurata(s, { voce: a.voce, misura: a.misura, posizione: a.posizione, durata })])),
    togli: (accordi) => esegui((s) => [...Map.groupBy(accordi, (a) => a.voce)].flatMap(([voce, l]) => calcolo.togli(s, voce, l))),
    togliMetro: (misura, opzioni) => esegui(() => [(s) => calcolo.togliMetro(s, Number(misura))], opzioni),
    aggiungiMisure: (dopo, quante = 1, opzioni) => esegui(() => [(s) => calcolo.aggiungiMisure(s, Number(dopo), Number(quante))], opzioni),
    togliMisure: (da, a = da, opzioni) => esegui(() => [(s) => calcolo.togliMisure(s, Number(da), Number(a))], opzioni),
  };
  base.scorrimento = scorrimento;
  via.push(base.offri('cambiaMetro', (misura, metro, { corte = CORTE && !scorrimento.attivo, ...opzioni } = {}) => esegui(() => [(s) => calcolo.cambiaMetro(s, Number(misura), metro, { corte })], opzioni)));

  // ---- Tasti e segno del modo
  via.push(base.aggiungiTasto(TASTI.modo, () => { scorrimento.accendi(!attivo); }));
  for (const t of TASTI.togli) via.push(base.aggiungiTasto(t, () => {
    if (!attivo) return false;
    // Una nota sola di un accordo, le acciaccature e i marker li toglie bach, senza far scorrere nulla.
    const l = base.scelta(); if (!l.length || l.some((a) => a.grazia || (a.note.length && a.note.length < a.accordo.note.length))) return false;
    scorrimento.togli(l);
  }));
  via.push(base.aggiungiDisegno((ctx, w) => {
    if (base.perImmagine) return;   // il segno del modo non va nel PNG
    if (!attivo) return;
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = '#1f5fbf'; ctx.font = '11px Arial, Helvetica, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('Insert mode', w - 8, 4);
    const p = base.punto(), q = p && base.posto(p);
    if (q) { ctx.lineWidth = 1.5; for (const y of [q.y0 - 12, q.y1 + 12]) { ctx.beginPath(); ctx.moveTo(q.x + 3, y - 4); ctx.lineTo(q.x + 8, y); ctx.lineTo(q.x + 3, y + 4); ctx.stroke(); } }
    ctx.restore();
  }));

  return () => { via.forEach((f) => f?.()); if (base.scorrimento === scorrimento) delete base.scorrimento; if (banco) motore.distruggi(banco); banco = 0; };
}
