// motore.js — bach nel browser. avvia() carica il WebAssembly, i font e le
// immagini, e dà un oggetto con gli stessi comandi di ponte/ponte.h.
import crea from './motore-wasm.mjs';
import { Schermo } from './schermo.js';
import { leggiFermo } from './script/llll.js';

const FONT = { 'November for bach': 'font/November%20for%20bach.otf', 'Bravura': 'font/Bravura.woff2' };

export async function avvia({ base = new URL('.', import.meta.url).href } = {}) {
  const ascolta = { uscita: new Set(), console: new Set(), cambio: new Set(), richiesta: new Set() };
  // Questi attributi cambiano solo come bach scrive le risposte: base.js li cambia per il tempo di una lettura.
  const LETTURA = ['outputpitchesgathered', 'playoutfullpath', 'playtiedelementsseparately'];
  // Questi cambiano come il brano si vede, e al più la sua intestazione: non le note.
  const ASPETTO = ['zoom', 'vzoom', 'voicespacing', 'showannotations', 'additionalstartpad'];
  let detto = Object.assign(() => {}, { aspetto: () => {} });   // bach avvisa di un cambiamento, non solo di un disegno da rifare (0)
  const chiama = nome => (...a) => { if (nome === 'cambio' && a[1] !== 0 && !LETTURA.includes(a[2]) ) (a[1] === 2 && ASPETTO.includes(a[2]) ? detto.aspetto : detto)(a[0]); for (const f of [...ascolta[nome]]) f(...a); };
  const elenco = await (await fetch(new URL('risorse/elenco.json', base))).json();
  const [M, risorse] = await Promise.all([
    crea({ su_uscita: chiama('uscita'), su_console: chiama('console'), su_cambio: chiama('cambio'), su_richiesta: chiama('richiesta') }),
    Promise.all(elenco.map(async n => { const i = new Image(); i.src = new URL(`risorse/${n}.png`, base).href; await i.decode(); return [n, i]; })),
    ...Object.entries(FONT).map(async ([n, u]) => document.fonts.add(await new FontFace(n, `url("${new URL(u, base).href}")`).load())),
  ]);
  const leggi = new TextDecoder(), scrivi = new TextEncoder();
  M.testo = p => { const h = M.HEAPU8, f = h.indexOf(0, p); return leggi.decode(h.slice(p, f)); };
  const schermo = M.schermo = new Schermo(new Map(risorse));
  // Presta i testi a una funzione e poi libera la memoria.
  const con = (testi, f) => {
    const p = testi.map(t => { if (t == null) return 0; const b = scrivi.encode(String(t)), q = M._web_memoria(b.length + 1); M.HEAPU8.set(b, q); M.HEAPU8[q + b.length] = 0; return q; });
    try { return f(...p); } finally { p.forEach(q => q && M._web_libera(q)); }
  };
  const errore = () => M.testo(M._web_errore());
  const esito = e => ({ esito: e, errore: e ? errore() : '' });
  const testo = p => p ? M.testo(p) : null;
  if (M._web_avvia()) throw new Error(errore());
  // Le acciaccature: per loro «posizioni» del ponte dà il gambo, e con lui le teste, spostati verso dentro, perché
  // parte da un punto d'allineamento diverso da quello che bach usa per disegnare. Lo scarto, misurato sullo score
  // (da 100 a 300 di zoom), è 5/7 della testa per lo zoom; senza testa (slot 23 «none») non c'è. In bach
  // un'acciaccatura è l'accordo senza durata.
  // Le domande che non cambiano nulla si rifanno a bach solo se dopo la risposta è successo qualcosa: in un brano lungo
  // l'editor chiede le stesse cose migliaia di volte per ogni disegno. Ognuno riceve una copia dell'elenco, che può
  // cambiare senza guastare quella degli altri (non ciò che sta dentro gli accordi). Due gruppi: il contenuto (il brano, gli accordi) e la vista
  // (attributi e pixel), perché scorrere e disegnare cambiano solo la seconda.
  let versione = 0; const contenuto = new Map(), vista = new Map(), sporchi = new Set(), brani = new Map();   // un ricordo per oggetto: lo score nascosto non disturba l'altro
  const ricorda = (gruppo, o, chiave, f) => { let dove = gruppo.get(o); if (!dove) gruppo.set(o, dove = new Map()); let v = dove.get(chiave); if (v === undefined) { v = f(); dove.set(chiave, v); } return v; };
  const nuovaVista = (o) => { versione++; vista.delete(o); }, nuovo = (o) => { sporchi.add(o); brani.set(o, (brani.get(o) ?? 0) + 1); nuovaVista(o); contenuto.delete(o); };
  // Scegliere non cambia il brano: restano buoni i testi già chiesti (non gli accordi, che dicono chi è scelto).
  const nuovaScelta = (o) => { nuovaVista(o); const d = contenuto.get(o); if (d) for (const k of [...d.keys()]) if (!/ dump (body|header|markers|clefs|numparts|slotinfo)$/.test(k) && k !== 'g') d.delete(k); };
  const nuovoAspetto = (o) => { brani.set(o, (brani.get(o) ?? 0) + 1); nuovaVista(o); const d = contenuto.get(o); if (d) for (const k of [...d.keys()]) if (/ dump header$/.test(k)) d.delete(k); };
  detto = (o) => (o ? nuovo(o) : [...contenuto.keys()].forEach(nuovo)); detto.aspetto = (o) => o && nuovoAspetto(o);
  const accordi = (o, slot) => ricorda(contenuto, o, `a ${slot}`, () => JSON.parse(testo(M._web_accordi(o, slot)) ?? '[]')).map((a) => ({ ...a }));
  const grazieDi = (o) => ricorda(contenuto, o, 'g', () => new Set(accordi(o, 0).filter(a => a.durata === 0).map(a => a.id)));
  const leggiAttributo = (o, nome) => ricorda(vista, o, `l ${nome}`, () => con([nome], p => testo(M._web_leggi(o, p))));
  const chiediA = (o, m) => {
    const f = () => con([m], p => testo(M._web_chiedi(o, p)) ?? 'null'), dove = /^dump( |$)|^dumpselection$/.test(m) ? contenuto : /^(dump|getdomain|timetopixel )/.test(m) ? vista : null;
    if (dove) return ricorda(dove, o, `c ${ricorda(vista, o, 'lettura', () => LETTURA.map(n => leggiAttributo(o, n)).join(' '))} ${m}`, () => JSON.parse(f()))?.map((r) => [...r]) ?? null;
    nuovo(o); try { return JSON.parse(f()); } finally { nuovo(o); }
  };
  // «dumpnotepixelpos» (dove cade ogni nota o pausa, per voce, misura e accordo) costa a bach quanto un disegno. Scorrendo
  // tutto si sposta della stessa quantità, che si legge dalle misure: finché le altezze dei righi, il brano e la grandezza
  // sono gli stessi si riusa la risposta di prima, spostata. x(voce, misura, indice), da 1; NaN se non c'è.
  const note = new Map();
  function puntiNote(o) {
    return ricorda(vista, o, 'puntiNote', () => {
      const m = leggiFermo(chiediA(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1), prima = note.get(o), brano = brani.get(o);
      const x0 = (q) => Number(q?.[0]?.[0]), y0 = (q) => `${q?.[1]?.[0]} ${q?.[1]?.[1]}`;
      const primo = m.findIndex((v) => Array.isArray(v?.[0])), scarto = prima && primo >= 0 ? x0(m[primo][0]) - x0(prima.m[primo]?.[0]) : NaN;
      const uguale = prima && prima.brano === brano && Number.isFinite(scarto) && m.length === prima.m.length && m.every((v, i) => { const p = prima.m[i]; return v.length === p.length && v.every((q, j) => !Array.isArray(q) || (Math.abs(x0(q) - x0(p[j]) - scarto) < .01 && y0(q) === y0(p[j]))); });
      const dato = uguale ? prima : { m, brano, note: leggiFermo(chiediA(o, 'dumpnotepixelpos')?.[0]?.[1] ?? '').slice(1) };
      if (!uguale) note.set(o, dato); const dx = uguale ? scarto : 0;
      return { x: (v, b, i) => Number(dato.note[v - 1]?.[b - 1]?.[i - 1]?.[0]) + dx };
    });
  }
  function posizioni(o, primo, ultimo) {
    const r = JSON.parse(ricorda(vista, o, `p ${primo} ${ultimo}`, () => testo(M._web_posizioni(o, primo, ultimo)) ?? '{"accordi":[]}'));
    if (!r.accordi.length) return r;
    const grazie = grazieDi(o);
    const zoom = grazie.size ? Number(leggiAttributo(o, 'zoom')) / 100 || 1 : 1;
    for (const a of r.accordi) {
      const d = grazie.has(a.id) ? a.gambo * Math.max(0, ...a.note.map(n => n[2])) * 5 / 7 * zoom : 0; if (!d) continue;
      a.x += d; for (const n of a.note) n[0] += d; for (const q of a.alterazioni) { q[0] += d; q[2] += d; }
    }
    return r;
  }
  const api = {
    get versione() { return versione; },   // cambia quando può essere cambiato qualcosa: per ricordare un calcolo
    compagni: (o, voce, misura, indice) => testo(M._web_compagni(o, voce, misura, indice)) ?? '',
    schermo, file: M.FS, base,
    crea(tipo, argomenti = '') { const o = con([tipo, argomenti], M._web_crea); if (!o) throw new Error(errore()); return o; },
    distruggi: o => M._web_distruggi(o),
    invia: (o, ingresso, m) => con([m], p => esito(M._web_invia(o, ingresso, p))),
    messaggi: o => JSON.parse(testo(M._web_messaggi(o)) ?? 'null'),
    attributi: o => JSON.parse(testo(M._web_attributi(o)) ?? 'null'),
    leggi: leggiAttributo,
    cambia: (o, nome, valore) => con([nome, valore], (p, q) => esito(M._web_cambia(o, p, q))),
    // vero se bach ha messo l'attributo in grigio: con i valori attuali non ha effetto.
    disattivato: (o, nome) => con([nome], p => M._web_disattivato(o, p) === 1),
    misure: (o, t) => { try { return con([t], p => M._web_misure(o, p)); } finally { nuovo(o); } },
    altezza: o => M._web_altezza(o),
    // vero se la vista può ancora scorrere in giù (verso 1) o in su (verso -1).
    vista: (o, quale) => M._web_vista(o, quale),
    vistaVai: (o, posizione) => M._web_vista_vai(o, posizione),
    scorre: (o, verso) => M._web_scorre(o, verso) === 1,
    misura: (o, larghezza, altezza, densita = 1) => esito(M._web_misura(o, larghezza, altezza, densita)),
    // superficie: il numero dato da schermo.registra(canvas); 0 per il giro senza segni.
    disegna: (o, superficie = 0) => esito(M._web_disegna(o, superficie)),
    mouse: (o, evento, x, y, tasto = 0, modificatori = 0, dx = 0, dy = 0) => esito(M._web_mouse(o, evento, x, y, tasto, modificatori, dx, dy)),
    tasto: (o, codice, modificatori = 0, carattere = 0) => M._web_tasto(o, codice, modificatori, carattere) === 1,
    fuoco: (o, preso) => esito(M._web_fuoco(o, preso ? 1 : 0)),
    menu: (o, id) => esito(M._web_menu(o, id)),                          // 0: chiuso senza scegliere
    scrivi: (o, testo) => con([testo], p => esito(M._web_scrivi(o, p))), // nel campo di testo aperto
    inspector: o => M._web_inspector(o),                                 // 0 se è chiuso
    avanza: ms => esito(M._web_avanza(ms)),
    // Per l'ascolto, come in ponte/ascolto.h. chiedi e note danno [[uscita, testo], ...] o null.
    adesso: () => M._web_adesso(),
    chiedi: chiediA,
    note: o => JSON.parse(testo(M._web_note(o)) ?? 'null'),
    cursore: (o, ritardo) => M._web_cursore(o, ritardo),
    ritardoCursore: ms => M._web_ritardo_cursore(ms),
    // Passi di annulla, come in ponte/annulla.h: un numero sull'ultimo passo, per riconoscerlo dopo.
    segnaPasso: (o, segno) => M._web_segna_passo(o, segno) === 0,
    segno: (o, ripeti) => M._web_segno(o, ripeti ? 1 : 0),
    // Per le legature, come in ponte/legature.h.
    firma: (o, slot) => M._web_firma(o, slot),
    occupato: o => M._web_occupato(o) === 1,
    accordi,
    posizioni,
    puntiNote,
    // Come posizioni, per tutti gli accordi di una voce (in ordine), ma solo intorno a ciò che si vede: in un brano lungo
    // le note fuori dallo schermo sono quasi tutte.
    visibili(o, voce) { const l = []; for (let i = 0; i < voce.length; i += 25) l.push(...posizioni(o, voce[i].id, voce[Math.min(i + 24, voce.length - 1)].id).accordi); return l; },
    brano: (o) => brani.get(o) ?? 0,   // un numero che cambia ogni volta che il contenuto può essere cambiato
    scriviSlot: (o, slot, info, contenuti, undo) => con([info, contenuti], (p, q) => M._web_scrivi_slot(o, slot, p, q, undo ? 1 : 0) === 0),
    errore,
    // cosa: 'uscita' (oggetto, uscita, llll), 'console' (oggetto o null, livello, testo),
    // 'cambio' (oggetto, cosa, dettaglio o null), 'richiesta' (oggetto, cosa, dettaglio o null). Restituisce la funzione per smettere.
    su(cosa, f) { ascolta[cosa].add(f); return () => ascolta[cosa].delete(f); },
  };
  // Ciò che può cambiare lo stato di bach fa dimenticare le risposte, prima e dopo (bach può chiamare la pagina nel mezzo).
  const attorno = (nome, che) => { const f = api[nome]; api[nome] = (...a) => { const via = che(...a); via(a[0]); try { return f(...a); } finally { via(a[0]); } }; };
  attorno('misura', () => nuovaVista);
  for (const k of ['distruggi', 'tasto', 'fuoco', 'menu', 'scrivi', 'inspector', 'cursore', 'segnaPasso', 'segno', 'scriviSlot']) attorno(k, () => nuovo);
  // «suona fuori tempo» per leggere le note può spostare la vista, non il brano.
  attorno('note', () => nuovaVista);
  // I segni arrivano al canvas quando bach ha finito di disegnare: ciò che si chiede da lì in poi vale ancora dopo. Non se
  // nel mezzo bach ha consegnato un'immagine: allora una parte dei segni è arrivata prima.
  const { disegna } = api, { pixel } = schermo; let immagini = 0;
  schermo.pixel = (...a) => { immagini++; return pixel.apply(schermo, a); };
  api.disegna = (o, s) => { const prima = immagini; nuovaVista(o); try { return disegna(o, s); } finally { if (immagini !== prima) nuovaVista(o); } };
  attorno('invia', (o, ingresso, m) => (/^\s*(?:(inscreenpos|scroll) |refresh$)/.test(m) ? nuovaVista : /^\s*(sel|unsel|subsel)\s/.test(m) ? nuovaScelta : nuovo));
  attorno('mouse', (o, evento) => (evento < 3 || evento === 7 ? nuovaVista : nuovo));   // entra, muove, esce, rotella
  attorno('cambia', (o, nome) => (LETTURA.includes(nome) ? () => { const v = vista.get(o); v?.delete(`l ${nome}`); v?.delete('lettura'); } : ASPETTO.includes(nome) ? nuovoAspetto : nuovo));
  // «avanza» è chiamata di continuo, quasi sempre a vuoto: conta se finisce un lavoro rimandato o se bach dice qualcosa.
  const avanza = api.avanza; api.avanza = (ms) => { const prima = [...sporchi]; prima.forEach(nuovo); try { return avanza(ms); } finally { [...sporchi].forEach(nuovo); sporchi.clear(); } };
  return api;
}
