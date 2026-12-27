// frecce.js — fuori dall'inserimento, sinistra e destra scelgono la nota precedente o seguente, come in Dorico.
// La scelta la fa bach: è il suo Cmd freccia, mandato al posto della freccia sola, che nello score non fa nulla.

const CMD = 2, FRECCE = { ArrowLeft: 0x110000 + 2, ArrowRight: 0x110000 + 3 };   // codici di interazione.js

export function attacca(base) {
  const via = [];
  for (const [nome, codice] of Object.entries(FRECCE)) via.push(base.aggiungiTasto(nome, () => {
    if (base.inserimento?.attivo || !base.scelta().length) return false;
    base.motore.tasto(base.oggetto, codice, CMD); base.motore.avanza(0); base.ridisegna();
  }));
  return () => via.forEach((f) => f());
}
