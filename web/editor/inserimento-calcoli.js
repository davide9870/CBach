// inserimento-calcoli.js — i conti di inserimento.js, senza pagina: legge la llll di uno score e
// prepara i messaggi per bach (quasi sempre «overtype»). Si prova anche con Node.
//
// Le durate sono frazioni [n, d]. Un punto è { voce, da }, con «da» contato dall'inizio del brano.
// Ogni azione risponde { messaggi, da } (da: dove va il cursore dopo) oppure { errore }, in inglese.
//
// Cornice: lo spazio di un gruppo irregolare, { da, a, x, y, dentro }: x figure nel tempo di y.
// «Scritta» è la durata che si legge (1/8), «vera» quella che bach tiene nella llll (1/12 in terzina).

// ---- Frazioni
const mcd = (a, b) => { a = Math.abs(a); while (b) [a, b] = [b, a % b]; return a; };
export const fr = (n, d = 1) => { const g = mcd(n, d) || 1; return d < 0 ? [-n / g, -d / g] : [n / g, d / g]; };
export const leggiFr = (t) => { const [a, b = 1] = String(t).split('/').map(Number); return fr(a, b); };
export const testo = ([n, d]) => (n === 0 ? '0' : `${n}/${d}`);
export const piu = ([a, b], [c, d]) => fr(a * d + c * b, b * d);
export const meno = ([a, b], [c, d]) => fr(a * d - c * b, b * d);
export const per = ([a, b], [c, d]) => fr(a * c, b * d);
export const diviso = ([a, b], [c, d]) => fr(a * d, b * c);
export const cfr = ([a, b], [c, d]) => Math.sign(a * d - c * b);
const ZERO = [0, 1], UNO = [1, 1];
const minimo = (a, b) => (cfr(a, b) <= 0 ? a : b), massimo = (a, b) => (cfr(a, b) >= 0 ? a : b);
const dispari = (n) => { while (n && n % 2 === 0) n /= 2; return n; };
const semplice = ([, d]) => dispari(d) === 1;                     // si scrive senza gruppi irregolari
// Una figura sola: intera, puntata o doppiamente puntata.
const figura = ([n, d]) => dispari(d) === 1 && [1, 3, 7].includes(dispari(n));

// ---- Lettura
export function parse(t) {
  const k = t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s[\]]+/g) ?? []; let i = 0;
  const f = () => { const a = []; while (i < k.length) { const x = k[i++]; if (x === '[') a.push(f()); else if (x === ']') return a; else a.push(x); } return a; };
  return f();
}
export const scrivi = (a) => (Array.isArray(a) ? `[${a.map(scrivi).join(' ')}]` : a);

// Il corpo della llll (dump body) come voci. In ogni voce gli eventi sono in fila, anche oltre le stanghette:
// { da, d, pausa, resto, grazie, coda }: resto è tutto ciò che segue la durata, com'è scritto.
// gruppi: i livelli che bach segna come irregolari (leveltype, bit 16), { da, a, dentro }: le durate da sole non bastano a dire
// se sei crome di terzina sono un gruppo o due.
const livello = (e) => Array.isArray(e) && /^(leveltype|tupletinfo)$/.test(e[0]), testata = (e) => /^[a-z]/i.test(e[0]);
// numero: quello che bach mostra sul gruppo; se non è scritto in «tupletinfo» conta la figura più breve.
const numeroDi = (c, durate) => { const [n, d] = diviso(meno(c.a, c.da), durate.reduce(mcdFr)); return d === 1 ? n : undefined; };
export function leggiVoci(corpo) {
  return parse(corpo).slice(1).filter((v) => Array.isArray(v) && !(typeof v[0] === 'string' && testata(v))).map((voce) => {
    const misure = [], eventi = [], gruppi = []; let qui = ZERO;
    for (const m of voce.filter(Array.isArray)) {
      const metro = m[0][0], [num, den] = metro, inizio = qui, primo = eventi.length; let grazie = [];
      const durata = fr(Array.isArray(num) ? num.reduce((a, b) => a + Number(b), 0) : Number(num), Number(den));
      const giu = (l, casa) => l.forEach((c) => {
        if (Array.isArray(c)) {
          if (livello(c)) return;
          const tipo = Number(c.find((e) => Array.isArray(e) && e[0] === 'leveltype')?.[1] ?? 0), dentro = c.filter((e) => !livello(e));
          if (dentro[0] === 'g') { grazie.push(scrivi(dentro)); return; }
          if (typeof c[0] !== 'string') {
            if (!(tipo & 16)) { giu(dentro, casa); return; }
            const g = { da: qui, a: qui, dentro: [] }, k = eventi.length, info = c.find((e) => Array.isArray(e) && e[0] === 'tupletinfo'); giu(dentro, g.dentro); g.a = qui;
            if (cfr(g.da, g.a) < 0) { g.numero = g.dentro.length || casa !== gruppi ? undefined : info ? (Number(info[1].split('/')[1] ?? 1) * Number(info[4])) / Number(info[3]) : numeroDi(g, eventi.slice(k).map((e) => e.d)); casa.push(g); } return;
          }
          if (!/^-?\d+(\/\d+)?$/.test(c[0])) return;
        } else if (!/^-\d+(\/\d+)?$/.test(c)) return;           // una pausa si può scrivere anche senza parentesi
        const [capo, ...resto] = Array.isArray(c) ? c : [c], d = leggiFr(capo.replace('-', ''));
        eventi.push({ da: qui, d, pausa: capo[0] === '-', resto, grazie }); grazie = []; qui = piu(qui, d);
      });
      giu(m.slice(1), gruppi);
      if (grazie.length && eventi.length > primo) eventi.at(-1).coda = grazie;
      misure.push({ da: inizio, durata, metro: scrivi(metro), tempo: fr(1, Number(den)) }); qui = piu(inizio, durata);
    }
    return { misure, eventi, lunga: qui, gruppi };
  });
}
// Lo stesso da base.musica(), che dà la musica vera anche quando lo score mostrato è un altro. corpo: il testo con i livelli.
let letto = { corpo: '', livelli: [] };   // l'ultimo, per non rileggerlo a ogni ridisegno
export function daMusica(musica, corpo = '') {
  if (corpo !== letto.corpo) letto = { corpo, livelli: corpo ? leggiVoci(corpo) : [] }; const { livelli } = letto;
  return musica.map((voce, v) => {
    const misure = [], eventi = []; let inizio = ZERO;
    for (const m of voce) {
      const den = Array.isArray(m.metro[1]) ? 4 : Number(m.metro[1]), primo = eventi.length; let grazie = [];
      for (const a of m.accordi) {
        if (a.grazia) { grazie.push(scrivi(a.llll)); continue; }
        eventi.push({ da: piu(inizio, a.posizione), d: a.durata, pausa: a.pausa, resto: a.llll.slice(1), grazie: grazie.length ? [`[g ${grazie.join(' ')}]`] : [] }); grazie = [];
      }
      if (grazie.length && eventi.length > primo) eventi.at(-1).coda = [`[g ${grazie.join(' ')}]`];
      misure.push({ da: inizio, durata: m.durata, metro: scrivi(m.metro), tempo: fr(1, den) }); inizio = piu(inizio, m.durata);
    }
    return { misure, eventi, lunga: inizio, gruppi: livelli[v]?.gruppi ?? [] };
  });
}
const fine = (e) => piu(e.da, e.d);
const note = (e) => (e.pausa ? [] : e.resto.filter(Array.isArray).filter((n) => /^-?\d|^[A-G]/.test(n[0])));
const legata = (n) => n[2] === '1';

// Altezza in midicent, per confrontare 6300 con Eb5 (in bach C5 è il Do centrale).
const GRADI = { C: 0, D: 200, E: 400, F: 500, G: 700, A: 900, B: 1100 }, SEGNI = { '#': 100, b: -100, x: 200, n: 0, q: 50, d: -50, '+': 50, '-': -50, '^': 25, v: -25 };
export function cents(t) {
  if (!Number.isNaN(Number(t))) return Number(t);
  const m = /^([A-G])([^\d]*?)(-?\d+)/.exec(t); if (!m) return NaN;
  return GRADI[m[1]] + [...m[2]].reduce((a, c) => a + (SEGNI[c] ?? 0), 0) + 1200 * Number(m[3]);
}
const uguali = (a, b) => a === b || Math.abs(cents(a) - cents(b)) < 1;

// L'evento dopo è solo il seguito di questo: ogni sua nota arriva da una legatura di valore.
const segue = (e, dopo) => !!dopo && !e.pausa && !dopo.pausa && !dopo.grazie.length && note(dopo).every((n) => note(e).some((q) => legata(q) && uguali(q[0], n[0])));
// Il suono intero di cui fa parte l'evento i: [primo, ultimo].
export function catena(eventi, i) {
  let a = i, b = i;
  while (a > 0 && segue(eventi[a - 1], eventi[a])) a--;
  while (segue(eventi[b], eventi[b + 1])) b++;
  return [a, b];
}

// ---- Misure
export const aMisura = (voce, da) => {
  let i = voce.misure.findIndex((m) => cfr(da, piu(m.da, m.durata)) < 0); if (i < 0) i = voce.misure.length;
  return { m: i + 1, p: i < voce.misure.length ? meno(da, voce.misure[i].da) : meno(da, voce.lunga) };
};
export const daMisura = (voce, m, p) => piu(voce.misure[m - 1].da, p);

// ---- Cornici: i gruppi irregolari si riconoscono dalle durate, poi si correggono con i livelli di bach.
const rapportoDi = (x, q) => { let y = q; while (y * 2 < x) y *= 2; return y; };
const mcdFr = (p, q) => fr(mcd(p[0] * q[1], q[0] * p[1]), p[1] * q[1]);
function cerca(eventi, inizio, scala) {
  const out = [];
  for (let i = 0; i < eventi.length; i++) {
    const vera = (t) => per(meno(t, inizio), scala);
    if (semplice(vera(fine(eventi[i])))) continue;
    let j = i; while (j < eventi.length - 1 && !semplice(vera(fine(eventi[j])))) j++;
    const pezzi = eventi.slice(i, j + 1), durate = pezzi.map((e) => per(e.d, scala)), da = pezzi[0].da, a = fine(pezzi.at(-1));
    const x = dispari(durate.reduce((q, [, d]) => (q * d) / mcd(q, d), 1)), q = dispari(durate.reduce((g, [n]) => mcd(g, n), 0));
    let scelta = null;                                        // un gruppo dentro l'altro: 15 è 3 dentro 5, o 5 dentro 3
    for (let p = 3; p < x; p += 2) if (x % p === 0) {
      const y = rapportoDi(p, 1), dentro = cerca(pezzi, da, per(scala, fr(p, y)));
      if (dentro.some((c) => cfr(c.da, da) === 0 && cfr(c.a, a) === 0)) continue;
      const lungo = Math.max(...dentro.map((c) => meno(c.a, c.da)).map(([n, d]) => n / d));
      if (!scelta || lungo < scelta.lungo) scelta = { x: p, y, dentro, lungo };
    }
    out.push(scelta ? { da, a, x: scelta.x, y: scelta.y, dentro: scelta.dentro } : { da, a, x, y: rapportoDi(x, q), dentro: [] });
    i = j;
  }
  return out.reduce((l, c) => { const p = l.at(-1); if (p && spezzata(p, c, eventi, scala)) l[l.length - 1] = { ...p, a: c.a, dentro: [...p.dentro, ...c.dentro] }; else l.push(c); return l; }, []);
}
// bach divide sul quarto la pausa (o la nota legata) in mezzo a un gruppo: tre settimini e mezzo e tre e mezzo sono un gruppo solo.
// Si capisce perché la parte avrebbe un'unità più piccola di ogni sua nota.
function spezzata(p, c, eventi, scala) {
  if (cfr(p.a, c.da) !== 0 || p.x !== c.x || p.y !== c.y) return false;
  const i = eventi.findIndex((e) => cfr(e.da, c.da) === 0), prima = eventi[i - 1], dopo = eventi[i];
  if (!(prima.pausa && dopo.pausa) && !segue(prima, dopo)) return false;
  const unita = diviso(meno(p.a, p.da), [p.x, 1]), vicine = eventi.filter((e) => e !== prima && e !== dopo && !e.pausa && cfr(e.da, p.da) >= 0 && cfr(e.da, c.a) < 0);
  return vicine.every((e) => cfr(per(e.d, fr(p.x, p.y)), unita) > 0) && semplice(per(meno(c.a, p.da), scala));
}
export function cornici(voce) {
  const lette = voce.misure.flatMap((m) => cerca(voce.eventi.filter((e) => cfr(e.da, m.da) >= 0 && cfr(e.da, piu(m.da, m.durata)) < 0), m.da, UNO));
  const noti = (voce.gruppi ?? []).flatMap((g) => valida(voce.eventi, g, UNO));
  return [...noti, ...lette.filter((c) => !noti.some((g) => cfr(g.da, c.a) < 0 && cfr(c.da, g.a) < 0))].sort((p, q) => cfr(p.da, q.da));
}
// Ciò che sta direttamente in un gruppo, come durate: le sue note e i gruppi interni, interi. null se una nota ne passa il bordo.
function pezziDi(eventi, da, a, dentro) {
  const l = eventi.filter((e) => cfr(e.da, a) < 0 && cfr(fine(e), da) > 0); if (l.some((e) => !e.pausa && (cfr(e.da, da) < 0 || cfr(fine(e), a) > 0))) return null;
  const mie = l.map((e) => ({ da: massimo(e.da, da), a: minimo(fine(e), a) })).filter((e) => !dentro.some((c) => cfr(e.da, c.da) >= 0 && cfr(e.a, c.a) <= 0));
  return [...mie, ...dentro].map((c) => ({ da: c.da, d: meno(c.a, c.da) }));
}
// Un gruppo già noto vale ancora se le note ci stanno dentro e ne seguono la divisione; altrimenti restano quelli interni validi.
function valida(eventi, g, scala) {
  const prova = (x, y) => {
    const s = per(scala, fr(x, y)), dentro = g.dentro.flatMap((c) => valida(eventi, c, s)), pezzi = pezziDi(eventi, g.da, g.a, dentro); if (!pezzi) return null;
    return pezzi.every((p) => semplice(per(p.d, s))) && pezzi.some((p) => !semplice(per(meno(p.da, g.da), scala)) || !semplice(per(p.d, scala))) ? { da: g.da, a: g.a, x, y, dentro, numero: g.numero } : null;
  };
  if (g.x) { const c = prova(g.x, g.y); return c ? [c] : g.dentro.flatMap((q) => valida(eventi, q, scala)); }
  // Il rapporto si legge dalle durate: il più piccolo che le rende tutte figure normali.
  const p = pezziDi(eventi, g.da, g.a, g.dentro); if (!p) return g.dentro.flatMap((q) => valida(eventi, q, scala));
  const d = p.map((q) => per(q.d, scala)), x = dispari(d.reduce((q, [, n]) => (q * n) / mcd(q, n), 1)), q = dispari(d.reduce((k, [n]) => mcd(k, n), 0));
  for (let k = 3; k <= x; k += 2) if (x % k === 0) { const c = prova(k, rapportoDi(k, k === x ? q : 1)); if (c) return [c]; }
  return g.dentro.flatMap((c) => valida(eventi, c, scala));
}
// Il gruppo che si sta scrivendo vince su ciò che si legge nella musica: tiene il rapporto scelto (7:8 e non 7:4).
export function conAttivo(elenco, attivo) {
  if (!attivo) return elenco;
  const stesso = (c) => cfr(c.da, attivo.da) === 0 && cfr(c.a, attivo.a) === 0;
  if (elenco.some(stesso)) return elenco.map((c) => (stesso(c) ? { ...attivo, dentro: c.dentro } : c));
  const contiene = elenco.find((c) => cfr(c.da, attivo.da) <= 0 && cfr(c.a, attivo.a) >= 0);
  if (contiene) return elenco.map((c) => (c === contiene ? { ...c, dentro: conAttivo(c.dentro, attivo) } : c));
  return [...elenco.filter((c) => cfr(c.a, attivo.da) <= 0 || cfr(c.da, attivo.a) >= 0), { ...attivo, dentro: [] }].sort((p, q) => cfr(p.da, q.da));
}
// La cornice più interna in un punto, quanto vi si allungano le figure (scritta / vera) e dove finisce quel tratto.
export function tratto(elenco, da) {
  let scala = UNO, dentro = null, confine = null, lista = elenco;
  for (;;) {
    const c = lista.find((q) => cfr(q.da, da) <= 0 && cfr(da, q.a) < 0), poi = lista.find((q) => cfr(q.da, da) > 0);
    if (poi) confine = confine ? minimo(confine, poi.da) : poi.da;
    if (!c) return { scala, cornice: dentro, confine };
    scala = per(scala, fr(c.x, c.y)); dentro = c; confine = c.a; lista = c.dentro;
  }
}
// Una durata scritta, a partire da un punto, come durate vere: esce da un gruppo o vi entra cambiando passo.
export function stendi(elenco, da, scritta) {
  const pezzi = []; let manca = scritta, qui = da;
  while (cfr(manca, ZERO) > 0) {
    const { scala, confine } = tratto(elenco, qui), vera = diviso(manca, scala), posto = confine && meno(confine, qui);
    if (!posto || cfr(vera, posto) <= 0) { pezzi.push(vera); qui = piu(qui, vera); break; }
    pezzi.push(posto); qui = confine; manca = meno(manca, per(posto, scala));
  }
  return { pezzi, fine: qui };
}

// ---- Griglia: le linee di una misura, { da, p, forte, gruppo }. Dentro un gruppo irregolare segue la sua divisione: almeno una
// linea per ogni nota del gruppo (cinque in una quintina), più fitta se la griglia scelta o le note scritte sono più brevi.
export function linee(voce, m, unita, elenco) {
  const mis = voce.misure[m - 1], alla = piu(mis.da, mis.durata), tonda = semplice(unita), out = [];
  const passoDi = (c, u) => [...pezziDi(voce.eventi, c.da, c.a, c.dentro) ?? []].map((p) => p.d).concat(tonda ? [u] : []).reduce(mcdFr, diviso(meno(c.a, c.da), [c.x, 1]));
  const riempi = (da, a, passo, u, dentro, origine, gruppo) => {
    const k0 = Math.ceil((([n, d]) => n / d)(diviso(meno(da, origine), passo)) - 1e-9);
    for (let k = k0, t = piu(origine, per(passo, [k, 1])); cfr(t, a) < 0; t = piu(origine, per(passo, [++k, 1]))) if (!dentro.some((c) => cfr(c.da, t) <= 0 && cfr(t, c.a) < 0)) out.push({ da: t, p: meno(t, mis.da), gruppo });
    for (const c of dentro) if (cfr(c.da, a) < 0 && cfr(c.a, da) > 0) { const v = per(u, fr(c.y, c.x)); riempi(c.da, c.a, passoDi(c, v), v, c.dentro, c.da, true); }
  };
  riempi(mis.da, alla, unita, unita, elenco, mis.da, false);
  return out.map((l) => ({ ...l, forte: diviso(l.p, mis.tempo)[1] === 1 })).sort((p, q) => cfr(p.da, q.da));
}

// ---- Una voce che si può cambiare: tiene il conto di ciò che va riscritto.
const pausa = (da, d) => ({ da, d, pausa: true, resto: [], grazie: [] });
const slega = (e) => ({ ...e, resto: e.resto.map((n) => (Array.isArray(n) && legata(n) ? [n[0], n[1], '0', ...n.slice(3)] : n)) });
class Linea {
  constructor(voce) { this.voce = voce; this.cornici = cornici(voce); this.eventi = voce.eventi.slice(); this.lunga = voce.lunga; this.zone = []; }
  tocca(da, a) { if (cfr(da, a) < 0) this.zone.push([da, a]); }
  metti(da, a, nuovi) {                                      // al posto di [da, a), che parte e finisce fra due eventi
    const i = this.eventi.findIndex((e) => cfr(e.da, da) >= 0), prima = i < 0 ? this.eventi : this.eventi.slice(0, i);
    this.eventi = [...prima, ...nuovi, ...this.eventi.filter((e) => cfr(e.da, a) >= 0)]; this.tocca(da, a);
  }
  allunga(a) { if (cfr(a, this.lunga) > 0) { this.eventi.push(pausa(this.lunga, meno(a, this.lunga))); this.lunga = a; } }
  // Svuota [da, a). Un suono che comincia prima si accorcia; di uno che va oltre resta la parte dopo «a», ancora nota.
  libera(da, a) {
    this.allunga(a);
    const oltre = this.eventi.find((e) => cfr(e.da, a) < 0 && cfr(fine(e), a) > 0), i = this.eventi.findIndex((e) => cfr(e.da, da) < 0 && cfr(fine(e), da) >= 0), dopo = [];
    if (oltre) {
      // Se il suo inizio resta al suo posto, slot e acciaccature restano lì: il seguito è una nota semplice.
      const doppio = cfr(oltre.da, da) < 0, resto = doppio ? oltre.resto.map((n) => (note(oltre).includes(n) ? n.slice(0, 3) : n)) : oltre.resto;
      dopo.push({ ...oltre, da: a, d: meno(fine(oltre), a), grazie: [], resto });
    }
    if (i >= 0) {
      const q = this.eventi[i];
      if (cfr(fine(q), da) > 0) { const { coda, ...senza } = slega(q); this.eventi[i] = { ...senza, d: meno(da, q.da) }; }
      else if (note(q).some(legata)) { this.eventi[i] = slega(q); this.tocca(q.da, da); }
    }
    const fino = oltre ? fine(oltre) : a; this.metti(da, fino, [pausa(da, meno(a, da)), ...dopo]);
  }
  // Eventi con «da» già giusto, al posto di ciò che c'è.
  scrivi(da, nuovi) {
    if (!nuovi.length) return; const a = fine(nuovi.at(-1)); this.libera(da, a); this.metti(da, a, nuovi);
  }
}

// I messaggi per portare in bach ciò che è cambiato. voci: tutte, per aggiungere le misure alla pari.
// Un gruppo irregolare toccato si riscrive intero, con le sue parentesi e «leveltype 16»: è il livello che bach dà ai
// gruppi voluti da chi scrive, e così non lo spezza sul quarto (vale anche per un gruppo dentro l'altro).
const INTERO = '[leveltype 16]';
// Il numero mostrato resta quello di prima anche quando entrano note più brevi: bach di suo conterebbe la figura più breve
// (12 su una terzina di semiminime con una semicroma). «tupletinfo»: rapporto, figura più breve, 1, numero diviso per il rapporto.
// Serve anche con una nota che da sola è una figura normale (croma puntata di terzina = croma): senza, bach accorcia il gruppo.
// Nei gruppi uno dentro l'altro bach mette il numero giusto da solo, e «tupletinfo» lì cambia le figure.
function testaGruppo(c, durate, dentroUnAltro) {
  const k = mcd(c.x, c.y), x = c.x / k, y = c.y / k, numero = c.numero ?? (c.nato ? c.x : undefined);
  if (dentroUnAltro || c.dentro.length || !numero || numero % x || (numero === numeroDi(c, durate) && (semplice(fr(1, x)) || !durate.some(semplice)))) return INTERO;
  return `[leveltype 272] [tupletinfo ${y}/${x} 1/${per(durate.reduce(mcdFr), fr(x, y))[1]} 1 ${numero / x}]`;
}
// attivo: il gruppo che si sta scrivendo, o più gruppi appena fatti.
function consegna(voci, v, linea, attivo) {
  const voce = voci[v - 1], messaggi = [], aggiunte = [];
  let lunga = voce.lunga; const ultima = voce.misure.at(-1);
  while (cfr(lunga, linea.lunga) < 0) { lunga = piu(lunga, ultima.durata); aggiunte.push(lunga); }
  const pari = voci.map((q, i) => i + 1).filter((i) => voci[i - 1].misure.length === voce.misure.length);
  const metri = pari.map((i) => voci[i - 1].misure.at(-1).metro), insieme = pari.length === voci.length && metri.every((m) => m === metri[0]);
  for (const _ of aggiunte) if (insieme) messaggi.push(`appendmeasure all [[${metri[0]}]]`); else pari.forEach((i, k) => messaggi.push(`appendmeasure ${i} [[${metri[k]}]]`));
  const misure = [...voce.misure]; for (const a of aggiunte) misure.push({ ...ultima, da: meno(a, ultima.durata) });
  const nuova = { misure, eventi: linea.eventi, lunga };
  const voluti = [attivo ?? []].flat().filter((c) => c.nato);
    // Il gruppo che si scrive entra prima del controllo: senza, un gruppo che ne contiene un altro risulta sbagliato e sparisce.
    const elenco = voluti.reduce(conAttivo, cornici({ ...nuova, eventi: spezza(nuova), gruppi: voluti.reduce(conAttivo, linea.cornici) }));
  // Zone unite; una nota con acciaccature subito dopo una zona le perderebbe: entra anche lei.
  let zone = linea.zone.map((z) => [...z]);
  for (const z of zone) for (const c of elenco) if (cfr(z[0], c.a) < 0 && cfr(z[1], c.da) > 0) { z[0] = minimo(z[0], c.da); z[1] = massimo(z[1], c.a); }
  for (const z of zone) for (let e; (e = linea.eventi.find((q) => cfr(q.da, z[1]) === 0 && q.grazie.length));) z[1] = fine(e);
  // Ciò che si scrive subito dopo un gruppo con «tupletinfo» bach lo mette dentro quel gruppo: si riscrivono insieme.
  for (const z of zone) for (let c; !misure.some((m) => cfr(m.da, z[0]) === 0) && (c = elenco.find((q) => cfr(q.a, z[0]) === 0));) z[0] = c.da;
  zone.sort((p, q) => cfr(p[0], q[0]));
  zone = zone.reduce((l, z) => { const u = l.at(-1); if (u && cfr(z[0], u[1]) <= 0) u[1] = massimo(u[1], z[1]); else l.push(z); return l; }, []);
  for (const [da, a] of zone) {
    const dentro = linea.eventi.flatMap((e) => ritaglia(e, da, a)).flatMap((e) => dividiPausa(e, elenco));
    // Le parti di un livello, ognuna con la sua durata e il suo testo.
    const parti = (lista, cs, sotto) => {
      const out = [];
      for (let i = 0; i < lista.length;) {
        const c = cs.find((q) => cfr(q.da, lista[i].da) === 0 && cfr(q.a, a) <= 0);
        if (c) { const mie = lista.filter((e) => cfr(e.da, c.da) >= 0 && cfr(e.da, c.a) < 0); // Due gruppi uno di seguito all'altro dentro un altro gruppo: senza un livello in più bach li unisce (due terzine → un 6).
          const accanto = sotto && cs.some((q) => q !== c && (cfr(q.a, c.da) === 0 || cfr(q.da, c.a) === 0));
          const note = unita(c, parti(mie, c.dentro, true));
          out.push({ gruppo: true, a: c.a, t: `[${testaGruppo(c, mie.map((e) => e.d), sotto)} ${accanto ? `[${note}]` : note}]` }); i += mie.length; }
        else { const e = lista[i++]; out.push({ a: fine(e), grazie: e.grazie.length, t: [...e.grazie, scrivi([(e.pausa ? '-' : '') + testo(e.d), ...e.resto]), ...(e.coda ?? [])].join(' ') }); }
      }
      return out;
    };
    // In un gruppo le note che dividono una sua unità stanno fra parentesi: senza, bach divide per pulsazioni e spezza il gruppo.
    const unita = (c, lista) => {
      const passo = per(meno(c.a, c.da), [mcd(c.x, c.y), c.x]), pezzi = [[]];
      for (const q of lista) { pezzi.at(-1).push(q.t); if (diviso(meno(q.a, c.da), passo)[1] === 1) pezzi.push([]); }
      const pieni = pezzi.filter((l) => l.length); return pieni.map((l) => (l.length > 1 && pieni.length > 1 ? `[${l.join(' ')}]` : l.join(' '))).join(' ');
    };
    const { m, p } = aMisura(nuova, da);
    // Dopo un gruppo che finisce sulla stanghetta serve un «overtype» a parte: tutto insieme a bach dà «division by zero».
    // Anche davanti a una misura che comincia con acciaccature: tutto insieme, bach le metterebbe prima della stanghetta.
    const battute = []; let qui = da, gruppo = false;
    for (const q of parti(dentro, elenco)) { if (!battute.length || ((gruppo || q.grazie) && misure.some((x) => cfr(x.da, qui) === 0))) battute.push({ da: qui, t: [] }); battute.at(-1).t.push(q.t); qui = q.a; gruppo = q.gruppo; }
    for (const b of battute) { const { m, p } = aMisura(nuova, b.da); messaggi.push(`overtype [[${v} ${m} ${testo(p)}]] [ [ ${b.t.join(' ')} ] ]`); }
  }
  return messaggi;
}
// Le pause lunghe si dividono sulle stanghette, così le cornici si riconoscono misura per misura.
const spezza = ({ misure, eventi }) => eventi.flatMap((e) => misure.filter((m) => cfr(m.da, fine(e)) < 0 && cfr(piu(m.da, m.durata), e.da) > 0).map((m) => { const da = massimo(m.da, e.da); return { ...e, da, d: meno(minimo(piu(m.da, m.durata), fine(e)), da) }; }));
const ritaglia = (e, da, a) => { const p = massimo(da, e.da), q = minimo(a, fine(e)); return cfr(p, q) < 0 ? [{ ...e, da: p, d: meno(q, p), grazie: cfr(p, e.da) === 0 ? e.grazie : [], coda: cfr(q, fine(e)) === 0 ? e.coda : undefined }] : []; };
function dividiPausa(e, elenco) {
  if (!e.pausa) return [e];
  const tagli = []; const giu = (l) => l.forEach((c) => { tagli.push(c.da, c.a); giu(c.dentro); }); giu(elenco);
  const out = []; let da = e.da, grazie = e.grazie;
  for (const t of tagli.filter((t) => cfr(t, e.da) > 0 && cfr(t, fine(e)) < 0).sort(cfr)) if (cfr(t, da) > 0) { out.push({ ...pausa(da, meno(t, da)), resto: e.resto, grazie }); da = t; grazie = []; }
  out.push({ ...e, da, d: meno(fine(e), da), grazie }); return out;
}
// Le cornici si toccano solo per intero: una zona che ne copre un pezzo la romperebbe.
const rompe = (elenco, da, a) => elenco.some((c) => cfr(da, c.a) < 0 && cfr(a, c.da) > 0 && !(cfr(da, c.da) <= 0 && cfr(a, c.a) >= 0) && !(cfr(da, c.da) >= 0 && cfr(a, c.a) <= 0));

// ---- Azioni. contesto: { voci, attivo }: attivo è il gruppo che si sta scrivendo.
const eventoIn = (voce, da) => voce.eventi.findIndex((e) => cfr(e.da, da) <= 0 && cfr(fine(e), da) > 0);

// Una nota, un accordo (altezze: più nomi) o, senza altezze, una pausa. Una nota scritta dove ci sono già acciaccature le tiene.
export function inserisci({ voci, attivo = null }, { voce: v, da }, { altezze = [], scritta, velocity = 100 }) {
  const voce = voci[v - 1], elenco = conAttivo(cornici(voce), attivo), linea = new Linea(voce), grazie = (altezze.length && voce.eventi.find((e) => cfr(e.da, da) === 0)?.grazie) || [];
  if (attivo && !attivo.nato && cfr(da, attivo.da) >= 0 && cfr(da, attivo.a) < 0) linea.libera(attivo.da, attivo.a);
  const { pezzi, fine: poi } = stendi(elenco, da, scritta); let qui = da;
  linea.scrivi(da, pezzi.map((d, i) => { const e = altezze.length ? { da: qui, d, pausa: false, grazie: i ? [] : grazie, resto: altezze.map((n) => [n, String(velocity), i < pezzi.length - 1 ? '1' : '0']) } : pausa(qui, d); qui = piu(qui, d); return e; }));
  return { messaggi: consegna(voci, v, linea, attivo && { ...attivo, nato: true }), da: poi };
}

// Per il modo in cui la musica dopo scorre (scorrimento.js): che cosa mettere nel punto. Un gruppo che si comincia si mette
// intero; dentro un gruppo che c'è già non scorre nulla: null, e si usa inserisci.
export function daInserire({ voci, attivo = null }, { voce: v, da }, { altezze = [], scritta, velocity = 100 }) {
  const nuovo = attivo && !attivo.nato && cfr(attivo.da, da) === 0;
  // Dentro un gruppo si scrive sul posto; al suo inizio invece il gruppo scorre come il resto.
  const k = nuovo ? null : tratto(conAttivo(cornici(voci[v - 1]), attivo), da).cornice;
  if (k && cfr(k.da, da) !== 0) return null;
  const evento = (d) => (altezze.length ? scrivi([testo(d), ...altezze.map((n) => [n, String(velocity), '0'])]) : `[-${testo(d)}]`);
  if (!nuovo) return { contenuto: evento(scritta), da: piu(da, scritta) };
  const vera = per(scritta, fr(attivo.y, attivo.x)), resto = meno(attivo.a, piu(da, vera)); if (cfr(resto, ZERO) < 0) return { errore: 'This note value does not fit in the tuplet' };
  return { contenuto: `[${INTERO} ${evento(vera)}${resto[0] ? ` [-${testo(resto)}]` : ''}]`, da: piu(da, vera) };
}

// Un'altezza in più nell'accordo che comincia nel punto. Senza accordo: null, e si inserisce una nota.
export function aggiungiAltezza({ voci, attivo = null }, { voce: v, da }, altezza) {
  const voce = voci[v - 1], i = eventoIn(voce, da); if (i < 0 || voce.eventi[i].pausa || cfr(voce.eventi[i].da, da) !== 0) return null;
  const linea = new Linea(voce), [a, b] = catena(voce.eventi, i); if (a !== i) return null;
  if (note(voce.eventi[i]).some((n) => uguali(n[0], altezza))) return { errore: 'This pitch is already in the chord' };
  for (let k = a; k <= b; k++) {
    const e = linea.eventi[k], n = e.resto.findLastIndex(Array.isArray) + 1, vel = note(e)[0]?.[1] ?? '100';
    linea.eventi[k] = { ...e, resto: [...e.resto.slice(0, n), [altezza, vel, k < b ? '1' : '0'], ...e.resto.slice(n)] };
  }
  linea.tocca(voce.eventi[a].da, fine(voce.eventi[b]));
  return { messaggi: consegna(voci, v, linea, attivo), da: fine(voce.eventi[b]) };
}

// Le acciaccature di un punto stanno davanti alla sua nota; a inizio misura possono stare prima della stanghetta, cioè in
// coda alla misura di prima. Le note di un gruppo «[g …]», una per una.
const graziate = (l) => l.flatMap((g) => parse(g)[0].slice(1));
const gruppoG = (mie) => (mie.length ? [`[g ${mie.map(scrivi).join(' ')}]`] : []);
// Dove stanno le acciaccature del punto da: { i, prima: true se prima della stanghetta, mie: le note }.
export function acciaccatureIn(voce, da) {
  const i = eventoIn(voce, da); if (i < 0) return { i, prima: false, mie: [] };
  const e = voce.eventi[i], coda = i > 0 && cfr(e.da, da) === 0 ? voce.eventi[i - 1].coda : null;
  return coda?.length && !e.grazie.length ? { i, prima: true, mie: graziate(coda) } : { i, prima: false, mie: graziate(cfr(e.da, da) === 0 ? e.grazie : []) };
}
function mettiGrazie(linea, i, prima, mie) {
  if (prima) linea.eventi[i - 1] = { ...linea.eventi[i - 1], coda: gruppoG(mie) };
  else linea.eventi[i] = { ...linea.eventi[i], grazie: gruppoG(mie) };
}
// Un'acciaccatura davanti alla nota (o alla pausa) che comincia nel punto. dove: fra quali, contando da 0; senza, dopo
// quelle che ci sono. insieme: l'altezza si aggiunge all'acciaccatura che precede il posto, come accordo.
export function acciaccatura({ voci, attivo = null }, { voce: v, da }, { altezza, scritta, velocity = 100, insieme = false, dove = null }) {
  const voce = voci[v - 1], linea = new Linea(voce); if (cfr(da, voce.lunga) >= 0) linea.allunga(piu(da, voce.misure.at(-1).durata));
  let i = eventoIn(linea, da); const e = linea.eventi[i];
  if (cfr(e.da, da) !== 0) {
    if (!e.pausa) return { errore: 'A grace note goes before a note: move the caret to where a note starts' };
    linea.eventi.splice(i++, 1, { ...e, d: meno(da, e.da), coda: undefined }, { ...e, da, d: meno(fine(e), da), grazie: [] });
  }
  const { prima, mie } = acciaccatureIn(linea, da), nota = [altezza, String(velocity), '0'];
  let k = dove === null ? mie.length : Math.max(0, Math.min(dove, mie.length));
  if (insieme && mie[k - 1]) {
    const ultima = mie[k - 1];
    if (ultima.some((n) => Array.isArray(n) && uguali(n[0], altezza))) return { errore: 'This pitch is already in the chord' };
    ultima.splice(ultima.findLastIndex(Array.isArray) + 1, 0, nota);
  } else { const vicina = dove === null ? null : mie[k - 1] ?? mie[k]; mie.splice(k++, 0, [vicina?.[0] ?? testo(scritta), nota]); }   // messa in mezzo al gruppo, prende la figura delle vicine
  mettiGrazie(linea, i, prima, mie); linea.tocca(prima ? linea.eventi[i - 1].da : da, fine(linea.eventi[i]));
  return { messaggi: consegna(voci, v, linea, attivo), da, dove: k };
}
// Il gruppo che sta a inizio misura passa prima della stanghetta, e al contrario.
export function primaDellaStanghetta({ voci, attivo = null }, { voce: v, da }) {
  const voce = voci[v - 1], linea = new Linea(voce), { i, prima, mie } = acciaccatureIn(voce, da);
  if (!mie.length || cfr(voce.eventi[i].da, da) !== 0 || !voce.misure.some((m) => cfr(m.da, da) === 0)) return { errore: 'Move the caret to grace notes at the start of a bar' };
  if (i === 0) return { errore: 'There is no barline before the first bar' };
  if (!prima && voce.eventi[i - 1].coda?.length) return { errore: 'There are already grace notes before this barline' };
  mettiGrazie(linea, i, prima, []); mettiGrazie(linea, i, !prima, mie); linea.tocca(voce.eventi[i - 1].da, fine(voce.eventi[i]));
  return { messaggi: consegna(voci, v, linea, attivo), da, prima: !prima };
}

// Legatura di valore: la nota prima del punto si lega a quella dopo, se è uguale; altrimenti si allunga della durata attiva.
export function lega({ voci, attivo = null }, { voce: v, da }, scritta) {
  const voce = voci[v - 1], i = voce.eventi.findIndex((e) => cfr(fine(e), da) === 0), e = voce.eventi[i];
  if (!e || e.pausa) return { errore: 'No note before this point to tie' };
  const dopo = voce.eventi[i + 1], uguale = (n) => dopo && note(dopo).some((q) => uguali(q[0], n[0]));
  const legaTutte = (si) => ({ ...e, resto: e.resto.map((n) => (Array.isArray(n) && note(e).includes(n) && si(n) ? [n[0], n[1], '1', ...n.slice(3)] : n)) });
  const linea = new Linea(voce);
  if (note(e).some(uguale)) {
    if (note(e).filter(uguale).every(legata)) return { errore: 'These notes are already tied' };
    linea.eventi[i] = legaTutte(uguale); linea.tocca(e.da, da);
    return { messaggi: consegna(voci, v, linea, attivo), da: fine(voce.eventi[catena(linea.eventi, i)[1]]) };
  }
  const { pezzi, fine: poi } = stendi(conAttivo(cornici(voce), attivo), da, scritta); let qui = da;
  if (attivo && !attivo.nato && cfr(da, attivo.da) >= 0 && cfr(da, attivo.a) < 0) linea.libera(attivo.da, attivo.a);
  linea.scrivi(da, pezzi.map((d, k) => { const q = { da: qui, d, pausa: false, grazie: [], resto: note(e).map((n) => [n[0], n[1], k < pezzi.length - 1 ? '1' : '0']) }; qui = piu(qui, d); return q; }));
  linea.eventi[linea.eventi.findIndex((q) => cfr(q.da, e.da) === 0)] = legaTutte(() => true); linea.tocca(e.da, da);
  return { messaggi: consegna(voci, v, linea, attivo && { ...attivo, nato: true }), da: poi };
}

// Forbici: due suoni al posto di uno. Il taglio è quello di bach; all'inizio di una nota si divide a metà.
export function taglia({ voci }, { voce: v, da }) {
  const voce = voci[v - 1], i = eventoIn(voce, da), e = voce.eventi[i];
  if (!e || e.pausa) return { errore: 'No note to cut here' };
  if (cfr(e.da, da) === 0) {
    const p = voce.eventi[i - 1]; if (!p || !note(e).some((n) => note(p).some((q) => legata(q) && uguali(q[0], n[0])))) return { ...tagliaScelte({ voci }, [{ voce: v, da }]), da };
    const linea = new Linea(voce); linea.eventi[i - 1] = slega(p); linea.tocca(p.da, da);
    return { messaggi: consegna(voci, v, linea, null), da };
  }
  const { m, p } = aMisura(voce, da); return { messaggi: [`slice [${v} ${m} ${testo(p)}]`], da };
}

// ---- Azioni sulle note scelte, [{ voce, da }]. Rispondono { messaggi, scelti } oppure { errore }.
// I suoni scelti di una voce, in ordine: { a, b: primo e ultimo evento; da, fino }.
function suoniScelti(voce, scelti) {
  const inizi = new Set(scelti.map((s) => eventoIn(voce, s.da)).filter((i) => i >= 0 && !voce.eventi[i].pausa).map((i) => catena(voce.eventi, i)[0]));
  return [...inizi].sort((x, y) => x - y).map((a) => { const b = catena(voce.eventi, a)[1]; return { a, b, da: voce.eventi[a].da, fino: fine(voce.eventi[b]) }; });
}
function perVoce(voci, scelti, fai) {
  const messaggi = [], poi = []; let errore = '';
  for (const v of new Set(scelti.map((s) => s.voce))) {
    const voce = voci[v - 1], linea = new Linea(voce), suoni = suoniScelti(voce, scelti.filter((s) => s.voce === v)); if (!suoni.length) continue;
    const r = fai(voce, linea, suoni); if (r?.errore) { errore ||= r.errore; if (r.ferma) return { errore }; }
    poi.push(...(r?.scelti ?? suoni.map((s) => s.da)).map((da) => ({ voce: v, da }))); if (!linea.zone.length) continue;
    messaggi.push(...consegna(voci, v, linea, null));
    if (cfr(linea.lunga, voce.lunga) > 0) voci = voci.map((q) => (q.misure.length === voce.misure.length && q !== voce ? allungata(q, linea.lunga, voce) : q));
  }
  return messaggi.length ? { messaggi, scelti: poi } : { errore: errore || 'Select a note first' };
}
// Le note di seguito a un'altra: stesse altezze, senza i dati della prima.
const seguito = (e, da, d) => ({ da, d, pausa: false, grazie: [], resto: note(e).map((n) => [n[0], n[1], '0']) });
const conLegature = (e, si) => ({ ...e, resto: e.resto.map((n) => (note(e).includes(n) ? [n[0], n[1], si ? '1' : '0', ...n.slice(3)] : n)) });

// Il tremolo su una nota divisa a metà passa anche alla seconda, con un taglio in meno se la metà ha una coda in più.
const scritta = ([n, d]) => { let q = d; while (q % 2 === 0) q /= 2; return (n / d) * q / 2 ** Math.floor(Math.log2(q)); };   // in un gruppo irregolare non è la durata
function tremoloDiviso(a, b) {
  const TREM = /^trem(?:olo)?([1-4])$/, slot22 = (n) => n.find((x) => Array.isArray(x) && x[0] === 'slots')?.find((x) => Array.isArray(x) && x[0] === '22'), nome = (x) => (Array.isArray(x) ? x[0] : x);
  const k = note(a).findIndex((n) => slot22(n)?.slice(1).some((x) => TREM.test(nome(x)))); if (k < 0) return [a, b];
  const tagli = Number(TREM.exec(nome(slot22(note(a)[k]).slice(1).find((x) => TREM.test(nome(x)))))[1]), nuovo = `trem${Math.max(1, scritta(a.d) < 1 / 2 ? tagli - 1 : tagli)}`;
  const prima = note(a)[k], cambiata = prima.map((x) => (Array.isArray(x) && x[0] === 'slots' ? x.map((s) => (Array.isArray(s) && s[0] === '22' ? s.map((y) => (TREM.test(nome(y)) ? nuovo : y)) : s)) : x));
  return [{ ...a, resto: a.resto.map((n) => (n === prima ? cambiata : n)) }, { ...b, resto: b.resto.map((n, i) => (i === k ? [...n, ['slots', ['22', nuovo]]] : n)) }];
}

// Una nota legata si stacca in ogni punto di legatura, una nota sola si divide a metà.
export function tagliaScelte({ voci }, scelti) {
  return perVoce(voci, scelti, (voce, linea, suoni) => ({ scelti: suoni.flatMap(({ a, b, da, fino }) => {
    if (b > a) { for (let i = a; i < b; i++) linea.eventi[i] = slega(linea.eventi[i]); linea.tocca(da, fino); return voce.eventi.slice(a, b + 1).map((e) => e.da); }
    const e = voce.eventi[a], d = per(e.d, [1, 2]), { coda, ...senza } = slega(e);
    const [uno, due] = tremoloDiviso(senza, seguito(e, piu(da, d), d));
    linea.metti(da, fino, [{ ...uno, d }, { ...due, coda }]); return [da, piu(da, d)];
  }) }));
}

// Legatura di valore fra note già scritte. Con più note scelte si legano fra loro quelle vicine e uguali; una sola si lega
// alla seguente o, se è diversa, alla precedente.
export function legaScelte({ voci }, scelti) {
  return perVoce(voci, scelti, (voce, linea, suoni) => {
    const ev = voce.eventi; let gia = false, fatte = 0;
    const unisci = (i) => {
      const e = ev[i], dopo = ev[i + 1]; if (!e || !dopo || e.pausa || dopo.pausa) return false;
      const u = note(e).filter((n) => note(dopo).some((q) => uguali(q[0], n[0]))); if (!u.length) return false;
      if (u.every(legata)) { gia = true; return false; }
      linea.eventi[i] = { ...e, resto: e.resto.map((n) => (u.includes(n) ? [n[0], n[1], '1', ...n.slice(3)] : n)) }; linea.tocca(e.da, fine(dopo)); fatte++; return true;
    };
    if (suoni.length === 1) unisci(suoni[0].b) || unisci(suoni[0].a - 1);
    else suoni.forEach((s, k) => { if (suoni[k + 1]?.a === s.b + 1) unisci(s.b); });
    if (!fatte) return { errore: gia ? 'These notes are already tied' : 'To tie, two notes next to each other must have the same pitch' };
  });
}

// La figura delle note già scritte: una durata scritta, oppure null per mettere o togliere il punto. Una nota più lunga copre ciò
// che segue, ma si ferma alla prossima nota scelta; una più corta lascia una pausa.
export function cambiaFigura({ voci }, scelti, figura_) {
  return perVoce(voci, scelti, (voce, linea, suoni) => {
    const elenco = cornici(voce); let cambia = false;
    for (let k = 0; k < suoni.length; k++) {
      const { a, b, da, fino } = suoni[k], ev = voce.eventi.slice(a, b + 1); let scritta = figura_;
      if (!scritta) {
        const ora = ev.reduce((q, e) => piu(q, per(e.d, tratto(elenco, e.da).scala)), ZERO), n = dispari(ora[0]);
        if (!figura(ora) || n === 7) return { errore: 'This note cannot be dotted', ferma: true }; scritta = per(ora, n === 3 ? [2, 3] : [3, 2]);
      }
      const { pezzi } = stendi(elenco, da, scritta), nuovi = [], alt = suoni[k + 1]?.da; let qui = da;
      for (const d of pezzi) { const p = alt ? minimo(d, meno(alt, qui)) : d; if (cfr(p, ZERO) <= 0) break; nuovi.push(nuovi.length ? seguito(ev[0], qui, p) : { ...ev[0], coda: undefined, d: p }); qui = piu(qui, p); }
      if (cfr(qui, fino) === 0) continue;
      cambia = true; linea.libera(da, fino); linea.scrivi(da, nuovi.map((e, i) => conLegature(e, i < nuovi.length - 1)));
    }
    if (!cambia) return { errore: 'Nothing to change: the notes already have this value, or the next selected note leaves no room' };
  });
}

// Alt e freccia: i suoni scelti ([{ voce, da }]) si spostano di un'unità, avanti (1) o indietro (-1).
export function sposta({ voci }, scelti, unita, verso) {
  const messaggi = [], nuovi = [], perVoce = new Map(), ROMPE = 'This would break a tuplet: nothing was moved';
  for (const s of scelti) { if (!perVoce.has(s.voce)) perVoce.set(s.voce, new Set()); const i = eventoIn(voci[s.voce - 1], s.da); if (i >= 0 && !voci[s.voce - 1].eventi[i].pausa) perVoce.get(s.voce).add(catena(voci[s.voce - 1].eventi, i)[0]); }
  if (![...perVoce.values()].some((s) => s.size)) return { errore: 'Select at least one note to move' };
  for (const [v, inizi] of perVoce) {
    if (!inizi.size) continue;
    const voce = voci[v - 1], ev = voce.eventi, elenco = cornici(voce), linea = new Linea(voce);
    const suoni = [...inizi].sort((a, b) => a - b).map((i) => { const [a, b] = catena(ev, i); return { da: ev[a].da, a: fine(ev[b]), eventi: ev.slice(a, b + 1) }; });
    const blocchi = [], presi = new Set();
    // Un gruppo dentro un altro, scelto tutto intero, si sposta come un blocco dentro quello che lo contiene.
    const annidati = (lista, scala, padre) => {
      for (const c of lista) {
        const s = per(scala, fr(c.x, c.y)), miei = suoni.filter((q) => cfr(q.da, c.a) < 0 && cfr(q.a, c.da) > 0 && !presi.has(q));
        const dentro = ev.filter((e) => cfr(e.da, c.a) < 0 && cfr(fine(e), c.da) > 0);
        // Il gruppo di fuori, se è tutto scelto, lo sposta il giro qui sotto.
        const tutto = miei.length > 0 && miei.every((q) => cfr(q.da, c.da) >= 0 && cfr(q.a, c.a) <= 0) && dentro.every((e) => e.pausa || miei.some((q) => q.eventi.includes(e)));
        if (tutto && padre) { blocchi.push({ da: c.da, a: c.a, eventi: dentro, intero: c, padre, passo: per(diviso(unita, scala), [verso, 1]) }); miei.forEach((q) => presi.add(q)); }
        else if (!tutto) annidati(c.dentro, s, c);
      }
    };
    annidati(elenco, UNO, null);
    // Un gruppo irregolare scelto tutto intero si sposta come un blocco solo.
    for (const c of elenco) {
      const dentro = ev.filter((e) => cfr(e.da, c.a) < 0 && cfr(fine(e), c.da) > 0), miei = suoni.filter((s) => cfr(s.da, c.a) < 0 && cfr(s.a, c.da) > 0 && !presi.has(s));
      const passo = per(diviso(unita, tratto(elenco, c.da).scala), [verso, 1]);
      // Se nel gruppo c'è posto, le note si muovono lì dentro; altrimenti si sposta il gruppo.
      if (miei.length && dentro.some((e) => e.pausa) && miei.every((s) => cfr(piu(s.da, passo), c.da) >= 0 && cfr(piu(s.a, passo), c.a) <= 0)) continue;
      if (miei.length && miei.every((s) => cfr(s.da, c.da) >= 0 && cfr(s.a, c.a) <= 0) && dentro.every((e) => e.pausa || miei.some((s) => s.eventi.includes(e)))) { blocchi.push({ da: c.da, a: c.a, eventi: dentro, intero: c }); miei.forEach((s) => presi.add(s)); }
    }
    const interi = blocchi.filter((b) => !b.padre).map((b) => b.intero), altri = elenco.filter((c) => !interi.includes(c));
    for (const s of suoni) if (!presi.has(s)) {
      const t = tratto(elenco, s.da), passo = per(diviso(unita, t.scala), [verso, 1]), da = piu(s.da, passo), a = piu(s.a, passo), c = t.cornice;
      if (c && (cfr(s.a, c.a) > 0 || cfr(da, c.da) < 0 || cfr(a, c.a) > 0)) return { errore: ROMPE };
      if (!c && (rompe(altri, s.da, s.a) || altri.some((q) => cfr(q.da, s.a) < 0 && cfr(q.a, s.da) > 0))) return { errore: ROMPE };
      blocchi.push({ ...s, passo, cornice: c });
    }
    for (const b of blocchi) {
      b.passo ??= per(unita, [verso, 1]); b.nuovo = piu(b.da, b.passo); const a = piu(b.a, b.passo);
      if (cfr(b.nuovo, ZERO) < 0) return { errore: 'This is the start of the score' };
      if (b.padre) {   // resta nel gruppo che lo contiene, senza montare su un altro gruppo
        if (cfr(b.nuovo, b.padre.da) < 0 || cfr(a, b.padre.a) > 0 || b.padre.dentro.some((q) => q !== b.intero && cfr(b.nuovo, q.a) < 0 && cfr(a, q.da) > 0)) return { errore: ROMPE };
      } else if (!b.cornice && altri.some((c) => cfr(b.nuovo, c.a) < 0 && cfr(a, c.da) > 0 && !(cfr(b.nuovo, c.da) <= 0 && cfr(a, c.a) >= 0))) return { errore: ROMPE };
    }
    blocchi.sort((p, q) => cfr(p.da, q.da));
    for (const b of blocchi) linea.libera(b.da, b.a);
    for (const b of blocchi) { linea.scrivi(b.nuovo, unita_(b.eventi, !b.intero).map((e) => ({ ...e, da: piu(e.da, b.passo) }))); if (b.padre) linea.cornici = scambia(linea.cornici, b.intero, portata(b.intero, b.passo)); else if (b.intero) linea.cornici.push(portata(b.intero, b.passo)); nuovi.push({ voce: v, da: b.nuovo, ...(b.intero ? { suoni: suoni.filter((s) => cfr(s.da, b.da) >= 0 && cfr(s.a, b.a) <= 0).map((s) => piu(s.da, b.passo)) } : {}) }); }
    messaggi.push(...consegna(voci, v, linea, null));
    // Le misure aggiunte per una voce servono già alle altre.
    if (cfr(linea.lunga, voce.lunga) > 0) voci = voci.map((q) => (q.misure.length === voce.misure.length && q !== voce ? allungata(q, linea.lunga, voce) : q));
  }
  return { messaggi, scelti: nuovi.flatMap((n) => (n.suoni ? n.suoni.map((da) => ({ voce: n.voce, da })) : [n])) };
}
const scambia = (lista, vecchio, nuovo) => lista.map((c) => (c === vecchio ? nuovo : { ...c, dentro: scambia(c.dentro, vecchio, nuovo) }));
const portata = (c, passo) => ({ ...c, da: piu(c.da, passo), a: piu(c.a, passo), dentro: c.dentro.map((q) => portata(q, passo)) });
function allungata(q, fino, prima) {
  const u = prima.misure.at(-1), mia = q.misure.at(-1); let n = 0; for (let l = prima.lunga; cfr(l, fino) < 0; l = piu(l, u.durata)) n++;
  const r = { misure: [...q.misure], eventi: [...q.eventi], lunga: q.lunga, gruppi: q.gruppi };
  for (; n; n--) { r.misure.push({ ...mia, da: r.lunga }); r.eventi.push(pausa(r.lunga, mia.durata)); r.lunga = piu(r.lunga, mia.durata); }
  return r;
}
// Un suono scritto con più note legate torna uno solo, se le altre non hanno dati propri: lo divide bach dove serve.
function unita_(eventi, si) {
  // Alcuni slot bach li copia su ogni parte: se sono uguali ai primi non sono dati propri.
  const copie = (n, p) => n.slice(3).filter(Array.isArray).every((x) => x[0] === 'slots' && x.slice(1).every((s) => p.slice(3).some((y) => Array.isArray(y) && y.slice(1).some((t) => scrivi(t) === scrivi(s)))));
  if (!si || eventi.length < 2 || eventi.slice(1).some((e) => note(e).length !== note(eventi[0]).length || note(e).some((n, k) => !copie(n, note(eventi[0])[k])))) return eventi;
  const u = note(eventi.at(-1)).map((n) => n[2]);            // la legatura che esce dall'ultima resta
  let k = 0; return [{ ...eventi[0], d: eventi.reduce((a, e) => piu(a, e.d), ZERO), resto: eventi[0].resto.map((n) => (note(eventi[0]).includes(n) ? [n[0], n[1], u[k++] ?? '0', ...n.slice(3)] : n)) }];
}

// ---- Gruppi irregolari
export function leggiRapporto(t) {
  const m = /^\s*(\d{1,2})\s*:\s*(\d{1,2})\s*$/.exec(t), x = Number(m?.[1]), y = Number(m?.[2]);
  return m && x > 0 && y > 0 && x !== y ? { x, y } : null;
}
const spazio = (voce, elenco, da, unita, { x, y }) => {
  const { cornice } = tratto(elenco, da), a = piu(da, per(unita, [y, 1])), { m } = aMisura(voce, da), mis = voce.misure[m - 1];
  if (cornice ? cfr(a, cornice.a) > 0 : !mis || cfr(a, piu(mis.da, mis.durata)) > 0) return { errore: cornice ? `${x}:${y} does not fit inside this tuplet` : `${x}:${y} does not fit in the measure` };
  if (rompe(cornice ? cornice.dentro : elenco, da, a)) return { errore: 'This would break a tuplet: nothing was changed' };
  return { da, a, x, y };
};
// Sulle note scelte ([{ voce, da }]): la figura della prima è l'unità, e il gruppo si riempie con ciò che segue. Se le note
// scelte bastano per altri gruppi interi, nascono uno dopo l'altro. Il posto lasciato diventa pausa, il resto sta fermo.
export function gruppi({ voci }, scelti, rapporto) {
  const messaggi = [], poi = [], cornici_ = [], { x, y } = rapporto, passo = fr(y, x);
  for (const v of new Set(scelti.map((s) => s.voce))) {
    const voce = voci[v - 1], ev = voce.eventi, elenco = cornici(voce), linea = new Linea(voce), suoni = [], nati = [];
    for (let i = 0; i < ev.length; i++) { const b = catena(ev, i)[1]; suoni.push({ da: ev[i].da, a: fine(ev[b]), pausa: ev[i].pausa, eventi: ev.slice(i, b + 1) }); i = b; }
    for (const s of scelti) if (s.voce === v) { const q = suoni.find((q) => cfr(q.da, s.da) <= 0 && cfr(q.a, s.da) > 0); if (q && !q.pausa) q.scelto = true; }
    for (let k = 0; k < suoni.length; k++) {
      if (!suoni[k].scelto) continue;
      const primo = suoni[k], t = tratto(elenco, primo.da), unita = meno(primo.a, primo.da), tanto = per(unita, [x, 1]);
      if (!figura(per(unita, t.scala))) return { errore: 'The selected note is not a single note value' };
      let posto = primo.da, letto = primo.da, limite = t.cornice ? t.cornice.a : voce.lunga; const nuovi = [];
      for (let g = 0; ; g++) {
        // Quello che entra: note intere, e pause anche a pezzi. Un altro gruppo irregolare non si apre per prenderne le note.
        const presi = []; let usato = ZERO, n = k, qui = letto;
        const s = spazio(voce, elenco, posto, unita, rapporto);
        if (!g && !s.errore) { const c = (t.cornice ? t.cornice.dentro : elenco).find((c) => cfr(c.da, s.a) >= 0); if (c) limite = minimo(limite, c.da); }
        for (; n < suoni.length && cfr(usato, tanto) < 0 && cfr(qui, limite) < 0; n++) {
          const q = suoni[n], a = minimo(minimo(q.a, limite), piu(qui, meno(tanto, usato))), intero = cfr(a, q.a) === 0; if (!q.pausa && !intero) break;
          presi.push({ q, eventi: q.pausa ? [{ ...q.eventi[0], d: meno(a, qui) }] : q.eventi }); usato = piu(usato, meno(a, qui)); qui = a; if (!intero) break;
        }
        if (g && !(suoni[k]?.scelto && cfr(usato, tanto) === 0 && presi.every(({ q }) => q.pausa || q.scelto))) break;
        if (s.errore) return s;
        let da = posto; for (const { q, eventi } of presi) { if (q.scelto) poi.push({ voce: v, da }); for (const e of eventi) { nuovi.push({ ...e, da, d: per(e.d, passo) }); da = fine(nuovi.at(-1)); } }
        if (cfr(da, s.a) < 0) nuovi.push(pausa(da, meno(s.a, da)));
        nati.push({ ...s, nato: true }); posto = s.a; letto = qui; k = n;
      }
      // Le note scelte che avanzano, attaccate all'ultimo gruppo, restano dove sono.
      let dopo = k; for (let qui = letto; suoni[dopo]?.scelto && cfr(suoni[dopo].da, qui) === 0; dopo++) { poi.push({ voce: v, da: qui }); qui = suoni[dopo].a; }
      const a = massimo(posto, letto);
      if (suoni.slice(k).some((q) => !q.pausa && cfr(q.da, a) < 0)) return { errore: cfr(posto, letto) > 0 && x < y ? 'The notes do not fit in the tuplet: nothing was changed' : 'A note goes past the end of the tuplet: nothing was changed' };
      const u = nuovi.at(-1); if (note(u).some(legata)) nuovi[nuovi.length - 1] = slega(u);
      if (cfr(posto, a) < 0) nuovi.push(pausa(posto, meno(a, posto)));
      const oltre = ev.find((e) => cfr(e.da, a) < 0 && cfr(fine(e), a) > 0); if (oltre) nuovi.push({ ...pausa(a, meno(fine(oltre), a)), coda: oltre.coda });
      linea.metti(primo.da, a, nuovi); k = dopo - 1;
    }
    if (nati.length) { messaggi.push(...consegna(voci, v, linea, nati)); cornici_.push(...nati.map((c) => ({ voce: v, da: c.da, a: c.a, x, y }))); }
  }
  return messaggi.length ? { messaggi, scelti: poi, cornici: cornici_ } : { errore: 'Select a note first' };
}
// In inserimento: il gruppo parte dal cursore, con la durata attiva come unità, e nasce con la prima nota.
export function gruppoAttivo({ voci, attivo = null }, { voce: v, da }, scritta, rapporto) {
  const voce = voci[v - 1], elenco = conAttivo(cornici(voce), attivo), t = tratto(elenco, da);
  // In fondo al brano la misura ancora non c'è: vale l'ultima.
  const lunga = cfr(da, voce.lunga) >= 0 ? { ...voce, misure: [...voce.misure, { ...voce.misure.at(-1), da: voce.lunga }] } : voce;
  const s = spazio(lunga, elenco, da, diviso(scritta, t.scala), rapporto); return s.errore ? s : { attivo: { ...s, nato: false } };
}

// ---- Altezze. bach chiama C5 il Do centrale: qui i nomi sono i suoi.
const LETTERE = 'CDEFGAB';
// Per ogni chiave: la nota sulla riga più bassa del rigo e quanti gradi c'è fra la riga più bassa e la più alta (misurati).
const RIGHI = { G: ['E5', 8], F: ['G3', 8], FG: ['G3', 20], FFGG: ['G1', 48], FFG: ['G1', 34], FGG: ['G3', 34], GG: ['E5', 22], FF: ['G1', 22], Alto: ['F4', 8], Tenor: ['D4', 8], Soprano: ['C5', 8], Mezzo: ['A4', 8], Barytone: ['B3', 8], G8va: ['E6', 8], G15ma: ['E7', 8], G8vb: ['E4', 8], G15mb: ['E3', 8], F8va: ['G4', 8], F15ma: ['G5', 8], F8vb: ['G2', 8], F15mb: ['G1', 8] };
const grado = (n) => LETTERE.indexOf(n[0]) + 7 * Number(n.slice(1));
export const daGrado = (g) => LETTERE[((g % 7) + 7) % 7] + Math.floor(g / 7);
// La nota più vicina a un'altezza y sul rigo che va da y0 (riga alta) a y1 (riga bassa).
export function gradoA(chiave, y, y0, y1) {
  const [base, quanti] = RIGHI[chiave] ?? RIGHI.G; return grado(base) + Math.round((y1 - y) / ((y1 - y0) / quanti));
}
export function yDi(chiave, g, y0, y1) { const [base, quanti] = RIGHI[chiave] ?? RIGHI.G; return y1 - ((g - grado(base)) * (y1 - y0)) / quanti; }
// Il grado più vicino a quello di prima, come quando si scrive con le lettere; ottava: 1 sopra, -1 sotto.
export function piuVicino(lettera, prima, ottava = 0) {
  const l = LETTERE.indexOf(lettera.toUpperCase()); let g = l + 7 * Math.floor(prima / 7);
  while (g - prima > 3) g -= 7; while (prima - g > 3) g += 7;
  if (ottava > 0 && g <= prima) g += 7; if (ottava < 0 && g >= prima) g -= 7; return g;
}
const DIESIS = 'FCGDAEB', QUINTE = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1 };
// L'alterazione che l'armatura («DM», «F#m») dà a una lettera.
export function inArmatura(armatura, lettera) {
  const m = /^([A-G])([#b]?)([Mm]?)/.exec(armatura ?? ''); if (!m) return '';
  const q = QUINTE[m[1]] + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) - (m[3] === 'm' ? 3 : 0), i = DIESIS.indexOf(lettera);
  return q > 0 ? '#'.repeat(Math.max(0, Math.ceil((q - i) / 7))) : 'b'.repeat(Math.max(0, Math.ceil((-q - (6 - i)) / 7)));
}
// Un'alterazione scritta vale fino a fine misura, per la stessa voce e la stessa riga: il segno dell'ultima nota prima del
// punto ('n' se è naturale), o null. compreso: conta anche l'accordo che comincia nel punto.
export function alterazionePrima(voce, da, g, compreso = false) {
  const m = voce.misure.find((q) => cfr(q.da, da) <= 0 && cfr(da, piu(q.da, q.durata)) < 0); if (!m) return null;
  let segno = null; const guarda = (l) => { for (const n of l) { const q = Array.isArray(n) && /^([A-G])([^\d+-]*)(-?\d+)/.exec(n[0]); if (q && q[1] + q[3] === daGrado(g)) segno = q[2] || 'n'; } };
  for (const e of voce.eventi) {
    const c = cfr(e.da, da); if (cfr(e.da, m.da) < 0 || c > 0) continue;
    for (const t of e.grazie) for (const a of parse(t)[0].slice(1)) guarda(a);
    if (c < 0 || compreso) guarda(e.resto);
  }
  return segno;
}
// segno: '#', 'b', 'n' o null (vale l'armatura).
export const nome = (g, segno, armatura) => { const n = daGrado(g); return n[0] + (segno === 'n' ? '' : segno ?? inArmatura(armatura, n[0])) + n.slice(1); };
