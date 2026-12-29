// forza-calcolo.js — durata forzata: scrivere una nota o una pausa con la figura voluta, anche dove bach
// la dividerebbe sul quarto. Dal testo di uno score al testo dello score; niente browser.
//
// Il dato sta in bach, in due posti:
//   - uno slot di nome «force duration» (tipo llll) su ogni figura forzata: contiene la figura, per esempio 1/4;
//   - il flag 8 della misura, il «lock rhythmic tree» di bach (Cmd Shift T): dentro, bach non riscrive nulla.
// Una misura bloccata però tiene fermo tutto, anche le note che nessuno ha forzato, e le note nuove restano senza
// travature. Per questo dopo ogni azione le misure con una figura forzata si rimpaginano: bach dispone le altre
// note come farebbe da solo, su uno score nascosto, e poi le forzate tornano intere.
//
//   impagina(prima, dopo, { prova, nuova }) -> testo, o null se non c'è nulla da fare
//       prova(testo): lo score letto e riscritto da bach.  nuova: { voce, misura, posizione, figura }, da forzare
//   cambia(testo, scelti) -> testo      mette o toglie la forzatura; scelti: accordi di base.scelta()
import { Errore, leggiLista, eventi, conLegatura, continua, durataDi, foglia, fuse, leggiScore, meno, nota, nudo, pausa, piu, conDurata, raz, scriviLista, scriviScore, segno, testoRaz } from './scorrimento-calcolo.js';

export const NOME = 'force duration';
const ZERO = [0, 1], BLOCCATA = 8, lista = Array.isArray, pari = (a, b) => segno(a, b) === 0;
const togliVirgolette = (t) => String(t ?? '').replace(/^"(.*)"$/, '$1');
const campo = (l, nome) => l.find((x) => lista(x) && x[0] === nome);

// ---- Lo slot
export function slotDi(testa) {
  const s = (testa.find((h) => h[0] === 'slotinfo') ?? []).slice(1).find((x) => lista(x) && togliVirgolette(campo(x, 'name')?.[1]) === NOME);
  return s ? s[0] : null;
}
function conSlot(testa) {
  const c = slotDi(testa); if (c) return [testa, c];
  const info = testa.find((h) => h[0] === 'slotinfo') ?? ['slotinfo'], libero = info.slice(1).filter((x) => lista(x) && Number(x[0]) > 10 && campo(x, 'type')?.[1] === 'none' && /^slot \d+$/.test(togliVirgolette(campo(x, 'name')?.[1]))).at(-1)?.[0];
  if (!libero) throw new Errore('All slots are in use: force duration needs a free one');
  const nuovo = [libero, ['name', `"${NOME}"`], ['type', 'llll'], ['singleslotfortiednotes', '0'], ['copywhensplit', '1']];
  return [testa.map((h) => (h === info ? h.map((x) => (lista(x) && x[0] === libero ? nuovo : x)) : h)), libero];
}
// Il verso dei gambi scelto a mano (gambi.js): due note con i gambi opposti non stanno sotto la stessa travatura.
const slotGambo = (testa) => (testa.find((h) => h[0] === 'slotinfo') ?? []).slice(1).find((x) => lista(x) && togliVirgolette(campo(x, 'name')?.[1]) === 'gambo')?.[0] ?? null;
const versoDi = (x, slot) => { for (const n of slot && lista(x) ? x.filter(nota) : []) { const v = Number([campo(campo(n, 'slots') ?? [], slot)?.[1]].flat()[0]); if (v) return v; } return 0; };
// Gli slot di una nota stanno sulla sua prima altezza, quelli di una pausa sulla pausa.
const proprietari = (x) => (pausa(x) ? [x] : x.filter(nota));
export function figuraDi(x, slot) {
  for (const p of proprietari(x)) { const s = campo(campo(p, 'slots') ?? [], slot); if (s) { const v = [s[1]].flat()[0]; return /^\d+(\/\d+)?$/.test(v ?? '') ? raz(v) : ZERO; } }
  return null;
}
function conFigura(x, slot, d) {
  const togli = (p) => p.flatMap((c) => { if (!lista(c) || c[0] !== 'slots') return [c]; const r = c.filter((s) => !lista(s) || s[0] !== slot); return r.length > 1 ? [r] : []; });
  const metti = (p) => { const q = togli(p); if (!d) return q; const s = campo(q, 'slots'), voce = [slot, testoRaz(d)]; if (s) return q.map((c) => (c === s ? [...s, voce] : c)); return pausa(x) && p === x ? [q[0], ['slots', voce], ...q.slice(1)] : [...q.slice(0, 3), ['slots', voce], ...q.slice(3)]; };
  if (pausa(x)) return metti(x);
  const primo = x.find(nota); return x.map((n) => (n === primo ? metti(n) : nota(n) ? togli(n) : n));
}

// ---- Le figure di un segno solo, anche con il punto. Con due punti no: bach le divide anche in una misura bloccata.
const singola = ([n, d]) => (n === 1 || n === 2 || n === 3) && Number.isInteger(Math.log2(d)) && n / d <= 2;
const FIGURE = Array.from({ length: 10 }, (_, k) => 2 ** k).flatMap((d) => [[3, 2 * d], [1, d]]).concat([[2, 1], [3, 2]]).sort((a, b) => segno(b, a));
function figure(d) { const l = []; while (segno(d) > 0) { const f = singola(d) ? d : FIGURE.find((x) => segno(x, d) <= 0); if (!f) return [d]; l.push(f); d = meno(d, f); } return l; }

// ---- Una misura come elenco di pezzi: { t, dur, x, prima, forzata } o { t, dur, gruppo, prima }.
// Le note che bach ha diviso tornano una sola; una figura forzata si ricompone fino alla sua misura.
function pezzi(m, slot) {
  const { lista: l, coda } = eventi(m.corpo, 0), fuori = [], pieno = l.reduce((s, e) => piu(s, e.dur), ZERO), manca = meno(m.durata, pieno);
  if (segno(manca) > 0) l.push({ dur: manca, x: [`-${testoRaz(manca)}`, '0'], prima: [] });
  for (const e of l) {
    const u = fuori.at(-1), v = e.x && slot ? figuraDi(e.x, slot) : null;
    if (u?.x && e.x && !e.prima.length) {
      const uniti = piu(u.dur, e.dur), segue = pausa(u.x) && pausa(e.x);
      if (u.forzata) { if (v && pari(v, u.forzata) && segno(uniti, u.forzata) <= 0 && (segue || seguito(u.x, e.x, slot))) { unisci(u, e, uniti); continue; } }
      else if (!v && (segue ? !ricca(u.x) && !ricca(e.x) : continua(u.x, e.x))) { unisci(u, e, uniti); continue; }
    }
    fuori.push({ ...e, forzata: v });
  }
  let t = ZERO; for (const p of fuori) { p.t = t; t = piu(t, p.dur); }
  return { pezzi: fuori, coda };
}
const unisci = (u, e, dur) => { u.x = pausa(u.x) ? conDurata(u.x, dur) : fuse(u.x, e.x); u.dur = dur; };
const seguito = (x, y, slot) => continua(conFigura(x, slot, null), conFigura(y, slot, null));
const ricca = (x) => x.slice(1).some(lista);   // una pausa con degli slot

// «overtype» di bach unisce le figure legate che riscrive: due ottavi forzati e legati tornano due, com'erano.
function ridividi(letti, prima) {
  const pezzi = letti.pezzi.flatMap((p) => {
    if (!p.forzata || pari(p.forzata, p.dur) || pausa(p.x)) return [p];
    const fine = piu(p.t, p.dur), parti = []; let t = p.t;
    for (const q of prima) if (q.forzata && !pausa(q.x) && pari(q.t, t) && segno(piu(q.t, q.dur), fine) <= 0) { parti.push(q.dur); t = piu(t, q.dur); }
    if (parti.length < 2 || !pari(t, fine)) return [p];
    t = p.t; return parti.map((dur, k) => { const x = k ? nudo(p.x) : p.x, r = { dur, t, forzata: dur, prima: k ? [] : p.prima, x: k < parti.length - 1 ? conLegatura(x, () => true) : x }; t = piu(t, dur); return r; });
  });
  return { ...letti, pezzi };
}

// ---- Impaginare una misura
const scheletro = (p, i) => {
  const suona = (x, k) => [testoRaz(durataDi(x)), [String(6000 + 200 * ((i + k) % 2)), '100']]; let k = 0;
  const dentro = (l) => [['leveltype', '16'], ...l.flatMap((x) => (foglia(x) ? [pausa(x) && !ricca(x) ? [`-${testoRaz(durataDi(x))}`] : suona(x, k++)] : x.includes('g') ? [] : [dentro(x)]))];
  return p.gruppo ? dentro(p.gruppo) : pausa(p.x) && !p.forzata && !ricca(p.x) && !p.prima.length ? [`-${testoRaz(p.dur)}`] : [testoRaz(p.dur), [String(6000 + 200 * (i % 2)), '100']];
};
// Le note e le pause una per una, anche quelle dentro i gruppi.
function atomi(l) {
  const fuori = [];
  for (const p of l) {
    if (!p.gruppo) { fuori.push(p); continue; }
    let t = p.t, prima = p.prima;
    const scendi = (g) => { for (const x of g) { if (x.includes('g')) prima = [...prima, x]; else if (foglia(x)) { fuori.push({ t, dur: durataDi(x), x, prima, forzata: null }); prima = []; t = piu(t, durataDi(x)); } else scendi(x); } };
    scendi(p.gruppo);
  }
  return fuori;
}
// Dall'albero che bach ha fatto per lo scheletro a quello con la musica: ogni foglia riprende la sua nota.
function rivesti(albero, l, slot, gambo) {
  const tutti = atomi(l); let t = ZERO, i = 0;
  // Un tremolo fra due note con i gambi opposti (tremolo.js) sta da solo: niente travatura con le note vicine.
  const tremolo = new Set(); tutti.forEach((a, k) => { const b = tutti[k + 1]; if (b && versoDi(a.x, gambo) * versoDi(b.x, gambo) < 0 && JSON.stringify(a.x).includes('dtrem')) tremolo.add(a).add(b); });
  const foglie = (x) => {
    const d = durataDi(x), qui = t; t = piu(t, d);
    while (i + 1 < tutti.length && segno(tutti[i + 1].t, qui) <= 0) i++;
    const a = tutti[i], primo = pari(a.t, qui), ultimo = segno(piu(a.t, a.dur), t) <= 0, fino = piu(a.t, a.dur);
    if (a.forzata) {
      if (!primo) return [];
      const f = figure(a.dur);
      return [...a.prima, ...f.map((dur, k) => Object.assign(conFigura(conDurata(pausa(a.x) || k === f.length - 1 ? (k ? nudo(a.x) : a.x) : conLegatura(k ? nudo(a.x) : a.x, () => true), dur), slot, dur), { forzata: true, tremolo: tremolo.has(a), da: qui, fino }))];
    }
    if (pausa(a.x) && !ricca(a.x)) return [...(primo ? a.prima : []), [`-${testoRaz(d)}`, '0']];
    const y = primo ? a.x : nudo(a.x);
    return [...(primo ? a.prima : []), conDurata(pausa(a.x) || ultimo ? y : conLegatura(y, () => true), d)];
  };
  const scendi = (g) => {
    const da = t, segni = g.filter((x) => lista(x) && (x[0] === 'leveltype' || x[0] === 'tupletinfo')), dentro = []; let monco = false;
    for (const x of g) { if (!lista(x) || segni.includes(x)) continue; const n = foglia(x) ? foglie(x) : scendi(x); if (!n.length) monco = true; dentro.push(...n); }
    const versi = new Set(dentro.map((x) => versoDi(x, gambo)).filter(Boolean)), intero = !monco && versi.size < 2 && !(dentro.length > 1 && dentro.some((x) => x.tremolo)) && !dentro.some((x) => x.forzata && segno(x.fino, t) > 0);
    return intero || pari(da, t) ? [[...segni, ...dentro]] : raccogli(dentro);
  };
  const [segni, resto] = [albero.filter((x) => lista(x) && x[0] === 'leveltype'), albero.filter((x) => lista(x) && x[0] !== 'leveltype' && x[0] !== 'tupletinfo')];
  return [...segni, ...resto.flatMap((x) => (foglia(x) ? foglie(x) : scendi(x)))];
}
// Un livello rotto da una figura che lo attraversa si scioglie; le note vicine restano sotto la stessa travatura.
function raccogli(l) {
  const fuori = []; let fila = [];
  const chiudi = () => { if (fila.filter(foglia).length > 1) fuori.push([['leveltype', '8'], ...fila]); else fuori.push(...fila); fila = []; };
  for (const x of l) { if (x.forzata || (!foglia(x) && !x.includes('g'))) { chiudi(); fuori.push(x); } else fila.push(x); }
  chiudi(); return fuori;
}

// ---- Tutto lo score
const bandiera = (m) => Number(m.corpo.findLast((x) => !lista(x)) ?? 0);
const conBandiera = (m, si) => { const f = (bandiera(m) & ~BLOCCATA) | (si ? BLOCCATA : 0); return { ...m, corpo: [...m.corpo.filter(lista), String(f)] }; };
const forzate = (m, slot) => !!slot && eventi(m.corpo, 0).lista.some((e) => e.x && figuraDi(e.x, slot));

export function impagina(prima, dopo, { prova, nuova = null }) {
  let s = leggiScore(dopo), slot = slotDi(s.testa), segnata = false; const vecchio = leggiScore(prima), slotVecchio = slotDi(vecchio.testa);
  if (!slot && !nuova) return null;
  if (nuova) { let testa, n; [testa, n] = conSlot(s.testa); const v = segna(s, n, nuova); if (v) { s = { ...s, testa, voci: v }; slot = n; segnata = true; } }
  if (!slot) return null;
  const da = []; let libere = false;
  let voci = s.voci.map((v, i) => ({ ...v, misure: v.misure.map((m, j) => {
    if (forzate(m, slot)) { da.push([i, j]); return m; }
    // L'ultima figura forzata se n'è andata: la misura torna a bach. Quelle bloccate a mano restano bloccate.
    const era = vecchio.voci[i]?.misure[j];
    if (bandiera(m) & BLOCCATA && era && bandiera(era) & BLOCCATA && forzate(era, slotVecchio)) { libere = true; return conBandiera(m, false); }
    return m;
  }) }));
  if (!da.length) return segnata || libere ? scriviScore({ ...s, voci }) : null;
  const letti = da.map(([i, j]) => { const era = vecchio.voci[i]?.misure[j]; return ridividi(pezzi(voci[i].misure[j], slot), slotVecchio && era ? pezzi(era, slotVecchio).pezzi : []); });
  const banco = scriviScore({ testa: [], voci: [{ coda: ['0'], misure: da.map(([i, j], k) => ({ info: [voci[i].misure[j].info[0], []], corpo: letti[k].pezzi.map(scheletro) })) }] });
  const fatte = leggiScore(prova(banco)).voci[0].misure;
  da.forEach(([i, j], k) => { const m = voci[i].misure[j]; voci[i].misure[j] = conBandiera({ ...m, corpo: [...rivesti(fatte[k].corpo.filter(lista), letti[k].pezzi, slot, slotGambo(s.testa)), ...letti[k].coda, String(bandiera(m))] }, true); });
  return scriviScore({ ...s, voci });
}

// Segna come forzata la figura che comincia nel punto. «figura» manca quando si sa solo dove: vale la nota intera.
function segna(s, slot, { voce, misura, posizione, figura = null }) {
  const voci = s.voci.map((v) => ({ ...v, misure: v.misure.slice() })), l = voci[voce - 1]?.misure; let j = misura - 1, t = raz(posizione), resta = figura && raz(figura), fatto = false;
  if (l?.[j] && segno(t, l[j].durata) >= 0) { t = meno(t, l[j].durata); j++; }
  for (; l?.[j] && (!resta || segno(resta) > 0); j++, t = ZERO) {
    const p = pezzi(l[j], slot), k = p.pezzi.findIndex((x) => segno(x.t, t) <= 0 && segno(t, piu(x.t, x.dur)) < 0); let x = p.pezzi[k]; if (!x?.x) break;
    // bach unisce le pause vicine e le note legate: quella appena scritta può stare in mezzo.
    const vuoto = meno(t, x.t); if (segno(vuoto) > 0) { if (!resta) break; x = { ...x, t, dur: meno(x.dur, vuoto) }; if (!pausa(x.x)) x.x = nudo(x.x); }
    const spazio = meno(l[j].durata, t), quanto = !resta ? x.dur : segno(resta, spazio) > 0 ? spazio : resta;
    if (!pausa(x.x) && resta && !pari(x.dur, quanto)) break;            // sotto quel punto c'è altro
    if (pausa(x.x) && (!resta || segno(x.dur, quanto) < 0)) break;
    const nuovi = figure(quanto).map((d, i, f) => ({ dur: d, prima: i ? [] : x.prima, x: conFigura(conDurata(!pausa(x.x) && i < f.length - 1 ? conLegatura(i ? nudo(x.x) : x.x, () => true) : i ? nudo(x.x) : x.x, d), slot, d) }));
    if (segno(vuoto) > 0) nuovi[0].prima = [];
    if (segno(x.dur, quanto) > 0) nuovi.push({ dur: meno(x.dur, quanto), prima: [], x: [`-${testoRaz(meno(x.dur, quanto))}`, '0'] });
    if (segno(vuoto) > 0) nuovi.unshift({ dur: vuoto, prima: p.pezzi[k].prima, x: conDurata(pausa(x.x) ? p.pezzi[k].x : conLegatura(p.pezzi[k].x, () => true), vuoto) });
    p.pezzi.splice(k, 1, ...nuovi); l[j] = scriviMisura(l[j], p); fatto = true;
    if (!resta) break; resta = meno(resta, quanto);
  }
  return fatto ? voci : null;
}
const gruppo = (g) => [['leveltype', '16'], ...g.map((x) => (foglia(x) || x.includes('g') ? x : gruppo(x)))];
const scriviMisura = (m, { pezzi: l, coda }) => ({ ...m, corpo: [...l.flatMap((p) => [...p.prima, p.gruppo ? gruppo(p.gruppo) : conDurata(p.x, p.dur)]), ...coda, String(bandiera(m) | BLOCCATA)] });

export function cambia(testo, scelti) {
  let s = leggiScore(testo); const [testa, slot] = conSlot(s.testa), voci = s.voci.map((v) => ({ ...v, misure: v.misure.slice() })), visti = [];
  const per = Map.groupBy(scelti.filter((a) => !a.grazia), (a) => `${a.voce} ${a.misura}`);
  if (!per.size) throw new Errore('Select a note or a rest first');
  for (const [k, l] of per) {
    const [v, m] = k.split(' ').map(Number), misura = voci[v - 1].misure[m - 1], p = pezzi(misura, slot);
    const presi = p.pezzi.filter((x) => l.some((a) => { const t = raz(a.posizione); return segno(t, x.t) >= 0 && segno(t, piu(x.t, x.dur)) < 0; }));
    if (presi.some((x) => x.gruppo)) throw new Errore('This note is inside a tuplet: its duration cannot be forced');
    visti.push({ v, m, misura, p, presi, l });
  }
  const spegni = visti.every(({ presi }) => presi.every((x) => x.forzata));
  for (const { v, m, misura, p, presi, l } of visti) {
    const nuovi = p.pezzi.flatMap((x) => {
      if (!presi.includes(x)) return [x];
      if (spegni) return [{ ...x, x: conFigura(x.x, slot, null), forzata: null }];
      if (x.forzata) return [x];
      // Di una pausa lunga che bach mostra a pezzi si forzano solo i pezzi scelti.
      if (pausa(x.x) && !ricca(x.x)) return pezziScelti(x, l).map((q) => (q.scelta ? { ...q, x: conFigura(q.x, slot, q.dur) } : q));
      return [{ ...x, x: conFigura(x.x, slot, x.dur) }];
    });
    voci[v - 1].misure[m - 1] = scriviMisura(misura, { pezzi: nuovi, coda: p.coda });
  }
  return { testo: scriviScore({ ...s, testa, voci }), forzata: !spegni };
}
function pezziScelti(x, l) {
  const tagli = l.filter((a) => a.pausa).map((a) => [raz(a.posizione), piu(raz(a.posizione), raz(a.durata))]).filter(([a]) => segno(a, x.t) >= 0 && segno(a, piu(x.t, x.dur)) < 0).sort((a, b) => segno(a[0], b[0]));
  const uniti = []; for (const [a, b] of tagli) { if (uniti.length && pari(uniti.at(-1)[1], a)) uniti.at(-1)[1] = b; else uniti.push([a, b]); }
  const fuori = [], metti = (a, b, scelta) => { if (segno(meno(b, a)) > 0) fuori.push({ dur: meno(b, a), prima: fuori.length ? [] : x.prima, x: [`-${testoRaz(meno(b, a))}`, '0'], scelta }); }; let t = x.t;
  for (const [a, b] of uniti) { metti(t, a, false); for (const f of figure(meno(b, a))) { metti(a, piu(a, f), true); } t = b; }
  metti(t, piu(x.t, x.dur), false); return fuori;
}

// La figura scritta nel punto dall'ultimo «overtype»: bach, sul posto, può averla già divisa o unita.
export function figuraScritta(messaggi, { voce, misura, posizione }) {
  for (const m of messaggi.toReversed()) {
    if (!/^\s*overtype\b/.test(m)) continue;
    const [, dove, musica] = leggiLista(m), [v, b, p] = dove[0]; if (Number(v) !== voce || Number(b) !== misura) continue;
    let t = raz(p); for (const e of eventi(musica[0], 0).lista) { if (pari(t, raz(posizione))) return e.x ? e.dur : null; t = piu(t, e.dur); }
  }
  return null;
}
