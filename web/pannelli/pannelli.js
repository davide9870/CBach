// pannelli.js — il pannello a destra (Selection, Roll o Score, Reference) e la
// riga dei messaggi. Come si usa: LEGGIMI.md.
import { h } from './dom.js';
import { leggiDati } from './dati.js';
import { creaInspector } from './inspector.js';
import { creaRiferimento } from './riferimento.js';
import { creaMessaggi } from './messaggi.js';

const CAMBIA_DATI = 1, CAMBIA_ATTRIBUTO = 2;   // ponte_cambiamento, in ponte.h

export function creaPannelli({ motore, oggetto, tipo, nome = tipo, riferimento, lato, sotto, registro = null, comandi = null, aggiunte = null }) {
  const dati = leggiDati(motore, oggetto, tipo, riferimento);
  const selezione = h('div', { class: 'bp-scorre bp-selezione' }, h('p', { class: 'bp-vuoto' }, `Click a note in the ${nome} to inspect it.`));
  const inspector = creaInspector({ motore, oggetto, tipo, dati, apriVoce: (nome) => apri('reference', nome, 'attribute') });
  const voci = creaRiferimento({ motore, oggetto, tipo, dati, usaMessaggio: (nome) => messaggi.usa(nome), apriAttributo: (nome) => apri('object', nome) });
  const messaggi = creaMessaggi({ motore, oggetto, tipo, dati, dopo: aggiorna, registro, nome, comandi });

  const id = `bp-${tipo}-${Math.random().toString(36).slice(2, 8)}`;
  const schede = [['selection', 'Selection', selezione], ['object', tipo === 'roll' ? 'Roll' : 'Score', inspector.elemento], ['reference', 'Reference', voci.elemento]]
    .map(([nome, titolo, contenuto]) => ({ nome,
      tasto: h('button', { type: 'button', role: 'tab', id: `${id}-t-${nome}`, 'aria-controls': `${id}-${nome}`, onclick: () => apri(nome) }, titolo),
      corpo: h('div', { role: 'tabpanel', id: `${id}-${nome}`, 'aria-labelledby': `${id}-t-${nome}`, class: 'bp-colonna' }, nome === 'object' ? aggiunte : null, contenuto) }));
  const linguette = h('div', { role: 'tablist', class: 'bp-schede', onkeydown: (ev) => {
    const verso = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!verso) return;
    const i = schede.findIndex((s) => s.nome === attiva), s = schede[(i + verso + schede.length) % schede.length];
    ev.preventDefault(); apri(s.nome); s.tasto.focus();
  } }, ...schede.map((s) => s.tasto));
  lato.classList.add('bp-pannello'); lato.replaceChildren(linguette, ...schede.map((s) => s.corpo));
  sotto.replaceChildren(messaggi.elemento);

  let attiva, inAttesa = 0;
  function apri(scheda, nome, genere) {
    if (!schede.some((s) => s.nome === scheda)) throw new Error(`no tab "${scheda}"`);
    attiva = scheda;
    for (const s of schede) {
      const si = s.nome === scheda; s.corpo.hidden = !si;
      s.tasto.setAttribute('aria-selected', String(si)); s.tasto.tabIndex = si ? 0 : -1;
    }
    aggiorna();
    if (nome && scheda === 'object') inspector.mostra(nome);
    if (nome && scheda === 'reference') return genere === 'attribute' ? voci.mostra('a', nome) : voci.mostra('m', nome) || voci.mostra('a', nome);
    return true;
  }
  // Gli avvisi arrivano a raffica e durante le chiamate a bach: si rilegge una
  // volta sola, al fotogramma dopo, e solo ciò che si vede.
  function aggiorna() {
    if (attiva === 'object') inspector.aggiorna();
    if (attiva === 'reference') voci.aggiorna();
  }
  const smetti = motore.su('cambio', (o, cosa) => {
    if (o !== oggetto || (cosa !== CAMBIA_DATI && cosa !== CAMBIA_ATTRIBUTO) || inAttesa) return;
    inAttesa = requestAnimationFrame(() => { inAttesa = 0; aggiorna(); });
  });
  apri('object');

  return { selezione, apri, rinomina: messaggi.rinomina, distruggi() {
    smetti(); cancelAnimationFrame(inAttesa); messaggi.distruggi();
    lato.replaceChildren(); sotto.replaceChildren(); lato.classList.remove('bp-pannello');
  } };
}
