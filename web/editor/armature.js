// armature.js — cambi di armatura a metà brano in bach.score, che di suo ha un'armatura sola per voce.
// Il dato è un marker di bach («key-DM», uno per voce, all'inizio della misura); come si passa dalla musica vera
// a quella sul rigo è in tonalita.js. bach riserva il posto dei segni e la pagina li scrive.
// Come per le chiavi, tutto lavora solo se il brano ne ha bisogno, anche a editor spento.
//
//   base.cambiaArmatura(misura, 'Eb', { voci: [1] })     -> { ok, errore }; senza voci, tutte; null toglie il cambio.
//       Con { muto: true } l'errore non si scrive sullo score, per chi lo mostra da sé
//       Lo stesso con un messaggio di bach: addmarker [voce misura 0] key-EbM
//   base.armaturaA({ voce, misura, posizione })          l'armatura che vale lì: 'EbM'
//   base.armature    cambi() [ { voce, misura, nome } ], attive(), musicxml(testo) con i segni <key>, disegnate()
import { conArmatura, alteraNome, armatura, cambi as leggiCambi, centsDi, componi, disegno, eMostrata, larghezza, LARGO, mettiArmatura, mostrata, nomeDi, segno, spezza, vera } from './tonalita.js';
import { accordi, leggi, mostrata as conChiavi, numero, scrivi, vera as senzaChiavi, voci } from './mostrato.js';
import { leggiBrano, proteggi, unisci } from '../condividi.js';
import { leggiFermo } from '../script/llll.js';

const DOPO_CHIAVE = 4.35, DOPO_ARMATURA = .7;   // a inizio rigo: dove comincia l'armatura e il vuoto che la segue, in spazi, come in bach
const MARGINE = .6, VUOTO = .5;   // fra stanghetta e armatura, e fra armatura e ciò che segue
const SPAZI_CHIAVE = 12;     // quelli di chiavi.js

// bach disegna le alterazioni con il font «Accidentals», che qui è fatto di segni vuoti: tiene il posto, non si vede
// nemmeno quando la nota è scelta, e il segno giusto lo scrive la pagina. Creato con fontTools: 464 segni senza contorno.
const FONT = 'Accidentals', SENZA_SEGNI = 'd09GRgABAAAAAALwAAoAAAAABswAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAABPUy8yAAABXAAAADAAAABgZfkPWmNtYXAAAAGUAAAA8wAABLKEzAZCZ2x5ZgAAApAAAAABAAAAAQAAAABoZWFkAAAA9AAAADYAAAA2LcPVHmhoZWEAAAEsAAAAGwAAACQDIgEuaG10eAAAAYwAAAAGAAAABgH0AABsb2NhAAACiAAAAAYAAAAGAAAAAG1heHAAAAFIAAAAEwAAACAAAwACbmFtZQAAApQAAABNAAAAWjkzReRwb3N0AAAC5AAAAAwAAAAgAAMAAAABAAAAAQAA9+gjGF8PPPUAAwPoAAAAAOdWyh8AAAAA51bKHwAAAAAAAAAAAAAAAwACAAAAAAAAeJxjYGRgYFb4b8HAwPiFAQIYGVABIwBAwQJTAHicY2BkYGBgYoABBAsKAACXAAYAeJxjYGb8wjiBgZWBhYEAaGBgWB/AoOAF49sDAZBS+M3ErADiA8kTaFqA4gBNhgbDAfQAAAAAAAB4nGNgYGBiYGBgBmIRIMkIpllY5gFpNwYHBlYGNoZ6hv+MhozBjBWMk5iOM91lXsl8QEFEQUpBTkFJQU3BQMFKwUVhjaKSEpMSmxK/kqCSlJKckraSh1KCUqrqqQ//f/z/zfT/P9A8BYYFQHOCwOYcY7oBNkdYQUJBRkEBbI4lTnNSgOYoAM1hBJvD8O8CEHf+ywex/0T8cWSAgvu3718Eknvvh967f/f/3d93P939cPf53cd3r93deXchA8MtcwYGdpBvGRncGFmA1AGQLsZ9UPoY4wnGM4wXwOwLDDgA4y4IZi4DmzMKR+EopCsEACs4UlgAAAAAAAAAAAAAAAAAeJwtiEEKgCAURJ9mRBEtO0oHceHehbgRPoj//n2jBzPMGyDw4Jg41q8nns1swYXdnoPz356LO6kMiaVqy52EIgxLpFDNGpn+AvtCCo4AAAB4nGNgZsALAAB9AAQ=';
// Per ogni alterazione (ottavi di tono) i segni di Bravura e la distanza fra l'origine e il bordo destro del posto che
// bach riserva, in spazi del rigo: misurate sul disegno di bach.
const A = { bb: [0xE264, 1.55], b: [0xE260, .825], d: [0xE280, .85], v: [0xE273, .845], bbA: [0xE278, 1.61], db: [0xE281, 1.718], bv: [0xE271, .907], bA: [0xE270, .675], n: [0xE261, .675], A: [0xE272, .825], q: [0xE282, .717], qA: [0xE275, .8], s: [0xE262, .989], sA: [0xE274, 1.043], sq: [0xE283, 1.198], xv: [0xE277, .958], x: [0xE263, 1.127] };
const con = (k, dx) => [A[k][0], dx];
const SEGNI = { '-12': [con('bb', 2.27), A.b], '-10': [con('bb', 2.303), A.d], '-9': [con('bb', 2.32), A.v], '-8': [A.bb], '-7': [A.bbA], '-6': [A.db], '-5': [A.bv], '-4': [A.b], '-3': [A.bA], '-2': [A.d], '-1': [A.v], 0: [A.n], 1: [A.A], 2: [A.q], 3: [A.qA], 4: [A.s], 5: [A.sA], 6: [A.sq], 7: [A.xv], 8: [A.x], 9: [con('x', 1.803), A.A], 10: [con('x', 1.823), A.q], 12: [con('x', 2.095), A.s] };
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

export function attacca(base) {
  const { motore, oggetto: o, riquadro } = base, via = [], fine = new AbortController();
  const chiedi = (m) => motore.chiedi(o, m)?.[0]?.[1] ?? '';
  const manda = (m) => { const r = motore.invia(o, 0, m); if (r.esito) throw new Error(r.errore || 'bach refused the message'); };
  const opzioni = () => ({ divisione: Number(motore.leggi(o, 'tonedivision')) || 2 });
  via.push(base.traduci({ mostrata: (t) => mostrata(t, opzioni()), vera: (t) => vera(t, opzioni()) }, { prima: true }));

  // Il testo sullo schermo, letto una volta sola per disegno.
  let fresco = null;
  const testoOra = () => { if (fresco === null) { fresco = unisci(leggiBrano(motore, o)); setTimeout(() => { fresco = null; }); } return fresco; };

  // ---- Lo stato, riletto quando bach cambia marker, chiavi o armature
  let letti = null, stato = { attive: false, lista: [], keys: [], partenza: [], mie: new Set() };
  const firma = () => `${chiedi('dump markers')}${chiedi('dump keys')}${chiedi('dump clefs')}`;
  function leggiStato() {
    const t = firma(); if (t === letti) return stato;
    letti = t; const testa = leggi(chiedi('dump header')), mk = testa.find((e) => Array.isArray(e) && e[0] === 'markers') ?? [], keys = (testa.find((e) => Array.isArray(e) && e[0] === 'keys') ?? []).slice(1);
    const attive = eMostrata(t), lista = attive ? leggiCambi(chiedi('dump header')) : [], partenza = [...keys];
    for (const m of mk.slice(1)) { const x = /^armatura-([^-]+)-([^-]+)$/.exec(m[1]); if (x) partenza[Number(m[0][0]) - 1] = x[2]; }
    return stato = { attive, lista, keys, partenza, mie: new Set(mk.slice(1).filter((m) => /^armatura-/.test(m[1])).map((m) => Number(m[0][0]))) };
  }
  const attive = () => leggiStato().attive;
  function armaturaA({ voce = 1, misura = 1 } = {}) {
    const s = leggiStato(), c = s.lista.findLast((x) => x.voce === Number(voce) && x.misura <= Number(misura));
    return armatura(c?.nome ?? s.partenza?.[voce - 1] ?? s.partenza?.at(-1))?.nome ?? 'CM';
  }
  base.armaturaA = armaturaA;

  // Consegna un testo al posto dell'ultimo passo, così la riparazione si annulla insieme alla modifica che l'ha chiesta.
  // Non «droplastundo» dopo: con la lista di annulla piena (50 passi) non unisce più.
  function alPosto(testo) { manda('undo'); manda(proteggi(testo)); motore.avanza(0); }

  // Uno score appena arrivato con dei «key-…», o con un cambio di chiave e un'armatura che bach conterebbe male, si mostra come si deve.
  function rimetti() {
    if (motore.occupato(o) || base.ascolto?.staSuonando?.(o)) return;
    const testo = base.testo(), giusto = conChiavi(mostrata(testo, opzioni()), { spazio: SPAZI_CHIAVE }), ora = firma();
    const testa = (t) => { const l = leggi(t).slice(1).filter((e) => Array.isArray(e) && (e[0] === 'keys' || e[0] === 'markers')); return JSON.stringify(l.map((e) => (e[0] === 'keys' ? e : e.slice(1).map((m) => [Number(m[0]?.[0]), Number(m[0]?.[1]), m[1]]).filter((m) => /^(key|armatura)-/.test(m[2])).sort()))); };
    if (testa(giusto) === testa(base.testo({ mostrato: true })) || ora === rotto) return;
    rotto = ora; alPosto(giusto); letti = null;
  }
  let rotto = null;

  // ---- Custode. Un messaggio di bach può togliere o spostare un cambio senza passare dall'editor (deletemeasures, clearmarkers,
  // insertvoice, una legatura tolta): le note sul rigo resterebbero scritte per l'armatura o la chiave di prima, e si leggerebbero
  // altezze false. Il numero che bach dà a ogni accordo non cambia: per ognuno si ricorda che cosa si vede e che nota è davvero.
  let noti = new Map(), vociNote = [], testoNoto = null;   // numero dell'accordo -> { voce, visti, veri }; per voce, l'armatura di partenza e i cambi
  const nomiDi = (x) => x.note.map((n) => n[0]);
  function custodisci() {
    if (!/\b(armatura|chiave)-/.test(firma()) && !noti.size) return false;
    if (motore.occupato(o) || base.ascolto?.staSuonando?.(o)) return false;
    const t = testoOra(); if (t === testoNoto) return false;
    const suoni = (l) => [...accordi(l)].filter((x) => x.note.length), mostrato = leggi(t), viste = suoni(mostrato), id = motore.accordi(o, 0); if (viste.length !== id.length) return false;
    const giusto = leggi(vera(senzaChiavi(t), opzioni())), lette = suoni(giusto), vecchia = new Map(); let storte = false;
    lette.forEach((x, i) => {
      const n = noti.get(id[i].id); if (!n) return; if (!vecchia.has(x.v)) vecchia.set(x.v, n.voce);
      if (n.visti.join() !== nomiDi(viste[i]).join() || n.veri.join() === nomiDi(x).join()) return;
      x.note.forEach((q, k) => { q[0] = n.veri[k]; }); storte = true;
    });
    const s = leggiStato(), testa = (l, nome) => l.find((e) => Array.isArray(e) && e[0] === nome), keys = testa(giusto, 'keys'), quante = voci(giusto).length;
    for (let v = 1; v <= quante; v++) {
      const da = vociNote[vecchia.get(v) - 1], ora = testa(mostrato, 'keys')?.[v] ?? 'CM'; if (!keys || !da?.finta) continue;
      const parte = ora !== 'CM' ? ora : s.mie.has(v) && vecchia.get(v) === v ? null : da.partenza;   // scritta adesso da chi usa bach, oppure quella che si è persa
      if (parte && armatura(keys[v])?.nome !== armatura(parte)?.nome) { keys[v] = parte; storte = true; }
    }
    // Se le voci sono cambiate di posto, i cambi seguono le loro note.
    if (quante !== vociNote.length && vecchia.size && [...vecchia].some(([v, q]) => v !== q)) {
      const mk = testa(giusto, 'markers'); if (mk) { for (let i = mk.length - 1; i > 0; i--) if (/^(key|clef)-/.test(mk[i][1])) mk.splice(i, 1); for (const [v, q] of vecchia) for (const m of vociNote[q - 1]?.cambi ?? []) mk.push([[String(v), ...m[0].slice(1)], ...m.slice(1)]); storte = true; }
    }
    if (storte) { alPosto(conChiavi(mostrata(scrivi(giusto), opzioni()), { spazio: SPAZI_CHIAVE })); letti = null; fresco = null; ricorda(); return true; }
    ricorda(t, mostrato, viste, lette, id, giusto); return false;
  }
  function ricorda(t = testoOra(), mostrato = leggi(t), viste = null, lette = null, id = motore.accordi(o, 0), giusto = leggi(vera(senzaChiavi(t), opzioni()))) {
    testoNoto = t; noti = new Map(); vociNote = []; if (!/\b(armatura|chiave)-/.test(firma())) return;
    viste ??= [...accordi(mostrato)].filter((x) => x.note.length); lette ??= [...accordi(giusto)].filter((x) => x.note.length);
    viste.forEach((x, i) => { if (id[i]) noti.set(id[i].id, { voce: x.v, visti: nomiDi(x), veri: nomiDi(lette[i]) }); });
    const s = leggiStato(), mk = giusto.find((e) => Array.isArray(e) && e[0] === 'markers') ?? [], k = giusto.find((e) => Array.isArray(e) && e[0] === 'keys') ?? [];
    vociNote = voci(giusto).map((_, i) => ({ finta: s.mie.has(i + 1), partenza: k[i + 1] ?? 'CM', cambi: mk.slice(1).filter((m) => /^(key|clef)-/.test(m[1]) && Number(m[0][0]) === i + 1) }));
  }
  const serve = (t) => /\bkey-/.test(t) || (/\b(clef|chiave)-/.test(t) && !/\barmatura-/.test(t) && (leggiStato().keys.some((k) => armatura(k)?.quinte)));

  // ---- Aspetto: il font vuoto e il posto dell'armatura a inizio rigo, solo finché servono
  let primaDi = null, posto = 0, inizioRigo = null;
  function aspetto() {
    const si = attive();
    if (si && !primaDi) {
      const f = motore.leggi(o, 'accidentalsfont'); primaDi = { font: f === FONT ? 'Bravura' : f, posto: f === FONT ? 0 : Number(motore.leggi(o, 'additionalstartpad')) || 0 };
      motore.cambia(o, 'accidentalsfont', FONT);
    } else if (!si && primaDi) { motore.cambia(o, 'accidentalsfont', primaDi.font); motore.cambia(o, 'additionalstartpad', String(primaDi.posto)); primaDi = null; posto = 0; }
  }

  // ---- Il comando
  const nomeScritto = (x, k) => base.musica()[x.v - 1][x.m - 1].accordi[x.a - 1].note[k].nome;
  function cambiaArmatura(misura, nome, { voci: quali = null, muto = false } = {}) {
    const male = (errore) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; };
    let testo; try { testo = mettiArmatura(base.testo(), { misura, nome, voci: quali }, nomeScritto); } catch (e) { return male(e.message); }
    const scelti = base.scelta(), r = base.azione([proteggi(testo)], { muto });
    if (r.ok) { letti = null; fresco = null; aspetto(); base.scegli(scelti); }
    return r;
  }
  via.push(base.offri('cambiaArmatura', cambiaArmatura));

  // ---- Che cosa c'è sullo schermo: per ogni accordo, l'alterazione vera delle note
  // Mentre si scorre o si ascolta la musica non cambia: si usa quella già letta, e appena ci si ferma si ricontrolla.
  let testoVisto = null, elenco = [], suoniVisti = 0, dominio = null, firmaVista = null, ferma = 0;
  function musicaMostrata(quanti) {
    const d = chiedi('getdomain'), f = firma(), scorre = d !== dominio || base.ascolto?.staSuonando?.(o), uguali = f === firmaVista && quanti === suoniVisti; dominio = d; firmaVista = f;
    if (scorre && uguali) { clearTimeout(ferma); ferma = setTimeout(() => riquadro.livello?.chiedi(), 150); return elenco; }
    const t = testoOra(); if (t === testoVisto) return elenco;
    // Senza lo spostamento delle chiavi restano le lettere vere, con l'alterazione dello score mostrato.
    const score = leggi(senzaChiavi(t)), aMeta = new Set(); testoVisto = t; elenco = []; suoniVisti = 0;
    for (const m of (score.find((e) => Array.isArray(e) && e[0] === 'markers') ?? []).slice(1)) if (/^clef-/.test(m[1]) && numero(m[0][2] ?? 0) > 0) aMeta.add(`${m[0][0]} ${m[0][1]}`);
    let voce = 0, misura = 0, tono = null, scritte = new Map(), legate = [];
    for (const [x, a] of conArmatura(score)) {
      if (x.v !== voce) { voce = x.v; misura = 0; legate = []; }
      if (x.m !== misura) { misura = x.m; scritte = new Map(); tono = armatura(armaturaA({ voce, misura })); }
      const conta = aMeta.has(`${voce} ${misura}`);
      const note = x.note.map((n) => {
        const s = spezza(spezza(n[0]) ? n[0] : nomeDi(Number(n[0]), undefined, opzioni().divisione)), finta = s.alterazione, alterazione = finta + (a ? segno(s.lettera, a) : 0), riga = s.lettera + s.ottava;
        // In una misura con un cambio di chiave a metà bach conta le righe del rigo, non le note: lì si guarda la nota vera.
        const serve = conta && (scritte.get(riga) ?? segno(s.lettera, tono)) !== alterazione && !legate.includes(riga + alterazione);
        if (conta) scritte.set(riga, alterazione);
        return { finta, alterazione, serve, legata: n[2] === '1' ? riga + alterazione : null };
      });
      if (!x.grazia) legate = note.map((n) => n.legata).filter(Boolean);
      suoniVisti += note.length ? 1 : 0; elenco.push({ v: voce, m: misura, a: x.a, t: x.t, grazia: x.grazia, note });
    }
    return elenco;
  }

  // ---- Disegno
  const colore = (n, altro) => { const v = (motore.leggi(o, n) ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  const numeri = (r) => r.map((l) => l.map(Number)), voceIn = (nome) => leggi(chiedi(`dump ${nome}`))[1]?.slice(1) ?? [];
  const chiaveA = (v, m) => base.chiavi?.cambi?.().findLast((x) => x.v === v && (x.m < m || (x.m === m && x.t < 1e-9)))?.chiave ?? voceIn('clefs')[v - 1] ?? 'G';
  let disegnate = [], scoperti = 0;   // scoperti: posti riservati da bach e rimasti senza segno, devono essere 0
  // Un'alterazione con il bordo destro in x. Le linee di base sono un punto sotto la nota, come fa bach con Bravura.
  function scriviSegno(c, alt, x, y, sp) {
    c.font = `${sp * 4}px Bravura`; c.textAlign = 'left';
    for (const [codice, dx] of SEGNI[alt] ?? SEGNI[Math.sign(alt) * 4]) c.fillText(String.fromCodePoint(codice), x - dx * sp, y + 1);
  }
  function scriviArmatura(c, segni, x, rigo) {
    for (const s of segni) { x += LARGO[s.segno] * rigo.sp; scriviSegno(c, s.segno, x, rigo.y1 - s.passo * rigo.sp / 2, rigo.sp); }
    return x;
  }
  function disegna(c, W, H) {
    disegnate = []; scoperti = 0; if (!attive()) return; if (!primaDi) aspetto();
    c.save(); c.textBaseline = 'alphabetic';
    try {
      const s = leggiStato(), misure = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1), sinistra = Number(leggi(chiedi('getdomainpixels'))[1]);
      const rigo = (v, m) => { const r = misure[v - 1]?.[m - 1]; if (!r) return null; const [[x0, x1], [y0, y1]] = numeri(r); return { x0, x1, y0, y1, sp: (y1 - y0) / 4 }; };
      // Le posizioni si chiedono solo per le misure che si vedono: chiederle tutte, in un brano lungo, si sente scorrendo.
      const id = motore.accordi(o, 0), suoni = musicaMostrata(id.length).filter((x) => x.note.length), visti = new Map();
      suoni.forEach((x, i) => {
        x.punti = null; x.id = id[i]?.id; x.scelto = id[i]?.scelto; const r = misure[x.v - 1]?.[x.m - 1]; if (!r || Number(r[0][1]) < sinistra - 1 || Number(r[0][0]) > W) return;
        if (!visti.has(x.v)) visti.set(x.v, []); visti.get(x.v).push(x);
      });
      for (const l of visti.values()) { const q = new Map(motore.posizioni(o, l[0].id, l.at(-1).id).accordi.map((a) => [a.id, a])); for (const x of l) x.punti = q.get(x.id) ?? null; }
      alterazioni(c, suoni, (x) => rigo(x.v, x.m), sinistra, W);
      cambiSulRigo(c, s, suoni, rigo, sinistra, W, H);
    } finally { c.restore(); }
  }

  function alterazioni(c, suoni, rigo, sinistra, W) {
    const normale = colore('accidentalcolor', '#000'), scelto = colore('selectioncolor', '#c0c'); let scelte = null;
    for (const x of suoni) {
      const p = x.punti, r = rigo(x); if (!p || !r || p.x < sinistra - 1 || p.x > W + 8 * r.sp) continue;
      const liberi = [...p.alterazioni]; let bordo = Math.min(...p.note.map((n) => n[0] - n[2] / 2));
      x.note.forEach((n, k) => {
        const [nx, ny, w] = p.note[k], scala = x.grazia ? Math.min(1, w / (1.25 * r.sp)) : 1, sp = r.sp * scala;
        // Il posto di bach per questa nota: stessa altezza, e in un unisono alterato l'ordine delle note.
        const i = liberi.findIndex((q) => Math.abs(q[1] + ALTO(n.finta) * sp - ny) < .3 * sp), q = i >= 0 ? liberi.splice(i, 1)[0] : null;
        if (!q && !n.serve) return;
        let col = normale; if (x.scelto) { scelte ??= new Map(base.scelta().map((a) => [`${a.voce} ${a.misura} ${a.indice}`, a.note])); const suoi = scelte.get(`${x.v} ${x.m} ${x.a}`); if (suoi && (!suoi.length || suoi.includes(k + 1))) col = scelto; }
        const destra = q ? q[2] : bordo - .25 * sp; if (!q) bordo = destra - 1.1 * sp;
        c.fillStyle = col; scriviSegno(c, n.alterazione, destra, ny, sp); disegnate.push([x.v, x.m, x.a, k + 1, n.alterazione, Math.round(destra), !!q]);
      });
      scoperti += liberi.length;
    }
  }

  // Sposta a destra dei pezzi di rigo [da, a, quanto] già disegnati da bach, ripulendo da dove comincia il primo fino a «fino».
  let foglio = null;
  function sposta(c, tela, d, pezzi, fino, y, h) {
    const [x0] = pezzi[0], px = (n) => Math.round(n * d), su = px(y), alto = Math.ceil(h * d), larga = px(fino) - px(x0); if (larga < 1 || pezzi.every(([da, a]) => a - da < 1)) return;
    foglio ??= document.createElement('canvas'); foglio.width = larga; foglio.height = alto; const f = foglio.getContext('2d'); f.drawImage(tela, -px(x0), (tela.su ?? 0) - su);
    c.save(); c.setTransform(1, 0, 0, 1, 0, -(tela.su ?? 0)); c.imageSmoothingEnabled = false; c.fillStyle = colore('bgcolor', '#fff'); c.fillRect(px(x0), su, larga, alto);
    c.drawImage(foglio, 0, 0, 1, alto, px(x0), su, larga, alto);
    for (const [da, a, quanto] of pezzi) { const w = px(a) - px(da); if (w > 0) c.drawImage(foglio, px(da) - px(x0), 0, w, alto, px(da + quanto), su, w, alto); }
    c.restore();
  }

  function cambiSulRigo(c, s, suoni, rigo, sinistra, W, H) {
    let pixel = null; const tutti = elenco, inizio = new Map(), tela = riquadro.tela, d = tela.width / W, col = colore('keysigcolor', '#000'), righeFatte = new Set();
    for (const v of s.mie) { const r = rigo(v, 1); if (r) inizio.set(v, { r, nome: s.partenza[v - 1] }); }
    for (const q of s.lista) {
      const r = rigo(q.voce, q.misura); if (!r || r.y0 === undefined) continue;
      if (r.x0 < sinistra + 1) { inizio.set(q.voce, { r, nome: q.nome }); continue; }   // uscita a sinistra: vale a inizio rigo
      if (r.x0 > W || righeFatte.has(`${q.misura} ${r.y0}`)) continue;
      righeFatte.add(`${q.misura} ${r.y0}`);
      const da = armatura(s.lista.findLast((x) => x.voce === q.voce && x.misura < q.misura)?.nome ?? s.partenza[q.voce - 1]), segni = disegno(chiaveA(q.voce, q.misura), da, armatura(q.nome));
      const largo = (larghezza(segni) + MARGINE + VUOTO) * r.sp, inMisura = suoni.filter((x) => x.m === q.misura && x.punti), t0 = Math.min(...inMisura.map((x) => x.t));
      // Il vuoto aperto da bach sta davanti alla prima nota. Ciò che c'è prima (metro, pause) si sposta a destra di altrettanto; una
      // pausa di tutta la misura, che bach mette in mezzo, si sposta della metà. Si ricopia dal disegno di bach, su un rigo pulito.
      const righe = tutti.filter((x) => x.m === q.misura && rigo(x.v, x.m)?.y0 === r.y0), pausa = righe.every((x) => !x.note.length) ? Number((pixel ??= leggiFermo(chiedi('dumpnotepixelpos')).slice(1))[q.voce - 1]?.[q.misura - 1]?.[0]?.[0]) : NaN;
      const destra = Math.min(...inMisura.filter((x) => Math.abs(x.t - t0) < 1e-9).map((x) => Math.min(...x.punti.note.map((n) => n[0] - n[2] / 2), ...x.punti.alterazioni.map((a) => a[0]))), r.x1);
      const x0 = r.x0 + .3 * r.sp, y = r.y0 - .4 * r.sp, h = r.y1 - r.y0 + .8 * r.sp, pezzi = pausa ? [[x0, pausa - 1.5 * r.sp, largo], [pausa - 1.5 * r.sp, pausa + 1.5 * r.sp, largo / 2]] : [[x0, destra - .15 * r.sp - largo, largo]];
      sposta(c, tela, d, pezzi, pausa ? pausa + 1.5 * r.sp + largo / 2 : destra - .15 * r.sp, y, h);
      c.fillStyle = col; const x = r.x0 + MARGINE * r.sp; scriviArmatura(c, segni, x, r); disegnate.push([q.voce, q.misura, q.nome, segni.length, Math.round(r.x0)]);
    }
    // A inizio rigo: la chiave e l'armatura del momento. Il posto si chiede a bach con additionalstartpad (punti a vzoom 100, dove
    // uno spazio del rigo è 6): cambia solo quando cambia l'armatura che sta lì.
    let serve = 0; inizioRigo = [...inizio].map(([v, x]) => [v, x.nome]);
    if (Number(leggi(chiedi('getdomain'))[1]) > 0) pulisciInizio(c, s, rigo, inizio, sinistra, H);
    for (const [v, { r, nome }] of inizio) {
      const segni = disegno(chiaveA(v, misuraInizio(rigo, v, sinistra)), null, armatura(nome)); if (s.mie.has(v)) serve = Math.max(serve, segni.length ? (larghezza(segni) + DOPO_ARMATURA) * 6 : 0);
      const chiave = base.chiavi?.fineChiave?.(v); c.fillStyle = col; scriviArmatura(c, segni, Math.max((base.chiavi?.inizioRigo?.(r) ?? 0) + DOPO_CHIAVE * r.sp, chiave ? chiave + .4 * r.sp : 0), r);
    }
    // Se un'altra voce ha un'armatura sua, quel posto c'è già.
    const gia = Math.max(0, ...s.keys.map((k, i) => (s.mie.has(i + 1) || !armatura(k)?.quinte ? 0 : (larghezza(disegno('G', null, armatura(k))) + DOPO_ARMATURA) * 6)));
    const nuovo = (primaDi?.posto ?? 0) + Math.max(0, serve - gia); if (Math.abs(nuovo - posto) > .01) { posto = nuovo; motore.cambia(o, 'additionalstartpad', String(Math.round(nuovo * 100) / 100)); }
  }
  // Scorrendo, bach sfuma le note solo fino alla fine della propria armatura: nel posto in più si copre ciò che resta sotto,
  // e si riscrivono le righe e le armature di bach delle altre voci.
  function pulisciInizio(c, s, rigo, inizio, sinistra, H) {
    const tutti = s.keys.map((_, i) => rigo(i + 1, misuraInizio(rigo, i + 1, sinistra))).filter(Boolean); if (!posto || !tutti.length) return;
    const sp = tutti[0].sp, da = Math.max((base.chiavi?.inizioRigo?.(tutti[0]) ?? 0) + 3.95 * sp, ...tutti.map((_, i) => (base.chiavi?.fineChiave?.(i + 1) ?? 0) + .1 * sp)), fino = sinistra - .1 * sp, sfuma = Math.max(da, fino - sp);
    const su = tutti[0].y0 - 3.2 * sp /* più su c'è il metronomo del momento, che bach lascia scritto */, giu = Math.min(H - 18, tutti.at(-1).y1 + 8 * sp), sfondo = colore('bgcolor', 'rgba(255,255,255,1)'), g = c.createLinearGradient(sfuma, 0, fino, 0);
    g.addColorStop(0, sfondo); g.addColorStop(1, sfondo.replace(/,[^,]*\)$/, ',0)')); c.fillStyle = sfondo; c.fillRect(da, su, sfuma - da, giu - su); c.fillStyle = g; c.fillRect(sfuma, su, fino - sfuma, giu - su);
    c.strokeStyle = colore('staffcolor', '#000'); c.lineWidth = 1; const righe = new Set();
    tutti.forEach((r, i) => {
      if (!inizio.has(i + 1)) inizio.set(i + 1, { r, nome: s.keys[i] }); if (righe.has(r.y0)) return; righe.add(r.y0);
      for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(da, r.y0 + k * sp + .5); c.lineTo(fino, r.y0 + k * sp + .5); c.stroke(); }
    });
  }
  // La misura che si vede per prima.
  function misuraInizio(rigo, v, sinistra) { let m = 1; for (let r; (r = rigo(v, m + 1)) && r.x0 < sinistra + 1;) m++; return m; }

  // ---- Frecce su e giù: il nome nuovo segue l'armatura del momento
  function frecce(e) {
    if (!attive() || e.altKey || !/^Arrow(Up|Down)$/.test(e.key) || e.ctrlKey || e.metaKey) return false;
    const scelti = base.scelta().filter((a) => !a.pausa); if (!scelti.length) return false;
    const quanto = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1200 : 200 / opzioni().divisione), musica = base.musica(), l = leggi(base.testo()), dove = new Map(scelti.map((a) => [`${a.voce} ${a.misura} ${a.indice}`, a.note]));
    for (const x of accordi(l)) { const k = dove.get(`${x.v} ${x.m} ${x.a}`); if (k) x.note.forEach((n, i) => { if (k.length && !k.includes(i + 1)) return;
      const nome = musica[x.v - 1][x.m - 1].accordi[x.a - 1].note[i].nome, s = spezza(nome); n[0] = e.shiftKey && s ? componi({ ...s, ottava: s.ottava + Math.sign(quanto) }) : nomeDi(centsDi(nome) + quanto, armatura(armaturaA({ voce: x.v, misura: x.m })), opzioni().divisione);
      const g = n.findIndex((y) => Array.isArray(y) && y[0] === 'graphic'); if (g > 0) n.splice(g, 1); }); }
    const r = base.azione([proteggi(scrivi(l))]); if (r.ok) base.scegli(scelti); return true;
  }

  // ---- MusicXML: bach scrive l'armatura di partenza, qui si aggiungono le altre
  function musicxml(testo) {
    const parti = voceIn('numparts').map(Number); return conArmature(testo, leggiStato().lista, parti);
  }

  // ---- Collegamenti
  base.armature = { cambi: () => leggiStato().lista, attive, musicxml, disegnate: () => disegnate, scoperti: () => scoperti, inizio: () => inizioRigo };
  if (base.chiavi) {
    base.chiavi.attivi?.push(attive);
    base.chiavi.perNota?.push((nome, d) => { if (!leggiStato().mie?.has(d.voce)) return nome; return alteraNome(nome, armatura(armaturaA(d)), -1); });
    base.chiavi.xml?.push(musicxml);
  }
  let attesa = 0, visti = '';
  function dopo() {
    attesa = 0; if (fine.signal.aborted) return;
    if (motore.occupato(o)) { attesa = requestAnimationFrame(dopo); return; }
    try { custodisci(); } catch (e) { base.avvisa(e.message); }
    const t = firma(); if (t === visti) return; visti = t;
    try { if (serve(t)) rimetti(); } catch (e) { base.avvisa(e.message); } visti = firma(); aspetto(); riquadro?.livello?.chiedi();
  }
  if (riquadro) {
    const vuoto = new FontFace(FONT, Uint8Array.from(atob(SENZA_SEGNI), (x) => x.charCodeAt(0)).buffer); document.fonts.add(vuoto);
    Promise.all([vuoto.load(), document.fonts.load('28px Bravura', '\uE262')]).then(() => { motore.disegna(o); riquadro.chiedi?.(); }, (e) => base.avvisa(`accidentals font: ${e.message}`));
    via.push(riquadro.livello.aggiungi({ disegna, prima: frecce }), motore.su('cambio', (x) => { if (x === o) attesa ||= requestAnimationFrame(dopo); }));
  }
  dopo();
  return () => { fine.abort(); clearTimeout(ferma); cancelAnimationFrame(attesa); via.forEach((f) => f?.()); delete base.armature; delete base.armaturaA; };
}
// Quanto sta sopra la nota il posto che bach riserva a ogni segno, in spazi del rigo.
const ALTO = (n) => ({ '-12': 1.75, '-10': 1.75, '-9': 1.75, '-8': 1.75, '-7': 1.75, '-6': 1.75, '-5': 1.75, '-4': 1.75, '-3': 1.75, '-2': 1.75, '-1': 1.75, 0: 1.417, 1: 2.417, 2: 1.383, 3: 2.417, 4: 1.417, 5: 2.417, 6: 1.55, 7: 2.417, 8: .583, 9: 2.417, 10: 1.383, 12: 1.417 }[n] ?? 1.417);

// Mette le armature nel MusicXML scritto da bach: parte per parte, in testa alla misura. Voci dello stesso rigo stanno
// nella stessa <part>: vale quella della prima.
export function conArmature(testo, lista, parti = []) {
  const inizio = []; let v = 1; for (const n of parti.length ? parti : [1]) { inizio.push([v, v + n]); v += n; }
  let p = 0;
  return testo.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => {
    const [da, a] = inizio[p] ?? [p + 1, p + 2]; p++; const suoi = lista.filter((c) => c.voce >= da && c.voce < a); let m = 0;
    return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => {
      m++; const q = suoi.find((c) => c.misura === m); if (!q) return M;
      const x = armatura(q.nome), segno_ = `<key><fifths>${x.quinte}</fifths><mode>${x.minore ? 'minor' : 'major'}</mode></key>`;
      // <key> va dopo <divisions> e prima di <time>: se la misura comincia con <attributes> si usa quello.
      const testa = /^<measure[^>]*>\s*(?:<print[\s\S]*?(?:\/>|<\/print>)\s*)?<attributes>/.exec(M);
      if (!testa) return M.replace(/^<measure[^>]*>/, (t) => `${t}<attributes>${segno_}</attributes>`);
      const fine = M.indexOf('</attributes>'), dentro = M.slice(testa[0].length, fine).replace(/<key[\s>][\s\S]*?<\/key>/, ''), div = /^\s*<divisions>[\s\S]*?<\/divisions>/.exec(dentro)?.[0] ?? '';
      return testa[0] + div + segno_ + dentro.slice(div.length) + M.slice(fine);
    });
  });
}
