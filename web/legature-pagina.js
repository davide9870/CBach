// legature-pagina.js — mette le legature di portamento nella pagina principale:
// archi su roll e score, suono legato e, per lo score, l'esportazione MusicXML.
//
//   const l = creaLegaturePagina({ motore, ascolto, prima });
//   l.aggiungi(nome, riquadro, documento);    // per ogni roll o score
// prima: l'elemento davanti a cui stanno le due misure del suono. documento è
// facoltativo (documento.js). Il livello di disegno è uno per riquadro, in
// riquadro.livello: chi ne ha bisogno lo riusa.
import { creaLivello } from './livello.js';
import { creaLegature } from './script/legature.js';
import { creaDurate, REGOLE } from './script/durate.js';
import { conLegature } from './script/musicxml.js';
import { creaArchi, creaRegole } from './legature.js';

export function creaLegaturePagina({ motore, ascolto, prima }) {
  const legature = {}, archi = {};
  ascolto.modificatori.push(creaDurate((o) => Object.values(legature).find((l) => l.oggetto === o), REGOLE));
  prima?.before(creaRegole(REGOLE));
  function aggiungi(nome, riquadro, documento) {
    const tipo = riquadro.tela.parentElement.dataset.tipo, l = legature[nome] = creaLegature(motore, riquadro.oggetto, tipo);
    archi[nome] = creaArchi({ motore, riquadro, livello: riquadro.livello ??= creaLivello(riquadro), legature: l });
    if (tipo === 'score') documento?.aggiungiEsportazione({ etichetta: 'MusicXML, with slurs (.musicxml)', estensione: 'musicxml', crea: () => musicxml(motore, l) });
  }
  function togli(nome) { archi[nome]?.chiudi(); delete archi[nome]; delete legature[nome]; }
  return { legature, archi, aggiungi, togli };
}

// bach scrive il file come sempre, poi si aggiungono i segni delle legature.
export function musicxml(motore, legature) {
  motore.invia(legature.oggetto, 0, 'exportxml /esporta.musicxml'); motore.avanza(0);
  const testo = motore.file.readFile('/esporta.musicxml', { encoding: 'utf8' });
  motore.file.unlink('/esporta.musicxml');
  return new TextEncoder().encode(conLegature(testo, legature));
}
