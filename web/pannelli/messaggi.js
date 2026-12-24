// messaggi.js — la riga «Message to roll / score». Fa da message box: ogni
// messaggio e ogni «attributo valore», con le risposte di bach sotto.
import { h } from './dom.js';
import { cambiaAttributo } from './dati.js';

const TAGLIO = 1000, RIGHE = 200;   // risposte lunghe accorciate, messaggi ricordati

export function creaMessaggi({ motore, oggetto, tipo, dati, dopo }) {
  const id = `bp-messaggio-${tipo}-${Math.random().toString(36).slice(2, 8)}`;
  const campo = h('input', { id, class: 'bp-campo', type: 'text', placeholder: 'addmarker 2000 A', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
  const registro = h('div', { class: 'bp-registro', role: 'log', 'aria-label': 'Replies' }, h('p', { class: 'bp-tenue' }, 'Replies appear here.'));
  const elemento = h('form', { class: 'bp-messaggi', onsubmit: (ev) => { ev.preventDefault(); invia(); } },
    h('div', { class: 'bp-fila' }, h('label', { for: id }, `Message to ${tipo}`), campo, h('button', { class: 'bp-scuro' }, 'Send')), registro);
  let raccolta = null, vuoto = true;

  // La console di bach si vede sempre, anche quando non si è inviato nulla:
  // un errore dopo un clic nella notazione non deve sparire.
  const smetti = [
    motore.su('uscita', (o, uscita, testo) => { if (raccolta && o === oggetto) raccolta.push({ testo: `Outlet ${uscita + 1}: ${testo}` }); }),
    motore.su('console', (o, livello, testo) => {
      if (o && o !== oggetto) return;
      const riga = { testo: pulisci(testo), classe: livello === 2 ? 'bp-errore' : livello === 1 ? 'bp-avviso' : '' };
      if (raccolta) raccolta.push(riga); else if (livello) daSola(riga);
    }),
  ];
  const pulisci = (t) => t.replace(/^finto Max, non ancora disponibile: /, 'Not available yet in this version: ');

  function aggiungi(messaggio, righe) {
    if (vuoto) { registro.replaceChildren(); vuoto = false; }
    registro.prepend(h('div', { class: 'bp-risposta' }, messaggio == null ? null : h('strong', {}, messaggio), ...righe.map((r) => {
      const p = h('p', { class: r.classe || false }, r.testo.length > TAGLIO ? r.testo.slice(0, TAGLIO) + '…' : r.testo);
      if (r.testo.length > TAGLIO) p.append(' ', h('button', { type: 'button', class: 'bp-tasto', onclick: () => { p.textContent = r.testo; } }, `Show all (${r.testo.length.toLocaleString('en')} characters)`));
      return p;
    })));
    while (registro.childElementCount > RIGHE) registro.lastElementChild.remove();
    registro.scrollTop = 0;
  }

  // Lo stesso avviso a ogni ridisegno occupa una riga sola, con il conto.
  let ultima = null;
  function daSola(riga) {
    if (ultima && ultima.testo === riga.testo && ultima.elemento === registro.firstElementChild) { ultima.conto.textContent = ` (${++ultima.volte} times)`; return; }
    aggiungi(null, [riga]);
    ultima = { testo: riga.testo, volte: 1, elemento: registro.firstElementChild, conto: h('span') };
    ultima.elemento.lastElementChild.append(ultima.conto);
  }

  function invia() {
    const testo = campo.value.trim(); if (!testo) return;
    campo.value = '';
    raccolta = [];
    let esito;
    try { esito = esegui(testo); motore.avanza?.(0); }   // «play» e altri aspettano il primo passo del tempo
    catch (e) { esito = { testo: `The engine stopped while running this message: ${e.message}`, classe: 'bp-errore' }; }
    const righe = raccolta; raccolta = null;
    if (esito && !righe.some((r) => r.testo === esito.testo)) righe.unshift(esito);
    if (!righe.length) righe.push(silenzio(testo));
    aggiungi(testo, righe); dopo();
  }

  function esegui(testo) {
    const [, nome, resto] = /^(\S+)\s*([\s\S]*)$/.exec(testo), a = dati.registrati.get(nome);
    // La virgola separa più messaggi, come in Max: quelli li divide il ponte.
    if (a && !/[,;]/.test(testo)) {
      if (!resto && a.quanti === 1) return { testo: `${nome} is ${motore.leggi(oggetto, nome) || 'empty'} (to change it, add a value)` };
      const r = cambiaAttributo(motore, oggetto, a, resto);
      return { testo: r.testo, classe: r.ok ? '' : 'bp-errore' };
    }
    const r = motore.invia(oggetto, 0, testo); if (!r.esito) return null;
    const ignoto = /^unknown message(?:: (\S+))?|^doesn't understand/.exec(r.errore);
    if (ignoto) { togli(r.errore); return { testo: `bach.${tipo} doesn't understand “${ignoto[1] || testo}”.`, classe: 'bp-errore' }; }
    if (r.errore === 'Bad input llll') { togli(r.errore); return { testo: 'bach could not read this message: check that every bracket is closed.', classe: 'bp-errore' }; }
    return { testo: r.errore, classe: 'bp-errore' };
  }
  const togli = (testo) => { raccolta = raccolta.filter((r) => r.testo !== testo); };

  // Nessuna risposta e nessun errore: bach tace anche quando mancano argomenti.
  function silenzio(testo) {
    const [nome, ...dati2] = testo.split(/\s+/), m = dati.messaggi.get(nome), servono = m ? m.argomenti.filter((a) => !a.facoltativo) : [];
    if (testo.includes(',') || dati2.length >= servono.length) return { testo: 'Sent. bach gave no reply.', classe: 'bp-tenue' };
    return { testo: `bach gave no reply. ${nome} expects: ${servono.map((a) => `${a.nome} (${a.tipo})`).join(', ')}.`, classe: 'bp-avviso' };
  }

  return { elemento, usa(nome) { campo.value = nome + ' '; campo.focus(); }, distruggi() { smetti.forEach((f) => f()); } };
}
