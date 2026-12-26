// inspector.js — la scheda «Roll» o «Score»: tutti gli attributi dell'oggetto.
import { h } from './dom.js';
import { cambiaAttributo, scriviAttributo, creaIniziali, uguali, daSimbolo, aSimbolo } from './dati.js';

const AGGIUNTE = 'cbach';

// aggiunte: facoltativo, il gruppo dei parametri che non sono di bach (una categoria in più).
export function creaInspector({ motore, oggetto, tipo, dati, apriVoce, aggiunte = null }) {
  const nomi = [...dati.attributi.keys()], iniziali = creaIniziali(motore, tipo, nomi);
  const righe = new Map();
  const cerca = h('input', { class: 'bp-campo', type: 'search', 'aria-label': 'Search attributes', placeholder: `Search ${nomi.length} attributes`, oninput: filtra });
  const categorie = [...new Set([...dati.attributi.values()].map((a) => a.categoria))].sort();
  const scelta = h('select', { class: 'bp-campo bp-categoria', 'aria-label': 'Category', onchange: () => { cerca.value = ''; filtra(); } },
    h('option', { value: '' }, 'All'), aggiunte ? h('option', { value: AGGIUNTE }, 'Added by cbach') : null, ...categorie.map((c) => h('option', { value: c }, c)));
  const elenco = h('div', { class: 'bp-scorre' }), vuoto = h('p', { class: 'bp-vuoto', hidden: true }, 'No attribute matches your search.');
  const conta = h('span', { role: 'status' });
  const ripristina = h('button', { type: 'button', class: 'bp-tasto', onclick: riportaTutto }, 'Reset to defaults');
  const gruppi = categorie.map((c) => {
    const g = h('div', { class: 'bp-gruppo' }, h('h3', {}, c));
    for (const a of dati.attributi.values()) if (a.categoria === c) { const r = riga(a); righe.set(a.nome, r); g.append(r.elemento); }
    elenco.append(g); return g;
  });
  if (aggiunte) elenco.prepend(aggiunte);
  elenco.append(vuoto);
  const elemento = h('div', { class: 'bp-colonna' }, h('div', { class: 'bp-testata bp-fila' }, cerca, scelta), elenco,
    h('div', { class: 'bp-piede' }, conta, ripristina));

  function riga(a) {
    const nota = h('div', { class: 'bp-nota', role: 'status' });
    const scrivi = (v) => {
      const r = cambiaAttributo(motore, oggetto, a, v);
      nota.textContent = r.ok && !r.corretto ? '' : r.testo; nota.classList.toggle('bp-errore', !r.ok);
      controllo.mostra(r.valore); aggiorna();
    };
    const controllo = creaControllo(a, scrivi);
    const nome = h('span', { title: a.nome }, a.titolo);
    const elemento = h('div', { class: 'bp-riga', 'data-attributo': a.nome }, nome, controllo.elemento,
      h('button', { type: 'button', class: 'bp-aiuto', 'aria-label': `Reference for ${a.nome}`, onclick: () => apriVoce(a.nome) }, '?'), nota);
    return { a, elemento, nome, controllo, nota, valore: undefined };
  }

  function filtra() {
    const f = cerca.value.trim().toLowerCase(); let viste = 0;
    for (const { a, elemento } of righe.values()) {
      const si = f ? [a.nome, a.titolo, ...a.altriNomi].join(' ').toLowerCase().includes(f) : !scelta.value || a.categoria === scelta.value;
      elemento.hidden = !si; viste += si;
    }
    if (aggiunte) {
      let mie = 0;
      for (const r of aggiunte.querySelectorAll('.bp-riga')) { const si = f ? r.textContent.toLowerCase().includes(f) : !scelta.value || scelta.value === AGGIUNTE; r.hidden = !si; mie += si; }
      for (const e of aggiunte.querySelectorAll('.cbach-griglia, .cbach-nota')) e.hidden = f ? true : !!scelta.value && scelta.value !== AGGIUNTE;
      aggiunte.hidden = !mie; viste += mie;
    }
    for (const g of gruppi) g.hidden = !g.querySelector('.bp-riga:not([hidden])');
    vuoto.hidden = viste > 0; elenco.scrollTop = 0;
  }

  const difetto = () => iniziali(motore.leggi(oggetto, 'numvoices'));
  function aggiorna() {
    const { valori, conMusica } = difetto(); let cambiati = 0, musica = 0;
    for (const [n, r] of righe) {
      const v = motore.leggi(oggetto, n), cambiato = !uguali(v, valori.get(n));
      if (v !== r.valore) { r.valore = v; r.controllo.mostra(v); }
      if (cambiato) conMusica.has(n) ? musica++ : cambiati++;
      r.elemento.classList.toggle('bp-cambiato', cambiato);
      const spento = motore.disattivato?.(oggetto, n) ?? false;
      r.elemento.classList.toggle('bp-spento', spento);
      r.nome.title = n + (spento ? ' (no effect with the current settings)' : '')
        + (cambiato ? `\nDefault: ${valori.get(n) || 'empty'}` : '') + (cambiato && conMusica.has(n) ? '\nSaved with the music: Reset to defaults leaves it as it is' : '');
    }
    conta.textContent = (cambiati === 0 ? 'No values changed' : cambiati === 1 ? '1 value changed' : `${cambiati} values changed`)
      + (musica ? `, ${musica} set with the music` : '');
    ripristina.disabled = !cambiati;
  }
  function riportaTutto() {
    const { valori, conMusica } = difetto(), falliti = new Map();
    const diversi = () => nomi.filter((n) => !conMusica.has(n) && !uguali(motore.leggi(oggetto, n), valori.get(n)));
    // Un attributo può cambiarne un altro: al secondo giro si rimette a posto.
    for (let giro = 0; giro < 2; giro++) {
      falliti.clear();
      for (const n of diversi()) { const r = scriviAttributo(motore, oggetto, dati.attributi.get(n), valori.get(n)); if (r.esito) falliti.set(n, r.errore); }
    }
    for (const { nota } of righe.values()) nota.textContent = '';
    for (const n of diversi()) { const { nota } = righe.get(n); nota.textContent = falliti.get(n) || 'bach did not restore this value'; nota.classList.add('bp-errore'); }
    aggiorna();
  }
  filtra();
  return { elemento, aggiorna, mostra(nome) { scelta.value = ''; cerca.value = nome; filtra(); righe.get(nome)?.elemento.querySelector('input, select')?.focus(); } };
}

// ---- Controlli: ognuno mostra un valore di bach e chiama scrivi(valore) quando si cambia.

function creaControllo(a, scrivi) {
  const comune = { 'aria-label': a.titolo, disabled: a.solaLettura };
  if (a.stile === 'onoff') {
    const e = h('input', { ...comune, type: 'checkbox', onchange: () => scrivi(e.checked ? '1' : '0') });
    return { elemento: e, mostra: (v) => { e.checked = Number(v) !== 0; } };
  }
  if (a.stile === 'rgba') return colore(a, comune, scrivi);
  const simbolo = a.tipo === 'symbol' && a.quanti === 1;
  if (a.scelte.length) {
    const indice = a.stile === 'enumindex', voci = a.scelte.map((s, i) => h('option', { value: indice ? String(i) : s }, s));
    const extra = h('option', { hidden: true });
    const e = h('select', { ...comune, class: 'bp-campo', onchange: () => scrivi(simbolo ? aSimbolo(e.value) : e.value) }, ...voci, extra);
    return { elemento: e, mostra: (t) => { const v = simbolo ? daSimbolo(t) : t; extra.value = v; extra.textContent = `${v} (not in the list)`; e.value = v; } };
  }
  let attuale = '';
  const e = h('input', { ...comune, class: 'bp-campo', type: 'text', spellcheck: 'false', autocomplete: 'off',
    onchange: () => scrivi(simbolo ? aSimbolo(e.value) : e.value),
    onkeydown: (ev) => { if (ev.key === 'Escape') e.value = attuale; } });
  return { elemento: e, mostra: (v) => { attuale = simbolo ? daSimbolo(v) : v; e.value = attuale; } };
}

function colore(a, comune, scrivi) {
  let v = [0, 0, 0, 1];
  const due = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');
  const manda = () => scrivi(v.map((x) => String(+x.toFixed(6))).join(' '));
  const tinta = h('input', { ...comune, type: 'color', oninput: () => { v = [1, 3, 5].map((i) => parseInt(tinta.value.slice(i, i + 2), 16) / 255).concat(v[3]); manda(); } });
  const opaco = h('input', { ...comune, class: 'bp-campo bp-opaco', type: 'number', min: 0, max: 100, step: 'any', 'aria-label': `${a.titolo}, opacity %`, title: 'Opacity %',
    onchange: () => { if (opaco.value === '') return mostra(v.join(' ')); v[3] = Math.min(100, Math.max(0, Number(opaco.value))) / 100; manda(); } });
  function mostra(t) { v = t.split(/\s+/).map(Number); tinta.value = '#' + v.slice(0, 3).map(due).join(''); opaco.value = String(+(v[3] * 100).toFixed(2)); }
  return { elemento: h('span', { class: 'bp-colore' }, tinta, opaco, h('span', { 'aria-hidden': 'true' }, '%')), mostra };
}
