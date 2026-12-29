// importa.js — dal brano di modello.js al testo «score …» di bach, con gli stessi slot e marker dell'editor.
//
//   const { testo, altro, quarti } = scoreDa(creaModello(await leggiDorico(byte)), base.testo())
//       il secondo argomento serve solo a riusare gli slot già definiti nello score.
//       altro: Map nome → { quante, posti: [misura, …] }, ciò che non si è portato.   quarti: ci sono quarti di tono
//   importa(base, byte)     apre il file nello score con un solo passo di annulla, e dà l'avviso da mostrare
// Le figure dentro la misura le sceglie bach, tranne quelle forzate in Dorico.
import { leggi, scrivi } from '../script/llll.js';
import { confronta, meno, per, piu, raz, testoRaz } from '../editor/base.js';
import { NOME as TESTO, TIPO as TIPO_TESTO, perSlot } from '../editor/scritte.js';
import { DEFINITI } from '../editor/tremolo.js';
import { DEFINITI as SEGNI } from '../editor/segni.js';
import { controlla, perBach } from '../editor/tecniche.js';
import { CALCOLA } from '../editor/testi.js';
import { nomeAutomatico, nomeDi } from '../editor/mostrato.js';
import { leggiDorico } from './lettore.js';
import { creaModello } from './modello.js';

const ZERO = [0, 1], pari = (a, b) => confronta(a, b) === 0, num = ([a, b]) => a / b, intero = (x) => per(x, [1, 4]);   // da quarti a interi
const ordina = (l) => l.sort((a, b) => confronta(a.pos, b.pos)), fineDi = (x) => piu(x.pos, x.dur), minore = (a, b) => (confronta(a, b) < 0 ? a : b);
const stringa = (t) => `"${t.replace(/["\\]/g, "'").replace(/\s+/g, ' ').trim()}"`;
const FONDO = 12;   // gradi verso l'altro rigo: solo il verso conta, la misura giusta la trova altrorigo.js dallo score disegnato

const SLOT = {
  pedale: ['pedal', '[type int] [range 0 3]'], arpeggio: ['arpeggio', '[type int] [range 0 3]'],
  gliss: ['glissando', '[type llll]'], riga: ['linea tecnica', '[type int] [range 0 1]'], altro: ['altrorigo', '[type int] [range -2000 2000]'],
  testo: [TESTO, TIPO_TESTO], gambo: ['gambo', '[type int] [range -1 1]'], fine: ['finevoce', '[type int] [range 0 2]'], forza: ['force duration', '[type llll] [singleslotfortiednotes 0] [copywhensplit 1]'], lega: ['legato', '[type llll] [singleslotfortiednotes 0] [copywhensplit 1]'],
};
const nomeRigo = (n) => { const t = n.replace(/["\\[\]`]/g, '').replace(/['‘’]/g, '’').replace(/\s+/g, ' ').trim(); return !t ? '[ ]' : /\s/.test(t) ? `[ ${t} ]` : t; };   // come lo scrive righi.js: fra virgolette bach mostrerebbe anche quelle
const pulito = (t) => String(t ?? '').replace(/^[`"]|"$/g, '').replace(/\\(.)/g, '$1');
function creaSlot(prima) {
  const testa = leggi(prima || ''), info = (testa.find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => [Number(n), Object.fromEntries(c.filter(Array.isArray).map(([k, ...v]) => [k, pulito(v.join(' '))]))]);
  const tipi = new Map(info.map(([n, c]) => [n, c.type])), presi = new Set(), usati = new Map();
  const numero = (chi) => {
    if (usati.has(chi)) return usati.get(chi);
    let n = info.find(([, c]) => c.name === SLOT[chi][0])?.[0] ?? 0;
    for (let k = 30; k > 10 && !n; k--) if ((tipi.get(k) ?? 'none') === 'none' && !presi.has(k)) n = k;
    if (!n) throw new Error('No free slot in this score: free one of the 30 slots.');
    presi.add(n); usati.set(chi, n); return n;
  };
  const articolazioni = (testa.find((e) => Array.isArray(e) && e[0] === 'articulationinfo') ?? []).slice(1).filter(Array.isArray);
  return { numero, usa: (chi) => usati.has(chi), articolazioni, testo: () => (usati.size ? `[ slotinfo ${[...usati].map(([chi, n]) => `[ ${n} [ name "${SLOT[chi][0]}" ] ${SLOT[chi][1]} ]`).join(' ')} ]` : '') };
}

// ---- Misure, in quarti
function misureDi(brano, segna) {
  // Una divisione può cambiare metro, dare una lunghezza sua alla prima battuta (la battuta in levare), o tutt'e due.
  // Senza metro le stanghette ci sono solo dove Dorico ne ha messa una.
  const metri = []; let aperto = true;
  for (const m of ordina([...brano.metri])) {
    if (!m.metri.length) { if (aperto || m.lunga) { metri.push({ ...m, aperto: true }); aperto = true; } continue; }
    const parti = m.metri.flatMap(([n, d]) => String(n).split('+').map((x) => [Number(x), d])), den = Math.max(...parti.map(([, d]) => d));
    if (parti.some(([, d]) => d !== den)) segna('Time signature with two denominators, written with one', m.pos);
    const sopra = parti.map(([n, d]) => n * den / d); metri.push({ ...m, sopra, den, lungo: raz([sopra.reduce((a, x) => a + x, 0) * 4, den]) }); aperto = false;
  }
  if (!metri.length || confronta(metri[0].pos, ZERO) > 0) metri.unshift({ pos: ZERO, aperto: true });
  const misure = [], scritto = (sopra, den) => `[ ${sopra.length > 1 ? `[ ${sopra.join(' ')} ]` : sopra[0]} ${den} ]`;
  // bach vuole ogni misura piena: una battuta che non ha la lunghezza del suo metro prende un metro proprio.
  const proprio = (dur) => { const [a, b] = intero(dur), d = Math.max(b, 4); if (!Number.isInteger(Math.log2(d))) throw new Error('A bar of this project has a length that bach cannot write.'); return scritto([a * d / b], d); };
  metri.forEach((m, i) => {
    const poi = metri[i + 1]?.pos, limite = poi ?? brano.fine; let t = m.pos;
    for (let k = 0; confronta(t, limite) < 0; k++) {
      const irregolare = k === 0 && m.lunga, oltre = (d) => poi && confronta(piu(t, d), poi) > 0;
      let dur = irregolare || (m.aperto ? meno(limite, t) : m.lungo), metro;
      if (oltre(dur)) dur = meno(limite, t);
      if (m.aperto) { metro = proprio(dur); segna('Bar without a time signature, written with its own', t); }
      else if (pari(dur, m.lungo)) metro = scritto(m.sopra, m.den);
      else { metro = proprio(dur); segna(irregolare && !misure.length ? 'Pickup bar, written with its own time signature' : 'Bar of another length, written with its own time signature', t); }
      misure.push({ pos: t, dur, metro, ripetuto: k === 0 && i > 0 && !m.aperto && !m.nascosto && misure.at(-1)?.metro === metro });
      t = piu(t, dur);
    }
  });
  return misure;
}

export function scoreDa(brano, prima = '') {
  const altro = new Map(brano.altro), slot = creaSlot(prima), marker = [];
  const segna = (nome, pos) => { const x = altro.get(nome) ?? { quante: 0, posti: [] }; altro.set(nome, { quante: x.quante + 1, posti: pos ? [...x.posti, pos] : x.posti }); };
  const misure = misureDi(brano, segna), fine = piu(misure.at(-1).pos, misure.at(-1).dur);
  const misuraA = (p) => Math.max(0, misure.findLastIndex((m) => confronta(m.pos, p) <= 0));
  const punto = (p) => { const i = misuraA(p); return `${i + 1} ${testoRaz(intero(meno(p, misure[i].pos)))}`; };
  const segno = (voce, pos, nome) => { if (confronta(pos, fine) < 0) marker.push(`[ [ ${voce} ${punto(pos)} ] ${nome} none ]`); };
  const simboli = new Map(), nuovi = new Set(), fraDue = new Set(); let trem4 = false, quarti = false, arco = 0, velocitaScritte = false;

  // ---- Righi e voci
  const chiaviInizio = [], nomi = [], parti = [], spazi = [26], voci = [], tuttiRighi = [];
  for (const s of brano.strumenti) for (const [k, r] of s.righi.entries()) {
    const piene = r.voci.filter((v) => v.note.length || v.grazie.length), usate = piene.length ? piene : [r.voci[0] ?? { note: [], grazie: [], gruppi: [], legature: [], tecniche: [], glissandi: [], dinamiche: [] }];
    const chiavi = ordina([...r.chiavi]), prima1 = chiavi.filter((c) => confronta(c.pos, ZERO) <= 0).at(-1)?.chiave ?? r.partenza ?? 'G', primaVoce = voci.length + 1;
    tuttiRighi.push(r);
    // Due voci: quella con i gambi in su davanti.
    for (const [j, v] of [...usate].sort((a, b) => a.giu - b.giu).entries()) { voci.push({ ...v, rigo: r, numeroRigo: tuttiRighi.length - 1 }); chiaviInizio.push(prima1); nomi.push(j || k || !s.nome ? '[ ]' : nomeRigo(s.nome)); spazi.push(26); }
    if (k) spazi[primaVoce - 1] = 36;
    parti.push(usate.length); r.prima = primaVoce; r.quante = usate.length;
    let vale = prima1; for (const c of chiavi) if (confronta(c.pos, ZERO) > 0) { if (c.chiave !== vale) segno(primaVoce, c.pos, `clef-${c.chiave}`); vale = c.chiave; }
    const ottave = ordina([...r.ottave]);
    ottave.forEach((o, i) => { for (let n = 0; n < usate.length; n++) { segno(primaVoce + n, o.pos, `clef-${o.tipo}`); if (!ottave.slice(i + 1).some((q) => confronta(q.pos, fineDi(o)) <= 0)) segno(primaVoce + n, fineDi(o), 'clef-loco'); } });
  }
  let rigo = 1; const gruppi = []; for (const s of brano.strumenti) { if (s.righi.length > 1) gruppi.push(`brace ${rigo} ${rigo + s.righi.length - 1}`); rigo += s.righi.length; }
  if (gruppi.length) marker.unshift(`[ [ 1 1 0 ] [ staffgroup ${gruppi.join(' ')} ] none ]`);
  misure.forEach((m, i) => { if (m.ripetuto) segno(1, m.pos, 'timesig-again'); });

  // ---- Armature: quella dell'inizio è un attributo di bach, le altre i marker dell'editor, uno per voce
  let tono = 'CM', inizio = 'CM';
  for (const k of ordina([...(brano.toni ?? [])])) {
    if (confronta(k.pos, ZERO) <= 0) { inizio = tono = k.tono; continue; } if (k.tono === tono || confronta(k.pos, fine) >= 0) continue;
    if (!misure.some((m) => pari(m.pos, k.pos))) { segna('Key signature inside a bar', k.pos); continue; }
    tono = k.tono; for (let n = 1; n <= voci.length; n++) segno(n, k.pos, `key-${tono}`);
  }

  // ---- Tempi e stanghette
  const tempi = misure.map(() => []), barre = misure.map(() => '');
  for (const t of ordina([...brano.tempi])) {
    if (confronta(t.pos, fine) >= 0) { segna('Tempo after the last bar', t.pos); continue; }
    const i = misuraA(t.pos); if (t.bpm) tempi[i].push(`[ ${testoRaz(t.figura)} ${t.bpm} ${testoRaz(intero(meno(t.pos, misure[i].pos)))} ]`);
    // La linea di «rit.» finisce dove comincia il tempo seguente, come la disegna Dorico.
    const poi = t.dur?.[0] && brano.tempi.filter((x) => confronta(x.pos, t.pos) > 0).map((x) => meno(x.pos, t.pos)).reduce(minore, t.dur); if (poi) t.dur = poi;
    if (t.testo) segno(1, t.pos, `[ tempotext ${stringa(t.testo)}${t.dur?.[0] ? ` ${testoRaz(intero(t.dur))}` : ''} ]`);
  }
  for (const m of brano.metri) if (m.stanghetta && m.stanghetta !== 'n') { const i = misure.findIndex((x) => pari(fineDi(x), m.pos)); if (i >= 0) barre[i] = ` [ barline ${m.stanghetta} ]`; else segna('Barline inside a bar', m.pos); }

  // ---- Una voce: le note diventano pezzi, che non attraversano né una stanghetta né il bordo di un gruppo
  for (const v of voci) {
    const tagli = new Map(), taglia = (p) => { if (confronta(p, ZERO) >= 0 && confronta(p, fine) <= 0) tagli.set(testoRaz(p), p); };
    for (const m of misure) taglia(m.pos); taglia(fine);
    v.albero = misure.map((m) => ({ ...m, dentro: [] }));
    for (const g of [...v.gruppi].sort((a, b) => confronta(a.pos, b.pos) || confronta(b.dur, a.dur))) {
      const i = misuraA(g.pos), m = v.albero[i];
      if (confronta(fineDi(g), fineDi(m)) > 0) { segna('Tuplet across a barline', g.pos); continue; }
      let casa = m; for (let q; (q = casa.dentro.find((x) => confronta(x.pos, g.pos) <= 0 && confronta(fineDi(g), fineDi(x)) <= 0));) casa = q;
      casa.dentro.push({ pos: g.pos, dur: g.dur, dentro: [] }); taglia(g.pos); taglia(fineDi(g));
    }
    // Dorico divide una nota con la corona dopo la prima pulsazione, se le figure non sono scelte a mano.
    for (const c of brano.pause ?? []) for (const n of v.note) if (pari(n.pos, c.pos) && !n.figure) {
      const m = misure[misuraA(n.pos)], uno = [4, Number(/(\d+) \]$/.exec(m.metro)[1])], resto = meno(n.dur, uno); if (confronta(resto, ZERO) > 0 && confronta(fineDi(n), fineDi(m)) <= 0 && singola(resto)) n.figure = [uno, resto];
    }
    for (const n of v.note) { taglia(n.pos); taglia(fineDi(n)); let t = n.pos; for (const f of n.figure ?? []) { t = piu(t, f); if (confronta(t, fineDi(n)) < 0) taglia(t); } }
    for (const g of v.grazie) taglia(g.pos);
    // Le pause scritte in Dorico, una corona e un testo sopra una pausa la dividono in quel punto.
    const coperta = (p) => v.note.some((n) => confronta(n.pos, p) < 0 && confronta(fineDi(n), p) > 0); v.fermi = new Set();
    v.nascoste = (v.riposi ?? []).filter((r) => r.nascosta);
    // Dove una voce finisce («End Voice») le sue pause non si vedono fino alla nota seguente.
    for (const n of v.note) if (n.chiude) { const da = fineDi(n), poi = v.note.filter((x) => confronta(x.pos, da) >= 0).map((x) => x.pos).reduce(minore, fine); if (confronta(poi, da) > 0) v.nascoste.push({ pos: da, dur: meno(poi, da) }); }
    for (const p of [...(v.riposi ?? []), ...v.nascoste].flatMap((r) => [r.pos, fineDi(r)]).concat((brano.pause ?? []).map((c) => c.pos))) if (!coperta(p)) { taglia(p); v.fermi.add(testoRaz(p)); }
    const punti = [...tagli.values()].sort(confronta); v.pezzi = [];
    const note = ordina([...v.note]); let da = 0;
    for (let i = 0; i + 1 < punti.length; i++) {
      const pos = punti[i], dopo = punti[i + 1]; while (da < note.length && confronta(fineDi(note[da]), pos) <= 0) da++;
      const suonano = []; for (let k = da; k < note.length && confronta(note[k].pos, pos) <= 0; k++) if (confronta(fineDi(note[k]), pos) > 0) suonano.push(note[k]);
      const u = v.pezzi.at(-1);
      if (!suonano.length && u && !u.note.length && !v.fermi.has(testoRaz(pos)) && !tenuto(v, pos, misure)) { u.dur = piu(u.dur, meno(dopo, pos)); continue; }
      v.pezzi.push({ pos, dur: meno(dopo, pos), grazie: [], slot: new Map(), note: suonano.sort((a, b) => confronta(a.altezza, b.altezza)).map((n) => ({ di: n, legata: confronta(fineDi(n), dopo) > 0, prima: pari(n.pos, pos), slot: new Map() })) });
    }
    v.accordi = v.pezzi.filter((p) => p.note.length);
    // Le pause scritte in Dorico tengono la loro figura, altrimenti bach le unisce a quelle vicine.
    for (const p of v.pezzi) if (!p.note.length && !p.grazie.length && singola(p.dur) && !dentroGruppo(v, p, misure) && (v.fermi.has(testoRaz(p.pos)) || v.fermi.has(testoRaz(fineDi(p)))) && !misure.some((m) => pari(m.pos, p.pos) && pari(m.dur, p.dur))) p.slot.set(slot.numero('forza'), testoRaz(intero(p.dur)));
    // Una misura in cui la voce tace ma un'altra scrive su questo rigo resta senza pausa, come in Dorico.
    v.albero.forEach((m) => { const qui = v.pezzi.filter((p) => confronta(p.pos, m.pos) >= 0 && confronta(p.pos, fineDi(m)) < 0); if (qui.every((p) => !p.note.length) && voci.some((x) => x !== v && x.note.some((n) => n.rigo === v.rigo.id && x.rigo !== v.rigo && confronta(n.pos, fineDi(m)) < 0 && confronta(fineDi(n), m.pos) > 0))) v.nascoste.push({ pos: m.pos, dur: m.dur }); });
    for (const p of v.pezzi) if (!p.note.length && v.nascoste.some((r) => confronta(r.pos, p.pos) <= 0 && confronta(fineDi(r), fineDi(p)) >= 0)) p.slot.set(slot.numero('fine'), '2');
    // Le acciaccature: ogni posto diverso prima della nota è un accordo.
    for (const [, g] of Map.groupBy(ordina([...v.grazie]), (x) => testoRaz(x.pos))) {
      const p = v.pezzi.find((x) => pari(x.pos, g[0].pos)); if (!p) { segna('Grace note after the last bar', g[0].pos); continue; }
      p.grazie = [...Map.groupBy(g.sort((a, b) => confronta(a.prima, b.prima)), (x) => testoRaz(x.prima)).values()].map((l) => ({ grazia: true, prima: l[0].prima, figura: l[0].figura, slot: new Map(), note: l.sort((a, b) => confronta(a.altezza, b.altezza)).map((n) => ({ di: n, legata: false, prima: true, slot: new Map() })) }));
    }
  }
  const accordoA = (v, p) => v.accordi.find((a) => confronta(a.pos, p) <= 0 && confronta(p, fineDi(a)) < 0), tutto = (a, n, t) => { for (const x of a.note) x.slot.set(n, t); };
  const seguente = (v, p) => v.accordi.find((a) => confronta(a.pos, p) >= 0), capo = (v, a) => { let i = v.accordi.indexOf(a); while (i > 0 && !a.note.some((n) => n.prima)) a = v.accordi[--i]; return a; };

  for (const v of voci) {
    // ---- Ciò che sta sulle note
    for (const a of [...v.accordi, ...v.pezzi.flatMap((p) => p.grazie)]) {
      const segni = new Set();
      for (const n of a.note) {
        const d = n.di; if (n.prima) d.inizio?.forEach((s) => segni.add(s)); if (!n.legata) d.fine?.forEach((s) => segni.add(s));
        if (d.tremolo) { segni.add(`trem${d.tremolo}`); trem4 ||= d.tremolo === 4; }
        if (d.testa) n.slot.set(23, d.testa);
        if (d.gambo && !a.grazia) n.slot.set(slot.numero('gambo'), String(d.gambo));
        if (d.velocita) velocitaScritte = true;
        if (d.rigo >= 0 && d.rigo !== v.rigo.id) {
          const altra = tuttiRighi.findIndex((r) => r.id === d.rigo), verso = altra - v.numeroRigo;
          if (Math.abs(verso) === 1) n.slot.set(slot.numero('altro'), String(-verso * FONDO)); else if (n.prima) segna('Note on a staff that is not next to its own', d.pos);
        }
        if (d.figure && !a.grazia && n === a.note[0]) {
          let t = d.pos, mia = null; for (const f of d.figure) { if (pari(t, a.pos) && pari(f, a.dur)) mia = f; t = piu(t, f); }
          if (mia && !dentroGruppo(v, a, misure)) n.slot.set(slot.numero('forza'), testoRaz(intero(mia))); else segna('Force duration inside a tuplet or across a barline', a.pos);
        }
      }
      // Tremolo fra due accordi: come nell'editor, sul primo dei due; le teste le mette tremolo.js.
      const tagli = a.note.find((n) => n.di.coppia && n.prima)?.di.coppia; if (tagli) {
        const b = v.pezzi[v.pezzi.indexOf(a) + 1], sopra = (x) => { const n = x.note[0].di, k = tuttiRighi.findIndex((r) => r.id === n.rigo); return n.rigo < 0 || k < 0 ? v.numeroRigo : k; };
        // Fra due righi i gambi vanno uno verso l'altro.
        if (b?.note.length && sopra(a) !== sopra(b)) for (const [x, y] of [[a, b], [b, a]]) if (!x.note.some((n) => n.di.gambo)) { tutto(x, slot.numero('gambo'), sopra(x) > sopra(y) ? '1' : '-1'); if (singola(x.dur) && !dentroGruppo(v, x, misure)) x.note[0].slot.set(slot.numero('forza'), testoRaz(intero(x.dur))); }
        if (!b?.note.length || b.note.some((n) => !n.prima) || !pari(a.dur, b.dur) || misuraA(a.pos) !== misuraA(b.pos) || a.note.some((n) => n.legata)) segna('Tremolo between two notes', a.pos); else { segni.add(`dtrem${tagli}`); fraDue.add(`dtrem${tagli}`); }
      }
      for (const s of segni) if (SEGNI[s]) nuovi.add(s);
      if (segni.size) a.note.at(-1).slot.set(22, [...segni].join(' '));
    }
    // ---- Tecniche: sulla nota che c'è in quel punto, più d'una separate da «|»
    const tecniche = ordina([...v.tecniche]).flatMap((t) => { const a = accordoA(v, t.pos) ?? seguente(v, t.pos); if (!a || !pari(a.pos, t.pos)) segna('Playing technique away from the start of a note', t.pos); return a ? [{ ...t, a }] : []; });
    for (const t of tecniche) {
      t.testo = t.testo.replace(/["\\|]/g, "'").trim(); if (!t.codice || simboli.has(t.testo)) continue;
      const d = { nome: t.testo, breve: '', font: 'Bravura', codice: t.codice, sotto: t.sotto };
      if (controlla([d])) segna(`Symbol of a playing technique, written as text (${t.testo})`, t.pos); else simboli.set(t.testo, d);
    }
    for (const [a, l] of Map.groupBy(tecniche, (t) => t.a)) a.note.at(-1).slot.set(24, stringa(l.map((t) => t.testo).join('|')));
    const poste = [...Map.groupBy(tecniche, (t) => t.a).values()];
    poste.forEach((l, i) => { const g = l.find((t) => t.gruppo !== null)?.gruppo; if (g !== undefined && poste[i + 1]?.some((t) => t.gruppo === g)) l[0].a.note.at(-1).slot.set(slot.numero('riga'), '1'); });
    // ---- Glissandi: la coda della nota arriva all'altezza seguente, come li scrive l'editor
    for (const g of v.glissandi) {
      const fila = v.pezzi.flatMap((p) => [...p.grazie, ...(p.note.length ? [p] : [])]), parte = fila.filter((a) => a.note.some((n) => n.di.id === g.da)), i = fila.indexOf(parte.at(-1)), arriva = fila[i + 1];
      if (i < 0 || !arriva?.note.some((n) => n.di.id === g.a && n.prima)) { segna('Glissando between notes that do not follow each other', parte[0]?.pos); continue; }
      tutto(parte[0], slot.numero('gliss'), '[ gliss ]');
      parte.at(-1).note.forEach((n, k, l) => { const b = arriva.note[Math.min(k, arriva.note.length - 1)]; if (k < arriva.note.length || l.length === 1) n.coda = cents(b.di) - cents(n.di); });
    }
    // ---- Legature di portamento
    const archi = new Map(), arcoSu = (a, t) => archi.set(a, [...archi.get(a) ?? [], t]);
    for (const l of ordina([...v.legature])) {
      const p = v.pezzi.find((x) => pari(x.pos, l.pos)), a = (l.prima[0] && p?.grazie.find((g) => pari(g.prima, l.prima))) || accordoA(v, l.pos), f = piu(l.pos, l.dur), b = accordoA(v, f) ?? v.accordi.findLast((x) => confronta(x.pos, f) < 0);
      if (!a || !b || a === b) { segna('Slur without a note at one end', l.pos); continue; }
      arco++; arcoSu(a.grazia ? a : capo(v, a), `[ inizio ${arco}${l.lato ? ` ${l.lato}` : ''}${l.tratteggiata ? ' dashed' : ''} ]`); arcoSu(b, `[ fine ${arco} ]`);
    }
    for (const [a, l] of archi) tutto(a, slot.numero('lega'), l.join(' '));
  }

  // ---- Dinamiche: in Dorico sono del rigo (o di una voce); in bach stanno su un accordo e una forcella resta nella sua voce
  const scritte = new Map(), slot20 = (a) => { if (!scritte.has(a)) scritte.set(a, { inizio: new Map(), fine: null }); return scritte.get(a); };
  function dinamiche(lista, dove) {
    if (!lista.length) return;
    const posti = ordina([...lista]).map((d) => d.pos), v = dove.find((x) => posti.every((p) => x.accordi.some((a) => pari(a.pos, p)))) ?? dove.find((x) => posti.every((p) => accordoA(x, p))) ?? dove.find((x) => x.accordi.length);
    if (!v) return segna('Dynamics on a staff without notes', posti[0]);
    const metti = (p) => {   // l'accordo e il punto, da 0 a 1, dove sta un segno
      let a = accordoA(v, p), q = 'auto'; if (!a) { a = seguente(v, p); segna('Dynamic on a rest, moved to a note', p); if (!a) return null; } else if (!pari(a.pos, p)) q = (num(meno(p, a.pos)) / num(a.dur)).toFixed(4);
      const s = slot20(a).inizio; if (!s.has(q)) s.set(q, { segno: '', forcella: '' }); return s.get(q);
    };
    const forcelle = lista.filter((d) => d.dur), segni = lista.filter((d) => d.segno);
    for (const d of segni) { const x = metti(d.pos); if (x) x.segno = x.segno && x.segno !== d.segno ? (segna('Two dynamics in the same place', d.pos), x.segno) : d.segno; }
    for (const d of forcelle) {
      const x = metti(d.pos); if (!x) continue; const f = fineDi(d);
      x.forcella = d.su ? (d.svasata ? '<<' : '<') : '>'; if (d.svasata && !d.su) segna('Flared diminuendo, drawn straight', d.pos);
      if (d.niente && d.su) { if (x.segno) segna('Niente circle next to a dynamic', d.pos); else x.segno = 'o'; }
      const cerchio = d.niente && !d.su; if (!cerchio && lista.some((y) => pari(y.pos, f))) continue;   // lì c'è già un segno che la chiude
      const b = accordoA(v, f) && !pari(accordoA(v, f).pos, f) ? null : v.accordi.findLast((a) => confronta(a.pos, f) < 0);
      if (b) slot20(b).fine = cerchio ? 'o' : '|'; else { const y = metti(f); if (y && !y.segno) y.segno = cerchio ? 'o' : '|'; }
    }
  }
  // ---- Corone: una per rigo, sulla voce più alta che ha una nota in quel punto
  for (const c of brano.pause ?? []) for (const r of tuttiRighi) {
    const v = voci.slice(r.prima - 1, r.prima - 1 + r.quante), a = v.map((x) => accordoA(x, c.pos)).find((x) => x && pari(x.pos, c.pos)) ?? v.map((x) => accordoA(x, c.pos)).find(Boolean);
    const s = a ? a.note.at(-1).slot : v[0].pezzi.find((p) => pari(p.pos, c.pos))?.slot; if (!s) { segna('Fermata after the last bar', c.pos); continue; }
    s.set(22, [s.get(22), c.segno].filter(Boolean).join(' ')); nuovi.add(c.segno);
  }
  for (const r of tuttiRighi) dinamiche(r.dinamiche, voci.slice(r.prima - 1, r.prima - 1 + r.quante));
  for (const v of voci) dinamiche(v.dinamiche, [v]);
  for (const [a, s] of scritte) {
    const l = [...s.inizio].sort(([p], [q]) => (p === 'auto' ? -1 : q === 'auto' ? 1 : p - q)).map(([q, x]) => `[ ${q} ${x.segno || '|'}${x.forcella ? ` ${x.forcella}` : ''} ]`); if (s.fine) l.push(`[ 1. ${s.fine} ]`);
    a.note.at(-1).slot.set(20, l.join(' '));
  }

  // ---- Testo cantato (slot 21 di bach), arpeggi e pedale (slot dell'editor)
  for (const v of voci) {
    for (const t of v.sillabe ?? []) { const a = accordoA(v, t.pos); if (!a || !pari(a.pos, t.pos)) segna('Lyric without a note', t.pos); else a.note.at(-1).slot.set(21, stringa(t.testo)); }
    for (const t of v.arpeggi ?? []) { const a = accordoA(v, t.pos); if (!a || !pari(a.pos, t.pos)) segna('Arpeggio without a note', t.pos); else a.note.at(-1).slot.set(slot.numero('arpeggio'), '1'); }
  }
  for (const s of brano.strumenti) {
    const pedali = ordina(s.righi.flatMap((r) => r.pedali ?? [])), sue = s.righi.flatMap((r) => voci.slice(r.prima - 1, r.prima - 1 + r.quante)).reverse();
    for (const [i, d] of pedali.entries()) {
      // In una voce sola, la più bassa che ha una nota all'inizio e una più avanti; la linea finisce sull'ultima nota sotto il pedale.
      const poi = pedali[i + 1], dentro = sue.map((v) => v.accordi.filter((a) => confronta(a.pos, d.pos) >= 0 && confronta(a.pos, fineDi(d)) <= 0 && !(poi && confronta(a.pos, poi.pos) >= 0)));
      const l = dentro.find((x) => x.length > 1 && pari(x[0].pos, d.pos)) ?? dentro.find((x) => x.length > 1); if (!l) { segna('Pedal under a single note', d.pos); continue; }
      if (l.length > 2 && pari(l.at(-1).pos, fineDi(d))) l.pop();
      const n = slot.numero('pedale'); l[0].note.at(-1).slot.set(n, '1'); l.at(-1).note.at(-1).slot.set(n, '3');
    }
  }

  // ---- Testo libero: sulla nota o sulla pausa che c'è in quel punto
  const testi = (lista, dove) => { for (const t of ordina([...lista])) {
    const pezzo = (x) => x.pezzi.find((p) => confronta(p.pos, t.pos) <= 0 && confronta(t.pos, fineDi(p)) < 0), a = dove.map(pezzo).find((p) => p && pari(p.pos, t.pos)) ?? dove.map(pezzo).find(Boolean);
    if (!a) { segna('Text after the last bar', t.pos); continue; } if (!pari(a.pos, t.pos)) segna('Text inside a note, moved to its start', t.pos);
    const s = a.note.length ? a.note.at(-1).slot : a.slot, n = slot.numero('testo'); s.set(n, [s.get(n), perSlot(t)].filter(Boolean).join(' '));
  } };
  testi(brano.testi ?? [], voci.slice(0, 1)); for (const r of tuttiRighi) testi(r.testi ?? [], voci.slice(r.prima - 1, r.prima - 1 + r.quante)); for (const v of voci) testi(v.testi ?? [], [v]);

  // ---- Testo
  const nome = (n) => {
    const c = cents(n); if (c % 100) quarti = true; if (n.passo === null) return nomeAutomatico(c);
    const natura = [0, 200, 400, 500, 700, 900, 1100][n.passo], k = Math.round((c - natura) / 1200); return nomeDi({ grado: k * 7 + n.passo, alt: c - natura - k * 1200 });
  };
  const slotDi = (m) => (m.size ? ` [ slots ${[...m].map(([n, t]) => `[ ${n} ${t} ]`).join(' ')} ]` : '');
  const nota = (n) => `[ ${nome(n.di)} ${n.di.velocita ?? 100} ${n.legata ? 1 : 0}${n.coda ? ` [ breakpoints [ 0. 0. 0. ] [ 1. ${n.coda} 0. ] ]` : ''}${slotDi(n.slot)} ]`;
  const accordo = (a, dur) => `[ ${a.note.length ? '' : '-'}${testoRaz(dur)} ${a.note.map(nota).join(' ')}${a.note.length ? '' : slotDi(a.slot)} ]`;
  const foglia = (p) => `${p.grazie.length ? `[ g ${p.grazie.map((g) => accordo(g, intero(g.figura))).join(' ')} ] ` : ''}${accordo(p, intero(p.dur))}`;
  function ramo(casa, pezzi) {
    const dentro = [...casa.dentro].sort((a, b) => confronta(a.pos, b.pos)), out = []; let i = 0;
    for (const p of pezzi) {
      while (i < dentro.length && confronta(fineDi(dentro[i]), p.pos) <= 0) i++;
      const g = dentro[i]; if (g && confronta(g.pos, p.pos) <= 0) { if (pari(g.pos, p.pos)) out.push(`[ [ leveltype 16 ] ${ramo(g, pezzi.filter((x) => confronta(x.pos, g.pos) >= 0 && confronta(x.pos, fineDi(g)) < 0))} ]`); continue; }
      out.push(foglia(p));
    }
    return out.join(' ');
  }
  // Con una figura forzata la misura arriva bloccata, o bach riunirebbe le note legate prima di forza.js.
  const forzato = (p) => slot.usa('forza') && [p, ...p.note].some((x) => x.slot.has(slot.numero('forza'))), blocca = (v, m) => v.pezzi.some((p) => confronta(p.pos, m.pos) >= 0 && confronta(p.pos, fineDi(m)) < 0 && forzato(p));
  const corpo = voci.map((v) => `[ ${v.albero.map((m, i) => `[ [ ${m.metro} [ ${tempi[i].join(' ')} ]${barre[i]} ] ${ramo(m, v.pezzi.filter((p) => confronta(p.pos, m.pos) >= 0 && confronta(p.pos, fineDi(m)) < 0))} ${blocca(v, m) ? 8 : 0} ]`).join(' ')} ]`).join(' ');
  const segni = [...slot.articolazioni.map((l) => `[ ${scrivi(l)} ]`), ...(trem4 && !slot.articolazioni.some((l) => /trem4/.test(scrivi(l))) ? [`[ ${DEFINITI.trem4} ]`] : []),
    ...[...fraDue].filter((n) => !slot.articolazioni.some((l) => l.some((c) => c[0] === 'fullname' && c[1] === n))).map((n) => `[ ${DEFINITI[n]} ]`),
    ...[...nuovi].filter((n) => !slot.articolazioni.some((l) => l.some((c) => c[0] === 'fullname' && c[1] === n))).map((n) => `[ ${SEGNI[n]} ]`),
    ...[...simboli.values()].filter((t) => !slot.articolazioni.some((l) => l.some((c) => c[0] === 'fullname' && pulito(c.slice(1).join(' ')) === t.nome))).map(perBach)];
  const testa = [slot.testo(), segni.length ? `[ articulationinfo ${segni.join(' ')} ]` : '', `[ clefs ${chiaviInizio.join(' ')} ]`, `[ keys ${voci.map(() => inizio).join(' ')} ]`, `[ voicenames ${nomi.join(' ')} ]`, `[ voicespacing ${spazi.join(' ')} ]`, `[ numparts ${parti.join(' ')} ]`, `[ markers ${marker.join(' ')} ]`];
  for (const x of altro.values()) x.posti = [...new Set(x.posti.map((p) => misuraA(p) + 1))].sort((a, b) => a - b);
  return { testo: `score ${testa.filter(Boolean).join(' ')} ${corpo}`, altro, quarti, conDinamiche: scritte.size > 0 && !velocitaScritte };
}
const cents = (n) => raz([n.altezza[0] * 100, n.altezza[1]]).reduce((a, b) => a / b);
const rami = (casa) => casa.dentro.flatMap((g) => [g, ...rami(g)]);
const gruppiA = (v, p, misure) => rami(v.albero[Math.max(0, misure.findLastIndex((m) => confronta(m.pos, p) <= 0))]);
// Due pause vicine diventano una sola, ma non oltre una stanghetta, il bordo di un gruppo o un'acciaccatura.
const tenuto = (v, p, misure) => misure.some((m) => pari(m.pos, p)) || v.grazie.some((g) => pari(g.pos, p)) || gruppiA(v, p, misure).some((g) => pari(g.pos, p) || pari(fineDi(g), p));
// Una figura sola, anche con il punto (d in quarti).
const singola = (d) => { const [a, b] = intero(d); return (a === 1 || a === 3) && Number.isInteger(Math.log2(b)); };
const dentroGruppo = (v, a, misure) => gruppiA(v, a.pos, misure).some((g) => confronta(g.pos, a.pos) <= 0 && confronta(a.pos, fineDi(g)) < 0);

// ---- Nello score, con un passo di annulla solo
const elenco = (l) => (l.length > 6 ? `${l.slice(0, 6).join(', ')}…` : l.join(', '));
export const frase = (altro) => [...altro].map(([nome, { quante, posti }]) => `${nome}${quante > 1 ? ` ×${quante}` : ''}${posti.length ? ` (bar${posti.length > 1 ? 's' : ''} ${elenco(posti)})` : ''}`).join('; ');
// Di un progetto con più brani (flow) se ne apre uno; flussi dice i nomi di tutti.
export async function importa(base, byte, { flusso = 0 } = {}) {
  const brano = creaModello(await leggiDorico(byte), { flusso }), r = scoreDa(brano, base.testo()), { motore, oggetto } = base;
  // Impostazioni di vista, che bach non annulla.
  const toni = motore.leggi(oggetto, 'tonedivision'); if (r.quarti && Number(toni) < 4) motore.cambia(oggetto, 'tonedivision', '4');
  const e = base.azione([r.testo, ...(r.conDinamiche ? CALCOLA : [])], { muto: true }); if (!e.ok) { motore.cambia(oggetto, 'tonedivision', toni); throw new Error(e.errore); }
  if (motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0');
  base.scegli([]); base.spazio?.chiedi();
  return { titolo: brano.titolo, flussi: brano.flussi, flusso, altro: r.altro, avviso: r.altro.size ? `Opened from Dorico. Not the same as in Dorico: ${frase(r.altro)}.` : 'Opened from Dorico.' };
}
