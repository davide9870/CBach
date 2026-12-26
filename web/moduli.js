// moduli.js — l'elenco dei roll e score della pagina di cbach: i tasti per
// aggiungerne, nasconderli e richiamarli, e il documento «moduli/elenco»
// { moduli: [ { id, nome, tipo, aperto } ], regole: { sluroverlap, fillgaps }, eliminati: [id] }
// che possono scrivere
// la pagina e Claude. L'id non cambia (è quello dei documenti); il nome sì.
import { NOME } from './cbach.js';

const INIZIALI = [{ id: 'roll', tipo: 'roll' }, { id: 'score', tipo: 'score' }];
const h = (tag, proprieta) => Object.assign(document.createElement(tag), proprieta);

export async function creaElenco({ cbach, contenitore, barra, db }) {
  const richiama = h('select', { onchange: () => { const n = richiama.value; richiama.value = ''; if (n) cambia(n, true); } });
  let allineando = false;
  const eliminati = new Set();
  richiama.setAttribute('aria-label', 'Show a hidden module');
  const nuovo = (tipo, testo) => h('button', { type: 'button', textContent: testo, onclick: () => {
    const nome = cbach.nomeLibero(tipo); aggiungi(tipo, nome); salva();
    cbach.fianco.mostra(nome); cbach.moduli.get(nome).elemento.scrollIntoView({ block: 'nearest' });
  } });
  barra.prepend(nuovo('roll', '+ Roll'), nuovo('score', '+ Score'), richiama);

  const elenco = () => [...cbach.moduli.values()].map((m) => ({ id: m.id, nome: m.nome, tipo: m.tipo, aperto: !m.elemento.hidden, altezza: m.altezza }));
  function disegna() {
    const nascosti = elenco().filter((m) => !m.aperto);
    richiama.hidden = !nascosti.length;
    richiama.replaceChildren(h('option', { value: '', textContent: `Hidden (${nascosti.length})` }), ...nascosti.map((m) => h('option', { value: m.nome, textContent: m.nome })));
  }
  function aggiungi(tipo, nome) {
    const sezione = h('section', {}); sezione.setAttribute('aria-label', nome); contenitore.append(sezione);
    const m = cbach.crea(tipo, sezione, nome); eliminati.delete(nome);
    // Eliminare non si annulla: serve un secondo clic.
    let conferma = 0;
    const cancella = h('button', { type: 'button', textContent: 'Delete', onclick: () => {
      if (conferma) { clearTimeout(conferma); cbach.elimina(nome); return; }
      cancella.textContent = 'Delete for good?';
      conferma = setTimeout(() => { conferma = 0; cancella.textContent = 'Delete'; }, 4000);
    } });
    m.riquadro.tela.parentElement.id = nome;
    m.barre.firstElementChild.append(h('button', { type: 'button', textContent: 'Hide', onclick: () => { cambia(nome, false); } }), cancella);
  }
  function cambia(nome, aperto) { cbach.mostra(nome, aperto); disegna(); salva(); }
  // Porta la pagina a un elenco: crea ciò che manca, mostra e nasconde. Toglie solo ciò che è in «eliminati».
  function allinea(voci) {
    allineando = true;
    for (const v of Array.isArray(voci) ? voci : []) {
      const id = v?.id ?? v?.nome, nome = v?.nome ?? id;
      if (!NOME.test(id) || (v.tipo !== 'roll' && v.tipo !== 'score')) { console.warn(`moduli/elenco: entry ignored ${JSON.stringify(v)}`); continue; }
      try {
        if (!cbach.moduli.has(id)) aggiungi(v.tipo, id);
        const m = cbach.moduli.get(id);
        if (m.tipo !== v.tipo) { console.warn(`moduli/elenco: “${id}” is a ${m.tipo}, not a ${v.tipo}`); continue; }
        if (m.nome !== nome) cbach.rinomina(id, nome);
        if (v.altezza !== undefined && v.altezza !== m.altezza) m.alta(v.altezza);
        if (m.elemento.hidden === (v.aperto !== false)) cbach.mostra(id, v.aperto !== false);
      } catch (e) { console.warn(`moduli/elenco: ${e.message}`); }
    }
    allineando = false; disegna();
  }
  const doc = db?.doc('moduli/elenco');
  function salva() { doc?.set({ moduli: elenco(), regole: cbach.regole(), interfaccia: cbach.interfaccia(), eliminati: [...eliminati] }).catch((e) => console.error(`Module list not saved: ${e?.message || e}`)); }

  function ricevi(d) {
    for (const [n, v] of Object.entries(d?.regole ?? {})) cbach.mettiRegola(n, v);
    const voci = d?.moduli ?? INIZIALI;
    cbach.interfaccia(d?.interfaccia);
    for (const id of d?.eliminati ?? []) if (!voci.some((v) => (v.id ?? v.nome) === id)) { eliminati.add(id); if (cbach.moduli.has(id)) cbach.elimina(id); }
    allinea(voci);
  }
  let salvato = null;
  if (doc) { const s = await doc.get(); if (s.exists) salvato = s.data(); }
  allineando = true; ricevi(salvato);
  cbach.su((che, id) => { if (che === 'eliminato') eliminati.add(id); if (!allineando) { disegna(); salva(); } });
  doc?.onSnapshot((d) => { if (d.exists && !d.metadata.fromCache && !d.metadata.hasPendingWrites) { allineando = true; ricevi(d.data()); } }, (e) => console.error(e));
}
