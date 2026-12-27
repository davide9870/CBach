// tonalita.js — le armature come numeri: segni, nomi delle note, e il passaggio fra musica vera
// e score mostrato. Senza browser e senza bach. Lo usa armature.js, che spiega il perché.
//
//   armatura('Bbm')            { nome: 'Bbm', quinte: -5, minore: true }, oppure null. Anche 'D', 'DM', 'f#m', 'B flat minor'
//   segno('F', a)              alterazione della lettera in quell'armatura, in ottavi di tono (diesis = 4)
//   nomeDi(6600, a, 2)         il nome che dà bach a un'altezza in quell'armatura: 'F#5' (Do centrale = C5)
//   mostrata(testo)  vera(testo)     «score …» intero, nei due versi
//   cambi(testo)               [ { voce, misura, nome } ] in ordine; valgono dall'inizio della misura
//   mettiArmatura(testo, { misura, nome, voci }, nomi)     il testo vero con un'armatura in più, cambiata o tolta
//   disegno(chiave, da, a)     i segni da scrivere: [ { segno: 0 | 4 | -4, passo } ], bequadri compresi
import { accordi, conSpazio, leggi, nomeDi as nomeEsteso, righi, scrivi, senzaSpazio, spezza as spezzaEsteso, voci } from './mostrato.js';

// ---- Armature
const QUINTE = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 }, ORDINE = 'FCGDAEB', LETTERE = 'CDEFGAB';
const LUNGHI = [[/\s*(major|maj|maggiore)$/i, 'M'], [/\s*(minor|min|minore)$/i, 'm'], [/^([a-g])[\s-]*(sharp|♯)/i, '$1#'], [/^([a-g])[\s-]*(flat|♭)/i, '$1b']];
export function armatura(testo) {
  const t = LUNGHI.reduce((x, [da, a]) => x.replace(da, a), String(testo ?? '').trim());
  const m = /^([A-Ga-g])([#b]?)\s*([Mm]?)$/.exec(t); if (!m) return null;
  const lettera = m[1].toUpperCase(), minore = m[3] === 'm', quinte = QUINTE[lettera] + (m[2] === '#' ? 7 : m[2] ? -7 : 0) - (minore ? 3 : 0);
  return Math.abs(quinte) > 7 ? null : { nome: lettera + m[2] + (minore ? 'm' : 'M'), quinte, minore };
}
const DO = armatura('C');
export const segno = (lettera, { quinte }) => (quinte > 0 ? (ORDINE.indexOf(lettera) < quinte ? 4 : 0) : (ORDINE.indexOf(lettera) > 6 + quinte ? -4 : 0));

// ---- Nomi. Le alterazioni si contano in ottavi di tono; bach scrive # b x bb q d ^ v.
const VALE = { '#': 4, b: -4, x: 8, q: 2, '+': 2, d: -2, '-': -2, '^': 1, v: -1 };
const RESTI = { '-7': 'bb^', '-6': 'bd', '-5': 'bv', '-4': 'b', '-3': 'b^', '-2': 'd', '-1': 'v', 0: '', 1: '^', 2: 'q', 3: 'q^', 4: '#', 5: '#^', 6: '#q', 7: 'xv' };
export const scriviAlterazione = (n) => (n <= -8 ? 'bb' + (n === -15 ? 'bbb^' : scriviAlterazione(n + 8)) : n >= 8 ? 'x' + scriviAlterazione(n - 8) : RESTI[n]);
const NOME = /^([A-Ga-g])([#bxqd^v]*)(-?\d+)([+-]\d+(?:\/\d+)?t)?$/;
export function spezza(nome) { const m = NOME.exec(nome); return m ? { lettera: m[1].toUpperCase(), alterazione: [...m[2]].reduce((s, c) => s + VALE[c], 0), ottava: Number(m[3]), resto: m[4] ?? '' } : null; }
export const componi = ({ lettera, alterazione, ottava, resto = '' }) => lettera + scriviAlterazione(alterazione) + ottava + resto;
const SEMITONI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function centsDi(nome) { const s = spezza(nome); if (!s) return NaN; const [a, b = 1] = s.resto ? s.resto.slice(0, -1).split('/').map(Number) : [0]; return s.ottava * 1200 + SEMITONI[s.lettera] * 100 + s.alterazione * 25 + 200 * a / b; }

// La stessa scelta di bach (provata con 26 armature): dodici quinte di fila attorno alla tonalità. Do bemolle maggiore,
// dove bach scrive i diesis, segue la regola come le altre. Un'altezza che la griglia non ha tiene il resto in frazioni di tono:
// i cents scritti dopo il nome («C5+12c») bach li perde in silenzio.
export function nomeDi(cents, a = DO, divisione = 2) {
  const passo = 200 / (divisione || 2), griglia = Math.floor(cents / passo + .5) * passo, resto = Math.round((cents - griglia) * 1000) / 1000;
  const coda = resto ? `${resto < 0 ? '-' : '+'}${frazione(Math.abs(resto) / 200)}t` : '';
  const classe = ((griglia % 1200) + 1200) % 1200;
  if (classe % 100 === 0) {
    const da = a.quinte - (a.minore ? 2 : 4);
    for (let q = da; q < da + 12; q++) if ((((q * 7) % 12) + 12) % 12 === classe / 100) return conOttava(ORDINE[(((q + 1) % 7) + 7) % 7], Math.floor((q + 1) / 7) * 4, griglia) + coda;
  }
  // Quarti e ottavi di tono: la lettera più vicina alla sua altezza nell'armatura; a pari distanza quella sotto.
  const scelte = [...LETTERE].map((l) => { let d = classe - SEMITONI[l] * 100; if (d > 600) d -= 1200; if (d < -600) d += 1200; return { l, d, lontano: Math.abs(d - segno(l, a) * 25) }; }).filter((x) => Math.abs(x.d) <= 200 && x.d % 25 === 0);
  if (!scelte.length) return nomeDi(Math.round(cents / 25) * 25, a, 8) + `${cents < Math.round(cents / 25) * 25 ? '-' : '+'}${frazione(Math.abs(cents - Math.round(cents / 25) * 25) / 200)}t`;
  const s = scelte.sort((x, y) => x.lontano - y.lontano || y.d - x.d)[0]; return conOttava(s.l, s.d / 25, griglia) + coda;
}
const conOttava = (lettera, alterazione, cents) => componi({ lettera, alterazione, ottava: Math.round((cents - SEMITONI[lettera] * 100 - alterazione * 25) / 1200) });
function frazione(x) { for (let d = 1; d <= 200000; d *= d < 200 ? 200 : 10) { const n = Math.round(x * d); if (Math.abs(n / d - x) < 1e-9 || d === 200000) { let [a, b] = [n, d]; while (b) [a, b] = [b, a % b]; return `${n / a}/${d / a}`; } } }

// ---- Vera e mostrata. Nella musica vera un cambio è un marker «key-DM» all'inizio della misura, uno per voce;
// nello score mostrato la voce è in Do (keys CM), il marker è «armatura-DM-CM» (nuova e di partenza) e ogni nota ha come
// alterazione la differenza dall'armatura del momento. Così bach mette un segno esattamente dove ne serve uno.
// Serve anche senza cambi, se la voce ha un cambio di chiave e parte con un'armatura: bach la conterebbe sulle righe
// sbagliate. Allora sullo score mostrato c'è un «armatura-DM-DM» alla misura 1, che nella musica vera non esiste.
const VERO = /^key-([^-]+)$/, FINTO = /^armatura-([^-]+)-([^-]+)$/, eNome = (x) => typeof x === 'string' && NOME.test(x);
const parte = (l, nome) => l.find((e) => Array.isArray(e) && e[0] === nome);
function leggiCambi(l, forma) {
  return (parte(l, 'markers') ?? []).slice(1).flatMap((m) => {
    const x = Array.isArray(m) && Array.isArray(m[0]) && typeof m[1] === 'string' ? forma.exec(m[1].replace(/^"|"$/g, '')) : null, a = x && armatura(x[1]);
    return a ? [{ voce: Number(m[0][0]), misura: Number(m[0][1]), nome: a.nome, base: x[2] ?? null, marker: m }] : [];
  }).sort((a, b) => a.voce - b.voce || a.misura - b.misura);
}
export const eMostrata = (testo) => /\barmatura-/.test(testo);
export function cambi(testo) { const l = leggi(testo); return [...leggiCambi(l, VERO), ...leggiCambi(l, FINTO).filter((c) => c.misura > 1)].map(({ marker, ...c }) => c); }
function chiaviDi(l) { const quante = voci(l).length; let k = parte(l, 'keys'); if (!k) l.splice(1, 0, k = ['keys', 'CM']); while (k.length <= quante) k.push(k.at(-1)); return k; }

// Per ogni accordo l'armatura che vale lì, o null se la voce è come la scrive bach. Una nota legata a quella di prima resta
// nella sua armatura: sullo schermo le due altezze devono coincidere, altrimenti bach toglie la legatura.
export function* conArmatura(score, lista = leggiCambi(score, FINTO)) {
  let voce = 0, suoi = [], prima = null, legata = false;
  for (const x of accordi(score)) {
    if (x.v !== voce) { voce = x.v; suoi = lista.filter((c) => c.voce === voce); prima = null; legata = false; }
    const qui = !suoi.length ? null : legata ? prima : armatura(suoi.findLast((c) => c.misura <= x.m)?.nome ?? suoi[0].base) ?? DO;
    yield [x, qui]; prima = qui; if (x.note.length && !x.grazia) legata = x.note.some((n) => n[2] === '1'); else if (!x.note.length) legata = false;
  }
}
export function alteraNome(nome, a, verso) {
  const s = spezza(nome) ?? spezza(nomeEsteso({ ...spezzaEsteso(nome) })); if (!s) throw new Error(`key signatures: unreadable note name “${nome}”`);
  s.alterazione += verso * segno(s.lettera, a); return componi(s);
}
function altera(nota, a, verso, nomina) {
  if (!eNome(nota[0]) && /^-?[\d.]/.test(nota[0])) nota[0] = nomina(Number(nota[0]));
  nota[0] = alteraNome(nota[0], a, verso); const g = nota.find((x) => Array.isArray(x) && x[0] === 'graphic'); if (g && eNome(g[1])) g[1] = alteraNome(g[1], a, verso);
}

// Quanto è larga un'armatura, in spazi del rigo: come la scrive bach.
export const LARGO = { 4: 1.183, '-4': 1.017, 0: 1 }, larghezza = (segni) => segni.reduce((s, x) => s + LARGO[x.segno], 0);
const SPAZIO = .555, INTORNO = 1.1;   // uno spazio fisso dello slot 21, e il vuoto prima e dopo l'armatura, in spazi del rigo

const DOPO_PAUSA = 3.2;

// Una misura di sole pause non ha note a cui dare il testo invisibile: si allarga con «widthfactor», il fattore di bach (non con
// «width», che mostrerebbe il lucchetto). bach la disegna larga 110 punti a vzoom 100, dove uno spazio è 6, 83 se scrive il metro.
// I nostri fattori sono multipli di 1/64 più 1/1024: così al ritorno si riconoscono e si tolgono.
const eNostro = (x) => Array.isArray(x) && x[0] === 'widthfactor' && (Number(x[1]) * 1024) % 16 === 1;
const infoDi = (l) => voci(l).map((v) => v.filter(Array.isArray).map((m) => m[0]));
function allarga(l, m, w) {
  const tutte = infoDi(l), qui = tutte.map((v) => v[m - 1]).filter(Array.isArray); if (qui.some((i) => i.some((x) => Array.isArray(x) && /^width/.test(x[0])))) return;
  const metro = String(qui[0]?.[0]) === String(tutte.find((v) => v[m - 1])?.[m - 2]?.[0]), fattore = (Math.ceil((1 + w * 6 / (metro ? 110 : 83)) * 64) + 1 / 16) / 64;
  for (const i of qui) { if (i.length < 2) i.push([]); i.push(['widthfactor', String(fattore)]); }
}

export function mostrata(testo, { divisione = 2 } = {}) {
  if (!/\bkey-/.test(testo) && !/\b(clef|chiave)-/.test(testo)) return testo;
  const l = leggi(testo), keys = chiaviDi(l), quante = voci(l).length, tutti = leggiCambi(l, VERO); let lista = [];
  const mk = parte(l, 'markers'), togli = (c) => mk.splice(mk.indexOf(c.marker), 1);
  for (const c of tutti) if (c.voce < 1 || c.voce > quante) continue; else if (c.misura <= 1) { keys[c.voce] = c.nome; togli(c); } else lista.push(c);
  const rigo = righi(l), conChiave = new Set(mk.slice(1).filter((m) => typeof m[1] === 'string' && /^(clef|chiave)-/.test(m[1])).map((m) => rigo[Number(m[0][0]) - 1]));
  for (let v = 1; v <= quante; v++) if (conChiave.has(rigo[v - 1]) && !lista.some((c) => c.voce === v) && armatura(keys[v])?.quinte) {
    const m = [[String(v), '1', '0'], `armatura-${armatura(keys[v]).nome}-${armatura(keys[v]).nome}`, 'none']; mk.push(m); lista.push({ voce: v, misura: 1, nome: armatura(keys[v]).nome, marker: m });
  }
  if (!lista.length) return scrivi(l);
  lista = lista.map((c) => ({ ...c, base: armatura(keys[c.voce])?.nome ?? 'CM' })).sort((a, b) => a.voce - b.voce || a.misura - b.misura);
  const prime = new Map(), segni = new Map();   // per misura: il primo accordo con note, e i segni più larghi davanti alle prime note
  for (const [x, a] of conArmatura(l, lista)) {
    if (a) for (const n of x.note) altera(n, a, -1, (c) => nomeDi(c, a, divisione));
    if (!x.note.length) continue;
    const p = prime.get(x.m), t = x.t - (x.grazia ? 1e-6 : 0);
    if (!p || t < p.t - 1e-9) { prime.set(x.m, { t, nota: x.note[0] }); segni.set(x.m, 0); }
    if (Math.abs(prime.get(x.m).t - t) < 1e-9) segni.set(x.m, Math.max(segni.get(x.m), x.note.reduce((s, n) => { const k = spezza(n[0])?.alterazione; return s + (k ? 1.3 : 0); }, 0)));
  }
  const larghe = new Map(); let prima = null;
  for (const c of lista) { if (c.misura > 1) { const da = armatura(prima?.voce === c.voce ? prima.nome : c.base); larghe.set(c.misura, Math.max(larghe.get(c.misura) ?? 0, larghezza(disegno('G', da, armatura(c.nome))))); } prima = c; }
  // Con una pausa davanti, lo spazio si conta da lì e non dalla stanghetta.
  for (const [m, w] of larghe) if (w && prime.has(m)) conSpazio(prime.get(m).nota, Math.ceil((w + INTORNO - .55 + segni.get(m) + (prime.get(m).t > 1e-9 ? DOPO_PAUSA : 0)) / SPAZIO)); else if (w) allarga(l, m, w);
  for (const c of lista) { c.marker[1] = `armatura-${c.nome}-${c.base}`; keys[c.voce] = 'CM'; }
  return scrivi(l);
}
export function vera(testo, { divisione = 2 } = {}) {
  if (!eMostrata(testo)) return testo;
  const l = leggi(testo), keys = chiaviDi(l), lista = leggiCambi(l, FINTO), mk = parte(l, 'markers');
  // Una nota in cents sullo score mostrato è appena stata scritta lì: il suo posto sul rigo è quello che bach le dà in Do.
  for (const [x, a] of conArmatura(l, lista)) for (const n of x.note) { if (a) altera(n, a, 1, (c) => nomeDi(c, DO, divisione)); senzaSpazio(n); }
  for (const v of infoDi(l)) for (const i of v) if (Array.isArray(i)) for (let k = i.length - 1; k > 0; k--) if (eNostro(i[k])) i.splice(k, 1);
  for (const c of lista) { keys[c.voce] = armatura(c.base)?.nome ?? 'CM'; if (c.misura > 1) c.marker[1] = `key-${c.nome}`; else mk.splice(mk.indexOf(c.marker), 1); }
  return scrivi(l);
}

// Mette, cambia o toglie (nome null) un'armatura nella musica vera. Le note già scritte tengono il loro nome: nomi(x, k) dice
// come si chiama la nota k (da 0) dell'accordo x, quando nel testo ha solo i cents. voci: elenco, o null per tutte.
export function mettiArmatura(testo, { misura, nome, voci: quali = null }, nomi) {
  const l = leggi(testo), quante = voci(l).length, a = nome === null ? null : armatura(nome), m = Number(misura);
  if (nome !== null && !a) throw new Error(`unknown key signature “${nome}”: write it like D, Bb, F#m`);
  if (!Number.isInteger(m) || m < 1) throw new Error(`there is no measure ${misura}`);
  const elenco = (quali ?? Array.from({ length: quante }, (_, i) => i + 1)).map(Number);
  for (const v of elenco) { if (!(v >= 1 && v <= quante)) throw new Error(`there is no voice ${v}`); if (m > voci(l)[v - 1].filter(Array.isArray).length) { if (quali || voci(l).every((x) => m > x.filter(Array.isArray).length)) throw new Error(`there is no measure ${m}`); } }
  if (nome === null && m === 1) throw new Error('the first key signature can be changed, not removed: write C for none');
  const keys = chiaviDi(l), tutti = leggiCambi(l, VERO); let mk = parte(l, 'markers'), fatto = false;
  for (const v of elenco) {
    const suoi = tutti.filter((c) => c.voce === v), qui = suoi.filter((c) => c.misura === m), prima = armatura(suoi.findLast((c) => c.misura < m)?.nome ?? keys[v]) ?? DO;
    if (m === 1) { if (armatura(keys[v])?.nome !== a.nome) { keys[v] = a.nome; fatto = true; } continue; }
    const uguale = a && a.nome === prima.nome;
    if (qui.length === 1 && a && qui[0].nome === a.nome) continue;
    for (const c of qui) { mk.splice(mk.indexOf(c.marker), 1); fatto = true; }
    if (a && !uguale) { if (!mk) l.splice(1, 0, mk = ['markers']); mk.push([[String(v), String(m), '0'], `key-${a.nome}`, 'none']); fatto = true; }
  }
  if (!fatto) throw new Error(nome === null ? 'there is no key change here' : `the key signature here is already ${a.nome.replace(/M$/, '')}`);
  for (const x of accordi(l)) if (elenco.includes(x.v)) x.note.forEach((n, k) => { if (!eNome(n[0]) && /^-?[\d.]/.test(n[0])) { const giusto = Number(n[0]), detto = nomi(x, k), resto = giusto - centsDi(detto); n[0] = Math.abs(resto) < 1e-6 ? detto : detto + `${resto < 0 ? '-' : '+'}${frazione(Math.abs(resto) / 200)}t`; } });
  return scrivi(l);
}

// ---- Dove vanno i segni sul rigo: passi dalla prima linea, gli stessi di bach per ogni chiave.
const PASSI = { G: ['8596374', '4736251'], F: ['6374152', [2, 5, 1, 4, 0, 3, -1]], Alto: ['7485263', '3625140'], Tenor: ['2637485', '5847362'], Soprano: ['3041526', '6251403'], Mezzo: ['5263748', '8473625'], Barytone: [[4, 1, 5, 2, -1, 3, 0], [0, 3, -1, 2, 5, 1, 4]] };
const forma = (chiave) => { const f = PASSI[PASSI[chiave] ? chiave : /^F/.test(chiave) ? 'F' : 'G']; return f.map((x) => [...x].map(Number)); };
export function disegno(chiave, da, a) {
  const [diesis, bemolli] = forma(chiave), out = [], p = da?.quinte ?? 0, n = a.quinte;
  // Bequadri solo per i segni che spariscono, nell'ordine di quelli vecchi e prima dei nuovi.
  for (let i = 0; i < Math.abs(p); i++) if (p * n <= 0 || i >= Math.abs(n)) out.push({ segno: 0, passo: (p > 0 ? diesis : bemolli)[i] });
  for (let i = 0; i < Math.abs(n); i++) out.push({ segno: n > 0 ? 4 : -4, passo: (n > 0 ? diesis : bemolli)[i] });
  return out;
}
