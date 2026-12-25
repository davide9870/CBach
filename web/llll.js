// llll.js — apre e riscrive i file di roll e score con le funzioni di bach.
// Qui non c'è nulla del browser: vale anche per chi usa il motore senza pagina.
// "motore" è quello di motore.js, "tipo" è 'roll' o 'score', "byte" un Uint8Array.
const QUI = '/tmp/documento';

// Contenuto che non può venire da un file: se dopo la lettura c'è ancora, bach non ha letto nulla.
const SPIA = 'spia-di-llll-js';
const FINTO = {
  roll: `roll [ [ 0. [ 6000. 100. 100 [ slots [ 7 ${SPIA} ] ] ] ] ]`,
  score: `score [ [ [ [ 4 4 ] ] [ 1 [ 6000. 100 0 [ slots [ 7 ${SPIA} ] ] ] ] ] ]`,
};

function leggiFile(motore, oggetto, nome) {
  const righe = [], smetti = motore.su('console', (o, livello, testo) => { if (o === oggetto && livello) righe.push({ livello, testo }); });
  try { motore.invia(oggetto, 0, `read ${nome}`); motore.avanza(0); } finally { smetti(); }
  return righe;
}
function perche(righe, tipo) {
  const testo = righe.map((r) => r.testo).join(' ');
  if (tipo === 'roll' && /bach\.score content/.test(testo)) return 'This file contains a score: open it in the score.';
  if (tipo === 'score' && /bach\.roll content/.test(testo)) return 'This file contains a roll: open it in the roll.';
  return `This file does not contain a ${tipo} that bach can read. Check that it is complete.`;
}

// Apre un file .txt o .llll salvato da bach; il formato lo riconosce bach dal contenuto.
// bach non dice sempre che un file è sbagliato: perciò lo si legge prima in un oggetto
// di prova. Se non va bene lancia un errore, e l'oggetto vero resta com'era.
// Restituisce gli avvisi di bach. L'apertura si annulla con «undo», come in Max.
//
// tonedivision (semitoni, quarti, ottavi di tono) non sta nel file: in Max lo tiene la patch.
// Se è troppo largo per le alterazioni scritte nel file, bach avvisa e poi le salva cambiate.
// In quel caso si passa a quarti o a ottavi di tono, il primo che basta.
export function apriLlll(motore, oggetto, tipo, byte) {
  motore.file.writeFile(QUI, byte);
  const prova = motore.crea(tipo), stretta = (r) => /microtonal approximation/.test(r.testo);
  try {
    motore.cambia(prova, 'tonedivision', motore.leggi(oggetto, 'tonedivision'));
    motore.invia(prova, 0, FINTO[tipo]);
    const righe = leggiFile(motore, prova, QUI);
    if (righe.some((r) => r.livello === 2 || /wrong input/i.test(r.testo)) || testoLlll(motore, prova).includes(SPIA)) throw new Error(perche(righe, tipo));
    if (righe.some(stretta)) for (const divisione of ['4', '8']) {
      motore.cambia(prova, 'tonedivision', divisione);
      if (!leggiFile(motore, prova, QUI).some(stretta)) { motore.cambia(oggetto, 'tonedivision', divisione); break; }
    }
    return leggiFile(motore, oggetto, QUI).map((r) => r.testo);
  } finally { motore.distruggi(prova); motore.file.unlink(QUI); }
}

// Il file che scriverebbe bach in Max: formato 'txt' (writetxt) oppure 'llll' (write).
// writetxt arrotonda a 6 decimali; quando non bastano se ne chiedono di più a bach.
export function scriviLlll(motore, oggetto, formato = 'txt') {
  if (formato !== 'txt') return scrivi(motore, oggetto, 'write', formato);
  const numeri = (testo) => testo.match(/-?\d+\.\d*/g) ?? [], servono = [...new Set(numeri(testoLlll(motore, oggetto)).map(Number))];
  let byte;
  for (const decimali of [6, 10, 15, 20, 30, 40]) {
    byte = scrivi(motore, oggetto, 'writetxt', formato, decimali === 6 ? '' : ` @maxdecimals ${decimali}`);
    const scritti = new Set(numeri(new TextDecoder().decode(byte)).map(Number));
    if (servono.every((n) => scritti.has(n))) break;
  }
  return byte.includes(92) ? new TextEncoder().encode(barre(new TextDecoder().decode(byte))) : byte;
}
// bach scrive la barra rovesciata senza proteggerla e rileggendola la perde: qui si raddoppia.
// Nei testi che cominciano con ` protegge però spazi e segni, e quelle barre restano come sono.
export const barre = (testo) => testo.replace(/"(?:[^"\\]|\\[^])*"|`(?:[^\s\\]|\\[^])*|\\/g, (p) => p[0] === '`' ? p.replace(/\\(?=[\p{L}\p{N}])/gu, '\\\\') : p[0] === '"' ? p.replace(/\\(?!")/g, '\\\\') : '\\\\');
function scrivi(motore, oggetto, messaggio, estensione, altro = '') {
  const nome = `${QUI}.${estensione}`, { esito, errore } = motore.invia(oggetto, 0, `${messaggio} ${nome}${altro}`);
  motore.avanza(0);
  if (esito) throw new Error(errore);
  const byte = motore.file.readFile(nome); motore.file.unlink(nome);
  return byte;
}

// Tutto il contenuto su una riga, da incollare in una message box di Max o nella riga dei messaggi.
export function testoLlll(motore, oggetto) {
  const r = motore.chiedi(oggetto, 'dump')?.find(([uscita]) => uscita === 0);
  if (!r) throw new Error(motore.errore() || 'bach gave no content.');
  return barre(r[1]);
}
