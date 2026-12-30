// inserimento.js — scrivere note come in Dorico: griglia, cursore, clic agganciato, durate con i numeri,
// accordi, pause, punto, acciaccature, legatura di valore, gruppi irregolari, forbici, Alt e frecce.
// A inserimento spento, con note scelte: i valori e il punto ne cambiano la figura, le alterazioni l'altezza, T le lega, U le divide.
// I conti e i messaggi per bach sono in inserimento-calcoli.js; qui ci sono tasti, disegno e pulsanti.
//
// Offre agli altri fili base.gruppo('5:4') -> { ok, errore }; con { muto: true } l'errore lo mostra chi chiama.
//   base.legate(scelta)     una scelta come la dà base.scelta(), con dentro anche le note legate a quelle scelte
// Usa, se ci sono: base.scorrimento (scorrimento.js), base.chiaveA(punto) e base.armaturaA(punto)
// (chiavi e armature a metà brano; senza, valgono gli attributi clefs e keys di bach).
import { dividi } from './parziale.js';
import { proteggi } from '../condividi.js';
import { cambia as cambiaForzate } from './forza-calcolo.js';
import { figura as figuraTremolo } from './tremolo.js';
import * as C from './inserimento-calcoli.js';
import { leggiFermo } from '../script/llll.js';

// Tasti provvisori. SEMPRE vale a editor acceso, INSERIMENTO solo in inserimento.
const TASTI = {
  sempre: { 'Shift+N': 'inserimento', 'Alt+ArrowRight': 'avanti', 'Alt+ArrowLeft': 'indietro' },
  inserimento: {
    Escape: 'esci', Enter: 'esci', ArrowRight: 'destra', ArrowLeft: 'sinistra', ArrowUp: 'su', ArrowDown: 'giu', ' ': 'passo',
    1: '1/64', 2: '1/32', 3: '1/16', 4: '1/8', 5: '1/4', 6: '1/2', 7: '1/1', 8: '2/1',   // come nel Dorico di Davide: 5 è la semiminima
    '.': 'punto', ',': 'pausa', t: 'lega', q: 'accordo', v: 'cambiaVoce', 'Shift+V': 'nuovaVoce',   // le voci come in Dorico
     u: 'forbici', '=': 'diesis', '-': 'bemolle', 0: 'bequadro', '[': 'piuFitta', ']': 'piuLarga', '/': 'acciaccature', 'Shift+/': 'acciaccature',
    // Le lettere: nota più vicina; con Shift Alt un'ottava sopra, con Alt sotto. Shift e lettera è dei campi di testo.
  },
};
const OTTAVE = [['', 0], ['Shift+Alt+', 1], ['Alt+', -1]];
const FIGURE = [['2/1', '\uECA0', 'Double whole note'], ['1/1', '\uECA2', 'Whole note'], ['1/2', '\uECA3', 'Half note'], ['1/4', '\uECA5', 'Quarter note'], ['1/8', '\uECA7', 'Eighth note'], ['1/16', '\uECA9', '16th note'], ['1/32', '\uECAB', '32nd note'], ['1/64', '\uECAD', '64th note'], ['1/128', '\uECAF', '128th note']];
const UNITA = [['1/4', '1/4'], ['1/4 triplet', '1/6'], ['1/8', '1/8'], ['1/8 triplet', '1/12'], ['1/16', '1/16'], ['1/16 triplet', '1/24'], ['1/32', '1/32']];
const RAPPORTI = ['2:3', '3:2', '4:3', '5:4', '6:4', '7:8'];
const SEGNI = [['b', '\uE260', 'Flat', '-'], ['n', '\uE261', 'Natural', '0'], ['#', '\uE262', 'Sharp', '=']];
// Quarti di tono, con i segni di bach: q un quarto sopra, d un quarto sotto. Gli stessi tasti, premuti di nuovo.
const QUARTI = [['bd', '\uE281', 'Three quarter tones flat', '- three times'], ['d', '\uE280', 'Quarter tone flat', '- twice'], ['q', '\uE282', 'Quarter tone sharp', '= twice'], ['#q', '\uE283', 'Three quarter tones sharp', '= three times']];
const GIRO = { '#': ['#', 'q', '#q', null], b: ['b', 'd', 'bd', null], n: ['n', null] };
const ALTEZZA = (e) => /^Arrow(Up|Down)$/.test(e.key) && !e.metaKey && (e.altKey || (e.shiftKey && !e.ctrlKey));   // Alt e freccia, vedi frecce.js; Shift: di bach, l'ottava
const FORBICI = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="5" cy="5" r="2.6"/><circle cx="5" cy="15" r="2.6"/><path d="M7 6.6 17 14M7 13.4 17 6"/></svg>';
const BLU = '#2a78d6', CHIARO = '#9cc3ee', ARANCIO = '#d96a00';
const STILE = `
.editor-inserimento { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0 0 6px; font: 13px/1.4 Arial, Helvetica, sans-serif; color: #1a1a1a; }
.editor-inserimento[hidden], .editor-inserimento [hidden] { display: none !important; }
.editor-inserimento .gruppo { display: inline-flex; gap: 2px; position: relative; }
.editor-inserimento button { min-width: 28px; height: 28px; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; font: inherit; color: inherit; background: #fff; border: 1px solid #999; border-radius: 0; cursor: pointer; }
.editor-inserimento button:disabled { opacity: .4; cursor: default; }
.editor-inserimento button:hover { background: #eef4fb; }
.editor-inserimento button:focus-visible, .editor-inserimento select:focus-visible, .editor-inserimento input:focus-visible { outline: 2px solid #1a5fb4; outline-offset: 1px; }
.editor-inserimento button[aria-pressed=true], .editor-inserimento button.vivo { background: #1a1a1a; color: #fff; }
.editor-inserimento button.segno { font: 16px/1 Bravura; width: 28px; padding: 0; overflow: hidden; }
.editor-inserimento button.figura { font-size: 13px; padding-top: 11px; }
.editor-inserimento .elenco { position: absolute; top: 31px; left: 0; z-index: 7; display: flex; flex-direction: column; gap: 2px; padding: 4px; background: #fff; border: 1px solid #999; box-shadow: 0 2px 8px #0003; }
.editor-inserimento .elenco input { width: 52px; height: 24px; font: inherit; text-align: center; border: 1px solid #999; }
.editor-inserimento label { display: inline-flex; gap: 4px; align-items: center; }`;
const h = (tag, proprieta = {}, ...figli) => { const e = Object.assign(document.createElement(tag), proprieta); e.append(...figli); return e; };

export function attacca(base) {
  const { motore, oggetto, riquadro } = base, via = [];
  const stato = { attiva: false, figura: C.leggiFr('1/4'), punto: false, accordo: false, segno: null, forbici: false, unita: C.leggiFr('1/8'), griglia: true, gruppo: null, grado: null, grazia: false, dentro: null };
  const chiedi = (m) => motore.chiedi(oggetto, m)?.[0]?.[1] ?? '';
  const voci = () => C.daMusica(base.musica(), base.testo());
  const scritta = () => (stato.punto ? C.per(stato.figura, [3, 2]) : stato.figura);
  const parole = (nome) => C.parse(motore.leggi(oggetto, nome) ?? '').filter((x) => typeof x === 'string');
  const chiave = (p) => base.chiaveA?.(p) ?? parole('clefs')[p.voce - 1] ?? 'G';
  const armatura = (p) => base.armaturaA?.(p) ?? parole('keys')[p.voce - 1] ?? 'CM';
  const no = (errore, muto = false) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; };

  // ---- Cursore. In bach un punto è voce, misura e posizione; nei conti è contato dall'inizio del brano.
  const assoluto = (v, p = base.punto()) => C.daMisura(v[p.voce - 1], p.misura, p.posizione);
  function vaiA(v, voce, da) {
    stato.dentro = null;
    const q = C.aMisura(v[voce - 1], da), quante = v[voce - 1].misure.length;
    // Subito dopo la fine il cursore sta sull'ultima stanghetta: lì una nota aggiunge una misura.
    base.mettiPunto(q.m > quante ? { voce, misura: quante, posizione: v[voce - 1].misure.at(-1).durata } : { voce, misura: q.m, posizione: q.p });
    mostraPunto();
  }
  function mostraPunto() {
    const p = base.punto(), x = p && base.posto(p)?.x, [a, b] = C.parse(chiedi('getdomainpixels')).slice(1).map(Number);
    if (x != null && b > a && (x < a - 1 || x > b - 8)) { motore.invia(oggetto, 0, `inscreenpos 0.3 [${p.misura}]`); motore.avanza(0); riquadro?.chiedi(); }
  }
  // Un gruppo irregolare continua, come in Dorico, finché non lo si spegne o il cursore va altrove.
  function segui(v, voce, da) {
    const g = stato.gruppo; if (!g) return;
    if (g.voce !== voce || C.cfr(da, g.da) < 0 || C.cfr(da, g.a) > 0) { stato.gruppo = null; return; }
    if (C.cfr(da, g.a) < 0) return;
    const r = C.gruppoAttivo({ voci: v }, { voce, da }, g.scritta, g); stato.gruppo = r.attivo ? { ...r.attivo, voce, scritta: g.scritta } : null;
  }
  const contesto = (v, voce) => ({ voci: v, attivo: stato.gruppo?.voce === voce ? stato.gruppo : null });
  function fai(r, dopo, muto = false) {
    if (r.errore) return no(r.errore, muto);
    const e = base.azione(r.messaggi, { muto }); if (e.ok) dopo?.(voci(), r); aggiorna(); return e;
  }

  // ---- Scrivere nel punto. altezze vuoto: una pausa.
  function scrivi(altezze) {
    const p = base.punto(); if (!p) return no('Click on the staff to choose where to write');
    const v = voci(), da = assoluto(v), c = contesto(v, p.voce);
    if (stato.grazia) {
      if (!altezze.length) return no('A grace note cannot be a rest');
      return fai(C.acciaccatura(c, { voce: p.voce, da }, { altezza: altezze[0], scritta: scritta(), insieme: stato.accordo, dove: stato.dentro }), (dopo, r) => { if (stato.dentro !== null) stato.dentro = r.dove; });
    }
    if (stato.accordo && altezze.length) { const r = C.aggiungiAltezza(c, { voce: p.voce, da }, altezze[0]); if (r) return fai(r); }
    const nota = { altezze, scritta: scritta() }, poi = (r) => (dopo) => {
      if (c.attivo && C.cfr(da, c.attivo.a) < 0) stato.gruppo = { ...stato.gruppo, nato: true };
      const qui = stato.accordo && altezze.length ? da : r.da; vaiA(dopo, p.voce, qui); segui(dopo, p.voce, qui);
    };
    if (base.scorrimento?.attivo) {
      const s = C.daInserire(c, { voce: p.voce, da }, nota); if (s?.errore) return no(s.errore);
      if (s) { const e = base.scorrimento.inserisci(p, s.contenuto); if (e.ok) poi(s)(voci()); aggiorna(); return e; }
    }
    const r = C.inserisci(c, { voce: p.voce, da }, nota); return fai(r, poi(r));
  }
  function scriviGrado(g) {
    const p = base.punto(); if (!p) return no('Click on the staff to choose where to write');
    // Senza un segno scelto vale quello scritto prima nella misura, poi l'armatura.
    const v = voci(), prima = C.alterazionePrima(v[p.voce - 1], assoluto(v), g, stato.accordo && !stato.grazia), e = scrivi([C.nome(g, stato.segno ?? prima, armatura(p))]); if (e.ok) { stato.grado = g; stato.segno = null; aggiorna(); } return e;
  }
  // Le lettere seguono l'ultima nota scritta, o quella prima del cursore, o il centro del rigo.
  function riferimento() {
    const p = base.punto(); if (stato.grado !== null || !p) return stato.grado ?? 35;
    const v = voci(), da = assoluto(v), e = v[p.voce - 1].eventi.findLast((q) => !q.pausa && C.cfr(q.da, da) < 0), n = e?.resto.find(Array.isArray)?.[0];
    if (n) return Math.round(C.cents(n) / 1200 * 7);
    return C.gradoA(chiave(p), .5, 0, 1) + (base.ottavaA?.(p) ?? 0);
  }
  const lettera = (l, ottava) => scriviGrado(C.piuVicino(l, riferimento(), ottava));

  // Legare da o verso un tremolo: riscrivendo le note bach le unisce in una sola e il tremolo si perde. Qui le due note
  // prendono la figura forzata (così restano due) e la legatura è quella di bach, «tie = 1»: un solo annulla.
  const nomi22 = (a) => a.note.flatMap((n) => n.slot.get(22) ?? []).flat(9).map(String);
  const fila = (voce) => base.musica()[voce - 1].flatMap((m, b) => m.accordi.filter((a) => !a.grazia).map((a) => ({ ...a, voce, misura: b + 1 })));
  const comuni = (a, b) => a.note.flatMap((n, k) => (b.note.some((q) => Math.abs(q.cents - n.cents) < 1) ? [k + 1] : []));
  // Anche la seconda nota con dei dati suoi (l'inizio di un glissando, una dinamica…): unite in una figura sola, li perderebbe.
  const porta = (a) => !!a && a.note.some((n) => [...n.slot.values()].some((x) => [x].flat(9).length));
  const coinvolto = (f, i) => porta(f[i + 1]) || [i, i + 1].some((k) => f[k] && nomi22(f[k]).some((x) => /^d?trem/.test(x))) || nomi22(f[i - 1] ?? { note: [] }).some((x) => /^dtrem/.test(x));
  function legaNativa(a, b) {
    const k = comuni(a, b); if (!k.length || k.every((n) => a.note[n - 1].legata)) return false;
    let forza = []; try { const r = cambiaForzate(proteggi(base.testo()), [a, b]); if (r.forzata) forza = [r.testo]; } catch { /* in un gruppo irregolare non si forza */ }
    const messaggi = [...forza];
    // Il tremolo su una nota sola vale per tutte le note legate, con i tagli adattati alla figura.
    const singolo = (x) => Number(nomi22(x).map((n) => /^trem(?:olo)?([1-4])$/.exec(n)?.[1]).find(Boolean) ?? 0), code = (x) => figuraTremolo(x.durata).code;
    for (const [con, senza] of [[a, b], [b, a]]) {
      if (!singolo(con) || singolo(senza)) continue;
      const nome = `trem${Math.max(1, Math.min(4, singolo(con) + code(con) - code(senza)))}`;
      messaggi.push('unsel all', `sel chord ${senza.voce} ${senza.misura} ${senza.indice}`, `addslot [22 ${nome}]`);
    }
    for (const n of k) messaggi.push('unsel all', `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`, 'tie = 1');
    const scelti = base.scelta(), r = base.azione([...messaggi, 'unsel all']); if (r.ok) base.scegli(scelti);
    return r.ok;
  }
  // T su un tremolo. false: non c'è di mezzo un tremolo, si lega come sempre.
  function legaTremolo() {
    if (stato.attiva) {
      const p = base.punto(); if (!p) return false;
      const f = fila(p.voce), v = voci(), qui = assoluto(v), da = (a) => assoluto(v, a);
      const i = f.findIndex((a) => !a.pausa && C.cfr(C.piu(da(a), C.fr(a.durata[0], a.durata[1])), qui) === 0); if (i < 0 || !coinvolto(f, i)) return false;
      let b = f[i + 1];
      if (!b || b.pausa) {
        const e = scrivi(f[i].note.map((n) => n.nome)); if (!e?.ok) return true;
        const g = fila(p.voce); b = g[i + 1]; if (b && legaNativa(g[i], b)) motore.invia(oggetto, 0, 'droplastundo');
        return true;
      }
      return legaNativa(f[i], b);
    }
    const s = scelte().filter((a) => !a.pausa && !a.grazia); if (!s.length) return false;
    const f = fila(s[0].voce), dove = (x) => f.findIndex((a) => a.misura === x.misura && a.indice === x.indice);
    let i = dove(s[0]); if (s.length === 1 && !(f[i + 1] && comuni(f[i], f[i + 1]).length)) i--;
    if (i < 0 || !f[i + 1] || f[i].pausa || f[i + 1].pausa || !coinvolto(f, i) || !comuni(f[i], f[i + 1]).length) return false;
    legaNativa(f[i], f[i + 1]); return true;
  }
  function lega() {
    const p = base.punto(); if (!p) return no('No note before this point to tie');
    const v = voci(), r = C.lega(contesto(v, p.voce), { voce: p.voce, da: assoluto(v) }, scritta());
    return fai(r, (dopo) => { if (stato.gruppo) stato.gruppo.nato = true; vaiA(dopo, p.voce, r.da); segui(dopo, p.voce, r.da); });
  }
  // Su note già scritte, a inserimento spento. Senza note scelte il tasto resta a bach.
  function suScelte(calcolo, ...altro) {
    const s = scelte(); if (!s.length) return no('Select a note first');
    const v = voci(), r = calcolo({ voci: v }, s.map((a) => ({ voce: a.voce, da: assoluto(v, a) })), ...altro);
    return fai(r, (dopo) => scegliSuoni(dopo, r.scelti));
  }
  const figura = (d) => { if (!stato.attiva) return suScelte(C.cambiaFigura, d); stato.figura = d; aggiorna(); };
  function taglia(p = base.punto()) {
    if (!p) return no('No note to cut here');
    const v = voci(); return fai(C.taglia({ voci: v }, { voce: p.voce, da: assoluto(v, p) }));
  }

  // Come in Dorico: le acciaccature a inizio misura passano prima della stanghetta, e al contrario. Vale per il punto del
  // cursore, o a inserimento spento per la nota o l'acciaccatura scelta.
  const puntoStanghetta = () => (stato.attiva ? base.punto() : base.scelta()[0]);
  function stanghetta() {
    let p = puntoStanghetta(); if (!p) return no('Select the grace notes, or move the caret to them');
    // Un'acciaccatura scelta prima della stanghetta sta in coda: il suo punto è l'inizio della misura dopo.
    const v = voci(); let da = assoluto(v, p); if (C.cfr(da, v[p.voce - 1].lunga) > 0) return no('Move the caret to grace notes at the start of a bar');
    const r = C.primaDellaStanghetta({ voci: v }, { voce: p.voce, da });
    return fai(r, (dopo) => { if (stato.attiva) { stato.dentro = null; vaiA(dopo, p.voce, da); } });
  }
  // ---- Note scelte
  const scelte = () => base.scelta().filter((a) => !a.pausa && !a.grazia);
  function scegliSuoni(v, suoni) {
    base.scegli(suoni.flatMap(({ voce, da }) => {
      const ev = v[voce - 1].eventi, i = ev.findIndex((e) => C.cfr(e.da, da) === 0); if (i < 0) return [];
      const [a, b] = C.catena(ev, i), m = base.musica()[voce - 1];
      return ev.slice(a, b + 1).flatMap((e) => { const q = C.aMisura(v[voce - 1], e.da), x = m[q.m - 1]?.accordi.find((y) => !y.grazia && C.cfr(y.posizione, q.p) === 0); return x ? [{ voce, misura: q.m, indice: x.indice }] : []; });
    }));
  }
  function sposta(verso) {
    const s = scelte(); if (!s.length) return no('Select at least one note to move');
    const v = voci(), r = C.sposta({ voci: v }, s.map((a) => ({ voce: a.voce, da: assoluto(v, a) })), stato.unita, verso);
    return fai(r, (dopo) => scegliSuoni(dopo, r.scelti));
  }

  // Le note legate si muovono insieme: a ogni nota scelta si aggiungono quelle legate alla stessa altezza, prima e dopo.
  function legate(l) {
    const m = base.musica(), dentro = new Map(), metti = (a, k) => { const c = `${a.voce} ${a.misura} ${a.indice}`; if (!dentro.has(c)) dentro.set(c, { a, note: new Set() }); const q = dentro.get(c).note; if (q.has(k)) return false; q.add(k); return true; };
    for (const s of l) {
      if (s.pausa || s.grazia) { dentro.set(`${s.voce} ${s.misura} ${s.indice}`, { a: s, note: new Set() }); continue; }
      const fila = m[s.voce - 1].flatMap((x) => x.accordi.filter((a) => !a.grazia)), i = fila.findIndex((a) => a.misura === s.misura && a.indice === s.indice); if (i < 0) continue;
      for (const k of s.note.length ? s.note : fila[i].note.map((_, n) => n + 1)) {
        const c = fila[i].note[k - 1].cents, qui = (a) => (a?.note.findIndex((n) => Math.abs(n.cents - c) < 1) ?? -1); metti(fila[i], k);
        for (let j = i; fila[j].note[qui(fila[j])]?.legata && qui(fila[j + 1]) >= 0 && metti(fila[j + 1], qui(fila[j + 1]) + 1);) j++;
        for (let j = i - 1; j >= 0 && qui(fila[j]) >= 0 && fila[j].note[qui(fila[j])].legata && metti(fila[j], qui(fila[j]) + 1);) j--;
      }
    }
    return [...dentro.values()].map(({ a, note }) => ({ voce: a.voce, misura: a.misura, indice: a.indice, posizione: a.posizione, durata: a.durata, pausa: a.pausa, grazia: a.grazia, note: [...note].sort((x, y) => x - y) }));
  }
  base.legate = legate; via.push(() => { if (base.legate === legate) delete base.legate; });
  // Un'alterazione alle note scelte, anche acciaccature e note di un accordo: la nota resta sulla sua riga, le legate la seguono.
  // giro: il tasto premuto di nuovo passa all'alterazione dopo, contando dalla prima nota scelta.
  function altera(s, giro = null) {
    const l = legate(base.scelta().filter((a) => !a.pausa)), m = base.musica(), perNome = new Map(); if (!l.length) return no('Select a note first');
    const parti = (n) => /^([A-G])(\D*?)(-?\d+)$/.exec(n.nome.replace(/[+-]\d.*$/, '')) ?? [];
    const note = l.flatMap((a) => { const tutte = m[a.voce - 1][a.misura - 1].accordi.find((x) => x.indice === a.indice).note; return (a.note.length ? a.note : tutte.map((_, i) => i + 1)).map((k) => ({ a, k, p: parti(tutte[k - 1]) })); });
    if (note.some((n) => !n.p[1])) return no('These notes have no accidental that can be changed here');
    if (giro) { const g = GIRO[giro]; s = g[(g.indexOf(note[0].p[2]) + 1) % g.length]; }
    const segno = !s || s === 'n' ? '' : s;
    for (const { a, k, p } of note) if (p[2] !== segno) { const n = p[1] + segno + p[3]; perNome.set(n, [...perNome.get(n) ?? [], `sel note ${a.voce} ${a.misura} ${a.indice} ${k}`]); }
    if (!perNome.size) return { ok: true, errore: '' };
    quartiDiTono(segno); const e = base.azione([...perNome].flatMap(([n, q]) => ['unsel all', ...q, `pitch = ${n}`])); if (e.ok) base.scegli(l); aggiorna(); return e;
  }
  function scegliLegate() { const l = base.scelta(), quante = (x) => x.reduce((n, a) => n + (a.note.length || 1), 0); if (!l.length) return; const t = legate(l); if (quante(t) > quante(l)) base.scegli(t); }
  if (riquadro) {
    // Prima di ogni altra parte: sulle frecce, e quando si comincia a trascinare una testa.
    const fine = new AbortController(), mio = (e) => base.acceso && !stato.attiva && e.target === riquadro.tela; let giu = null;
    const ascolta = (nome, f) => window.addEventListener(nome, f, { capture: true, signal: fine.signal });
    ascolta('keydown', (e) => { if (mio(e) && ALTEZZA(e)) scegliLegate(); });
    // Solo se il puntatore è su una testa scelta: slot, segni e riquadri di selezione restano com'erano.
    const suTesta = ([x, y]) => { const r = riquadro.tela.getBoundingClientRect(); return motore.accordi(oggetto, 0).filter((a) => a.scelto).some(({ id }) => motore.posizioni(oggetto, id, id).accordi[0]?.note.some(([nx, ny, w]) => Math.abs(x - r.left - nx) < w * .8 && Math.abs(y - r.top - ny) < w * .6)); };
    ascolta('pointerdown', (e) => { giu = mio(e) && e.button === 0 && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey ? [e.clientX, e.clientY] : null; });
    ascolta('pointermove', (e) => { if (!giu || Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) === 0) return; const da = giu; giu = null; if (mio(e) && suTesta(da)) scegliLegate(); });
    ascolta('pointerup', () => { giu = null; }); via.push(() => fine.abort());
  }

  // ---- Gruppi irregolari
  function gruppo(testo, { muto = false } = {}) {
    const rapporto = C.leggiRapporto(testo); if (!rapporto) return no(`“${testo}” is not a tuplet: write two different numbers, for example 5:4`, muto);
    const s = scelte();
    if (s.length) {
      const v = voci(), r = C.gruppi({ voci: v }, s.map((a) => ({ voce: a.voce, da: assoluto(v, a) })), rapporto);
      return fai(r, (dopo) => scegliSuoni(dopo, r.scelti), muto);
    }
    if (!stato.attiva) return no('Select a note first, or start note input', muto);
    const p = base.punto(), g = stato.gruppo; if (!p) return no('Click on the staff to choose where to write', muto);
    // Lo stesso rapporto con la stessa figura spegne il gruppo; con un'altra figura ne apre uno dentro.
    if (g && g.x === rapporto.x && g.y === rapporto.y && C.cfr(g.scritta, scritta()) === 0) { stato.gruppo = null; aggiorna(); return { ok: true, errore: '' }; }
    const v = voci(), r = C.gruppoAttivo({ voci: v, attivo: g?.nato && C.cfr(assoluto(v), g.a) < 0 ? g : null }, { voce: p.voce, da: assoluto(v) }, scritta(), rapporto); if (r.errore) return no(r.errore, muto);
    stato.gruppo = { ...r.attivo, voce: p.voce, scritta: scritta() }; aggiorna(); return { ok: true, errore: '' };
  }
  via.push(base.offri('gruppo', gruppo));

  // ---- Le alterazioni che si vedono: a editor acceso bach scrive il segno a ogni nota alterata, tranne quando la stessa nota
  // si ripete subito; dopo una pausa o un'altra nota lo riscrive. È un suo attributo; chi ne ha scelto un altro se lo tiene.
  const SEGNI_VISTI = 'showaccidentalspreferences', SENZA_RIPETERE = '3'; let cambiati = false;
  // Solo senza armatura: con l'armatura bach, con questa scelta, scriverebbe il segno anche alle note che l'armatura altera già.
  function segniVisti(si) {
    const ora = motore.leggi(oggetto, SEGNI_VISTI), vale = si && parole('keys').every((k) => /^CM?$/.test(k));
    if (vale && ora === '0') { motore.cambia(oggetto, SEGNI_VISTI, SENZA_RIPETERE); cambiati = true; }
    else if (!vale && cambiati) { if (ora === SENZA_RIPETERE) motore.cambia(oggetto, SEGNI_VISTI, '0'); cambiati = false; }
    else return;
    riquadro?.chiedi();
  }
  segniVisti(base.acceso); base.aggiungiDisegno({ disegna: () => segniVisti(base.acceso) }); via.push(base.su('acceso', segniVisti), () => segniVisti(false));

  // ---- Accendere e spegnere l'inserimento
  function attiva(si) {
    if (si === stato.attiva) return;
    stato.attiva = si; stato.forbici = false; stato.accordo = false; stato.segno = null; stato.gruppo = null; stato.grado = null; stato.grazia = false;
    if (si) {
      const v = voci(), s = base.scelta()[0], p = base.punto();
      if (s) base.mettiPunto({ voce: s.voce, misura: s.misura, posizione: s.posizione });
      else if (!p || !v[p.voce - 1]?.misure[p.misura - 1]) {
        const prima = v.findIndex((q) => q.misure.length) + 1; if (!prima) { stato.attiva = false; return no('Add a measure first'); }
        base.mettiPunto({ voce: prima, misura: 1, posizione: [0, 1] });
      }
      base.scegli([]); mostraPunto();
    }
    aggiorna();
  }

  // ---- Griglia: si ricalcola quando le misure si muovono, cambiano o si sceglie un'altra unità.
  let griglia = { chiave: '', linee: [], righi: [], voci: null };
  let scritto = { corpo: null, voci: null, cornici: null };   // la parte che dipende solo dal brano
  function calcola() {
    const px = chiedi('dumpmeasurepixelpos'), dominio = chiedi('getdomainpixels'), g = stato.gruppo, corpo = chiedi('dump body'), k = [px, dominio /* le immagini per lo scorrimento sono più larghe */, corpo, C.testo(stato.unita), g && [g.voce, g.da, g.a, g.x, g.y]].join('|'); if (k === griglia.chiave) return griglia;
    if (scritto.corpo !== corpo) { 
      if (globalThis.INTERA) { const v = C.leggiVoci(corpo); scritto = { corpo, voci: v, cornici: v.map((q) => C.cornici(q)) }; }
      else { const d = dividi(corpo).voci.map((q) => q.testo), era = scritto.testi ?? [], f = d.map((t, i) => { if (era[i] === t) return [scritto.voci[i], scritto.cornici[i]]; const q = C.leggiVoci(`score ${t}`)[0]; return [q, C.cornici(q)]; }); scritto = { corpo, testi: d, voci: f.map((q) => q[0]), cornici: f.map((q) => q[1]) }; }
    }
    const v = scritto.voci, grazie = leggiGrazie(corpo), mis = leggiFermo(px).slice(1), [a, b] = C.parse(dominio).slice(1).map(Number), out = [], righi = [];
    v.forEach((voce, i) => {
      const elenco = C.conAttivo(scritto.cornici[i], g?.voce === i + 1 ? g : null);
      voce.misure.forEach((m, j) => {
        const q = mis[i]?.[j]; if (!q) return; const [x0, x1] = q[0].map(Number), [y0, y1] = q[1].map(Number); if (x1 < a - 40 || x0 > b + 40) return;
        const r = { voce: i + 1, m: j + 1, x0, x1, y0, y1 }; r.punti = appoggi(v, i, j, r, grazie); righi.push(r);
        for (const l of C.linee(voce, j + 1, stato.unita, elenco)) out.push({ ...l, voce: i + 1, m: j + 1, x: xIn(r.punti, l.p), y0, y1 });
      });
    });
    return griglia = { chiave: k, linee: out, righi, voci: v, grazie, bordo: a };
  }
  // Dove cade ogni posizione di una misura. «timetopixel» di bach conta solo le note della propria voce, e in una misura
  // vuota parte dalla stanghetta: qui valgono gli attacchi di tutte le voci con la stessa misura, così le linee coincidono.
  // Con le acciaccature «timetopixel» dà l'inizio del gruppo e non la nota. Per ogni punto «voce misura posizione» che ne ha:
  // dove sta la nota (nota) e dove stanno le acciaccature (xs). Le acciaccature in coda a una misura, prima della
  // stanghetta, valgono per l'inizio della seguente.
  function leggiGrazie(corpo) {
    const out = new Map(); const tutti = motore.accordi(oggetto, 0); if (!tutti.some((a) => a.durata === 0)) return out;
    const per = Map.groupBy(tutti, (a) => a.voce);
    base.musica().forEach((voce, iv) => {
      const lista = voce.flatMap((m) => m.accordi), mie = per.get(iv + 1) ?? []; let k = 0;
      const id = lista.map((a) => (a.pausa ? null : mie[k++]?.id)), suoni = id.filter((q) => q != null); if (!suoni.length || !lista.some((a) => a.grazia)) return;
      const x = new Map(motore.visibili(oggetto, suoni.map((q) => ({ id: q }))).map((a) => [a.id, a.note[0]?.[0] ?? a.x]));
      // «timetopixel» di una pausa con acciaccature dà anche lui l'inizio del gruppo: il suo posto lo dice «dumpnotepixelpos».
      const punti = motore.puntiNote(oggetto), pausa = (a) => { const q = punti.x(iv + 1, a.misura, a.indice); return Number.isFinite(q) ? q : null; };
      let xs = [], misura = 0;
      lista.forEach((a, n) => {
        if (a.grazia) { if (!xs.length) misura = a.misura; if (x.has(id[n])) xs.push(x.get(id[n])); return; }
        if (!xs.length) return;
        const dopo = a.misura !== misura;   // il gruppo sta nella misura di prima
        out.set(`${iv + 1} ${a.misura} ${C.testo(a.posizione)}`, { xs, nota: a.pausa ? pausa(a) : x.get(id[n]), prima: dopo }); xs = [];
      });
    });
    return out;
  }
  // Gli eventi di una misura si cercano una volta sola: in un brano lungo scorrere tutta la voce per ogni misura è lento.
  const misurati = new WeakMap();
  function nella(voce, j) {
    let per = misurati.get(voce); if (!per) misurati.set(voce, per = new Map());
    let l = per.get(j); if (l) return l;
    const m = voce.misure[j], fine = C.piu(m.da, m.durata);
    per.set(j, l = voce.eventi.filter((e) => C.cfr(e.da, m.da) >= 0 && C.cfr(e.da, fine) < 0));
    return l;
  }
  function appoggi(v, i, j, r, grazie) {
    const mia = v[i].misure[j], punti = new Map([[1, r.x1]]), nota = (p) => p[0] / p[1] / (mia.durata[0] / mia.durata[1]);
    v.forEach((voce, k) => {
      const m = voce.misure[j]; if (!m || C.cfr(m.da, mia.da) || C.cfr(m.durata, mia.durata) || m.metro !== mia.metro) return;
      for (const e of nella(voce, j)) if (!(e.pausa && C.cfr(e.d, m.durata) === 0)) {
        const p = C.meno(e.da, m.da), f = nota(p); if (punti.has(f)) continue;
        const x = grazie.get(`${k + 1} ${j + 1} ${C.testo(p)}`)?.nota ?? Number(C.parse(chiedi(`timetopixel [${k + 1} ${j + 1} ${p[0] ? C.testo(p) : '1/100000'}]`)).at(-1)); if (Number.isFinite(x)) punti.set(f, x);
      }
    });
    // Misura vuota: si lascia il posto al metro, se è scritto.
    if (!punti.has(0)) punti.set(0, Math.min(r.x0 + (j && v[i].misure[j - 1].metro === mia.metro ? 5 : 15) * scala(r), (r.x0 + r.x1) / 2));
    return { durata: mia.durata[0] / mia.durata[1], lista: [...punti].sort((a, b) => a[0] - b[0]) };
  }
  function xIn({ durata, lista }, p) {
    const f = Math.min(1, p[0] / p[1] / durata), i = Math.max(1, lista.findIndex(([t]) => t >= f - 1e-9)), [t0, a] = lista[i - 1], [t1, b] = lista[i];
    return a + ((b - a) * (f - t0)) / (t1 - t0);
  }
  // Il cursore usa le stesse misure della griglia; fuori vista risponde null.
  const gruppoIn = (p) => calcola().grazie.get(`${p.voce} ${p.misura} ${C.testo(p.posizione)}`);
  // Il posto k fra le acciaccature: 0 prima della prima, xs.length fra l'ultima e la nota.
  const xPosto = ({ xs, nota, prima }, k, r) => (k <= 0 ? xs[0] - 6 : k < xs.length ? (xs[k - 1] + xs[k]) / 2 : (xs.at(-1) + (prima ? r.x0 + 6 : nota ?? xs.at(-1) + 14)) / 2 + 2);
  const postoDi = (p) => {
    const r = calcola().righi.find((q) => q.voce === p.voce && q.m === p.misura); if (!r) return r;
    const g = stato.grazia && gruppoIn(p), c = base.punto(), qui = g && c && c.voce === p.voce && c.misura === p.misura && C.cfr(c.posizione, p.posizione) === 0;
    return { x: qui ? xPosto(g, stato.dentro ?? g.xs.length, r) : xIn(r.punti, p.posizione), y0: r.y0, y1: r.y1 };
  };
  // Il clic fra le acciaccature di una nota: il suo punto e il posto nel gruppo, o null.
  function fraGrazie(x, voce) {
    for (const [k, g] of calcola().grazie) {
      const [v, m, p] = k.split(' '), r = griglia.righi.find((q) => q.voce === +v && q.m === +m); if (+v !== voce || !r) continue;
      if (x >= g.xs[0] - 9 && x <= Math.max(g.xs.at(-1) + 9, g.prima ? 0 : (g.nota ?? 0) - 7)) return { voce: +v, misura: +m, posizione: C.leggiFr(p), k: g.xs.filter((q) => q < x + (stato.accordo ? 6 : -2)).length, g, r, x, y0: r.y0, y1: r.y1 };
    }
    return null;
  }
  // Con più voci sullo stesso rigo comanda quella del cursore.
  function rigoA(y) {
    const { righi } = calcola(), mia = base.punto()?.voce, dista = (r) => Math.max(0, r.y0 - y, y - r.y1);
    const r = righi.reduce((m, q) => (!m || dista(q) < dista(m) - .5 || (Math.abs(dista(q) - dista(m)) <= .5 && q.voce === mia && m.voce !== mia) ? q : m), null);
    return r && dista(r) <= scala(r) * 14 ? r : null;      // fino a sette tagli addizionali
  }
  const scala = ({ voce, m, y0, y1 }) => Math.abs(C.yDi(chiave({ voce, misura: m, posizione: [0, 1] }), 35, y0, y1) - C.yDi(chiave({ voce, misura: m, posizione: [0, 1] }), 36, y0, y1));   // un grado in pixel
  function aggancia(x, y) {
    const r = rigoA(y); if (!r) return null;
    const mie = griglia.linee.filter((l) => l.voce === r.voce); if (!mie.length) return null;
    const fine = griglia.righi.findLast((q) => q.voce === r.voce), l = mie.reduce((p, q) => (Math.abs(q.x - x) < Math.abs(p.x - x) ? q : p));
    // Oltre l'ultima stanghetta si scrive in una misura nuova.
    if (fine.m === griglia.voci[r.voce - 1].misure.length && x > fine.x1 + 2) return { voce: r.voce, misura: fine.m, posizione: griglia.voci[r.voce - 1].misure.at(-1).durata, x: fine.x1, y0: r.y0, y1: r.y1 };
    return { voce: r.voce, misura: l.m, posizione: l.p, x: l.x, y0: l.y0, y1: l.y1 };
  }
  const gradoIn = (p, y) => C.gradoA(chiave(p), y, p.y0, p.y1) + (base.ottavaA?.(p) ?? 0);   // l'altezza che si sente, anche sotto un segno di ottava

  // ---- Disegno e mouse
  let fantasma = null;
  function disegna(c) {
    if (base.perImmagine || base.ascolto?.staSuonando?.(oggetto)) return;   // nel PNG niente griglia né cursore
    calcola(); const mia = base.punto()?.voce, conRigo = (l) => `${l.m} ${Math.round(l.y0)}`;
    if (stato.griglia) {
      // Un rigo con più voci ha una griglia sola: quella della voce del cursore, o la prima.
      const capo = new Map(); for (const l of griglia.linee) { const k = conRigo(l); if (!capo.has(k) || l.voce === mia) capo.set(k, l.voce); }
      const ottava = base.chiavi?.sottoOttava ?? (() => false), coperta = (...z) => ottava(...z) || base.spazio?.coperta?.(...z), [su, giu] = base.riquadro?.banda?.() ?? [-Infinity, Infinity], forti = new Path2D(), deboli = new Path2D();
      for (const l of griglia.linee) if (l.x >= griglia.bordo - 2 /* prima ci sono chiavi e nomi */ && l.y0 > su && l.y0 - 17 < giu && capo.get(conRigo(l)) === l.voce) {
        const alta = l.y0 - (l.forte ? 17 : 12);   // dove c'è un segno di ottava la griglia lascia il posto
        if (!coperta(l.x, alta, l.x, l.y0 - 5, true)) { const t = l.forte ? forti : deboli; t.moveTo(l.x, alta); t.lineTo(l.x, l.y0 - 5); }
      }
      c.save(); c.globalCompositeOperation = 'darken'; c.lineWidth = 1; c.strokeStyle = CHIARO; c.stroke(deboli); c.strokeStyle = BLU; c.stroke(forti); c.restore();   // passa dietro a note e corone
    }
    const p = stato.attiva && base.punto(), q = p && postoDi(p);
    if (q) {
      c.strokeStyle = c.fillStyle = ARANCIO; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x, q.y0 - 12); c.lineTo(q.x, q.y1 + 12); c.moveTo(q.x - 4, q.y0 - 12); c.lineTo(q.x + 4, q.y0 - 12); c.moveTo(q.x - 4, q.y1 + 12); c.lineTo(q.x + 4, q.y1 + 12); c.stroke();
      c.font = 'bold 11px Arial, sans-serif'; c.textAlign = 'left';
      const scritte = [stato.grazia && 'grace', stato.accordo && '+', stato.gruppo && `${stato.gruppo.x}:${stato.gruppo.y}`].filter(Boolean).join(' '); if (scritte) c.fillText(scritte, q.x + 6, q.y1 + 16);
    }
    if (fantasma && stato.attiva) {
      const { p: f, y } = fantasma; c.strokeStyle = c.fillStyle = ARANCIO; c.lineWidth = 1.2;
      if (stato.forbici) { c.setLineDash([3, 3]); c.beginPath(); c.moveTo(f.x, f.y0 - 8); c.lineTo(f.x, f.y1 + 8); c.stroke(); return; }
      const g = gradoIn(f, y), k = chiave(f), passo = scala({ ...f, m: f.misura }), yy = C.yDi(k, g - (base.ottavaA?.(f) ?? 0), f.y0, f.y1), x = f.x, grande = stato.grazia ? .65 : 1;
      if (f.posto) { c.setLineDash([3, 3]); c.beginPath(); c.moveTo(x, f.y0 - 10); c.lineTo(x, f.y1 + 10); c.stroke(); c.setLineDash([]); }
      c.globalAlpha = .55; c.beginPath(); c.ellipse(x, yy, passo * 1.25 * grande, passo * .95 * grande, -.35, 0, 7); c.fill(); c.globalAlpha = 1;
      c.beginPath(); for (let t = f.y0 - 2 * passo; t >= yy - .5; t -= 2 * passo) { c.moveTo(x - passo * 2, t); c.lineTo(x + passo * 2, t); } for (let t = f.y1 + 2 * passo; t <= yy + .5; t += 2 * passo) { c.moveTo(x - passo * 2, t); c.lineTo(x + passo * 2, t); } c.stroke();
    }
  }
  via.push(base.aggiungiDisegno({
    disegna,
    muove(x, y, e) {
      if (!stato.attiva || e.metaKey || e.ctrlKey || base.chiavi?.lineaSotto(x, y)) { if (fantasma) { fantasma = null; base.ridisegna(); } return false; }
      let p = aggancia(x, y);
      // Con le acciaccature accese il fantasma sta nel posto del gruppo dove entrerà la nota, non sulla nota che segue.
      if (p && stato.grazia) {
        const tra = fraGrazie(x, p.voce), g = tra ? tra.g : gruppoIn(p), r = tra ? tra.r : griglia.righi.find((q) => q.voce === p.voce && q.m === p.misura);
        if (g && r) { const k = tra ? tra.k : g.xs.length, sopra = stato.accordo && k > 0; p = { ...(tra ?? p), x: sopra ? g.xs[k - 1] : xPosto(g, k, r), posto: !sopra }; }
      }
      fantasma = p && { p, y }; base.ridisegna(); return p ? 'crosshair' : false;
    },
    giu(x, y, e) {
      if (!stato.attiva || e.button !== 0 || e.metaKey || e.ctrlKey) return false;
      if (base.chiavi?.lineaSotto(x, y)) return false;   // il segno di ottava si sceglie e si trascina anche in inserimento
      let p = aggancia(x, y); if (!p) return false;
      const tra = stato.grazia && fraGrazie(x, p.voce); if (tra) p = tra;
      const qui = { voce: p.voce, misura: p.misura, posizione: p.posizione };
      if (stato.forbici) { taglia(qui); return true; }
      base.mettiPunto(qui); stato.dentro = tra ? tra.k : null; const v = voci(), da = assoluto(v);
      if (stato.gruppo && (stato.gruppo.voce !== p.voce || C.cfr(da, stato.gruppo.da) < 0 || C.cfr(da, stato.gruppo.a) >= 0)) stato.gruppo = null;
      const esito = scriviGrado(gradoIn(p, y)); if (!esito.ok) base.mettiPunto(prima); return true;
    },
  }));

  // ---- Comandi: gli stessi per tasti e pulsanti
  function muovi(verso) {
    const p = base.punto(); if (!p) return;
    const g = stato.grazia && gruppoIn(p);
    if (g) { const k = (stato.dentro ?? g.xs.length) + verso; if (k >= 0 && k <= g.xs.length) { stato.dentro = k; return aggiorna(); } }
    const v = voci(), voce = v[p.voce - 1], da = assoluto(v), elenco = C.conAttivo(C.cornici(voce), stato.gruppo?.voce === p.voce ? stato.gruppo : null);
    const linee = [p.misura - 1, p.misura, p.misura + 1].filter((m) => voce.misure[m - 1]).flatMap((m) => C.linee(voce, m, stato.unita, elenco)).map((l) => l.da).concat([voce.lunga]);
    const poi = verso > 0 ? linee.find((t) => C.cfr(t, da) > 0) : linee.findLast((t) => C.cfr(t, da) < 0); if (!poi) return;
    stato.grado = null; vaiA(v, p.voce, poi);
    // Entrando da sinistra in un gruppo di acciaccature si parte dal primo posto.
    if (stato.grazia && verso > 0 && gruppoIn(base.punto())) stato.dentro = 0;
    if (stato.gruppo && (C.cfr(poi, stato.gruppo.da) < 0 || C.cfr(poi, stato.gruppo.a) >= 0)) stato.gruppo = null; aggiorna();
  }
  function altraVoce(verso) {
    const p = base.punto(), v = voci(); let n = p && p.voce + verso; while (v[n - 1] && !v[n - 1].misure.length) n += verso; if (!v[n - 1]) return;   // le voci senza misure si saltano
    const da = assoluto(v), m = C.cfr(da, v[n - 1].lunga) > 0 ? v[n - 1].lunga : da; stato.gruppo = null; stato.grado = null; vaiA(v, n, m); aggiorna();
  }
  // ---- Voci sullo stesso rigo, come in Dorico: V passa alla voce seguente del rigo, Shift V ne apre una nuova.
  // In bach sono voci in più nella stessa parte (attributo numparts).
  const parti = () => { const n = C.parse(motore.leggi(oggetto, 'numparts') ?? '').map(Number).filter((q) => q > 0), quante = voci().length; while (n.reduce((a, b) => a + b, 0) < quante) n.push(1); return n; };
  function parteDi(voce) { const n = parti(); let prima = 0, k = 0; while (k < n.length - 1 && voce > prima + n[k]) prima += n[k++]; return { n, k, prima: prima + 1, ultima: prima + n[k] }; }
  function inVoce(voce) {
    const v = voci(), da = assoluto(v), m = C.cfr(da, v[voce - 1].lunga) > 0 ? v[voce - 1].lunga : da; stato.gruppo = null; stato.grado = null; vaiA(v, voce, m); aggiorna();
    base.avvisa(`Voice ${voce - parteDi(voce).prima + 1} of this staff`);
  }
  function cambiaVoce() {
    const p = base.punto(); if (!p) return;
    const { prima, ultima } = parteDi(p.voce);
    if (ultima === prima) return base.avvisa('This staff has only one voice: Shift+V starts a new one');
    inVoce(p.voce >= ultima ? prima : p.voce + 1);
  }
  function nuovaVoce() {
    const p = base.punto(); if (!p) return base.avvisa('Click on the staff to choose where to write');
    const v = voci(), { n, k, prima, ultima } = parteDi(p.voce);
    // Una voce del rigo ancora senza note si riusa, o si accumulerebbero voci vuote.
    for (let i = prima; i <= ultima; i++) if (i !== p.voce && v[i - 1].eventi.every((e) => e.pausa)) return inVoce(i);
    // Metro e tempi della voce accanto, o le stanghette non coincidono e bach non le unisce più fra i righi.
    const sua = C.parse(chiedi('dump body')).slice(1).filter((q) => Array.isArray(q) && Array.isArray(q[0]?.[0]))[p.voce - 1];
    const misure = v[p.voce - 1].misure.map(({ durata: [a, b] }, j) => `[ ${C.scrivi(sua.filter(Array.isArray)[j][0])} [ -${a}/${b} ] ]`);
    const quante = [...n]; quante[k]++;
    const e = base.azione([`insertvoice ${ultima + 1} [ ${misure.join(' ')} ]`, `numparts ${quante.join(' ')}`]); if (!e.ok) return;
    inVoce(ultima + 1);
  }
  const cambiaUnita = (n) => { const i = UNITA.findIndex(([, u]) => u === C.testo(stato.unita)); stato.unita = C.leggiFr(UNITA[Math.max(0, Math.min(UNITA.length - 1, i + n))][1]); aggiorna(); };
  const segno = (s) => { if (!stato.attiva) return altera(s); stato.segno = stato.segno === s ? null : s; if (stato.segno) quartiDiTono(stato.segno); aggiorna(); };
  const prossimo = (s) => { if (!stato.attiva) return altera(null, s); const g = GIRO[s]; stato.segno = g[(g.indexOf(stato.segno) + 1) % g.length]; if (stato.segno) quartiDiTono(stato.segno); aggiorna(); };
  // Con la divisione in semitoni bach mostrerebbe un'altra alterazione, e la scriverebbe nella nota: serve quella in quarti.
  function quartiDiTono(s) { if (/[qd]/.test(s) && Number(motore.leggi(oggetto, 'tonedivision')) % 4) motore.cambia(oggetto, 'tonedivision', '4'); }
  const comandi = {
    inserimento: () => attiva(!stato.attiva), esci: () => attiva(false), avanti: () => sposta(1), indietro: () => sposta(-1),
    destra: () => muovi(1), sinistra: () => muovi(-1), su: () => altraVoce(-1), giu: () => altraVoce(1),
    passo: () => { const p = base.punto(); if (!p) return; const v = voci(), voce = v[p.voce - 1], t = C.stendi(C.conAttivo(C.cornici(voce), contesto(v, p.voce).attivo), assoluto(v), scritta()).fine, poi = C.cfr(t, voce.lunga) > 0 ? voce.lunga : t; vaiA(v, p.voce, poi); segui(v, p.voce, poi); aggiorna(); },
    punto: () => { if (!stato.attiva) return suScelte(C.cambiaFigura, null); stato.punto = !stato.punto; aggiorna(); }, pausa: () => scrivi([]), lega: () => { if (!legaTremolo()) (stato.attiva ? lega() : suScelte(C.legaScelte)); }, accordo: () => { stato.accordo = !stato.accordo; aggiorna(); },
    stanghetta, cambiaVoce, nuovaVoce,
    acciaccature: () => { stato.grazia = !stato.grazia; aggiorna(); }, forbici: () => (stato.attiva ? taglia() : suScelte(C.tagliaScelte)),
    diesis: () => prossimo('#'), bemolle: () => prossimo('b'), bequadro: () => prossimo('n'), piuFitta: () => cambiaUnita(1), piuLarga: () => cambiaUnita(-1),
  };
  for (const [t, c] of Object.entries(TASTI.sempre)) via.push(base.aggiungiTasto(t, () => { comandi[c](); }));
  const SU_SCELTE = new Set([...FIGURE.map(([d]) => d), 'punto', 'lega', 'forbici', 'diesis', 'bemolle', 'bequadro']);
  for (const [t, c] of Object.entries(TASTI.inserimento)) via.push(base.aggiungiTasto(t, () => {
    if (!stato.attiva && !(SU_SCELTE.has(c) && (/^(diesis|bemolle|bequadro)$/.test(c) ? base.scelta().some((a) => !a.pausa) : scelte().length))) return false;
    if (comandi[c]) comandi[c](); else figura(C.leggiFr(c));
  }));
  for (const l of 'abcdefg') for (const [m, o] of OTTAVE) via.push(base.aggiungiTasto(m + l, () => { if (!stato.attiva) return false; lettera(l, o); }));

  // Dopo Cmd Z il cursore torna dov'era prima dell'azione annullata.
  const passi = []; let passo = 0;
  via.push(base.su('azione', ([m], cambiato) => {
    if (!cambiato) return;
    if (m === 'undo') { const q = passi[--passo]; if (passo < 0) passo = 0; if (q) { q.dopo = base.punto(); rimetti(q.prima); } }
    else if (m === 'redo') { const q = passi[passo]; if (q) { passo++; rimetti(q.dopo); } }
    else { passi.length = passo; passi.push({ prima: base.punto(), dopo: null }); passo++; }
  }));
  function rimetti(p) { if (!stato.attiva || !p) return; stato.gruppo = null; stato.grado = null; if (base.musica()[p.voce - 1]?.[p.misura - 1]) base.mettiPunto(p); aggiorna(); }

  // ---- Pulsanti
  let barra = null; const tasti = {};
  function pulsante(nome, contenuto, titolo, f, classe = '') {
    const b = h('button', { type: 'button', title: titolo, className: classe }); b.setAttribute('aria-label', titolo); if (contenuto.startsWith('<')) b.innerHTML = contenuto; else b.textContent = contenuto;
    b.addEventListener('click', () => { f(); riquadro.tela.focus({ preventScroll: true }); }); return tasti[nome] = b;
  }
  const insieme = (nome, ...b) => { const g = h('span', { className: 'gruppo' }, ...b); g.setAttribute('role', 'group'); g.setAttribute('aria-label', nome); return g; };
  function costruisci() {
    if (!document.getElementById('editor-inserimento-stile')) document.head.append(h('style', { id: 'editor-inserimento-stile', textContent: STILE }));
    const elenco = h('span', { className: 'elenco', hidden: true }), campo = h('input', { type: 'text', placeholder: 'x:y' }); campo.setAttribute('aria-label', 'Other tuplet, for example 7:4');
    const chiudi = () => { elenco.hidden = true; tasti.gruppi.setAttribute('aria-expanded', 'false'); };
    const scelto = (t) => { chiudi(); gruppo(t); riquadro.tela.focus({ preventScroll: true }); };
    for (const r of RAPPORTI) { const b = h('button', { type: 'button', textContent: r }); b.addEventListener('click', () => scelto(r)); elenco.append(b); }
    campo.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') scelto(campo.value); if (e.key === 'Escape') { chiudi(); riquadro.tela.focus({ preventScroll: true }); } });
    elenco.append(campo);
    const apri = pulsante('gruppi', '3:2', 'Tuplet: x notes in the time of y. The selected note is the unit', () => {}); apri.setAttribute('aria-haspopup', 'true'); apri.setAttribute('aria-expanded', 'false');
    apri.addEventListener('click', () => { elenco.hidden = !elenco.hidden; apri.setAttribute('aria-expanded', String(!elenco.hidden)); });
    const fuori = (e) => { if (!elenco.hidden && !elenco.parentElement.contains(e.target)) chiudi(); }; document.addEventListener('pointerdown', fuori, true); via.push(() => document.removeEventListener('pointerdown', fuori, true));
    const unita = tasti.unita = h('select', {}, ...UNITA.map(([nome, u]) => h('option', { value: u, textContent: nome }))); unita.setAttribute('aria-label', 'Rhythmic grid');
    unita.addEventListener('change', () => { stato.unita = C.leggiFr(unita.value); aggiorna(); riquadro.tela.focus({ preventScroll: true }); });
    const mostra = tasti.griglia = h('input', { type: 'checkbox', checked: true }); mostra.addEventListener('change', () => { stato.griglia = mostra.checked; base.ridisegna(); });
    barra = h('div', { className: 'editor-inserimento', hidden: !base.acceso }); barra.setAttribute('role', 'toolbar'); barra.setAttribute('aria-label', 'Note input');
    barra.append(insieme('Input', pulsante('inserimento', 'Input', 'Note input (Shift+N)', comandi.inserimento)),
      insieme('Note value', ...FIGURE.map(([d, s, t]) => pulsante(d, s, t + tastoDi(d), () => figura(C.leggiFr(d)), 'segno figura')), pulsante('punto', '\uECB7', 'Dot (.)', comandi.punto, 'segno')),
      insieme('Accidental', ...[QUARTI[0], SEGNI[0], QUARTI[1], SEGNI[1], QUARTI[2], SEGNI[2], QUARTI[3]].map(([s, g, t, k]) => pulsante(`segno${s}`, g, `${t} (${k})`, () => segno(s), 'segno'))),
      insieme('Notes', pulsante('pausa', '\uE4E5', 'Rest (,)', comandi.pausa, 'segno'), pulsante('lega', 'Tie', 'Tie to the previous note, or the selected notes (T)', comandi.lega), pulsante('accordo', 'Chord', 'Chord: add notes at the caret (Q)', comandi.accordo), pulsante('acciaccature', '\uE560', 'Grace notes: written before the note at the caret (/)', comandi.acciaccature, 'segno'), pulsante('stanghetta', 'Grace |', 'Move the grace notes at the start of a bar before the barline, or back', comandi.stanghetta), pulsante('forza', 'Force', 'Force duration: keep the chosen note value (O)', () => { base.forza?.premi(); aggiorna(); }), pulsante('forbici', FORBICI, 'Scissors: click where to cut a note (U cuts at the caret, or the selected notes)', () => { stato.forbici = !stato.forbici; if (stato.forbici && !stato.attiva) { attiva(true); stato.forbici = true; } aggiorna(); })),
      insieme('Tuplet', apri, elenco),
      h('label', {}, mostra, 'Grid', unita));
    riquadro.tela.parentElement.before(barra);
  }
  const tastoDi = (d) => { const k = Object.entries(TASTI.inserimento).find(([, c]) => c === d)?.[0]; return k ? ` (${k})` : ''; };
  function aggiorna() {
    if (barra) {
      const premi = (n, si) => tasti[n].setAttribute('aria-pressed', String(!!si));
      premi('inserimento', stato.attiva); for (const [d] of FIGURE) premi(d, stato.attiva && d === C.testo(stato.figura)); premi('punto', stato.attiva && stato.punto);
      for (const [s] of [...SEGNI, ...QUARTI]) premi(`segno${s}`, stato.segno === s); premi('accordo', stato.accordo); premi('acciaccature', stato.grazia); premi('forbici', stato.forbici); premi('forza', base.forza?.attivo);
      for (const n of ['pausa', 'accordo', 'acciaccature']) tasti[n].disabled = !stato.attiva;
      const qui = puntoStanghetta(); premi('stanghetta', qui && calcola().grazie.get(`${qui.voce} ${qui.misura} ${C.testo(qui.posizione)}`)?.prima);
      abilita();
      const g = stato.gruppo; tasti.gruppi.textContent = g ? `${g.x}:${g.y}` : '3:2'; premi('gruppi', g); tasti.unita.value = C.testo(stato.unita);
    }
    if (!stato.attiva) fantasma = null; base.ridisegna();
  }
  // Valori, alterazioni, punto e legatura servono anche alle note scelte.
  function abilita() { const si = stato.attiva || motore.accordi(oggetto, 0).some((a) => a.scelto); for (const n of [...FIGURE.map(([d]) => d), ...[...SEGNI, ...QUARTI].map(([q]) => `segno${q}`), 'punto', 'lega']) if (tasti[n].disabled === si) tasti[n].disabled = !si; }
  if (riquadro) {
    via.push(base.aggiungiDisegno({ disegna() { if (barra) tasti.forza.setAttribute('aria-pressed', String(!!base.forza?.attivo)); if (barra && !stato.attiva && !base.ascolto?.staSuonando?.(oggetto)) abilita(); } }));
    costruisci(); aggiorna();
    via.push(base.su('acceso', (si) => { barra.hidden = !si; if (!si) attiva(false); }), () => barra.remove());
  }
  // Per le prove e per gli altri fili.
  // La griglia come la si vede: per il file delle impostazioni.
  function impostaGriglia(si, unita) {
    stato.griglia = !!si; if (UNITA.some(([, u]) => u === unita)) stato.unita = C.leggiFr(unita);
    if (tasti.griglia) tasti.griglia.checked = stato.griglia; aggiorna();
  }
  base.inserimento = { stato, comandi, attiva, impostaGriglia, leggiGriglia: () => ({ visibile: stato.griglia, unita: C.testo(stato.unita) }), scrivi, lettera, gruppo, taglia, sposta, aggancia, calcola, get attivo() { return stato.attiva; } };
  return () => { via.forEach((f) => f()); delete base.inserimento; };
}
