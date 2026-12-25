// legature-pagina.js — mette le legature di portamento nella pagina principale:
// archi su roll e score, suono legato e, per lo score, l'esportazione MusicXML.
//
//   creaLegaturePagina({ motore, riquadri, ascolto, documenti, prima });
// riquadri e documenti per tipo ("roll", "score"); prima: l'elemento davanti a cui
// stanno le due misure del suono. documenti è facoltativo (documento.js).
// Il livello di disegno è uno per riquadro, in riquadro.livello: chi ne ha bisogno lo riusa.
import { creaLivello } from './livello.js';
import { creaLegature } from './script/legature.js';
import { creaDurate, REGOLE } from './script/durate.js';
import { conLegature } from './script/musicxml.js';
import { creaArchi, creaRegole } from './legature.js';

export function creaLegaturePagina({ motore, riquadri, ascolto, documenti, prima }) {
  const legature = {}, archi = {};
  for (const tipo of ['roll', 'score']) {
    const riquadro = riquadri[tipo], l = legature[tipo] = creaLegature(motore, riquadro.oggetto, tipo);
    archi[tipo] = creaArchi({ motore, riquadro, livello: riquadro.livello ??= creaLivello(riquadro), legature: l });
  }
  ascolto.modificatori.push(creaDurate((o) => Object.values(legature).find((l) => l.oggetto === o), REGOLE));
  prima?.before(creaRegole(REGOLE));
  documenti?.score.aggiungiEsportazione({ etichetta: 'MusicXML, with slurs (.musicxml)', estensione: 'musicxml', crea: () => musicxml(motore, legature.score) });
  return { legature, archi };
}

// bach scrive il file come sempre, poi si aggiungono i segni delle legature.
export function musicxml(motore, legature) {
  motore.invia(legature.oggetto, 0, 'exportxml /esporta.musicxml'); motore.avanza(0);
  const testo = motore.file.readFile('/esporta.musicxml', { encoding: 'utf8' });
  motore.file.unlink('/esporta.musicxml');
  return new TextEncoder().encode(conLegature(testo, legature));
}
