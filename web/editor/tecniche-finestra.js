// tecniche-finestra.js — la finestra «Edit Playing Techniques»: a sinistra le tecniche del brano, a destra quella scelta.
// Nulla cambia fino a OK; Cancel ed Esc lasciano tutto com'era. Chi salva è tecniche.js.
import { FONT, controlla } from './tecniche.js';
import { GLIFI } from './glifi.js';

const STILE = `
.cbach-tecniche { width: min(820px, 96vw); max-height: 94vh; box-sizing: border-box; padding: 0; border: 1px solid #888; border-radius: 6px; background: #fff; color: #111; font: 13px Arial, Helvetica, sans-serif; }
.cbach-tecniche[open] { display: flex; flex-direction: column; }
.cbach-tecniche::backdrop { background: #0004; }
.cbach-tecniche h2 { margin: 0; padding: 8px 12px; font-size: 14px; background: #ffe566; }
.cbach-tecniche .corpo { display: grid; grid-template-columns: 210px 1fr; min-height: 0; overflow: auto; }
.cbach-tecniche .sinistra { display: flex; flex-direction: column; border-right: 1px solid #ccc; min-height: 0; }
.cbach-tecniche .elenco { flex: 1; min-height: 140px; overflow: auto; margin: 0; padding: 0; list-style: none; }
.cbach-tecniche .elenco button { display: flex; gap: 8px; align-items: center; width: 100%; min-height: 30px; padding: 2px 8px; border: 0; border-bottom: 1px solid #eee; background: none; color: inherit; text-align: left; font: inherit; overflow-wrap: anywhere; }
.cbach-tecniche .elenco button[aria-pressed=true] { background: #fff3b0; }
.cbach-tecniche .elenco .segno { flex: 0 0 26px; text-align: center; font-size: 18px; line-height: 26px; height: 26px; overflow: hidden; }
.cbach-tecniche .azioni { display: flex; gap: 4px; padding: 6px; border-top: 1px solid #ccc; }
.cbach-tecniche .vuoto { padding: 10px; color: #555; }
.cbach-tecniche .destra { display: grid; grid-template-columns: max-content 1fr; gap: 8px 10px; align-content: start; align-items: center; margin: 0; padding: 10px 12px; border: 0; min-width: 0; }
.cbach-tecniche .destra > canvas, .cbach-tecniche .destra > .glifi, .cbach-tecniche .destra > .nome { grid-column: 1 / -1; }
.cbach-tecniche canvas { width: 100%; height: 110px; border: 1px solid #ccc; box-sizing: border-box; }
.cbach-tecniche input[type=text], .cbach-tecniche input[type=search], .cbach-tecniche select { width: 100%; box-sizing: border-box; height: 26px; font: inherit; }
.cbach-tecniche .scelte { display: flex; gap: 14px; }
.cbach-tecniche .glifi { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 3px; height: 190px; overflow: auto; align-content: start; border: 1px solid #ccc; padding: 3px; }
.cbach-tecniche .glifi button { height: 46px; padding: 0; border: 1px solid #ddd; background: #fff; color: #111; overflow: hidden; display: grid; place-items: center; }
.cbach-tecniche .glifi button[aria-pressed=true] { background: #ffe566; border-color: #7a5c00; }
.cbach-tecniche .glifi canvas { width: 40px; height: 40px; border: 0; }
.cbach-tecniche .nome { min-height: 16px; color: #555; }
.cbach-tecniche footer { display: flex; gap: 8px; align-items: center; justify-content: flex-end; padding: 8px 12px; border-top: 1px solid #ccc; }
.cbach-tecniche [role=alert] { flex: 1; color: #b00020; }
@media (max-width: 620px) { .cbach-tecniche .corpo { grid-template-columns: 1fr; } .cbach-tecniche .sinistra { border-right: 0; border-bottom: 1px solid #ccc; } }
`;
function h(tag, proprieta = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(proprieta)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v);
  e.append(...figli); return e;
}
const segnoDi = (codice) => String.fromCodePoint(codice);
// Un segno al centro della sua casella, rimpicciolito se non ci sta: ogni font ha altezze sue.
export function centra(tela, font, codice, lato = 40) {
  const d = window.devicePixelRatio || 1, c = tela.getContext('2d'); tela.width = tela.height = lato * d; c.scale(d, d);
  c.font = `34px "${font}"`; let q = c.measureText(segnoDi(codice)); const k = Math.min(1, (lato - 6) / Math.max(1, q.actualBoundingBoxLeft + q.actualBoundingBoxRight, q.actualBoundingBoxAscent + q.actualBoundingBoxDescent));
  c.font = `${34 * k}px "${font}"`; q = c.measureText(segnoDi(codice));
  c.fillText(segnoDi(codice), (lato + q.actualBoundingBoxLeft - q.actualBoundingBoxRight) / 2, (lato + q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2);
}

let aperta = null;
export function apriFinestra(base, tecniche) {
  if (aperta) return aperta;
  const lista = tecniche.elenco().map((t) => ({ ...t, simbolo: t.codice > 0, vecchio: t.nome })); let scelta = lista.length ? 0 : -1;
  const attuale = () => lista[scelta];

  const errore = h('div', { role: 'alert' }), elenco = h('ul', { class: 'elenco', 'aria-label': 'Playing techniques' });
  const nome = h('input', { type: 'text', 'aria-label': 'Name', autocomplete: 'off', spellcheck: 'false', oninput: () => { attuale().nome = nome.value; mostraElenco(); anteprima(); } });
  const breve = h('input', { type: 'text', 'aria-label': 'Popover text', autocomplete: 'off', spellcheck: 'false', oninput: () => { attuale().breve = breve.value; } });
  const radio = (gruppo, testo, valore, f) => h('label', {}, h('input', { type: 'radio', name: gruppo, value: valore, onchange: f }), ` ${testo}`);
  const tipo = h('div', { class: 'scelte', role: 'radiogroup', 'aria-label': 'Type' }, radio('cbach-tipo', 'Text', 'testo', cambiaTipo), radio('cbach-tipo', 'Glyph', 'segno', cambiaTipo));
  const ordine = h('input', { type: 'number', min: '0', max: '99', step: '1', 'aria-label': 'Tucking index', title: 'Stacking order: lower is closer to the staff', oninput: () => { attuale().ordine = Math.max(0, Math.min(99, Math.round(Number(ordine.value)) || 0)); } });
  const lato = h('div', { class: 'scelte', role: 'radiogroup', 'aria-label': 'Placement' }, radio('cbach-lato', 'Above', 'sopra', cambiaLato), radio('cbach-lato', 'Below', 'sotto', cambiaLato));
  const font = h('select', { 'aria-label': 'Font', onchange: () => { attuale().font = font.value; attuale().codice = 0; mostraGruppi(); mostraGlifi(); mostraElenco(); anteprima(); } }, ...FONT.map((f) => new Option(f, f)));
  const gruppo = h('select', { 'aria-label': 'Range', onchange: () => { cerca.value = ''; mostraGlifi(); } }), cerca = h('input', { type: 'search', 'aria-label': 'Search symbols', placeholder: 'Search all ranges', oninput: () => mostraGlifi() });
  const glifi = h('div', { class: 'glifi', role: 'group', 'aria-label': 'Symbols' }), quale = h('div', { class: 'nome', 'aria-live': 'polite' }), tela = h('canvas', { role: 'img', 'aria-label': 'Preview' });
  const riga = (testo, c) => [h('span', {}, testo), c], perSegno = [...riga('Font', font), ...riga('Range', gruppo), ...riga('Search', cerca), glifi, quale];
  const destra = h('fieldset', { class: 'destra' }, ...riga('Name', nome), ...riga('Popover text', breve), tela, ...riga('Type', tipo), ...riga('Placement', lato), ...riga('Tucking index', ordine), ...perSegno);
  const togli = h('button', { type: 'button', onclick: () => { lista.splice(scelta, 1); scegli(Math.min(scelta, lista.length - 1)); } }, 'Delete'), copia = h('button', { type: 'button', onclick: () => aggiungi({ ...attuale(), nome: libero(attuale().nome), breve: '' }) }, 'Duplicate');
  const finestra = h('dialog', { class: 'cbach-tecniche', 'aria-label': 'Edit Playing Techniques' },
    h('style', {}, STILE), h('h2', {}, 'Edit Playing Techniques'),
    h('div', { class: 'corpo' }, h('div', { class: 'sinistra' }, elenco, h('div', { class: 'azioni' }, h('button', { type: 'button', onclick: () => aggiungi(nuova()) }, 'New'), copia, togli)), destra),
    h('footer', {}, errore, h('button', { type: 'button', onclick: () => finestra.close() }, 'Cancel'), h('button', { type: 'button', onclick: conferma }, 'OK')));

  const libero = (n) => { const usati = new Set(lista.map((t) => t.nome.toLowerCase())); let k = n, i = 2; while (usati.has(k.toLowerCase())) k = `${n} ${i++}`; return k; };
  // Una tecnica nuova prende il testo della nota scelta, se non è già associato.
  function nuova() {
    const testo = base.scelta().flatMap((a) => a.accordo.note.map(tecniche.testoSlot)).find((t) => t && !/["\\]/.test(t) && !lista.some((x) => x.nome === t));
    return { nome: testo ?? libero('new technique'), breve: '', font: FONT[0], codice: 0, simbolo: true, sotto: false, ordine: 0 };
  }
  function aggiungi(t) { lista.push({ ...t, vecchio: null }); scegli(lista.length - 1); nome.focus(); nome.select(); }
  function cambiaTipo(e) { attuale().simbolo = e.target.value === 'segno'; mostraTipo(); mostraElenco(); anteprima(); }
  function cambiaLato(e) { attuale().sotto = e.target.value === 'sotto'; anteprima(); }
  function mostraTipo() { for (const e of perSegno) e.hidden = !attuale()?.simbolo; if (attuale()?.simbolo && !glifi.childElementCount) mostraGlifi(); }
  function mostraElenco() {
    elenco.replaceChildren(...lista.map((t, i) => {
      const s = h('span', { class: 'segno', 'aria-hidden': 'true' }); if (t.simbolo && t.codice) { const c = h('canvas'); c.style.cssText = 'width:26px;height:26px;border:0'; centra(c, t.font, t.codice, 26); s.append(c); } else s.textContent = t.simbolo ? '?' : 'T';
      return h('li', {}, h('button', { type: 'button', 'aria-pressed': String(i === scelta), onclick: () => scegli(i) }, s, t.nome || '(no name)'));
    }));
    if (!lista.length) elenco.append(h('li', { class: 'vuoto' }, 'No techniques in this score yet. New adds one.'));
  }
  function mostraGruppi() { gruppo.replaceChildren(...GLIFI[attuale().font].map((g, i) => new Option(g.nome, i))); const c = attuale().codice, i = GLIFI[attuale().font].findIndex((g) => g.segni.some((s) => s.codice === c)); gruppo.value = String(Math.max(0, i)); }
  const nomeSegno = () => { const t = attuale(); return GLIFI[t.font].flatMap((g) => g.segni).find((s) => s.codice === t.codice)?.nome ?? ''; };
  function mostraGlifi() {
    const t = attuale(); if (!t) return; const f = t.font, parole = cerca.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const trovati = parole.length ? GLIFI[f].flatMap((g) => g.segni).filter((s) => parole.every((p) => s.nome.toLowerCase().includes(p))) : GLIFI[f][Number(gruppo.value)]?.segni ?? [], visti = trovati.slice(0, 300);
    glifi.replaceChildren(...visti.map((s) => {
      const c = h('canvas', { 'aria-hidden': 'true' }); centra(c, f, s.codice);
      return h('button', { type: 'button', title: s.nome, 'aria-label': s.nome, 'aria-pressed': String(s.codice === t.codice), onclick: (e) => { t.codice = s.codice; for (const x of glifi.children) x.setAttribute('aria-pressed', String(x === e.currentTarget)); quale.textContent = s.nome; mostraElenco(); anteprima(); } }, c);
    }));
    quale.textContent = trovati.length > visti.length ? `${visti.length} of ${trovati.length} symbols: type more to narrow the search` : trovati.length ? nomeSegno() : 'No symbol with this name';
  }
  function anteprima() {
    const t = attuale(), d = window.devicePixelRatio || 1, w = tela.clientWidth, H = tela.clientHeight; if (!w) return; tela.width = w * d; tela.height = H * d;
    if (!t) return;
    const c = tela.getContext('2d'), sp = 8, y0 = H / 2 - 2 * sp, x = w / 2; c.scale(d, d); c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x - 90, y0 + i * sp); c.lineTo(x + 90, y0 + i * sp); c.stroke(); }
    c.font = `${4 * sp}px Bravura`; c.fillText(t.sotto ? '\uE1D5' : '\uE1D6', x - .6 * sp, y0 + (t.sotto ? 2.5 : 1.5) * sp);
    if (t.simbolo && !t.codice) return;
    c.font = t.simbolo ? `${4 * sp}px "${t.font}"` : `${1.7 * sp}px Arial`;
    const s = t.simbolo ? segnoDi(t.codice) : t.nome, q = c.measureText(s), X = t.simbolo ? x - (q.actualBoundingBoxRight - q.actualBoundingBoxLeft) / 2 : x - .6 * sp;
    c.fillText(s, X, t.sotto ? y0 + 4.7 * sp + q.actualBoundingBoxAscent : y0 - .7 * sp - q.actualBoundingBoxDescent);
  }
  function scegli(i) {
    scelta = i; const t = attuale(); destra.disabled = togli.disabled = copia.disabled = !t; errore.textContent = ''; mostraElenco();
    nome.value = t?.nome ?? ''; ordine.value = String(t?.ordine ?? 0); breve.value = t?.breve ?? ''; cerca.value = '';
    if (t) { if (!FONT.includes(t.font)) t.font = FONT[0]; font.value = t.font; tipo.querySelector(`[value=${t.simbolo ? 'segno' : 'testo'}]`).checked = true; lato.querySelector(`[value=${t.sotto ? 'sotto' : 'sopra'}]`).checked = true; mostraGruppi(); mostraGlifi(); glifi.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }
    mostraTipo(); anteprima();
  }
  function conferma() {
    const nuovo = lista.map((t) => ({ ...t, codice: t.simbolo ? t.codice : 0 })), male = controlla(nuovo);
    if (male) { scegli(male.indice); errore.textContent = male.errore; return; }
    const r = tecniche.salva(nuovo, new Map(lista.filter((t) => t.vecchio && t.vecchio !== t.nome.trim()).map((t) => [t.vecchio, t.nome])));
    if (!r.ok) { errore.textContent = r.errore; return; }
    finestra.close();
  }
  finestra.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target.matches('input[type=text]')) { e.preventDefault(); conferma(); } });
  finestra.addEventListener('close', () => { finestra.remove(); aperta = null; base.riquadro?.tela.focus({ preventScroll: true }); });
  document.body.append(finestra); finestra.showModal(); scegli(scelta);
  return aperta = finestra;
}
