// tecniche.js — playing techniques con un simbolo, come in Dorico: un testo (slot 24) a cui il brano associa un segno.
// Il testo resta nello slot; sulla nota si vede il segno. Un testo non associato si vede come testo.
//
//   base.tecniche.elenco()          [{ nome, breve, font, codice, sotto }]; codice 0: si vede il testo
//   base.tecniche.salva(elenco, cambiati)   { ok, errore }; cambiati: Map dal nome vecchio al nuovo, per le note già scritte
//   base.tecniche.apri()            la finestra (tecniche-finestra.js)
//
// Le definizioni stanno nel brano, in «articulationinfo» di bach, accanto alle articolazioni: fullname è il testo dello
// slot, alias il testo breve per Shift+P, mainchar il segno; MARCA le distingue dalle articolazioni. bach le salva e le
// rilegge, ma non le annulla: qui il passo di annulla porta un numero (ponte/annulla.h) e l'elenco lo segue.
// bach non sa mostrare un segno al posto di un testo: finché il brano ne usa uno, «showannotations» è 0 e i testi dello
// slot 24 li disegna tutti la pagina.
//
// Come «Group Playing Techniques» di Dorico, due tecniche si legano con una linea a freccia: il dato è lo slot «linea
// tecnica» (int) sulla nota di partenza, e vuol dire «da qui fino alla tecnica seguente della stessa voce».
//   base.tecniche.unisci()   lega le tecniche delle note scelte; con una sola, alla seguente
//   base.tecniche.slega()    toglie tutta la linea che passa dalle note scelte
//
// Più tecniche sulla stessa nota stanno nello slot, separate da «|», e si impilano come in Dorico: il «tucking index»
// della definizione (nel brano: «playingtechnique.2») più è basso più il segno sta vicino al rigo.
// Con l'editor acceso un segno si sceglie con un clic, e frecce sinistra e destra (o il mouse) lo portano su un'altra nota.
import { leggiMusicaFermo } from './base.js';
import { segni as ammessi } from './filtro.js';
import { barraDi, pulsante } from './segni.js';
import { leggi, leggiFermo, scrivi } from '../script/llll.js';
import { CHIAVI, nomeAutomatico, spezza } from './mostrato.js';

const MARCA = 'playingtechnique', SLOT = '24', PASSO = 1400000000, LINEA = 'linea tecnica';
export const pila = (testo) => [...new Set(String(testo).split('|').map((x) => x.trim()).filter(Boolean))];
export const FONT = ['Bravura', 'November for bach'];
// bach scrive un testo com'è, fra virgolette, o con un ` davanti e una barra prima di ogni segno particolare.
export const testoDi = (p) => { const t = String(p ?? ''); return t[0] === '`' ? t.slice(1).replace(/\\(.)/g, '$1') : t[0] === '"' ? t.slice(1, -1).replace(/\\(["\\])/g, '$1') : t; };
const stringa = (t) => `"${t}"`;
const campo = (l, nome) => { const e = l.find((x) => Array.isArray(x) && x[0] === nome); return e?.length > 1 ? testoDi(e[1]) : ''; };
const nostra = (l) => Array.isArray(l) && new RegExp(`^${MARCA}(\\.\\d+)?$`).test(campo(l, 'xmlarticulations'));
const semplici = /^(G|F|Alto|Tenor|Soprano|Mezzo|Bass|Treble|Perc|G8|G15|F8|F15|8G|15G|8F|15F)$/i;

const daBach = (l) => ({ nome: campo(l, 'fullname'), breve: campo(l, 'alias'), font: campo(l, 'font'), codice: Number(campo(l, 'mainchar')) || 0, sotto: campo(l, 'position') === 'belownote', ...(Number(campo(l, 'xmlarticulations').split('.')[1]) ? { ordine: Number(campo(l, 'xmlarticulations').split('.')[1]) } : {}) });
export const perBach = (t) => `[ [ fullname ${stringa(t.nome)} ] [ shortname ${stringa(t.nome)} ] ${t.breve ? `[ alias ${stringa(t.breve)} ] ` : ''}[ font ${stringa(t.font)} ] [ basept 24 ] [ mainchar ${t.codice} ] [ options outsidestaff ] [ position ${t.sotto ? 'belownote' : 'abovenote'} ] [ xmlarticulations ${MARCA}${t.ordine ? `.${t.ordine}` : ''} ] ]`;

// Che cosa non va in un elenco: { indice, errore } o null.
export function controlla(elenco) {
  const visti = new Map(), uguale = (s) => s.trim().toLowerCase();
  for (const [indice, t] of elenco.entries()) {
    const no = (errore) => ({ indice, errore });
    if (!t.nome.trim()) return no('Give the technique a name: it is the text kept in the slot');
    if (t.nome.includes('|')) return no('A name cannot contain |: it separates stacked techniques');
    if (/\|/.test(t.nome)) return no('A name cannot contain |: it separates stacked techniques');
    if (/["\\]/.test(t.nome + t.breve)) return no('Quotes and backslashes cannot be used here');
    if (![t.nome, t.breve].every((s) => [...s].reduce((d, c) => (d < 0 ? d : d + (c === '[' ? 1 : c === ']' ? -1 : 0)), 0) === 0)) return no('A square bracket is open and never closed');
    if (t.nome.length > 80 || t.breve.length > 80) return no('Too long: at most 80 characters');
    if (ammessi.has(uguale(t.nome))) return no(`“${t.nome.trim()}” is already the name of an articulation in bach`);
    if (t.simbolo && !t.codice) return no('Choose a symbol, or show the technique as text');
    for (const s of new Set([t.nome, t.breve].map(uguale).filter(Boolean))) {
      if (/^(none|-)$/.test(s)) return no(`“${s}” is what removes a technique: use another text`);
      if (visti.has(s)) return no(`“${s}” is used by two techniques`);
      visti.set(s, indice);
    }
  }
  return null;
}

export function creaTecniche(base) {
  const { motore, oggetto } = base, via = [];
  const testata = () => motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '';
  const informazioni = (t = testata()) => (t.includes(MARCA) || t.includes('articulationinfo') ? leggi(t).find((e) => Array.isArray(e) && e[0] === 'articulationinfo') ?? leggi(t)[0]?.find?.((e) => Array.isArray(e) && e[0] === 'articulationinfo') : null)?.slice(1) ?? [];
  const elenco = (t) => informazioni(t).filter(nostra).map(daBach);
  // Un «articulationinfo» senza nulla per bach non è un cambiamento: con [ ] si svuota.
  const messaggio = (lista) => `score [ articulationinfo ${[...informazioni().filter((l) => !nostra(l)).map((l) => `[ ${scrivi(l)} ]`), ...lista.map(perBach)].join(' ') || '[ ]'} ]`;
  function manda(lista) {   // senza un passo di annulla
    motore.invia(oggetto, 0, 'inhibitundo 1');
    try { motore.invia(oggetto, 0, messaggio(lista)); motore.avanza(0); } finally { motore.invia(oggetto, 0, 'inhibitundo 0'); }
  }

  // ---- Salvare: un solo passo di annulla, anche per le note che portano un nome cambiato.
  const storia = new Map(); let numero = PASSO;
  function salva(nuovo, cambiati = new Map()) {
    const lista = nuovo.map((t) => ({ ...t, nome: t.nome.trim(), breve: t.breve.trim() })), male = controlla(lista); if (male) return { ok: false, ...male };
    const prima = elenco(), scelti = base.scelta(), messaggi = [messaggio(lista)];
    // bach non dice se scarta un nome (un numero intero, le parentesi) o le definizioni oltre il suo limite: si prova senza passo di annulla.
    manda(lista); const tenute = new Set(elenco().map((t) => t.nome)), persa = lista.findIndex((t) => !tenute.has(t.nome)); manda(prima);
    if (persa >= 0) return { ok: false, indice: persa, errore: tenute.size && persa >= tenute.size ? `Too many techniques: bach keeps only ${tenute.size} in a score` : `bach cannot keep the name “${lista[persa].nome}”: use letters too, and no parentheses` };
    base.musica().forEach((voce, v) => voce.forEach((m, b) => m.accordi.forEach((a, i) => a.note.forEach((n, k) => {
      const prima = pila(testoSlot(n)), poi = prima.map((t) => cambiati.get(t)?.trim() ?? t); if (poi.join('|') !== prima.join('|')) messaggi.push('unsel all', `sel note ${v + 1} ${b + 1} ${i + 1} ${k + 1}`, `setslot [${SLOT} ${stringa(poi.join('|'))}]`);
    }))));
    const r = base.azione(messaggi, { muto: true }); if (!r.ok) return r;
    if (!lista.length) manda(lista);
    if (messaggi.length > 1) base.scegli(scelti);
    if (motore.segnaPasso(oggetto, ++numero)) storia.set(numero, { prima, dopo: lista, fatto: true });
    base.ridisegna(); return r;
  }
  // Dopo un annulla o un ripeti l'elenco torna quello di quel passo. bach qui non deve contare un passo in più.
  via.push(base.su('azione', ([m]) => {
    if (m !== 'undo' && m !== 'redo') return;
    const p = storia.get(motore.segno(oggetto, m === 'undo')); if (!p || p.fatto === (m === 'redo')) return;
    p.fatto = m === 'redo'; manda(p.fatto ? p.dopo : p.prima); base.ridisegna();
  }));

  // ---- La linea fra due tecniche
  const slotInfo = (t = testata()) => (leggi(t).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, testoDi(v.join(' '))])) }));
  const slotLinea = (t) => slotInfo(t).find((x) => x.name === LINEA && x.type === 'int')?.n ?? 0;
  const conTecnica = (voce) => stato().note.filter((n) => n.voce === voce && n.testi.length);
  // Le file di tecniche legate di una voce: ognuna un elenco di note.
  const file = (voce) => conTecnica(voce).reduce((l, n) => { if (l.at(-1)?.at(-1)?.linea) l.at(-1).push(n); else l.push([n]); return l; }, []).filter((f) => f.length > 1);
  const scelte = () => { const l = [...base.scelta(), ...segniScelti()]; return stato().note.filter((n) => l.some((a) => uguale(a, n))); };
  function daUnire() {
    const coppie = [];
    for (const [voce, suoi] of Map.groupBy(scelte().filter((n) => n.testi.length), (n) => n.voce)) {
      const tutte = conTecnica(voce), da = tutte.findIndex((n) => uguale(n, suoi[0])), a = suoi.length > 1 ? tutte.findIndex((n) => uguale(n, suoi.at(-1))) : da + 1;
      for (let i = da; i < a && tutte[i + 1]; i++) if (!tutte[i].linea) coppie.push(tutte[i]);
    }
    return coppie;
  }
  const daSlegare = () => { const l = scelte(); return [...new Set(l.map((n) => n.voce))].flatMap(file).filter((f) => f.some((n) => l.some((m) => uguale(m, n)))).flatMap((f) => f.slice(0, -1)); };
  function lega(note, si) {
    if (!note.length) { const errore = si ? 'Select two notes with a playing technique' : 'No line on these playing techniques'; base.avvisa(errore); return { ok: false, errore }; }
    let n = slotLinea(); const messaggi = [];
    if (!n) {
      const tipi = new Map(slotInfo().map((x) => [x.n, x.type])); for (let k = 30; k > 0 && !n; k--) if ((tipi.get(k) ?? 'none') === 'none') n = k;
      if (!n) { base.avvisa('No free slot: free one of the 30 slots'); return { ok: false, errore: 'no free slot' }; }
      messaggi.push(`score [slotinfo [${n} [name "${LINEA}"] [type int] [range 0 1]]]`);
    }
    const scelti = base.scelta(); for (const x of note) messaggi.push('unsel all', `sel chord ${x.voce} ${x.misura} ${x.indice}`, si ? `setslot [${n} 1]` : `eraseslot ${n}`);
    const r = base.azione([...messaggi, 'unsel all']); if (r.ok) { base.scegli(scelti); fresco = false; base.ridisegna(); } return r;
  }

  // ---- Che cosa c'è da disegnare: [{ id, voce, misura, testo, tecnica }]
  const testoSlot = (n) => { const s = n.llll.find((e) => Array.isArray(e) && e[0] === 'slots')?.find((e) => Array.isArray(e) && e[0] === SLOT); return s ? s.slice(1).flat(9).map(testoDi).join(' ') : ''; };
  let letto = { chiave: null, scritte: [], serve: false }, fresco = false; via.push(motore.su('cambio', (o) => { if (o === oggetto) fresco = false; }));
  function stato() {
    if (fresco) return letto; fresco = true;
    const t = testata();
    // Letto così com'è, senza passare da base.musica(): quella fa ridisegnare.
    const corpo = (motore.chiedi(oggetto, 'dump body') ?? []).map(([, x]) => x).join(' '), chiave = t + corpo + base.acceso + (motore.accordi(oggetto, 0)[0]?.id ?? ''); if (chiave === letto.chiave) return letto;
    if (!t.includes(MARCA) && !/\[ ?24 /.test(corpo)) return letto = { chiave, scritte: [], note: [], serve: false };
    const lista = new Map(elenco(t).map((x) => [x.nome, x])), scritte = [], ids = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce);
    const note = []; let impilate = false; const linea = slotLinea(t);
    const legata = (nota) => !!linea && !!nota.llll.find((e) => Array.isArray(e) && e[0] === 'slots')?.some((e) => Array.isArray(e) && Number(e[0]) === linea && Number(e[1]) === 1);   // note: tutti gli accordi, dove un segno può andare
    leggiMusicaFermo(corpo).forEach((voce, v) => {
      const suoi = ids.get(v + 1) ?? []; let i = 0;
      voce.forEach((m, b) => m.accordi.forEach((a, k) => {
        if (a.pausa) return; const n = { id: suoi[i++]?.id, voce: v + 1, misura: b + 1, indice: k + 1, testi: pila(a.note.map(testoSlot).join('|')), linea: a.note.some(legata), posizione: a.posizione, durata: a.durata, nomi: a.note.map((q) => q.nome) };
        note.push(n); impilate ||= n.testi.length > 1;
        const ordine = (x) => lista.get(x)?.ordine ?? 0;
        for (const testo of [...n.testi].sort((p, q) => ordine(p) - ordine(q))) scritte.push({ ...n, testo, tecnica: lista.get(testo) ?? null });
      }));
    });
    // bach non sa impilare, e non dice dove scrive un testo: con l'editor acceso, per poterli prendere, li scrive la pagina.
    return letto = { chiave, scritte, note, serve: scritte.length > 0 && (base.acceso || impilate || scritte.some((s) => s.linea || (s.tecnica && (s.tecnica.codice || s.tecnica.sotto)))) };
  }
  // «showannotations» si spegne solo per il tempo in cui serve; se il brano si riapre già così, è stato qui.
  let mio = false, attesa = 0;
  function testiDiBach(si) {
    const acceso = motore.leggi(oggetto, 'showannotations') !== '0'; if (!si) mio = true;
    if (acceso === si || (si && !mio)) return; if (si) mio = false;
    attesa ||= setTimeout(() => { attesa = 0; motore.cambia(oggetto, 'showannotations', si ? '1' : '0'); base.riquadro.chiedi(); });
  }

  // ---- Disegno
  let caselle = [], fatte = 0, scelta = null, altre = [], tirata = null;   // scelta: { voce, misura, indice, testo }; altre: i segni aggiunti con Cmd o Shift
  const segniScelti = () => (scelta ? [scelta, ...altre] : []);
  const fra = (l, s) => l.some((x) => uguale(x, s) && x.testo === s.testo);
  const uguale = (a, b) => !!a && !!b && a.voce === b.voce && a.misura === b.misura && a.indice === b.indice;
  const casella = (x, y) => (base.acceso ? caselle.findLast((k) => x >= k.x0 - 2 && x <= k.x1 + 2 && y >= k.y0 - 2 && y <= k.y1 + 2) ?? null : null);
  const scegli = (s) => { if (!s && !scelta) return; altre = []; scelta = s && { voce: s.voce, misura: s.misura, indice: s.indice, testo: s.testo }; base.riquadro.livello.chiedi(); };
  const delSuoRigo = (s) => stato().note.filter((n) => n.voce === s.voce);
  const scriviPila = (n, testi) => ['unsel all', `sel chord ${n.voce} ${n.misura} ${n.indice}`, testi.length ? `setslot [${SLOT} ${stringa(testi.join('|'))}]` : `eraseslot ${SLOT}`];
  // Porta il segno scelto su un'altra nota della voce (meta), o lo toglie (null). Un solo annulla.
  function porta(meta) {
    const l = stato().note, ora = l.find((n) => uguale(n, scelta)), testo = scelta?.testo; if (!ora?.testi.includes(testo) || uguale(ora, meta)) return false;
    const scelti = base.scelta(), messaggi = scriviPila(ora, ora.testi.filter((t) => t !== testo));
    if (meta) messaggi.push(...scriviPila(meta, pila([...meta.testi, testo].join('|'))));
    // La freccia segue il segno: se la nota resta senza tecniche, nella sua fila il posto passa a quella d'arrivo.
    const n = slotLinea(), fila = ora.testi.length === 1 && n ? file(ora.voce).find((f) => f.some((x) => uguale(x, ora))) : null;
    if (fila) {
      const posto = (x) => l.findIndex((y) => uguale(y, x));
      const nuova = [...new Set([...fila.filter((x) => !uguale(x, ora)).map(posto), ...(meta ? [posto(meta)] : [])])].sort((a, b) => a - b).map((i) => l[i]);
      for (const x of [...fila, ...(meta ? [meta] : [])]) messaggi.push('unsel all', `sel chord ${x.voce} ${x.misura} ${x.indice}`, `eraseslot ${n}`);
      for (const x of nuova.slice(0, -1)) messaggi.push('unsel all', `sel chord ${x.voce} ${x.misura} ${x.indice}`, `setslot [${n} 1]`);
    }
    const r = base.azione([...messaggi, 'unsel all']); if (!r.ok) return false;
    base.scegli(scelti); fresco = false; scegli(meta && { ...meta, testo }); return true;
  }
  const gesti = {
    giu(x, y, e) {
      if (e.button || e.altKey || e.ctrlKey) return false;
      const k = casella(x, y); if (!k) { if (!e.shiftKey && !e.metaKey) scegli(null); return false; }
      // Come in Dorico, Cmd (o Shift) e clic aggiunge un segno a quelli scelti, o lo toglie: poi il tasto destro li lega.
      if ((e.shiftKey || e.metaKey) && scelta) {
        const tutte = segniScelti(), ora = fra(tutte, k.s) ? tutte.filter((s) => !fra([s], k.s)) : [...tutte, { voce: k.s.voce, misura: k.s.misura, indice: k.s.indice, testo: k.s.testo }];
        [scelta = null, ...altre] = ora; base.riquadro.livello.chiedi(); return true;
      }
      motore.invia(oggetto, 0, 'unsel all'); motore.avanza(0); scegli(k.s); tirata = { x, mossa: false, meta: null, mete: null }; return true;
    },
    trascina(x) {
      if (!tirata) return; tirata.mossa ||= Math.abs(x - tirata.x) > 4; if (!tirata.mossa) return;
      tirata.mete ??= delSuoRigo(scelta).map((n) => ({ n, x: motore.posizioni(oggetto, n.id, n.id).accordi.find((a) => a.id === n.id)?.note[0]?.[0] })).filter((m) => Number.isFinite(m.x));
      tirata.meta = tirata.mete.reduce((a, b) => (!a || Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), null); base.riquadro.livello.chiedi();
    },
    su(x, y, e) { const t = tirata; tirata = null; if (t?.meta && e.type !== 'pointercancel') porta(t.meta.n); base.riquadro.livello.chiedi(); },
    muove: (x, y) => (casella(x, y) ? 'grab' : false),
    prima(e) {
      if (!scelta || !base.acceso || /^(Shift|Alt|Control|Meta)/.test(e.key)) return false;
      if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !/^(ArrowLeft|ArrowRight|Backspace|Delete|Escape)$/.test(e.key)) { scegli(null); return false; }
      e.stopImmediatePropagation();
      if (e.key === 'Escape') scegli(null); else if (/^Arrow/.test(e.key)) { const l = delSuoRigo(scelta), i = l.findIndex((n) => uguale(n, scelta)), meta = l[i + (e.key === 'ArrowLeft' ? -1 : 1)]; if (meta) porta(meta); } else porta(null);
      return true;
    },
  };
  // Il posto che serve sopra il rigo, per spazio.js: senza, «rit.» e il metronomo finivano sopra le tecniche. Una stima dalla
  // nota e dal rigo, non il posto vero: quello lo cerca il disegno dopo, e i due si inseguirebbero.
  const ingombro = () => {
    const { note, scritte, serve } = stato(); if (!serve || !base.acceso) return [];
    const righi = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1), l = [];
    const sopra = new Set(scritte.filter((s) => !s.tecnica?.sotto).map((s) => s.id)), chiavi = (motore.leggi(oggetto, 'clefs') ?? '').split(/\s+/);
    for (const n of note) {
      if (!sopra.has(n.id)) continue;
      const rigo = righi[n.voce - 1]?.[n.misura - 1]?.[1]?.map(Number), x = base.posto(n)?.x; if (!rigo || !Number.isFinite(x)) continue;
      // L'altezza sul rigo si ricava dal nome: bach dà le posizioni solo delle note che si vedono, e «rit.» vale per tutto il brano.
      const sp = (rigo[1] - rigo[0]) / 4, gradi = Math.max(...n.nomi.map((q) => spezza(/^-?[\d.]/.test(q) ? nomeAutomatico(Number(q)) : q).grado)) - (CHIAVI[chiavi[n.voce - 1]] ?? CHIAVI.G).basso;
      const testa = rigo[1] - gradi * sp / 2, cima = Math.min(rigo[0], testa - (gradi < 4 && n.durata[0] < n.durata[1] ? 3.5 : .5) * sp);
      l.push({ voce: n.voce, n, x0: x - sp, x1: x + Math.max(3, ...n.testi.map((q) => q.length)) * sp, y1: cima, y0: cima - (1 + 2.2 * n.testi.length) * sp });
    }
    // Quelle unite dalla freccia stanno su una riga sola, la più alta, e la linea occupa il posto fra l'una e l'altra.
    for (const voce of new Set(l.map((b) => b.voce))) for (const f of file(voce)) {
      const suoi = f.map((n) => l.find((b) => uguale(b.n, n))).filter(Boolean); if (suoi.length < 2) continue;
      const y0 = Math.min(...suoi.map((b) => b.y0)); suoi.forEach((b, i) => { b.y0 = y0; if (suoi[i + 1]) b.x1 = suoi[i + 1].x0; });
    }
    return l;
  };
  base.spazio?.ingombri.add(ingombro); via.push(() => base.spazio?.ingombri.delete(ingombro));
  // Quanto è lontana dal rigo ogni fila di tecniche legate. Mentre si scorre se ne vede ora un pezzo ora un altro: con l'altezza
  // ricordata non sale e non scende; si allontana solo se compare un ostacolo nuovo.
  let ricordi = new Map(), ricordo = '';
  function disegna(c, w, h) {
    caselle = []; fatte = 0;
    const { scritte, serve } = stato(); testiDiBach(!serve); if (!serve) return;
    if (motore.leggi(oggetto, 'showannotations') !== '0') return;   // si ridisegna subito, senza i testi di bach
    const righi = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? ''), chiavi = (motore.leggi(oggetto, 'clefs') ?? '').split(/\s+/), linee = (motore.leggi(oggetto, 'stafflines') ?? '5').split(/\s+/).map(Number);
    const colore = (motore.leggi(oggetto, 'annotationcolor') ?? '').split(' ').map(Number), punti = Number(motore.leggi(oggetto, 'annotationfontsize')) || 10, carattere = (motore.leggi(oggetto, 'annotationsfont') ?? 'Arial').replace(/"/g, '');
    const d = c.getTransform().a, ostacoli = { immagine: null, presi: [] }, posati = []; let bordo = null;
    const ora = `${motore.brano(oggetto)} ${motore.leggi(oggetto, 'zoom')} ${motore.leggi(oggetto, 'vzoom')}`; const premuto = base.riquadro.livello.premuto; if (ora !== ricordo && !premuto) { ricordo = ora; ricordi = new Map(); }
    // Le tecniche unite da una linea che passa in vista servono tutte e due, anche se una è fuori.
    const unite = new Map(), chi = (n) => `${n.voce} ${n.misura} ${n.indice}`, batt = (n) => righi[n.voce]?.[n.misura - 1]?.[0]?.map(Number);
    const numeri = new Map(scritte.map((s) => [chi(s), s.id]));
    for (const voce of new Set(scritte.map((s) => s.voce))) for (const f of file(voce)) for (let i = 0; i + 1 < f.length; i++) { const p = batt(f[i]), q = batt(f[i + 1]); if (p && q && p[0] < w && q[1] > 0) { const t = [numeri.get(chi(f[i])), numeri.get(chi(f[i + 1]))]; for (const n of [f[i], f[i + 1]]) unite.set(chi(n), t); } }
    c.save(); c.fillStyle = colore.length >= 3 && colore.every(Number.isFinite) ? `rgba(${colore.slice(0, 3).map((x) => Math.round(x * 255))},${colore[3] ?? 1})` : '#000'; c.textBaseline = 'alphabetic';
    c.strokeStyle = `rgb(${(motore.leggi(oggetto, 'bgcolor') ?? '1 1 1').split(' ').slice(0, 3).map((x) => Math.round(Number(x) * 255))})`; c.lineJoin = 'round';   // un bordo chiaro stacca il segno dal righello
    for (const s of scritte) {
      const primo = uguale(s, scelta) && s.testo === scelta.testo, mio = fra(segniScelti(), s), dove = primo && tirata?.meta ? { ...s, ...tirata.meta.n } : s;
      const rigo = righi[dove.voce]?.[dove.misura - 1]; if (!rigo || !unite.has(chi(dove)) && (Number(rigo[0][1]) < 0 || Number(rigo[0][0]) > w)) continue;
      let pos = motore.posizioni(oggetto, dove.id, dove.id), p = pos.accordi.find((a) => a.id === dove.id);
      if (!p && unite.has(chi(dove))) { pos = motore.posizioni(oggetto, ...unite.get(chi(dove))); p = pos.accordi.find((a) => a.id === dove.id); }   // bach non dice dov'è una nota lontana, ma sì se il tratto chiesto passa in vista
      if (!p?.note.length) continue;
      const [y0, y1] = rigo[1].map(Number), n = linee[s.voce - 1] ?? linee[0] ?? 5, testa = p.note[0][2];
      const sp = semplici.test(chiavi[s.voce - 1] ?? 'G') && n > 1 ? (y1 - y0) / (n - 1) : testa / 1.25, X = p.note[0][0];
      if (bordo === null) { bordo = pos.sinistra; c.beginPath(); c.rect(bordo - 2, 0, w, h); c.clip(); }
      const { codice = 0, font, sotto = false } = s.tecnica ?? {}, segno = codice ? String.fromCodePoint(codice) : s.testo;
      c.font = codice ? `${4 * sp}px "${font}"` : `${punti * sp / 6}px ${carattere}`;
      const q = c.measureText(segno), su = q.actualBoundingBoxAscent, giu = q.actualBoundingBoxDescent, sx = q.actualBoundingBoxLeft, dx = q.actualBoundingBoxRight;
      const x = codice ? X - (dx - sx) / 2 : X - testa / 2 - sp / 4, spazio = codice ? .5 * sp : .05 * sp;
      const fuori = X < bordo - 2 || X > w; if (fuori && !unite.has(chi(dove)) && (x + dx < bordo || X > w)) continue;
      ostacoli.immagine ??= pixel(base.riquadro.tela, c.canvas);
      // Una nota senza gambo per bach è alta come se l'avesse: valgono le teste. Non si va mai oltre il rigo vicino.
      const teste = p.note.map((t) => t[1]), su0 = p.gambo ? p.alto : Math.min(...teste) - sp / 2, giu0 = p.gambo ? p.basso : Math.max(...teste) + sp / 2;
      const altri = righi.slice(1).map((v) => v[dove.misura - 1]?.[1]?.map(Number)).filter(Boolean), fine = sotto ? Math.min(h, ...altri.map((r) => r[0]).filter((q) => q > y1)) : Math.max(0, ...altri.map((r) => r[1]).filter((q) => q < y0));
      const da = sotto ? Math.max(y1, giu0) + spazio : Math.min(y0, su0) - spazio, mia = `${chi(dove)} ${segno}`;
      const cerca = () => {
        // Col pulsante giù il rettangolo di selezione di bach sta sulla tela: la scritta resta dov'era, senza scansarlo.
        const era = premuto ? ricordi.get(mia) : undefined;
        if (era !== undefined) { const y = sotto ? Math.max(da + su, y0 + era) : Math.min(da - giu, y0 + era); ostacoli.presi.push({ x0: x - sx, x1: x + dx, y0: y - su, y1: y + giu }); return y; }
        const y = posto({ x: x - sx, largo: sx + dx, alto: su + giu, spazio, sotto, da, fine, d }, ostacoli) + su; if (!tirata && !premuto) ricordi.set(mia, y - y0); return y;
      };
      posati.push({ s, segno, x, y: null, cerca, sp, su, giu, sx, dx, mio, carattere: c.font, nota: dove, y0, y1, spazio });
    }
    // Le tecniche legate stanno sulla stessa riga, come in Dorico, con la freccia fra l'una e l'altra.
    const primo = (n) => posati.find((q) => uguale(q.nota, n)), tratti = [];
    for (const voce of new Set(posati.map((q) => q.nota.voce))) for (const f of file(voce)) {
      const l = f.map(primo).filter(Boolean); if (l.length < 2) continue;
      const sotto = !!l[0].s.tecnica?.sotto, verso = sotto ? 1 : -1, { sp, y0, y1 } = l[0], fuori = sotto ? Math.max : Math.min;
      // Si parte dalle note di tutta la fila, anche fuori vista (da quelle visibili soltanto l'altezza cambierebbe scorrendo): le scritte
      // fuori dalla propria nota, la linea fuori da quelle che attraversa.
      const suoi = f.map((n) => numeri.get(chi(n))), note = motore.posizioni(oggetto, suoi[0], suoi.at(-1)).accordi.filter((a) => a.note.length), orlo = (a) => { const t = a.note.map((q) => q[1]), punta = a.gambo && Number.isFinite(a.punta) ? [a.punta] : []; return sotto ? Math.max(...t.map((q) => q + sp / 2), ...punta) : Math.min(...t.map((q) => q - sp / 2), ...punta); };
      const giuMax = Math.max(...l.map((q) => q.giu)), suMax = Math.max(...l.map((q) => q.su)), spazio = Math.max(...l.map((q) => q.spazio)), mie = new Set(suoi); let y = sotto ? y1 + spazio + suMax : y0 - spazio - giuMax;
      for (const a of note) y = fuori(y, mie.has(a.id) ? orlo(a) + verso * spazio + (sotto ? suMax : -giuMax) : orlo(a) + (sotto ? 1.1 : 0) * sp);
      const nome = f.map(chi).join() + l.map((q) => q.segno).join(), era = tirata ? undefined : ricordi.get(nome); if (era !== undefined) y = fuori(y, y0 + era);
      // La fila non passa sopra numeri di misura, note o altri segni: se serve, tutta si allontana.
      // In alto a sinistra bach scrive che cosa è selezionato («4 Selected Items»): è una scritta passeggera, la fila non la scansa.
      const vuoto = (a, b, da, fino) => { a = Math.max(bordo, da < 18 ? 220 : 0, a); b = Math.min(w, b); if (b <= a) return true; for (let q = Math.floor(da * d); q <= Math.ceil(fino * d); q++) if (!rigaVuota(ostacoli.immagine, Math.floor(a * d), Math.ceil(b * d), q)) return false; return !ostacoli.presi.some((r) => r.x0 < b && r.x1 > a && r.y0 < fino && r.y1 > da); };
      const libera = () => vuoto(l[0].x + l[0].dx, l.at(-1).x - l.at(-1).sx, y - .96 * sp, y - .16 * sp) && l.every((q) => vuoto(q.x - q.sx, q.x + q.dx, y - q.su, y + q.giu));
      // Con note altissime (o bassissime) la fila uscirebbe dal riquadro e non si vedrebbe più: si ferma al bordo, anche se lì tocca qualcosa.
      const limite = sotto ? h - giuMax : suMax, dentro = (v) => (sotto ? v <= limite : v >= limite); if (!dentro(y)) y = limite;
      const prima = y; let passi = 0; const tanti = premuto && era !== undefined ? 0 : 8 * sp * d;   // col pulsante giù si tiene l'altezza di prima: il rettangolo di selezione non è un ostacolo
      while (tanti && !libera() && passi < tanti && dentro(y + verso / d)) { y += verso / d; passi++; } if (tanti && !libera() && dentro(y + verso / d)) y = prima;   // fermata al bordo resta lì: se no salta avanti e indietro a ogni selezione
      if (!tirata && !premuto) ricordi.set(nome, y - y0);
      for (const q of l) { q.y = y; ostacoli.presi.push({ x0: q.x - q.sx, x1: q.x + q.dx, y0: y - q.su, y1: y + q.giu }); }
      for (let i = 0; i + 1 < l.length; i++) tratti.push([l[i], l[i + 1]]);
    }
    for (const q of posati) q.y ??= q.cerca();
    for (const { s, segno, x, y, sp, su, giu, sx, dx, mio, carattere: font } of posati) {
      if (x + dx < bordo || x - sx > w) continue;
      c.font = font; c.lineWidth = .4 * sp; c.strokeText(segno, x, y);
      c.save(); if (mio && !base.perImmagine) c.fillStyle = '#b020c0'; c.fillText(segno, x, y); c.restore();
      caselle.push({ x0: x - sx, x1: x + dx, y0: y - su, y1: y + giu, base: y, s });
    }
    for (const [a, b] of tratti) {
      const x0 = a.x + a.dx + .5 * a.sp, x1 = b.x - b.sx - .5 * b.sp, y = a.y - .35 * a.sp * 1.6, p = a.sp;
      if (x1 - x0 < p) continue;
      c.save(); c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1, .13 * p); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1 - .8 * p, y); c.stroke();
      c.beginPath(); c.moveTo(x1, y); c.lineTo(x1 - 1.1 * p, y - .4 * p); c.lineTo(x1 - 1.1 * p, y + .4 * p); c.fill(); c.restore();
    }
    fatte = tratti.length;
    c.restore();
  }
  if (base.riquadro) via.push(base.riquadro.livello.aggiungi({ disegna, ...gesti }), base.su('acceso', () => { fresco = false; base.riquadro.livello.chiedi(); }), () => { clearTimeout(attesa); if (mio) motore.cambia(oggetto, 'showannotations', '1'); });
  return { elenco, salva, stato, testoSlot, unisci: () => lega(daUnire(), true), slega: () => lega(daSlegare(), false), daUnire, daSlegare, sotto: casella, linee: () => fatte, caselle: () => caselle, scelta: () => scelta, segniScelti, chiudi() { via.forEach((f) => f()); } };
}

// ---- Dove c'è posto: si parte dalla nota e ci si allontana finché nel disegno di bach non c'è nulla (articolazioni,
// dinamiche, note di altre voci) e nessuna scritta già messa. Restituisce il bordo in alto.
// Si legge da una copia: leggere spesso dalla tela rallenterebbe il disegno di bach.
const copia = globalThis.document?.createElement('canvas');
export function pixel(tela, sopra) {   // bach, e sopra ciò che le altre parti hanno già scritto (ottave, linee…)
  const { width: w, height: h } = tela; copia.width = w; copia.height = h;
  const c = copia.getContext('2d', { willReadFrequently: true }); c.drawImage(tela, 0, 0); if (sopra !== tela) c.drawImage(sopra, 0, 0, w, h);
  // I punti si leggono a riquadri, solo dove serve: quelli di una tela intera sono decine di milioni di numeri.
  const letti = new Map(), dati = (x, y) => { const k = y * 1e4 + x; let r = letti.get(k); if (!r) letti.set(k, r = c.getImageData(x * LATO, y * LATO, LATO, LATO).data); return r; };
  return { dati, w, h, su: tela.su ?? 0 };
}
const LATO = 128;
export function posto({ x, largo, alto, spazio, sotto, da, fine, d }, { immagine, presi }) {
  const verso = sotto ? 1 : -1, inizio = sotto ? da : da - alto, passo = 1 / d, x0 = x - spazio / 2, x1 = x + largo + spazio / 2;
  const tiene = (y) => !presi.some((r) => r.x0 < x1 && r.x1 > x0 && r.y0 < y + alto + spazio / 2 && r.y1 > y - spazio / 2);
  const vuota = new Map(), riga = (q) => { if (!vuota.has(q)) vuota.set(q, rigaVuota(immagine, Math.floor(x0 * d), Math.ceil(x1 * d), q)); return vuota.get(q); };
  const libero = (y) => { for (let q = Math.floor(y * d); q <= Math.ceil((y + alto) * d); q++) if (!riga(q)) return false; return tiene(y); };
  const dentro = (y) => (sotto ? y + alto <= fine : y >= fine);
  let y = inizio; while (dentro(y) && !libero(y)) y += verso * passo;
  if (!dentro(y)) y = Math.max(0, Math.min(inizio, (immagine.h + (immagine.su ?? 0)) / d - alto));   // non c'è posto: vicino alla sua nota
  presi.push({ x0: x, x1: x + largo, y0: y, y1: y + alto }); return y;
}
// Il righello dell'editor (azzurro) non conta: anche i testi di bach ci passano sopra.
function rigaVuota({ dati, w, h, su = 0 }, x0, x1, y) {
  y -= su;
  if (y < 0 || y >= h) return true;
  const q = Math.floor(y / LATO), riga = (y - q * LATO) * LATO;
  for (let x = Math.max(0, x0), fine = Math.min(w, x1); x < fine;) {
    const p = Math.floor(x / LATO), t = dati(p, q), qui = Math.min(fine, (p + 1) * LATO);
    for (let i = (riga + x - p * LATO) * 4; x < qui; x++, i += 4) {
      const r = t[i], g = t[i + 1], b = t[i + 2]; if (t[i + 3] > 40 && r + g + b < 600 && !(b > r + 40 && g > r)) return false;
    }
  }
  return true;
}

export function attacca(base) {
  const t = creaTecniche(base), b = barraDi(base), via = [() => t.chiudi()];
  t.apri = async () => { const { apriFinestra } = await import('./tecniche-finestra.js'); return apriFinestra(base, t); };
  base.tecniche = t; via.push(() => { delete base.tecniche; });
  if (b) { const p = pulsante('Techniques…', 'Edit playing techniques: a text and its symbol', () => { t.apri(); }); b.append(p); via.push(() => p.remove()); }
  return () => via.forEach((f) => f());
}
