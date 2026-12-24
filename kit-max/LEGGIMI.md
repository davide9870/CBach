# Kit per Max

Con un clic apre 8 esempi in `bach.roll` e `bach.score`, salva gli llll ed esporta le immagini. I file salvati sono il modello con cui confrontare il port.

## Che cosa serve
- Max 8.2 o successivo.
- Il pacchetto **bach** installato (in Max: *File → Show Package Manager*, cerca «bach»). Il port usa il codice della versione 0.8.3: se la tua è diversa, scrivimi quale.

## Come si usa
1. Tieni la cartella `kit-max` intera, in un posto dove puoi scrivere (per esempio la Scrivania). Non spostare i file al suo interno.
2. Apri `kit.maxpat` in Max. Devi vedere 4 roll e 4 score, uno sotto l'altro. Se al loro posto c'è un riquadro con il solo nome, bach non è installato.
3. Premi **Run kit** una volta e aspetta circa 20 secondi. La riga accanto dice a che punto è.
4. Alla fine deve comparire **DONE: 8 of 8**.
5. Se Max chiede di salvare la patch, rispondi di no.
6. Mandami tutta la cartella `risultati`, anche se compare un errore.

Non cambiare zoom, font o attributi prima di premere il pulsante: le immagini servono con questi valori. Se premi di nuovo, i risultati vengono riscritti.

## Che cosa trovi in `risultati`
Per ogni esempio:
- `.txt`: l'llll in testo, leggibile;
- `.llll`: lo stesso contenuto nel formato di bach, senza arrotondamenti;
- `.png`: l'immagine di tutto l'esempio su una riga.

In più `rapporto.txt`, che dice che cosa è riuscito e con quale versione di Max.

## Se qualcosa non va
- **ERROR: cannot write in the folder 'risultati'**: la cartella manca oppure non si può scrivere lì. Sposta `kit-max` sulla Scrivania.
- **FINISHED WITH ERRORS**: manda lo stesso `risultati` e il testo della Max Console.
- Nella Max Console può comparire qualche avviso mentre bach apre i file di testo. Conta il rapporto.

## Gli esempi

| File | Che cosa contiene | Attributi |
|---|---|---|
| `roll-1-note-semplici` | note, alterazioni, due accordi, dinamiche MIDI diverse, chiave doppia | iniziali |
| `roll-2-quarti-e-ottavi` | scala per ottavi di tono, accordi microtonali, due alterazioni scelte a mano | `tonedivision 8` |
| `roll-3-slot-glissandi-curve` | glissandi dritti e curvi, slot di tipo funzione, lista, numero e testo | `tonedivision 4`, `bgslots 1` |
| `roll-4-marker-e-voci` | tre voci con nomi e chiavi diverse, quattro marker | iniziali |
| `score-1-metri` | 4/4, 3/4, (2+2+3)/8, 5/16, 2/2, 6/8, pause | iniziali |
| `score-2-gruppi-e-travature` | terzine, quintine, sestine, settimine, un gruppo dentro l'altro, figure miste | iniziali |
| `score-3-tempi-diversi` | due voci con metri e tempi propri, un accelerando | iniziali |
| `score-4-legature-e-segni` | legature di valore, acciaccature, dinamiche, articolazioni | iniziali |

Per tutti: `zoom 100` e `vzoom 100`, così l'immagine non dipende dall'altezza dell'oggetto.

La patch si rigenera con `python3 kit-max/strumenti/crea-patch.py`.
