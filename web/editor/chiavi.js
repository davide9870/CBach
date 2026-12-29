// chiavi.js — cambi di chiave a metà brano in bach.score, che di suo ha una chiave sola per voce.
// Il dato è un marker di bach; come si passa dalla musica vera a quella sul rigo è in mostrato.js.
// Tutto ciò che c'è qui lavora solo se il brano ha un cambio, anche a editor spento: senza le chiavi
// disegnate le note spostate non si potrebbero leggere.
//
//   base.cambiaChiave({ voce, misura, posizione }, 'F')    -> { ok, errore }; null toglie il cambio che sta lì
//       Lo stesso con un messaggio di bach: addmarker [voce misura posizione] clef-F
//   base.chiavi    ciò che serve alle altre parti:
//     cambi()               [ { v, m, t, p, chiave, base } ]
//     alPunto(v, m, t)      la chiave che vale lì; anche base.chiaveA({ voce, misura, posizione })
//     fineChiave(voce)      la x dove finisce la chiave a inizio rigo, null se la scrive bach
//     inizioRigo({ y0, sp })  la x dove comincia il rigo, dopo i nomi degli strumenti e la graffa
//     larghezza(cambio)     quanto è larga la chiave disegnata, in punti
//     perNota               funzioni (nome, { voce, misura, posizione }) → nome, applicate prima dei gradi:
//                           chi cambia altro nello score mostrato (le armature) aggiunge qui la sua
//     attivi                funzioni () → vero se lo score mostrato non è la musica vera per un altro motivo
//     xml                   funzioni testo → testo, per chi aggiunge altro al MusicXML
//     daCorreggere          funzioni () → vero se il MusicXML va corretto anche quando lo score mostrato è quello vero
//     nomeVero(v, m, a, k)  il nome vero della nota k dell'accordo a
//     sottoOttava(x0, y0, x1, y1, soloCifra)   vero se lì c'è un segno di ottava: la griglia lascia il posto
//     scelta()              la chiave scelta con un clic, { voce, misura, posizione, chiave }, o null
//   base.ottava('8va')      mette 8va, 8vb o 15ma sulle note scelte, dalla prima all'ultima di ogni voce; null lo toglie.
//       Le note restano dove sono sul rigo e cambia il suono. Il dato: marker clef-8va … clef-loco (mostrato.js)
//   base.ottavaA(punto)     di quanti gradi suona spostata una nota scritta lì (7, -7, 14 o 0)
//   Una chiave disegnata si sceglie con un clic, si trascina su un'altra nota o pausa dello stesso rigo e si
//   toglie con Backspace; ogni volta un solo annulla. Esc lascia tutto com'era.
import { dividi } from './parziale.js';
import { CHIAVI, OTTAVE, accordi, cambi as leggiCambi, chiaviIniziali, conCambio, centsDi, conChiavi, conOttava, conOttaveXml, decorrenze, leggi, mettiCambio, mettiOttava, mostrata, nomina, ottave as leggiOttave, righi, scarto, segniMancanti, spostaNome, vera } from './mostrato.js';
import { completaXml, daCompletare } from './esporta-editor.js';
import { creaAttributi, leggiBrano, proteggi, unisci } from '../condividi.js';
import { completa, leggiNote } from '../ascolto/note.js';
import { testoRaz, raz, mostrato as nomeMostrato } from './base.js';
import { esporta } from '../esporta.js';
import { scriviLlll, testoLlll } from '../llll.js';
import { musicxml as conArchi } from '../legature-pagina.js';
import { creaLegature } from '../script/legature.js';
import { attaccaBach } from './chiavi-bach.js';
import { attaccaImmagine } from './immagine.js';
import { ingombri as archi } from '../legature.js';
import { leggiFermo } from '../script/llll.js';

// ---- Tasti e misure
// I tasti che cambiano l'altezza delle note scelte: dopo un cambio li esegue bach sulla musica vera.
const ALTEZZE = (e, cmd, ctrl) => !e.altKey && ((/^Arrow(Up|Down)$/.test(e.key) && !cmd && !ctrl) || (/^[a-g]$/i.test(e.key) && ctrl && !cmd && !e.shiftKey) || (/^r$/i.test(e.key) && cmd && !ctrl));
const PICCOLA = .75;         // una chiave a metà rigo, rispetto a quella iniziale
const MARGINE = .5;          // fra la chiave e ciò che la segue, in spazi del rigo
const SPAZI = 12;            // spazi fissi che aprono il posto davanti alla nota
const DISEGNO = { lyricsaffectspacing: '3', lyricsalignment: '3', showlyricswordextensions: '0', legend: '0', showmarkers: '0' };
// Le alterazioni di Bravura, dai cents: [segno, distanza fra l'origine e il bordo destro, in spazi], misurate sul disegno di bach.
const SEGNI = { '-200': [0xE264, 1.55], '-175': [0xE278, 1.61], '-150': [0xE281, 1.61], '-125': [0xE271, .907], '-100': [0xE260, .825], '-75': [0xE270, .675], '-50': [0xE280, .85], '-25': [0xE273, .845], 0: [0xE261, .675], 25: [0xE272, .825], 50: [0xE282, .717], 75: [0xE275, .8], 100: [0xE262, .989], 125: [0xE274, 1.043], 150: [0xE283, 1.198], 175: [0xE277, .958], 200: [0xE263, 1.127] };
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? ''), SHIFT = 1, CMD = 2, CTRL = 4;
const CODICI = { ArrowUp: 0x110000, ArrowDown: 0x110001 };
let appunti = null;          // che cosa ha copiato l'ultimo Cmd C: 'misure' o 'altro'; gli appunti di bach sono uno solo per tutti

export function attacca(base) {
  const { motore, oggetto: o, riquadro, ascolto } = base, via = [], fine = new AbortController();
  const chiedi = (m, x = o) => motore.chiedi(x, m)?.[0]?.[1] ?? '';
  const manda = (x, m) => { const r = motore.invia(x, 0, m); if (r.esito) throw new Error(r.errore || 'bach refused the message'); };

  // ---- Lo score nascosto: ci si porta la musica vera, per suonarla, esportarla e farci lavorare bach
  const attributi = creaAttributi(motore, 'score'), portati = new Set(); let nascosto = 0, contenuto = '', nomi = 0, inNomi = '';
  function copiaAttributi(x) {
    for (const n of Object.keys(attributi(o))) portati.add(n);
    for (const n of portati) { const v = motore.leggi(o, n); if (v !== motore.leggi(x, n)) motore.cambia(x, n, v); }
  }
  const coppia = [];
  function copia() { const x = motore.crea('score'); motore.misura(x, 900, 400, 1); motore.cambia(x, 'maxundosteps', '3'); return x; }
  function musicaVera() {
    nascosto ||= copia(); const testo = base.testo();
    if (testo !== contenuto) { copiaAttributi(nascosto); const c = contenuto; contenuto = ''; if (!base.riscrivi(nascosto, c, testo)) manda(nascosto, proteggi(testo)); motore.avanza(0); contenuto = testo; } else copiaAttributi(nascosto);
    return nascosto;
  }
  // Dopo aver consegnato la musica della copia nascosta: se lo score ha tenuto le stesse altezze e gli stessi nomi
  // la copia è già in pari e non si ricarica. Con un'armatura un nome può cambiare: allora si ricarica.
  function consegnata(dato) {
    const t = base.testo(), scritti = (x) => [...accordi(leggi(x))].map((a) => a.note.map((n) => n[0]).join('+')).join(' '), nomi = (x) => scritti(conNomi(x));
    contenuto = nomi(dato) === scritti(base.testo({ nomi: true })) ? t : '';
  }
  Object.assign(musicaVera, { nascosto: () => nascosto, scorda: () => { contenuto = ''; }, inPari: () => contenuto !== '' });
  // Lo stesso testo come bach lo scrive, con un nome per ogni nota. Un altro oggetto: qui passano testi di ogni tipo.
  function conNomi(testo) {
    const gia = base.conNomi(testo); if (gia) return gia;
    if (globalThis.INTERA) { nomi ||= copia(); copiaAttributi(nomi); motore.cambia(nomi, 'outputpitchesgathered', '2'); manda(nomi, proteggi(testo)); motore.avanza(0); return unisci(leggiBrano(motore, nomi)); }
    // Il brano vero e quello mostrato hanno ognuno il proprio score, se no a ogni passaggio si ricarica tutto.
    let q = coppia.find((x) => { copiaAttributi(x.o); motore.cambia(x.o, 'outputpitchesgathered', '2'); return base.riscrivi(x.o, x.testo, testo); });
    if (!q) { if (coppia.length < 2) { q = { o: copia() }; coppia.push(q); } else q = coppia[0]; copiaAttributi(q.o); motore.cambia(q.o, 'outputpitchesgathered', '2'); manda(q.o, proteggi(testo)); }
    if (coppia[0] === q && coppia.length > 1) coppia.reverse();   // il primo è il meno recente
    q.testo = testo; motore.avanza(0); return unisci(leggiBrano(motore, q.o));
  }

  // ---- I cambi. Si rileggono quando bach cambia i marker.
  let letti = null, lista = [], segni = [];   // lista: i cambi di chiave; segni: i marker di ottava
  const marker = () => `${chiedi('dump markers')}${chiedi('dump clefs')}${chiedi('dump numparts')}`;
  function cambi() {
    const t = marker(); if (t === letti) return lista;
    letti = t; const testa = /\bchiave-/.test(t) ? leggi(chiedi('dump header')) : null;
    lista = testa ? leggiCambi(testa) : []; segni = testa ? leggiOttave(testa, 'chiave') : [];
    return lista;
  }
  const ottave = () => { cambi(); return segni; };
  const attivi = [], xml = [], daCorreggere = [], attivo = () => cambi().length > 0 || ottave().length > 0 || attivi.some((f) => f());
  via.push(base.traduci({ nomi: (t) => (/\b(chiave|clef)-/.test(dividi(t).testa) ? conNomi(t) : null), vera: (t) => vera(nomina(t, conNomi)), mostrata: (t) => mostrata(nomina(t, conNomi), { spazio: SPAZI }) }));

  // Uno score appena arrivato con dei «clef-…», o con un'altra chiave di partenza, si mostra come si deve.
  function rimetti() {
    const t = marker(); if (!/\b(clef|chiave)-/.test(t) || motore.occupato(o) || ascolto?.staSuonando(o)) return false;
    const testa = leggi(chiedi('dump header')), iniziali = chiaviIniziali(testa), q = leggiCambi(testa);
    if (q.every((x) => x.base && x.base === iniziali[x.v - 1]) && !leggiOttave(testa).length) return false;
    if (q.some((x) => !CHIAVI[iniziali[x.v - 1]])) { if (rotto !== t) base.avvisa('Clef changes need a voice with a single staff'); rotto = t; return false; }
    const nuovo = mostrata(nomina(base.testo(), conNomi), { spazio: SPAZI });
    // Un passo solo con la modifica che l'ha chiesto: si annulla quella e si consegna tutto insieme («droplastundo»
    // non unisce più quando la lista di annulla è piena).
    manda(o, 'undo'); manda(o, proteggi(nuovo)); motore.avanza(0); letti = null; return true;
  }
  let rotto = null;
  // Le scritte invisibili, la legenda di bach (che direbbe nomi falsi) e i marker: solo finché servono.
  let primaDi = null;
  function aspetto() {
    const si = attivo();
    // Lo spazio per le chiavi sta davanti alla nota che segue o dopo quella che precede (inCoda, in mostrato.js).
    const disegno = { ...DISEGNO, lyricsalignment: cambi().some((q) => q.dietro) ? '1' : DISEGNO.lyricsalignment };
    if (si && primaDi && motore.leggi(o, 'lyricsalignment') !== disegno.lyricsalignment) { primaDi.lyricsalignment ??= motore.leggi(o, 'lyricsalignment'); motore.cambia(o, 'lyricsalignment', disegno.lyricsalignment); }
    if (si && !primaDi) { primaDi = {}; for (const [n, v] of Object.entries(disegno)) { const ora = motore.leggi(o, n); if (ora !== v) { primaDi[n] = ora; motore.cambia(o, n, v); } } }
    else if (!si && primaDi) { for (const [n, v] of Object.entries(primaDi)) motore.cambia(o, n, v); primaDi = null; }
  }

  // ---- Il comando
  function cambiaChiave(punto, chiave) {
    const male = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
    if (!punto) return male('choose a point in the score first');
    let testo; try { testo = mettiCambio(base.testo(), { ...punto, posizione: testoRaz(raz(punto.posizione ?? 0)) }, chiave); } catch (e) { return male(e.message); }
    const scelti = base.scelta(), r = base.azione([proteggi(testo)]);
    if (r.ok) { letti = null; aspetto(); base.scegli(scelti); }
    return r;
  }
  via.push(base.offri('cambiaChiave', cambiaChiave));
  function ottava(tipo, { muto = false } = {}) {
    const male = (errore) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; }, scelti = base.scelta().filter((a) => !a.pausa);
    if (!scelti.length) return male('select the notes for the octave line first');
    return scriviOttava(scelti.map((a) => ({ v: a.voce, m: a.misura, a: a.indice })), tipo, male);
  }
  function scriviOttava(note, tipo, male = base.avvisa) {
    const musica = base.musica(), posizione = (x) => testoRaz(musica[x.v - 1][x.m - 1].accordi[x.a - 1].posizione), scelti = base.scelta(); let testo;
    try { testo = mettiOttava(nomina(base.testo(), conNomi), note, tipo, posizione); } catch (e) { return male(e.message); }
    const r = consegna(testo); if (r.ok) base.scegli(scelti); return r;
  }
  base.ottava = ottava; via.push(base.offri('ottava', ottava), () => { delete base.ottava; });

  // ---- Dove stanno le note sullo schermo. Vale fino al prossimo disegno di bach.
  // La parte lenta, leggere il brano, si rifà solo se il testo è cambiato, e mai mentre si trascina.
  let mappa = null, brano = {}; via.push(motore.su('cambio', (x) => { if (x === o) mappa = null; }));
  function struttura() {
    if (presa && brano.testo) return brano;
    const lista = cambi(); if (motore.brano && brano.numero === motore.brano(o) && lista === brano.lista) return brano;
    const testo = unisci(leggiBrano(motore, o)); if (testo === brano.testo && lista === brano.lista) { brano.numero = motore.brano?.(o); return brano; }
    const score = leggi(testo), sotto = segni.length ? [...conOttava(score, segni)] : null, tutti = [...conCambio(score, lista)].map(([x, q], i) => ({ ...x, q, s: sotto?.[i][1] ?? null }));   // s: il segno di ottava
    return brano = { numero: motore.brano?.(o), testo, lista, tutti, dove: decorrenze(score, lista), rigo: righi(score) };
  }
  function posti() {
    if (mappa) return mappa;
    const { tutti, dove, rigo } = struttura(), id = motore.accordi(o, 0), punti = motore.puntiNote(o), misure = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1);
    let i = 0; const elenco = tutti.map((x) => ({ ...x, x: punti.x(x.v, x.m, x.a), id: x.note.length ? id[i++]?.id : null }));
    return mappa = { elenco, misure, dove, rigo, punti: new Map(), tuttiPunti: false };
  }
  // Teste e alterazioni di un accordo, chieste a bach solo per gli accordi che servono.
  function puntiDi(a) {
    const { punti } = posti(); if (!a.id) return null;
    if (!punti.has(a.id)) punti.set(a.id, motore.posizioni(o, a.id, a.id).accordi.find((x) => x.id === a.id) ?? null);
    return punti.get(a.id);
  }
  function tuttiPunti() {
    const p = posti(); if (p.tuttiPunti) return; p.tuttiPunti = true;
    for (const l of Map.groupBy(p.elenco.filter((a) => a.id), (a) => a.v).values()) for (const a of motore.posizioni(o, l[0].id, l.at(-1).id).accordi) p.punti.set(a.id, a);
  }
  const rigo = (v, m = 1) => { const r = posti().misure[v - 1]?.[m - 1]?.map((l) => l.map(Number)); return r && { x0: r[0][0], x1: r[0][1], y0: r[1][0], y1: r[1][1], sp: (r[1][1] - r[1][0]) / 4 }; };
  function alPunto(v, m, t) {
    const { dove, rigo: r } = posti();
    return cambi().filter((q) => { const d = dove.get(q); return d && r[q.v - 1] === r[v - 1] && (d.m < m || (d.m === m && d.t <= t + 1e-9)); }).at(-1)?.chiave ?? leggi(chiedi('dump clefs')).flat().at(v + 1) ?? 'G';
  }

  // ---- Alterazioni. bach conta le righe del rigo: dopo un cambio a metà misura può tacerne una che serve.
  // Per ogni accordo con segni da aggiungere: { a, segni: [{ x, y, cents }], bordo } (x è il bordo destro).
  function aggiunte() {
    const m = new Map(); if (base.armature?.attive?.() || motore.leggi(o, 'accidentalsgraphic') !== '1') return m;   // con le armature ci pensa la loro parte
    const { elenco } = posti(), griglia = passo() / 2;
    for (const [i, note] of segniMancanti(elenco)) {
      const a = elenco[i], p = puntiDi(a), r = rigo(a.v, a.m); if (!p || !r) continue;
      const liberi = [...p.alterazioni], segni = []; let bordo = Math.min(...p.note.map((n) => n[0] - n[2] / 2), ...liberi.map((q) => q[0]));
      for (const { k, alt } of note) {
        const y = p.note[k][1], j = liberi.findIndex((q) => Math.abs((q[1] + q[3]) / 2 - y) < .8 * r.sp); if (j >= 0) { liberi.splice(j, 1); continue; }   // bach l'ha già scritta
        const cents = Math.round(alt / griglia) * griglia, segno = SEGNI[cents]; if (!segno) continue;
        const x = bordo - .25 * r.sp; bordo = x - 1.1 * r.sp; segni.push({ x, y, cents });
      }
      if (segni.length) m.set(a, { segni, bordo, sp: r.sp });
    }
    return m;
  }

  // ---- Disegno
  const colore = (n, altro) => { const v = (motore.leggi(o, n) ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  let finiChiave = new Map(), disegnate = [], alterate = [], caselle = [];   // caselle: dove stanno le chiavi che si possono prendere
  const corpo = (sp, scala = 1) => `${sp * 4 * scala}px Bravura`;
  const metro = globalThis.document?.createElement('canvas').getContext('2d');
  const largo = (chiave, sp, scala = 1) => { metro.font = corpo(sp, scala); return metro.measureText(CHIAVI[chiave].segno).width; };
  // Metà larghezza di una pausa, dalla figura: la potenza di due che sta nella sua durata.
  const mezzaPausa = (durata, sp) => { metro.font = corpo(sp); return metro.measureText(String.fromCodePoint(0xE4E3 + Math.min(7, Math.max(0, Math.ceil(-Math.log2(Math.abs(durata)) - 1e-6))))).width / 2; };
  function disegna(c, W) {
    finiChiave = new Map(); disegnate = []; alterate = []; caselle = [];
    const q = cambi(); if (!q.length || motore.leggi(o, 'showclefs') === '0') return;
    const { elenco, dove, rigo: r } = posti(), sinistra = Math.min(...leggi(chiedi('getdomainpixels')).slice(1, 2).map(Number)), inizio = new Map();
    c.textBaseline = 'alphabetic'; const extra = aggiunte();
    for (const [a, { segni, sp }] of extra) {
      if (segni.at(-1).x < sinistra || segni.at(-1).x > W + 2 * sp) continue;
      c.font = corpo(sp); c.textAlign = 'left'; c.fillStyle = colore('accidentalcolor', '#000');
      for (const { x, y, cents } of segni) { c.fillText(String.fromCodePoint(SEGNI[cents][0]), x - SEGNI[cents][1] * sp, y + 1); alterate.push([a.v, a.m, a.a, cents]); }
    }
    for (const x of q) {
      const suo = rigo(x.v, x.m), sue = elenco.filter((a) => a.q === x && r[a.v - 1] === r[x.v - 1]), primo = sue.reduce((a, b) => (!a || b.m < a.m || (b.m === a.m && b.t < a.t - 1e-9) ? b : a), null); if (!suo) continue;
      const insieme = primo ? sue.filter((a) => a.m === primo.m && Math.abs(a.t - primo.t) < 1e-9) : [];   // le voci del rigo che attaccano lì
      // Un altro cambio ha preso il suo posto, o una legatura arriva fino in fondo: qui non c'è nulla da disegnare.
      if (!primo && (!dove.get(x) || elenco.some((a) => r[a.v - 1] === r[x.v - 1] && !(a.m < dove.get(x).m || (a.m === dove.get(x).m && a.t < dove.get(x).t - 1e-9))))) continue;
      // Sta subito prima della prima nota che segue; se quella apre una misura, prima della stanghetta.
      let destra, scala = PICCOLA;
      if (primo && primo.t < 1e-9 && !insieme.some((a) => a.grazia)) destra = primo.m > 1 ? rigo(x.v, primo.m).x0 - .3 * suo.sp : -Infinity;
      else if (insieme.some(puntiDi)) destra = Math.min(...insieme.flatMap((a) => { const p = puntiDi(a); return p ? [...p.alterazioni.map((r) => r[0]), ...p.note.map((n) => n[0] - n[2] / 2), extra.get(a)?.bordo ?? Infinity] : a.grazia ? [] : [a.x - mezzaPausa(a.durata, suo.sp)]; }));
      else if (primo) {   // una pausa: bach ne dà il centro. Se ciò che precede è troppo vicino, la chiave si restringe.
        destra = primo.x - mezzaPausa(primo.durata, suo.sp);
        const prima = Math.max(...elenco.filter((a) => a.m === primo.m && r[a.v - 1] === r[x.v - 1] && a.x < primo.x).map((a) => a.x)) + .8 * suo.sp;
        scala *= Math.min(1, Math.max(.7, (destra - MARGINE * suo.sp - prima) / largo(x.chiave, suo.sp, PICCOLA)));
      }
      else destra = rigo(x.v, x.m).x1 - .3 * suo.sp;   // dopo non c'è più nulla: in fondo, prima della stanghetta
      destra -= MARGINE * suo.sp;
      const w = largo(x.chiave, suo.sp, scala);
      if (destra - w < sinistra) { inizio.set(x.v, x); continue; }   // uscita a sinistra: vale all'inizio del rigo
      if (destra - w > W) continue;
      c.font = corpo(suo.sp, scala); c.fillStyle = !base.perImmagine && eScelta(x) ? colore('selectioncolor', '#b020c0') : colore('clefcolor', '#000'); c.textAlign = 'right';
      c.fillText(CHIAVI[x.chiave].segno, destra, suo.y1 - CHIAVI[x.chiave].linea * suo.sp); disegnate.push([x.v, x.chiave, Math.round(destra)]);
      caselle.push({ q: x, x0: destra - w - 2, x1: destra + 2, y0: suo.y0 - .6 * suo.sp, y1: suo.y1 + .6 * suo.sp });
    }
    for (const [v, x] of inizio) {
      const r = rigo(v), sp = r.sp, riga = inizioRigo(r), da = riga + .1 * sp, w = largo(x.chiave, sp), fino = Math.max(w, 2.9 * sp);
      if (x.chiave === x.base) continue;
      c.fillStyle = colore('bgcolor', '#fff'); c.fillRect(riga - .05 * sp, r.y0 - 2.6 * sp, fino + .3 * sp, 10 * sp);
      // Le righe cadono su punti interi dello schermo, come quelle di bach.
      const d = riquadro.tela.width / riquadro.tela.clientWidth, spessa = Math.max(1, Math.round(d));
      c.fillStyle = colore('staffcolor', '#000'); for (let i = 0; i < 5; i++) c.fillRect(riga, Math.round((r.y0 + i * sp) * d - spessa / 2) / d, fino + .3 * sp, spessa / d);
      c.fillStyle = colore('clefcolor', '#000'); c.font = corpo(sp); c.textAlign = 'left'; c.fillText(CHIAVI[x.chiave].segno, da, r.y1 - CHIAVI[x.chiave].linea * sp);
      finiChiave.set(v, da + w); disegnate.push([v, x.chiave, 'inizio']);
    }
    mostraMeta(c);
  }
  // I segni di ottava: la cifra sopra la prima nota (8vb sotto), la linea tratteggiata e il gancio dopo l'ultima.
  // Se l'inizio è uscito a sinistra, la cifra si ripete a inizio rigo.
  const CIFRE = { '8va': '\uE511', '8vb': '\uE51C', '15ma': '\uE515' }; let linee = [];
  // Dove stanno, senza disegnarli: lo chiede anche la griglia, che si disegna prima.
  // «tutte»: anche fuori dallo schermo, per lo spazio fra i righi, che non deve dipendere da che cosa si vede.
  function postoOttave(W = riquadro.tela.clientWidth, tutte = false) {
    if (!ottave().some((s) => s.tipo !== 'loco')) return tutte ? [] : linee = [];
    const p0 = posti(); if (!tutte && p0.linee?.W === W) return linee = p0.linee.l;
    const l = [], posto = new Map(base.legature?.archi?.length ? base.legature.accordi.map((a) => [a.id, a.posto]) : []); if (tutte) tuttiPunti(); else p0.linee = { W, l };
    const sinistra = Math.min(...leggi(chiedi('getdomainpixels')).slice(1, 2).map(Number)), { elenco, punti } = p0;
    for (const [s, sue] of Map.groupBy(elenco.filter((a) => a.s && a.id), (a) => a.s)) {
      const r = rigo(s.v, sue[0].m); if (!r || (!tutte && (sue.at(-1).x < sinistra - 2 * r.sp || sue[0].x > W + 2 * r.sp))) continue;
      const { sp } = r;
      if (sue.some((a) => !punti.has(a.id))) for (const a of motore.posizioni(o, sue[0].id, sue.at(-1).id).accordi) punti.set(a.id, a);
      // Sopra (o sotto) tutto ciò che copre: teste, gambi e travature.
      const p = sue.map(puntiDi).filter(Boolean); if (!p.length) continue; const su = OTTAVE[s.tipo] > 0;
      const bordi = p.flatMap((a) => [a.punta, ...a.note.map((n) => n[1] + (su ? -.5 : .5) * sp)]);
      // Anche le legature di portamento da quella parte: il segno di ottava sta più in fuori.
      const da0 = posto.get(sue[0].id), a0 = posto.get(sue.at(-1).id), x00 = p[0].x - 2 * sp, x11 = p.at(-1).x + 2 * sp;
      if (da0 !== undefined && base.legature.archi.some((x) => x.inizio.posto <= a0 && x.fine.posto >= da0))
        for (const b of archi(motore, base.legature, (x) => x.inizio.posto <= a0 && x.fine.posto >= da0 && !piuLunga(x, da0, a0))) if ((b.verso < 0) === su && b.x1 > x00 && b.x0 < x11) bordi.push(su ? b.y0 : b.y1);
      const y = su ? Math.min(r.y0, ...bordi) - 1.2 * sp : Math.max(r.y1, ...bordi) + 1.2 * sp;
      const testa = (a) => [Math.min(...a.note.map((n) => n[0] - n[2] / 2)), Math.max(...a.note.map((n) => n[0] + n[2] / 2))];
      const inizio = testa(p[0])[0], fuori = !tutte && inizio < sinistra, x0 = fuori ? sinistra : inizio, fine = testa(p.at(-1))[1] + .3 * sp;
      metro.font = corpo(sp, .8); const m = metro.measureText(CIFRE[s.tipo]), alta = m.actualBoundingBoxAscent, piede = su ? y : y + alta, riga = su ? y - alta : y + alta, da = x0 + m.width + .4 * sp;
      l.push({ s, da0, a0, tipo: s.tipo, su, sp, x0, x1: Math.max(fine, da), fine, da, piede, riga, y0: Math.min(riga, piede - alta) - 3, y1: Math.max(riga, piede) + 3, note: sue.map((a) => ({ v: a.v, m: a.m, a: a.a })), ripetuta: fuori });
    }
    return tutte ? l : linee = l;
  }
  // Come in Dorico: una legatura più lunga del segno di ottava passa fuori, una più corta resta dentro.
  const piuLunga = (x, da0, a0) => x.inizio.posto <= da0 && x.fine.posto >= a0 && (x.inizio.posto < da0 || x.fine.posto > a0);
  let dentroOttave = false;
  function ottaveDentro(x) {
    if (dentroOttave) return [];
    dentroOttave = true;
    try { return postoOttave(undefined, true).filter((l) => l.s.v === x.voce && l.da0 !== undefined && piuLunga(x, l.da0, l.a0)).map((l) => [l.x0, l.y0, l.x1, l.y1]); } finally { dentroOttave = false; }
  }
  function disegnaOttave(c, W) {
    for (const linea of postoOttave(W)) {
      let { s, tipo, su, sp, x0, fine, da, piede, riga } = linea;
      // Mentre si trascina un capo, la linea segue la nota a cui si aggancerà.
      const t = tirataSegno; if (t?.meta && t.l.s === s) { if (t.capo === 'da') { const passo = t.meta.x - sp * .6 - x0; x0 += passo; da += passo; } else fine = t.meta.x + sp; }
      c.fillStyle = c.strokeStyle = !base.perImmagine && segnoScelto && segnoScelto.v === s.v && segnoScelto.m === s.m && Math.abs(segnoScelto.t - s.t) < 1e-9 ? colore('selectioncolor', '#b020c0') : colore('textcolor', '#000');
      c.font = corpo(sp, .8); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(CIFRE[tipo], x0, piede);
      if (fine <= da) continue;
      c.lineWidth = Math.max(1, .13 * sp); c.beginPath(); c.setLineDash([.9 * sp, .7 * sp]); c.moveTo(da, riga); c.lineTo(fine, riga); c.stroke();
      c.setLineDash([]); c.beginPath(); c.moveTo(fine, riga); c.lineTo(fine, riga + (su ? 1 : -1) * sp); c.stroke();
    }
  }
  // Vero se in quel rettangolo c'è una cifra o la linea di un segno di ottava.
  const sottoOttava = (x0, y0, x1, y1, soloCifra = false) => postoOttave().some((l) => (x1 >= l.x0 && x0 <= l.da && y1 >= l.y0 && y0 <= l.y1) || (!soloCifra && x1 >= l.da && x0 <= l.fine && y0 <= l.riga + 1 && y1 >= l.riga - 1));
  // Un segno si sceglie con un clic e si toglie con Backspace.
  let segnoScelto = null;
  // La cifra si trascina per spostare l'inizio, il gancio per spostare la fine: si aggancia alle note della stessa voce.
  let tirataSegno = null;   // { l, capo: 'da' | 'a', x, mete, meta, mossa }
  const capoSotto = (l, x) => (l.fine <= l.da ? (x > (l.x0 + l.x1) / 2 ? 'a' : 'da') : x <= l.da + 4 ? 'da' : x >= l.fine - 10 ? 'a' : null);
  function meteSegno(l, capo) {
    const m = base.musica(), primo = l.note[0], ultimo = l.note.at(-1), prima = (p, q) => p.m < q.m || (p.m === q.m && p.a <= q.a);
    return posti().elenco.filter((n) => n.v === l.s.v && Number.isFinite(n.x) && m[n.v - 1]?.[n.m - 1]?.accordi[n.a - 1]?.pausa === false && (capo === 'da' ? prima(n, ultimo) : prima(primo, n)));
  }
  function spostaSegno({ l, capo, meta }) {
    const n = { v: meta.v, m: meta.m, a: meta.a }, nuove = capo === 'da' ? [n, l.note.at(-1)] : [l.note[0], n];
    const musica = base.musica(), posizione = (x) => testoRaz(musica[x.v - 1][x.m - 1].accordi[x.a - 1].posizione), scelti = base.scelta(); let testo;
    try { testo = mettiOttava(mettiOttava(nomina(base.testo(), conNomi), l.note, null, posizione), nuove, l.tipo, posizione); } catch (e) { base.avvisa(e.message); return; }
    if (consegna(testo).ok) base.scegli(scelti);
  }
  const lineaSotto = (x, y) => linee.find((l) => x >= l.x0 - 2 && x <= l.x1 + 3 && y >= l.y0 && y <= l.y1) ?? null;
  function scegliSegno(s) { const n = s && { v: s.v, m: s.m, t: s.t }; if (!n && !segnoScelto) return; segnoScelto = n; riquadro.livello.chiedi(); }
  const suSegno = {
    giu(x, y, e) {
      if (e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || sotto(x, y)) return false;
      const l = lineaSotto(x, y); if (!l) return false;
      manda(o, 'unsel all'); motore.avanza(0); scegliSegno(l.s);
      const capo = capoSotto(l, x); if (capo) tirataSegno = { l, capo, x, mete: meteSegno(l, capo), meta: null, mossa: false };
      return true;
    },
    trascina(x) {
      const t = tirataSegno; if (!t) return;
      t.mossa ||= Math.abs(x - t.x) > 3; if (!t.mossa) return;
      t.meta = vicina(t.mete, x); riquadro.livello.chiedi();
    },
    su(x, y, e) {
      const t = tirataSegno; tirataSegno = null; if (!t) return;
      const ora = t.capo === 'da' ? t.l.note[0] : t.l.note.at(-1);
      if (e.type !== 'pointercancel' && t.meta && (t.meta.m !== ora.m || t.meta.a !== ora.a)) spostaSegno(t);
      riquadro.livello.chiedi();
    },
    muove: (x, y) => { const l = !sotto(x, y) && lineaSotto(x, y); return l ? (capoSotto(l, x) ? 'ew-resize' : 'pointer') : false; },
    prima(e) {
      if (tirataSegno) { if (e.key === 'Escape') { tirataSegno = null; riquadro.livello.chiedi(); } return true; }
      if (!segnoScelto || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !/^(Backspace|Delete|Escape)$/.test(e.key)) return false;
      const l = linee.find(({ s }) => s.v === segnoScelto.v && s.m === segnoScelto.m && Math.abs(s.t - segnoScelto.t) < 1e-9); scegliSegno(null);
      if (!l || base.scelta().length) return false;
      e.stopImmediatePropagation(); if (e.key !== 'Escape') scriviOttava(l.note, null); return true;
    },
  };
  // Dove comincia il rigo, che bach non dice: si cerca la prima riga orizzontale sullo schermo.
  const inizi = new Map();
  // Il rigo comincia dopo il nome dello strumento e la graffa: si cerca la prima riga lunga.
  function inizioRigo({ y0, sp }) {
    const { tela } = riquadro, d = tela.width / tela.clientWidth, chiave = [y0, sp, tela.width].join(); if (inizi.has(chiave)) return inizi.get(chiave);
    const riga = Math.round((y0 + sp) * d) - (tela.su ?? 0); if (riga < 2 || riga > tela.height - 2) return 0;   // fuori dalla fascia disegnata
    const n = Math.max(8, Math.round(40 * sp * d)), alta = Math.max(1, Math.round(d)) + 2, lente = Object.assign(document.createElement('canvas'), { width: n, height: alta }).getContext('2d', { willReadFrequently: true });
    lente.drawImage(tela, 0, -Math.max(0, riga - (alta >> 1))); const px = lente.getImageData(0, 0, n, alta).data;
    const scuro = (x) => { for (let y = 0; y < alta; y++) { const i = (y * n + x) * 4; if (px[i + 3] > 60 && px[i] + px[i + 1] + px[i + 2] < 500) return true; } return false; };
    let x0 = 0, fila = 0; for (let x = 0; x < n; x++) { fila = scuro(x) ? fila + 1 : 0; if (fila > 2.5 * sp * d) { x0 = (x - fila + 1) / d; break; } }
    if (inizi.size > 50) inizi.clear(); inizi.set(chiave, x0); return x0;
  }

  // ---- Altezze vere, nota per nota
  const perNota = [], perTesta = [];   // perTesta: (nome, nota in llll) → nome, per ciò che vale per la singola testa
  // dove: { v, m, t, q, s } come in posti()
  const daMostrare = (nome, d, k) => { const n = perTesta.reduce((x, f) => f(x, d.note[k - 1]), perNota.reduce((x, f) => f(x, { voce: d.v, misura: d.m, posizione: d.t }), nome)); return spostaNome(n, (d.q ? scarto(d.q.chiave, d.q.base) : 0) - (d.s ? OTTAVE[d.s.tipo] : 0)); };
  let musica = null; via.push(motore.su('cambio', (x) => { if (x === o) musica = null; }));
  const accordoVero = (v, m, a) => (musica ??= base.musica())[v - 1]?.[m - 1]?.accordi[a - 1];
  const nomeVero = (v, m, a, k) => accordoVero(v, m, a)?.note[k - 1]?.nome ?? null;
  function sotto(x, y) {
    let meglio = null, d = Infinity;
    tuttiPunti(); for (const a of posti().elenco) puntiDi(a)?.note.forEach(([nx, ny, w], k) => { const q = Math.hypot((nx - x) / (w * .7), (ny - y) / (w * .5)); if (q <= 1 && q < d) { d = q; meglio = { ...a, k: k + 1 }; } });
    return meglio;
  }
  // Il nome di un'altezza in cents, come lo sceglierebbe bach in quella voce.
  const grafie = new Map();
  function grafia(cents, voce, tonoDi = null) {
    const tono = tonoDi ?? leggi(chiedi('dump keys')).flat()[voce + 1] ?? 'CM', modo = ['tonedivision', 'accidentalspreferences', 'enharmonictable'].map((n) => motore.leggi(o, n)).join(), chiave = `${tono} ${modo} ${cents}`;
    if (!grafie.has(chiave)) { const s = leggi(conNomi(`score [ clefs G ] [ keys ${tono} ] [ [ [ [ 1 4 ] ] [ 1/4 [ ${cents} 100 ] ] ] ]`)); grafie.set(chiave, nominaUna([...accordi(s)][0].note[0][0], cents)); }
    return grafie.get(chiave);
  }
  const nominaUna = (nome, cents) => { const resto = cents - centsDi(nome); return Math.abs(resto) < 1e-7 ? nome : `${nome}${resto > 0 ? '+' : '-'}${Math.round(Math.abs(resto) * 50)}/10000t`; };

  // ---- Scegliere, trascinare e togliere una chiave
  let scelta = null, tirata = null;   // scelta: { v, m, t, chiave }; tirata: { q, x, da, mossa, mete, meta }
  const eScelta = (q) => !!scelta && scelta.v === q.v && scelta.m === q.m && Math.abs(scelta.t - q.t) < 1e-9;
  const cambioScelto = () => cambi().find(eScelta) ?? null;
  const casella = (x, y) => caselle.findLast((k) => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1) ?? null;
  function scegliChiave(q) { const nuova = q && { v: q.v, m: q.m, t: q.t, chiave: q.chiave }; if (!nuova && !scelta) return; scelta = nuova; riquadro.livello.chiedi(); }
  // Dove può andare: ogni nota o pausa del suo rigo, in tutte le voci. A inizio misura conta la stanghetta.
  // Non l'inizio del brano, dove c'è la chiave di partenza.
  function mete(q) {
    const { elenco, rigo: r } = posti(), l = new Map();
    for (const a of elenco) {
      if (r[a.v - 1] !== r[q.v - 1] || a.grazia || (a.m === 1 && a.t < 1e-9)) continue;
      const inizio = a.t < 1e-9, k = `${a.m} ${a.t.toFixed(9)}`, x = inizio ? rigo(a.v, a.m)?.x0 : a.x;
      if (Number.isFinite(x) && !l.has(k)) l.set(k, { v: a.v, m: a.m, a: a.a, t: a.t, x });
    }
    return [...l.values()].sort((a, b) => a.x - b.x);
  }
  const vicina = (l, x) => l.reduce((a, b) => (!a || Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), null);
  function mostraMeta(c) {
    if (!tirata?.mossa || !tirata.meta || base.perImmagine) return;
    const { meta, q } = tirata, r = rigo(q.v, meta.m); if (!r) return;
    c.fillStyle = c.strokeStyle = colore('selectioncolor', '#b020c0'); c.globalAlpha = .55; c.lineWidth = 1;
    c.beginPath(); c.moveTo(meta.x, r.y0 - 2 * r.sp); c.lineTo(meta.x, r.y1 + 2 * r.sp); c.stroke();
    c.font = corpo(r.sp, PICCOLA); c.textAlign = 'right'; c.fillText(CHIAVI[q.chiave].segno, meta.x - r.sp, r.y1 - CHIAVI[q.chiave].linea * r.sp); c.globalAlpha = 1;
  }
  const consegna = (testo) => { const r = base.azione([proteggi(testo)]); if (r.ok) { letti = null; aspetto(); } return r; };
  function spostaChiave(q, meta) {
    // La posizione esatta, come frazione, viene dalla musica.
    const a = base.musica()[meta.v - 1]?.[meta.m - 1]?.accordi[meta.a - 1]; if (!a) return;
    let testo; try { testo = mettiCambio(mettiCambio(base.testo(), { voce: q.v, misura: q.m, posizione: q.p }, null), { voce: q.v, misura: meta.m, posizione: testoRaz(a.posizione) }, q.chiave); } catch (e) { base.avvisa(e.message); return; }
    if (consegna(testo).ok) scegliChiave({ ...q, m: meta.m, t: meta.t });
  }
  function togliChiave(q) { if (cambiaChiave({ voce: q.v, misura: q.m, posizione: q.p }, null).ok) scegliChiave(null); }
  const suChiave = {
    giu(x, y, e) {
      if (e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const k = casella(x, y); if (!k) return false;
      manda(o, 'unsel all'); motore.avanza(0); scegliChiave(k.q);
      const l = mete(k.q), d = posti().dove.get(k.q), ora = d && l.find((a) => a.m === d.m && Math.abs(a.t - d.t) < 1e-9);
      tirata = { q: k.q, da: x, partenza: ora?.x ?? k.x1, ora, mete: l, mossa: false, meta: null }; return true;
    },
    trascina(x) {
      if (!tirata) return;
      tirata.mossa ||= Math.abs(x - tirata.da) > 3; if (!tirata.mossa) return;
      tirata.meta = vicina(tirata.mete, tirata.partenza + x - tirata.da); riquadro.livello.chiedi();
    },
    su(x, y, e) {
      const t = tirata; tirata = null; if (!t) return;
      if (e.type !== 'pointercancel' && t.mossa && t.meta && t.meta !== t.ora) spostaChiave(t.q, t.meta);
      riquadro.livello.chiedi();
    },
    muove: (x, y) => (casella(x, y) ? 'grab' : false),
    prima(e) {
      if (tirata) { if (e.key === 'Escape') { tirata = null; riquadro.livello.chiedi(); } return true; }   // mentre si trascina i tasti non fanno altro
      if (!scelta || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !/^(Backspace|Delete|Escape)$/.test(e.key)) return false;
      const q = cambioScelto(); if (!q || base.scelta().length) { scegliChiave(null); return false; }
      e.stopImmediatePropagation();   // un arco scelto prima resta: ascolta sullo stesso elemento
      if (e.key === 'Escape') scegliChiave(null); else togliChiave(q);
      return true;
    },
  };

  // ---- Trascinare una testa: lo fa la pagina, contando sull'altezza vera
  let presa = null, detto = null;
  // Gli indirizzi [voce misura accordo nota] delle note scelte, come li dà bach.
  function indirizzi(x) {
    const modi = ['playoutfullpath', 'playtiedelementsseparately'], prima = modi.map((n) => motore.leggi(x, n)); for (const n of modi) motore.cambia(x, n, '1');
    const l = (motore.chiedi(x, 'dumpselection') ?? []).map(([, t]) => { let a = leggi(t)[1]; while (Array.isArray(a?.[0])) a = a[0]; return Array.isArray(a) ? a.map(Number) : []; });
    modi.forEach((n, i) => motore.cambia(x, n, prima[i])); return l;
  }
  // Le note di un accordo sono in ordine di altezza: chi ne supera un'altra cambia numero, e l'altra anche.
  function riordina(n) {
    motore.avanza(0); const note = n.d.note, ora = indirizzi(o).find((a) => a[0] === n.d.v && a[1] === n.d.m && a[2] === n.d.a)?.[3]; if (!ora || ora === n.k) return;
    for (const q of presa.note) if (q !== n && q.d === n.d) { if (q.k > n.k && q.k <= ora) q.k--; else if (q.k < n.k && q.k >= ora) q.k++; }
    note.splice(ora - 1, 0, ...note.splice(n.k - 1, 1)); n.k = ora;
  }
  // Le note legate a quella data, lei compresa, in ordine: [accordo, numero della nota]. Come in bach cambiano insieme.
  function legate(a, k) {
    const voce = base.musica()[a.voce - 1].flatMap((m) => m.accordi).filter((x) => !x.grazia || a.grazia), i = voce.findIndex((x) => x.misura === a.misura && x.indice === a.indice), l = [[a, k]];
    const pari = (x, cents) => x.note.findIndex((n) => Math.abs(n.cents - cents) < 1e-3) + 1, { cents } = a.note[k - 1];
    for (let j = i, n = k; voce[j].note[n - 1].legata && voce[j + 1] && (n = pari(voce[j + 1], cents)); j++) l.push([voce[j + 1], n]);
    for (let j = i - 1, n; j >= 0 && (n = pari(voce[j], cents)) && voce[j].note[n - 1].legata; j--) l.unshift([voce[j], n]);
    return l;
  }
  const passo = () => 200 / (Number(motore.leggi(o, 'tonedivision')) || 2);
  const PASSI = 40;            // altezze diverse trascinate insieme: bach tiene 50 passi di annulla
  function indietro() {
    for (; presa.passi; presa.passi--) manda(o, 'undo');
    for (const [d, note] of presa.com) d.note = [...note]; for (const n of presa.note) n.k = n.k0;
  }
  const gesti = {
    giu(x, y, e) {
      if (!attivo() || e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const n = sotto(x, y); if (!n) return false;
      const chi = (a) => `${a.v ?? a.voce} ${a.m ?? a.misura} ${a.a ?? a.indice}`; let scelti = base.scelta().filter((a) => !a.pausa);
      const dentro = scelti.some((a) => chi(a) === chi(n) && (!a.note.length || a.note.includes(n.k)));
      if (!dentro) { manda(o, 'unsel all'); manda(o, `sel note ${n.v} ${n.m} ${n.a} ${n.k}`); motore.avanza(0); scelti = [{ voce: n.v, misura: n.m, indice: n.a, note: [n.k] }]; }
      const dove = new Map(posti().elenco.map((a) => [chi(a), a])), note = [];
      for (const a of scelti) { const d = dove.get(chi(a)), vero = accordoVero(a.voce, a.misura, a.indice); for (const k of a.note.length ? a.note : vero.note.map((_, i) => i + 1)) {
        if (note.some((q) => q.d === d && q.k === k)) continue;
        const gruppo = {}; for (const [b, j] of legate(vero, k)) note.push({ d: dove.get(chi(b)), k: j, k0: j, cents: centsDi(b.note[j - 1].nome), nome: b.note[j - 1].nome, gruppo });
      } }
      const com = new Map(note.map((q) => [q.d, [...q.d.note]]));   // gli accordi com'erano
      presa = { y, sp: rigo(n.v, n.m).sp, note, com, ora: 0, passi: 0, mossa: false, prima: note.find((q) => q.d === dove.get(chi(n)) && q.k === n.k) }; return true;
    },
    trascina(x, y) {
      if (!presa) return;
      const s = passo(), quanto = Math.round((presa.y - y) / (presa.sp / 2) * (1200 / 7) / s) * s; if (quanto === presa.ora) return; presa.mossa = true;
      // Dall'alto se si sale, dal basso se si scende: così le note di un accordo non si scambiano di posto.
      const verso = quanto > 0 ? -1 : 1, ordine = [...presa.note].sort((a, b) => verso * (a.cents - b.cents)), messaggi = new Map();
      // Un messaggio per altezza. Le note legate fra loro stanno nello stesso, scritte come la prima (così anche in
      // armature.js): bach toglie la legatura appena due altezze sono diverse.
      if (quanto) for (const [, insieme] of Map.groupBy(ordine, (n) => n.gruppo)) {
        const { d, cents } = insieme[0], nome = grafia(cents + quanto, d.v, base.armaturaA?.({ voce: d.v, misura: d.m, posizione: d.t })), mostrato = daMostrare(nome, d, insieme[0].k); let k = `${cents} ${mostrato}`;
        while (messaggi.get(k)?.note.some((n) => insieme.some((q) => q.d === n.d))) k += '+';
        if (!messaggi.has(k)) messaggi.set(k, { mostrato, nome, note: [] }); messaggi.get(k).note.push(...insieme);
      }
      if (messaggi.size > PASSI) { base.avvisa('too many different notes to drag at once'); return; }
      // Ogni volta si annulla e si riparte dalle note di prima. Non «droplastundo»: con la lista di annulla piena
      // (50 passi) bach non unisce più. Non «inhibitundo»: la modifica seguente di quelle note non si annullerebbe.
      indietro(); presa.ora = quanto;
      for (const { mostrato, nome, note } of messaggi.values()) {
        manda(o, 'unsel all'); for (const n of note) manda(o, `sel note ${n.d.v} ${n.d.m} ${n.d.a} ${n.k}`); manda(o, `pitch = ${mostrato}`); presa.passi++;
        // La nota scelta resta scelta anche se cambia numero nel suo accordo: riordina lo legge da lì.
        for (const n of note) { n.d.note[n.k - 1] = [mostrato, ...n.d.note[n.k - 1].slice(1)]; if (n.d.note.length > 1) riordina(n); }
        if (note.includes(presa.prima)) detto = nome;
      }
      if (!quanto) detto = presa.prima.nome;
      manda(o, 'unsel all'); for (const n of presa.note) manda(o, `sel note ${n.d.v} ${n.d.m} ${n.d.a} ${n.k}`); motore.avanza(0);
    },
    su() {
      const p = presa, fermo = p && !p.mossa;
      if (p?.passi > 1) {   // più altezze, più passi: si consegnano come un'azione sola
        presa = null; brano = {}; mappa = null; const testo = base.testo(), scelti = base.scelta(); presa = p; indietro(); motore.avanza(0);
        if (base.azione([proteggi(testo)]).ok) base.scegli(scelti);
      }
      presa = null; brano = {}; mappa = null;
      // Un clic senza spostare è anche un clic per l'inspector, che si apre da sé quando il pulsante si alza.
      if (fermo) setTimeout(() => riquadro.tela.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), 0);
      parti?.segui(); },
    muove(x, y) { if (!attivo()) return false; const n = sotto(x, y), t = n ? nomeVero(n.v, n.m, n.a, n.k) : null; if (t !== detto) { detto = t; riquadro.livello.chiedi(); } return false; },
  };

  // ---- Tasti che cambiano altezza, copia e incolla: bach li esegue sulla musica vera
  const tastoBach = (e) => { const cmd = MAC ? e.metaKey : e.ctrlKey, ctrl = MAC ? e.ctrlKey : e.metaKey; return { cmd, ctrl, codice: CODICI[e.key] ?? e.key.toLowerCase().codePointAt(0), mod: (e.shiftKey ? SHIFT : 0) | (cmd ? CMD : 0) | (ctrl ? CTRL : 0) }; };
  function sullaVera(fai) {
    const scelti = base.scelta(), x = musicaVera(), sel = (a) => (a.note.length ? a.note.map((n) => `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`) : [`sel chord ${a.voce} ${a.misura} ${a.indice}`]);
    manda(x, 'unsel all'); for (const m of scelti.flatMap(sel)) manda(x, m);
    contenuto = ''; fai(x); motore.avanza(0);
    const dato = base.crudo(x), dopo = new Map(); for (const [voce, misura, indice, n] of indirizzi(x)) { const k = `${voce} ${misura} ${indice}`; if (!dopo.has(k)) dopo.set(k, { voce, misura, indice, note: [] }); if (n) dopo.get(k).note.push(n); }
    const r = base.azione([proteggi(dato)], { gia: { testo: dato, scelti: { accordi: indirizzi(x), marker: [] } } });
    if (r.ok) { base.scegli([...dopo.values()]); consegnata(dato); }
    return r;
  }
  // Le misure scelte, o nulla. bach non le dice: si restringe la selezione e si guarda che cosa resta.
  function misureScelte() {
    const prima = base.scelta(); if (!prima.length) return null;
    manda(o, 'subsel measures'); motore.avanza(0); const l = new Map(base.scelta().map((a) => [`${a.voce} ${a.misura}`, a]));
    if (!l.size) { base.scegli(prima); return null; }
    return [...l.values()].map((a) => ({ voce: a.voce, misura: a.misura }));
  }
  const selMisure = (l) => ['unsel all', ...l.map((a) => `sel measure ${a.voce} ${a.misura}`)];
  function misure(tasto) {
    if (motore.leggi(o, 'activeslot') && !base.scelta().length) return false;
    const l = misureScelte();
    if (tasto === 'c' || tasto === 'x') appunti = l ? 'misure' : 'altro';
    if (!l || (tasto === 'v' && appunti === 'altro')) return false;
    let r, dopo = l;
    if (tasto === 'c') r = base.azione([...selMisure(l), 'copy']);
    else if (tasto === 'x') r = base.azione([...selMisure(l), 'cut']);
    else if (tasto === 'v') r = base.azione([...selMisure(l), 'paste replace']);
    else {
      const dopoLe = Math.max(...l.map((a) => a.misura)), voce = Math.min(...l.map((a) => a.voce)), fine = base.musica()[voce - 1].length;
      appunti = 'misure'; r = base.azione([...selMisure(l), 'copy', dopoLe < fine ? `paste ${dopoLe + 1} ${voce}` : 'paste']);
    }
    for (const m of selMisure(dopo)) manda(o, m); motore.avanza(0); return true;
  }
  gesti.prima = (e) => {
    const { cmd, ctrl, codice, mod } = tastoBach(e), l = e.key.toLowerCase();
    if (!attivo()) { if (cmd && /^[cx]$/.test(l)) appunti = null; return false; }
    if (ALTEZZE(e, cmd, ctrl)) { if (!base.scelta().some((a) => !a.pausa)) return false; sullaVera((x) => motore.tasto(x, codice, mod, 0)); parti?.segui(); return true; }
    if (cmd && !ctrl && !e.altKey && !e.shiftKey && /^[cxvd]$/.test(l)) return misure(l);
    return false;
  };

  // ---- Il nome vero, in basso a destra sotto il puntatore
  function scriviNome(c, W, H) {
    if (!detto || base.perImmagine || !attivo()) return;
    c.font = '12px Arial, Helvetica, sans-serif'; c.textAlign = 'right'; c.fillStyle = '#777'; c.fillText(nomeMostrato(detto), W - 10, H - 22);
  }

  // ---- Ascolto: le note escono dallo score mostrato, l'altezza viene da quella vera
  function altezzeVere(note, x) {
    if (x !== o || !attivo()) return note;
    const suonate = (x) => completa(motore.note(x).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
    // Lo score nascosto delle azioni evita un caricamento; dopo un incolla può saltare delle misure suonando: allora si usa quello della musica vera.
    const pari = base.inPari(); let giuste = pari ? suonate(pari) : [];
    if (giuste.length !== note.length) giuste = suonate(musicaVera());
    if (giuste.length !== note.length) throw new Error('clef changes: the notes do not match');
    return note.map((n, i) => ({ ...n, cents: giuste[i].cents, breakpoints: giuste[i].breakpoints }));
  }
  if (ascolto) { ascolto.modificatori.unshift(altezzeVere); via.push(() => { const i = ascolto.modificatori.indexOf(altezzeVere); if (i >= 0) ascolto.modificatori.splice(i, 1); }); }

  // ---- File: con le altezze vere
  // bach scrive il MusicXML dalla musica vera, con le legature; qui si aggiungono i segni <clef>.
  function musicxml() {
    const x = musicaVera(), testo = new TextDecoder().decode(conArchi(motore, creaLegature(motore, x, 'score')));
    return new TextEncoder().encode(completaXml(base, xml.reduce((t, f) => f(t), conOttaveXml(conChiavi(testo, cambi(), righiDi()), tratti(), righiDi()))));
  }
  // I segni di ottava, dalla prima all'ultima nota di ognuno.
  function tratti() {
    if (!ottave().length) return []; const l = struttura().tutti.filter((a) => a.s && a.note.length);
    return [...Map.groupBy(l, (a) => a.s)].map(([s, sue]) => { const a = sue.findLast((x) => !x.grazia) ?? sue.at(-1); return { v: s.v, tipo: s.tipo, da: { m: sue[0].m, t: sue[0].t }, a: { m: a.m, t: a.t } }; });
  }
  const righiDi = () => leggi(chiedi('dump numparts')).flat().slice(2).map(Number);
  const file = { txt: () => scriviLlll(motore, musicaVera(), 'txt'), llll: () => scriviLlll(motore, musicaVera(), 'llll'), mid: () => esporta(motore, musicaVera(), 'midi'), musicxml };
  // Le voci di «Export» restano le stesse: dopo un cambio di chiave la scelta passa alla copia nostra, nascosta.
  const barra = base.documento?.elemento, menu = barra?.querySelector('select');
  if (menu) {
    const mie = {}, di = (v) => /\((\.\w+)\)/.exec(v.textContent)?.[1]?.slice(1) ?? (/^MIDI/.test(v.textContent) ? 'mid' : null);
    for (const [estensione, crea] of Object.entries(file)) { base.documento.aggiungiEsportazione({ etichetta: `real pitches ${estensione}`, estensione, crea }); mie[estensione] = menu.lastElementChild; mie[estensione].hidden = true; }
    barra.addEventListener('change', (e) => { if (e.target !== menu) return; const v = menu.selectedOptions[0], f = v && !v.hidden && di(v); if (f && mie[f] && (attivo() || (f === 'musicxml' && (daCorreggere.some((g) => g()) || daCompletare(base))))) menu.value = mie[f].value; }, { capture: true, signal: fine.signal });
    barra.addEventListener('click', (e) => { if (e.target.textContent !== 'Copy llll' || !attivo()) return; e.stopPropagation(); navigator.clipboard.writeText(testoLlll(motore, musicaVera())).then(() => { base.documento.stato.textContent = 'llll copied.'; }, (x) => { base.documento.stato.textContent = `Not copied: ${x.message}`; }); }, { capture: true, signal: fine.signal });
  }

  // ---- Collegamenti
  // Di quanti gradi suona spostato ciò che si scrive in un punto: serve a chi scrive con il mouse.
  base.ottavaA = ({ voce, misura, posizione }) => { const [n, d] = raz(posizione), s = ottave().findLast((q) => q.v === voce && (q.m < misura || (q.m === misura && q.t <= n / d + 1e-9))); return s ? OTTAVE[s.tipo] : 0; };
  // Vero se le note scelte stanno sotto un segno e nel loro primo punto non c'è un cambio di chiave da togliere prima.
  function ottavaScelta() {
    const l = ottave().length ? base.scelta().filter((a) => !a.pausa) : []; if (!l.length) return false;
    const { tutti } = struttura(), [n, d] = raz(l[0].posizione);
    return !cambi().some((q) => q.v === l[0].voce && q.m === l[0].misura && Math.abs(q.t - n / d) < 1e-9) && l.some((a) => tutti.some((x) => x.s && x.v === a.voce && x.m === a.misura && x.a === a.indice));
  }
  base.chiaveA = ({ voce, misura, posizione }) => { const [n, d] = raz(posizione); return alPunto(voce, misura, n / d); };
  if (base.legature) { base.legature.fuori = ottaveDentro; via.push(() => delete base.legature.fuori); }
  base.chiavi = { attivo, cambi, alPunto, fineChiave: (v) => finiChiave.get(v) ?? null, inizioRigo, larghezza: (q) => largo(q.chiave, rigo(q.v).sp, PICCOLA), perNota, perTesta, attivi, xml, daCorreggere, nomeVero, musicxml, file, disegnate: () => disegnate, alterate: () => alterate, nomeSotto: () => detto, caselle: () => caselle, ottavaScelta, linee: () => linee, postoOttave, lineaSotto: (x, y) => !!lineaSotto(x, y), sottoOttava, scelta: () => { const q = cambioScelto(); return q && { voce: q.v, misura: q.m, posizione: raz(q.p), chiave: q.chiave }; } };
  // Un altro nome per la stessa altezza, dal menu del tasto destro.
  function altroNome(n, nome) { manda(o, 'unsel all'); manda(o, `sel note ${n.v} ${n.m} ${n.a} ${n.k}`); manda(o, `pitch = ${daMostrare(nome, n, n.k)}`); motore.avanza(0); }
  let parti = null;
  if (riquadro) {
    parti = attaccaBach({ base, attivo, musicaVera, consegnata, manda, indirizzi, sullaVera, sotto, nomeVero, scriviNome: altroNome }); via.push(parti.smetti);
    const occhio = new ResizeObserver(() => parti.segui()); if (base.pannello?.selezione) { occhio.observe(base.pannello.selezione); via.push(() => occhio.disconnect()); }
  }
  via.push(attaccaImmagine(base));
  let attesa = 0, calma = 0, visti = '';
  function dopo() {
    attesa = 0; if (fine.signal.aborted) return;
    const t = marker(); if (t !== visti) { visti = t; try { rimetti(); } catch (e) { base.avvisa(e.message); } aspetto(); }
    // L'inspector chiede di rileggere il brano: si rimette in pari quando la mano si ferma.
    if (!presa) { clearTimeout(calma); calma = setTimeout(() => { if (!fine.signal.aborted) parti?.segui(); }, 120); }
  }
  if (riquadro) {
    if (globalThis.document) document.fonts.load('28px Bravura', '\uE050').then(() => riquadro.livello?.chiedi());
    // Un clic altrove, chiunque lo prenda, lascia la chiave. Dopo il livello, che ascolta per primo.
    riquadro.tela.parentElement.addEventListener('pointerdown', (e) => { if (!tirata && e.target === riquadro.tela) { scegliChiave(null); if (!lineaSotto(e.offsetX, e.offsetY)) scegliSegno(null); } }, { capture: true, signal: fine.signal });
    via.push(riquadro.livello.aggiungi(gesti), riquadro.livello.aggiungi(suSegno), riquadro.livello.aggiungi(suChiave), riquadro.livello.aggiungi({ disegna(c, W, H) { disegna(c, W, H); disegnaOttave(c, W); scriviNome(c, W, H); } }));
    via.push(motore.su('cambio', (x) => { if (x === o) attesa ||= requestAnimationFrame(dopo); }));
  }
  dopo();
  return () => { fine.abort(); cancelAnimationFrame(attesa); clearTimeout(calma); via.forEach((f) => f?.()); for (const x of coppia.map((q) => q.o)) if (x) motore.distruggi(x); if (nascosto) motore.distruggi(nascosto); if (nomi) motore.distruggi(nomi); delete base.chiavi; delete base.chiaveA; delete base.ottavaA; };
}
