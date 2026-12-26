// altezza.js — quanto deve essere alto un riquadro: lo dice bach, che in Max allarga
// e stringe la propria scatola secondo voci e chiavi. Lo fa solo quando cambiano:
// per chiederlo si usa un oggetto di prova con le stesse voci e chiavi.
const COPIATI = ['voicespacing', 'stafflines', 'hidevoices'];

export function creaAltezze(motore) {
  const note = new Map();
  return (oggetto, tipo) => {
    const leggi = (a) => motore.leggi(oggetto, a), voci = Number(leggi('numvoices')) || 1, chiavi = leggi('clefs');
    const altri = COPIATI.map(leggi), vzoom = parseFloat(leggi('vzoom'));   // «Auto»: NaN
    const chiave = JSON.stringify([tipo, voci, chiavi, altri]);
    if (!note.has(chiave)) {
      const o = motore.crea(tipo);
      try {
        motore.misura(o, 900, 456, 1);
        COPIATI.forEach((a, i) => motore.cambia(o, a, altri[i]));
        for (const m of [`numvoices ${voci + 1}`, `numvoices ${voci}`, `clefs ${chiavi}`]) motore.invia(o, 0, m);
        motore.avanza(0);
        note.set(chiave, motore.altezza(o));
      } finally { motore.distruggi(o); }
    }
    return Math.round(note.get(chiave) * (vzoom > 0 ? vzoom / 100 : 1));
  };
}
