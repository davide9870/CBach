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
  const metti = (x, gruppo) => { const indici = [...indiciGrazie, ...foglie(x)]; fuori.push({ elementi: [...grazie, x], indici, gruppo }); grazie = []; indiciGrazie = []; };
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

function riscrivi(m, indici, come) {
  const { pezzi: l, resto } = pezzi(m.corpo);
  const scelti = l.flatMap((p, k) => (p.indici.some((i) => indici.has(i)) ? [k] : []));
  if (!scelti.length || (come === 'join' && scelti.length < 2)) return null;
  const uniti = l.slice(1).map((p, k) => !!p.gruppo && p.gruppo === l[k].gruppo);
  const metti = (k, v) => { if (k >= 0 && k < uniti.length) uniti[k] = v; };
  if (come === 'join') { for (let k = scelti[0]; k < scelti.at(-1); k++) metti(k, true); metti(scelti[0] - 1, false); metti(scelti.at(-1), false); }
  if (come === 'break') for (const k of scelti) { metti(k - 1, false); metti(k, false); }
  const corpo = m.corpo.filter(segni); let fila = [];
  l.forEach((p, k) => {
    fila.push(p);
    if (uniti[k]) return;
    const insieme = come !== 'reset' && fila.length > 1, e = fila.flatMap((q) => q.elementi.map((x) => (insieme ? senzaBattito(x) : x)));
    if (insieme) corpo.push([['leveltype', '1'], ...e]); else corpo.push(...e);
    fila = [];
  });
  const coda = m.corpo.filter((x) => !lista(x)), flag = Number(coda.at(-1) ?? 0);
  return { ...m, corpo: [...corpo, ...resto, ...coda.slice(0, -1), String(come === 'reset' ? flag & ~BLOCCATA : flag | BLOCCATA)] };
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
    const voci = [...(incrocia.length ? [...incrocia, { linea: true }] : []), { id: 'join', testo: 'Beam Together' }, { id: 'break', testo: 'Make Unbeamed' }, { id: 'reset', testo: 'Reset Beaming' }, ...(tecniche.length ? [{ linea: true }, ...tecniche] : []), { linea: true }, { id: 'bach', testo: 'bach menu…' }];
    menu = creaMenu(voci, r.left + x, r.top + y, (id) => {
      menu = null; if (!id) return;
      if (id !== 'bach') { if (id === 'incrocia') gliss.incrocia(sulla); else if (id === 'unisci' || id === 'slega') t[id](); else travature.cambia(id); tela.focus({ preventScroll: true }); return; }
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
      if (sua) { if (!scelti.some((a) => a.voce === sua.voce && a.misura === sua.misura && a.indice === sua.indice)) base.scegli([{ voce: sua.voce, misura: sua.misura, indice: sua.indice }]); scelti = base.scelta(); }
      else if (suTesta) {
        const prima = scelti; base.testeNota.cambia(t); const sua = base.scelta()[0];
        // Una nota già scelta lascia la scelta com'è.
        if (sua && prima.some((a) => a.voce === sua.voce && a.misura === sua.misura && a.indice === sua.indice)) base.scegli(prima);
        scelti = base.scelta();
      }
      if (!scelti.length && !base.glissando?.parte.sotto(x, y)) return false;
      menu?.via(); apri(x, y, e); return true;
    },
    prima(e) { if (!menu) return false; menu.tasto(e); return true; },
  });
  return () => { menu?.via(); via(); delete base.travature; };
}
