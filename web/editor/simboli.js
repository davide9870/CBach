// simboli.js — i segni che bach non ha: pedale, arpeggio, numeri di prova, linea di durata di una tecnica,
// parole accanto alle dinamiche («sempre p», «p sub.») e il testo cantato. Il dato sta in uno slot di bach
// (bach lo salva, lo copia e lo annulla con la nota); il disegno è della pagina e il posto lo dà disposizione.js.
//
//   base.simboli.pedale()     dalla prima all'ultima nota scelta; se lì c'è già, lo toglie
//   base.simboli.cambio()     il segno di cambio del pedale sulle note scelte
//   base.simboli.arpeggio()   sugli accordi scelti
//   base.simboli.prova()      lettera (A, B…) sulla battuta della prima nota scelta; di nuovo la toglie
//   base.simboli.durata()     linea di durata dalla tecnica della prima nota scelta all'ultima
//   base.simboli.parole(a, prima, dopo)   i messaggi che scrivono le parole di una dinamica
//   base.simboli.testo(sillabe)           il testo cantato, una sillaba per nota (slot 21 di bach)
import { leggiMusica } from './base.js';
import { creaProfilo, DISTANZE, taglia } from './disposizione.js';
import { barraDi, pulsante } from './segni.js';
import { leggi, leggiFermo } from '../script/llll.js';

export const NOMI = { pedale: ['pedal', 'int'], arpeggio: ['arpeggio', 'int'], prova: ['rehearsal', 'llll'], durata: ['technique line', 'int'], parole: ['dynamic words', 'llll'] };
const testoDi = (x) => String([x].flat(9).join(' ')).replace(/^[`"]+|"+$/g, '').replace(/\\(["\\])/g, '$1');
const info = (testata) => (leggi(testata).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, testoDi(v)])) }));
export function numeri(testata) {
  const l = info(testata), out = {};
  for (const [k, [nome]] of Object.entries(NOMI)) out[k] = l.find((s) => s.name === nome)?.n ?? 0;
  return out;
}
// Le parole di un accordo: { prima, dopo }.
export function paroleDi(accordo, n) {
  const l = n ? accordo.slot.get(n) ?? [] : [];
  const di = (dove) => l.filter((e) => Array.isArray(e) && e[0] === dove).map((e) => testoDi(e.slice(1))).join(' ');
  return { prima: di('before'), dopo: di('after') };
}

export function attacca(base) {
  const { motore, oggetto: o } = base, via = [];
  const chiedi = (m) => (motore.chiedi(o, m) ?? []).map(([, t]) => t).join(' ');
  const testata = () => motore.chiedi(o, 'dump header')?.[0]?.[1] ?? '';
  // Il numero di uno slot; se manca, il messaggio che lo definisce.
  function slot(chiave, presi = []) {
    const l = info(testata()), [nome, tipo] = NOMI[chiave], c = l.find((s) => s.name === nome);
    if (c) return { n: c.n, messaggi: [] };
    const tipi = new Map(l.map((s) => [s.n, s.type]));
    let n = 0; for (let k = 28; k > 0 && !n; k--) if ((tipi.get(k) ?? 'none') === 'none' && !presi.includes(k)) n = k;
    return { n, messaggi: n ? [`score [slotinfo [${n} [name "${nome}"] [type ${tipo}]${tipo === 'int' ? ' [range 0 3]' : ''}]]`] : [] };
  }

  // Il brano letto dal corpo (base.musica() nel disegno lo farebbe ripartire), con l'id di ogni accordo.
  let letto = { chiave: null, voci: [], n: {} };
  function stato() {
    const t = testata(), corpo = chiedi('dump body'), chiave = t + corpo; if (chiave === letto.chiave) return letto;
    const n = numeri(t); if (!Object.values(n).some(Boolean)) return (letto = { chiave, voci: [], n });
    const ids = Map.groupBy(motore.accordi(o, 0), (a) => a.voce);
    const voci = leggiMusica(corpo).map((v, iv) => { let i = 0; return v.flatMap((m) => m.accordi).map((a) => ({ ...a, id: a.pausa ? null : ids.get(iv + 1)?.[i++]?.id })); });
    return (letto = { chiave, voci, n });
  }
  const vale = (a, n) => (n ? Number([a.slot.get(n) ?? []].flat(9)[0]) || 0 : 0);

  // ---- Che cosa c'è da disegnare, in pixel: [{ tipo, voce, x0, x1, y0, y1, sp, … }]
  function posti() {
    const { voci, n } = stato(), out = []; if (!base.acceso || !voci.length) return out;
    const righi = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1);
    const rigo = (v, m) => righi[v]?.[m - 1]?.[1]?.map(Number);
    const posizioni = new Map(), di = (iv) => {
      if (!posizioni.has(iv)) { const l = voci[iv].filter((a) => a.id !== null && a.id !== undefined); posizioni.set(iv, new Map(l.length ? motore.posizioni(o, l[0].id, l.at(-1).id).accordi.map((q) => [q.id, q]) : [])); }
      return posizioni.get(iv);
    };
    const dove = (iv, a) => di(iv).get(a.id)?.note[0]?.[0] ?? base.posto({ voce: iv + 1, misura: a.misura, posizione: a.posizione })?.x;
    voci.forEach((lista, iv) => {
      const voce = iv + 1;
      let da = null, punti = [], linea = null;
      for (const a of lista) {
        const r = rigo(iv, a.misura); if (!r) continue;
        const sp = (r[1] - r[0]) / 4;
        const ped = vale(a, n.pedale);
        if (ped === 1) { da = { x: dove(iv, a), r, sp }; punti = []; }
        else if (ped === 2 && da) punti.push(dove(iv, a));
        else if (ped === 3 && da) { const x1 = dove(iv, a) + 1.5 * sp; if (Number.isFinite(da.x) && Number.isFinite(x1)) out.push({ tipo: 'pedale', voce, x0: da.x - sp, x1, bordo: da.r[1], sp: da.sp, cambi: punti }); da = null; }
        if (vale(a, n.arpeggio) && a.id !== null) {
          const p = di(iv).get(a.id); if (p?.note.length) {
            const testa = p.note[0][2], y = p.note.map((q) => q[1]), sinistra = Math.min(...p.note.map((q) => q[0] - q[2] / 2), ...p.alterazioni.map((q) => q[0]));
            out.push({ tipo: 'arpeggio', voce, x0: sinistra - 1.2 * sp, x1: sinistra - .2 * sp, y0: Math.min(...y) - testa * .6, y1: Math.max(...y) + testa * .6, sp });
          }
        }
        const tl = vale(a, n.durata);
        if (tl === 1) linea = { a, x: dove(iv, a), r, sp };
        else if (tl === 3 && linea) {
          const x1 = dove(iv, a) + sp; const scritta = base.tecniche?.caselle().find((c) => c.s.id === linea.a.id);
          const x0 = scritta ? scritta.x1 + .4 * sp : linea.x + sp, y = scritta ? (scritta.y0 + scritta.y1) / 2 : linea.r[0] - 2.5 * sp;
          if (x1 > x0) out.push({ tipo: 'durata', voce, x0, x1, y0: y - .2 * sp, y1: y + sp, y, sp: linea.sp });
          linea = null;
        }
      }
    });
    // Pedale: sotto tutto, dinamiche comprese. Numeri di prova: sopra tutto.
    const sotto = [...(base.spazio?.scatole?.() ?? [])];
    const basso = creaProfilo(sotto, base.spazio?.stesso);
    for (const p of out.filter((q) => q.tipo === 'pedale')) {
      const q = basso.posa({ voce: p.voce, lato: 'sotto', bordo: p.bordo, sp: p.sp, ...DISTANZE.pedale, pezzi: [{ x0: p.x0, x1: p.x1, su: 1.6, giu: .3 }] });
      p.riga = p.bordo + q * p.sp; p.y0 = p.riga - 1.6 * p.sp; p.y1 = p.riga + .3 * p.sp;
    }
    const alto = creaProfilo(sotto, base.spazio?.stesso);
    (voci[0] ?? []).forEach((a) => {
      const t = n.prova ? testoDi(a.slot.get(n.prova) ?? []) : ''; if (!t) return;
      const m = righi[0]?.[a.misura - 1]; if (!m) return;
      const x = Number(m[0][0]), [y0, y1] = m[1].map(Number), sp = (y1 - y0) / 4, largo = (1.2 * t.length + 1.2) * sp;
      const q = alto.posa({ voce: 1, lato: 'sopra', bordo: y0, sp, ...DISTANZE.prova, pezzi: [{ x0: x, x1: x + largo, su: 2.6, giu: 0 }] });
      out.push({ tipo: 'prova', voce: 1, testo: t, x0: x, x1: x + largo, y0: y0 - q * sp - 2.6 * sp, y1: y0 - q * sp, sp });
    });
    return out;
  }

  function disegna(c, larghezza) {
    const tutti = posti(); if (!tutti.length) return;
    c.save(); taglia(base.motore, base.oggetto, c, tutti[0].sp); c.strokeStyle = c.fillStyle = '#000';
    for (const p of tutti) {
      if (p.x1 < 0 || p.x0 > larghezza) continue;
      const { sp } = p; c.lineWidth = Math.max(1, .13 * sp); c.setLineDash([]); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
      if (p.tipo === 'pedale') {
        c.font = `${3.2 * sp}px Bravura`; const ped = '\uE650'; c.fillText(ped, p.x0, p.riga);
        let x = p.x0 + c.measureText(ped).width + .4 * sp; const y = p.riga;
        c.beginPath(); c.moveTo(Math.min(x, p.x1), y);
        for (const q of p.cambi) { c.lineTo(q - .8 * sp, y); c.lineTo(q, y - 1.1 * sp); c.lineTo(q + .8 * sp, y); }
        c.lineTo(p.x1, y); c.lineTo(p.x1, y - 1.1 * sp); c.stroke();
      } else if (p.tipo === 'arpeggio') {
        const x = (p.x0 + p.x1) / 2, passo = sp / 2; c.lineWidth = Math.max(1, .2 * sp); c.beginPath(); c.moveTo(x, p.y0);
        for (let y = p.y0, v = 1; y < p.y1 - .5; y += passo, v = -v) c.quadraticCurveTo(x + v * .6 * sp, y + passo / 2, x, Math.min(y + passo, p.y1));
        c.stroke();
      } else if (p.tipo === 'durata') {
        c.setLineDash([.9 * sp, .7 * sp]); c.beginPath(); c.moveTo(p.x0, p.y); c.lineTo(p.x1, p.y); c.stroke();
        c.setLineDash([]); c.beginPath(); c.moveTo(p.x1, p.y); c.lineTo(p.x1, p.y + sp); c.stroke();
      } else {
        c.strokeRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); c.font = `bold ${1.9 * sp}px "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(p.testo, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2 + .1 * sp);
      }
    }
    c.setLineDash([]);
    c.restore();
  }

  // ---- Le azioni
  const note = () => base.scelta().filter((a) => !a.pausa);
  const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
  const sel = (a) => `sel chord ${a.voce} ${a.misura} ${a.indice}`;
  const scrivi = (a, s) => ['unsel all', sel(a), s];
  function esegui(messaggi, scelti) { const r = base.azione([...messaggi, 'unsel all']); if (r.ok) { base.scegli(scelti); base.spazio?.chiedi(); base.ridisegna(); } return r; }
  // Segno di inizio (1) e fine (3) sulla prima e sull'ultima nota di ogni voce; se uno c'è già lì, si toglie tutto.
  function tratto(chiave, cosa) {
    const l = note(); if (!l.length) return no('Select one or more notes first');
    const s = slot(chiave); if (!s.n) return no('No free slot: free one of the 30 slots');
    const musica = base.musica(), m = [...s.messaggi];
    for (const [voce, suoi] of Map.groupBy(l, (a) => a.voce)) {
      const tutti = musica[voce - 1].flatMap((x) => x.accordi).filter((a) => !a.pausa), posto = (a) => tutti.findIndex((x) => x.misura === a.misura && x.indice === a.indice);
      const i = posto(suoi[0]), j = posto(suoi.at(-1));
      const tratti = []; let da = -1; tutti.forEach((a, k) => { const v = vale(a, s.n); if (v === 1) da = k; if (v === 3 && da >= 0) { tratti.push([da, k]); da = -1; } });
      const toccati = tratti.filter(([a, b]) => a <= j && b >= i);
      for (const [a, b] of toccati) for (let k = a; k <= b; k++) if (vale(tutti[k], s.n)) m.push(...scrivi(tutti[k], `eraseslot ${s.n}`));
      if (toccati.length) continue;
      if (i === j) return no(`Select the first and the last note of the ${cosa}`);
      m.push(...scrivi(tutti[i], `setslot [${s.n} 1]`), ...scrivi(tutti[j], `setslot [${s.n} 3]`));
    }
    return esegui(m, l);
  }
  function segno(chiave, valore) {
    const l = note(); if (!l.length) return no('Select one or more notes first');
    const s = slot(chiave); if (!s.n) return no('No free slot: free one of the 30 slots');
    const musica = base.musica(), ce = (a) => vale(a.accordo, s.n) === valore, togli = l.every(ce);
    return esegui([...s.messaggi, ...l.flatMap((a) => scrivi(a, togli ? `eraseslot ${s.n}` : `setslot [${s.n} ${valore}]`))], l, musica);
  }
  function prova() {
    const l = base.scelta(), punto = base.punto(), misura = l[0]?.misura ?? punto?.misura; if (!misura) return no('Select a note in the bar first');
    const s = slot('prova'); if (!s.n) return no('No free slot: free one of the 30 slots');
    const tutti = (base.musica()[0] ?? []).flatMap((m) => m.accordi), primo = tutti.find((a) => a.misura === misura); if (!primo) return no('That bar is empty');
    const ci = tutti.filter((a) => (a.slot.get(s.n) ?? []).length), qui = ci.find((a) => a.misura === misura);
    // Le lettere si rimettono in fila: A, B, C… nell'ordine delle battute.
    const posti = (qui ? ci.filter((a) => a !== qui) : [...ci, primo]).sort((a, b) => a.misura - b.misura);
    const lettera = (i) => (i < 26 ? String.fromCharCode(65 + i) : lettera(Math.floor(i / 26) - 1) + lettera(i % 26));
    const m = [...s.messaggi, ...(qui ? scrivi(qui, `eraseslot ${s.n}`) : [])];
    posti.forEach((a, i) => m.push(...scrivi(a, `setslot [${s.n} "${lettera(i)}"]`)));
    return esegui(m, l);
  }
  // Le parole di una dinamica: i messaggi, per chi scrive la dinamica nello stesso annulla.
  function parole(a, prima, dopo) {
    const s = slot('parole');
    if (!prima && !dopo) return s.messaggi.length ? [] : scrivi(a, `eraseslot ${s.n}`);
    const pezzi = [prima && `[before "${prima}"]`, dopo && `[after "${dopo}"]`].filter(Boolean).join(' ');
    return [...s.messaggi, ...scrivi(a, `setslot [${s.n} ${pezzi}]`)];
  }
  function testo(sillabe) {
    const l = note(); if (!l.length) return no('Select the first note of the lyrics');
    const musica = base.musica(), m = [];
    const tutti = musica[l[0].voce - 1].flatMap((x) => x.accordi).filter((a) => !a.pausa), da = tutti.findIndex((a) => a.misura === l[0].misura && a.indice === l[0].indice);
    if (!sillabe.length) return esegui(l.flatMap((a) => scrivi(a, 'eraseslot 21')), l);
    sillabe.forEach((t, i) => { const a = tutti[da + i]; if (a) m.push(...scrivi(a, `setslot [21 "${t.replace(/["\\]/g, '')}"]`)); });
    return esegui(m, l);
  }

  const api = { posti, pedale: () => tratto('pedale', 'pedal'), cambio: () => segno('pedale', 2), arpeggio: () => segno('arpeggio', 1), prova, durata: () => tratto('durata', 'line'), parole, testo, numeri: () => numeri(testata()) };
  base.simboli = api;
  base.testoCantato = testo;   // lo chiama il popover Shift+L
  via.push(base.offri('testoCantato', testo), () => delete base.testoCantato);
  const ingombro = () => posti().filter((p) => p.y0 !== undefined && p.tipo !== 'arpeggio').map((p) => ({ voce: p.voce, x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, suo: p.tipo !== 'durata' }));
  base.spazio?.ingombri.add(ingombro);
  via.push(() => base.spazio?.ingombri.delete(ingombro), base.aggiungiDisegno((c, w) => disegna(c, w)), () => { delete base.simboli; });
  const b = barraDi(base);
  if (b) {
    const g = document.createElement('span'); g.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    for (const [t, titolo, f] of [['Ped.', 'Pedal from the first to the last selected note', api.pedale], ['Ped ∧', 'Pedal change', api.cambio], ['Arpeggio', 'Arpeggio on the selected chords', api.arpeggio], ['Tech line', 'Duration line from the technique to the last selected note', api.durata], ['Rehearsal', 'Rehearsal letter on this bar', api.prova]]) g.append(pulsante(t, titolo, () => { f(); }));
    b.append(g); via.push(() => g.remove());
  }
  return () => via.forEach((f) => f?.());
}

// ---- MusicXML: si aggiunge a ciò che bach ha scritto. «di» dà le voci del file con i loro accordi.
// Teste pronte di segni.js: nera, bianca, intera.
const TESTE_XML = { 'ornate x': Array(3).fill('noteheadXOrnate'), 'old diamond': ['noteheadDiamondBlackOld', 'noteheadDiamondHalfOld', 'noteheadDiamondWholeOld'] };
const vuotaDi = (nota) => { const t = nota.querySelector(':scope > type')?.textContent; return t === 'half' ? 1 : t === 'whole' || t === 'breve' ? 2 : 0; };
export const conTeste = (musica) => musica.some((v) => v.some((m) => m.accordi.some((a) => a.note.some((n) => TESTE_XML[testoDi(n.slot.get(23) ?? [])]))));

export function simboliXml(doc, str, musica, testata, aiuti) {
  const n = numeri(testata); if (!Object.values(n).some(Boolean) && !conTeste(musica)) return;
  const { segmenti, accordiXml, figlio, crea, prima } = aiuti;
  const direzione = (dove, lato, figli) => { const d = crea(doc, 'direction', null, { placement: lato }); for (const x of figli) { const dt = crea(doc, 'direction-type'); dt.append(x); d.append(dt); } dove.before(d); };
  const notazioni = (nota) => { let e = figlio(nota, 'notations'); if (!e) { e = crea(doc, 'notations'); prima(nota, e, ['lyric', 'play']); } return e; };
  for (const p of str) for (const voce of p.voci) (musica[voce.v] ?? []).forEach((m, j) => {
    const s = p.misure[j] && segmenti(p.misure[j])[voce.k]; if (!s) return;
    const scritte = accordiXml(s).filter((a) => !figlio(a[0], 'rest'));
    m.accordi.filter((a) => !a.pausa).forEach((a, i) => {
      const x = scritte[i]; if (!x) return;
      const vale = (k) => (n[k] ? Number([a.slot.get(n[k]) ?? []].flat(9)[0]) || 0 : 0);
      const ped = vale('pedale'); if (ped) direzione(x[0], 'below', [crea(doc, 'pedal', null, { type: ['start', 'change', 'stop'][ped - 1], line: 'yes' })]);
      const tl = vale('durata'); if (tl) direzione(x[0], 'above', [crea(doc, 'dashes', null, { type: tl === 1 ? 'start' : 'stop', number: 6 })]);
      a.note.forEach((nota, k) => {   // le teste pronte, con il nome del segno SMuFL
        const smufl = x[k] && TESTE_XML[testoDi(nota.slot.get(23) ?? [])]?.[vuotaDi(x[k])]; if (!smufl) return;
        figlio(x[k], 'notehead')?.remove(); prima(x[k], crea(doc, 'notehead', 'other', { smufl }), ['notehead-text', 'staff', 'beam', 'notations', 'lyric']);
      });
      if (vale('arpeggio')) for (const nota of x) notazioni(nota).append(crea(doc, 'arpeggiate'));
      const t = n.prova ? testoDi(a.slot.get(n.prova) ?? []) : ''; if (t && voce.v === 0) direzione(x[0], 'above', [crea(doc, 'rehearsal', t)]);
      const w = paroleDi(a, n.parole);
      // Prima e dopo la dinamica, nello stesso punto.
      const din = (() => { for (let e = x[0].previousElementSibling; e && e.tagName === 'direction'; e = e.previousElementSibling) if (e.querySelector('dynamics')) return e; return null; })();
      for (const [testo, davanti] of [[w.prima, true], [w.dopo, false]]) {
        if (!testo) continue;
        const dt = crea(doc, 'direction-type'); dt.append(crea(doc, 'words', testo, { 'font-style': 'italic' }));
        if (!din) direzione(x[0], 'below', [dt.firstElementChild]);
        else if (davanti) din.insertBefore(dt, din.firstElementChild);
        else { const dopo = [...din.children].filter((e) => e.tagName === 'direction-type').at(-1); dopo.after(dt); }
      }
    });
  });
}
