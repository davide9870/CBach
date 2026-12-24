// esporta.js — le esportazioni di bach, uguali per la pagina e per la riga di
// comando. Ogni file lo scrive bach; qui si sceglie solo che cosa chiedere e si
// controlla che il file sia nato davvero.
//
//   const byte = esporta(motore, oggetto, 'midi');
//   const byte = esporta(motore, oggetto, 'musicxml', '@velocity 1');
export const ESPORTAZIONI = [
  { nome: 'musicxml', etichetta: 'MusicXML', estensione: 'musicxml', tipi: ['score'], messaggio: 'exportxml' },
  { nome: 'midi', etichetta: 'MIDI', estensione: 'mid', tipi: ['roll', 'score'], messaggio: 'exportmidi' },
  { nome: 'png', etichetta: 'Image (PNG)', estensione: 'png', tipi: ['roll', 'score'], messaggio: 'exportimage' },
];
export const esportazioniPer = (tipo) => ESPORTAZIONI.filter((e) => e.tipi.includes(tipo));

// opzioni: gli attributi del messaggio, scritti come in bach. Per l'immagine vale
// «line», una riga sola, se non si dice altro. La grandezza in pixel la decide
// l'attributo vzoom dell'oggetto: @dpi non la cambia.
export function esporta(motore, oggetto, nome, opzioni = '') {
  const e = ESPORTAZIONI.find((x) => x.nome === nome);
  if (!e) throw new Error(`Unknown export format: ${nome}`);
  if (nome === 'png') {
    if (/@view\s+multiline/.test(opzioni)) throw new Error('@view multiline makes several files: use @view scroll or @view line');
    if (!/@view\b/.test(opzioni)) opzioni += ' @view line';
  }
  const file = `/esporta.${e.estensione}`;
  const togli = () => { try { motore.file.unlink(file); } catch { /* non c'era */ } };
  togli();
  try {
    const r = motore.invia(oggetto, 0, `${e.messaggio} ${file} ${opzioni}`.trim());
    if (r.esito) throw new Error(r.errore || `bach could not export ${e.etichetta}`);
    let byte = null;
    try { byte = motore.file.readFile(file); } catch { /* bach non l'ha scritto */ }
    if (!byte?.length) throw new Error(`bach did not write the ${e.etichetta} file`);
    return byte;
  } finally { togli(); }
}
