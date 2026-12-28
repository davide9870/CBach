// mostrato.js — lo score «mostrato» e la musica vera. Solo testi, niente browser: gira anche in Node.
//
// bach ha una chiave sola per voce. Per cambiarla a metà brano lo score sullo schermo ha, dopo il
// cambio, le note spostate di gradi interi: cadono sul rigo dove le metterebbe la chiave nuova.
// Una funzione porta da un testo all'altro, e tornando indietro non si perde nulla:
//
//   vera(testo)      «score …» mostrato → «score …» con le altezze vere
//   mostrata(testo)  «score …» vero → «score …» da mostrare
//
// Il testo dice da sé com'è, dai nomi dei marker:
//   clef-F       musica vera: da qui la chiave è F
//   chiave-F-G   score mostrato: da qui la chiave è F, e le note sono spostate rispetto alla G di partenza
//                (chiave-F-G-135: e la misura prima è allargata del 35% per farle posto davanti alla stanghetta;
//                se la chiave è a metà misura, davanti a una pausa, è allargata la sua)
// Un «clef-…» messo in uno score già mostrato (per esempio con addmarker) è un cambio nuovo:
// mostrata(vera(testo)) lo mette in opera.
//
// I segni di ottava usano lo stesso passaggio, voce per voce: la musica vera ha le altezze che si sentono,
// lo score mostrato quelle scritte sotto il segno. Quattro nomi di marker:
//   clef-8va, clef-8vb, clef-15ma   da qui vale il segno (chiave-8va… nello score mostrato)
//   clef-loco                       da qui non vale più (chiave-loco)

// Grado (ottava × 7 + lettera, con il Do centrale C5 di bach) della nota sulla linea più bassa,
// segno di Bravura, linea su cui sta (0 è la più bassa) e come si scrive in MusicXML.
const c = (basso, segno, linea, sign, line, ottava = 0) => ({ basso, segno, linea, sign, line, ottava });
export const CHIAVI = {
  G: c(37, '\uE050', 1, 'G', 2), F: c(25, '\uE062', 3, 'F', 4),
  Soprano: c(35, '\uE05C', 0, 'C', 1), Mezzo: c(33, '\uE05C', 1, 'C', 2), Alto: c(31, '\uE05C', 2, 'C', 3), Tenor: c(29, '\uE05C', 3, 'C', 4), Barytone: c(27, '\uE05C', 4, 'C', 5),
  G8va: c(44, '\uE053', 1, 'G', 2, 1), G15ma: c(51, '\uE054', 1, 'G', 2, 2), G8vb: c(30, '\uE052', 1, 'G', 2, -1), G15mb: c(23, '\uE051', 1, 'G', 2, -2),
  F8va: c(32, '\uE065', 3, 'F', 4, 1), F15ma: c(39, '\uE066', 3, 'F', 4, 2), F8vb: c(18, '\uE064', 3, 'F', 4, -1), F15mb: c(11, '\uE063', 3, 'F', 4, -2),
};

// ---- Testo e liste. Lo spazio fisso non divide: bach lo scrive dentro i testi senza virgolette.
export function leggi(testo) {
  const pezzi = testo.match(/"(?:[^"\\]|\\[^])*"|`(?:[^ \n\r\t\\]|\\[^])*|\[|\]|[^ \n\r\t[\]]+/g) ?? [], pila = [[]];
  for (const p of pezzi) {
    if (p === '[') { const l = []; pila.at(-1).push(l); pila.push(l); }
    else if (p === ']') { if (pila.length < 2) throw new Error('unbalanced brackets'); pila.pop(); }
    else pila.at(-1).push(p);
  }
  if (pila.length > 1) throw new Error('unbalanced brackets');
  return pila[0];
}
export const scrivi = (l) => l.map((x) => (Array.isArray(x) ? `[ ${scrivi(x)} ]` : x)).join(' ');
export const numero = (s) => { const [a, b = 1] = String(s).split('/').map(Number); return a / b; };
const PARI = 1e-9;

// Le parti dell'intestazione hanno una parola in testa, le voci no; una voce senza misure bach la scrive «[ 0 ]».
const parte = (score, nome) => score.find((x) => Array.isArray(x) && x[0] === nome);
export const voci = (score) => score.filter((x) => Array.isArray(x) && !(typeof x[0] === 'string' && /^[a-z]/i.test(x[0])));

// ---- Altezze: «F#4», «C^5+1/40t», «-Eb0» (sotto lo zero bach scrive il contrario), oppure cents
const NOMI = 'CDEFGAB', NATURALI = [0, 200, 400, 500, 700, 900, 1100];
const ALT = { '#': 100, b: -100, x: 200, q: 50, '+': 50, d: -50, '-': -50, '^': 25, v: -25 };
const naturale = (grado) => { const k = Math.floor(grado / 7); return k * 1200 + NATURALI[grado - k * 7]; };
export function spezza(nome) {
  const m = /^(-?)([A-G])([#bxqdv^+-]*?)(-?\d+)(?:([+-]\d+(?:\/\d+)?)t)?$/.exec(nome); if (!m) throw new Error(`not a note name: ${nome}`);
  const grado = +m[4] * 7 + NOMI.indexOf(m[2]); let alt = 0; for (const x of m[3]) alt += ALT[x];
  alt += m[5] ? numero(m[5]) * 200 : 0;
  // Con la coda si tiene la scrittura di bach, che è esatta; sotto lo zero si rifà dai cents.
  return m[1] ? { grado: -grado, alt: -(naturale(grado) + alt) - naturale(-grado), segni: null } : { grado, alt, segni: [m[3], m[5] ? `${m[5]}t` : ''] };
}
export const centsDi = (nome) => { const p = spezza(nome); return naturale(p.grado) + p.alt; };
function coda(cents) {   // un resto in toni, che bach legge senza arrotondare
  if (Math.abs(cents) < 1e-7) return '';
  for (const q of [8, 40, 200, 56, 24, 120, 2000]) if (Math.abs(cents * q / 200 - Math.round(cents * q / 200)) < 1e-7) return `${cents > 0 ? '+' : '-'}${Math.abs(Math.round(cents * q / 200))}/${q}t`;
  return `${cents > 0 ? '+' : '-'}${Math.round(Math.abs(cents) * 5000)}/1000000t`;
}
export function nomeDi({ grado, alt, segni }) {
  const k = Math.floor(grado / 7), lettera = NOMI[grado - k * 7];
  if (segni) return `${lettera}${segni[0]}${k}${segni[1]}`;
  const semi = Math.max(-2, Math.min(2, Math.round(alt / 100)));
  return `${lettera}${['bb', 'b', '', '#', 'x'][semi + 2]}${k}${coda(alt - semi * 100)}`;
}
export const spostaNome = (nome, gradi) => { if (!gradi) return nome; const p = spezza(nome); return nomeDi({ ...p, grado: p.grado + gradi }); };
// Il nome che bach dà da sé a un'altezza in cents, senza armatura e senza preferenze: i semitoni
// hanno la loro tabella, il resto va alla nota naturale più vicina.
export function nomeAutomatico(cents) {
  const semi = Math.round(cents / 100), k = Math.floor(cents / 1200);
  if (Math.abs(cents - semi * 100) < 1e-7) { const o = Math.floor(semi / 12), [g, a] = [[0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]][semi - o * 12]; return nomeDi({ grado: o * 7 + g, alt: a * 100 }); }
  let grado = k * 7; for (let g = grado + 1; g <= k * 7 + 7; g++) if (Math.abs(naturale(g) - cents) < Math.abs(naturale(grado) - cents)) grado = g;
  return nomeDi({ grado, alt: cents - naturale(grado) });
}
const eNome = (x) => typeof x === 'string' && /^-?[A-G]/.test(x), eCents = (x) => typeof x === 'string' && /^-?[\d.]/.test(x);
const eNota = (x) => Array.isArray(x) && (eNome(x[0]) || eCents(x[0]));

// Tutti gli accordi in ordine: { v, m, a, t, durata, note, corpo, grazia }. v, m e a si contano da 1,
// a è il numero dell'accordo nella misura (pause comprese), t la posizione nella misura.
export function* accordi(score) {
  let v = 0;
  for (const voce of voci(score)) {
    v++; let m = 0;
    for (const misura of voce.filter(Array.isArray)) {
      m++; const fila = []; let t = 0, a = 0;
      const scendi = (lista, grazia) => {
        for (const x of lista) {
          if (!Array.isArray(x) || x[0] === 'leveltype' || x[0] === 'tupletinfo') continue;
          // Le acciaccature: [ g … ], o [ [ leveltype 32 ] g … ] quando le scrive bach.
          if (x.find((y) => !Array.isArray(y)) === 'g') scendi(x.filter(Array.isArray), true);
          else if (typeof x[0] !== 'string') scendi(x, grazia);
          else {
            const durata = grazia ? 0 : Math.abs(numero(x[0]));
            fila.push({ v, m, a: ++a, t, durata, note: x.slice(1).filter(eNota), corpo: x, grazia }); t += durata;
          }
        }
      };
      scendi(misura.slice(1), false); yield* fila;
    }
  }
}

// ---- I cambi, dai marker
const VERO = /^clef-(\w+)$/, MOSTRATO = /^chiave-(\w+)-(\w+)(?:-(\d+))?$/;
export function cambi(score) {
  const trovati = [];
  for (const k of parte(score, 'markers')?.slice(1) ?? []) {
    const [dove, nome] = k; if (!Array.isArray(dove) || typeof nome !== 'string') continue;
    const s = MOSTRATO.exec(nome), q = s ?? VERO.exec(nome); if (!q || !CHIAVI[q[1]]) continue;
    trovati.push({ v: +dove[0], m: +dove[1], p: dove[2] ?? '0', t: numero(dove[2] ?? 0), chiave: q[1], base: s?.[2] ?? null, largo: Number(s?.[3] ?? 0), dietro: /^0/.test(s?.[3] ?? ''), marker: k });
  }
  return trovati.sort((a, b) => a.v - b.v || a.m - b.m || a.t - b.t);
}
// La chiave di partenza di ogni voce, e il rigo su cui sta: voci dello stesso rigo hanno la stessa chiave.
export function chiaviIniziali(score) { return parte(score, 'clefs')?.slice(1) ?? voci(score).map(() => 'G'); }
export function righi(score) {
  const parti = parte(score, 'numparts')?.slice(1).map(Number), quante = voci(score).length, r = [];
  (parti ?? Array(quante).fill(1)).forEach((n, i) => { for (let k = 0; k < n; k++) r.push(i); });
  while (r.length < quante) r.push((r.at(-1) ?? -1) + 1);
  return r;
}
// Per ogni accordo, il cambio che vale lì (o niente). Se una nota legata attraversa il punto, il cambio
// comincia dopo la legatura, per tutte le voci del rigo: bach toglierebbe la legatura fra due note che
// sullo schermo hanno altezze diverse. dopo(q) in posti: { m, t } da cui il cambio vale davvero, o null.
const primaDi = (a, b) => a.m < b.m || (a.m === b.m && a.t < b.t - PARI);
export function decorrenze(score, lista = cambi(score), tutti = [...accordi(score)]) {
  const rigo = righi(score), posti = new Map(), voci = Map.groupBy(tutti.filter((x) => !x.grazia), (x) => x.v);
  // Le note che continuano quella di prima.
  const legati = new Set(); for (const l of voci.values()) for (let i = 1; i < l.length; i++) if (l[i].note.length && l[i - 1].note.some((n) => n[2] === '1')) legati.add(l[i]);
  for (const q of lista) {
    let dove = { m: q.m, t: q.t };
    for (let mosso = true; mosso;) {
      mosso = false;
      for (const [v, l] of voci) if (rigo[v - 1] === rigo[q.v - 1]) {
        let i = l.findIndex((x) => !primaDi(x, dove)); if (i < 0 || !legati.has(l[i])) continue;
        while (i < l.length && legati.has(l[i])) i++;
        dove = i < l.length ? { m: l[i].m, t: l[i].t } : { m: Infinity, t: 0 }; mosso = true;
      }
    }
    posti.set(q, dove.m === Infinity ? null : dove);
  }
  return posti;
}
export function* conCambio(score, lista = cambi(score), posti = null) {
  const rigo = righi(score), tutti = [...accordi(score)]; posti ??= decorrenze(score, lista, tutti); let voce = 0, suoi = [], i = 0;
  for (const x of tutti) {
    if (x.v !== voce) { voce = x.v; i = 0; suoi = lista.filter((q) => rigo[q.v - 1] === rigo[voce - 1] && posti.get(q)).sort((a, b) => a.m - b.m || a.t - b.t); }
    while (i < suoi.length && !primaDi(x, posti.get(suoi[i]))) i++;
    yield [x, suoi[i - 1] ?? null];
  }
}
// Le alterazioni che chi legge si aspetta, nelle misure con un cambio a metà. bach guarda il rigo mostrato:
// se un diesis e una nota di un'altra altezza cadono sulla stessa riga, il segno della seconda può mancare.
// elenco: accordi in ordine, ognuno con il suo cambio in q. Dà [ [ posto nell'elenco, [{ k (da 0), alt in cents }] ] ].
export function segniMancanti(elenco) {
  const aMeta = new Set(), chiave = (x) => `${x.v} ${x.m}`, dati = []; let prima = null;
  for (const x of elenco) { if (prima && prima.v === x.v && prima.m === x.m && prima.q !== x.q) aMeta.add(chiave(x)); prima = x; }
  let qui = null, scritte = new Map(), legate = [];
  elenco.forEach((x, i) => {
    if (qui !== chiave(x)) { qui = chiave(x); scritte = new Map(); } if (!x.note.length) { if (!x.grazia) legate = []; return; }
    const su = x.q?.base ? scarto(x.q.chiave, x.q.base) : 0, segni = [], nuove = [];
    x.note.forEach((n, k) => {
      const p = spezza(eNome(n[0]) ? n[0] : nomeAutomatico(Number(n[0]))), riga = p.grado - su, segno = `${riga} ${p.alt}`;
      if (aMeta.has(qui) && !legate.includes(segno) && Math.abs((scritte.get(riga) ?? 0) - p.alt) > PARI) segni.push({ k, alt: p.alt });
      scritte.set(riga, p.alt); if (n[2] === '1') nuove.push(segno);
    });
    if (!x.grazia) legate = nuove; if (segni.length) dati.push([i, segni]);
  });
  return dati;
}
// ---- I segni di ottava
export const OTTAVE = { '8va': 7, '8vb': -7, '15ma': 14, loco: 0 };   // gradi fra la nota scritta e quella che si sente
export function ottave(score, nome = 'clef') {
  const l = []; if (!parte(score, 'markers')) return l;
  for (const k of parte(score, 'markers').slice(1)) {
    const [dove, x] = k, i = Array.isArray(dove) && typeof x === 'string' && x.startsWith(`${nome}-`) ? x.slice(nome.length + 1) : ''; if (!Object.hasOwn(OTTAVE, i)) continue;
    l.push({ v: +dove[0], m: +dove[1], p: dove[2] ?? '0', t: numero(dove[2] ?? 0), tipo: i, marker: k });
  }
  return l.sort((a, b) => a.v - b.v || a.m - b.m || a.t - b.t);
}
// Per ogni accordo il marker che vale lì, o null. Le note legate restano tutte come la prima: sullo schermo devono
// avere la stessa altezza, altrimenti bach toglie la legatura.
export function* conOttava(score, lista = ottave(score), tutti = accordi(score)) {
  let voce = 0, suoi = [], i = 0, qui = null, legata = false;
  for (const x of tutti) {
    if (x.v !== voce) { voce = x.v; suoi = lista.filter((q) => q.v === voce); i = 0; qui = null; legata = false; }
    while (i < suoi.length && !primaDi(x, suoi[i])) i++;
    const vale = suoi[i - 1]?.tipo === 'loco' ? null : suoi[i - 1] ?? null;
    if (x.grazia) { yield [x, vale]; continue; }
    if (!legata) qui = vale;
    yield [x, qui]; legata = x.note.some((n) => n[2] === '1');
  }
}
const gradiPer = (score, nome) => { const l = ottave(score, nome); return new Map(l.length ? [...conOttava(score, l)].map(([x, q]) => [x.corpo, q ? OTTAVE[q.tipo] : 0]) : []); };
// Mette (tipo) o toglie (null) il segno sugli accordi dati, [{ v, m, a }]. Le note restano dove sono sul rigo e cambia
// il suono, come ha scelto Davide; con «suono» resterebbe fermo il suono e si sposterebbero le note.
// posizione(x) dà la frazione esatta di un accordo. testo e risposta: la musica vera.
export function mettiOttava(testo, scelti, tipo, posizione, fermo = 'rigo') {
  if (tipo !== null && !(OTTAVE[tipo])) throw new Error(`unknown octave line “${tipo}”: use 8va, 8vb or 15ma`);
  const score = leggi(testo), tutti = [...accordi(score)], prima = new Map([...conOttava(score, ottave(score), tutti)].map(([x, q]) => [x, q]));
  let k = parte(score, 'markers'); if (!k) score.splice(1, 0, k = ['markers']); let tolti = 0;
  for (const [v, l] of Map.groupBy(scelti, (x) => x.v)) {
    const fila = tutti.filter((x) => x.v === v), dove = l.map((x) => fila.findIndex((y) => y.m === x.m && y.a === x.a)).filter((i) => i >= 0 && fila[i].note.length); if (!dove.length) continue;
    let da = Math.min(...dove), a = Math.max(...dove);
    // Senza tipo si toglie tutto il segno, non un pezzo.
    if (tipo === null) { const segni = new Set(dove.map((i) => prima.get(fila[i])).filter(Boolean)); if (!segni.size) continue; tolti++; const suoi = fila.flatMap((x, i) => (segni.has(prima.get(x)) ? [i] : [])); da = suoi[0]; a = suoi.at(-1); }
    const legate = (i) => { let j = i + 1; while (fila[j]?.grazia) j++; return fila[i].note.some((n) => n[2] === '1') && fila[j] ? j : 0; };
    // Tutta la catena legata; un'acciaccatura sta alla posizione della sua nota, e il segno le prende insieme.
    let testa = da; while (fila[testa].grazia && fila[testa + 1]) testa++;
    for (let i = da - 1; i >= 0; i--) if (fila[i].grazia) { if (primaDi(fila[i], fila[testa])) break; da = i; } else if (legate(i) === testa) da = testa = i; else break;
    while (fila[a].grazia && fila[a + 1]) a++;
    for (let j; (j = legate(a));) a = j;
    let fine = a + 1; const dopo = fila[fine], poi = dopo ? prima.get(dopo)?.tipo ?? 'loco' : null;
    for (const q of ottave(score)) if (q.v === v && !primaDi(q, fila[da]) && (!dopo || !primaDi(dopo, q))) k.splice(k.indexOf(q.marker), 1);
    const metti = (x, nome) => k.push([[String(v), String(x.m), posizione(x)], `clef-${nome}`, 'none']);
    metti(fila[da], tipo ?? 'loco'); if (dopo) metti(dopo, poi);
    let ora = 'loco'; for (const q of ottave(score)) if (q.v === v) { if (q.tipo === ora) k.splice(k.indexOf(q.marker), 1); ora = q.tipo; }
  }
  if (tipo === null && !tolti) throw new Error('there is no octave line here');
  if (fermo === 'rigo') for (const [x, q] of conOttava(score, ottave(score), tutti)) { const d = (q ? OTTAVE[q.tipo] : 0) - (prima.get(x) ? OTTAVE[prima.get(x).tipo] : 0); for (const n of x.note) sposta(n, d); }
  if (k.length === 1) score.splice(score.indexOf(k), 1);
  return scrivi(score);
}
// Di quanti gradi sono spostate le note sotto un cambio.
export const scarto = (chiave, base) => (chiave === base ? 0 : CHIAVI[base].basso - CHIAVI[chiave].basso);

// ---- Spazio davanti a chiavi e armature: spazi fissi in testa al testo cantato (slot 21) della nota,
// che con lyricsalignment 3 e lyricsaffectspacing 3 la allontanano da ciò che sta a sinistra.
// Un testo vero resta dov'è; tornando alla musica vera gli spazi si tolgono. Più richieste si sommano.
const VUOTO = '\u00a0';
const testoSlot = (s) => String(s ?? '').replace(/^"([^]*)"$/, '$1');
export function senzaSpazio(nota) {
  const slots = nota.find((x) => Array.isArray(x) && x[0] === 'slots'), i = slots?.findIndex((x) => Array.isArray(x) && x[0] === '21') ?? -1;
  if (i < 0 || !/^\u00a0|\u00a0$/.test(testoSlot(slots[i][1]))) return;
  const t = testoSlot(slots[i][1]).replace(/^\u00a0+|\u00a0+$/g, '');
  if (t) slots[i][1] = /[\s[\]]/.test(t) ? `"${t}"` : t; else slots.splice(i, 1);
  if (slots.length === 1) nota.splice(nota.indexOf(slots), 1);
}
// dietro: gli spazi vanno in coda, e con lyricsalignment 1 allontanano ciò che segue.
export function conSpazio(nota, quanto, dietro = false) {
  if (!(quanto > 0)) return;
  let slots = nota.find((x) => Array.isArray(x) && x[0] === 'slots');
  if (!slots) { slots = ['slots']; const i = nota.findIndex((x, k) => k && Array.isArray(x)); nota.splice(i < 0 ? nota.length : i, 0, slots); }
  const s = slots.find((x) => Array.isArray(x) && x[0] === '21'), vuoto = VUOTO.repeat(quanto);
  if (s) s[1] = dietro ? `"${testoSlot(s[1])}${vuoto}"` : `"${vuoto}${testoSlot(s[1])}"`; else slots.push(['21', `"${vuoto}"`]);
}

// ---- Avanti e indietro
export function vera(testo) {
  if (!/\bchiave-/.test(testo)) return testo;
  const score = leggi(testo), tutti = cambi(score), fatti = tutti.filter((q) => q.base), rigo = righi(score), k = parte(score, 'markers'), sotto = gradiPer(score, 'chiave');
  for (const [x, q] of conCambio(score, fatti)) for (const n of x.note) { sposta(n, (sotto.get(x.corpo) ?? 0) - (q ? scarto(q.chiave, q.base) : 0)); senzaSpazio(n); }
  for (const q of ottave(score, 'chiave')) q.marker[1] = `clef-${q.tipo}`;
  for (const q of fatti) allarga(score, q, 100 / q.largo);
  // Un cambio nuovo nello stesso punto prende il posto di quello che c'era.
  for (const q of fatti) { if (tutti.some((z) => !z.base && rigo[z.v - 1] === rigo[q.v - 1] && z.m === q.m && Math.abs(z.t - q.t) < PARI)) k.splice(k.indexOf(q.marker), 1); else q.marker[1] = `clef-${q.chiave}`; }
  return scrivi(score);
}
// spazio: quanti spazi fissi mettere davanti alla prima nota dopo un cambio a metà misura.
export function mostrata(testo, { spazio = 12 } = {}) {
  if (!/\bclef-/.test(testo)) return testo;
  const score = leggi(testo), iniziali = chiaviIniziali(score), lista = cambi(score);
  for (const q of lista) {
    q.base = iniziali[q.v - 1] ?? 'G';
    if (!CHIAVI[q.base]) throw new Error(`clef changes need a voice with a single staff (voice ${q.v} is ${q.base})`);
  }
  const visti = new Set(), dove = decorrenze(score, lista), larghe = new Map(), sotto = gradiPer(score, 'clef');
  for (const q of ottave(score)) q.marker[1] = `chiave-${q.tipo}`;
  const prime = spazio ? davanti(score, lista, dove) : new Map(), dietro = spazio > 0 && inCoda(testo, prime);
  const rigo = righi(score), delRigo = (v) => rigo.flatMap((r, i) => (r === rigo[v - 1] ? [i + 1] : []));   // le voci dello stesso rigo
  for (const q of lista) {
    const d = attacco(score, q, dove.get(q)), inizio = d?.t < PARI, m = d && (inizio ? d.m - 1 : d.m), segno = `${q.v} ${m}`; q.largo = 0;
    // Due cambi possono chiedere spazio alla stessa misura: il secondo aggiunge solo ciò che manca.
    const serve = spazio && !dietro && m >= 1 ? Math.max(...delRigo(q.v).map((v) => (inizio ? quantoLarga(score, v, m) : quantoLargaPausa(score, v, m, d.t)))) : 0, gia = larghe.get(segno) ?? 100;
    if (serve > gia) { q.largo = Math.round(serve / gia * 100); larghe.set(segno, gia * q.largo / 100); q.m0 = m; allarga(score, q, q.largo / 100); }
    q.marker[1] = `chiave-${q.chiave}-${q.base}${dietro ? '-0' : q.largo ? `-${q.largo}` : ''}`;
  }
  // Dove la pagina aggiungerà un'alterazione (segniMancanti) serve un po' di posto in più.
  const prima = [...conCambio(score, lista, dove)].map(([x, q]) => ({ ...x, q, note: x.note.map((n) => { const c = [...n]; sposta(c, (q ? scarto(q.chiave, q.base) : 0) - (sotto.get(x.corpo) ?? 0)); return c; }) }));
  const strette = new Set(segniMancanti(prima).map(([i]) => prima[i].corpo));
  for (const [x, q] of conCambio(score, lista, dove)) {
    for (const n of x.note) sposta(n, (q ? scarto(q.chiave, q.base) : 0) - (sotto.get(x.corpo) ?? 0));
    if (!q) continue;
    const segno = `${x.v} ${lista.indexOf(q)}`;
    if (!visti.has(segno)) { visti.add(segno); if (!dietro && x.t > PARI && x.note.length) conSpazio(x.note[0], spazio + (strette.has(x.corpo) ? 6 : 0)); }
  }
  if (dietro) for (const l of prime.values()) for (const { prima: p, poi } of l) if (p?.note.length && !p.note.some((n) => n.find((s) => s?.[0] === 'slots')?.some((s) => s[0] === '21' && testoSlot(s[1]).endsWith(VUOTO)))) conSpazio(p.note[0], spazio - 4 + (strette.has(poi?.corpo) ? 6 : 0), true);
  return scrivi(score);
}
// Il posto per la chiave si può aprire in due modi: davanti alla nota che segue (lyricsalignment 3), o dopo quella che
// precede (lyricsalignment 1). Il secondo serve anche prima di una pausa e di una stanghetta, dove il primo può solo
// allargare tutta la misura; ma l'allineamento è uno per tutto lo score, e non va dopo una pausa breve o quando il
// posto a inizio misura lo chiedono già un'armatura o un metro. «-0» nel nome del marker dice che si è scelto il secondo.
const inCoda = (testo, prime) => prime.size > 0 && !/\u00a0|\btimesig-(again|shown)\b/.test(testo) && [...prime.values()].flat().every(({ prima: p }) => !p || p.note.length || p.durata > .25 - PARI);
// Per ogni cambio, in ogni voce del suo rigo, l'elemento che lo precede e quello che lo segue.
function davanti(score, lista, dove) {
  const rigo = righi(score), l = new Map(), fila = Map.groupBy([...accordi(score)].filter((x) => !x.grazia), (x) => x.v);
  for (const q of lista) {
    const d = dove.get(q); if (!d || (d.m === 1 && d.t < PARI)) continue;
    l.set(q, [...fila].filter(([v]) => rigo[v - 1] === rigo[q.v - 1]).map(([, f]) => { const i = f.findIndex((x) => !primaDi(x, d)); return { prima: (i < 0 ? f.at(-1) : f[i - 1]) ?? null, poi: i < 0 ? null : f[i] }; }));
  }
  return l;
}
// Una chiave a inizio misura sta prima della stanghetta: se l'ultima nota è breve non ci entra, e la misura
// si allarga (widthfactor). Le percentuali lasciano alla chiave circa tre spazi del rigo.
function quantoLarga(score, v, m) {
  const l = [...accordi(score)].filter((x) => x.v === v && x.m === m && !x.grazia), a = l.at(-1)?.durata ?? 1, prima = l.at(-2)?.durata ?? a;
  return a > .25 + PARI ? 0 : prima > a + PARI && a < .25 - PARI ? 210 : 140;
}
// Una pausa non sente lo spazio nello slot 21: se è lei a seguire la chiave, e ciò che la precede è breve,
// si allarga la sua misura. bach divide la misura in proporzione alle durate: con un rigo alto 28 punti una
// semibreve ne occupa almeno 107 circa, di più se le note sono fitte (misurato), e alla chiave ne servono 30.
function quantoLargaPausa(score, v, m, t) {
  const l = [...accordi(score)].filter((x) => x.v === v && x.m === m && !x.grazia), i = l.findIndex((x) => x.t > t - PARI);
  if (i < 1 || l[i].note.length || l[i].t > t + PARI) return 0;
  const lunga = l.at(-1).t + l.at(-1).durata, posto = (l[i].t - l[i - 1].t) * Math.max(107, 20 * l.length / lunga);
  const quanto = Math.round(3000 / posto); return quanto > 105 ? Math.min(400, quanto) : 0;
}
// La chiave si disegna davanti al primo elemento che segue sul suo rigo: se il cambio cade dentro una nota tenuta, o in fondo
// a una misura accorciata, quello può aprire la misura dopo.
function attacco(score, q, d) {
  if (!d) return d; const rigo = righi(score); let primo = null;
  for (const x of accordi(score)) if (!x.grazia && rigo[x.v - 1] === rigo[q.v - 1] && !primaDi(x, d) && (!primo || primaDi(x, primo))) primo = x;
  return primo ? { m: primo.m, t: primo.t } : d;
}
// La misura allargata: quella prima del cambio, o la sua se il cambio è a metà.
function allarga(score, q, quanto) {
  if (!q.largo) return;
  const d = q.m0 ? null : attacco(score, q, decorrenze(score, [q]).get(q)), m = q.m0 ?? (d?.t < PARI ? d.m - 1 : d?.m), info = voci(score)[q.v - 1]?.filter(Array.isArray)[m - 1]?.[0]; if (!info) return;
  let w = info.find((x) => Array.isArray(x) && x[0] === 'widthfactor'); const nuovo = Math.round((w ? Number(w[1]) : 1) * quanto * 1e6) / 1e6;
  if (nuovo === 1) { if (w) info.splice(info.indexOf(w), 1); return; }
  if (!w) { while (info.length < 2) info.push([]); info.push(w = ['widthfactor', '1']); } w[1] = String(nuovo);
}
// Si sposta anche «graphic», l'altezza disegnata, che bach scrive quando non coincide con quella vera.
export function sposta(nota, gradi) {
  if (!gradi) return;
  if (gradi % 7 === 0 && eCents(nota[0])) nota[0] = String(Math.round((Number(nota[0]) + gradi / 7 * 1200) * 1e6) / 1e6);   // ottave intere: i cents restano cents
  else nota[0] = spostaNome(eNome(nota[0]) ? nota[0] : nomeAutomatico(Number(nota[0])), gradi);
  const g = nota.find((x) => Array.isArray(x) && x[0] === 'graphic'); if (g && eNome(g[1])) g[1] = spostaNome(g[1], gradi);
}

// Le altezze in cents che stanno dopo un cambio prendono il nome con cui bach le disegna, senza perdere i
// cents. conNomi(testo) dà lo stesso testo riscritto da bach con tutti i nomi (outputpitchesgathered 2).
export function nomina(testo, conNomi) {
  if (!/\b(chiave|clef)-/.test(testo)) return testo;
  const score = leggi(testo), numeri = []; let i = 0;
  for (const [x, q] of conCambio(score)) for (const n of x.note) { if (q && eCents(n[0])) numeri.push([i, n]); i++; }
  if (!numeri.length) return testo;
  const nomi = [...accordi(leggi(conNomi(testo)))].flatMap((x) => x.note.map((n) => n[0]));
  if (nomi.length !== i) throw new Error('bach read a different number of notes');
  for (const [k, n] of numeri) { const p = spezza(nomi[k]), giusti = Number(n[0]); n[0] = nomeDi({ grado: p.grado, alt: giusti - naturale(p.grado), segni: Math.abs(naturale(p.grado) + p.alt - giusti) < 1e-7 ? p.segni : null }); }
  return scrivi(score);
}

// Aggiunge, sostituisce o toglie (chiave null) un cambio nella musica vera. Dà il testo nuovo.
export function mettiCambio(testo, { voce, misura, posizione = '0' }, chiave) {
  const score = leggi(testo), t = numero(posizione), rigo = righi(score), quante = voci(score).length, iniziale = chiaviIniziali(score)[voce - 1] ?? 'G';
  if (chiave !== null && !CHIAVI[chiave]) throw new Error(`unknown clef “${chiave}”: use ${Object.keys(CHIAVI).join(', ')}`);
  if (!(voce >= 1 && voce <= quante)) throw new Error(`there is no voice ${voce}`);
  if (!CHIAVI[iniziale]) throw new Error(`voice ${voce} has more than one staff (${iniziale}): its clef can only be set for the whole piece`);
  if (!(misura >= 1 && misura <= voci(score)[voce - 1].filter(Array.isArray).length)) throw new Error(`there is no measure ${misura}`);
  if (!(t >= 0)) throw new Error(`not a position: ${posizione}`);
  let k = parte(score, 'markers'); if (!k) score.splice(1, 0, k = ['markers']);
  const stesso = cambi(score).filter((q) => rigo[q.v - 1] === rigo[voce - 1] && q.m === misura && Math.abs(q.t - t) < PARI);
  if (chiave === null && !stesso.length) throw new Error('there is no clef change here');
  for (const q of stesso) k.splice(k.indexOf(q.marker), 1);
  if (chiave !== null) k.push([[String(voce), String(misura), String(posizione)], `clef-${chiave}`, 'none']);
  return scrivi(score);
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

// I segni di ottava nel MusicXML scritto da bach. Le altezze là sono quelle che si sentono, come vuole il formato:
// il segno dice di quanto si scrivono spostate. tratti: [{ v, tipo, da: { m, t }, a: { m, t } }], a è l'ultima nota.
export function conOttaveXml(testo, tratti, parti = []) {
  if (!tratti.length) return testo;
  const inizio = []; let v = 1; for (const n of parti.length ? parti : [1]) { inizio.push([v, v + n]); v += n; }
  let p = 0;
  return testo.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => {
    const [da] = inizio[p] ?? [p + 1]; p++; let m = 0, div = 1;
    return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => {
      m++; div = Number(/<divisions>(\d+)/.exec(M)?.[1] ?? div); let voce = da - 1;
      // Le voci della parte vengono una dopo l'altra, divise da <backup>.
      return M.split(/(?=<backup[\s>])/).map((pezzo) => {
        voce++; const suoi = tratti.filter((x) => x.v === voce); if (!suoi.length) return pezzo;
        const segno = (x, tipo) => `<direction placement="${OTTAVE[x.tipo] > 0 ? 'above' : 'below'}"><direction-type><octave-shift type="${tipo}" size="${x.tipo === '15ma' ? 15 : 8}"/></direction-type></direction>`;
        const qui = (q, t) => q.m === m && Math.abs(q.t * 4 * div - t) < .01, note = [...pezzo.matchAll(/<note[\s>][\s\S]*?<\/note>/g)], aggiunte = []; let t = 0;
        note.forEach((n, i) => {
          if (/<chord\s*\/>/.test(n[0])) return;
          for (const x of suoi) if (qui(x.da, t) && !x.aperto) { x.aperto = true; aggiunte.push([n.index, segno(x, OTTAVE[x.tipo] > 0 ? 'down' : 'up')]); }
          if (/<grace/.test(n[0])) return;
          let j = i; while (note[j + 1] && /<chord\s*\/>/.test(note[j + 1][0])) j++;
          for (const x of suoi) if (qui(x.a, t)) aggiunte.push([note[j].index + note[j][0].length, segno(x, 'stop')]);
          t += Number(/<duration>(\d+)/.exec(n[0])?.[1] ?? 0);
        });
        return aggiunte.sort((a, b) => b[0] - a[0]).reduce((s, [i, x]) => s.slice(0, i) + x + s.slice(i), pezzo);
      }).join('');
    });
  });
}
