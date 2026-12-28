// teste.js — teste di nota definite dalla persona. Stanno nel brano, in «noteheadinfo» di bach, e bach le disegna da sé;
// la nota ne porta il nome nello slot 23, come per le teste di bach.
//
//   base.teste.elenco()      [{ nome, nera, bianca, intera }] (codici Bravura)
//   base.teste.salva(lista)  { ok, errore }; le note con una testa tolta tornano normali (un annulla)
//   base.teste.apri()        la finestra «Edit Noteheads»
//   base.teste.vuota()       il nome di una testa che non si vede ma occupa il posto di una testa: la definisce se manca
//
// Come per le tecniche, bach non annulla le definizioni.
import { leggi } from '../script/llll.js';
import { testoDi } from './tecniche.js';
import { centra } from './tecniche-finestra.js';
import { GLIFI } from './glifi.js';

const SLOT = '23', FONT = 'Bravura', GRUPPI = ['Noteheads', 'Techniques noteheads'];
// Di quanto bach va corretto perché una testa Bravura a 24 punti stia sul suo grado (misurato).
const ALZA = 18, LARGA = 8;
// Per le acciaccature senza testa di un glissando: con «none» di bach la testa è larga zero e le note si stringono.
export const VUOTA = 'nascosta';
const DEF_VUOTA = `[ [ fullname "${VUOTA}" ] [ shortname "${VUOTA}" ] [ font ${FONT} ] [ basept 24 ] [ char 32 32 32 32 ] [ width 7.5 ] ]`;
const DI_BACH = ['default', 'none', 'diamond', 'cross', 'triangle', 'square', 'rhombus', 'plus', 'accent', 'ghost', 'nascosta'];
const campo = (l, n) => l.find((e) => Array.isArray(e) && e[0] === n)?.slice(1) ?? [];
const perBach = (t) => `[ [ fullname "${t.nome}" ] [ shortname "${t.nome}" ] [ font ${FONT} ] [ basept 24 ] [ char ${t.nera} ${t.bianca} ${t.intera} ${t.intera} ] [ yshift ${ALZA} ] [ width ${LARGA} ] ]`;

export function controllaTeste(lista) {
  const visti = new Set(DI_BACH);
  for (const [indice, t] of lista.entries()) {
    const no = (errore) => ({ indice, errore }), n = t.nome.trim().toLowerCase();
    if (!/^[a-z][a-z0-9 _-]{0,39}$/.test(n)) return no('Name: start with a letter; letters, digits, spaces, - and _');
    if (visti.has(n)) return no(`“${t.nome.trim()}” is already used`);
    if (!t.nera || !t.bianca || !t.intera) return no('Choose a symbol for quarter, half and whole');
    visti.add(n);
  }
  return null;
}

export function creaTeste(base) {
  const { motore, oggetto } = base;
  const definite = () => {
    const t = leggi(motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? ''), info = t.find((e) => Array.isArray(e) && e[0] === 'noteheadinfo') ?? [];
    return info.slice(1).filter(Array.isArray).map((l) => { const c = campo(l, 'char').map(Number); 
    // bach non ripete in coda un segno uguale al precedente.
    return { nome: testoDi(campo(l, 'fullname')[0]), nera: c[0], bianca: c[1] ?? c[0], intera: c[2] ?? c[1] ?? c[0] }; }).filter((t) => t.nome);
  };
  const elenco = () => definite().filter((t) => t.nome !== VUOTA);
  const haVuota = () => definite().some((t) => t.nome === VUOTA);
  function definisci(lista, vuota) {
    const voci = [...lista.map(perBach), ...(vuota ? [DEF_VUOTA] : [])];
    motore.invia(oggetto, 0, 'inhibitundo 1');
    try { motore.invia(oggetto, 0, `score [ noteheadinfo ${voci.join(' ') || '0'} ]`); motore.avanza(0); } finally { motore.invia(oggetto, 0, 'inhibitundo 0'); }
  }
  function vuota() { if (!haVuota()) definisci(elenco(), true); return VUOTA; }
  function salva(nuovo) {
    const lista = nuovo.map((t) => ({ ...t, nome: t.nome.trim() })), male = controllaTeste(lista); if (male) return { ok: false, ...male };
    const restano = new Set(lista.map((t) => t.nome)), tolte = new Set(elenco().map((t) => t.nome).filter((n) => !restano.has(n)));
    const messaggi = [];
    if (tolte.size) base.musica().forEach((voce, v) => voce.forEach((m, b) => m.accordi.forEach((a, i) => a.note.forEach((n, k) => {
      if (tolte.has(testoDi((n.slot.get(23) ?? [])[0]))) messaggi.push('unsel all', `sel note ${v + 1} ${b + 1} ${i + 1} ${k + 1}`, `eraseslot ${SLOT}`);
    }))));
    if (messaggi.length) { const scelti = base.scelta(), r = base.azione(messaggi); if (!r.ok) return r; base.scegli(scelti); }
    definisci(lista, haVuota());
    base.ridisegna(); return { ok: true };
  }
  return { elenco, salva, vuota, apri: () => apriFinestra(base) };
}

// ---- La finestra: nulla cambia fino a OK.
const SEGNI = () => GLIFI[FONT].filter((g) => GRUPPI.includes(g.nome)).flatMap((g) => g.segni);
const QUALI = [['nera', 'Quarter and shorter'], ['bianca', 'Half'], ['intera', 'Whole and longer']];
let aperta = null;
function apriFinestra(base) {
  if (aperta) return aperta;
  const lista = base.teste.elenco().map((t) => ({ ...t })), segni = SEGNI(); let scelta = lista.length ? 0 : -1, quale = 'nera';
  const h = (tag, p = {}, ...figli) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v); e.append(...figli); return e; };
  const disegno = (codice, lato) => { const c = h('canvas', { 'aria-hidden': 'true' }); c.style.cssText = `width:${lato}px;height:${lato}px`; if (codice) centra(c, FONT, codice, lato); return c; };
  const errore = h('div', { role: 'alert', style: 'flex:1;color:#b00020' }), elenco = h('div', { role: 'group', 'aria-label': 'Noteheads', style: 'display:flex;flex-wrap:wrap;gap:4px' });
  const nome = h('input', { type: 'text', 'aria-label': 'Name', autocomplete: 'off', spellcheck: 'false', oninput: () => { lista[scelta].nome = nome.value; mostraElenco(); } });
  const durate = h('div', { role: 'group', 'aria-label': 'Duration', style: 'display:flex;gap:4px;flex-wrap:wrap' });
  const griglia = h('div', { role: 'group', 'aria-label': 'Symbols', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr));gap:3px;height:190px;overflow:auto;border:1px solid #ccc;padding:3px' });
  const togli = h('button', { type: 'button', onclick: () => { lista.splice(scelta, 1); scegli(Math.min(scelta, lista.length - 1)); } }, 'Delete');
  const nuova = h('button', { type: 'button', onclick: () => { let n = 'new head', i = 2; while (lista.some((t) => t.nome === n)) n = `new head ${i++}`; lista.push({ nome: n, nera: 0xE0A9, bianca: 0, intera: 0 }); completa(lista.at(-1)); quale = 'nera'; scegli(lista.length - 1); nome.select(); } }, 'New');
  const corpo = h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, h('label', {}, 'Name ', nome), durate, griglia);
  const finestra = h('dialog', { 'aria-label': 'Edit Noteheads', style: 'width:min(560px,96vw);max-height:94vh;box-sizing:border-box;border:1px solid #888;border-radius:6px;background:#fff;color:#111;font:13px Arial,Helvetica,sans-serif' },
    h('h2', { style: 'margin:0 0 8px;font-size:14px' }, 'Edit Noteheads'), elenco, h('div', { style: 'display:flex;gap:4px;margin:6px 0' }, nuova, togli), corpo,
    h('footer', { style: 'display:flex;gap:8px;margin-top:8px;align-items:center' }, errore, h('button', { type: 'button', onclick: () => finestra.close() }, 'Cancel'), h('button', { type: 'button', onclick: conferma }, 'OK')));
  // Dal segno nero si indovinano la metà e l'intero con lo stesso nome; altrimenti resta lo stesso segno.
  function completa(t) {
    const n = segni.find((s) => s.codice === t.nera)?.nome ?? '';
    for (const [k, p] of [['bianca', 'half'], ['intera', 'whole']]) t[k] = segni.find((s) => /black/i.test(n) && s.nome.toLowerCase() === n.toLowerCase().replace('black', p))?.codice ?? t.nera;
  }
  function mostraElenco() { elenco.replaceChildren(...lista.map((t, i) => h('button', { type: 'button', 'aria-pressed': String(i === scelta), style: `display:flex;align-items:center;gap:4px;${i === scelta ? 'background:#fff3b0' : ''}`, onclick: () => scegli(i) }, disegno(t.nera, 24), t.nome || '(no name)'))); if (!lista.length) elenco.append('No custom noteheads in this score yet. New adds one.'); }
  function mostraDurate() { durate.replaceChildren(...QUALI.map(([k, testo]) => h('button', { type: 'button', 'aria-pressed': String(k === quale), style: `display:flex;align-items:center;gap:4px;${k === quale ? 'background:#ffe566' : ''}`, onclick: () => { quale = k; mostraDurate(); mostraGriglia(); } }, disegno(lista[scelta]?.[k], 28), testo))); }
  function mostraGriglia() {
    griglia.replaceChildren(...segni.map((s) => h('button', { type: 'button', title: s.nome, 'aria-label': s.nome, 'aria-pressed': String(lista[scelta]?.[quale] === s.codice), style: `height:40px;padding:0;display:grid;place-items:center;border:1px solid #ddd;background:${lista[scelta]?.[quale] === s.codice ? '#ffe566' : '#fff'}`,
      onclick: () => { const t = lista[scelta]; t[quale] = s.codice; if (quale === 'nera') completa(t); const su = griglia.scrollTop; mostraElenco(); mostraDurate(); mostraGriglia(); griglia.scrollTop = su; } }, disegno(s.codice, 34))));
  }
  function scegli(i) { scelta = i; const t = lista[i]; corpo.style.display = t ? 'flex' : 'none'; togli.disabled = !t; errore.textContent = ''; mostraElenco(); if (t) { nome.value = t.nome; mostraDurate(); mostraGriglia(); } }
  function conferma() { const r = base.teste.salva(lista); if (!r.ok) { if (r.indice >= 0) scegli(r.indice); errore.textContent = r.errore; return; } finestra.close(); }
  finestra.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target === nome) { e.preventDefault(); conferma(); } });
  finestra.addEventListener('close', () => { finestra.remove(); aperta = null; base.riquadro?.tela.focus({ preventScroll: true }); });
  document.body.append(finestra); finestra.showModal(); scegli(scelta);
  return aperta = finestra;
}

export function attacca(base) {
  base.teste = creaTeste(base);
  return () => { aperta?.close(); delete base.teste; };
}
