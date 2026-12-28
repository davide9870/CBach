// scorrimento-calcolo.js — il calcolo della musica che scorre: dal testo di uno
// score al testo dello score riscritto. Niente browser e niente motore: entra una
// llll, esce una llll, e a scriverla in bach pensa scorrimento.js.
//
//   const s = leggiScore(testo);
//   inserisci(s, { voce, misura, da, a, contenuto })   mette il contenuto al posto di ciò che
//        sta fra «da» e «a» (uguali: inserisce e basta; contenuto vuoto: toglie); il seguito scorre
//   togli(s, voce, [{ misura, posizione }])            toglie le note che cominciano lì
//   cambiaDurata(s, { voce, misura, posizione, durata })
//   cambiaMetro(s, misura, metro, { corte })   da lì al prossimo cambio di metro, in tutte le voci
//   togliMetro(s, misura)   il cambio che sta lì; un metro uguale a quello di prima è un cambio vero (RIPETUTO)
//   aggiungiMisure(s, dopo, quante)   togliMisure(s, da, a)   in tutte le voci
//   dividiGlissandi(s, voci, cents)   dopo che bach ha letto lo score riscritto: vedi in fondo
//   scriviScore(s)
//
// Un'operazione non permessa lancia un Errore con il testo in inglese per chi usa
// l'editor, e il testo di partenza non è toccato. Voci e misure si contano da 1.
//
// La musica di una voce diventa un elenco di eventi: accordi, pause e gruppi
// irregolari. Un gruppo è un pezzo solo: non si taglia. Le misure che dopo lo
// spostamento contengono esattamente ciò che contenevano restano scritte com'erano.

export class Errore extends Error {}
const no = (testo) => { throw new Errore(testo); };

// ---- Frazioni: [numeratore, denominatore], ridotte, denominatore positivo.
const mcd = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a); };
const fraz = (n, d) => { const g = mcd(n, d) || 1; return [n / g, d / g]; };
export const raz = (t) => { if (Array.isArray(t)) return fraz(...t); const m = /^(-?\d+)(?:\/(\d+))?$/.exec(String(t).trim()); if (!m || m[2] === '0') no(`Not a duration: ${t}`); return fraz(+m[1], +(m[2] ?? 1)); };
export const piu = ([a, b], [c, d]) => fraz(a * d + c * b, b * d);
export const meno = ([a, b], [c, d]) => fraz(a * d - c * b, b * d);
const diviso = ([a, b], [c, d]) => fraz(a * d, b * c), per = ([a, b], n) => fraz(a * n, b);
export const segno = (x, y = ZERO) => Math.sign(x[0] * y[1] - y[0] * x[1]);
const ZERO = [0, 1], massimo = (l) => l.reduce((a, b) => (segno(b, a) > 0 ? b : a), ZERO);
export const testoRaz = ([a, b]) => (b === 1 ? `${a}` : `${a}/${b}`);
// Vero per le figure normali, puntate o legate: quelle fuori da un gruppo irregolare.
const regolare = ([, d]) => Number.isInteger(Math.log2(d));

// ---- llll: liste di liste, con ogni parola tenuta com'è scritta.
export function leggiLista(testo) {
  const parole = testo.match(/"(?:[^"\\]|\\[^])*"|`(?:[^\s\\]|\\[^])*|\[|\]|(?:[^\s[\]\\]|\\[^])+/g) ?? [], pila = [[]];
  for (const p of parole) {
    if (p === '[') { const l = []; pila.at(-1).push(l); pila.push(l); }
    else if (p !== ']') pila.at(-1).push(p);
    else if (pila.length > 1) pila.pop(); else no('Unbalanced brackets');
  }
  return pila.length === 1 ? pila[0] : no('Unbalanced brackets');
}
export const scriviLista = (x) => (Array.isArray(x) ? `[ ${x.map(scriviLista).join(' ')}${x.length ? ' ' : ''}]` : x);

const lista = Array.isArray, DURATA = /^-?\d+(\/\d+)?$/;
const campo = (l, nome) => l.find((x) => lista(x) && x[0] === nome);
export const foglia = (x) => lista(x) && typeof x[0] === 'string' && DURATA.test(x[0]);
export const pausa = (x) => x[0][0] === '-';
export const durataDi = (x) => raz(x[0].replace('-', ''));
export const nota = (x) => lista(x) && typeof x[0] === 'string' && x[0] !== 'slots' && x[0] !== 'name' && x.length > 1;
export const conDurata = (x, d, eraPausa = pausa(x)) => [(eraPausa ? '-' : '') + testoRaz(d), ...x.slice(1)];
const cheSegna = (l) => lista(l) && (l[0] === 'leveltype' || l[0] === 'tupletinfo');
// In «leveltype» il 16 dice che il livello è un gruppo irregolare. Scritto da noi, fa sì che
// bach tenga il gruppo intero anche dove di suo lo spezzerebbe sul quarto.
const GRUPPO = 16;
const irregolare = (l) => (Number(campo(l, 'leveltype')?.[1] ?? 0) & GRUPPO) !== 0;

// ---- Accordi
const legata = (n) => n[2] === '1';
export const conLegatura = (x, f) => x.map((n) => (nota(n) ? [n[0], n[1], f(n) ? '1' : '0', ...n.slice(3)] : n));
const tutteLegate = (x) => { const n = x.filter(nota); return n.length > 0 && n.every(legata); };
const altezze = (x) => x.filter(nota).map((n) => n[0]).sort().join(' ');
const glissa = (n) => { const b = lista(n) && campo(n, 'breakpoints'); return !!b && b.slice(1).some((p) => Number(p[1]) !== 0 || p.length > 3); };
export const glissato = (x) => x.some(glissa);
export const nudo = (x) => x.filter((c) => !lista(c) || nota(c)).map((n) => (nota(n) ? n.filter((c) => !lista(c) || (c[0] !== 'slots' && (c[0] !== 'breakpoints' || glissa(n)))) : n));
// Quando bach divide una nota con glissando ricopia su ogni pezzo il glissando intero.
const curve = (x) => x.filter(nota).map((n) => n[0] + scriviLista(campo(n, 'breakpoints') ?? [])).sort().join(' ');
const copiaDi = (x, y) => glissato(x) && curve(x) === curve(y);
// y continua x senza aggiungere nulla: le due figure sono una nota sola.
export function continua(x, y) {
  if (pausa(x) || pausa(y) || !tutteLegate(x) || altezze(x) !== altezze(y) || ((glissato(x) || glissato(y)) && !copiaDi(x, y))) return false;
  const slot = (z) => z.filter(nota).map((n) => [n[0], scriviLista(campo(n, 'slots') ?? [])]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, s]) => s);
  const a = slot(x), b = slot(y);
  return !y.slice(1).some((c) => lista(c) && !nota(c)) && b.every((s, i) => s === '[ ]' || s === a[i]);
}
export const fuse = (x, y) => { const lega = new Map(y.filter(nota).map((n) => [n[0], legata(n)])); return conDurata(conLegatura(x, (n) => lega.get(n[0])), piu(durataDi(x), durataDi(y))); };

// ---- Eventi: { dur, x } accordo o pausa, { dur, gruppo } gruppo irregolare. «prima»: le
// acciaccature che lo precedono. «t»: dov'era all'inizio. «da»: la misura da cui viene.
const suonaEv = (e) => (e.gruppo ? foglie(e.gruppo).some((x) => !pausa(x)) : !pausa(e.x));
const foglie = (l) => l.flatMap((x) => (foglia(x) ? [x] : lista(x) && !cheSegna(x) && !x.includes('g') ? foglie(x) : []));
const totale = (l) => foglie(l).reduce((s, x) => piu(s, durataDi(x)), ZERO);
// Dentro un gruppo contano le note e i gruppi annidati; i livelli delle sole travature no.
const contenuto = (l) => l.flatMap((x) => (!lista(x) || cheSegna(x) ? [] : foglia(x) || x.includes('g') ? [x] : irregolare(x) ? [contenuto(x)] : contenuto(x)));
const scriviGruppo = (l) => [['leveltype', String(GRUPPO)], ...l.map((x) => (foglia(x) || x.includes('g') ? x : scriviGruppo(x)))];

export function eventi(elementi, dove) {
  const fuori = []; let grazie = [], sciolte = [];
  const metti = (e) => { fuori.push({ ...e, prima: grazie, da: dove }); grazie = []; };
  const chiudi = () => { if (sciolte.length) { const g = sciolte; sciolte = []; metti({ dur: totale(g), gruppo: g }); } };
  const scendi = (l) => {
    for (const x of l) {
      if (!lista(x) || cheSegna(x)) continue;
      if (foglia(x)) {
        const d = durataDi(x); if (d[0] === 0) continue;
        // Figure irregolari senza un livello che le raccolga: il gruppo finisce dove i conti tornano.
        if (sciolte.length || !regolare(d)) { sciolte.push(x); if (regolare(totale(sciolte))) chiudi(); } else metti({ dur: d, x });
      } else if (x.includes('g')) (sciolte.length ? sciolte : grazie).push(x);
      else if (irregolare(x) && !sciolte.length) { const g = contenuto(x); metti({ dur: totale(g), gruppo: g }); }
      else scendi(x);
    }
  };
  if (irregolare(elementi)) { const g = contenuto(elementi); metti({ dur: totale(g), gruppo: g }); } else scendi(elementi);
  if (sciolte.length) metti({ dur: totale(sciolte), gruppo: sciolte });
  return { lista: fuori, coda: grazie };
}

// bach spezza sul quarto un gruppo che comincia in levare: le due metà finiscono e
// cominciano con la stessa nota legata (o con una pausa), e la prima da sola non è completa.
function ricuci(a, b) {
  const cuci = (l, m) => {
    const x = l.at(-1), y = m[0];
    if (foglia(x) && foglia(y)) return continua(x, y) ? [...l.slice(0, -1), fuse(x, y), ...m.slice(1)] : pausa(x) && pausa(y) ? [...l.slice(0, -1), conDurata(x, piu(durataDi(x), durataDi(y))), ...m.slice(1)] : null;
    if (foglia(x) || foglia(y) || x.includes('g') || y.includes('g')) return null;
    const dentro = cuci(x, y); return dentro && [...l.slice(0, -1), dentro, ...m.slice(1)];
  };
  const unita = massimo(foglie(a.gruppo).slice(0, -1).map(durataDi).filter(([n]) => n === 1));
  if (b.prima.length || (unita[0] && diviso(a.dur, unita)[1] === 1)) return null;
  const gruppo = cuci(a.gruppo, b.gruppo);
  return gruppo && { ...a, dur: piu(a.dur, b.dur), gruppo, tagli: [...a.tagli ?? [], a.dur], pezzi: [...a.pezzi ?? [a.gruppo], b.gruppo], fino: b.fino ?? b.da };
}
// Due pezzi con la durata forzata (forza-calcolo.js) sono una figura sola fino alla sua durata, non oltre.
const stessaFigura = (u, e) => { const a = u.x.forzata, b = e.x.forzata; return !a && !b || !!a && !!b && a.figura === b.figura && segno(piu(u.dur, e.dur), raz(a.figura)) <= 0; };
function compatta(l) {
  const fuori = [];
  for (const e of l) {
    const u = fuori.at(-1);
    if (u?.x && e.x && !e.prima.length && stessaFigura(u, e) && continua(u.x, e.x)) fuori[fuori.length - 1] = { ...u, dur: piu(u.dur, e.dur), x: Object.assign(fuse(u.x, e.x), { forzata: u.x.forzata }), fino: e.fino ?? e.da };
    else { const c = u?.gruppo && e.gruppo && ricuci(u, e); if (c) fuori[fuori.length - 1] = c; else fuori.push(e); }
  }
  return fuori;
}

// ---- Lo score
export function leggiMetro(metro) {
  let l = metro;
  if (typeof metro === 'string') { const m = /^\s*(\d+(?:\s*\+\s*\d+)*)\s*\/\s*(\d+)\s*$/.exec(metro); if (!m) no(`Not a time signature: ${metro}`); const n = m[1].split('+').map((x) => x.trim()); l = [n.length > 1 ? n : n[0], m[2]]; }
  const numeri = lista(l) ? [l[0]].flat().map(Number) : [], d = Number(l?.[1]);
  if (l?.length !== 2 || !numeri.length || numeri.some((n) => !Number.isInteger(n) || n < 1) || !Number.isInteger(d) || d < 1 || !regolare([1, d])) no(`Not a time signature: ${typeof metro === 'string' ? metro.trim() : scriviLista(lista(metro) ? metro.map((x) => (lista(x) ? x.map(String) : String(x))) : String(metro))}`);
  return { lista: [numeri.length > 1 ? numeri.map(String) : String(numeri[0]), String(d)], durata: fraz(numeri.reduce((a, b) => a + b, 0), d) };
}
const durataMetro = (l) => fraz([l[0]].flat().reduce((a, b) => a + Number(b), 0), Number(l[1]));
const misura = (l) => ({ info: l[0], corpo: l.slice(1), durata: durataMetro(l[0][0]) });
const vuota = (metro) => misura([[metro, []], [`-${testoRaz(durataMetro(metro))}`]]);
const stessoMetro = (a, b) => scriviLista(a.info[0]) === scriviLista(b.info[0]);

// Lo slot della durata forzata, se il brano ce l'ha, si segna sulla figura mentre si calcola.
function segnaForzate(testa, voci) {
  const slot = (testa.find((h) => h[0] === 'slotinfo') ?? []).slice(1).find((s) => lista(s) && /^"?force duration"?$/.test(campo(s, 'name')?.[1] ?? ''))?.[0]; if (!slot) return;
  for (const v of voci) for (const m of v.misure) for (const x of foglie(m.corpo)) for (const p of pausa(x) ? [x] : x.filter(nota)) { const f = campo(campo(p, 'slots') ?? [], slot)?.[1]; if (typeof f === 'string' && DURATA.test(f)) x.forzata = { slot, figura: f }; }
}
export function leggiScore(testo) {
  const [capo, ...r] = leggiLista(testo); if (capo !== 'score') no('This is not a score');
  const voce = (l) => lista(l) && (l.length === 0 || lista(l[0]) || DURATA.test(l[0]));
  const testa = r.filter((l) => lista(l) && !voce(l)), voci = r.filter(voce).map((v) => ({ misure: v.filter(lista).map(misura), coda: v.filter((x) => !lista(x)) }));
  segnaForzate(testa, voci); return { testa, voci };
}
export const scriviScore = (s) => ['score', ...s.testa.map(scriviLista), ...s.voci.map((v) => scriviLista([...v.misure.map((m) => [m.info, ...m.corpo]), ...v.coda]))].join(' ');

// Gli eventi delle misure da «primo» (contato da 0) a «ultimo» escluso, con la posizione da lì.
function svolgi(misure, primo, ultimo = misure.length) {
  let inizio = ZERO, resto = []; const tutti = [];
  for (let i = primo; i < ultimo; i++) {
    const m = misure[i], { lista: l, coda } = eventi(m.corpo, i), pieno = l.reduce((s, e) => piu(s, e.dur), ZERO), manca = meno(m.durata, pieno);
    if (segno(manca) < 0) no(`Measure ${i + 1} holds more music than its time signature allows`);
    if (segno(manca) > 0) l.push({ dur: manca, x: [`-${testoRaz(manca)}`, '0'], prima: [], da: i });
    if (resto.length) { l[0] = { ...l[0], prima: [...resto, ...l[0].prima], spurio: true }; } resto = coda;
    tutti.push(...l);
  }
  if (resto.length) tutti.push({ dur: ZERO, x: ['-0', '0'], prima: resto, da: ultimo - 1 });
  const uniti = compatta(tutti); for (const e of uniti) { e.t = inizio; inizio = piu(inizio, e.dur); }
  return uniti;
}
// Gli eventi che bastano da soli a riempire ogni misura, per riconoscerla se si ripresenta uguale.
function intere(ev) {
  const per = new Map(), rotte = new Set();
  for (const e of ev) { if (!per.has(e.da)) per.set(e.da, []); per.get(e.da).push(e); if ((e.fino ?? e.da) !== e.da) for (let i = e.da; i <= e.fino; i++) rotte.add(i); if (e.spurio) { rotte.add(e.da); rotte.add(e.da - 1); } if (!e.dur[0]) rotte.add(e.da); }
  return new Map([...per].filter(([i]) => i >= 0 && !rotte.has(i)).map(([i, l]) => [l[0], { i, l }]));
}

// Mette gli eventi nelle misure date. «originali»: gli eventi com'erano prima della modifica.
function componi(ev, originali, nuove, vecchie) {
  const uguali = intere(originali), coda = ev.slice(); let i = 0;
  return nuove.map((m, k) => {
    const era = i < coda.length && uguali.get(coda[i]);
    if (era && stessoMetro(vecchie[era.i], m) && era.l.every((e, j) => coda[i + j] === e)) {
      i += era.l.length;
      return { ...m, corpo: vecchie[era.i].corpo };
    }
    const corpo = []; let libero = m.durata;
    while (segno(libero) > 0 && i < coda.length) {
      const e = coda[i]; corpo.push(...e.prima);
      if (segno(e.dur, libero) <= 0) {
        if (e.gruppo) corpo.push(scriviGruppo(e.gruppo)); else if (e.dur[0]) corpo.push(conDurata(e.x, e.dur));
        libero = meno(libero, e.dur); i++; continue;
      }
      const resto = meno(e.dur, libero), seguito = { dur: resto, prima: [], da: -1 };
      if (e.gruppo) {
        // Permesso solo dove bach l'aveva già diviso: la stanghetta cade fra due pezzi interi.
        const q = (e.tagli ?? []).findIndex((x) => segno(x, libero) === 0);
        if (q < 0) no(`This would split a tuplet across the barline after measure ${m.numero ?? k + 1}`);
        corpo.push(...e.pezzi.slice(0, q + 1).map(scriviGruppo));
        const altri = e.pezzi.slice(q + 1), t = e.tagli.slice(q + 1).map((x) => meno(x, libero));
        // I pezzi che restano sono già separati: ognuno torna un gruppo a sé.
        let da = ZERO; coda.splice(i, 1, ...altri.map((g, j) => { const fino = t[j] ?? resto, d = meno(fino, da); da = fino; return { ...seguito, dur: d, gruppo: g }; }));
      } else {
        corpo.push(conDurata(pausa(e.x) ? e.x : conLegatura(e.x, () => true), libero));
        coda[i] = { ...seguito, x: pausa(e.x) ? e.x : seguitoDi(e.x) };
      }
      libero = ZERO;
    }
    if (segno(libero) > 0) corpo.push([`-${testoRaz(libero)}`]);
    // Acciaccature rimaste dopo l'ultima nota.
    if (k === nuove.length - 1) while (i < coda.length && !coda[i].dur[0]) corpo.push(...coda[i++].prima);
    return { ...m, corpo };
  });
}
// Il pezzo oltre la stanghetta resta forzato, se lo era.
const seguitoDi = (x) => { const y = nudo(x), i = y.findIndex(nota); return x.forzata ? y.map((n, k) => (k === i ? [...n.slice(0, 3), ['slots', [x.forzata.slot, x.forzata.figura]], ...n.slice(3)] : n)) : y; };
const fineMusica = (ev) => { let t = ZERO, fine = ZERO; for (const e of ev) { t = piu(t, e.dur); if (suonaEv(e)) fine = t; } return fine; };
// Una legatura di valore resta solo verso una nota uguale nell'accordo che ora segue.
function slega(e, dopo) {
  const x = e?.x ?? (e?.gruppo && foglie(e.gruppo).at(-1)); if (!x || pausa(x) || !x.some((n) => nota(n) && legata(n))) return e;
  const y = dopo?.x ?? (dopo?.gruppo && foglie(dopo.gruppo)[0]), ci = new Set(y && !pausa(y) ? y.filter(nota).map((n) => n[0]) : []), nuovo = conLegatura(x, (n) => legata(n) && ci.has(n[0]));
  if (scriviLista(nuovo) === scriviLista(x)) return e;
  const cambia = (l) => l.map((z) => (z === x ? nuovo : lista(z) && !foglia(z) ? cambia(z) : z));
  return e.x ? { ...e, x: nuovo, da: -1 } : { ...e, gruppo: cambia(e.gruppo), pezzi: e.pezzi?.map(cambia), da: -1 };
}

// ---- Inserire, togliere, cambiare durata
export function inserisci(s, { voce, misura: m, da, a = da, contenuto: nuovo = '' }) {
  // Subito dopo l'ultima misura: se ne aggiunge una, come quando la musica ci arriva da sola.
  if (s.voci[voce - 1]?.misure.length === m - 1 && m > 1) s = { ...s, voci: s.voci.map((x) => (x.misure.length === m - 1 ? { ...x, misure: finale(allunga(x.misure, m), m - 1) } : x)) };
  const v = s.voci[voce - 1] ?? no(`There is no voice ${voce}`), P = raz(da), Q = raz(a), primo = m - 1;
  if (!v.misure[primo]) no(`There is no measure ${m} in voice ${voce}`);
  if (segno(P) < 0 || segno(P, v.misure[primo].durata) >= 0 || segno(Q, P) < 0) no('This point is outside the measure');
  const { lista: dentro, coda } = eventi(typeof nuovo === 'string' ? leggiLista(nuovo) : nuovo, -1);
  if (coda.length) no('Grace notes need a note to follow');
  const lungo = dentro.reduce((t, e) => piu(t, e.dur), ZERO), era = svolgi(v.misure, primo);
  if (!dentro.length && segno(P, Q) === 0) no('There is nothing to insert');

  const prima = [], dopo = []; let t = ZERO;
  for (const e of era) {
    const inizio = t, fine = piu(t, e.dur); t = fine;
    if (segno(fine, P) <= 0 && segno(inizio, P) < 0) { prima.push(e); continue; }
    if (segno(inizio, Q) >= 0) { dopo.push(e); continue; }
    const sporge = segno(inizio, P) < 0, avanza = segno(fine, Q) > 0;
    if (e.gruppo && (sporge || avanza)) no('This point is inside a tuplet');
    // Prima del punto la nota resta, accorciata; ciò che ne avanza dopo diventa una pausa.
    if (sporge) prima.push({ ...e, da: -1, dur: meno(P, inizio), x: pausa(e.x) ? e.x : conLegatura(e.x, () => false) });
    if (avanza) dopo.push({ dur: meno(fine, Q), x: [`-${testoRaz(meno(fine, Q))}`, '0'], prima: [], da: -1 });
  }
  const sposta = meno(lungo, meno(Q, P));
  if (!regolare(P) || !regolare(Q)) no('This point is inside a tuplet');
  if (!regolare(sposta) && dopo.some(suonaEv)) no('The music after this point would no longer fit the beat: insert the whole tuplet');
  if (!regolare(sposta)) no('Insert the whole tuplet, not a part of it');

  const ev = [...prima, ...dentro, ...dopo], confini = new Set([prima.length - 1, prima.length + dentro.length - 1]);
  for (const i of confini) if (i >= 0 && ev[i]) ev[i] = slega(ev[i], ev[i + 1]);
  const vecchie = v.misure, nuove = vecchie.slice(primo).map((x, i) => ({ ...x, numero: m + i }));
  let posto = nuove.reduce((x, y) => piu(x, y.durata), ZERO); const serve = fineMusica(ev), eranoPari = s.voci.map((x) => x.misure.length === vecchie.length);
  while (segno(serve, posto) > 0) { const u = vuota(nuove.at(-1).info[0]); nuove.push({ ...u, numero: m + nuove.length }); posto = piu(posto, u.durata); }
  const scritte = componi(ev, era, nuove, vecchie), quante = primo + scritte.length;
  // La nota legata che arriva dalla misura prima: se ora segue altro, la legatura cade.
  const testaVoce = vecchie.slice(0, primo);
  if (primo && !prima.length && segno(P) === 0) testaVoce[primo - 1] = slegaMisura(testaVoce[primo - 1], ev[0]);
  const voci = s.voci.map((x, i) => (i === voce - 1 ? { ...x, misure: [...testaVoce, ...scritte] } : eranoPari[i] ? { ...x, misure: allunga(x.misure, quante) } : x));
  const F = piu(P, lungo);
  return { score: { ...s, voci: voci.map((x, i) => (eranoPari[i] && quante > vecchie.length ? { ...x, misure: finale(x.misure, vecchie.length) } : x)) }, punto: dove(scritte, F, m), voci: [{ voce, primo }] };
}
function slegaMisura(m, dopo) {
  const { lista: l } = eventi(m.corpo, 0), u = l.at(-1), n = u && slega(u, dopo); if (!u || n === u) return m;
  const x = u.x ?? foglie(u.gruppo).at(-1), y = n.x ?? foglie(n.gruppo).at(-1), cambia = (q) => q.map((z) => (z === x ? y : lista(z) && !foglia(z) ? cambia(z) : z));
  return { ...m, corpo: cambia(m.corpo) };
}
// La nota intera, con tutte le sue legature di valore, che contiene quel punto: { e, misura, da, a }.
function notaA(s, voce, m, posizione) {
  const { misure } = s.voci[voce - 1] ?? no(`There is no voice ${voce}`); let k = m - 1; if (!misure[k]) no(`There is no measure ${m} in voice ${voce}`);
  const legataPrima = (x) => { const u = foglie(x.corpo).at(-1); return u && !pausa(u) && tutteLegate(u); };
  while (k > 0 && legataPrima(misure[k - 1])) k--;
  let t = raz(posizione); for (let i = k; i < m - 1; i++) t = piu(t, misure[i].durata);
  const e = svolgi(misure, k).find((x) => segno(x.t, t) <= 0 && segno(t, piu(x.t, x.dur)) < 0) ?? no('There is no note here');
  // Un punto resta contato dalla misura in cui comincia: «inserisci» lo vuole dentro la misura.
  const inizio = dove(misure.slice(k), e.t, k + 1), da = raz(inizio.posizione);
  return { e, t, misura: inizio.misura, da, a: piu(da, e.dur) };
}
export function cambiaDurata(s, { voce, misura: m, posizione, durata }) {
  const n = notaA(s, voce, m, posizione), d = raz(durata); if (segno(d) <= 0) no(`Not a duration: ${durata}`);
  if (n.e.gruppo) no('This note is inside a tuplet'); if (!regolare(d)) no('Insert the whole tuplet, not a part of it');
  return inserisci(s, { voce, misura: n.misura, da: n.da, a: n.a, contenuto: [...n.e.prima, conDurata(n.e.x, d)] });
}
// Restituisce i passi, dall'ultima nota alla prima: ognuno prende lo score lasciato dal precedente.
export function togli(s, voce, punti) {
  const note = new Map();
  for (const p of punti) { const n = notaA(s, voce, p.misura, p.posizione), k = `${n.misura} ${testoRaz(n.da)}`; if (!note.has(k)) note.set(k, { ...n, scelti: new Set() }); note.get(k).scelti.add(testoRaz(meno(n.t, n.e.t))); }
  for (const n of note.values()) if (n.e.gruppo) {
    let t = ZERO; for (const x of foglie(n.e.gruppo)) { if (!pausa(x) && !n.scelti.has(testoRaz(t))) no('Select the whole tuplet to delete it'); t = piu(t, durataDi(x)); }
  }
  return [...note.values()].sort((x, y) => y.misura - x.misura || segno(y.da, x.da)).map((n) => (q) => inserisci(q, { voce, misura: n.misura, da: n.da, a: n.a }));
}
const allunga = (misure, quante) => { const l = misure.slice(); while (l.length < quante) l.push(vuota(l.at(-1)?.info[0] ?? ['4', '4'])); return l; };
// Una stanghetta finale resta in fondo quando si aggiungono misure.
function finale(misure, erano) {
  const u = misure[erano - 1], b = u && campo(u.info, 'barline'); if (b?.[1] !== 'f') return misure;
  return misure.map((m, i) => (i === erano - 1 ? { ...m, info: m.info.filter((x) => x !== b) } : i === misure.length - 1 ? { ...m, info: [...m.info, b] } : m));
}
function dove(misure, t, m) {
  for (const x of misure) { if (segno(t, x.durata) < 0) return { misura: m, posizione: testoRaz(t) }; t = meno(t, x.durata); m++; }
  return { misura: m, posizione: testoRaz(t) };   // subito dopo l'ultima misura
}

// ---- Metro
// Il metro nuovo riempie misure intere finché la musica della zona è finita; l'ultima si completa con pause e
// ciò che viene dopo il prossimo cambio si sposta intero (scelta di Davide, 28 dicembre).
// Con «corte», come in Dorico, il seguito invece resta fermo e l'ultima misura è più corta, con un metro suo.
// La misura corta si riconosce dalla stanghetta che la precede, «n» invece di automatica (uguale a vedersi):
// un altro cambio di metro la riprende insieme alle altre.
const corta = (l, k, i) => k < l.length && campo(l[k - 1].info.slice(2), 'barline')?.[1] === 'n' && segno(l[k].durata, l[i].durata) < 0;
function metroDi(d, sotto) { const q = Math.max(Number(sotto), d[1]); return leggiMetro([String(d[0] * q / d[1]), String(q)]); }
export function cambiaMetro(s, m, metro, { corte = false } = {}) {
  const nuovo = leggiMetro(metro), i = m - 1, quante = Math.max(0, ...s.voci.map((v) => v.misure.length)), avvisi = [];
  if (!(i >= 0 && i < quante)) no(`There is no measure ${m}`);
  const guida = s.voci.find((v) => v.misure.length === quante).misure;
  const voci = s.voci.map((v) => { const l = v.misure.slice(); while (l.length < quante) l.push(vuota(guida[l.length].info[0])); return { ...v, misure: l }; });
  // Il cambio seguente: un metro diverso, oppure lo stesso messo di proposito (RIPETUTO).
  const ripetuti = metriRipetuti(s), diverso = (a, b) => scriviLista(a) !== scriviLista(b);
  let fine = i + 1; while (fine < quante && stessoMetro(guida[fine], guida[i]) && !ripetuti.has(fine + 1)) fine++;
  if (corta(guida, fine, i)) fine++;
  for (const v of voci) for (let k = 0; k < fine; k++) if (segno(v.misure[k].durata, guida[k].durata)) no(`The voices have different time signatures at measure ${k + 1}`);

  const inizi = [ZERO]; for (let k = i; k < fine; k++) inizi.push(piu(inizi.at(-1), guida[k].durata));
  const L = nuovo.durata, R = inizi.at(-1), segueAltro = fine < quante, svolte = voci.map((v) => svolgi(v.misure, i, fine));
  const tutto = (n) => per(L, n), serve = massimo(svolte.map(fineMusica)), su = ([a, b]) => Math.ceil(a / b), giu = ([a, b]) => Math.floor(a / b);
  const pieneIntere = giu(diviso(R, L)), resto = meno(R, tutto(pieneIntere)), breve = segueAltro && corte && pieneIntere > 0 && resto[0] ? metroDi(resto, nuovo.lista[1]) : null;
  // Una coda di sole pause più corta di una misura si perde.
  const n = breve ? pieneIntere + 1 : Math.max(1, su(diviso(serve, L)), pieneIntere), T = breve ? R : tutto(n);
  if (breve) avvisi.push(`Measure ${m + n - 1} is shorter (${breve.lista.join('/')}), so the music after it stays in place`);
  const zona = (t) => { const k = segno(t, T) >= 0 ? n : giu(diviso(t, L)); return { k, p: k === n ? ZERO : meno(t, per(L, k)) }; };
  const inizioDi = (k) => inizi[k - i], esiti = [];
  const scritte = voci.map((v, q) => {
    const era = svolte[q], ev = era.slice(), u = ev.at(-1), segue = v.misure[fine], lunga = ev.reduce((x, e) => piu(x, e.dur), ZERO), vuoto = meno(T, lunga);
    // Una nota tenuta oltre il prossimo cambio di metro si allunga, per non interrompersi.
    if (segno(vuoto) > 0 && segue && u?.x && !pausa(u.x) && u.x.some((x) => nota(x) && legata(x))) { ev[ev.length - 1] = { ...u, dur: piu(u.dur, vuoto), da: -1 }; avvisi.push(`Voice ${q + 1}: the note tied into measure ${fine + 1} was lengthened`); }
    else if (segno(vuoto) > 0 && u) ev[ev.length - 1] = slega(u, null);
    const vecchie = v.misure.slice(i, fine), segni = [];
    const nuove = Array.from({ length: n }, (_, k) => { const q = breve && k === n - 1 ? breve : nuovo; return { info: [q.lista, []], corpo: [], durata: q.durata, numero: m + k }; });
    vecchie.forEach((x, k) => {
      const inizio = inizioDi(i + k);
      for (const tempo of tempi(x.info[1])) { const z = zona(piu(inizio, raz(tempo[2] ?? '0'))); if (z.k === n) { segni.push(tempo); continue; } nuove[z.k].info[1].push(scriviTempo(tempo, z.p)); }
      // Una stanghetta speciale resta se nello stesso punto c'è ancora una stanghetta.
      const b = campo(x.info.slice(2), 'barline'), f = piu(inizio, x.durata); if (!b || b[1] === 'a' || b[1] === 'n') return;
      const ultima = k === vecchie.length - 1, z = ultima ? { k: n, p: ZERO } : zona(f);
      if (segno(z.p) === 0 && z.k > 0) nuove[z.k - 1].info.push(b); else avvisi.push(`Voice ${q + 1}: the special barline after measure ${m + k} was removed`);
    });
    if (breve && !campo(nuove[n - 2].info.slice(2), 'barline')) nuove[n - 2].info.push(['barline', 'n']);
    const fatte = componi(ev, era, nuove, v.misure); esiti.push({ voce: q + 1, primo: i });
    const dopo = v.misure.slice(fine);
    // Un tempo che cadeva nella coda tolta passa all'inizio della misura che segue.
    if (segni.length && dopo.length && !tempi(dopo[0].info[1]).some((x) => segno(raz(x[2] ?? '0')) === 0)) dopo[0] = { ...dopo[0], info: [dopo[0].info[0], [scriviTempo(segni.at(-1), ZERO), ...tempi(dopo[0].info[1])], ...dopo[0].info.slice(2)] };
    return { ...v, misure: [...v.misure.slice(0, i), ...fatte, ...dopo] };
  });
  // Marker e loop restano sullo stesso punto della musica.
  const punto = (l) => {
    const [mis, pim] = l.slice(-2), k = Number(mis) - 1; if (!Number.isInteger(k) || k < i || !DURATA.test(pim ?? '')) return l;
    const testa = l.slice(0, -2); if (k >= fine) return [...testa, String(k + 1 - (fine - i) + n), pim];
    const z = zona(piu(inizioDi(k), raz(pim))), oltre = z.k === n && fine === quante;
    return oltre ? [...testa, String(i + n), testoRaz(meno(L, [1, 1024]))] : [...testa, String(i + z.k + 1), testoRaz(z.p)];
  };
  const testa = s.testa.map((h) => (h[0] === 'markers' ? ['markers', ...h.slice(1).map((x) => (lista(x) && lista(x[0]) ? [punto(x[0]), ...x.slice(1)] : x))] : h[0] === 'loop' ? ['loop', ...h.slice(1).map((x) => (lista(x) ? punto(x) : x))] : h));
  // Dove il metro nuovo è uguale a quello accanto, il cambio resta scritto con un marker.
  const segnati = new Set([...metriRipetuti({ testa })].filter((k) => k < m || k > m + n));
  if (i && !diverso(guida[i - 1].info[0], nuovo.lista)) segnati.add(m);
  if (segueAltro && !diverso((breve ?? nuovo).lista, guida[fine].info[0])) segnati.add(m + n);
  return { score: { testa: scriviRipetuti(testa, segnati), voci: scritte }, misure: n, avvisi, voci: esiti };
}
// Un cambio di metro uguale a quello di prima bach non lo mostra: lo tiene un marker a inizio misura, nella voce 1.
// Lo disegna metro.js. Accanto a un metro diverso non serve, e non conta.
export const RIPETUTO = 'timesig-again';
const eRipetuto = (x) => lista(x) && lista(x[0]) && x[1] === RIPETUTO;
export const metriRipetuti = (s) => new Set((s.testa.find((h) => h[0] === 'markers') ?? []).filter(eRipetuto).map((x) => Number(x[0].at(-2))));
function scriviRipetuti(testa, quali) {
  const nuovi = [...quali].sort((a, b) => a - b).map((k) => [['1', String(k), '0'], RIPETUTO, 'none']);
  const l = testa.map((h) => (h[0] === 'markers' ? [...h.filter((x) => !eRipetuto(x)), ...nuovi] : h));
  return nuovi.length && !l.some((h) => h[0] === 'markers') ? [['markers', ...nuovi], ...l] : l;
}
// Toglie il cambio di metro alla misura m: fino al cambio seguente torna a valere il metro di prima.
export function togliMetro(s, m) {
  const guida = s.voci.reduce((a, b) => (b.misure.length > a.misure.length ? b : a)).misure, k = metriRipetuti(s);
  if (!guida[m - 1]) no(`There is no measure ${m}`); if (m === 1) no('The first time signature can be changed, not removed');
  const uguale = stessoMetro(guida[m - 2], guida[m - 1]); if (uguale && !k.has(m)) no('There is no time signature change here');
  if (uguale) { k.delete(m); return { score: { ...s, testa: scriviRipetuti(s.testa, k) }, voci: [] }; }
  const e = cambiaMetro(s, m, guida[m - 2].info[0]), q = metriRipetuti(e.score); q.delete(m);
  return { ...e, score: { ...e.score, testa: scriviRipetuti(e.score.testa, q) } };
}
// ---- Misure: aggiungere e togliere, in tutte le voci insieme
const quanteMisure = (s) => Math.max(0, ...s.voci.map((v) => v.misure.length));
// f sposta un punto [misura, posizione]: null se la sua misura non c'è più. I marker lì cadono, il loop va a «ripiego».
function spostaTesta(testa, f, ripiego) {
  const punto = (l) => { const [mis, pim] = l.slice(-2), k = Number(mis); if (!Number.isInteger(k) || !DURATA.test(pim ?? '')) return l; const q = f(k); return q === null ? null : [...l.slice(0, -2), String(q), pim]; };
  return testa.map((h) => (h[0] === 'markers' ? ['markers', ...h.slice(1).flatMap((x) => { if (!lista(x) || !lista(x[0])) return [x]; const p = punto(x[0]); return p ? [[p, ...x.slice(1)]] : []; })]
    : h[0] === 'loop' ? ['loop', ...h.slice(1).map((x) => (lista(x) ? punto(x) ?? [...x.slice(0, -2), String(ripiego), '0'] : x))] : h));
}
// «quante» misure vuote dopo la misura «dopo» (0: all'inizio), con il suo metro. Una nota legata oltre quel punto si ferma lì.
export function aggiungiMisure(s, dopo, quante = 1) {
  const c = quanteMisure(s); if (!(Number.isInteger(dopo) && dopo >= 0 && dopo <= c)) no(`There is no measure ${dopo}`);
  if (!(Number.isInteger(quante) && quante >= 1 && quante <= 200)) no('From 1 to 200 bars');
  const voci = s.voci.map((v) => {
    const l = allunga(v.misure, dopo), testa = l.slice(0, dopo), coda = l.slice(dopo), nuove = Array.from({ length: quante }, () => vuota((testa.at(-1) ?? coda[0])?.info[0] ?? ['4', '4']));
    if (testa.length) testa.push(slegaMisura(testa.pop(), null));
    else if (coda.length) { const t = tempi(coda[0].info[1]), qui = t.filter((x) => segno(raz(x[2] ?? '0')) === 0); if (qui.length) { nuove[0].info[1] = qui; coda[0] = { ...coda[0], info: [coda[0].info[0], t.filter((x) => !qui.includes(x)), ...coda[0].info.slice(2)] }; } }
    const tutte = [...testa, ...nuove, ...coda]; return { ...v, misure: coda.length || !dopo ? tutte : finale(tutte, dopo) };
  });
  return { score: { testa: spostaTesta(s.testa, (k) => (k > dopo ? k + quante : k)), voci }, voci: [] };
}
// Un segno di ottava che copre note rimaste non se ne va con la misura dove comincia o finisce: riparte da «da».
const OTTAVA = /^clef-(8va|8vb|15ma|loco)$/;
function ottaveDopoTaglio(testa, da, a) {
  const k = testa.find((h) => h[0] === 'markers'); if (!k) return [];
  const segni = k.slice(1).filter((x) => lista(x) && lista(x[0]) && OTTAVA.test(x[1])).map((x) => ({ v: x[0][0], m: Number(x[0][1]), p: raz(x[0][2] ?? '0'), x }));
  return [...new Set(segni.map((s) => s.v))].flatMap((v) => {
    const suoi = segni.filter((s) => s.v === v).sort((s, t) => s.m - t.m || s.p[0] * t.p[1] - t.p[0] * s.p[1]), vale = (m) => suoi.filter((s) => s.m < m).at(-1)?.x[1] ?? 'clef-loco';
    const qui = suoi.some((s) => s.m === a + 1 && segno(s.p) === 0), ora = vale(a + 1);
    return qui || ora === vale(da) ? [] : [[[v, String(da), '0'], ora, 'none']];
  });
}
// Toglie le misure da «da» ad «a» comprese, con ciò che contengono; il seguito viene indietro.
export function togliMisure(s, da, a = da) {
  const c = quanteMisure(s); if (!(Number.isInteger(da) && Number.isInteger(a) && da >= 1 && a >= da && a <= c)) no(`There are no measures ${da}-${a}`);
  if (a - da + 1 >= c) no('The score needs at least one bar');
  const voci = s.voci.map((v) => {
    const testa = v.misure.slice(0, da - 1), via = v.misure.slice(da - 1, a), coda = v.misure.slice(a);
    // La legatura verso le misure tolte resta solo se continuava attraverso tutte fino a quelle dopo.
    if (testa.length && via.length) {
      const passa = via.every((m) => eventi(m.corpo, 0).lista.every((e) => e.x && !pausa(e.x) && tutteLegate(e.x)));
      testa.push(slegaMisura(testa.pop(), passa && coda.length ? eventi(coda[0].corpo, 0).lista[0] : null));
    }
    // Tolto l'inizio del brano, il tempo che valeva lì resta.
    if (!testa.length && coda.length) { const t = via.flatMap((m) => tempi(m.info[1])).at(-1), dopo = tempi(coda[0].info[1]); if (t && !dopo.some((x) => segno(raz(x[2] ?? '0')) === 0)) coda[0] = { ...coda[0], info: [coda[0].info[0], [scriviTempo(t.slice(0, 2), ZERO), ...dopo], ...coda[0].info.slice(2)] }; }
    let misure = [...testa, ...coda]; if (!misure.length) misure = [vuota(via[0]?.info[0] ?? ['4', '4'])];
    const f = !coda.length && via.length && campo(via.at(-1).info.slice(2), 'barline');
    if (f && f[1] === 'f') { const u = misure.at(-1); misure[misure.length - 1] = { ...u, info: [...u.info.filter((x, i) => i < 2 || x[0] !== 'barline'), f] }; }
    return { ...v, misure };
  });
  const tolte = a - da + 1, resta = a < c ? ottaveDopoTaglio(s.testa, da, a) : [], testa = spostaTesta(s.testa, (k) => (k < da ? k : k > a ? k - tolte : null), Math.min(da, c - tolte));
  return { score: { testa: resta.length ? testa.map((h) => (h[0] === 'markers' ? [...h, ...resta] : h)) : testa, voci }, voci: [] };
}
const tempi = (l) => (!lista(l) || !l.length ? [] : lista(l[0]) ? l : [l]);
const scriviTempo = ([figura, valore, , verso], p) => [figura, valore, ...(segno(p) || (verso && verso !== '0') ? [testoRaz(p)] : []), ...(verso && verso !== '0' ? [verso] : [])];

// ---- Glissandi divisi da una stanghetta, o da bach sul quarto: a ogni pezzo la sua parte.
// Come fa «slice» di bach, ogni pezzo riparte dall'altezza raggiunta e non è legato.
// «voci»: quelle toccate, da quale misura (contata da 0). «cents» legge un nome di nota.
export const haGlissandi = (s, voci) => voci.some(({ voce, primo }) => s.voci[voce - 1].misure.slice(primo).some((m) => foglie(m.corpo).some(glissato)));
export function dividiGlissandi(s, voci, cents) {
  for (const { voce, primo } of voci) {
    const l = s.voci[voce - 1].misure.slice(primo).flatMap((m) => foglie(m.corpo));
    for (let i = 0; i < l.length; i++) {
      if (pausa(l[i]) || !glissato(l[i])) continue;
      let j = i; while (j + 1 < l.length && !pausa(l[j + 1]) && tutteLegate(l[j]) && copiaDi(l[j], l[j + 1])) j++;
      if (j === i) continue;
      const pezzi = l.slice(i, j + 1), lungo = pezzi.reduce((t, x) => piu(t, durataDi(x)), ZERO); let ora = ZERO;
      const tutte = l[i].filter(nota).map((n) => ({ nome: n[0], curva: glissa(n) ? campo(n, 'breakpoints').slice(1).map((p) => p.map(Number)) : null }));
      for (const x of pezzi) {
        const da = diviso(ora, lungo), a = diviso(ora = piu(ora, durataDi(x)), lungo);
        for (const n of x.filter(nota)) {
          const c = tutte.find((q) => q.nome === n[0])?.curva; if (!c) continue;
          const [base, punti] = tratto(c, da[0] / da[1], a[0] / a[1]);
          if (base) n[0] = String(cents(n[0]) + base); if (x !== pezzi.at(-1)) n[2] = '0';
          n[n.indexOf(campo(n, 'breakpoints'))] = ['breakpoints', ...punti.map((p) => p.map(String))];
        }
      }
      i = j;
    }
  }
  return s;
}
// La parte di una curva di bach fra a e b (da 0 a 1), riscritta su una nota nuova: [salto, punti].
function tratto(c, a, b) {
  const vicino = (x, y) => Math.abs(x - y) < 1e-9;
  const punto = (x) => {
    const i = Math.max(1, c.findIndex((p) => p[0] >= x - 1e-9)), p = c[i - 1], q = c[i] ?? c.at(-1), f = q[0] > p[0] ? Math.min(1, Math.max(0, (x - p[0]) / (q[0] - p[0]))) : 1, s = q[2] ?? 0, k = (1 + Math.abs(s)) / (1 - Math.min(.999, Math.abs(s)));
    const g = s >= 0 ? f ** k : 1 - (1 - f) ** k;
    return [x, p[1] + (q[1] - p[1]) * g, s, ...(q.length > 3 && p.length > 3 ? [Math.round(p[3] + (q[3] - p[3]) * f)] : [])];
  };
  const da = punto(a), fino = punto(b), dentro = c.filter((p) => p[0] > a && p[0] < b && !vicino(p[0], a) && !vicino(p[0], b)), base = da[1], scala = (p) => [(p[0] - a) / (b - a), p[1] - base, p[2] ?? 0, ...p.slice(3)];
  return [base, [[0, 0, 0, ...da.slice(3)], ...dentro.map(scala), [1, fino[1] - base, fino[2], ...fino.slice(3)]]];
}
