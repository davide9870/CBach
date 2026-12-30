// cbach.js — un solo motore di bach e quanti roll e score si vuole. È il comando
// per chi mette cbach dentro un proprio programma: ogni modulo va nell'elemento
// che gli si dà. Inspector e console sono uno solo per tutti.
//
//   import { creaCbach } from './cbach.js';
//   const cbach = await creaCbach({ fianco, tasti });    // tutti facoltativi
//
// Di partenza roll e score si vedono da soli, con la sola scelta del suono; il resto
// (tasti, menu, inspector, console) con { interfaccia: true } o cbach.interfaccia(true).
//   cbach.crea('roll', elemento);                        // nome: roll, roll-2…
//   cbach.crea('score', altroElemento, 'violini');
//   cbach.mostra('violini', false);                      // nasconde; il brano resta
//   cbach.invia('violini', 'cbach.sound piano');         // messaggi di bach e di cbach
//   await cbach.elimina('violini');                      // toglie il modulo e il suo salvato
//
// Il nome con cui un modulo nasce è anche il suo id, sotto cui si salva: non cambia.
// Il nome che si vede si cambia (cbach.name) e vale anche come indirizzo.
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
import { eDorico } from './dorico/lettore.js';
import { esporta, esportazioniPer } from './esporta.js';
import { creaCondivisione } from './condividi.js';
import { creaLegaturePagina } from './legature-pagina.js';
import { creaWarpPagina } from './warp-pagina.js';
import { creaGrigliaPagina } from './griglia-pagina.js';
import { creaFianco } from './fianco.js';
import { creaAltezze } from './altezza.js';
import { creaFinestra } from './finestra.js';
import { trascinabili } from './pannelli/trascina.js';
import { creaEditor } from './editor/editor.js';
import { creaComandi, creaSezione, mettiRegola, regole } from './aggiunte.js';

const qui = (file) => new URL(file, import.meta.url).href;
// Il nome finisce nei percorsi dell'archivio: minuscole, cifre e trattini.
export const NOME = /^[a-z0-9][a-z0-9-]{0,30}$/;
const h = (tag, proprieta) => Object.assign(document.createElement(tag), proprieta);

function stile(file) {
  const href = qui(file);
  if ([...document.styleSheets].some((s) => s.href === href)) return Promise.resolve();
  return new Promise((fatto) => document.head.append(h('link', { rel: 'stylesheet', href, onload: fatto, onerror: fatto })));
}

export async function creaCbach({ fianco: casa, tasti: barraTasti, db, interfaccia = false } = {}) {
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
  const legature = creaLegaturePagina({ motore, ascolto });
  const altezzaPerRighi = creaAltezze(motore);
  const sezioni = new Map(), ascoltatori = new Set(), inUscita = new Set();
  // Dopo un nome o una misura: le sezioni si rileggono e chi tiene l'elenco lo salva.
  const cambiato = (che, id) => { sezioni.forEach((s) => s.aggiorna()); ascoltatori.forEach((f) => f(che, id)); };

  const trova = (chi) => moduli.get(chi) ?? [...moduli.values()].find((m) => m.nome === chi);
  const occupato = (n, tranne) => inUscita.has(n) || [...moduli.values()].some((m) => m !== tranne && (m.id === n || m.nome === n));
  function rinomina(chi, nuovo) {
    const m = trova(chi); if (!m) throw new Error(`no module called “${chi}”`);
    if (nuovo === m.nome) return;
    if (!NOME.test(nuovo)) throw new Error(`“${nuovo}” is not a valid name: lowercase letters, digits and dashes, 31 at most`);
    if (occupato(nuovo, m)) throw new Error(`there is already a module called “${nuovo}”`);
    m.nome = nuovo; m.etichetta.textContent = nuovo; fianco.rinomina(m.id, nuovo); m.pannello.rinomina(nuovo); m.documento.rinomina(nuovo);
    cambiato();
  }
  // Non si torna indietro: il modulo esce dal motore e il suo salvato si cancella.
  async function elimina(chi) {
    const m = trova(chi); if (!m) return;
    const id = m.id; inUscita.add(id); moduli.delete(id); sezioni.delete(id);
    for (const r of [riquadri, pannelli, documenti, condivisioni]) delete r[id];
    ascolto.ferma(m.oggetto); ascolto.togli(m.oggetto); m.elemento.hidden = true; fianco.togli(id);
    cambiato('eliminato', id);
    await (await m.condivisione)?.elimina();   // aspetta un salvataggio o un messaggio in corso
    m.smonta(); motore.distruggi(m.oggetto); m.elemento.remove(); inUscita.delete(id);
  }
  // Un messaggio a un modulo, per nome o id: di bach, o «cbach.…».
  function invia(chi, testo) {
    const m = trova(chi); if (!m) throw new Error(`no module called “${chi}”`);
    const mio = m.comandi(testo); if (mio) return mio;
    const r = motore.invia(m.oggetto, 0, testo); motore.avanza(0); return { ok: !r.esito, testo: r.errore ?? '' };
  }

  let completa = interfaccia;
  function mettiInterfaccia(si) {
    if (si === undefined || !!si === completa) return completa;
    completa = !!si;
    for (const m of moduli.values()) m.elemento.classList.toggle('spoglio', !completa);
    gruppo.style.display = completa ? '' : 'none';
    cambiato('interfaccia'); return completa;
  }

  function nomeLibero(tipo) {
    let nome = tipo; for (let i = 2; occupato(nome); i++) nome = `${tipo}-${i}`;
    return nome;
  }

  function crea(tipo, elemento, nome = nomeLibero(tipo)) {
    if (tipo !== 'roll' && tipo !== 'score') throw new Error(`unknown kind “${tipo}”: use roll or score`);
    if (!NOME.test(nome)) throw new Error(`“${nome}” is not a valid name: lowercase letters, digits and dashes`);
    if (occupato(nome)) throw new Error(`there is already a module called “${nome}”`);
    const oggetto = motore.crea(tipo);
    motore.cambia(oggetto, 'showfocus', 0);   // la tastiera segue il puntatore: niente cornice che cambia
    const tela = h('div', { className: 'bach' }); tela.dataset.tipo = tipo;
    elemento.classList.add('cbach'); elemento.classList.toggle('spoglio', !completa); elemento.append(tela);
    const riquadro = riquadri[nome] = creaRiquadro(motore, oggetto, tela);
    const modulo = { id: nome, nome, tipo, oggetto, elemento };
    // I messaggi di cbach hanno bisogno dei comandi, che nascono più sotto.
    const comandi_ = (testo) => modulo.comandi?.(testo);
    const sezione = creaSezione({ modulo, esegui: comandi_ }); sezioni.set(nome, sezione);
    const pannello = pannelli[nome] = creaPannelli({ motore, oggetto, tipo, nome, riferimento, comandi: comandi_, aggiunte: sezione.elemento, ...fianco.aggiungi(nome, elemento) });
    const interazione = creaInterazione(motore, riquadro, { tipo, selezione: pannello.selezione, apri: () => { fianco.mostra(nome, 'inspector'); pannello.apri('selection'); } });
    ascolto.aggiungi(oggetto, tipo);
    const documento = documenti[nome] = creaDocumento({ motore, oggetto, tipo, nome, elemento: tela, riquadro, ascolto });
    const barre = h('div', { className: 'barre' }), salvato = h('span', { className: 'doc-salvato' }); salvato.setAttribute('role', 'status');
    const comandi = creaBarra(ascolto, oggetto);
    const etichetta = h('span', { className: 'nome', textContent: nome }); comandi.prepend(etichetta);
    barre.append(comandi, documento.elemento, salvato, documento.stato); tela.before(barre);
    // Il MusicXML lo mette legature-pagina.js, che ci aggiunge le legature: qui ce ne sarebbe un doppione.
    for (const { nome: formato, etichetta, estensione } of esportazioniPer(tipo).filter((e) => e.nome !== 'musicxml')) documento.aggiungiEsportazione({ etichetta, estensione, crea: () => esporta(motore, oggetto, formato) });
    legature.aggiungi(nome, riquadro, documento);
    let warp = null, griglia = null;
    // Prima dell'editor: i suoi comandi vanno sopra il riquadro che scorre, non dentro.
    riquadro.impegnato = () => ascolto.staSuonando(oggetto) || motore.occupato(oggetto);
    const finestra = tipo === 'score' ? creaFinestra({ motore, oggetto, riquadro, casa: tela }) : null;
    const editor = tipo === 'score' ? creaEditor({ motore, oggetto, riquadro, ascolto, documento, pannello, legature: legature.legature[nome] }) : null;   // spento finché non lo si accende (cbach.editor 1)
    // I progetti di Dorico (web/dorico/) si aprono solo in uno score, con le parti dell'editor: chiavi a metà brano, 8va, righi.
    documento.aggiungiFormato({ quando: (byte, nomeFile) => eDorico(byte, nomeFile), apri: async (byte) => {
      if (!editor) throw new Error('Dorico projects open in a score, not in a roll.');
      const { importa } = await import('./dorico/importa.js'); const era = editor.acceso; editor.accendi(true); await editor.pronto;
      // Un progetto con più brani (flow): se ne apre uno, gli altri si scelgono da questo menu.
      const apriFlusso = async (flusso) => {
        const r = await importa(editor.base, byte, { flusso }); barre.querySelector('.doc-flussi')?.remove(); if (r.flussi.length < 2) return r.avviso;
        const menu = h('select', { className: 'doc-flussi', onchange: async () => { menu.disabled = true; try { documento.stato.textContent = await apriFlusso(Number(menu.value)); } catch (e) { documento.stato.textContent = e.message; menu.value = String(flusso); } menu.disabled = false; } });
        menu.setAttribute('aria-label', 'Dorico flow'); r.flussi.forEach((n, i) => menu.append(h('option', { value: String(i), textContent: `Flow ${i + 1}: ${n}` }))); menu.value = String(flusso); documento.stato.after(menu); return r.avviso;
      };
      try { return await apriFlusso(0); } catch (e) { if (!era) editor.accendi(false); throw e; }
    } });
    documento.alAprire(() => barre.querySelector('.doc-flussi')?.remove());
    if (tipo === 'roll') {
      warp = creaWarpPagina({ motore, riquadro, barra: comandi, documento });
      griglia = creaGrigliaPagina({ motore, riquadro, barra: comandi, dove: sezione.griglia });
    }
    // L'altezza segue i righi, finché la persona non ne fissa una (cbach.height).
    let attesa = 0;
    const adatta = () => { attesa = 0; tela.style.height = `${modulo.altezza ?? Math.max(altezzaPerRighi(oggetto, tipo), Math.ceil(editor?.base?.spazio?.basso ?? 0))}px`; };
    const smettiAltezza = motore.su('cambio', (o) => { if (o === oggetto) attesa ||= requestAnimationFrame(adatta); });
    modulo.altezza = null; adatta();
    modulo.pixel = () => Math.round(parseFloat(tela.style.height));
    modulo.alta = (v) => {
      if (v !== undefined) { modulo.altezza = v; adatta(); cambiato(); }
      return modulo.altezza ?? 'auto';
    };
    Object.assign(modulo, { etichetta, barre, riquadro, pannello, documento, editor, warp: warp?.warp, marker: warp?.marker });
    modulo.smonta = () => {
      finestra?.chiudi(); smettiAltezza(); cancelAnimationFrame(attesa);
      interazione.chiudi(); editor?.chiudi(); warp?.marker.chiudi(); warp?.warp.chiudi(); griglia?.chiudi(); legature.togli(nome); riquadro.livello?.chiudi();
      pannello.distruggi(); documento.chiudi(); riquadro.chiudi();
    };
    modulo.comandi = creaComandi({ modulo, motore, interfaccia: mettiInterfaccia, rinomina: (n) => rinomina(nome, n), elimina: () => elimina(nome), cambiato, comandi, archi: riquadro, legature: legature.legature[nome], editor, griglia, warp: warp?.warp, marker: warp?.marker });
    moduli.set(nome, modulo);

    // Un salvataggio mancato si vede anche senza i comandi.
    const mostra = (t) => { salvato.textContent = t; elemento.classList.toggle('guasto', t.startsWith('Not saved')); };
    // Negli artifact il brano si salva da solo, e Claude può leggerlo e cambiarlo (condividi.js).
    modulo.condivisione = archivio.then(async (db) => {
      if (!db) { if (window.claude) mostra('Not saved: this view has no storage'); return null; }
      try {
        return condivisioni[nome] = await creaCondivisione({ motore, oggetto, tipo, nome, db, suonando: () => ascolto.staSuonando(oggetto),
          ferma: () => ascolto.ferma(oggetto), stato: (t) => mostra(t || 'Saved'), titolo: { leggi: () => documento.nome, metti: (n) => documento.chiama(n) },
          accanto: warp ? { leggi: () => (warp.warp.marker.length ? warp.warp.testo() : ''), metti: (t) => warp.warp.riprendi(t), su: (f) => warp.warp.su(f) } : undefined,
          comandi: comandi_,
          aperta: () => { motore.invia(oggetto, 0, 'setcursor 0'); riquadro.chiedi(); } });
      } catch (e) { mostra(`Not saved: ${e.message}`); console.error(e); return null; }
    });
    return modulo;
  }

  // Nascondere non cancella nulla: il modulo resta nel motore e salvato.
  function mostra(nome, si) {
    const m = trova(nome); if (!m) throw new Error(`no module called “${nome}”`);
    if (!si) ascolto.ferma(m.oggetto);
    m.elemento.hidden = !si; fianco.nascondi(m.id, !si);
    if (si) m.riquadro.chiedi();
  }

  if (!completa) { fianco.chiudi(); gruppo.style.display = 'none'; }
  trascinabili(casa);
  // Cmd I mostra o nasconde l'inspector (vuoto, se non c'è nulla di scelto); Cmd Shift M la console.
  // Prima di bach, che così non apre anche il suo.
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
  document.addEventListener('keydown', (e) => {
    const tasto = e.key.toLowerCase(), vista = tasto === 'i' && !e.shiftKey ? 'inspector' : tasto === 'm' && e.shiftKey ? 'console' : null;
    if (!vista || !(MAC ? e.metaKey : e.ctrlKey) || e.altKey) return;
    e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
    const qui = [...moduli.values()].find((m) => m.elemento.contains(e.target));
    if (qui) fianco.mostra(qui.id);
    if (fianco.commuta(vista) && vista === 'inspector') pannelli[fianco.attivo]?.apri('selection');
  }, true);
  ascolto.avvia();
  return { motore, ascolto, fianco, legature, moduli, riquadri, pannelli, documenti, condivisioni, crea, mostra, nomeLibero, trova, rinomina, elimina, invia, interfaccia: mettiInterfaccia,
    regole, mettiRegola: (n, v) => { if (mettiRegola(n, v)) cambiato(); }, su: (f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); } };
}
