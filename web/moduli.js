// moduli.js — l'elenco dei roll e score della pagina di cbach: i tasti per
// aggiungerne, nasconderli e richiamarli, e il documento «moduli/elenco»
// { moduli: [ { nome, tipo, aperto } ] } che possono scrivere la pagina e Claude.
import { NOME } from './cbach.js';

const INIZIALI = [{ nome: 'roll', tipo: 'roll', aperto: true }, { nome: 'score', tipo: 'score', aperto: true }];
const h = (tag, proprieta) => Object.assign(document.createElement(tag), proprieta);

export async function creaElenco({ cbach, contenitore, barra, db }) {
  const richiama = h('select', { onchange: () => { const n = richiama.value; richiama.value = ''; if (n) cambia(n, true); } });
  richiama.setAttribute('aria-label', 'Show a hidden module');
  const nuovo = (tipo, testo) => h('button', { type: 'button', textContent: testo, onclick: () => {
    const nome = cbach.nomeLibero(tipo); aggiungi(tipo, nome); salva();
    cbach.fianco.mostra(nome); cbach.moduli.get(nome).elemento.scrollIntoView({ block: 'nearest' });
  } });
  barra.prepend(nuovo('roll', '+ Roll'), nuovo('score', '+ Score'), richiama);

  const elenco = () => [...cbach.moduli.values()].map((m) => ({ nome: m.nome, tipo: m.tipo, aperto: !m.elemento.hidden }));
  function disegna() {
    const nascosti = elenco().filter((m) => !m.aperto);
    richiama.hidden = !nascosti.length;
    richiama.replaceChildren(h('option', { value: '', textContent: `Hidden (${nascosti.length})` }), ...nascosti.map((m) => h('option', { value: m.nome, textContent: m.nome })));
  }
  function aggiungi(tipo, nome) {
    const sezione = h('section', {}); sezione.setAttribute('aria-label', nome); contenitore.append(sezione);
    const m = cbach.crea(tipo, sezione, nome);
    m.riquadro.tela.parentElement.id = nome;
    m.barre.firstElementChild.append(h('button', { type: 'button', textContent: 'Hide', onclick: () => { cambia(nome, false); } }));
  }
  function cambia(nome, aperto) { cbach.mostra(nome, aperto); disegna(); salva(); }
  // Porta la pagina a un elenco: crea ciò che manca, mostra e nasconde. Non toglie nulla.
  function allinea(voci) {
    for (const v of Array.isArray(voci) ? voci : []) {
      if (!NOME.test(v?.nome) || (v.tipo !== 'roll' && v.tipo !== 'score')) { console.warn(`moduli/elenco: entry ignored ${JSON.stringify(v)}`); continue; }
      if (!cbach.moduli.has(v.nome)) aggiungi(v.tipo, v.nome);
      else if (cbach.moduli.get(v.nome).tipo !== v.tipo) { console.warn(`moduli/elenco: “${v.nome}” is a ${cbach.moduli.get(v.nome).tipo}, not a ${v.tipo}`); continue; }
      const m = cbach.moduli.get(v.nome);
      if (m.elemento.hidden === (v.aperto !== false)) cbach.mostra(v.nome, v.aperto !== false);
    }
    disegna();
  }
  const doc = db?.doc('moduli/elenco');
  function salva() { doc?.set({ moduli: elenco() }).catch((e) => console.error(`Module list not saved: ${e?.message || e}`)); }

  let salvato = null;
  if (doc) { const s = await doc.get(); if (s.exists) salvato = s.data().moduli; }
  allinea(salvato ?? INIZIALI);
  doc?.onSnapshot((d) => { if (d.exists && !d.metadata.fromCache && !d.metadata.hasPendingWrites) allinea(d.data().moduli); }, (e) => console.error(e));
}
