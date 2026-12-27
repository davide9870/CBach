// tonalita.js — le armature come numeri: segni, nomi delle note, e il passaggio fra musica vera
// e score mostrato. Senza browser e senza bach. Lo usa armature.js, che spiega il perché.
//
//   armatura('Bbm')            { nome: 'Bbm', quinte: -5, minore: true }, oppure null. Anche 'D', 'DM', 'f#m', 'B flat minor'
//   segno('F', a)              alterazione della lettera in quell'armatura, in ottavi di tono (diesis = 4)
//   nomeDi(6600, a, 2)         il nome che dà bach a un'altezza in quell'armatura: 'F#5' (Do centrale = C5)
//   mostrata(testo)  vera(testo)     «score …» intero, nei due versi
//   cambi(testo)               [ { voce, misura, nome } ] in ordine; valgono dall'inizio della misura
//   disegno(chiave, da, a)     i segni da scrivere: [ { segno: 0 | 4 | -4, passo } ], bequadri compresi
import { leggi, scrivi } from '../script/llll.js';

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

// ---- Vera e mostrata. Nella musica vera un cambio è un marker «key-DM» sulla prima posizione della misura, per voce;
// nello score mostrato la voce è in Do (keys CM), il marker è «armatura-DM-CM» (nuova e di partenza) e ogni nota ha come
// alterazione la differenza dall'armatura del momento. Così bach mette un segno esattamente dove ne serve uno.
const parola = (e) => Array.isArray(e) && typeof e[0] === 'string', VERO = /^"?key-([^-"]+)"?$/, FINTO = /^"?armatura-([^-"]+)-([^-"]+)"?$/;
const eNota = (e) => parola(e) && e.length > 1 && (NOME.test(e[0]) || /^-?\d+(\.\d*)?$/.test(e[0]));
const marker = (l) => (l.find((e) => parola(e) && e[0] === 'markers') ?? []).slice(1).filter((m) => Array.isArray(m) && Array.isArray(m[0]));
const primaVoce = (l) => { const i = l.findIndex((e, j) => j && Array.isArray(e) && !parola(e)); return i < 0 ? l.length : i; };
const leggiCambi = (l, forma) => marker(l).flatMap((m) => { const x = forma.exec(m[1]); return x && armatura(x[1]) ? [{ voce: Number(m[0][0]), misura: Number(m[0][1]), nome: armatura(x[1]).nome, base: x[2], m }] : []; }).sort((a, b) => a.voce - b.voce || a.misura - b.misura);
export const cambi = (testo) => { const l = leggi(testo); return [...leggiCambi(l, VERO), ...leggiCambi(l, FINTO)].map(({ m, ...c }) => c); };

// Ogni accordo di una voce, con la misura a cui appartiene; f riceve anche le acciaccature.
function ogniNota(voce, f) {
  voce.filter(Array.isArray).forEach((mis, i) => { const giu = (l) => { for (const e of l) if (Array.isArray(e) && e[0] !== 'leveltype') { if (eNota(e)) f(e, i + 1); else if (e[0] !== 'slots') giu(e); } }; giu(mis.slice(1)); });
}
function altera(nota, k) {
  const muovi = (t) => { const s = spezza(t); if (!s) throw Error(`key signatures: unreadable note name “${t}”`); s.alterazione += k(s.lettera); return componi(s); };
  nota[0] = muovi(nota[0]); const g = nota.find((x) => parola(x) && x[0] === 'graphic'); if (g && NOME.test(g[1])) g[1] = muovi(g[1]);
}
function chiaviDi(l, voci) { let k = l.find((e) => parola(e) && e[0] === 'keys'); if (!k) l.splice(1, 0, k = ['keys', 'CM']); while (k.length <= voci) k.push(k.at(-1)); return k; }
const divisioneDi = (o) => Number(o?.divisione) || 2;

export function mostrata(testo, opzioni) {
  const l = leggi(testo), q = leggiCambi(l, VERO); if (!q.length) return testo;
  const voci = l.slice(primaVoce(l)).filter((e) => Array.isArray(e) && !parola(e)), keys = chiaviDi(l, voci.length);
  for (const v of new Set(q.map((c) => c.voce))) { if (!voci[v - 1]) continue;
    const base = armatura(keys[v]) ?? DO, suoi = q.filter((c) => c.voce === v);
    ogniNota(voci[v - 1], (n, m) => { const a = armatura(suoi.findLast((c) => c.misura <= m)?.nome ?? base.nome); if (!NOME.test(n[0])) n[0] = nomeDi(Number(n[0]), a, divisioneDi(opzioni)); altera(n, (x) => -segno(x, a)); });
    for (const c of suoi) c.m[1] = `armatura-${c.nome}-${base.nome}`; keys[v] = 'CM';
  }
  return scrivi(l);
}
export function vera(testo, opzioni) {
  const l = leggi(testo), q = leggiCambi(l, FINTO); if (!q.length) return testo;
  const voci = l.slice(primaVoce(l)).filter((e) => Array.isArray(e) && !parola(e)), keys = chiaviDi(l, voci.length);
  for (const v of new Set(q.map((c) => c.voce))) { if (!voci[v - 1]) continue;
    const suoi = q.filter((c) => c.voce === v), base = armatura(suoi[0].base) ?? DO;
    // Una nota in cents sullo score mostrato è appena stata scritta lì: il suo posto sul rigo è quello che bach le dà in Do.
    ogniNota(voci[v - 1], (n, m) => { const a = armatura(suoi.findLast((c) => c.misura <= m)?.nome ?? base.nome); if (!NOME.test(n[0])) n[0] = nomeDi(Number(n[0]), DO, divisioneDi(opzioni)); altera(n, (x) => segno(x, a)); });
    for (const c of suoi) c.m[1] = `key-${c.nome}`; keys[v] = base.nome;
  }
  return scrivi(l);
}

// ---- Dove vanno i segni sul rigo: passi dalla prima linea, gli stessi di bach per ogni chiave.
const PASSI = { G: ['8596374', '4736251'], F: ['6374152', [2, 5, 1, 4, 0, 3, -1]], Alto: ['7485263', '3625140'], Tenor: ['2637485', '5847362'], Soprano: ['3041526', '6251403'], Mezzo: ['5263748', '8473625'] };
const forma = (chiave) => { const f = PASSI[PASSI[chiave] ? chiave : /^F/.test(chiave) ? 'F' : 'G']; return f.map((x) => [...x].map(Number)); };
export function disegno(chiave, da, a) {
  const [diesis, bemolli] = forma(chiave), out = [], p = da?.quinte ?? 0, n = a.quinte;
  // Bequadri solo per i segni che spariscono, nell'ordine di quelli vecchi e prima dei nuovi.
  for (let i = 0; i < Math.abs(p); i++) if (p * n <= 0 || i >= Math.abs(n)) out.push({ segno: 0, passo: (p > 0 ? diesis : bemolli)[i] });
  for (let i = 0; i < Math.abs(n); i++) out.push({ segno: n > 0 ? 4 : -4, passo: (n > 0 ? diesis : bemolli)[i] });
  return out;
}
