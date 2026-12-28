// travature.js — unire e separare le travature, come in Dorico, con il tasto destro sulle note.
// Il dato sta tutto in bach: i livelli dell'albero ritmico della misura (le note di un livello stanno sotto la
// stessa travatura) e il flag 8 della misura, «lock rhythmic tree», senza il quale bach rifà le travature da sé.
// Una misura con travature scelte a mano resta quindi bloccata; «Reset Beaming» la ridà a bach.
// bach non unisce travature oltre la stanghetta.
//   base.travature.cambia('join' | 'break' | 'reset') -> { ok, errore }   sulle note scelte
import { proteggi } from '../condividi.js';
import { creaMenu } from '../interazione.js';
import { foglia, leggiScore, scriviScore } from './scorrimento-calcolo.js';

const lista = Array.isArray, BLOCCATA = 8, IRREGOLARE = 16;
const segni = (x) => lista(x) && (x[0] === 'leveltype' || x[0] === 'tupletinfo');
const irregolare = (l) => (Number(l.find((x) => lista(x) && x[0] === 'leveltype')?.[1] ?? 0) & IRREGOLARE) !== 0;

// Una misura come fila di pezzi { elementi, indici, gruppo }: una nota o una pausa, con le sue acciaccature, oppure
// un gruppo irregolare intero. «indici» sono quelli di base.scelta(); «gruppo» dice sotto quale travatura sta.
function pezzi(corpo) {
  const fuori = []; let n = 0, grazie = [], indiciGrazie = [], gruppi = 0;
  const foglie = (x, l = []) => { if (foglia(x)) l.push(++n); else for (const y of x) if (lista(y) && !segni(y)) foglie(y, l); return l; };
  const metti = (x, gruppo) => { const indiciNote = foglie(x), indici = [...indiciGrazie, ...indiciNote]; fuori.push({ elementi: [...grazie, x], indici, indiciNote, gruppo }); grazie = []; indiciGrazie = []; };
  const scendi = (l, gruppo) => {
    for (const x of l) {
      if (!lista(x) || segni(x)) continue;
      if (foglia(x)) metti(x, gruppo);
      else if (x.includes('g')) { grazie.push(x); indiciGrazie.push(...foglie(x)); }
      else if (irregolare(x)) metti(x, gruppo);
      else scendi(x, ++gruppi);
    }
  };
  scendi(corpo, 0);
  return { pezzi: fuori, resto: grazie };
}

// Un gruppo irregolare segnato come pulsazione del metro (8) spezza sempre la travatura: dentro una unita a mano non lo è.
const senzaBattito = (x) => (foglia(x) || !irregolare(x) ? x : x.map((y) => (lista(y) && y[0] === 'leveltype' ? ['leveltype', String(Number(y[1]) & ~8)] : y)));

// Le acciaccature stanno sotto la stessa travatura se sono nello stesso gruppo «g»: per staccarle si divide il gruppo,
// per unirle si rifà uno solo. Il blocco della misura qui non serve. «grazie» sono i gruppi prima di una nota, «indici» quelli delle loro note. Risponde i
// gruppi nuovi, o null se non cambia nulla.
function travaGrazie(grazie, indici, scelti, come) {
  const foglie = (x, l = []) => { if (foglia(x)) l.push(x); else for (const y of x) if (lista(y) && !segni(y)) foglie(y, l); return l; };
  // Ogni livello dentro un gruppo «g» è un tratto a sé; le note sciolte vicine stanno insieme.
  let tratto = 0;
  const note = [], scendi = (l) => { let sciolte = false; for (const y of l) { if (!lista(y) || segni(y)) continue; if (foglia(y)) { if (!sciolte) tratto++; sciolte = true; note.push({ x: y, n: tratto }); } else { sciolte = false; tratto++; for (const x of foglie(y)) note.push({ x, n: tratto }); } } };
  grazie.forEach(scendi);
  const suoi = indici.flatMap((i, k) => (scelti.has(i) ? [k] : []));
  if (!suoi.length || (come === 'join' && suoi.length < 2)) return null;
  const prima = note.slice(1).map((q, k) => q.n === note[k].n), uniti = prima.slice();
  if (come === 'reset') uniti.fill(true);
  if (come === 'join') { uniti.fill(true, suoi[0], suoi.at(-1)); if (suoi[0]) uniti[suoi[0] - 1] = false; if (suoi.at(-1) < uniti.length) uniti[suoi.at(-1)] = false; }
  if (come === 'break') for (const k of suoi) { if (k) uniti[k - 1] = false; if (k < uniti.length) uniti[k] = false; }
  if (uniti.every((v, k) => v === prima[k])) return null;
  // Un gruppo «g» solo, con dentro un livello (32: acciaccature) per ogni tratto: una nota staccata ha il suo.
  // Resta così solo con «beamgracesequences» 0, altrimenti bach riunisce i livelli vicini a ogni rilettura.
  const tratti = [[]];
  note.forEach((q, k) => { tratti.at(-1).push(q.x); if (k < uniti.length && !uniti[k]) tratti.push([]); });
  return [['g', ...(tratti.length > 1 ? tratti.map((t) => [['leveltype', '32'], ...t]) : tratti[0])]];
}

function riscrivi(m, indici, come) {
  const { pezzi: l, resto } = pezzi(m.corpo);
  let grazie = 0;
  for (const p of l) {
    const x = p.elementi.at(-1), gruppi = p.elementi.slice(0, -1), quante = p.indici.length - p.indiciNote.length;
    const nuovi = quante ? travaGrazie(gruppi, p.indici.slice(0, quante), indici, come) : null;
    if (nuovi) { p.elementi = [...nuovi, x]; grazie++; }
  }
  // Le note vere: le acciaccature scelte non toccano la travatura della nota che le segue.
  let scelti = l.flatMap((p, k) => (p.indiciNote.some((i) => indici.has(i)) ? [k] : []));
  if (!scelti.length || (come === 'join' && scelti.length < 2)) { if (!grazie) return null; scelti = []; }
  if (!scelti.length) return { ...m, corpo: [...m.corpo.filter(segni), ...rimonta(l, l.slice(1).map((p, k) => !!p.gruppo && p.gruppo === l[k].gruppo), 'grazie'), ...resto, ...m.corpo.filter((x) => !lista(x))] };
  const uniti = l.slice(1).map((p, k) => !!p.gruppo && p.gruppo === l[k].gruppo);
  const metti = (k, v) => { if (k >= 0 && k < uniti.length) uniti[k] = v; };
  if (come === 'join') { for (let k = scelti[0]; k < scelti.at(-1); k++) metti(k, true); metti(scelti[0] - 1, false); metti(scelti.at(-1), false); }
  if (come === 'break') for (const k of scelti) { metti(k - 1, false); metti(k, false); }
  const corpo = [...m.corpo.filter(segni), ...rimonta(l, uniti, come)];
  const coda = m.corpo.filter((x) => !lista(x)), flag = Number(coda.at(-1) ?? 0);
  return { ...m, corpo: [...corpo, ...resto, ...coda.slice(0, -1), String(come === 'reset' ? flag & ~BLOCCATA : flag | BLOCCATA)] };
}
// I pezzi di nuovo in fila, con un livello per ogni gruppo di pezzi uniti.
function rimonta(l, uniti, come) {
  const corpo = []; let fila = [];
  l.forEach((p, k) => {
    fila.push(p);
    if (uniti[k]) return;
    const insieme = come !== 'reset' && fila.length > 1, e = fila.flatMap((q) => q.elementi.map((x) => (insieme ? senzaBattito(x) : x)));
    if (insieme) corpo.push([['leveltype', '1'], ...e]); else corpo.push(...e);
    fila = [];
  });
  return corpo;
}

export function attacca(base) {
  const tela = base.riquadro?.tela; let menu = null, passa = false;
  const travature = {
    cambia(come) {
      const scelti = base.scelta(), errore = (t) => { base.avvisa(t); return { ok: false, errore: t }; };
      if (!scelti.length) return errore('Select some notes first');
      const s = leggiScore(proteggi(base.testo())), voci = s.voci.map((v) => ({ ...v, misure: v.misure.slice() })); let fatte = 0;
      for (const [k, l] of Map.groupBy(scelti, (a) => `${a.voce} ${a.misura}`)) {
        const [v, m] = k.split(' ').map(Number), nuova = riscrivi(voci[v - 1].misure[m - 1], new Set(l.map((a) => a.indice)), come);
        if (nuova) { voci[v - 1].misure[m - 1] = nuova; fatte++; }
      }
      if (!fatte) return errore('Select at least two notes in the same measure: bach cannot beam across a barline');
      // bach segna con una travatura rossa sbarrata ogni misura bloccata: qui il blocco è un mezzo.
      if (base.motore.leggi(base.oggetto, 'showrhythmictreelocks') !== '0') base.motore.cambia(base.oggetto, 'showrhythmictreelocks', '0');
      // Con «beamgracesequences» bach riunisce da sé le acciaccature: per tenerle staccate a mano va spento.
      if (come !== 'reset' && scelti.some((x) => x.grazia) && base.motore.leggi(base.oggetto, 'beamgracesequences') !== '0') base.motore.cambia(base.oggetto, 'beamgracesequences', '0');
      // Di suo bach stacca sempre un gruppo irregolare dalle note vicine («leveltobeam» 0).
      const irregolari = come === 'join' && scelti.some((a) => !a.grazia && Math.log2(a.durata[1]) % 1 !== 0);
      if (irregolari && base.motore.leggi(base.oggetto, 'leveltobeam') !== '2') base.motore.cambia(base.oggetto, 'leveltobeam', '2');
      const e = base.azione([scriviScore({ ...s, voci })]);
      if (e.ok) base.scegli(scelti.map(({ voce, misura, indice, note }) => ({ voce, misura, indice, note })));
      return e;
    },
  };
  base.travature = travature;
  if (!tela) return () => { delete base.travature; };

  // Il tasto destro su una nota, o con delle note scelte. Altrove resta il menu di bach, che si apre anche da qui.
  function apri(x, y, e) {
    const r = tela.getBoundingClientRect(), dati = { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType };
    // Le voci delle tecniche, con i nomi di Dorico, compaiono quando servono.
    const t = base.tecniche, tecniche = t ? [t.daUnire().length && { id: 'unisci', testo: 'Group Playing Techniques' }, t.daSlegare().length && { id: 'slega', testo: 'Ungroup Playing Techniques' }].filter(Boolean) : [];
    const gliss = base.glissando?.parte, sulla = gliss?.sotto(x, y) ?? '', incrocio = gliss?.incrociabili(sulla) ?? [];
    const incrocia = incrocio.length ? [{ id: 'incrocia', testo: incrocio.every((i) => i.incrocio) ? 'Uncross Glissando Lines' : 'Cross Glissando Lines' }] : [];
    const fine = base.finevoce?.stato(), chiudi = fine ? [{ id: 'finevoce', testo: fine.chiusa ? 'Restart Voice' : 'End Voice' }, { linea: true }] : [];
    const gambo = base.giraGambo?.si() ? [{ id: 'gambo', testo: 'Flip Stem' }, { linea: true }] : [];
    const voci = [...chiudi, ...gambo, ...(incrocia.length ? [...incrocia, { linea: true }] : []), { id: 'join', testo: 'Beam Together' }, { id: 'break', testo: 'Make Unbeamed' }, { id: 'reset', testo: 'Reset Beaming' }, ...(tecniche.length ? [{ linea: true }, ...tecniche] : []), { linea: true }, { id: 'bach', testo: 'bach menu…' }];
    menu = creaMenu(voci, r.left + x, r.top + y, (id) => {
      menu = null; if (!id) return;
      if (id !== 'bach') { if (id === 'gambo') base.giraGambo(); else if (id === 'finevoce') base.finevoce(); else if (id === 'incrocia') gliss.incrocia(sulla); else if (id === 'unisci' || id === 'slega') t[id](); else travature.cambia(id); tela.focus({ preventScroll: true }); return; }
      passa = true;
      for (const [nome, buttons] of [['pointerdown', 2], ['pointerup', 0]]) tela.dispatchEvent(new PointerEvent(nome, { ...dati, bubbles: true, cancelable: true, button: 2, buttons }));
      passa = false;
    });
  }
  const via = base.aggiungiDisegno({
    giu(x, y, e) {
      if (e.button !== 2 || passa) return false;
      const t = base.testeNota?.sotto(x, y), suTesta = t && Math.hypot((t.x - x) / (t.largo * .7), (t.y - y) / (t.largo * .5)) <= 1.3;
      let scelti = base.scelta();
      // Il tasto destro su una tecnica vale sulla sua nota, se non è già fra le scelte.
      const sua = base.tecniche?.sotto(x, y)?.s;
      const fraScelti = sua && base.tecniche.segniScelti().some((a) => a.voce === sua.voce && a.misura === sua.misura && a.indice === sua.indice && a.testo === sua.testo);
      if (fraScelti) { /* più segni scelti: il menu vale su tutti */ }
      else if (sua) { if (!scelti.some((a) => a.voce === sua.voce && a.misura === sua.misura && a.indice === sua.indice)) base.scegli([{ voce: sua.voce, misura: sua.misura, indice: sua.indice }]); scelti = base.scelta(); }
      else if (suTesta) {
        const prima = scelti; base.testeNota.cambia(t); const sua = base.scelta()[0];
        // Una nota già scelta lascia la scelta com'è.
        if (sua && prima.some((a) => a.voce === sua.voce && a.misura === sua.misura && a.indice === sua.indice)) base.scegli(prima);
        scelti = base.scelta();
      }
      if (!scelti.length && !fraScelti && !base.glissando?.parte.sotto(x, y)) return false;
      menu?.via(); apri(x, y, e); return true;
    },
    prima(e) { if (!menu) return false; menu.tasto(e); return true; },
  });
  return () => { menu?.via(); via(); delete base.travature; };
}
