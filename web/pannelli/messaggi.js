// messaggi.js — la riga «Message to roll / score». Fa da message box: ogni
// messaggio e ogni «attributo valore», con le risposte di bach sotto.
import { h } from './dom.js';
import { cambiaAttributo } from './dati.js';
import { barre } from '../llll.js';

const TAGLIO = 1000, RIGHE = 200;   // risposte lunghe accorciate, messaggi ricordati
const ORA = new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'medium' });   // ora del computer
const segnaOra = (e) => { const d = new Date(); e.dateTime = d.toISOString(); e.textContent = ORA.format(d); };

const pulisci = (t) => t.replace(/^finto Max, non ancora disponibile: /, 'Not available yet in this version: ');
const riga = (livello, testo) => ({ testo: pulisci(testo), classe: livello === 2 ? 'bp-errore' : livello === 1 ? 'bp-avviso' : '' });

// L'elenco delle risposte. Di norma ogni riga dei messaggi ha il suo; la pagina ne
// dà uno solo a tutti, come la console di Max, e allora ogni voce dice da dove viene.
export function creaRegistro({ motore = null } = {}) {
  const attesa = h('p', { class: 'bp-tenue' }, 'Replies appear here.');
  const registro = h('div', { class: 'bp-registro', role: 'log', 'aria-label': 'Replies' }, attesa);
  const svuota = h('button', { type: 'button', class: 'bp-tasto', disabled: true, title: 'Delete all the messages below', onclick: () => {
    registro.replaceChildren(attesa); vuoto = true; ultima = null; svuota.disabled = true;
  } }, 'Clear');
  let vuoto = true;

  // Un messaggio con le sue risposte: chiuso occupa al massimo 3 righe, una per
  // il messaggio inviato e il resto per le risposte, che così si vedono sempre.
  function aggiungi(messaggio, righe, da) {
    if (vuoto) { registro.replaceChildren(); vuoto = false; svuota.disabled = false; }
    const paragrafi = righe.map((r) => { const testo = h('span'); return { r, testo, p: h('p', { class: r.classe || false }, testo) }; });
    const corpo = h('div', { class: 'bp-corpo' }, messaggio == null ? null : h('strong', {}, messaggio), ...paragrafi.map((x) => x.p));
    const mostra = (tutto) => {
      for (const { r, testo } of paragrafi) testo.textContent = tutto || r.testo.length <= TAGLIO ? r.testo : r.testo.slice(0, TAGLIO) + '…';
      corpo.classList.toggle('bp-aperto', tutto);
      apri.textContent = tutto ? 'Show less' : 'Show all'; apri.setAttribute('aria-expanded', tutto);
    };
    const apri = h('button', { type: 'button', class: 'bp-tasto', hidden: true, onclick: () => mostra(!corpo.classList.contains('bp-aperto')) });
    const copia = h('button', { type: 'button', class: 'bp-tasto', onclick: async () => {
      const ok = await copiaTesto(daCopiare(messaggio, righe));
      copia.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { copia.textContent = 'Copy'; }, 1500);
    } }, 'Copy');
    mostra(false);
    const ora = h('time', { class: 'bp-ora' }); segnaOra(ora);
    const voce = h('div', { class: 'bp-risposta' }, corpo, da ? h('span', { class: 'bp-ora' }, da) : null, ora, apri, copia);
    tagliati.set(voce, { corpo, apri, lungo: righe.some((r) => r.testo.length > TAGLIO) });
    registro.prepend(voce); misura(voce);
    while (registro.childElementCount > RIGHE) registro.lastElementChild.remove();
    registro.scrollTop = 0;
  }

  // Se bach ha risposto, si copia l'llll come lo legge Max, senza «Outlet n:». Di «dump», che ripete
  // il contenuto a pezzi sulle altre uscite, basta l'llll intero, che esce dalla prima.
  function daCopiare(messaggio, righe) {
    const uscite = righe.filter((r) => r.llll != null);
    if (!uscite.length) return [messaggio, ...righe.map((r) => r.testo)].filter((t) => t != null).join('\n');
    const intero = uscite.find((r) => r.uscita === 0 && /^(roll|score) /.test(r.llll));
    return (intero ? [intero] : uscite).map((r) => barre(r.llll)).join('\n');
  }

  // «Show all» c'è solo se qualcosa è nascosto, e dipende dalla larghezza.
  const tagliati = new WeakMap();
  function misura(voce) {
    const v = tagliati.get(voce); if (!v || v.corpo.classList.contains('bp-aperto')) return;
    const nascosto = (e) => e && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
    v.apri.hidden = !v.lungo && !nascosto(v.corpo) && !nascosto(v.corpo.querySelector('strong'));
  }
  const larghezza = new ResizeObserver(() => { for (const voce of registro.children) misura(voce); });
  larghezza.observe(registro);

  // Lo stesso avviso a ogni ridisegno occupa una riga sola, con il conto.
  let ultima = null;
  function daSola(riga, da) {
    if (ultima && ultima.da === da && ultima.testo === riga.testo && ultima.elemento === registro.firstElementChild) { ultima.conto.textContent = ` (${++ultima.volte} times)`; segnaOra(ultima.elemento.querySelector('time')); misura(ultima.elemento); return; }
    aggiungi(null, [riga], da);
    ultima = { da, testo: riga.testo, volte: 1, elemento: registro.firstElementChild, conto: h('span') };
    ultima.elemento.querySelector('p').append(ultima.conto);
  }

  // Ciò che non viene da nessun oggetto compare una volta sola.
  const smetti = motore?.su('console', (o, livello, testo) => { if (!o && livello) daSola(riga(livello, testo)); });
  return { elemento: registro, svuota, aggiungi, daSola, distruggi() { smetti?.(); larghezza.disconnect(); } };
}

export function creaMessaggi({ motore, oggetto, tipo, nome = tipo, dati, dopo, registro = null, comandi = null }) {
  const comune = !!registro, lista = registro ?? creaRegistro();
  const id = `bp-messaggio-${tipo}-${Math.random().toString(36).slice(2, 8)}`;
  const etichetta = h('label', { for: id }, `Message to ${nome}`);
  let da = comune ? nome : '';
  const campo = h('input', { id, class: 'bp-campo', type: 'text', placeholder: 'addmarker 2000 A', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
  const elemento = h('form', { class: 'bp-messaggi', onsubmit: (ev) => { ev.preventDefault(); invia(); } },
    h('div', { class: 'bp-fila' }, etichetta, campo, h('button', { class: 'bp-scuro' }, 'Send'), comune ? null : lista.svuota), comune ? null : lista.elemento);
  let raccolta = null;

  // La console di bach si vede sempre, anche quando non si è inviato nulla:
  // un errore dopo un clic nella notazione non deve sparire.
  const smetti = [
    motore.su('uscita', (o, uscita, testo) => { if (raccolta && o === oggetto) raccolta.push({ testo: `Outlet ${uscita + 1}: ${testo}`, uscita, llll: testo }); }),
    motore.su('console', (o, livello, testo) => {
      if (o ? o !== oggetto : comune && !raccolta) return;
      const r = riga(livello, testo);
      if (raccolta) raccolta.push(r); else if (livello) lista.daSola(r, da);
    }),
  ];

  function invia() {
    const testo = campo.value.trim(); if (!testo) return;
    campo.value = '';
    raccolta = [];
    let esito;
    try {
      const mio = comandi?.(testo);   // i messaggi «cbach.…» non sono di bach
      esito = mio ? { testo: mio.testo, classe: mio.ok ? '' : 'bp-errore' } : esegui(testo); motore.avanza?.(0);
    }   // «play» e altri aspettano il primo passo del tempo
    catch (e) { esito = { testo: `The engine stopped while running this message: ${e.message}`, classe: 'bp-errore' }; }
    const righe = raccolta; raccolta = null;
    if (esito && !righe.some((r) => r.testo === esito.testo)) righe.unshift(esito);
    if (!righe.length) righe.push(silenzio(testo));
    lista.aggiungi(testo, righe, da); dopo();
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
    if (/^Bad input llll$|: unbalanced brackets$/.test(r.errore)) { togli('Bad input llll'); togli(r.errore); return { testo: 'bach could not read this message: check that every bracket is closed.', classe: 'bp-errore' }; }
    return { testo: r.errore, classe: 'bp-errore' };
  }
  const togli = (testo) => { raccolta = raccolta.filter((r) => r.testo !== testo); };

  // Nessuna risposta e nessun errore: bach tace anche quando mancano argomenti.
  function silenzio(testo) {
    const [nome, ...dati2] = testo.split(/\s+/), m = dati.messaggi.get(nome), servono = m ? m.argomenti.filter((a) => !a.facoltativo) : [];
    if (testo.includes(',') || dati2.length >= servono.length) return { testo: 'Sent. bach gave no reply.', classe: 'bp-tenue' };
    return { testo: `bach gave no reply. ${nome} expects: ${servono.map((a) => `${a.nome} (${a.tipo})`).join(', ')}.`, classe: 'bp-avviso' };
  }

  return { elemento, rinomina(n) { etichetta.textContent = `Message to ${n}`; if (comune) da = n; }, usa(nome) { campo.value = nome + ' '; campo.focus(); }, distruggi() { smetti.forEach((f) => f()); if (!comune) lista.distruggi(); } };
}

// In una pagina dentro un'altra, come negli artifact, il browser può rifiutare
// navigator.clipboard: allora si copia da un campo di testo provvisorio.
async function copiaTesto(testo) {
  try { await navigator.clipboard.writeText(testo); return true; } catch { /* si prova nell'altro modo */ }
  const prima = document.activeElement, campo = h('textarea', { readonly: true, 'aria-hidden': 'true', style: 'position:fixed;top:0;left:0;opacity:0' });
  campo.value = testo; document.body.append(campo); campo.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* resta false */ }
  campo.remove(); prima?.focus?.({ preventScroll: true });
  return ok;
}
