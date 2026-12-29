// scritte.js — testo libero sullo score, come Shift+X in Dorico: «sempre legato», un'istruzione, una nota per l'esecutore.
//
// Il dato è lo slot di bach «free text» (llll) sull'accordo o sulla pausa, un elenco per ogni testo:
//   [ below italic "sempre" "legato" ]   above o below; roman, italic, bold o bolditalic; poi le righe
// bach lo conserva, lo copia e lo annulla con la nota, ma non lo disegna: lo disegna la pagina.
// Non cambia l'ascolto. Nel MusicXML diventa <words> (esporta-editor.js).
//
//   base.scritte.apri(s)          il riquadro per scrivere; s, facoltativo, è un testo già sullo score
//   base.scritte.metti(testo, { sotto, corsivo, grassetto })   sulla prima nota scelta; { ok, errore }
//   base.scritte.elenco()         [{ voce, misura, indice, n, righe, sotto, corsivo, grassetto }]
// Con l'editor acceso un testo si sceglie con un clic; doppio clic lo riapre, frecce o mouse lo portano su un'altra
// nota, Backspace lo toglie.
import { leggi, leggiFermo } from '../script/llll.js';
import { leggiMusicaFermo } from './base.js';
import { barraDi, pulsante } from './segni.js';
import { pixel, posto, testoDi } from './tecniche.js';

export const NOME = 'free text', TIPO = '[type llll] [singleslotfortiednotes 0] [copywhensplit 0]';
const STILI = { roman: [false, false], italic: [true, false], bold: [false, true], bolditalic: [true, true] }, MASSIMO = 500;
const pulita = (t) => t.replace(/\\/g, '/').replace(/"/g, '”').replace(/[ \t]+/g, ' ').trimEnd();
const righeDi = (testo) => testo.replace(/\r/g, '').split('\n').map(pulita).join('\n').trim().split('\n');
// Un testo com'è scritto nello slot, e ritorno. Una riga vuota per bach non esiste: diventa uno spazio.
export const perSlot = (s) => `[ ${s.sotto ? 'below' : 'above'} ${s.corsivo ? (s.grassetto ? 'bolditalic' : 'italic') : s.grassetto ? 'bold' : 'roman'} ${s.righe.map((r) => `"${pulita(r) || ' '}"`).join(' ')} ]`;
export function dalloSlot(contenuto) {
  const l = [], giu = (x) => { if (!Array.isArray(x)) return; if (x[0] === 'above' || x[0] === 'below') { const stile = STILI[x[1]]; l.push({ sotto: x[0] === 'below', corsivo: !!stile?.[0], grassetto: !!stile?.[1], righe: x.slice(stile ? 2 : 1).flat(9).map((r) => testoDi(r).trim()) }); } else x.forEach(giu); };
  giu(contenuto); return l.filter((s) => s.righe.some(Boolean));
}
// Il numero dello slot, da un'intestazione «slotinfo» già letta (0: non c'è), e i tipi di tutti.
export function slotDa(testata) {
  const info = (leggi(testata).flatMap((e) => (Array.isArray(e?.[0]) ? e : [e])).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray), campo = (s, n) => testoDi(s.find((c) => c[0] === n)?.slice(1).join(' '));
  return { mio: Number(info.find((s) => campo(s, 'name') === NOME && campo(s, 'type') === 'llll')?.[0] ?? 0), tipi: new Map(info.map((s) => [Number(s[0]), campo(s, 'type')])) };
}
// I testi di un accordo di leggiMusicaFermo: ogni nota può portarne una copia.
const suoi = (a, n) => { const l = (a.note.length ? a.note : [a]).map((x) => dalloSlot(x.slot.get(n) ?? [])), visti = new Set(); return l.flat().filter((s) => { const k = perSlot(s); return !visti.has(k) && visti.add(k); }); };

export function attacca(base) {
  const { motore, oggetto, riquadro } = base, via = [];
  const testata = () => motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '';
  const uguale = (a, b) => !!a && !!b && a.voce === b.voce && a.misura === b.misura && a.indice === b.indice;
  let letto = { chiave: null, posti: [], testi: [] }, fresco = false; via.push(motore.su('cambio', (o) => { if (o === oggetto) fresco = false; }));
  function stato() {
    if (fresco) return letto; fresco = true;
    const t = testata(), corpo = (motore.chiedi(oggetto, 'dump body') ?? []).map(([, x]) => x).join(' '), chiave = t + corpo + (motore.accordi(oggetto, 0)[0]?.id ?? ''); if (chiave === letto.chiave) return letto;
    const mio = t.includes(NOME) ? slotDa(t).mio : 0, ids = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce);
    if (!mio) return letto = { chiave, posti: [], testi: [] };
    const posti = leggiMusicaFermo(corpo).flatMap((voce, v) => { let i = 0; return voce.flatMap((m) => m.accordi).map((a) => ({ voce: v + 1, misura: a.misura, indice: a.indice, posizione: a.posizione, pausa: a.pausa, id: a.pausa ? null : ids.get(v + 1)?.[i++]?.id, testi: suoi(a, mio) })); });
    return letto = { chiave, posti, testi: posti.flatMap((p) => p.testi.map((s, n) => ({ ...s, voce: p.voce, misura: p.misura, indice: p.indice, n, dove: p }))) };
  }

  // ---- Scrivere: un solo passo di annulla
  const no = (errore, muto) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; };
  function scrivi(cambi, muto) {   // cambi: [[posto, testi], …]
    const { mio, tipi } = slotDa(testata()), messaggi = []; let n = mio;
    if (!n) {
      for (let k = 30; k > 0 && !n; k--) if ((tipi.get(k) ?? 'none') === 'none') n = k;
      if (!n) return no('No free slot: free one of the 30 slots', muto);
      messaggi.push(`score [slotinfo [${n} [name "${NOME}"] ${TIPO}]]`);
    }
    const scelti = base.scelta();
    for (const [p, testi] of cambi) messaggi.push('unsel all', `sel chord ${p.voce} ${p.misura} ${p.indice}`, testi.length ? `setslot [${n} ${testi.map(perSlot).join(' ')}]` : `eraseslot ${n}`);
    const r = base.azione([...messaggi, 'unsel all'], { muto: true }); if (!r.ok) return no(r.errore, muto);
    base.scegli(scelti); fresco = false; base.ridisegna(); return r;
  }
  const testiA = (p) => { const { mio } = slotDa(testata()), a = base.musica()[p.voce - 1]?.[p.misura - 1]?.accordi[p.indice - 1]; return a && mio ? suoi(a, mio) : []; };
  function metti(testo, { sotto = false, corsivo = false, grassetto = false } = {}, vecchio = null, muto = false) {
    const righe = righeDi(testo), p = vecchio ?? base.scelta()[0];
    if (!p) return no('Select a note or a rest first', muto);
    if (testo.length > MASSIMO) return no(`Too long: at most ${MASSIMO} characters`, muto);
    const ora = testiA(p), nuovo = { righe, sotto, corsivo, grassetto }, vuoto = !righe.some(Boolean);
    if (vuoto && !vecchio) return no('Empty text', muto);
    if (vecchio) ora.splice(vecchio.n, 1, ...(vuoto ? [] : [nuovo])); else ora.push(nuovo);
    return scrivi([[p, ora]], muto);
  }
  // Porta il testo scelto su un'altra nota o pausa della voce, o lo toglie (null).
  function porta(meta) {
    const s = scelta && stato().testi.find((t) => uguale(t, scelta) && t.n === scelta.n); if (!s || (meta && uguale(s, meta))) return false;
    const resto = testiA(s); resto.splice(s.n, 1); const li = meta ? [...testiA(meta), s] : [];
    if (!scrivi([[s, resto], ...(meta ? [[meta, li]] : [])]).ok) return false;
    scegli(meta && { ...meta, n: li.length - 1 }); return true;
  }

  // ---- Disegno e mouse
  let caselle = [], scelta = null, tirata = null, finestra = null;
  const scegli = (s) => { if (!s && !scelta) return; scelta = s && { voce: s.voce, misura: s.misura, indice: s.indice, n: s.n }; riquadro?.livello.chiedi(); };
  const casella = (x, y) => (base.acceso ? caselle.findLast((k) => x >= k.x0 - 2 && x <= k.x1 + 2 && y >= k.y0 - 2 && y <= k.y1 + 2) ?? null : null);
  const delSuoRigo = (s) => stato().posti.filter((p) => p.voce === s.voce);
  const righiDi = () => leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1);
  const carattere = (s, sp) => `${s.corsivo ? 'italic ' : ''}${s.grassetto ? 'bold ' : ''}${2.1 * sp}px "Times New Roman", serif`;
  const prova = globalThis.document?.createElement('canvas').getContext('2d');
  const misura = (c, s, sp) => { c.font = carattere(s, sp); return { largo: Math.max(...s.righe.map((r) => c.measureText(r).width)), riga: 2.3 * sp, alto: 2.3 * sp * s.righe.length }; };
  // Dove sta una nota o una pausa: { x, su, giu, sp, y0, y1 }.
  function luogo(p, righi) {
    const r = righi[p.voce - 1]?.[p.misura - 1]?.[1]?.map(Number), q = base.posto(p); if (!r || !Number.isFinite(q?.x)) return null;
    const sp = (r[1] - r[0]) / 4 || 5, a = p.id == null ? null : motore.posizioni(oggetto, p.id, p.id).accordi.find((x) => x.id === p.id);
    if (!a?.note.length) return { x: q.x - .6 * sp, su: r[0], giu: r[1], sp, y0: r[0], y1: r[1] };
    const teste = a.note.map((t) => t[1]), cime = [...teste.flatMap((y) => [y - sp / 2, y + sp / 2]), ...(a.gambo && Number.isFinite(a.punta) ? [a.punta] : [])];
    return { x: a.note[0][0] - .6 * sp, su: Math.min(r[0], ...cime), giu: Math.max(r[1], ...cime), sp, y0: r[0], y1: r[1] };
  }
  // Il posto che serve fuori dal rigo, per spazio.js. Una stima dalla nota: il posto vero lo cerca il disegno, dopo.
  const ingombro = () => {
    const { testi } = stato(); if (!testi.length || !prova) return []; const righi = righiDi();
    return testi.flatMap((s) => { const q = luogo(s.dove, righi); if (!q) return []; const m = misura(prova, s, q.sp); return [{ voce: s.voce, x0: q.x, x1: q.x + m.largo, ...(s.sotto ? { y0: q.giu, y1: q.giu + m.alto + q.sp } : { y0: q.su - m.alto - q.sp, y1: q.su }) }]; });
  };
  if (base.spazio) { base.spazio.ingombri.add(ingombro); via.push(() => base.spazio?.ingombri.delete(ingombro)); }

  function disegna(c, w, h) {
    caselle = []; const { testi } = stato(); if (!testi.length) return;
    const righi = righiDi(), d = c.getTransform().a, ostacoli = { immagine: null, presi: [] }, posati = [];
    const bordo = motore.posizioni(oggetto, 1, 1).sinistra ?? 0;
    c.save(); c.beginPath(); c.rect(bordo - 2, 0, w, h); c.clip(); c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    c.strokeStyle = `rgb(${(motore.leggi(oggetto, 'bgcolor') ?? '1 1 1').split(' ').slice(0, 3).map((x) => Math.round(Number(x) * 255))})`;
    for (const s of testi) {
      const mio = uguale(s, scelta) && s.n === scelta.n, q = luogo(mio && tirata?.meta ? tirata.meta : s.dove, righi); if (!q || q.x > w || q.x < bordo - w) continue;
      const m = misura(c, s, q.sp); if (q.x + m.largo < bordo) continue;
      ostacoli.immagine ??= pixel(riquadro.tela, c.canvas);
      const altri = righi.map((v) => v[s.misura - 1]?.[1]?.map(Number)).filter(Boolean), spazio = .4 * q.sp;
      const fine = s.sotto ? Math.min(h, ...altri.map((r) => r[0]).filter((y) => y > q.y1)) : Math.max(0, ...altri.map((r) => r[1]).filter((y) => y < q.y0));
      const y = posto({ x: q.x, largo: m.largo, alto: m.alto, spazio, sotto: s.sotto, da: s.sotto ? q.giu + spazio : q.su - spazio, fine, d }, ostacoli);
      posati.push({ s, mio, m, q, y });
    }
    for (const { s, mio, m, q, y } of posati) {
      c.font = carattere(s, q.sp); c.lineWidth = .4 * q.sp; c.fillStyle = mio && !base.perImmagine ? '#b020c0' : '#000';
      s.righe.forEach((r, i) => { const Y = y + m.riga * (i + .76); c.strokeText(r, q.x, Y); c.fillText(r, q.x, Y); });
      caselle.push({ x0: q.x, x1: q.x + m.largo, y0: y, y1: y + m.alto, s });
    }
    c.restore();
  }
  const gesti = {
    giu(x, y, e) {
      if (e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
      const k = casella(x, y); if (!k) { scegli(null); return false; }
      motore.invia(oggetto, 0, 'unsel all'); motore.avanza(0); scegli(k.s); tirata = { x, mossa: false, meta: null }; return true;
    },
    trascina(x) {
      if (!tirata) return; tirata.mossa ||= Math.abs(x - tirata.x) > 4; if (!tirata.mossa) return;
      tirata.mete ??= delSuoRigo(scelta).map((n) => ({ n, x: base.posto(n)?.x })).filter((m) => Number.isFinite(m.x));
      tirata.meta = tirata.mete.reduce((a, b) => (!a || Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), null)?.n ?? null; riquadro.livello.chiedi();
    },
    su(x, y, e) { const t = tirata; tirata = null; if (t?.meta && e.type !== 'pointercancel') porta(t.meta); riquadro.livello.chiedi(); },
    muove: (x, y) => (casella(x, y) ? 'grab' : false),
    doppio(x, y) { const k = casella(x, y); if (!k) return false; tirata = null; apri(k.s); return true; },
    prima(e) {
      if (!scelta || !base.acceso || finestra || /^(Shift|Alt|Control|Meta)/.test(e.key)) return false;
      if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || !/^(ArrowLeft|ArrowRight|Backspace|Delete|Escape|Enter)$/.test(e.key)) { scegli(null); return false; }
      e.stopImmediatePropagation(); e.preventDefault?.();
      if (e.key === 'Escape') scegli(null);
      else if (e.key === 'Enter') { const s = stato().testi.find((t) => uguale(t, scelta) && t.n === scelta.n); if (s) apri(s); }
      else if (/^Arrow/.test(e.key)) { const l = delSuoRigo(scelta), meta = l[l.findIndex((n) => uguale(n, scelta)) + (e.key === 'ArrowLeft' ? -1 : 1)]; if (meta) porta(meta); }
      else porta(null);
      return true;
    },
  };

  // ---- Il riquadro per scrivere: Invio conferma, Shift+Invio va a capo, Esc annulla
  function chiudi() { if (!finestra) return; const f = finestra; finestra = null; f.remove(); riquadro.tela.focus({ preventScroll: true }); }
  function apri(vecchio = null) {
    if (!riquadro) return; chiudi();
    const p = vecchio ?? base.scelta()[0]; if (!p) { base.avvisa('Select a note or a rest first'); return; }
    const h = (tipo, stile, resto = {}) => { const e = Object.assign(document.createElement(tipo), resto); e.style.cssText = stile; return e; };
    const f = h('div', 'position:fixed;z-index:50;display:flex;flex-direction:column;gap:4px;padding:6px;background:#fff;color:#111;border:1px solid #888;border-radius:6px;box-shadow:0 2px 8px #0003;font:12px/1.3 system-ui,sans-serif', { className: 'cbach-popover cbach-testo' });
    const campo = h('textarea', 'width:210px;font:14px "Times New Roman",serif;padding:3px 4px;resize:both', { rows: 2, value: vecchio?.righe.join('\n') ?? '', placeholder: 'sempre legato', spellcheck: false }), riga = h('div', 'display:flex;gap:10px;align-items:center'), nota = h('div', 'color:#b00020;max-width:210px');
    const scelte = [['Italic', 'corsivo'], ['Bold', 'grassetto'], ['Below', 'sotto']].map(([nome, chiave]) => { const l = h('label', 'display:flex;gap:3px;align-items:center'), b = h('input', 'margin:0', { type: 'checkbox', checked: !!vecchio?.[chiave] }); l.append(b, nome); riga.append(l); return [chiave, b]; });
    const ok = h('button', 'margin-left:auto', { type: 'button', textContent: 'OK' }); riga.append(ok);
    campo.setAttribute('aria-label', 'Text'); nota.setAttribute('role', 'alert');
    f.append(h('div', '', { textContent: 'Text' }), campo, riga, nota, h('div', 'color:#777;font-size:11px', { textContent: 'Enter: done. Shift+Enter: new line. Esc: cancel.' }));
    const fatto = () => { const r = metti(campo.value, Object.fromEntries(scelte.map(([k, b]) => [k, b.checked])), vecchio, true); if (r.ok) { chiudi(); scegli(null); } else nota.textContent = r.errore; };
    for (const tipo of ['keydown', 'keyup', 'keypress', 'pointerdown', 'dblclick']) f.addEventListener(tipo, (e) => e.stopPropagation());
    f.addEventListener('keydown', (e) => { if (e.isComposing) return; if (e.key === 'Escape') { e.preventDefault(); chiudi(); } else if (e.key === 'Enter' && !e.shiftKey && e.target === campo) { e.preventDefault(); fatto(); } });
    ok.addEventListener('click', fatto);
    riquadro.tela.parentElement.append(f); finestra = f;
    const r = riquadro.tela.getBoundingClientRect(), q = base.posto(p) ?? { x: 8, y0: 0 }, sopra = r.top + q.y0 - f.offsetHeight - 6;
    f.style.left = `${Math.max(0, Math.min(r.left + q.x, window.innerWidth - f.offsetWidth - 4))}px`;
    f.style.top = `${Math.max(0, Math.min(sopra >= 0 ? sopra : r.top + q.y0 + 60, window.innerHeight - f.offsetHeight - 4))}px`;
    campo.focus({ preventScroll: true }); campo.select();
  }

  if (riquadro) {
    via.push(riquadro.livello.aggiungi({ disegna, ...gesti }), base.aggiungiTasto('Shift+X', () => { apri(); }), base.su('acceso', (si) => { if (!si) chiudi(); riquadro.livello.chiedi(); }), chiudi);
    const b = barraDi(base); if (b) { const p = pulsante('Text…', 'Free text on the selected note or rest (Shift+X)', () => { apri(); }); b.append(p); via.push(() => p.remove()); }
  }
  base.scritte = { elenco: () => stato().testi.map(({ dove, ...s }) => s), metti, porta, apri, chiudi, caselle: () => caselle, scelta: () => scelta };
  return () => { via.forEach((f) => f()); delete base.scritte; };
}
