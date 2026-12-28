// suona.js — il tasto P, come in Dorico: suona dalla nota scelta (o dal cursore di inserimento);
// con due o più note o accordi scelti suona solo quelli e si ferma quando
// sono finiti (bach da solo andrebbe avanti in silenzio fino in fondo al brano); durante l'ascolto ferma.
const TASTO = 'P';

export function attacca(base) {
  const { ascolto, oggetto, motore } = base;
  let guardia = 0; const lascia = () => { clearInterval(guardia); guardia = 0; };
  // Quando finisce, in ms, l'ultimo degli accordi scelti; una nota legata dura fino in fondo alla legatura.
  function fine() {
    let ultimo = 0; const musica = base.musica();
    for (const [voce, suoi] of Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce)) {
      const scritti = musica[voce - 1].flatMap((m) => m.accordi).filter((a) => !a.pausa);
      suoi.forEach((a, i) => {
        if (!a.scelto) return;
        while (scritti[i]?.note.some((n) => n.legata) && suoi[i + 1]) i++;
        ultimo = Math.max(ultimo, suoi[i].onset + suoi[i].durata);
      });
    }
    return ultimo;
  }
  function suona() {
    lascia();
    if (!ascolto) return false;
    if (ascolto.staSuonando(oggetto)) { ascolto.ferma(oggetto); return true; }
    const scelti = base.scelta();
    if (scelti.filter((a) => !a.pausa).length > 1) {
      const termine = fine(); let partito = false; ascolto.suona(oggetto, true);
      if (termine > 0) guardia = setInterval(() => {
        if (!ascolto.staSuonando(oggetto)) { if (partito) lascia(); return; }
        partito = true; if (ascolto.cursore(oggetto) >= termine) { lascia(); ascolto.ferma(oggetto); }
      }, 15);
      return true;
    }
    const p = scelti[0] ?? (base.inserimento?.attivo ? base.punto() : null);
    // Senza «zeropimchord» all'inizio di una misura il cursore sta sulla stanghetta.
    if (p) motore.invia(oggetto, 0, `setcursor [${p.voce} ${p.misura} ${p.posizione.join('/')}] @zeropimchord 1`);
    ascolto.suona(oggetto); return true;
  }
  base.suona = suona;
  const via = base.aggiungiTasto(TASTO, suona);
  return () => { lascia(); via(); delete base.suona; };
}
