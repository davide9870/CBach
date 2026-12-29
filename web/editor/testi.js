// testi.js — ciò che si scrive nei popover, controllato e tradotto in messaggi di bach.
// Niente DOM e niente motore: riceve il testo e il contesto, risponde con
//   { errore }            il testo non va: nulla deve cambiare
//   { messaggi: [...] }   da eseguire come un solo passo (base.azione)
//   { chiama: [nome, ...argomenti] }   funzione di un'altra parte dell'editor
//
// Contesto:
//   punto:   { voce, misura, pos: [n, d] }                       (voce e misura da 1)
//   scelta:  [{ voce, misura, indice }]                          accordi scelti, può essere vuoto
//   voci:    [ [ { metro: { sopra: n | [n…], sotto }, accordi: [
//                { indice, pos: [n, d], dur: [n, d], pausa, acciaccatura, note: quante, slot: { 20, 22 } } ] } ] ]   (22: di tutte le note)
//   chiavi, armature: un nome per voce
//   pronte:  le funzioni delle altre parti che esistono già (un Set di nomi)
// I testi per chi usa il programma sono in inglese.
import { pila, testoDi } from './tecniche.js';

const no = (errore) => ({ errore });
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
const fr = (n, d = 1) => { const g = mcd(n, d) || 1; return [n / g, d / g]; };
const meno = (x, [n, d]) => piu(x, fr(-n, d));
const piu = ([a, b], [c, d]) => fr(a * d + c * b, b * d);
const confronta = ([a, b], [c, d]) => Math.sign(a * d - c * b);
export const testoFr = ([a, b]) => (a === 0 ? '0' : b === 1 ? `${a}/1` : `${a}/${b}`);
const stringa = (t) => `"${t.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

export const durataMetro = ({ sopra, sotto }) => fr(Array.isArray(sopra) ? sopra.reduce((a, x) => a + Number(x), 0) : Number(sopra), Number(sotto));
export const testoMetro = ({ sopra, sotto }) => `[${Array.isArray(sopra) ? `[${sopra.join(' ')}]` : sopra} ${sotto}]`;

const misuraDi = (c, voce, misura) => c.voci[voce - 1]?.[misura - 1];
// L'accordo (o la pausa) che contiene il punto; le acciaccature non contano.
function accordoAlPunto(c) {
  const { voce, misura, pos } = c.punto, m = misuraDi(c, voce, misura);
  const a = m?.accordi.find((x) => !x.acciaccatura && confronta(x.pos, pos) <= 0 && confronta(pos, piu(x.pos, x.dur)) < 0);
  return a ? { voce, misura, ...a } : null;
}
// Gli accordi su cui agire: quelli scelti, altrimenti quello sotto il cursore.
function bersagli(c, { pause = false } = {}) {
  let l = c.scelta.map((s) => { const a = misuraDi(c, s.voce, s.misura)?.accordi.find((x) => x.indice === s.indice); return a && { voce: s.voce, misura: s.misura, ...a }; }).filter(Boolean);
  if (!l.length) { const a = accordoAlPunto(c); if (a) l = [a]; }
  if (!pause) l = l.filter((a) => !a.pausa);
  return l.sort((a, b) => a.voce - b.voce || a.misura - b.misura || confronta(a.pos, b.pos));
}
const su = (a, ...messaggi) => ['unsel all', `sel chord ${a.voce} ${a.misura} ${a.indice}`, ...messaggi];
const chiudiScelta = (messaggi) => ({ messaggi: [...messaggi, 'unsel all'] });
const NESSUNA = 'No note at the cursor';

// ---- Metri
export function leggiMetro(t) {
  const s = t.replaceAll(' ', '').toLowerCase();
  if (s === 'c') return { sopra: 4, sotto: 4 };
  if (s === 'c|' || s === 'cut') return { sopra: 2, sotto: 2 };
  const m = /^(\d+(?:\+\d+)*)\/(\d+)$/.exec(s);
  if (!m) return null;
  const n = m[1].split('+').map(Number), sotto = Number(m[2]);
  if (![1, 2, 4, 8, 16, 32, 64].includes(sotto) || n.some((x) => x < 1) || n.reduce((a, x) => a + x, 0) > 64) return null;
  return { sopra: n.length > 1 ? n : n[0], sotto };
}
function metro(t, c) {
  if (/^(none|-)$/i.test(t.trim()) && c.pronte.has('misure')) return { chiama: ['togliMetro', c.punto.misura] };   // toglie il cambio che sta lì
  const nuovo = leggiMetro(t);
  if (!nuovo) return no('Not a time signature. Try 3/4, 5/8 or 2+2+3/8');
  const { misura } = c.punto;
  if (c.pronte.has('cambiaMetro')) return { chiama: ['cambiaMetro', misura, `${[nuovo.sopra].flat().join('+')}/${nuovo.sotto}`] };
  // Come in Dorico il metro vale fino al cambio seguente: le misure di fila con il metro di partenza.
  const vecchio = testoMetro(c.voci[0][misura - 1].metro), lungo = durataMetro(nuovo);
  let ultima = misura;
  while (c.voci.every((v) => v[ultima] && testoMetro(v[ultima].metro) === vecchio)) ultima++;
  for (const v of c.voci) for (let k = misura; k <= ultima; k++) {
    const taglia = v[k - 1]?.accordi.some((a) => !a.pausa && confronta(piu(a.pos, a.dur), lungo) > 0);
    if (taglia) return no(`Bar ${k} has notes that do not fit: nothing changed`);
  }
  return chiudiScelta(['unsel all', `sel measure if measure >= ${misura} && measure <= ${ultima}`, `measureinfo ${testoMetro(nuovo)}`]);
}

// ---- Tempo: «q=72», «q.=60», «1/8=120», un testo («rit.», «Lento») o tutti e due («Lento q=50»)
const FIGURE = { w: [1, 1], h: [1, 2], q: [1, 4], e: [1, 8], s: [1, 16] };
function tempo(t, c) {
  let s = t.trim(), cifra = null;
  const m = /(?:^|\s)(?:([whqes])|(\d+)\/(\d+))(\.?)\s*=\s*(\S+)\s*$/i.exec(s);
  if (m) {
    const bpm = Number(m[5].replace(',', '.'));
    if (!(bpm > 0 && bpm <= 1000)) return no('The speed must be a number from 1 to 1000');
    let figura = m[1] ? FIGURE[m[1].toLowerCase()] : fr(Number(m[2]), Number(m[3]));
    if (!(figura[0] > 0 && figura[1] > 0)) return no('Unknown note value');
    if (m[4]) figura = fr(figura[0] * 3, figura[1] * 2);
    cifra = { figura, bpm }; s = s.slice(0, m.index).trim();
  } else if (s.includes('=')) return no('Write it as q=72, q.=60 or 1/8=120');
  if (!cifra && !s) return no('Empty field');
  if (!cifra && /^[\d.,]+$/.test(s)) return no('Write it as q=72');
  let { misura, pos } = c.punto, lunga = '';
  const messaggi = [];
  // Come in Dorico «rit.», «rall.», «accel.» dati a più note vanno dalla prima alla fine dell'ultima.
  const scelte = /^(rit|rall|acc|string|allarg)/i.test(s) && c.scelta.length > 1 ? bersagli(c, { pause: true }) : [];
  if (scelte.length > 1) {
    const inOrdine = [...scelte].sort((a, b) => a.misura - b.misura || confronta(a.pos, b.pos)), da = inOrdine[0], a = inOrdine.at(-1);
    let quanto = meno(piu(a.pos, a.dur), da.pos);
    for (let k = da.misura; k < a.misura; k++) quanto = piu(quanto, durataMetro(misuraDi(c, 1, k).metro));
    if (confronta(da.pos, a.pos) || da.misura !== a.misura) { misura = da.misura; pos = da.pos; lunga = ` ${testoFr(quanto)}`; }
  }
  if (cifra) messaggi.push(`addtempo ${misura} [${testoFr(cifra.figura)} ${cifra.bpm} ${testoFr(pos)}]`);
  if (s) messaggi.push(`addmarker [${misura} ${testoFr(pos)}] [tempotext ${stringa(s)}${lunga}]`, 'showmarkers 0');
  return { messaggi };
}

// ---- Dinamiche: «p», «mf<f», «<», «p<f>p», «p<<f» (slot 20). «<<» è il crescendo di bach con la punta svasata. «|» chiude una forcella senza segno.
const DINAMICA = /^(p{1,6}|f{1,6}|mp|mf|n|o|sf|sfz|sffz|fz|fp|sfp|sfpp|rf|rfz)$/;
// Le parole che possono stare prima o dopo una dinamica.
const PAROLE = /^(sempre|più|piu|meno|sub\.?|subito|molto|poco|a|e|ma|non|troppo|possibile|espr\.?|dolce|secco)$/i;
export function leggiDinamiche(t) {
  const tutte = t.trim().split(/\s+/), prima = [], dopo = [];
  while (tutte.length && PAROLE.test(tutte[0])) prima.push(tutte.shift());
  while (tutte.length && PAROLE.test(tutte.at(-1))) dopo.unshift(tutte.pop());
  const pezzi = tutte.join('').split(/(<<|[<>])/);
  const segni = pezzi.filter((_, i) => i % 2 === 0), forcelle = pezzi.filter((_, i) => i % 2);
  if (segni.some((x) => x && !DINAMICA.test(x))) return null;
  if (segni.slice(1, -1).some((x) => !x)) return null;          // «p<>f»
  if (!forcelle.length && !segni[0]) return null;
  return { segni, forcelle, prima: prima.join(' '), dopo: dopo.join(' ') };
}
// Un segno dello slot 20 messo alla fine della nota, non sotto il suo inizio.
export const allaFine = (x) => x[0] !== 'auto' && Number(x[0]) >= 0.99;
// bach restituisce il segno invisibile «|» come lista vuota: scritto così com'è sparirebbe.
export const segnoScritto = (x) => x.map((y) => (Array.isArray(y) && !y.length ? '|' : y));
const nomeAccordo = (a) => `${a.voce} ${a.misura} ${a.indice}`;
const note = (c, voce) => c.voci[voce - 1].flatMap((m, i) => m.accordi.map((x) => ({ voce, misura: i + 1, ...x }))).filter((x) => !x.pausa && !x.acciaccatura);
const segniDi = (a) => (a.slot?.[20] ?? []).map(segnoScritto);
const eForcella = (x) => x === '<' || x === '<<' || x === '>';
// La forcella che arriva da prima sotto questo accordo: l'ultima cosa scritta prima è un inizio aperto.
function entrante(lista, i) {
  for (let j = i - 1; j >= 0; j--) {
    const ultimo = segniDi(lista[j]).at(-1);
    if (ultimo) return !allaFine(ultimo) && eForcella(ultimo[2]) ? { da: lista[j], forcella: ultimo[2] } : null;
  }
  return null;
}

// Le velocity seguono le dinamiche scritte, con la funzione di bach. Per bach «o» vale 1, cioè muto:
// quelle note restano udibili, piano come un «ppp».
const PIANISSIMO = 27;
export const CALCOLA = ['dynamics2velocities', 'unsel all', 'sel note if velocity < 2', `velocity = ${PIANISSIMO}`, 'unsel all'];
// «voci» ha un elenco per voce di { a, prima, dopo }: se l'accordo aveva e avrà una dinamica sopra di sé.
// Le note rimaste senza (prima della prima dinamica) tornano a 100, perché bach le lascerebbe com'erano.
export function velocita(voci) {
  const libere = voci.flatMap((l) => {
    const i = l.findIndex((x) => x.prima), j = l.findIndex((x) => x.dopo);
    return i < 0 || (j >= 0 && j <= i) ? [] : l.slice(i, j < 0 ? l.length : j).map((x) => `sel chord ${nomeAccordo(x.a)}`);
  });
  return [...(libere.length ? ['unsel all', ...libere, 'velocity = 100', 'unsel all'] : []), ...CALCOLA];
}

function seguente(c, a) {
  const v = c.voci[a.voce - 1];
  for (let m = a.misura; m <= v.length; m++) for (const x of v[m - 1].accordi)
    if (!x.pausa && !x.acciaccatura && (m > a.misura || confronta(x.pos, a.pos) > 0)) return { voce: a.voce, misura: m, ...x };
  return null;
}
function dinamiche(t, c) {
  const togli = /^(none|-)$/i.test(t.trim()), d = togli ? null : leggiDinamiche(t);
  if (!togli && !d) return no('Not a dynamic. Try p, mf, sfz, mf<f, < or p<f>p');
  const tutti = bersagli(c);
  if (!tutti.length) return no(NESSUNA);
  const scritte = new Map();   // accordo -> ciò che avrà nello slot 20
  // In uno slot 20 un accordo può avere segni dall'inizio in poi e uno alla fine ([1. o]).
  const voce20 = (a) => {
    if (!scritte.has(nomeAccordo(a))) scritte.set(nomeAccordo(a), { a, inizio: segniDi(a).filter((x) => !allaFine(x)).map((x) => x.join(' ')), fine: segniDi(a).find(allaFine)?.join(' ') ?? null });
    return scritte.get(nomeAccordo(a));
  };
  const scrivi = (a, segno, forcella) => { voce20(a).inizio = [`auto ${segno}${forcella ? ` ${forcella}` : ''}`]; };
  const chiudi = (a, segno) => { voce20(a).fine = `1. ${segno}`; };
  const svuota = (a) => { const v = voce20(a); v.inizio = []; v.fine = null; };
  const voci = [...new Set(tutti.map((a) => a.voce))];
  for (const voce of voci) {
    let l = tutti.filter((a) => a.voce === voce);
    // Qui contano anche le acciaccature: una dinamica può stare sotto una di loro.
    const lista = c.voci[voce - 1].flatMap((m, i) => m.accordi.map((x) => ({ voce, misura: i + 1, ...x }))).filter((x) => !x.pausa), posto = (a) => lista.findIndex((x) => nomeAccordo(x) === nomeAccordo(a));
    const scelto = (a) => l.some((x) => nomeAccordo(x) === nomeAccordo(a));
    const inizio = (a) => segniDi(a).find((x) => !allaFine(x));

    if (togli) {
      for (const a of l) {
        const i = posto(a), e = entrante(lista, i), s = inizio(a);
        svuota(a);
        // Togliere solo l'arrivo non deve far correre la forcella fino in fondo al brano.
        if (e && !scelto(e.da) && segniDi(a).length && !eForcella(s?.[2])) { if (s) scrivi(a, '|'); else chiudi(a, '|'); }
        // Tolta la partenza, il cerchio (o la chiusura invisibile) che la finiva non resta solo.
        if (eForcella(s?.[2])) {
          const b = lista.slice(i + 1).find((x) => segniDi(x).length);
          if (b && !scelto(b) && segniDi(b).every((x) => allaFine(x) && (x[1] === 'o' || x[1] === '|'))) svuota(b);
        }
      }
      continue;
    }

    if (!d.forcelle.length) {
      // Cambiare la partenza, o aggiungere un segno a metà, lascia la forcella che continua.
      const a = l[0], i = posto(a), s = inizio(a), e = entrante(lista, i);
      const dentro = !s && e && lista.slice(i + 1).some((x) => segniDi(x).length);
      scrivi(a, d.segni[0], eForcella(s?.[2]) ? s[2] : dentro ? e.forcella : '');
      // Sulla nota dove la forcella finiva col cerchio, il segno nuovo prende il posto del cerchio.
      if (!s && e && !dentro) { const v = voce20(a); if (/^1\. [o|] /.test(`${v.fine} `)) v.fine = null; }
      continue;
    }

    const n = d.segni.length - 1, coperte = l.length;
    // «o<f>o» su una nota sola: tutto dentro la nota.
    if (coperte === 1 && n === 2) {
      voce20(l[0]).inizio = [`auto ${d.segni[0] || '|'} ${d.forcelle[0]}`, `0.5 ${d.segni[1]} ${d.forcelle[1]}`];
      chiudi(l[0], d.segni[2] || '|');
      continue;
    }
    // Come in Dorico la forcella copre le note scelte. Un segno d'arrivo sta sulla nota che
    // segue (se non c'è, resta sull'ultima scelta); il cerchio del niente invece chiude la
    // forcella alla fine dell'ultima scelta, e la nota dopo resta libera per un'altra dinamica.
    const niente = d.segni[n] === 'o', dopo = niente ? null : seguente(c, l.at(-1));
    if (dopo) l = [...l, dopo];
    const servono = niente ? n : n + 1;
    if (l.length < servono) return no(`A hairpin like this needs ${servono - (dopo ? 1 : 0)} notes: select more`);
    d.segni.forEach((segno, i) => {
      if (i === n && niente) return chiudi(l.at(-1), 'o');
      // I segni di mezzo si spartiscono le note scelte.
      const a = i === n ? l.at(-1) : l[Math.floor((i * Math.min(coperte, niente ? coperte : l.length - 1)) / n)];
      const s = inizio(a), suo = s && s[1] !== '|' ? s[1] : '', k = posto(a);
      if (i === n) {
        // Sulla nota d'arrivo parte già un «o<»: l'arrivo va alla fine della nota prima.
        if (segno && s?.[1] === 'o' && eForcella(s[2]) && k > 0) return chiudi(lista[k - 1], segno);
        // La nota d'arrivo non è fra le scelte: ciò che ha di suo resta.
        if (a === dopo && !segno && s) return undefined;
        return scrivi(a, segno || suo || '|', a === dopo && eForcella(s?.[2]) ? s[2] : '');
      }
      // Qui arrivava una forcella con il suo segno e ora parte dal niente: il segno di
      // arrivo passa alla fine della nota prima, invece di andare perso.
      if (i === 0 && segno === 'o' && suo && suo !== 'o' && entrante(lista, k)) chiudi(lista[k - 1], suo);
      // Una forcella senza segno di partenza tiene quello che c'è («o<f» e poi «>o»).
      return scrivi(a, segno || suo || '|', d.forcelle[i] ?? '');
    });
  }
  const messaggi = [...scritte.values()].flatMap(({ a, inizio, fine }) => {
    const tutto = [...inizio, fine].filter(Boolean);
    return su(a, tutto.length ? `setslot [20 ${tutto.map((x) => `[${x}]`).join(' ')}]` : 'eraseslot 20');
  });
  const stato = voci.map((voce) => {
    let prima = false, dopo = false;
    return note(c, voce).map((a) => {
      const w = scritte.get(nomeAccordo(a)), ha = segniDi(a).length > 0;
      prima ||= ha; dopo ||= w ? w.inizio.length > 0 || !!w.fine : ha;
      return { a, prima, dopo };
    });
  });
  const conParole = [];
  const primi = voci.map((v) => tutti.find((a) => a.voce === v));
  for (const a of primi) if (c.parole) conParole.push(...c.parole(a, d?.prima ?? '', d?.dopo ?? ''));
  if (!c.parole && (d?.prima || d?.dopo)) return no('Words next to a dynamic are not available yet');
  const r = chiudiScelta([...messaggi, ...conParole]);
  return { ...r, messaggi: [...r.messaggi, ...velocita(stato)] };
}

// ---- Ornamenti, corone e respiri (slot 22)
export const ORNAMENTI = { tr: 'tr', trill: 'tr', turn: 'grupp', gruppetto: 'grupp', grupp: 'grupp', mordent: 'dmord', 'lower mordent': 'dmord', dmord: 'dmord', 'upper mordent': 'umord', 'short trill': 'umord', umord: 'umord', 'double mordent': 'mmord', mmord: 'mmord', trem1: 'trem1', trem2: 'trem2', trem3: 'trem3' };
// Respiro e cesura sono articolazioni che definisce la parte C con «articulationinfo».
export const PAUSE_EXTRA = { breath: 'breath', caesura: 'caesura' };
export const CORONE = { fermata: 'fermup', ferm: 'fermup', 'short fermata': 'fermshort', 'long fermata': 'fermlong', breath: PAUSE_EXTRA.breath, comma: PAUSE_EXTRA.breath, caesura: PAUSE_EXTRA.caesura };
function articola(t, c, nomi, errore, opzioni, generi = [Object.values(nomi)]) {
  const s = t.trim().toLowerCase().replace(/\s+/g, ' '), togli = s === 'none' || s === '-';
  const segno = togli ? null : Object.hasOwn(nomi, s) ? nomi[s] : null;
  if (!togli && !segno) return no(errore);
  if (segno && Object.values(PAUSE_EXTRA).includes(segno) && !c.articolazioni?.has(segno)) return no('Breath marks and caesuras are not available yet');
  const l = bersagli(c, opzioni); if (!l.length) return no(NESSUNA);
  return chiudiScelta(l.flatMap((a) => {
    // Corona e respiro stanno insieme: un segno sostituisce solo quelli del suo genere.
    const gruppo = new Set(segno ? [segno, ...generi.find((g) => g.includes(segno)) ?? []] : Object.values(nomi));
    const lista = (a.slot?.[22] ?? []).filter((x) => !gruppo.has(x));
    if (segno) lista.push(segno);
    // Come bach e la parte C: i segni di un accordo stanno sulla nota più alta. Una pausa non ha note.
    const scrivi = lista.length ? `setslot [22 ${lista.join(' ')}]` : null;
    if (!a.note) return su(a, scrivi ?? 'eraseslot 22');
    return [...su(a, 'eraseslot 22'), ...(scrivi ? ['unsel all', `sel note ${a.voce} ${a.misura} ${a.indice} ${a.note}`, scrivi] : [])];
  }));
}

// ---- Tremoli, con le scritte di Dorico: «3» o «///» su ogni nota, «32» o «///2» fra due note, «0» toglie
function tremolo(t, c) {
  const s = t.replaceAll(' ', '').toLowerCase().replaceAll('\\', '/');
  if (!c.pronte.has('tremolo')) return no('Tremolos are not available yet');
  if (/^(0|clear|none|-)$/.test(s)) return { chiama: ['tremolo', 0, false] };
  const m = /^(?:([1-4])|(\/{1,4}))(2?)$/.exec(s);
  if (!m) return no('Try 3 or /// on each note, 32 or ///2 between two notes, 0 to remove');
  return { chiama: ['tremolo', m[1] ? Number(m[1]) : m[2].length, m[3] === '2'] };
}

// ---- Tecniche esecutive (slot 24)
function tecnica(t, c) {
  const scritto = t.trim().replace(/\s+/g, ' '), uguale = (x) => x && x.toLowerCase() === scritto.toLowerCase();
  const s = c.tecniche?.find((x) => uguale(x.breve) || uguale(x.nome))?.nome ?? scritto;   // il testo breve di una tecnica diventa quello intero
  if (!s) return no('Empty field');
  if (s.length > 80) return no('Too long: at most 80 characters');
  const l = bersagli(c); if (!l.length) return no(NESSUNA);
  // Senza scelta di più note il testo va sulla prima; con più voci, sulla prima di ciascuna.
  const prime = [...new Set(l.map((a) => a.voce))].map((v) => l.find((a) => a.voce === v));
  // Un testo nuovo si aggiunge a quelli che la nota ha già; «none» toglie tutto, «-pizz» solo quello.
  const via = s.startsWith('-') ? s.slice(1).trim().toLowerCase() : null, senza = c.tecniche?.find((x) => [x.breve, x.nome].some((n) => n && n.toLowerCase() === via))?.nome.toLowerCase() ?? via;
  return chiudiScelta(prime.flatMap((a) => {
    const ora = pila((a.slot?.[24] ?? []).map((x) => [x].flat(9).map(testoDi).join(' ')).join('|'));
    const poi = /^(none|-)$/i.test(s) ? [] : via !== null ? ora.filter((x) => x.toLowerCase() !== senza) : pila([...ora, s].join('|'));
    return su(a, poi.length ? `setslot [24 ${stringa(poi.join('|'))}]` : 'eraseslot 24');
  }));
}

// ---- Stanghette e battute: «4» o «+4» aggiunge dopo, «-2» toglie da qui, «double», «final»…
export const STANGHETTE = { single: 'n', normal: 'n', double: 't', final: 'f', dashed: 'd', dotted: 'p', heavy: 's', tick: 'k', none: 'h', hidden: 'h' };
function battute(t, c) {
  const s = t.trim().toLowerCase(), { misura } = c.punto, quante = Math.max(...c.voci.map((v) => v.length));
  const m = /^([+-]?)\s*(\d+)$/.exec(s);
  if (m) {
    const n = Number(m[2]);
    if (n < 1 || n > 200) return no('From 1 to 200 bars');
    if (m[1] === '-') {
      const ultima = Math.min(quante, misura + n - 1);
      if (misura === 1 && ultima === quante) return no('The score needs at least one bar');
      if (c.pronte.has('misure')) return { chiama: ['togliMisure', misura, ultima] };   // chiavi, tempi e marker seguono la musica
      return { messaggi: ['unsel all', `sel measure if measure >= ${misura} && measure <= ${ultima}`, 'delete'] };
    }
    if (c.pronte.has('misure')) return { chiama: ['aggiungiMisure', misura, n] };
    const nuova = `[${testoMetro(c.voci[0][misura - 1].metro)}]`;
    return { messaggi: [`insertmeasures ${misura + 1} [${Array(n).fill(nuova).join(' ')}]`] };
  }
  const barra = STANGHETTE[s.replace(/\s*(barline|bar)$/, '')];
  if (!barra) return no('Try 4, -2, single, double, final, dashed, dotted or none');
  return { messaggi: [`setmeasureparameters ${misura} [barline ${barra}]`] };
}

// ---- Gruppi irregolari: «5:4», oppure «5» (come in Dorico: 3:2, 5:4, 6:4, 7:4, 9:8)
function gruppo(t, c) {
  const m = /^\s*(\d+)\s*(?::\s*(\d+)\s*)?$/.exec(t);
  if (!m) return no('Write it as 3, 5 or 7:4');
  const n = Number(m[1]), su2 = m[2] ? Number(m[2]) : n === 2 ? 3 : 2 ** Math.floor(Math.log2(n - 1 || 1));
  if (n < 2 || n > 64 || su2 < 1 || su2 > 64 || n === su2) return no('Not a tuplet ratio');
  if (!c.pronte.has('gruppo')) return no('Tuplets are not available yet');
  return { chiama: ['gruppo', `${n}:${su2}`] };
}

// ---- Chiavi e armature
export const CHIAVI = { g: 'G', treble: 'G', violin: 'G', f: 'F', bass: 'F', alto: 'Alto', tenor: 'Tenor', soprano: 'Soprano', mezzo: 'Mezzo', 'mezzo soprano': 'Mezzo', baritone: 'Barytone', barytone: 'Barytone', percussion: 'Percussion', perc: 'Percussion', g8va: 'G8va', g8vb: 'G8vb', g15ma: 'G15ma', g15mb: 'G15mb', f8va: 'F8va', f8vb: 'F8vb', f15ma: 'F15ma', f15mb: 'F15mb', 'treble 8va': 'G8va', 'treble 8vb': 'G8vb', 'bass 8va': 'F8va', 'bass 8vb': 'F8vb', grand: 'FG', fg: 'FG' };
const aInizio = (c) => c.punto.misura === 1 && c.punto.pos[0] === 0;
function chiave(t, c) {
  // I segni di ottava, come in Dorico: 8va, 8vb e 15ma sulle note scelte; loco li toglie, e anche none se lì non c'è un cambio di chiave.
  const segno = /^(8va|8vb|15ma|loco)$/i.exec(t.trim())?.[1].toLowerCase() ?? (/^(none|-)$/i.test(t.trim()) && c.ottavaScelta ? 'loco' : null);
  if (segno && c.pronte.has('ottava')) return { chiama: ['ottava', segno === 'loco' ? null : segno] };
  if (/^(none( clef)?|-)$/i.test(t.trim()) && c.pronte.has('cambiaChiave')) return { chiama: ['cambiaChiave', c.punto, null] };   // toglie il cambio che sta lì
  const nome = CHIAVI[t.trim().toLowerCase().replace(/\s*clef$/, '').replace(/\s+/g, ' ')];
  if (!nome) return no('Unknown clef. Try treble, bass, alto, tenor, G8vb…');
  if (!aInizio(c) && c.pronte.has('cambiaChiave')) return { chiama: ['cambiaChiave', c.punto, nome] };
  const lista = c.voci.map((_, i) => c.chiavi[i] ?? c.chiavi.at(-1) ?? 'G');
  lista[c.punto.voce - 1] = nome;
  return { messaggi: [`clefs ${lista.join(' ')}`], tuttoIlBrano: !aInizio(c) };
}
const MAGGIORI = 'Cb Gb Db Ab Eb Bb F C G D A E B F# C#'.split(' '), MINORI = 'Ab Eb Bb F C G D A E B F# C# G# D# A#'.split(' ');
// «D» o «D major» è maggiore; «d», «Dm» o «D minor» è minore.
export function leggiArmatura(t) {
  const m = /^\s*([a-gA-G])\s*(#|b|♯|♭|-?sharp|-?flat)?\s*(major|minor|maj|min|M|m)?\s*$/.exec(t);
  if (!m) return null;
  const alt = !m[2] ? '' : /#|♯|sharp/.test(m[2]) ? '#' : 'b', modo = m[3] ?? '';
  const minore = modo === 'm' || /^min/.test(modo) || (!modo && m[1] === m[1].toLowerCase());
  const nota = m[1].toUpperCase() + alt;
  return (minore ? MINORI : MAGGIORI).includes(nota) ? nota + (minore ? 'm' : 'M') : null;
}
function armatura(t, c) {
  const togli = /^(none|-)$/i.test(t.trim()), nome = togli ? null : leggiArmatura(t);
  if (!togli && !nome) return no('Unknown key. Try D, Bm, Eb major or f# minor');
  // La parte H gestisce ogni misura, anche la prima (l'armatura di partenza).
  if (c.pronte.has('cambiaArmatura')) return { chiama: ['cambiaArmatura', c.punto.misura, nome] };
  if (togli) return no('Key changes are not available yet: write C for no key signature');
  return { messaggi: [`keys ${c.voci.map(() => nome).join(' ')}`], tuttoIlBrano: c.punto.misura > 1 };
}

// ---- Funzioni di bach (Shift+virgola): slot, parametri delle note, del rigo e dello score.
// A che cosa si applica: uno slot alla prima nota scelta; i parametri di nota a tutte le note scelte; quelli di
// rigo ai righi delle note scelte; quelli dello score a tutto.
const DI_NOTA = { velocity: 'vel', pitch: 'pitch', cents: 'cents', name: 'name', tail: 'tail', tie: 'tie', mute: 'mute', solo: 'solo', lock: 'lock' };
const DI_RIGO = { voicename: 'voicenames', stafflines: 'stafflines', midichannel: 'midichannels' };
const ESEMPI = { velocity: '90, +10, -10', pitch: 'C#4', cents: '+50', name: 'text', tail: '+200', tie: 'on, off', mute: 'on, off', solo: 'on, off', lock: 'on, off' };
function vociBach(c) {
  return [
    ...(c.slot ?? []).map(([n, nome]) => ({ testo: `slot ${n}`, cerca: `${n} ${nome}`, dice: `${nome || 'slot'} · first selected note` })),
    ...Object.keys(DI_NOTA).map((k) => ({ testo: `${k} `, dice: `${ESEMPI[k]} · selected notes` })),
    ...Object.keys(DI_RIGO).map((k) => ({ testo: `${k} `, dice: 'staff of the selected notes' })),
    ...(c.attributi ?? []).filter((a) => !Object.hasOwn(DI_RIGO, a)).map((a) => ({ testo: `${a} `, dice: 'whole score' })),
  ];
}
function bach(t, c) {
  const scritto = t.trim(); if (!scritto) return no('Empty field');
  const slot = /^(?:slot\s+)?(\d+)$/i.exec(scritto)?.[1] ?? (c.slot ?? []).find(([, n]) => n && n.toLowerCase() === scritto.toLowerCase().replace(/^slot\s+/, ''))?.[0];
  if (slot !== undefined) {
    const n = Number(slot); if (!(n >= 1 && n <= 30)) return no('Slots go from 1 to 30');
    const prima = bersagli(c)[0]; if (!prima) return no(NESSUNA);
    return { chiama: ['apriSlot', n, { voce: prima.voce, misura: prima.misura, indice: prima.indice }] };
  }
  const [, parola, valore = ''] = /^(\S+)(?:\s+(.*))?$/.exec(scritto), nome = parola.toLowerCase() === 'vel' ? 'velocity' : parola.toLowerCase();
  if (Object.hasOwn(DI_RIGO, nome)) {
    if (!valore) return no(`Write a value after ${nome}`);
    const l = bersagli(c, { pause: true }), voci = [...new Set(l.length ? l.map((a) => a.voce) : [c.punto.voce])];
    return { chiama: ['attributoRigo', DI_RIGO[nome], valore, voci] };
  }
  if (Object.hasOwn(DI_NOTA, nome)) {
    const l = bersagli(c); if (!l.length) return no(NESSUNA);
    const relativo = /^([+-])\s*(\d+(?:\.\d+)?)$/.exec(valore), numero = /^\d+(?:\.\d+)?$/.test(valore);
    let messaggio;
    if (nome === 'velocity' || nome === 'cents') {
      if (!relativo && !numero && !(nome === 'cents' && /^-\d/.test(valore))) return no(`Write ${nome} ${ESEMPI[nome]}`);
      messaggio = relativo ? `${nome} = ${nome} ${relativo[1]} ${relativo[2]}` : `${nome} = ${valore}`;
    } else if (nome === 'pitch') {
      // Nei nomi mostrati il Do centrale è C4; in bach è C5.
      const m = /^([a-g])([#bqd]*)(-?\d+)$/i.exec(valore); if (!m) return no('Write a pitch like C#4');
      messaggio = `pitch = ${m[1].toUpperCase()}${m[2]}${Number(m[3]) + 1}`;
    } else if (nome === 'name') {
      if (!valore) return no('Write the name');
      messaggio = `name ${stringa(valore)}`;
    } else if (nome === 'tail') {
      if (!relativo) return no('Write a change in cents, like tail +200');
      return chiudiScelta(l.flatMap((a) => ['unsel all', `sel tail if voice == ${a.voce} && measure == ${a.misura} && chordindex == ${a.indice}`, `cents = cents ${relativo[1]} ${relativo[2]}`]));
    } else {
      const si = /^(|on|1|yes)$/i.test(valore); if (!si && !/^(off|0|no)$/i.test(valore)) return no(`Write ${nome} on or ${nome} off`);
      messaggio = nome === 'tie' ? `tie = ${si ? 1 : 0}` : `${nome} ${si ? 1 : 0}`;
    }
    return chiudiScelta(l.flatMap((a) => su(a, messaggio)));
  }
  const attributo = (c.attributi ?? []).find((a) => a.toLowerCase() === nome);
  if (!attributo) return no('Unknown parameter: type a few letters and pick from the list');
  if (!valore) return no(`Write a value after ${attributo}`);
  return { chiama: ['attributoScore', attributo, valore] };
}

// Il solo elenco dei tasti (provvisori: si verificano tutti insieme alla fine) e dei popover.
// voci(contesto): ciò che il menù di completamento propone.
const proposte = (...l) => () => l.map((testo) => ({ testo }));
export const POPOVER = [
  { tasto: 'Shift+M', nome: 'Time signature', voci: proposte('4/4', '3/4', '2/4', '6/8', '5/8', '7/8', '2+2+3/8', '2/2', '3/8', '9/8', '12/8'), esempio: '3/4, 2+2+3/8', leggi: metro },
  { tasto: 'Shift+T', nome: 'Tempo', voci: proposte('q=60', 'q=90', 'q=120', 'Lento', 'Adagio', 'Andante', 'Moderato', 'Allegro', 'Presto', 'rit.', 'accel.', 'a tempo'), esempio: 'q=72, Lento, rit.', leggi: tempo },
  { tasto: 'Shift+D', nome: 'Dynamics', voci: proposte('ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz', 'fp', '<', '>', 'p<', 'f>', 'o<', '>o'), esempio: 'p, mf<f, >', leggi: dinamiche },
  { tasto: 'Shift+L', nome: 'Lyrics', voci: () => [], esempio: 'Al-le-lu-ia', leggi: (t) => ({ chiama: ['testoCantato', /^(none)?$/i.test(t.trim()) ? [] : t.trim().split(/\s+/).flatMap((p) => p.match(/[^-]+-?|-/g) ?? [])] }) },
  { tasto: 'Shift+O', nome: 'Ornaments', voci: () => Object.keys(ORNAMENTI).concat('gliss').map((testo) => ({ testo })), esempio: 'tr, mordent, gliss', leggi: (t, c) => (/^gliss(\.|ando)?$/i.test(t.trim()) && c.pronte.has('glissando') ? { chiama: ['glissando'] } : articola(t, c, ORNAMENTI, 'Unknown ornament. Try tr, turn, mordent, upper mordent, trem2, gliss')) },
  { tasto: 'Shift+R', nome: 'Tremolo', voci: proposte('1', '2', '3', '4', '//', '///', '32', '///2', '0'), esempio: '3, ///, 32, ///2, 0', leggi: tremolo },
  { tasto: 'Shift+H', nome: 'Holds and pauses', voci: () => Object.keys(CORONE).concat(Object.keys(PAUSE_EXTRA)).map((testo) => ({ testo })), esempio: 'fermata, breath', leggi: (t, c) => articola(t, c, CORONE, 'Try fermata, breath or caesura', { pause: true }, [['ferm', 'fermup', 'fermshort', 'fermlong'], Object.values(PAUSE_EXTRA)]) },
  { tasto: 'Shift+P', nome: 'Playing techniques', voci: (c) => [...(c.tecniche ?? []).map((t) => ({ testo: t.nome, cerca: `${t.nome} ${t.breve}`, dice: t.breve })), ...['pizz.', 'arco', 'sul pont.', 'sul tasto', 'con sord.', 'senza sord.', 'col legno', 'ord.', 'none'].filter((n) => !(c.tecniche ?? []).some((t) => t.nome === n)).map((testo) => ({ testo }))], esempio: 'pizz., sul pont.', leggi: tecnica },
  { tasto: 'Shift+B', nome: 'Bars and barlines', voci: () => ['+1', '-1', ...Object.keys(STANGHETTE)].map((testo) => ({ testo })), esempio: '4, -2, double', leggi: battute },
  { tasto: 'Shift+G', nome: 'Tuplet', voci: proposte('3', '5', '6', '7', '3:2', '5:4', '6:4', '7:4', '7:8', '2:3', '4:3'), esempio: '3, 5:4', leggi: gruppo },
  { tasto: 'Shift+C', nome: 'Clef', voci: proposte('treble', 'bass', 'alto', 'tenor', '8va', '8vb', '15ma', 'none'), esempio: 'treble, alto, 8va', leggi: chiave },
  { tasto: 'Shift+K', nome: 'Key signature', voci: proposte('C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab', 'Am', 'Em', 'Dm', 'Gm', 'Cm', 'none'), esempio: 'D, Bm', leggi: armatura },
  { tasto: 'Shift+,', nome: 'bach', voci: vociBach, esempio: 'slot 22, velocity 90, zoom 150', leggi: bach },
];
