// warp.js — il warp del roll: tempi originali, tempi mostrati e i marker che li legano.
// Script esterno: legge il roll con "dump" e lo riscrive con un messaggio. Non disegna nulla.
//
//   const warp = new Warp(motore, oggetto);
//   warp.aggiungi(2200);             un marker dove ora si vede 2200 ms: niente si sposta
//   warp.rinomina(0, 'A');           la sua etichetta; all'inizio è "warp 1", "warp 2" …
//   warp.ripristina(0);              lo riporta al suo tempo originale, senza toglierlo
//   warp.inizia(0); warp.muovi(2400); warp.fine();     un trascinamento, un solo passo di annulla
//   warp.inizia(0, true); …           sposta solo il marker: le note restano dove sono
//   warp.testo();                    la mappa come llll, da salvare accanto al roll
//   warp.apri(llll, testo);          li riapre insieme
//
// Ogni tempo del roll è quello mostrato. L'originale si ritrova con la mappa al contrario,
// quindi non si conserva da nessuna parte e le note cambiate a mano sono già a posto.
import { barre, campo, decimale, leggi, numero, scrivi } from './llll.js';

export const DISTANZA = 1;      // fra due marker, in ms, sia nei tempi originali sia in quelli mostrati
const STRETTA = 100;            // un tratto si può comprimere al massimo di tanto: oltre, note diverse finirebbero insieme
const CIFRE = 6, CIFRE_X = 12;  // dopo la virgola, nei millisecondi e nelle posizioni da 0 a 1
const CON_TEMPO = new Set(['function', '3dfunction', 'spat', 'dynfilter']);   // slot fatti di punti [x ...]
const NON_NOTE = new Set(['name', 'slots', 'breakpoints', 'ID']);

// ---- La mappa: [[originale, mostrato, etichetta], ...] in ordine. L'inizio, 0, resta 0. Fra due marker
// il rapporto è costante; dopo l'ultimo le durate restano quelle originali e tutto si sposta in blocco.
function passa(mappa, t, da, a) {
  if (t <= 0) return t;
  let x = 0, y = 0;
  for (const m of mappa) {
    if (t === m[da]) return m[a];
    if (t < m[da]) return y + (t - x) * (m[a] - y) / (m[da] - x);
    x = m[da]; y = m[a];
  }
  return y + (t - x);
}
export const mostrato = (mappa, t) => passa(mappa, t, 0, 1);
export const originale = (mappa, t) => passa(mappa, t, 1, 0);
export function controlla(mappa) {
  let p = [0, 0];
  for (const m of mappa) {
    if (!(Number.isFinite(m[0]) && Number.isFinite(m[1]))) throw Error('a warp marker needs two times');
    if (!(m[0] > p[0] && m[1] > p[1])) throw Error('warp markers must be in increasing order');
    p = m;
  }
  return mappa;
}

// ---- Uno stato: { mappa, scelte }. scelte: { numero dello slot: true se segue la mappa }.
const VUOTO = { mappa: [], scelte: {} };
// Gli slot del roll, dall'intestazione: { numero: { nome, x0, x1, ms } }, solo quelli fatti di punti nel tempo.
export function slotNelTempo(albero) {
  const r = {};
  for (const e of campo(albero, 'slotinfo') ?? []) {
    if (!Array.isArray(e)) continue;
    const c = (n) => campo(e, n), modo = c('temporalmode')?.[0], [x0, x1] = (c('domain') ?? ['0', '1']).map(numero);
    if (CON_TEMPO.has(c('type')?.[0]) && (modo === 'relative' || modo === 'milliseconds')) r[e[0]] = { nome: (c('name') ?? []).join(' ').replace(/^"|"$/g, ''), x0, x1, ms: modo === 'milliseconds' };
  }
  return r;
}
// Se non si è scelto, seguono la mappa gli slot relativi alla nota; quelli in millisecondi restano fissi.
export const segue = (stato, n, slot) => stato.scelte[n] ?? !slot.ms;

const eAccordo = (e) => Array.isArray(e) && !Number.isNaN(numero(e[0])) && e.some(Array.isArray);
const eNota = (e) => Array.isArray(e) && typeof e[0] === 'string' && !NON_NOTE.has(e[0]) && !Number.isNaN(numero(e[1])) && !Number.isNaN(numero(e[2]));
const eIntestazione = (e) => Array.isArray(e) && typeof e[0] === 'string' && Number.isNaN(numero(e[0]));
const voci = (albero) => albero.filter((e) => Array.isArray(e) && !eIntestazione(e));

// Riscrive un numero solo se cambia davvero: il resto torna a bach com'era.
const metti = (l, i, v, cifre) => { if (Math.abs(v - numero(l[i])) >= .5 * 10 ** -cifre) l[i] = decimale(v, cifre); };

// Porta un roll intero ("dump roll", già letto) da uno stato a un altro, cambiandolo sul posto.
export function trasforma(albero, da, a) {
  const O = (t) => originale(da.mappa, t), M = (t) => mostrato(a.mappa, t), slot = slotNelTempo(albero);
  for (const voce of voci(albero)) for (const accordo of voce) if (eAccordo(accordo)) {
    const on = numero(accordo[0]), o0 = O(on), on1 = M(o0);
    for (const nota of accordo) if (eNota(nota)) {
      const durata = numero(nota[1]), d0 = O(on + durata) - o0, durata1 = M(o0 + d0) - on1;
      // Un punto a x (frazione della nota, o ms dall'attacco): prima si trova la x originale, poi la nuova.
      const punto = (x, prima, poi, ms) => {
        if (!(durata > 0) || !ms && (x === 0 || x === 1)) return x;
        const [k, k0, k1] = ms ? [1, 1, 1] : [durata, d0, durata1], r = prima ? (O(on + x * k) - o0) / k0 : x;
        return poi ? (M(o0 + r * k0) - on1) / k1 : r;
      };
      for (const p of campo(nota, 'breakpoints') ?? []) if (Array.isArray(p)) metti(p, 0, punto(numero(p[0]), true, true, false), CIFRE_X);
      for (const s of campo(nota, 'slots') ?? []) {
        const q = slot[s[0]]; if (!q) continue;
        const prima = segue(da, s[0], q), poi = segue(a, s[0], q); if (!prima && !poi) continue;
        for (const p of s.slice(1)) if (Array.isArray(p)) {
          const x = numero(p[0]);
          if (q.ms) metti(p, 0, punto(x, prima, poi, true), CIFRE);
          else metti(p, 0, q.x0 + (q.x1 - q.x0) * punto((x - q.x0) / (q.x1 - q.x0), prima, poi, false), CIFRE_X);
        }
      }
      metti(nota, 1, durata1, CIFRE);
    }
    metti(accordo, 0, on1, CIFRE);
  }
  // I marker di bach segnano punti della musica: si spostano con lei.
  for (const m of campo(albero, 'markers') ?? []) if (Array.isArray(m) && !Number.isNaN(numero(m[0]))) metti(m, 0, M(O(numero(m[0]))), CIFRE);
  return albero;
}

// ---- La mappa come llll: warp [ originale mostrato "etichetta" ] ... [ slots [ numero follow|fixed ] ... ]
const traVirgolette = (t) => `"${t.replace(/["\\]/g, '\\$&')}"`;
const senzaVirgolette = (a) => (a[0] === '"' ? a.slice(1, -1) : a).replace(/\\([^])/g, '$1');
export function scriviStato({ mappa, scelte }) {
  const l = ['warp', ...mappa.map(([o, t, nome]) => [decimale(o, CIFRE), decimale(t, CIFRE), ...(nome ? [traVirgolette(nome)] : [])])], s = Object.entries(scelte);
  if (s.length) l.push(['slots', ...s.map(([n, si]) => [n, si ? 'follow' : 'fixed'])]);
  return scrivi(l);
}
export function leggiStato(testo) {
  const l = leggi(testo || 'warp'); if (l[0] !== 'warp') throw Error('a warp map starts with "warp"');
  const scelte = {};
  for (const s of campo(l, 'slots') ?? []) { if (!/^\d+$/.test(s[0]) || !['follow', 'fixed'].includes(s[1])) throw Error('a slot choice is a slot number and "follow" or "fixed"'); scelte[s[0]] = s[1] === 'follow'; }
  return { mappa: controlla(l.slice(1).filter((e) => e[0] !== 'slots').map((e) => [numero(e[0]), numero(e[1]), e.length > 2 ? e.slice(2).map(senzaVirgolette).join(' ') : ''])), scelte };
}

let segni = 1000000;   // PONTE_PRIMO_SEGNO, in ponte/annulla.h

export class Warp {
  #storia = new Map(); #occupato = false; #presa = null; #smetti; #avvisati = new Set();
  constructor(motore, oggetto) {
    Object.assign(this, { motore, oggetto, stato: VUOTO });
    // Annulla e ripeti di bach riportano anche la mappa.
    this.#smetti = motore.su('cambio', (o) => { if (o === oggetto) this.#accorda(); });
  }
  chiudi() { this.#smetti(); }
  // f viene chiamata quando cambia la mappa o la scelta degli slot. Dà la funzione per smettere.
  su(f) { this.#avvisati.add(f); return () => this.#avvisati.delete(f); }

  get marker() { return this.stato.mappa; }
  get inCorso() { return !!this.#presa; }

  // Un marker dove ora si vede il tempo t. Da solo non sposta nulla. Dà il suo indice, o -1 se è troppo vicino a un altro.
  aggiungi(t) {
    const m = [originale(this.marker, t), t, this.#nomeLibero()], i = this.marker.filter((k) => k[1] < t).length;
    const vicino = (k) => k && (Math.abs(k[0] - m[0]) < DISTANZA || Math.abs(k[1] - m[1]) < DISTANZA);
    if (!(t > 0) || vicino([0, 0]) || vicino(this.marker[i - 1]) || vicino(this.marker[i])) return -1;
    this.#applica({ ...this.stato, mappa: this.marker.toSpliced(i, 0, m) }); return i;
  }
  togli(i) { if (this.marker[i]) this.#applica({ ...this.stato, mappa: this.marker.toSpliced(i, 1) }); }
  // Come bach con "marker 1", "marker 2" …: il primo numero libero.
  #nomeLibero() { let n = 1; while (this.marker.some((m) => m[2] === `warp ${n}`)) n++; return `warp ${n}`; }
  rinomina(i, nome) { const m = this.marker[i]; if (m && nome !== m[2]) this.#applica({ ...this.stato, mappa: this.marker.with(i, [m[0], m[1], nome]) }); }
  // Chi impedisce al marker i di tornare al suo tempo originale: l'indice del vicino, o -1 se la strada è libera.
  ostacolo(i) { const o = this.marker[i][0], [min, max] = this.limiti(i); return o < min ? i - 1 : o > max ? i + 1 : -1; }
  ripristina(i) { if (!this.marker[i] || this.ostacolo(i) >= 0) return false; this.sposta(i, this.marker[i][0]); return true; }
  sposta(i, t) { this.inizia(i); this.muovi(t); this.fine(); }

  // Trascinamento: il primo movimento crea il passo di annulla, i seguenti lo aggiornano.
  // solo: si sposta il marker e non le note.
  inizia(i, solo = false) { if (!this.marker[i]) throw Error('no such warp marker'); this.#presa = { i, solo, prima: this.stato, albero: this.#dump(), segno: 0, mosso: false }; }
  muovi(t) {
    const p = this.#presa; if (!p) return NaN;
    const [min, max] = p.solo ? this.#fraVicini(p.i) : this.limiti(p.i); t = Math.min(max, Math.max(min, t));
    if (t === this.marker[p.i][1]) return t;
    const [o, , nome] = p.prima.mappa[p.i], dopo = { ...p.prima, mappa: p.prima.mappa.with(p.i, [p.solo ? originale(p.prima.mappa, t) : o, t, nome]) };
    if (p.solo) {
      // Il roll si riscrive com'era, una volta sola: serve un passo di bach perché annulla riporti il marker.
      if (!p.mosso) { p.segno = this.#manda(p.albero, p.prima, dopo); p.mosso = true; }
      else if (p.segno) this.#storia.set(p.segno, { prima: p.prima, dopo });
      this.#cambia(dopo); return t;
    }
    const albero = trasforma(structuredClone(p.albero), p.prima, dopo);
    if (!p.mosso) { p.segno = this.#manda(albero, p.prima, dopo); p.mosso = true; }
    else {
      this.motore.invia(this.oggetto, 0, 'inhibitundo 1');
      try { this.#scrivi(albero); } finally { this.motore.invia(this.oggetto, 0, 'inhibitundo 0'); }
      if (p.segno) this.#storia.set(p.segno, { prima: p.prima, dopo });
    }
    this.#cambia(dopo); return t;
  }
  fine() { this.#presa = null; }
  interrompi() {
    const p = this.#presa; this.#presa = null; if (!p?.mosso) return;
    if (p.segno) { this.motore.invia(this.oggetto, 0, 'undo'); this.#accorda(); }
    else { this.#scrivi(p.albero); this.#cambia(p.prima); }
  }
  // Fin dove può andare il marker i restando in ordine.
  limiti(i) {
    const [o] = this.marker[i], p = this.marker[i - 1] ?? [0, 0], d = this.marker[i + 1];
    const passo = (a, b) => Math.max(DISTANZA, (b - a) / STRETTA);
    return [p[1] + passo(p[0], o), d ? d[1] - passo(o, d[0]) : Infinity];
  }

  #fraVicini(i) { const p = this.marker[i - 1] ?? [0, 0], d = this.marker[i + 1]; return [p[1] + DISTANZA, d ? d[1] - DISTANZA : Infinity]; }

  // ---- Slot
  slot() { return Object.entries(slotNelTempo(this.#dump())).map(([n, s]) => ({ numero: n, nome: s.nome, segue: segue(this.stato, n, s) })); }
  scegliSlot(n, si) { this.#applica({ ...this.stato, scelte: { ...this.stato.scelte, [n]: si } }); }

  // Gli attacchi mostrati, in ordine e senza ripetizioni.
  attacchi() { return [...new Set(voci(this.#dump()).flatMap((v) => v.filter(eAccordo).map((a) => numero(a[0]))))].sort((a, b) => a - b); }
  // Come attacchi(), più la fine di ogni nota (onset + durata) e i suoi breakpoint (x va da 0 a 1 sulla durata).
  punti() {
    const r = [];
    for (const v of voci(this.#dump())) for (const a of v.filter(eAccordo)) {
      const t = numero(a[0]); r.push(t);
      for (const n of a.filter(Array.isArray)) {
        const durata = numero(n[1]); if (!Number.isFinite(durata)) continue;
        r.push(t + durata);
        for (const b of campo(n, 'breakpoints') ?? []) if (Array.isArray(b)) r.push(t + numero(b[0]) * durata);
      }
    }
    return [...new Set(r.filter(Number.isFinite))].sort((a, b) => a - b);
  }

  // ---- Salvare e riaprire
  testo() { return scriviStato(this.stato); }
  // La mappa salvata accanto a un roll che è già nell'oggetto. Non tocca le note e non crea un passo di annulla.
  riprendi(testo) { this.#presa = null; this.#storia.clear(); this.#cambia(leggiStato(testo)); }
  // Mette nel roll un llll già passato per la mappa, insieme alla mappa. Un solo passo di annulla.
  apri(llll, testo = '') {
    const dopo = leggiStato(testo), prima = this.stato; this.#presa = null;
    this.#prudente(() => { this.#invia(llll); this.#segna(prima, dopo); }); this.#cambia(dopo);
  }
  // Per un roll nuovo arrivato per altra via: la mappa di prima non lo riguarda. Non crea un passo di annulla.
  dimentica() { this.#presa = null; this.#storia.clear(); this.#cambia(VUOTO); }
  // Copia la mappa nei marker di bach, con due nomi: l'etichetta e il tempo originale. Rifarlo sostituisce quelli di prima.
  // Una barra rovesciata nell'etichetta diventa /: con altri segni speciali bach rileggerebbe male il nome.
  esportaMarker() {
    const albero = this.#dump(); let m = albero.find((e) => Array.isArray(e) && e[0] === 'markers');
    if (!m) albero.splice(1, 0, m = ['markers']);
    const altri = m.slice(1).filter((e) => !/^"original [\d.]+"$/.test([].concat(e[1]).at(-1)));
    const nuovi = this.marker.map(([o, t, nome]) => [decimale(t, CIFRE), [...(nome ? [traVirgolette(nome.replaceAll('\\', '/'))] : []), `"original ${Number(o.toFixed(CIFRE))}"`], 'none']);
    m.splice(1, Infinity, ...[...altri, ...nuovi].sort((a, b) => numero(a[0]) - numero(b[0])));
    this.#prudente(() => this.#scrivi(albero));
  }

  // ---- Con bach
  #dump() {
    const r = this.motore.chiedi(this.oggetto, 'dump roll')?.find(([, t]) => t.startsWith('roll')); if (!r) throw Error(this.motore.errore() || 'bach did not send its content');
    return leggi(r[1], barre);
  }
  #invia(testo) { const { esito, errore } = this.motore.invia(this.oggetto, 0, testo); if (esito) throw Error(errore); }
  // Dell'intestazione tornano solo i marker e i gruppi, che bach toglie quando cambia il contenuto.
  #scrivi(albero) { this.#invia(scrivi(albero.filter((e) => !eIntestazione(e) || e[0] === 'markers' || e[0] === 'groups'))); }
  #segna(prima, dopo) { const s = ++segni; if (!this.motore.segnaPasso(this.oggetto, s)) return 0; this.#storia.set(s, { prima, dopo }); return s; }
  #prudente(f) { const o = this.#occupato; this.#occupato = true; try { return f(); } finally { this.#occupato = o; } }
  #manda(albero, prima, dopo) { return this.#prudente(() => { this.#scrivi(albero); return this.#segna(prima, dopo); }); }
  #applica(dopo) { const prima = this.stato; this.#manda(trasforma(this.#dump(), prima, dopo), prima, dopo); this.#cambia(dopo); }
  #cambia(stato) { if (stato === this.stato) return; this.stato = stato; for (const f of this.#avvisati) f(); }
  #accorda() {
    if (this.#occupato || this.#presa) return;
    const fatto = this.#storia.get(this.motore.segno(this.oggetto, false));
    if (fatto) return this.#cambia(fatto.dopo);
    const annullato = this.#storia.get(this.motore.segno(this.oggetto, true));
    if (annullato) this.#cambia(annullato.prima);
  }
}
