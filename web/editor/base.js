// base.js — la base comune dell'editor in stile Dorico per bach.score: annulla, secondo
// filtro, lettura della musica, selezione, cursore di inserimento, tasti e disegno.
// Parla con bach solo a messaggi. Funziona anche in Node, senza riquadro (senza tasti e disegno).
//
//   const base = creaBase({ motore, oggetto, riquadro, ascolto });     // riquadro, ascolto: facoltativi
//
//   base.azione(['sel chord if voice == 1', 'setslot [22 stacc]'])     // un solo Cmd Z, oppure niente
//       -> { ok, errore, avvisi, cambiato }. errore e avvisi in inglese; un errore si vede sullo score,
//          salvo base.azione(m, { muto: true }), per chi lo mostra da sé. Mai undo, redo, play dentro.
//   base.controlla(messaggio)     null, oppure perché non va: i valori che bach accetta in silenzio
//   base.musica()                 [ voce, … ], voce = [ misura, … ], misura = { voce, misura, metro: ['4','4'] (o [['2','2','3'],'8']),
//       durata, info, accordi: [ accordo, … ] }, accordo = { voce, misura, indice, posizione, durata, pausa, grazia,
//       note: [ { cents, nome, mostrato, velocita, legata, slot, llll } ], slot, llll }
//       nome è quello di bach, da usare nei messaggi (Do centrale = C5); mostrato è per la persona (C4).
//       indice (da 1) è quello di «sel chord voce misura indice»: conta anche pause e acciaccature.
//       slot: Map numero -> contenuto (llll già letto, come elenchi di testi); nell'accordo, quelli della prima nota
//       o della pausa. llll: il testo com'è in bach, letto in elenchi, senza leveltype e tupletinfo.
//   base.scelta()                 [ { voce, misura, indice, posizione, durata, pausa, grazia, note: [1, 2], accordo } ]; note da 1
//   base.scegli([ { voce, misura, indice, note } ])     come li dà scelta(); senza note, o con un accordo di musica(), tutto l'accordo
//   base.punto()                  { voce, misura, posizione } o null
//   base.mettiPunto({ voce, misura, posizione })        null lo toglie
//   base.gruppo('5:4')  base.cambiaMetro(misura, '5/8')  base.cambiaChiave(punto, 'F')  base.cambiaArmatura(misura, 'DM')
//       rispondono { ok, errore }. Chi le scrive le registra: base.offri('cambiaMetro', (misura, metro) => …)
//       base.offerto('gruppo') dice se c'è già.
//   base.posto({ voce, misura, posizione })     { x, y0, y1 } in pixel dello score: y0 la riga in alto del rigo, y1 quella in basso
//   base.aggiungiTasto('Shift+M', f)     anche 'Alt+ArrowRight', 'Mod+Z' (Cmd sul Mac, Ctrl altrove), '5', '.'
//       f(evento): false lascia passare il tasto a chi viene dopo e a bach. Vince l'ultimo aggiunto.
//   base.aggiungiDisegno(f)       f(ctx, larghezza, altezza); oppure una parte di livello.js, con giu, muove…
//   base.ridisegna()              ridipinge solo il disegno della pagina
//   base.traduci({ vera, mostrata })     due funzioni da testo «score …» intero a testo: lo score mostrato
//       non è la musica vera (chiavi e armature a metà brano). azione, musica e controllo lavorano su quella vera.
//       Più coppie: mostrata nell'ordine in cui sono state aggiunte, vera al contrario; con { prima: true } va in testa.
//   base.rifinisci(f)             f({ prima, dopo, scelti, messaggi, prova }) dopo i messaggi di ogni azione e prima della
//       consegna, nello stesso passo di annulla: { testo, scelti } al posto di dopo, o null. prova(testo): riletto da bach.
//   base.testo()                  tutto il brano vero, «score …»; base.testo({ mostrato: true }) quello mostrato
//   base.avvisa(testo)            un avviso sullo score, in inglese
//   base.su('punto' | 'acceso' | 'azione', f)
//   base.motore  base.oggetto  base.riquadro  base.ascolto  base.documento  base.pannello  base.legature
//       quelli di cbach.js per questo score (null in Node)
//   base.accendi(si)  base.acceso  base.chiudi()
// traduci, rifinisci, offri, aggiungiTasto, aggiungiDisegno e su restituiscono la funzione per smettere.
// Posizioni e durate sono frazioni [numeratore, denominatore]: vedi raz, testoRaz, piu, meno, per, confronta.
import { leggiBrano, unisci, proteggi, creaAttributi } from '../condividi.js';
import { creaLivello } from '../livello.js';
import { leggi, leggiFermo, scrivi } from '../script/llll.js';
import { aPezzi, musicaAPezzi, ridotto, dividi } from './parziale.js';
import { controlla as filtra, TRASPORTATI } from './filtro.js';

// ---- Frazioni
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
export const riduci = ([a, b]) => { const g = (mcd(a, b) || 1) * (b < 0 ? -1 : 1); return [a / g, b / g]; };
export const raz = (t) => (Array.isArray(t) ? riduci(t) : riduci([...String(t).split('/').map(Number), 1].slice(0, 2)));
export const testoRaz = ([a, b]) => `${a}/${b}`;
export const piu = ([a, b], [c, d]) => riduci([a * d + c * b, b * d]);
export const meno = (x, [c, d]) => piu(x, [-c, d]);
export const per = ([a, b], [c, d]) => riduci([a * c, b * d]);
export const confronta = (x, y) => Math.sign(meno(x, y)[0]);

// ---- Altezze. bach chiama C5 il Do centrale (6000).
const PASSI = { C: 0, D: 200, E: 400, F: 500, G: 700, A: 900, B: 1100 }, ALTERA = { '#': 100, b: -100, x: 200, q: 50, d: -50, '^': 25, v: -25 };
const NOME = /^([A-Ga-g])([#bxqd^v]*)(-?\d+)(?:([+-]\d+(?:\.\d*)?)c|([+-]\d+(?:\/\d+)?)t)?$/;
export function centsDi(nome) {
  const m = NOME.exec(nome); if (!m) return NaN;
  const altera = [...m[2]].reduce((s, c) => s + ALTERA[c], 0), t = m[5] ? raz(m[5]) : [0, 1];
  return Number(m[3]) * 1200 + PASSI[m[1].toUpperCase()] + altera + Number(m[4] ?? 0) + 200 * t[0] / t[1];
}
export const mostrato = (nome) => { const m = NOME.exec(nome); return m ? m[1] + m[2] + (Number(m[3]) - 1) + nome.slice(m[1].length + m[2].length + m[3].length) : nome; };

// ---- Lettura di «score …»
const parola = (e) => Array.isArray(e) && typeof e[0] === 'string';
// Una voce senza misure è «[ 0 ]»: comincia con un testo, ma non è un campo dell'intestazione.
const campo = (e) => parola(e) && /^[a-z]/i.test(e[0]);
const senzaLivelli = (l) => l.filter((e) => !(Array.isArray(e) && /^(leveltype|tupletinfo)$/.test(e[0]))).map((e) => (Array.isArray(e) ? senzaLivelli(e) : e));
const eNota = (e) => parola(e) && e.length > 1 && (/^-?[\d.]/.test(e[0]) || NOME.test(e[0]));
const slotDi = (l) => new Map((l.find((e) => parola(e) && e[0] === 'slots') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => [Number(n), c]));
// Come leggiMusica, per chi legge soltanto: lo stesso testo si legge una volta sola, e l'elenco è di tutti.
const pronte = new Map();
export function leggiMusicaFermo(corpo) {
  let m = pronte.get(corpo);
  if (!m) { m = leggiMusica(corpo); if (pronte.size > 2) pronte.delete(pronte.keys().next().value); pronte.set(corpo, m); }
  return m;
}
export function leggiMusica(corpo) {   // il testo, o già l'llll
  const voci = senzaLivelli(typeof corpo === 'string' ? leggi(corpo) : corpo).slice(1).filter(Array.isArray).filter((v) => !campo(v));
  return voci.map((v, iv) => v.filter(Array.isArray).map((m, im) => {
    const info = m[0], [num, den] = info[0], accordi = []; let t = [0, 1];
    const giu = (l, grazia) => {
      grazia ||= l[0] === 'g';
      for (const e of l) if (Array.isArray(e)) {
        if (!parola(e) || e[0] === 'g') { giu(e, grazia); continue; }
        if (!/^-?\d/.test(e[0])) continue;   // altre note di bach sul ritmo: non sono accordi
        const pausa = e[0][0] === '-', durata = raz(e[0].replace('-', ''));
        const note = e.slice(1).filter(eNota).map((n) => ({ cents: NOME.test(n[0]) ? centsDi(n[0]) : Number(n[0]), nome: n[0], mostrato: mostrato(n[0]), velocita: Number(n[1]), legata: n[2] === '1', slot: slotDi(n), llll: n }));
        accordi.push({ voce: iv + 1, misura: im + 1, indice: accordi.length + 1, posizione: t, durata, pausa, grazia, note, slot: note.length ? note[0].slot : slotDi(e), llll: e });
        if (!grazia) t = piu(t, durata);
      }
    };
    giu(m.slice(1), false);
    return { voce: iv + 1, misura: im + 1, metro: info[0], durata: raz([Array.isArray(num) ? num.reduce((a, x) => a + Number(x), 0) : Number(num), Number(den)]), info, accordi };
  }));
}

const VIETATI = /^(undo|redo|droplastundo|inhibitundo|play|stop|pause|read|write|writetxt)$/;
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

// Le misure diverse fra due testi «score …», o null se il resto del brano è cambiato.
function pezzi(t, da, a) {   // i blocchi [ … ] di primo livello fra da e a
  const l = []; let p = 0, i0 = 0;
  for (let i = da; i < a; i++) { const c = t.charCodeAt(i);
    if (c === 92) i++; else if (c === 34 && /[\s[]/.test(t[i - 1])) { for (i++; i < a && t[i] !== '"'; i++) if (t[i] === '\\') i++; }
    else if (c === 91) { if (!p++) i0 = i; } else if (c === 93 && !--p) l.push([i0, i + 1]); }
  return l;
}
const doveSono = (l) => l.map((x) => x.match(/^\[ (\d+ \d+)/)[1]).join(' ');
export function misureCambiate(prima, dopo, massimo = 120) {
  const leggo = (t) => { const l = pezzi(t, 0, t.length), k = l.findLastIndex(([a, b]) => /^\[\s*[a-z]/i.test(t.slice(a, a + 20))) + 1; return { t, voci: l.slice(k), testa: t.slice(0, l[k]?.[0] ?? 0) }; };
  const piano = (t) => t.replace(/\s+/g, ' ').trim(), A = leggo(prima), B = leggo(dopo), out = [];
  if (A.voci.length !== B.voci.length || piano(A.testa) !== piano(B.testa)) return null;
  for (let v = 0; v < A.voci.length; v++) {
    const [a0, a1] = A.voci[v], [b0, b1] = B.voci[v]; if (a1 - a0 === b1 - b0 && prima.slice(a0, a1) === dopo.slice(b0, b1)) continue;
    const ma = pezzi(prima, a0 + 1, a1 - 1), mb = pezzi(dopo, b0 + 1, b1 - 1); if (ma.length !== mb.length) return null;
    for (let m = 0; m < ma.length; m++) {
      const x = piano(prima.slice(...ma[m])), y = piano(dopo.slice(...mb[m])); if (x === y) continue;
      const ix = pezzi(x, 1, x.length - 1)[0], iy = pezzi(y, 1, y.length - 1)[0]; if (!ix || !iy || x.slice(...ix) !== y.slice(...iy)) return null;   // metro, tempi, stanghetta
      out.push(`[ ${v + 1} ${m + 1} ${y} ]`); if (out.length > massimo) return null;
    }
  }
  return out;
}

export function creaBase({ motore, oggetto, riquadro = null, ascolto = null, documento = null, pannello = null, legature = null }) {
  const coppie = [], ascoltatori = new Map(), offerte = new Map(), tasti = [], via = [], rifiniture = [];
  const chiama = (cosa, ...a) => { for (const f of [...ascoltatori.get(cosa) ?? []]) f(...a); };
  const su = (cosa, f) => { if (!ascoltatori.has(cosa)) ascoltatori.set(cosa, new Set()); ascoltatori.get(cosa).add(f); return () => ascoltatori.get(cosa).delete(f); };
  let copia = 0, banco = 0, acceso = false, cursore = null;

  // ---- Leggere
  const chiedi = (o, m) => (motore.chiedi(o, m) ?? []).map(([, t]) => t);
  // Con un attributo diverso per il tempo di una lettura.
  function con(o, attributi, f) {
    const prima = Object.keys(attributi).map((n) => [n, motore.leggi(o, n)]).filter(([n, v]) => v !== String(attributi[n]));
    for (const [n] of prima) motore.cambia(o, n, String(attributi[n]));
    try { return f(); } finally { for (const [n, v] of prima) motore.cambia(o, n, v); }
  }
  // Grafie: 1 lascia i nomi scritti dalla persona e dà i cents delle altre note; 2 dà sempre il nome disegnato.
  // Finché il brano è lo stesso (motore.brano) non si rilegge: un disegno lo chiede molte volte.
  const letti = new Map(), nominati = new Map();
  const crudo = (o, grafie = 1) => {
    const prima = letti.get(`${o} ${grafie}`); if (prima && prima.brano === motore.brano?.(o)) return prima.testo;
    const t = con(o, { outputpitchesgathered: grafie }, () => unisci(leggiBrano(motore, o)));
    if (motore.brano) letti.set(`${o} ${grafie}`, { brano: motore.brano(o), testo: t });
    // Lo stesso brano con tutti i nomi: chi traduce il testo (chiavi.js) lo trova qui, senza ricaricarlo in un altro score.
    if (grafie === 1 && coppie.length) { nominati.delete(t); nominati.set(t, crudo(o, 2)); if (nominati.size > 12) nominati.delete(nominati.keys().next().value); }
    return t;
  };
  const nomiRidotti = (t, scelte, piccolo) => { const n = nominati.get(t) ?? coppie.find((c) => c.nomi)?.nomi(t); if (n) { nominati.delete(piccolo); nominati.set(piccolo, ridotto(dividi(n), scelte)); if (nominati.size > 12) nominati.delete(nominati.keys().next().value); } };
  // Un ricordo per grafia: i due testi (con e senza tutti i nomi) si alternano.
  const veraUna = (t) => coppie.reduceRight((x, c) => c.vera(x), t), vere = [0, 1, 2].map(() => aPezzi(veraUna, nomiRidotti)), mostraP = aPezzi((t) => coppie.reduce((x, c) => c.mostrata(x), t), nomiRidotti);
  let quante = 0; const fresche = () => { if (quante !== coppie.length) { quante = coppie.length; for (const f of [...vere, mostraP]) f.scorda(); } };
  const vera = (t, grafie = 0) => { fresche(); return coppie.length ? vere[grafie](t) : t; }, mostra = (t) => { fresche(); return coppie.length ? mostraP(t) : t; };
  const veri = new Map();
  const veroDi = (grafie) => {
    const chiave = `${motore.brano?.(oggetto)} ${coppie.length}`, prima = veri.get(grafie); if (motore.brano && prima?.chiave === chiave) return prima.testo;
    const t = vera(crudo(oggetto, grafie), grafie); veri.set(grafie, { chiave: `${motore.brano?.(oggetto)} ${coppie.length}`, testo: t }); return t;
  };
  const testo = ({ mostrato: m = false, nomi = false } = {}) => (m ? crudo(oggetto) : veroDi(nomi ? 2 : 1));   // nomi: un nome per ogni nota
  const corpoDi = (t) => { const l = leggi(t), i = l.findLastIndex(campo); return ['score', ...l.slice(i + 1)]; };
  let letta = { t: null, nomi: null, musica: null };
  function musica() {
    const t = testo(), nomi = veroDi(2); if (t === letta.t && nomi === letta.nomi) return letta.musica;
    const m = globalThis.INTERA ? leggiMusica(corpoDi(t)) : musicaAPezzi(leggiMusica, t, `m${oggetto}`), n = globalThis.INTERA ? leggiMusica(corpoDi(nomi)) : musicaAPezzi(leggiMusica, nomi, `n${oggetto}`);
    m.forEach((v, i) => v.forEach((x, j) => x.accordi.forEach((a, k) => a.note.forEach((y, q) => { const z = n[i]?.[j]?.accordi[k]?.note[q]; if (z) { y.nome = z.nome; y.mostrato = z.mostrato; } }))));
    letta = { t, nomi, musica: m }; return m;
  }

  // ---- Selezione, come indirizzi [voce misura indice nota]; una pausa non ha la nota.
  function indirizzi(o) {
    return con(o, { playoutfullpath: 1, playtiedelementsseparately: 1 }, () => {
      const accordi = [], marker = []; let n = 0;
      for (const r of chiedi(o, 'dumpselection')) {
        const l = leggi(r);
        if (l[0] === 'marker') { marker.push(++n); continue; }
        let a = l[1]; while (Array.isArray(a?.[0])) a = a[0];
        if (Array.isArray(a) && a.length >= 3) accordi.push(a.map(Number));
      }
      return { accordi, marker: marker.length ? nomiMarker(o) : [] };
    });
  }
  // Per i marker bach dà nome e posto: si ritrovano con quelli.
  const nomiMarker = (o) => chiedi(o, 'dumpselection').map((r) => leggi(r)).filter((l) => l[0] === 'marker').map((l) => scrivi(l.slice(1, 3)));
  const elencoMarker = (o) => (leggi(chiedi(o, 'dump header')[0] ?? '').find((e) => parola(e) && e[0] === 'markers') ?? []).slice(1).map((m) => scrivi([m[1], m[0]]));
  function rimetti(o, { accordi, marker }) {
    motore.invia(o, 0, 'unsel all');
    for (const a of accordi) motore.invia(o, 0, `sel ${a.length > 3 ? 'note' : 'chord'} ${a.join(' ')}`);
    if (marker.length) elencoMarker(o).forEach((m, i) => { if (marker.includes(m)) motore.invia(o, 0, `sel marker ${i + 1}`); });
    motore.avanza(0);
  }
  function scelta() {
    const m = musica(), trovati = new Map();
    for (const [v, b, i, n] of indirizzi(oggetto).accordi) {
      const accordo = m[v - 1]?.[b - 1]?.accordi[i - 1]; if (!accordo) continue;
      const k = `${v} ${b} ${i}`; if (!trovati.has(k)) trovati.set(k, { voce: v, misura: b, indice: i, posizione: accordo.posizione, durata: accordo.durata, pausa: accordo.pausa, grazia: accordo.grazia, note: [], accordo });
      if (n) trovati.get(k).note.push(n);
    }
    return [...trovati.values()].sort((a, b) => a.voce - b.voce || a.misura - b.misura || a.indice - b.indice);
  }
  const scegli = (l) => rimetti(oggetto, { marker: [], accordi: l.flatMap((a) => (Number.isInteger(a.note?.[0]) ? a.note.map((n) => [a.voce, a.misura, a.indice, n]) : [[a.voce, a.misura, a.indice]])) });

  // ---- Vista: «score …», e il suo annulla, riportano bach all'inizio del brano.
  // Dove cominciano le misure della prima voce che ne ha, e quale voce è.
  function misurePx() {
    const voci = leggiFermo(chiedi(oggetto, 'dumpmeasurepixelpos')[0] ?? '').slice(1), v = voci.findIndex((m) => Array.isArray(m) && Array.isArray(m[0]));
    return { voce: v + 1, x: v < 0 ? [] : voci[v].map((m) => Number(m[0][0])) };
  }
  function posto({ voce, misura, posizione }) {
    const p = raz(posizione), m = leggiFermo(chiedi(oggetto, 'dumpmeasurepixelpos')[0] ?? '')[voce]?.[misura - 1]; if (!m) return null;
    // Allo zero bach dà la stanghetta: la prima nota sta appena dopo.
    const x = Number(leggi(chiedi(oggetto, `timetopixel [${voce} ${misura} ${p[0] ? testoRaz(p) : '1/100000'}]`)[0] ?? '').at(-1));
    return Number.isFinite(x) ? { x, y0: Number(m[1][0]), y1: Number(m[1][1]) } : null;
  }
  const bordi = () => leggi(chiedi(oggetto, 'getdomainpixels')[0] ?? '').slice(1).map(Number);
  function vista() {
    const { x } = misurePx(), [a, b] = bordi(); if (!x.length || !(b > a)) return () => {};
    const i = Math.max(0, x.findLastIndex((q) => q <= a + .5)), dove = (x[i] - a) / (b - a);
    return () => { const ora = misurePx(), n = Math.min(i + 1, ora.x.length); if (n) motore.invia(oggetto, 0, `inscreenpos ${dove.toFixed(6)} [${ora.voce} ${n} 0]`); motore.avanza(0); };
  }

  // ---- Azione: si prepara su uno score nascosto e si consegna con un solo messaggio.
  // inCopia: il brano che lo score nascosto ha già, quando è lo stesso di quello vero: allora non si ricarica.
  let cambiati = null, dati = new Set(), inCopia = null;
  function nascosto() { const x = motore.crea('score'); motore.misura(x, 900, 400, 1); motore.cambia(x, 'maxundosteps', '3'); return x; }
  // «prova» delle rifiniture ha uno score suo: ci passano anche brani di una misura, e la copia perderebbe il suo.
  let usato = false;
  function provando(t) {
    banco ||= nascosto(); for (const n of dati) { const v = motore.leggi(copia, n); if (v !== motore.leggi(banco, n)) motore.cambia(banco, n, v); }
    const x = usato && riscrivi(banco, crudo(banco), t) ? { errore: '' } : manda(banco, t); usato = true; if (x.errore) throw new Error(x.errore); return crudo(banco);
  }
  // Lo stesso testo, anche se riscritto con altri spazi (chi traduce fra vero e mostrato lo ricompone).
  const stesso = (a, b) => a === b || (Math.abs(a.length - b.length) < 5000 && a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim());
  function prepara() {
    copia ||= nascosto(); cambiati ??= creaAttributi(motore, 'score');
    const ora = cambiati(oggetto); for (const n of Object.keys(ora)) dati.add(n);
    for (const n of dati) { const v = motore.leggi(oggetto, n); if (v !== motore.leggi(copia, n)) { motore.cambia(copia, n, v); inCopia = null; } }
  }
  // Porta x da «prima» a «dopo» cambiando solo le misure diverse; false se non si può.
  function riscrivi(x, prima, dopo) {
    if (globalThis.INTERA || !prima) return false;
    // Lo spazio fra i righi, che spazio.js ritocca dopo una modifica, è un attributo: non serve ricaricare il brano.
    const SP = /\[ voicespacing [^\]]*\]/, qui = SP.exec(prima)?.[0], la = SP.exec(dopo)?.[0];
    if (qui && la && qui !== la && x !== oggetto) { motore.cambia(x, 'voicespacing', la.slice(15, -1).trim()); prima = prima.replace(qui, la); }
    const l = misureCambiate(proteggi(prima), proteggi(dopo)); if (!l) return false;
    return !l.length || motore.misure(x, l.join(' '), doveSono(l)) === l.length;
  }
  // Un messaggio, con ciò che bach ne dice.
  function manda(o, m) {
    const avvisi = [], errori = [], smetti = motore.su('console', (x, livello, t) => { if (x === o || !x) { if (livello === 2) errori.push(t); else if (livello) avvisi.push(t); } });
    try { const r = motore.invia(o, 0, m); motore.avanza(0); motore.disegna(o); return { errore: r.esito ? r.errore || errori[0] || 'bach refused the message' : errori[0] ?? '', avvisi }; } finally { smetti(); }
  }
  // Le articolazioni che il brano definisce da sé («articulationinfo») sono buone anche loro.
  function controlla(m) {
    const no = filtra(m); if (!no?.startsWith('unknown articulation')) return no;
    const info = leggi(chiedi(oggetto, 'dump header')[0] ?? '').find((e) => parola(e) && e[0] === 'articulationinfo') ?? [];
    return filtra(m, new Set(info.flat(9)));
  }
  let nomiAttributi = null;
  function vieta(m) {
    const capo = /^\s*([^\s[\]]+)/.exec(m)?.[1] ?? '';
    if (VIETATI.test(capo)) return `“${capo}” cannot be part of an editor action`;
    nomiAttributi ??= new Set(motore.attributi(oggetto).map((a) => a.nome));
    if (nomiAttributi.has(capo) && !TRASPORTATI.has(capo)) return `“${capo}” is a setting that bach does not undo: it cannot be part of an editor action`;
    return controlla(m);
  }
  // I messaggi semplici vanno dritti allo score vero. Se poi una rifinitura ha da dire, o lo score mostrato
  // non è la traduzione di quello vero, si annulla e si passa dalla strada di sempre (null).
  const piano = (t) => t.replace(/\s+/g, ' ').trim();
  // Le chiavi a metà brano riscrivono un'altezza in cents con il nome che bach le dà: è la stessa nota.
  const pari = (x, y) => { if (x === y) return true; const z = piano(crudo(oggetto, 2)).split(' '), a = x.split(' '), b = y.split(' '); return a.length === b.length && b.length === z.length && a.every((p, i) => p === b[i] || p === z[i]); };
  function diretta(elenco, esito) {
    const [m] = elenco; if (!/^\s*(cents|velocity)\s*(=\s*-?|=\s*\1\s*[+-]\s*|[+-]\s*)[\d.]+\s*$|^\s*setslot\s*\[\s*2[0-4]\s[^[\]]*\]\s*$/.test(m)) return null;
    const prima = testo(), scelti = indirizzi(oggetto); if (!scelti.accordi.length || scelti.accordi.length > 40 || scelti.marker.length) return null;
    const dv = dividi(prima), dm = dividi(crudo(oggetto));
    if (/^\s*cents/.test(m)) for (const [v, b] of scelti.accordi) if (piano(dv.voci[v - 1]?.misure[b - 1] ?? 'a') !== piano(dm.voci[v - 1]?.misure[b - 1] ?? 'b')) return null;   // altezze spostate da una chiave
    ascolto?.ferma(oggetto); const inizio = crudo(oggetto), r = manda(oggetto, m); if (r.errore) return esito(r.errore, r.avvisi);
    const ora = crudo(oggetto), torna = () => { motore.segui(oggetto, 'undo', () => manda(oggetto, 'undo')); rimetti(oggetto, scelti); return null; };
    if (ora === inizio) return esito('', r.avvisi, false);
    const dopo = testo(), nuovi = indirizzi(oggetto);
    if (!pari(piano(mostra(dopo)), piano(ora))) return torna();
    for (const f of rifiniture) { const r = f({ prima, dopo, scelti: nuovi, messaggi: elenco, prova: provando }); if (r && !(piano(r.testo) === piano(dopo) && JSON.stringify(r.scelti.accordi) === JSON.stringify(nuovi.accordi))) { return torna(); } }
    chiama('azione', elenco, true); return esito('', r.avvisi, true);
  }
  // gia: { testo, scelti } di un brano intero che bach ha già riscritto altrove (la musica vera di chiavi.js): si consegna così com'è.
  function azione(messaggi, { muto = false, gia = null } = {}) {
    const esito = (errore, avvisi = [], cambiato = false) => { if (errore && !muto) avvisa(errore); return { ok: !errore, errore, avvisi, cambiato }; };
    const elenco = [messaggi].flat(Infinity).filter(Boolean).map(String), avvisi = [];
    if (!elenco.length) return esito('nothing to do');
    if (motore.occupato(oggetto)) return esito('finish the mouse gesture first');
    try {
      if (!gia) for (const m of elenco) { const no = vieta(m); if (no) return esito(no); }
      if (!gia && !globalThis.INTERA && elenco.length === 1) { const r = diretta(elenco, esito); if (r) return r; }
      const nuova = !copia; prepara();
      const prima = testo(), scelti = indirizzi(oggetto);
      if (!gia && inCopia !== prima) { const carica = (!nuova && riscrivi(copia, crudo(copia), prima)) ? { errore: '' } : manda(copia, proteggi(prima)); if (carica.errore) { inCopia = null; return esito(`the hidden copy could not be prepared: ${carica.errore}`); } }
      inCopia = null; if (!gia) rimetti(copia, scelti);
      const inizio = gia ? prima : crudo(copia);
      if (!gia) for (const m of elenco) { const r = manda(copia, m); avvisi.push(...r.avvisi); if (r.errore) return esito(r.errore, avvisi); }
      let dopo = gia ? gia.testo : crudo(copia), nuovi = gia ? gia.scelti : indirizzi(copia);
      for (const f of rifiniture) { const r = f({ prima, dopo, scelti: nuovi, messaggi: elenco, prova: provando }); if (r) { dopo = r.testo; nuovi = r.scelti; } }
      const cambiato = dopo !== inizio;
      if (cambiato) {
        const consegna = proteggi(mostra(dopo)), torna = vista();
        ascolto?.ferma(oggetto);
        const parti = globalThis.INTERA ? null : misureCambiate(proteggi(crudo(oggetto)), consegna);
        const r = parti?.length && motore.misure(oggetto, parti.join(' '), doveSono(parti)) === parti.length ? { errore: '', avvisi: [], parte: true } : manda(oggetto, consegna);
        if (r.errore) { if (testo() !== prima) motore.invia(oggetto, 0, 'undo'); torna(); rimetti(oggetto, scelti); return esito(r.errore, avvisi); }
        if (!r.parte) torna();
      }
      rimetti(oggetto, nuovi); if (cambiato && banco && stesso(testo(), crudo(banco))) [copia, banco] = [banco, copia]; if (!(gia && cambiato) && stesso(testo(), crudo(copia))) inCopia = testo();
      chiama('azione', elenco, cambiato);
      return esito('', avvisi, cambiato);
    } catch (e) { return esito(e.message, avvisi); }
  }
  // Annulla e ripeti di bach, senza perdere il punto della pagina e la selezione.
  function annulla(ripeti = false) {
    if (motore.occupato(oggetto)) return { ok: false, errore: 'finish the mouse gesture first' };
    ascolto?.ferma(oggetto);
    const torna = vista(), scelti = indirizzi(oggetto), q = ripeti ? 'redo' : 'undo', r = motore.segui(oggetto, q, () => manda(oggetto, q)), m = musica();
    torna(); rimetti(oggetto, { marker: scelti.marker, accordi: scelti.accordi.filter(([v, b, i, n]) => { const a = m[v - 1]?.[b - 1]?.accordi[i - 1]; return a && (!n || a.note[n - 1]); }) });
    chiama('azione', [ripeti ? 'redo' : 'undo'], true); return { ok: !r.errore, errore: r.errore };
  }

  // ---- Punto, e ciò che scrivono gli altri fili
  function mettiPunto(p) {
    cursore = p ? { ...p, voce: Number(p.voce), misura: Number(p.misura), posizione: raz(p.posizione) } : null;
    chiama('punto', cursore); ridisegna(); return cursore;
  }
  function rifinisci(f) { rifiniture.push(f); return () => { const i = rifiniture.indexOf(f); if (i >= 0) rifiniture.splice(i, 1); }; }
  function offri(nome, f) { offerte.set(nome, f); return () => { if (offerte.get(nome) === f) offerte.delete(nome); }; }
  const offerta = (nome) => (...a) => {
    const f = offerte.get(nome); if (f) return f(...a);
    const errore = `${nome} is not available: its editor part is not loaded`; avvisa(errore); return { ok: false, errore };
  };

  // ---- Tasti, disegno, avvisi: solo con un riquadro, e solo a editor acceso
  const livello = riquadro ? (riquadro.livello ??= creaLivello(riquadro)) : null;
  const ridisegna = () => livello?.chiedi();
  function combinazione(t) {
    const p = t === '+' ? ['+'] : t.split(/\+(?=.)/), tasto = p.pop(), m = new Set(p.map((x) => x.toLowerCase()));
    return { tasto: tasto.length === 1 ? tasto.toLowerCase() : tasto, shift: m.has('shift'), alt: m.has('alt'), mod: m.has('mod') };
  }
  // Con Alt o Maiusc il segno cambia: per lettere e cifre conta anche il posto sulla tastiera.
  const uguale = (c, e) => c.shift === e.shiftKey && c.alt === e.altKey && c.mod === (MAC ? e.metaKey : e.ctrlKey) && !(MAC ? e.ctrlKey : e.metaKey)
    && (e.key.toLowerCase() === c.tasto.toLowerCase() || (c.tasto === ',' && e.code === 'Comma') || (/^[a-z]$/.test(c.tasto) && (e.altKey || !/^[a-z]$/i.test(e.key)) && e.code === `Key${c.tasto.toUpperCase()}`) || (/^\d$/.test(c.tasto) && e.code === `Digit${c.tasto}`));
  function aggiungiTasto(tasto, f) {
    const t = { c: combinazione(tasto), f }; tasti.push(t);
    return () => { const i = tasti.indexOf(t); if (i >= 0) tasti.splice(i, 1); };
  }
  function aggiungiDisegno(parte) {
    if (!livello) return () => {};
    const p = typeof parte === 'function' ? { disegna: parte } : parte;
    // Il livello chiama ogni funzione per nome: da spento è come se non ci fossero.
    const solo = Object.fromEntries(['disegna', 'giu', 'trascina', 'su', 'muove', 'doppio', 'prima', 'tasto'].filter((n) => p[n]).map((n) => [n, (...a) => (acceso ? p[n](...a) : undefined)]));
    const togli = livello.aggiungi(solo); via.push(togli); return togli;
  }
  aggiungiDisegno({ prima(e) { for (let i = tasti.length - 1; i >= 0; i--) if (tasti[i] && uguale(tasti[i].c, e) && tasti[i].f(e) !== false) return true; return false; } });
  aggiungiTasto('Mod+Z', () => { annulla(); }); aggiungiTasto('Mod+Shift+Z', () => { annulla(true); });

  let cartello = null, scade = 0, lucchetti = null;
  function avvisa(t) {
    if (!riquadro) return;
    if (!cartello) {
      cartello = Object.assign(document.createElement('div'), { className: 'editor-avviso' }); cartello.setAttribute('role', 'alert');
      cartello.style.cssText = 'position:absolute;left:8px;bottom:8px;max-width:80%;z-index:6;padding:3px 8px;font:12px/1.4 Arial,Helvetica,sans-serif;color:#8a1010;background:#fff4f2;border:1px solid #d9a29b;pointer-events:none';
      riquadro.tela.parentElement.append(cartello);
    }
    cartello.textContent = t; cartello.hidden = false;
    // In fondo alla parte che si vede, anche quando lo score scorre dentro il suo riquadro.
    const casa = riquadro.tela.parentElement, f = casa.closest('.finestra');
    cartello.style.bottom = `${8 + (f ? Math.max(0, casa.getBoundingClientRect().bottom - f.getBoundingClientRect().bottom) : 0)}px`; clearTimeout(scade); scade = setTimeout(() => { cartello.hidden = true; }, 6000);
  }

  function accendi(si = true) {
    if (!!si === acceso) return acceso;
    acceso = !!si; if (!acceso && cartello) cartello.hidden = true;
    // Il lucchetto rosso di bach sulle battute bloccate non c'è in Dorico: con l'editor acceso non si disegna.
    if (acceso) { lucchetti = motore.leggi(oggetto, 'showrhythmictreelocks') ?? '1'; motore.cambia(oggetto, 'showrhythmictreelocks', '0'); }
    else if (lucchetti !== null) motore.cambia(oggetto, 'showrhythmictreelocks', lucchetti);
    chiama('acceso', acceso); ridisegna(); return acceso;
  }
  return {
    motore, oggetto, riquadro, ascolto, documento, pannello, legature,
    azione, riscrivi, annulla, controlla, musica, testo, scelta, scegli, punto: () => cursore, mettiPunto, posto,
    offri, offerto: (nome) => offerte.has(nome), gruppo: offerta('gruppo'), cambiaMetro: offerta('cambiaMetro'), cambiaChiave: offerta('cambiaChiave'), cambiaArmatura: offerta('cambiaArmatura'),
    aggiungiTasto, aggiungiDisegno, rifinisci, ridisegna, avvisa, su, accendi,
    crudo, inPari: () => (inCopia !== null && inCopia === testo() ? copia : 0),   // lo score nascosto, se ha lo stesso brano: per leggere soltanto
    conNomi: (t) => nominati.get(t) ?? null,
    traduci(c, { prima = false } = {}) { if (prima) coppie.unshift(c); else coppie.push(c); return () => { const i = coppie.indexOf(c); if (i >= 0) coppie.splice(i, 1); }; },
    get acceso() { return acceso; },
    chiudi() { accendi(false); via.forEach((f) => f()); clearTimeout(scade); cartello?.remove(); for (const x of [copia, banco]) if (x) motore.distruggi(x); copia = banco = 0; },
  };
}
