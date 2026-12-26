// cbach.js — un solo motore di bach e quanti roll e score si vuole. È il comando
// per chi mette cbach dentro un proprio programma: ogni modulo va nell'elemento
// che gli si dà. Inspector e console sono uno solo per tutti.
//
//   import { creaCbach } from './cbach.js';
//   const cbach = await creaCbach({ fianco, tasti });    // tutti facoltativi
//   cbach.crea('roll', elemento);                        // nome: roll, roll-2…
//   cbach.crea('score', altroElemento, 'violini');
//   cbach.mostra('violini', false);                      // nasconde; il brano resta
//
// fianco: dove va la finestra di inspector e console (senza, in fondo al body).
// tasti: dove vanno «Inspector» e «Console». db: l'archivio dove salvare; senza,
// negli artifact è quello della pagina. La cartella di cbach si tiene intera.
import { avvia } from './motore.js';
import { creaRiquadro } from './riquadro.js';
import { creaInterazione } from './interazione.js';
import { creaPannelli } from './pannelli/pannelli.js';
import { Ascolto } from './ascolto/ascolto.js';
import { Suoni } from './ascolto/suoni.js';
import { creaBarra } from './ascolto/barra.js';
import { creaDocumento } from './documento.js';
import { esporta, esportazioniPer } from './esporta.js';
import { creaCondivisione } from './condividi.js';
import { creaLegaturePagina } from './legature-pagina.js';
import { creaWarpPagina } from './warp-pagina.js';
import { creaGrigliaPagina } from './griglia-pagina.js';
import { creaFianco } from './fianco.js';

const qui = (file) => new URL(file, import.meta.url).href;
// Il nome finisce nei percorsi dell'archivio: minuscole, cifre e trattini.
export const NOME = /^[a-z0-9][a-z0-9-]{0,30}$/;
const h = (tag, proprieta) => Object.assign(document.createElement(tag), proprieta);

function stile(file) {
  const href = qui(file);
  if ([...document.styleSheets].some((s) => s.href === href)) return Promise.resolve();
  return new Promise((fatto) => document.head.append(h('link', { rel: 'stylesheet', href, onload: fatto, onerror: fatto })));
}

export async function creaCbach({ fianco: casa, tasti: barraTasti, db, prima } = {}) {
  await Promise.all([stile('pannelli/pannelli.css'), stile('cbach.css')]);
  const [motore, riferimento] = await Promise.all([avvia(), fetch(qui('riferimento.json')).then((r) => r.json())]);
  motore.su('console', (o, livello, testo) => console[['log', 'warn', 'error'][livello]](testo));
  // Il tempo di bach va avanti con quello dell'ascolto.
  const ascolto = new Ascolto({ ponte: motore, suoni: new Suoni({ sc: qui('sc/'), piano: qui('piano/') }) });
  const archivio = db ? Promise.resolve(db) : Promise.resolve(window.claude?.use?.('db')).catch(() => null);

  if (!casa) document.body.append(casa = h('aside', { className: 'fianco' }));
  casa.classList.add('fianco');
  const tasti = { inspector: h('button', { type: 'button', textContent: 'Inspector' }), console: h('button', { type: 'button', textContent: 'Console' }) };
  const gruppo = h('span', { className: 'cbach-tasti' }); gruppo.append(tasti.inspector, tasti.console);
  if (barraTasti) barraTasti.append(gruppo); else casa.before(gruppo);
  const fianco = creaFianco({ motore, elemento: casa, tasti });

  const moduli = new Map(), riquadri = {}, pannelli = {}, documenti = {}, condivisioni = {};
  const legature = creaLegaturePagina({ motore, ascolto, prima });

  function nomeLibero(tipo) {
    let nome = tipo; for (let i = 2; moduli.has(nome); i++) nome = `${tipo}-${i}`;
    return nome;
  }

  function crea(tipo, elemento, nome = nomeLibero(tipo)) {
    if (tipo !== 'roll' && tipo !== 'score') throw new Error(`unknown kind “${tipo}”: use roll or score`);
    if (!NOME.test(nome)) throw new Error(`“${nome}” is not a valid name: lowercase letters, digits and dashes`);
    if (moduli.has(nome)) throw new Error(`there is already a module called “${nome}”`);
    const oggetto = motore.crea(tipo);
    motore.cambia(oggetto, 'showfocus', 0);   // la tastiera segue il puntatore: niente cornice che cambia
    const tela = h('div', { className: 'bach' }); tela.dataset.tipo = tipo;
    elemento.classList.add('cbach'); elemento.append(tela);
    const riquadro = riquadri[nome] = creaRiquadro(motore, oggetto, tela);
    const pannello = pannelli[nome] = creaPannelli({ motore, oggetto, tipo, nome, riferimento, ...fianco.aggiungi(nome, elemento) });
    creaInterazione(motore, riquadro, { tipo, selezione: pannello.selezione, apri: () => { fianco.mostra(nome, 'inspector'); pannello.apri('selection'); } });
    ascolto.aggiungi(oggetto, tipo);
    const documento = documenti[nome] = creaDocumento({ motore, oggetto, tipo, nome, elemento: tela, riquadro, ascolto });
    const barre = h('div', { className: 'barre' }), salvato = h('span', { className: 'doc-salvato' }); salvato.setAttribute('role', 'status');
    const comandi = creaBarra(ascolto, oggetto);
    comandi.prepend(h('span', { className: 'nome', textContent: nome }));
    barre.append(comandi, documento.elemento, salvato, documento.stato); tela.before(barre);
    // Il MusicXML lo mette legature-pagina.js, che ci aggiunge le legature: qui ce ne sarebbe un doppione.
    for (const { nome: formato, etichetta, estensione } of esportazioniPer(tipo).filter((e) => e.nome !== 'musicxml')) documento.aggiungiEsportazione({ etichetta, estensione, crea: () => esporta(motore, oggetto, formato) });
    legature.aggiungi(nome, riquadro, documento);
    let warp = null;
    if (tipo === 'roll') {
      warp = creaWarpPagina({ motore, riquadro, barra: comandi, documento });
      creaGrigliaPagina({ motore, riquadro, barra: comandi });
    }
    const modulo = { nome, tipo, oggetto, elemento, barre, riquadro, pannello, documento, warp: warp?.warp, marker: warp?.marker };
    moduli.set(nome, modulo);

    const mostra = (t) => { salvato.textContent = t; };
    // Negli artifact il brano si salva da solo, e Claude può leggerlo e cambiarlo (condividi.js).
    modulo.condivisione = archivio.then(async (db) => {
      if (!db) { if (window.claude) mostra('Not saved: this view has no storage'); return null; }
      try {
        return condivisioni[nome] = await creaCondivisione({ motore, oggetto, tipo, nome, db, suonando: () => ascolto.staSuonando(oggetto),
          ferma: () => ascolto.ferma(oggetto), stato: (t) => mostra(t || 'Saved'), titolo: { leggi: () => documento.nome, metti: (n) => documento.chiama(n) },
          accanto: warp ? { leggi: () => (warp.warp.marker.length ? warp.warp.testo() : ''), metti: (t) => warp.warp.riprendi(t), su: (f) => warp.warp.su(f) } : undefined,
          aperta: () => { motore.invia(oggetto, 0, 'setcursor 0'); riquadro.chiedi(); } });
      } catch (e) { mostra(`Not saved: ${e.message}`); console.error(e); return null; }
    });
    return modulo;
  }

  // Nascondere non cancella nulla: il modulo resta nel motore e salvato.
  function mostra(nome, si) {
    const m = moduli.get(nome); if (!m) throw new Error(`no module called “${nome}”`);
    if (!si) ascolto.ferma(m.oggetto);
    m.elemento.hidden = !si; fianco.nascondi(nome, !si);
    if (si) m.riquadro.chiedi();
  }

  ascolto.avvia();
  return { motore, ascolto, fianco, legature, moduli, riquadri, pannelli, documenti, condivisioni, crea, mostra, nomeLibero };
}
