// motore.js — bach nel browser. avvia() carica il WebAssembly, i font e le
// immagini, e dà un oggetto con gli stessi comandi di ponte/ponte.h.
import crea from './motore-wasm.mjs';
import { Schermo } from './schermo.js';

const FONT = { 'November for bach': 'font/November%20for%20bach.otf', 'Bravura': 'font/Bravura.woff2' };

export async function avvia({ base = new URL('.', import.meta.url).href } = {}) {
  const ascolta = { uscita: new Set(), console: new Set(), cambio: new Set(), richiesta: new Set() };
  const chiama = nome => (...a) => { for (const f of [...ascolta[nome]]) f(...a); };
  const elenco = await (await fetch(new URL('risorse/elenco.json', base))).json();
  const [M, risorse] = await Promise.all([
    crea({ su_uscita: chiama('uscita'), su_console: chiama('console'), su_cambio: chiama('cambio'), su_richiesta: chiama('richiesta') }),
    Promise.all(elenco.map(async n => { const i = new Image(); i.src = new URL(`risorse/${n}.png`, base).href; await i.decode(); return [n, i]; })),
    ...Object.entries(FONT).map(async ([n, u]) => document.fonts.add(await new FontFace(n, `url("${new URL(u, base).href}")`).load())),
  ]);
  const leggi = new TextDecoder(), scrivi = new TextEncoder();
  M.testo = p => { const h = M.HEAPU8; let f = p; while (h[f]) f++; return leggi.decode(h.slice(p, f)); };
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
  function posizioni(o, primo, ultimo) {
    const r = JSON.parse(testo(M._web_posizioni(o, primo, ultimo)) ?? '{"accordi":[]}');
    if (!r.accordi.length) return r;
    const grazie = new Set(JSON.parse(testo(M._web_accordi(o, 0)) ?? '[]').filter(a => a.durata === 0).map(a => a.id));
    const zoom = grazie.size ? Number(con(['zoom'], p => testo(M._web_leggi(o, p)))) / 100 || 1 : 1;
    for (const a of r.accordi) {
      const d = grazie.has(a.id) ? a.gambo * Math.max(0, ...a.note.map(n => n[2])) * 5 / 7 * zoom : 0; if (!d) continue;
      a.x += d; for (const n of a.note) n[0] += d; for (const q of a.alterazioni) { q[0] += d; q[2] += d; }
    }
    return r;
  }
  return {
    compagni: (o, voce, misura, indice) => testo(M._web_compagni(o, voce, misura, indice)) ?? '',
    schermo, file: M.FS, base,
    crea(tipo, argomenti = '') { const o = con([tipo, argomenti], M._web_crea); if (!o) throw new Error(errore()); return o; },
    distruggi: o => M._web_distruggi(o),
    invia: (o, ingresso, m) => con([m], p => esito(M._web_invia(o, ingresso, p))),
    messaggi: o => JSON.parse(testo(M._web_messaggi(o)) ?? 'null'),
    attributi: o => JSON.parse(testo(M._web_attributi(o)) ?? 'null'),
    leggi: (o, nome) => con([nome], p => testo(M._web_leggi(o, p))),
    cambia: (o, nome, valore) => con([nome, valore], (p, q) => esito(M._web_cambia(o, p, q))),
    // vero se bach ha messo l'attributo in grigio: con i valori attuali non ha effetto.
    disattivato: (o, nome) => con([nome], p => M._web_disattivato(o, p) === 1),
    altezza: o => M._web_altezza(o),
    // vero se la vista può ancora scorrere in giù (verso 1) o in su (verso -1).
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
    chiedi: (o, m) => con([m], p => JSON.parse(testo(M._web_chiedi(o, p)) ?? 'null')),
    note: o => JSON.parse(testo(M._web_note(o)) ?? 'null'),
    cursore: (o, ritardo) => M._web_cursore(o, ritardo),
    ritardoCursore: ms => M._web_ritardo_cursore(ms),
    // Passi di annulla, come in ponte/annulla.h: un numero sull'ultimo passo, per riconoscerlo dopo.
    segnaPasso: (o, segno) => M._web_segna_passo(o, segno) === 0,
    segno: (o, ripeti) => M._web_segno(o, ripeti ? 1 : 0),
    // Per le legature, come in ponte/legature.h.
    firma: (o, slot) => M._web_firma(o, slot),
    occupato: o => M._web_occupato(o) === 1,
    accordi: (o, slot) => JSON.parse(testo(M._web_accordi(o, slot)) ?? '[]'),
    posizioni,
    scriviSlot: (o, slot, info, contenuti, undo) => con([info, contenuti], (p, q) => M._web_scrivi_slot(o, slot, p, q, undo ? 1 : 0) === 0),
    errore,
    // cosa: 'uscita' (oggetto, uscita, llll), 'console' (oggetto o null, livello, testo),
    // 'cambio' (oggetto, cosa, dettaglio o null), 'richiesta' (oggetto, cosa, dettaglio o null). Restituisce la funzione per smettere.
    su(cosa, f) { ascolta[cosa].add(f); return () => ascolta[cosa].delete(f); },
  };
}
