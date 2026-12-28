// documento.js — Open, Copy llll ed Export per un oggetto. Che cosa si legge e si
// scrive lo decide bach (llll.js); qui ci sono solo i pulsanti e il passaggio dei file.
import { apriLlll, scriviLlll, testoLlll } from './llll.js';
import { zip } from './zip.js';
import { h } from './pannelli/dom.js';

export function creaDocumento({ motore, oggetto, tipo, nome: modulo = tipo, elemento: casa, riquadro, ascolto }) {
  let vuoto = `Untitled ${modulo}`, nome = vuoto;
  const titolo = h('strong', { class: 'doc-titolo' }, nome), stato = h('div', { class: 'doc-stato', role: 'status' });
  const scelta = h('input', { type: 'file', hidden: true, onchange: () => { const f = scelta.files[0]; scelta.value = ''; if (f) apriFile(f); } });
  const esporta = h('select', { 'aria-label': `Export ${modulo}`, onchange: () => { const e = formati[esporta.value]; esporta.value = ''; salva(e); } }, h('option', { value: '' }, 'Export'));
  const elemento = h('div', { class: 'doc-barra' }, titolo,
    h('button', { type: 'button', onclick: () => scelta.click() }, 'Open'), scelta,
    h('button', { type: 'button', onclick: copia }, 'Copy llll'), esporta);
  const di = (testo, errore = false) => { stato.textContent = testo; stato.classList.remove('doc-avviso'); stato.classList.toggle('doc-errore', errore); };

  // ---- Apri
  // Formati che bach non legge e che un'altra parte sa portare: { quando(byte), apri(byte, nomeFile) } → il testo per lo stato.
  const formatiInPiu = [];
  const aperture = [];   // chi tiene dati accanto all'llll, per esempio i marker del warp
  function apri(byte, nomeFile) {
    ascolto?.ferma(oggetto);
    const avvisi = apriLlll(motore, oggetto, tipo, byte);
    // Un file appena aperto si vede dall'inizio; poi la vista resta dove la lascia la persona.
    motore.invia(oggetto, 0, 'setcursor 0'); motore.invia(oggetto, 0, 'scroll horizontal 0'); motore.avanza(0);
    riquadro.chiedi();
    aperture.forEach((f) => f());
    nome = nomeFile.replace(/\.[^.]*$/, '') || vuoto; titolo.textContent = nome;
    di(avvisi.length ? `Opened. bach says: ${avvisi.join(' ')}` : 'Opened.');
  }
  async function apriFile(file) {
    try {
      const byte = new Uint8Array(await file.arrayBuffer()), altro = formatiInPiu.find((f) => f.quando(byte, file.name));
      if (!altro) return apri(byte, file.name);
      di(`Opening ${file.name}…`); ascolto?.ferma(oggetto);
      const testo = await altro.apri(byte, file.name);
      motore.invia(oggetto, 0, 'setcursor 0'); motore.invia(oggetto, 0, 'scroll horizontal 0'); motore.avanza(0); riquadro.chiedi();
      nome = file.name.replace(/\.[^.]*$/, '') || vuoto; titolo.textContent = nome; di(testo); stato.classList.add('doc-avviso');   // si vede anche senza i comandi: dice che cosa manca
    }
    catch (e) { di(`${file.name} not opened. ${e.message}`, true); }
  }
  const conFile = (e) => e.dataTransfer?.types.includes('Files');
  const fine = new AbortController(), opzioni = { signal: fine.signal };
  casa.addEventListener('dragover', (e) => { if (!conFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; casa.classList.add('doc-sopra'); }, opzioni);
  casa.addEventListener('dragleave', () => casa.classList.remove('doc-sopra'), opzioni);
  casa.addEventListener('drop', (e) => { casa.classList.remove('doc-sopra'); if (!conFile(e)) return; e.preventDefault(); apriFile(e.dataTransfer.files[0]); }, opzioni);

  // ---- Copia ed esporta
  async function copia() {
    try { await navigator.clipboard.writeText(testoLlll(motore, oggetto)); di('llll copied.'); }
    catch (e) { di(`Not copied: ${e.message}`, true); }
  }
  const formati = [];
  // crea() dà i byte del file, anche dopo un'attesa.
  function aggiungiEsportazione({ etichetta, estensione, crea }) { esporta.append(h('option', { value: formati.push({ estensione, crea }) - 1 }, etichetta)); }
  aggiungiEsportazione({ etichetta: 'Text for Max (.txt)', estensione: 'txt', crea: () => scriviLlll(motore, oggetto, 'txt') });
  aggiungiEsportazione({ etichetta: 'bach file (.llll)', estensione: 'llll', crea: () => scriviLlll(motore, oggetto, 'llll') });
  async function salva({ estensione, crea }) {
    try { di(`${await consegna(`${nome}.${estensione}`, await crea())} exported.`); }
    catch (e) { if (e.code === 'declined') di(''); else di(`Not exported: ${e.message}`, true); }
  }
  return { rinomina(n) { const era = nome === vuoto; vuoto = `Untitled ${n}`; if (era) { nome = vuoto; titolo.textContent = nome; } }, get nome() { return nome === vuoto ? '' : nome; }, chiama(n) { nome = n || vuoto; titolo.textContent = nome; },
    elemento, stato, apri, apriFile, alAprire: (f) => aperture.push(f), aggiungiFormato: (f) => formatiInPiu.push(f), aggiungiEsportazione, chiudi() { fine.abort(); elemento.remove(); stato.remove(); } };
}

// Negli artifact un file si salva solo con la capacità «downloads», che accetta poche
// estensioni: gli altri vanno in uno zip. Altrove basta un collegamento. Dà il nome salvato.
const AMMESSE = ['txt', 'png', 'svg', 'pdf', 'json', 'zip'];
export async function consegna(filename, byte) {
  if (window.claude?.use) {
    const salva = await window.claude.use('downloads');
    if (!salva) throw new Error('this view cannot save files. Use Copy llll.');
    const dentro = AMMESSE.includes(filename.split('.').pop()), nome = dentro ? filename : `${filename}.zip`;
    await salva.save({ filename: nome, data: dentro ? byte : zip(filename, byte) }); return nome;
  }
  const url = URL.createObjectURL(new Blob([byte])), a = h('a', { href: url, download: filename });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return filename;
}
