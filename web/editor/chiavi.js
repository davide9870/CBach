// chiavi.js — cambi di chiave a metà brano in bach.score, che di suo ha una chiave sola per voce.
// Il dato è un marker di bach; come si passa dalla musica vera a quella sul rigo è in mostrato.js.
// Tutto ciò che c'è qui lavora solo se il brano ha un cambio, anche a editor spento: senza le chiavi
// disegnate le note spostate non si potrebbero leggere.
//
//   base.cambiaChiave({ voce, misura, posizione }, 'F')    -> { ok, errore }; null toglie il cambio che sta lì
//       Lo stesso con un messaggio di bach: addmarker [voce misura posizione] clef-F
//   base.chiavi    ciò che serve alle altre parti:
//     cambi()               [ { v, m, t, p, chiave, base } ]
//     alPunto(v, m, t)      la chiave che vale lì
//     fineChiave(voce)      la x dove finisce la chiave a inizio rigo, null se la scrive bach
//     larghezza(cambio)     quanto è larga la chiave disegnata, in punti
//     perNota               funzioni (nome, { voce, misura, posizione }) → nome, applicate prima dei gradi:
//                           chi cambia altro nello score mostrato (le armature) aggiunge qui la sua
//     attivi                funzioni () → vero se lo score mostrato non è la musica vera per un altro motivo
//     nomeVero(v, m, a, k)  il nome vero della nota k dell'accordo a
import { CHIAVI, accordi, cambi as leggiCambi, chiaviIniziali, conCambio, centsDi, leggi, mettiCambio, mostrata, nomina, scarto, spostaNome, vera } from './mostrato.js';
import { creaAttributi, leggiBrano, proteggi, unisci } from '../condividi.js';
import { completa, leggiNote } from '../ascolto/note.js';
import { testoRaz, raz, mostrato as nomeMostrato } from './base.js';
import { esporta } from '../esporta.js';
import { scriviLlll, testoLlll } from '../llll.js';
import { musicxml as conArchi } from '../legature-pagina.js';
import { creaLegature } from '../script/legature.js';

// ---- Tasti e misure
// I tasti che cambiano l'altezza delle note scelte: dopo un cambio li esegue bach sulla musica vera.
const ALTEZZE = (e, cmd, ctrl) => !e.altKey && ((/^Arrow(Up|Down)$/.test(e.key) && !cmd && !ctrl) || (/^[a-g]$/i.test(e.key) && ctrl && !cmd && !e.shiftKey) || (/^r$/i.test(e.key) && cmd && !ctrl));
const PICCOLA = .75;         // una chiave a metà rigo, rispetto a quella iniziale
const MARGINE = .5;          // fra la chiave e ciò che la segue, in spazi del rigo
const SPAZI = 12;            // spazi fissi che aprono il posto davanti alla nota
const DISEGNO = { lyricsaffectspacing: '3', lyricsalignment: '3', showlyricswordextensions: '0', legend: '0', showmarkers: '0' };
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? ''), SHIFT = 1, CMD = 2, CTRL = 4;
const CODICI = { ArrowUp: 0x110000, ArrowDown: 0x110001 };
let appunti = null;          // che cosa ha copiato l'ultimo Cmd C: 'misure' o 'altro'; gli appunti di bach sono uno solo per tutti

export function attacca(base) {
  const { motore, oggetto: o, riquadro, ascolto } = base, via = [], fine = new AbortController();
  const chiedi = (m, x = o) => motore.chiedi(x, m)?.[0]?.[1] ?? '';
  const manda = (x, m) => { const r = motore.invia(x, 0, m); if (r.esito) throw new Error(r.errore || 'bach refused the message'); };

  // ---- Lo score nascosto: ci si porta la musica vera, per suonarla, esportarla e farci lavorare bach
  const attributi = creaAttributi(motore, 'score'), portati = new Set(); let nascosto = 0, contenuto = '', nomi = 0;
  function copiaAttributi(x) {
    for (const n of Object.keys(attributi(o))) portati.add(n);
    for (const n of portati) { const v = motore.leggi(o, n); if (v !== motore.leggi(x, n)) motore.cambia(x, n, v); }
  }
  function copia() { const x = motore.crea('score'); motore.misura(x, 900, 400, 1); motore.invia(x, 0, 'inhibitundo 1'); return x; }
  function musicaVera() {
    nascosto ||= copia(); const testo = base.testo();
    if (testo !== contenuto) { copiaAttributi(nascosto); contenuto = ''; manda(nascosto, proteggi(testo)); motore.avanza(0); contenuto = testo; } else copiaAttributi(nascosto);
    return nascosto;
  }
  // Lo stesso testo come bach lo scrive, con un nome per ogni nota. Un altro oggetto: qui passano testi di ogni tipo.
  function conNomi(testo) {
    nomi ||= copia(); copiaAttributi(nomi); motore.cambia(nomi, 'outputpitchesgathered', '2');
    manda(nomi, proteggi(testo)); motore.avanza(0); return unisci(leggiBrano(motore, nomi));
  }

  // ---- I cambi. Si rileggono quando bach cambia i marker.
  let letti = null, lista = [];
  const marker = () => `${chiedi('dump markers')}${chiedi('dump clefs')}${chiedi('dump numparts')}`;
  function cambi() {
    const t = marker(); if (t === letti) return lista;
    letti = t; lista = /\bchiave-/.test(t) ? leggiCambi(leggi(chiedi('dump header'))) : [];
    return lista;
  }
  const attivi = [], attivo = () => cambi().length > 0 || attivi.some((f) => f());
  via.push(base.traduci({ vera: (t) => vera(nomina(t, conNomi)), mostrata: (t) => mostrata(nomina(t, conNomi), { spazio: SPAZI }) }));

  // Uno score appena arrivato con dei «clef-…», o con un'altra chiave di partenza, si mostra come si deve.
  function rimetti() {
    const t = marker(); if (!/\b(clef|chiave)-/.test(t) || motore.occupato(o) || ascolto?.staSuonando(o)) return false;
    const testa = leggi(chiedi('dump header')), iniziali = chiaviIniziali(testa), q = leggiCambi(testa);
    if (q.every((x) => x.base && x.base === iniziali[x.v - 1])) return false;
    if (q.some((x) => !CHIAVI[iniziali[x.v - 1]])) { if (rotto !== t) base.avvisa('Clef changes need a voice with a single staff'); rotto = t; return false; }
    const nuovo = mostrata(nomina(base.testo(), conNomi), { spazio: SPAZI });
    manda(o, proteggi(nuovo)); motore.avanza(0); manda(o, 'droplastundo'); letti = null; return true;
  }
  let rotto = null;
  // Le scritte invisibili, la legenda di bach (che direbbe nomi falsi) e i marker: solo finché servono.
  let primaDi = null;
  function aspetto() {
    const si = attivo();
    if (si && !primaDi) { primaDi = {}; for (const [n, v] of Object.entries(DISEGNO)) { const ora = motore.leggi(o, n); if (ora !== v) { primaDi[n] = ora; motore.cambia(o, n, v); } } }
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

  // ---- Dove stanno le note sullo schermo. Vale fino al prossimo disegno di bach.
  let mappa = null;
  function posti() {
    if (mappa) return mappa;
    const score = leggi(unisci(leggiBrano(motore, o))), id = motore.accordi(o, 0), px = leggi(chiedi('dumpnotepixelpos')).slice(1), misure = leggi(chiedi('dumpmeasurepixelpos')).slice(1), elenco = [];
    const perVoce = Map.groupBy(id, (a) => a.voce), punti = new Map();
    for (const l of perVoce.values()) for (const a of motore.posizioni(o, l[0].id, l.at(-1).id).accordi) punti.set(a.id, a);
    let i = 0; for (const [x, q] of conCambio(score, cambi())) elenco.push({ ...x, q, x: Number(px[x.v - 1]?.[x.m - 1]?.[x.a - 1]?.[0]), punti: x.note.length ? punti.get(id[i++]?.id) ?? null : null });
    return mappa = { elenco, misure };
  }
  const rigo = (v, m = 1) => { const r = posti().misure[v - 1]?.[m - 1]?.map((l) => l.map(Number)); return r && { x0: r[0][0], x1: r[0][1], y0: r[1][0], y1: r[1][1], sp: (r[1][1] - r[1][0]) / 4 }; };
  const alPunto = (v, m, t) => cambi().filter((q) => q.v === v && (q.m < m || (q.m === m && q.t <= t + 1e-9))).at(-1)?.chiave ?? leggi(chiedi('dump clefs')).flat().at(v) ?? 'G';

  // ---- Disegno
  const colore = (n, altro) => { const v = (motore.leggi(o, n) ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  let finiChiave = new Map(), disegnate = [];
  const corpo = (sp, scala = 1) => `${sp * 4 * scala}px Bravura`;
  const metro = globalThis.document?.createElement('canvas').getContext('2d');
  const largo = (chiave, sp, scala = 1) => { metro.font = corpo(sp, scala); return metro.measureText(CHIAVI[chiave].segno).width; };
  function disegna(c, W) {
    mappa = null; finiChiave = new Map(); disegnate = [];
    const q = cambi(); if (!q.length || motore.leggi(o, 'showclefs') === '0') return;
    const { elenco } = posti(), sinistra = Math.min(...leggi(chiedi('getdomainpixels')).slice(1, 2).map(Number)), inizio = new Map();
    c.textBaseline = 'alphabetic';
    for (const x of q) {
      const suo = rigo(x.v, x.m), primo = elenco.find((a) => a.q === x && a.v === x.v); if (!suo) continue;
      // Sta subito prima della prima nota che segue; se quella apre una misura, prima della stanghetta.
      let destra;
      if (primo && primo.t < 1e-9 && !primo.grazia) destra = primo.m > 1 ? rigo(x.v, primo.m).x0 - .3 * suo.sp : -Infinity;
      else if (primo?.punti) destra = Math.min(...primo.punti.alterazioni.map((r) => r[0]), ...primo.punti.note.map((n) => n[0] - n[2] / 2));
      else if (primo) destra = primo.x;
      else destra = base.posto({ voce: x.v, misura: x.m, posizione: x.p })?.x ?? Infinity;
      destra -= MARGINE * suo.sp;
      const w = largo(x.chiave, suo.sp, PICCOLA);
      if (destra - w < sinistra) { inizio.set(x.v, x); continue; }   // uscita a sinistra: vale all'inizio del rigo
      if (destra - w > W) continue;
      c.font = corpo(suo.sp, PICCOLA); c.fillStyle = colore('clefcolor', '#000'); c.textAlign = 'right';
      c.fillText(CHIAVI[x.chiave].segno, destra, suo.y1 - CHIAVI[x.chiave].linea * suo.sp); disegnate.push([x.v, x.chiave, Math.round(destra)]);
    }
    for (const [v, x] of inizio) {
      const r = rigo(v), sp = r.sp, da = INIZIO * sp, w = largo(x.chiave, sp), fino = Math.max(w, 2.9 * sp);
      if (x.chiave === x.base) continue;
      c.fillStyle = colore('bgcolor', '#fff'); c.fillRect(da - .2 * sp, r.y0 - 2.6 * sp, fino + .4 * sp, 9.4 * sp);
      c.strokeStyle = colore('staffcolor', '#000'); c.lineWidth = Math.max(.5, sp * .12);
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(da - .3 * sp, r.y0 + i * sp); c.lineTo(da + fino + .3 * sp, r.y0 + i * sp); c.stroke(); }
      c.fillStyle = colore('clefcolor', '#000'); c.font = corpo(sp); c.textAlign = 'left'; c.fillText(CHIAVI[x.chiave].segno, da, r.y1 - CHIAVI[x.chiave].linea * sp);
      finiChiave.set(v, da + w); disegnate.push([v, x.chiave, 'inizio']);
    }
  }
  const INIZIO = 1.2;

  // ---- Altezze vere, nota per nota
  const perNota = [];
  // dove: { v, m, t, q } come in posti()
  const daMostrare = (nome, d) => { const n = perNota.reduce((x, f) => f(x, { voce: d.v, misura: d.m, posizione: d.t }), nome); return d.q ? spostaNome(n, scarto(d.q.chiave, d.q.base)) : n; };
  const accordoVero = (v, m, a) => base.musica()[v - 1]?.[m - 1]?.accordi[a - 1];
  const nomeVero = (v, m, a, k) => accordoVero(v, m, a)?.note[k - 1]?.nome ?? null;
  function sotto(x, y) {
    let meglio = null, d = Infinity;
    for (const a of posti().elenco) a.punti?.note.forEach(([nx, ny, w], k) => { const q = Math.hypot((nx - x) / (w * .7), (ny - y) / (w * .5)); if (q <= 1 && q < d) { d = q; meglio = { ...a, k: k + 1 }; } });
    return meglio;
  }
  // Il nome di un'altezza in cents, come lo sceglierebbe bach in quella voce.
  const grafie = new Map();
  function grafia(cents, voce) {
    const tono = leggi(chiedi('dump keys')).flat()[voce] ?? 'CM', modo = ['tonedivision', 'accidentalspreferences', 'enharmonictable'].map((n) => motore.leggi(o, n)).join(), chiave = `${tono} ${modo} ${cents}`;
    if (!grafie.has(chiave)) { const s = leggi(conNomi(`score [ clefs G ] [ keys ${tono} ] [ [ [ [ 1 4 ] ] [ 1/4 [ ${cents} 100 ] ] ] ]`)); grafie.set(chiave, nominaUna([...accordi(s)][0].note[0][0], cents)); }
    return grafie.get(chiave);
  }
  const nominaUna = (nome, cents) => { const resto = cents - centsDi(nome); return Math.abs(resto) < 1e-7 ? nome : `${nome}${resto > 0 ? '+' : '-'}${Math.round(Math.abs(resto) * 50)}/10000t`; };

  // ---- Trascinare una testa: lo fa la pagina, contando sull'altezza vera
  let presa = null, detto = null;
  const passo = () => 200 / (Number(motore.leggi(o, 'tonedivision')) || 2);
  const gesti = {
    giu(x, y, e) {
      if (!attivo() || e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const n = sotto(x, y); if (!n) return false;
      const chi = (a) => `${a.v ?? a.voce} ${a.m ?? a.misura} ${a.a ?? a.indice}`; let scelti = base.scelta().filter((a) => !a.pausa);
      const dentro = scelti.some((a) => chi(a) === chi(n) && (!a.note.length || a.note.includes(n.k)));
      if (!dentro) { manda(o, 'unsel all'); manda(o, `sel note ${n.v} ${n.m} ${n.a} ${n.k}`); motore.avanza(0); scelti = [{ voce: n.v, misura: n.m, indice: n.a, note: [n.k] }]; }
      const dove = new Map(posti().elenco.map((a) => [chi(a), a])), note = [];
      for (const a of scelti) { const d = dove.get(chi(a)), vero = accordoVero(a.voce, a.misura, a.indice); for (const k of a.note.length ? a.note : vero.note.map((_, i) => i + 1)) note.push({ d, k, cents: centsDi(vero.note[k - 1].nome), nome: vero.note[k - 1].nome }); }
      presa = { y, sp: rigo(n.v, n.m).sp, note, ora: 0, passi: 0, prima: note.find((q) => q.d === dove.get(chi(n)) && q.k === n.k) }; return true;
    },
    trascina(x, y) {
      if (!presa) return;
      const s = passo(), quanto = Math.round((presa.y - y) / (presa.sp / 2) * (1200 / 7) / s) * s; if (quanto === presa.ora) return;
      // Dall'alto se si sale, dal basso se si scende: così le note di un accordo non si scambiano di posto.
      const verso = quanto > presa.ora ? -1 : 1, ordine = [...presa.note].sort((a, b) => verso * (a.cents - b.cents));
      for (const n of ordine) {
        const nome = quanto ? grafia(n.cents + quanto, n.d.v) : n.nome;
        manda(o, 'unsel all'); manda(o, `sel note ${n.d.v} ${n.d.m} ${n.d.a} ${n.k}`); manda(o, `pitch = ${daMostrare(nome, n.d)}`);
        if (presa.passi++) manda(o, 'droplastundo');
        if (n === presa.prima) detto = nome;
      }
      presa.ora = quanto; for (const n of presa.note) manda(o, `sel note ${n.d.v} ${n.d.m} ${n.d.a} ${n.k}`); motore.avanza(0);
    },
    su() { if (presa?.passi && !presa.ora) manda(o, 'undo'); presa = null; aggiornaNome(); },
    muove(x, y) { if (!attivo()) return false; const n = sotto(x, y), t = n ? nomeVero(n.v, n.m, n.a, n.k) : null; if (t !== detto) { detto = t; riquadro.livello.chiedi(); } return false; },
  };

  // ---- Tasti che cambiano altezza, copia e incolla: bach li esegue sulla musica vera
  const tastoBach = (e) => { const cmd = MAC ? e.metaKey : e.ctrlKey, ctrl = MAC ? e.ctrlKey : e.metaKey; return { cmd, ctrl, codice: CODICI[e.key] ?? e.key.toLowerCase().codePointAt(0), mod: (e.shiftKey ? SHIFT : 0) | (cmd ? CMD : 0) | (ctrl ? CTRL : 0) }; };
  function sullaVera(fai) {
    const scelti = base.scelta(), x = musicaVera(), sel = (a) => (a.note.length ? a.note.map((n) => `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`) : [`sel chord ${a.voce} ${a.misura} ${a.indice}`]);
    manda(x, 'unsel all'); for (const m of scelti.flatMap(sel)) manda(x, m);
    contenuto = ''; fai(x); motore.avanza(0);
    const r = base.azione([proteggi(unisci(leggiBrano(motore, x)))]); if (r.ok) base.scegli(scelti); return r;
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
    if (ALTEZZE(e, cmd, ctrl)) { if (!base.scelta().some((a) => !a.pausa)) return false; sullaVera((x) => motore.tasto(x, codice, mod, 0)); aggiornaNome(); return true; }
    if (cmd && !ctrl && !e.altKey && !e.shiftKey && /^[cxvd]$/.test(l)) return misure(l);
    return false;
  };

  // ---- Il nome vero: in basso a destra sotto il puntatore, e in cima all'inspector di bach
  const scritta = globalThis.document?.createElement('p');
  if (scritta) { scritta.className = 'editor-nome-vero'; scritta.style.cssText = 'margin:0 0 6px;padding:4px 6px;font:12px/1.4 Arial,Helvetica,sans-serif;background:#fff8d6;color:#1a1a1a;border:1px solid #d8c778'; scritta.hidden = true; }
  function aggiornaNome() {
    const casa = base.pannello?.selezione; if (!scritta || !casa) return;
    const scelti = attivo() ? base.scelta().filter((a) => !a.pausa) : [], note = scelti.flatMap((a) => a.accordo.note.filter((_, i) => !a.note.length || a.note.includes(i + 1)));
    scritta.hidden = !note.length; if (!note.length) return;
    if (casa.firstChild !== scritta) casa.prepend(scritta);
    scritta.textContent = `Real pitch: ${note.slice(0, 8).map((n) => `${nomeMostrato(n.nome)} (${Math.round(n.cents * 100) / 100} cents)`).join(', ')}${note.length > 8 ? '…' : ''}. The pitch below only places the note on the staff.`;
  }
  function scriviNome(c, W, H) {
    if (!detto || !attivo()) return;
    c.font = '12px Arial, Helvetica, sans-serif'; c.textAlign = 'right'; c.fillStyle = '#777'; c.fillText(nomeMostrato(detto), W - 10, H - 22);
  }

  // ---- Ascolto: le note escono dallo score mostrato, l'altezza viene da quella vera
  function altezzeVere(note, x) {
    if (x !== o || !attivo()) return note;
    const giuste = completa(motore.note(musicaVera()).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
    if (giuste.length !== note.length) throw new Error('clef changes: the notes do not match');
    return note.map((n, i) => ({ ...n, cents: giuste[i].cents, breakpoints: giuste[i].breakpoints }));
  }
  if (ascolto) { ascolto.modificatori.unshift(altezzeVere); via.push(() => { const i = ascolto.modificatori.indexOf(altezzeVere); if (i >= 0) ascolto.modificatori.splice(i, 1); }); }

  // ---- File: con le altezze vere
  // bach scrive il MusicXML dalla musica vera, con le legature; qui si aggiungono i segni <clef>.
  function musicxml() {
    const x = musicaVera(), testo = new TextDecoder().decode(conArchi(motore, creaLegature(motore, x, 'score')));
    return new TextEncoder().encode(conChiavi(testo, cambi(), righiDi()));
  }
  const righiDi = () => leggi(chiedi('dump numparts')).flat(2).slice(1).map(Number);
  const file = { txt: () => scriviLlll(motore, musicaVera(), 'txt'), llll: () => scriviLlll(motore, musicaVera(), 'llll'), mid: () => esporta(motore, musicaVera(), 'midi'), musicxml };
  // Le voci di «Export» restano le stesse: dopo un cambio di chiave la scelta passa alla copia nostra, nascosta.
  const barra = base.documento?.elemento, menu = barra?.querySelector('select');
  if (menu) {
    const mie = {}, di = (v) => /\((\.\w+)\)/.exec(v.textContent)?.[1]?.slice(1) ?? (/^MIDI/.test(v.textContent) ? 'mid' : null);
    for (const [estensione, crea] of Object.entries(file)) { base.documento.aggiungiEsportazione({ etichetta: `real pitches ${estensione}`, estensione, crea }); mie[estensione] = menu.lastElementChild; mie[estensione].hidden = true; }
    barra.addEventListener('change', (e) => { if (e.target !== menu || !attivo()) return; const v = menu.selectedOptions[0], f = v && !v.hidden && di(v); if (f && mie[f]) menu.value = mie[f].value; }, { capture: true, signal: fine.signal });
    barra.addEventListener('click', (e) => { if (e.target.textContent !== 'Copy llll' || !attivo()) return; e.stopPropagation(); navigator.clipboard.writeText(testoLlll(motore, musicaVera())).then(() => { base.documento.stato.textContent = 'llll copied.'; }, (x) => { base.documento.stato.textContent = `Not copied: ${x.message}`; }); }, { capture: true, signal: fine.signal });
  }

  // ---- Collegamenti
  base.chiavi = { cambi, alPunto, fineChiave: (v) => finiChiave.get(v) ?? null, larghezza: (q) => largo(q.chiave, rigo(q.v).sp, PICCOLA), perNota, attivi, nomeVero, musicxml, file, disegnate: () => disegnate, nomeSotto: () => detto };
  let attesa = 0, visti = '';
  function dopo() {
    attesa = 0; if (fine.signal.aborted) return;
    const t = marker(); if (t !== visti) { visti = t; try { rimetti(); } catch (e) { base.avvisa(e.message); } aspetto(); }
    aggiornaNome();
  }
  if (riquadro) {
    if (globalThis.document) document.fonts.load('28px Bravura', '\uE050').then(() => riquadro.livello?.chiedi());
    via.push(riquadro.livello.aggiungi(gesti), riquadro.livello.aggiungi({ disegna(c, W, H) { disegna(c, W, H); scriviNome(c, W, H); } }));
    via.push(motore.su('cambio', (x) => { if (x === o) attesa ||= requestAnimationFrame(dopo); }));
  }
  dopo();
  return () => { fine.abort(); cancelAnimationFrame(attesa); via.forEach((f) => f?.()); scritta?.remove(); if (nascosto) motore.distruggi(nascosto); if (nomi) motore.distruggi(nomi); delete base.chiavi; };
}

// Mette le chiavi nel MusicXML scritto da bach: parte per parte, alla nota giusta. Voci dello stesso rigo
// stanno nella stessa <part>, divise da <backup>: la chiave si scrive una volta, nella prima.
export function conChiavi(testo, cambi, parti = []) {
  const inizio = []; let v = 1; for (const n of parti.length ? parti : [1]) { inizio.push([v, v + n]); v += n; }
  let p = 0;
  return testo.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => {
    const [da, a] = inizio[p] ?? [p + 1, p + 2]; p++; const suoi = cambi.filter((q) => q.v >= da && q.v < a); let m = 0, div = 1;
    if (!suoi.length) return P;
    return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => {
      m++; div = Number(/<divisions>(\d+)/.exec(M)?.[1] ?? div); const qui = suoi.filter((q) => q.m === m).sort((x, y) => x.t - y.t); if (!qui.length) return M;
      const segno = (q) => { const c = CHIAVI[q.chiave]; return `<attributes><clef><sign>${c.sign}</sign><line>${c.line}</line>${c.ottava ? `<clef-octave-change>${c.ottava}</clef-octave-change>` : ''}</clef></attributes>`; };
      const taglio = M.search(/<backup[\s>]/), prima = taglio < 0 ? M : M.slice(0, taglio), resto = taglio < 0 ? '' : M.slice(taglio); let t = 0;
      const fatto = prima.replace(/<note[\s>][\s\S]*?<\/note>/g, (n) => {
        let segni = ''; if (!/<chord\s*\/>/.test(n)) { while (qui.length && qui[0].t * 4 * div <= t + .01) segni += segno(qui.shift()); if (!/<grace/.test(n)) t += Number(/<duration>(\d+)/.exec(n)?.[1] ?? 0); }
        return segni + n;
      });
      return qui.length && !resto ? fatto.replace(/<\/measure>$/, `${qui.map(segno).join('')}</measure>`) : qui.length ? fatto + qui.map(segno).join('') + resto : fatto + resto;
    });
  });
}
