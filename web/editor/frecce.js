// frecce.js — frecce come in Dorico, fuori dall'inserimento e con almeno una nota o pausa scelta.
//   sinistra, destra   la nota o pausa vicina
//   su, giù            la nota sopra o sotto: nell'accordo, poi nel rigo vicino
//   Alt su, giù        l'altezza (la freccia sola di bach)
//   Ctrl Alt su, giù   l'ottava (Maiusc e freccia di bach, che resta)
// La scelta la fa bach: è il suo Cmd freccia, mandato al posto della freccia sola.
const CMD = 2, FRECCE = { ArrowUp: 0x110000, ArrowDown: 0x110001, ArrowLeft: 0x110002, ArrowRight: 0x110003 };   // codici di interazione.js

export function attacca(base) {
  const via = [], ferma = () => base.inserimento?.attivo || !base.scelta().length; let altezza = false;
  for (const [nome, codice] of Object.entries(FRECCE)) via.push(base.aggiungiTasto(nome, () => {
    if (altezza || ferma()) return false;
    base.motore.tasto(base.oggetto, codice, CMD); base.motore.avanza(0); base.ridisegna();
  }));
  // La freccia rifà il giro dalla pagina: con chiavi o armature a metà brano l'altezza la cambiano loro.
  via.push(base.aggiungiDisegno({ prima(e) {
    if (!/^Arrow(Up|Down)$/.test(e.key) || !e.altKey || e.metaKey || e.shiftKey || ferma()) return false;
    altezza = true;
    try { base.riquadro.tela.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, code: e.code, shiftKey: e.ctrlKey, bubbles: true, cancelable: true })); } finally { altezza = false; }
    return true;
  } }));
  return () => via.forEach((f) => f());
}
