// riferimento.js — la scheda «Reference»: messaggi e attributi di bach.
import { h } from './dom.js';

export function creaRiferimento({ motore, oggetto, tipo, dati, usaMessaggio, apriAttributo }) {
  const conta = { m: dati.messaggi.size, a: dati.attributi.size };
  let quale = 'm', aperta = null, daDoveTornare = 0;
  const cerca = h('input', { class: 'bp-campo', type: 'search', 'aria-label': 'Search the reference', placeholder: 'Search by name or description', oninput: elenca });
  const tasti = { m: tasto('m', `Messages (${conta.m})`), a: tasto('a', `Attributes (${conta.a})`) };
  const lista = h('div', { class: 'bp-scorre' });
  const elenco = h('div', { class: 'bp-colonna' }, h('div', { class: 'bp-testata' }, cerca, h('div', { class: 'bp-fila' }, tasti.m, tasti.a)), lista);
  const voce = h('div', { class: 'bp-colonna', hidden: true });
  const elemento = h('div', { class: 'bp-colonna' }, elenco, voce);

  function tasto(q, testo) { return h('button', { type: 'button', class: 'bp-tasto', onclick: () => { quale = q; elenca(); } }, testo); }
  function elenca() {
    for (const q in tasti) tasti[q].setAttribute('aria-pressed', String(q === quale));
    const f = cerca.value.trim().toLowerCase();
    const voci = [...(quale === 'm' ? dati.messaggi : dati.attributi).values()]
      .map((e) => ({ e, sotto: quale === 'm' ? e.sunto : e.titolo }))
      .filter(({ e, sotto }) => [e.nome, sotto, ...(e.altriNomi || [])].join(' ').toLowerCase().includes(f));
    lista.replaceChildren(...voci.map(({ e, sotto }) => h('button', { type: 'button', class: 'bp-voce', onclick: () => mostra(quale, e.nome) }, h('strong', {}, e.nome), h('span', {}, sotto))));
    if (!voci.length) lista.append(h('p', { class: 'bp-vuoto' }, 'Nothing matches your search.'));
    lista.scrollTop = 0;
  }
  function chiudi() { voce.hidden = true; elenco.hidden = false; aperta = null; elenca(); lista.scrollTop = daDoveTornare; }

  function mostra(q, nome) {
    const e = (q === 'm' ? dati.messaggi : dati.attributi).get(nome); if (!e) return false;
    if (!aperta) daDoveTornare = lista.scrollTop;
    quale = q; aperta = nome;
    const righe = q === 'm'
      ? e.argomenti.map((a) => [a.nome, a.tipo + (a.facoltativo ? ', optional' : '')])
      : [['Category', e.categoria], ['Type', e.tipoDoc], ['Default value', valoreIniziale(e)], ['Current value', mostraValore(e, motore.leggi(oggetto, e.nome))],
        ...(e.altriNomi.length ? [['Other names', e.altriNomi.join(', ')]] : [])];
    const azione = q === 'a' ? h('button', { type: 'button', class: 'bp-scuro', onclick: () => apriAttributo(nome) }, 'Edit in inspector')
      : e.inviabile ? h('button', { type: 'button', class: 'bp-scuro', onclick: () => usaMessaggio(nome) }, 'Use in message') : null;
    const titolo = h('h2', { tabindex: '-1' }, nome);
    voce.replaceChildren(
      h('div', { class: 'bp-testata bp-titolo' }, h('button', { type: 'button', class: 'bp-tasto', onclick: chiudi }, '‹ List'), titolo, h('p', {}, q === 'm' ? e.sunto : e.titolo)),
      h('div', { class: 'bp-scorre bp-testo' }, righe.length ? h('dl', {}, ...righe.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])) : null,
        e.testo ? h('p', {}, e.testo) : null),
      ...(azione ? [h('div', { class: 'bp-piede' }, azione)] : []));
    elenco.hidden = true; voce.hidden = false; titolo.focus();
    return true;
  }
  const mostraValore = (e, v) => (v === '' || v == null ? 'none' : e.stile === 'enumindex' && e.scelte[v] ? `${v} (${e.scelte[v]})` : v);
  let iniziali;
  function valoreIniziale(e) {
    if (!iniziali) { const o = motore.crea(tipo); iniziali = new Map([...dati.attributi.keys()].map((n) => [n, motore.leggi(o, n)])); motore.distruggi(o); }
    return mostraValore(e, iniziali.get(e.nome));
  }
  elenca();
  return { elemento, mostra, aggiorna() { if (aperta && quale === 'a' && !voce.hidden) { const dd = voce.querySelectorAll('dd')[3], e = dati.attributi.get(aperta); dd.textContent = mostraValore(e, motore.leggi(oggetto, aperta)); } } };
}
