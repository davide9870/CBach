// modello.js — dall'albero di Dorico a un brano semplice, che non sa nulla di bach. Posizioni e durate in quarti, [n, d].
//
//   const brano = creaModello(radice, { flusso: 0 })
//   { titolo, flussi, fine, metri, tempi, strumenti: [ { nome, righi: [ { id, chiavi, ottave, dinamiche, voci: [ { note, grazie, gruppi,
//     legature, tecniche, glissandi, dinamiche, giu } ] } ] } ], altro: Map nome → { quante, posti } }
// «altro» è ciò che c'è nel file e qui non si porta.
import { figli, figlio, frazione, tipato, valore } from './lettore.js';
import { CHIAVI, EVENTI, FUORI, PROPRIETA } from './parametri.js';

const RIGO = () => ({ chiavi: [], testi: [], ottave: [], dinamiche: [], voci: [] }), VOCE = () => ({ note: [], riposi: [], testi: [], grazie: [], gruppi: [], legature: [], tecniche: [], glissandi: [], dinamiche: [] });
const VUOTE = () => ({ ...VOCE(), ...RIGO(), metri: [], tempi: [], pause: [] });
const piu = ([a, b], [c, d]) => frazione(`${a * d + c * b}/${b * d}`), num = ([a, b]) => a / b;

export function creaModello(radice, { flusso = 0 } = {}) {
  const altro = new Map(), tutti = figli(radice, 'flows', 'array'), f = tutti[flusso]; if (!f) throw new Error('This Dorico project has no music.');
  const segna = (nome, pos) => { if (!altro.has(nome)) altro.set(nome, { quante: 0, posti: [] }); const x = altro.get(nome); x.quante++; if (pos) x.posti.push(pos); };
  const libreria = new Map(), cerca = (n) => { for (const x of n?.figli ?? []) { if (/^(PlayingTechniqueAppearance|Composite|TextPrimitiveEntity|GlyphPrimitiveEntity)Definition$/.test(x.nome)) libreria.set(valore(x, 'entityID'), x); else cerca(x); } }; cerca(figlio(radice, 'library'));
  const tavole = new Map(figli(f, 'elementTables', 'array').map((t) => [t.nome, new Map(figli(t, 'array').map((e) => [valore(e, 'elementID'), e]))]));
  const blocchi = new Map(figli(f, 'blocks', 'array').map((b) => [valore(b, 'blockID'), b])), istanze = Map.groupBy(figli(f, 'blockInstances', 'array'), (b) => valore(b, 'streamID'));
  const voci = (e) => figli(e, 'propertyTable', 'entries');

  function leggi(flussoId, dove) {
    for (const i of istanze.get(flussoId) ?? []) for (const e of figli(blocchi.get(valore(i, 'blockID')), 'events')) {
      const pos = piu(frazione(valore(i, 'position')), frazione(valore(e, 'position'))), voce = EVENTI[e.nome];
      if (!voce) { if (!FUORI.eventi.has(e.nome)) segna(parole(e.nome), pos); continue; }
      const c = { dove, pos, prima: frazione(valore(e, 'secondaryPosition')), dur: frazione(valore(e, 'duration')), id: Number(valore(e, 'eventID')), altro: (n) => segna(n, pos),
        libreria: (x) => libreria.get(x) ?? null, elemento: (t, id) => tavole.get(t)?.get(id) ?? null,
        valoreProprieta: (x, nome) => { const p = voci(x).find((y) => valore(y, 'propertyType') === nome); return p ? tipato(valore(p, 'value')) : undefined; },
        proprieta: (x, n) => { for (const p of voci(x)) { const t = valore(p, 'propertyType'), q = PROPRIETA[t]; if (FUORI.proprieta.test(t)) continue; if (!q) segna(parole(t), pos); else if (q.leggi(tipato(valore(p, 'value')), n) === false) segna(`${q.nome}: ${valore(p, 'value')}`, pos); } } };
      voce.leggi(e, c);
      // Le note le legge PROPRIETA; per gli altri oggetti si dice ciò che non si porta.
      if (!('note' in dove) || !/NoteEvent/.test(e.nome)) for (const p of voci(e)) { const t = valore(p, 'propertyType'); if (!voce.sue?.includes(t) && !FUORI.proprieta.test(t)) segna(`${voce.nome}: ${t}`, pos); }
    }
  }

  const base = VUOTE();
  for (const s of figli(f, 'eventStreams', 'array')) if (valore(s, 'eventStreamType') === 'kGlobalTimebaseStream') leggi(valore(s, 'streamID'), base);
  // I nomi degli strumenti stanno negli esecutori; l'ordine nei gruppi di esecutori.
  const nomi = new Map(), strumenti = [], trova = (n) => { for (const x of n?.figli ?? []) { if (figlio(x, 'instrumentID') && figlio(x, 'nameData')) nomi.set(valore(x, 'instrumentID'), valore(x, 'nameData', 'singularFullName') || valore(x, 'nameData', 'uiName')); else trova(x); } }; trova(figlio(radice, 'scorePlayers'));
  // La chiave di partenza di ogni rigo: Dorico la scrive nella musica solo se è diversa da questa.
  const partenza = new Map(), chiaviDi = (n) => { for (const x of n?.figli ?? []) { const l = figlio(x, 'instrumentID') ? figli(x, 'clefs') : []; if (l.length) partenza.set(valore(x, 'instrumentID'), l.map((c) => CHIAVI[valore(c, 'idForTransposingLayouts')])); else chiaviDi(x); } }; chiaviDi(figlio(radice, 'scorePlayers'));
  const ordine = figli(radice, 'scorePlayerGroups', 'array').flatMap((g) => valore(g, 'playerIDs').split(',').filter(Boolean)), posto = (p) => { const i = ordine.indexOf(valore(p, 'playerID')); return i < 0 ? Infinity : i; };
  for (const p of [...figli(f, 'flowPlayers', 'array')].sort((a, b) => posto(a) - posto(b) || 0)) {
    leggi(valore(p, 'eventStreamID'), VUOTE());
    for (const s of figli(p, 'flowPlayerInstruments')) {
      const righi = figli(s, 'staveStreamInfos').map((r, k) => { const x = { id: Number(valore(r, 'staveID')), ...RIGO(), partenza: partenza.get(valore(s, 'instrumentID'))?.[k] ?? null }; if (valore(r, 'ossia') !== 'kNone' && valore(r, 'ossia')) segna('Ossia staff'); leggi(valore(r, 'staveStreamID'), x); return x; });
      for (const v of figli(s, 'voiceStreamInfos')) {
        const x = { ...VOCE(), giu: valore(v, 'voiceDirection') === 'kPreferStemsDown' }; leggi(valore(v, 'voiceStreamID'), x);
        const r = righi.find((q) => q.id === Number(valore(v, 'defaultLogicalStaveID'))) ?? righi[0]; if (valore(v, 'slashType') !== 'kWithoutSlashes') segna('Slash voice');
        r?.voci.push(x);
      }
      strumenti.push({ nome: nomi.get(valore(s, 'instrumentID')) ?? '', righi });
    }
  }
  if (tutti.length > 1) segna(`Other flows (${tutti.length - 1}): only “${valore(f, 'flowName') || flusso + 1}” is imported`);
  const suoni = strumenti.flatMap((s) => s.righi.flatMap((r) => r.voci.flatMap((v) => v.note))), ultimi = [...suoni.map((n) => piu(n.pos, n.dur)), frazione(valore(f, 'minimumNotatedLength', 'length'))];
  return { titolo: valore(f, 'flowInfo', 'title') || valore(radice, 'info', 'title'), autore: valore(f, 'flowInfo', 'composer') || valore(radice, 'info', 'composer'), versione: valore(radice, 'info', 'lastSavedVersion'), flussi: tutti.length,
    fine: ultimi.reduce((a, b) => (num(b) > num(a) ? b : a), [0, 1]), metri: base.metri, tempi: base.tempi, pause: base.pause, testi: base.testi, strumenti, altro };
}
const parole = (n) => n.replace(/EventDefinition$/, '').replace(/^k(?=[A-Z])/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
