// suona.js — il tasto P, come in Dorico: suona dalla nota scelta (o dal cursore di inserimento);
// con due o più note o accordi scelti suona solo quelli; durante l'ascolto ferma.
const TASTO = 'P';

export function attacca(base) {
  const { ascolto, oggetto, motore } = base;
  function suona() {
    if (!ascolto) return false;
    if (ascolto.staSuonando(oggetto)) { ascolto.ferma(oggetto); return true; }
    const scelti = base.scelta();
    if (scelti.filter((a) => !a.pausa).length > 1) { ascolto.suona(oggetto, true); return true; }
    const p = scelti[0] ?? (base.inserimento?.attivo ? base.punto() : null);
    // Senza «zeropimchord» all'inizio di una misura il cursore sta sulla stanghetta.
    if (p) motore.invia(oggetto, 0, `setcursor [${p.voce} ${p.misura} ${p.posizione.join('/')}] @zeropimchord 1`);
    ascolto.suona(oggetto); return true;
  }
  base.suona = suona;
  const via = base.aggiungiTasto(TASTO, suona);
  return () => { via(); delete base.suona; };
}
