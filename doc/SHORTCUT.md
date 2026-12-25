# Mappa degli shortcut: bach.roll e bach.score

Fonte: documentazione ufficiale di bach (voci «mouse» e «keyboard») controllata con `roll_key` e `score_key` nel codice. Tasti per Mac.
**R** = roll, **S** = score. **\*** = presente nel codice ma non nella documentazione.

**Regola:** gli shortcut restano quelli di bach. Si cambia un tasto solo se il conflitto è provato. Al posto di Cmd si usa **Ctrl**; al posto di Option, con il mouse, si tiene premuta la **Z**. La traduzione sta nell'adattatore (`web/interazione.js`), mai nel codice di bach. Il tasto originale resta valido dove arriva.

## 1. Conflitti e cambiamenti

### Tasti cambiati

| bach | Azione | Dove | Al suo posto | Perché | Stato |
|---|---|---|---|---|---|
| Cmd T | Legatura di valore | S | Ctrl T | Chrome apre una scheda. Nell'app Claude Cmd T arriva | nell'app arrivano entrambi |
| Cmd Shift T | Blocca l'albero ritmico della misura | S | Ctrl Shift T | Chrome riapre una scheda. Nell'app Claude arriva | nell'app arrivano entrambi |
| Cmd 2 … Cmd 9 | Dividi gli accordi in 2 … 9 parti | S | Ctrl 2 … Ctrl 9 | nell'app Claude non arrivano | scelti da Davide, arrivano nell'app |
| Option con il mouse | tutti i gesti qui sotto | R S | Z tenuta premuta | nell'app Claude Option e il mouse selezionano un'area da commentare | scelta da Davide, funziona nell'app |

Alt + (pizzicato mano sinistra) non cambia tasto, ma negli artifact non era riconosciuto: corretto nell'adattatore, da provare su una tastiera vera.

### Option e i commenti di Claude

Nell'app Claude, Option e il mouse aprono **Comment**, il commento su un'area dell'artifact: il gesto non arriva a bach. Togliere il pulsante Comment dalla pagina (`ui`, `claims: ["comment"]`) e richiudere la modalità commento non basta: provato da Davide. Non c'è un'impostazione nota per spegnerlo.

Con la Z tenuta premuta, bach riceve lo stesso gesto come se fosse Option:

| bach | Con la Z | Azione | Dove |
|---|---|---|---|
| Alt trascina la testa | Z trascina | Copia in un nuovo accordo (S: nello stesso) | R S |
| Alt Shift trascina la testa | Z Shift trascina | Copia nello stesso accordo | R |
| Alt clic sulla linea di durata | Z clic | Nuovo punto | R S |
| Shift Alt clic | Z Shift clic | Nuovo marker | R S |
| Alt trascina un marker | Z trascina | Duplica | R S |
| Cmd Alt clic sul rigo | Z Cmd clic | Nuovo tempo | S |
| Cmd Alt trascina | Z Cmd trascina | Zoom sulla zona (Shift: riduci) | R S |
| Ctrl Alt trascina | Z Ctrl trascina | Scorri | R S |
| Shift Alt trascina la chiave | Z Shift trascina | Spazio sotto la voce | R S |
| Alt clic, o trascina, con il cursore visibile | Z clic, o trascina | Sposta il cursore di ascolto | R S |
| Alt nelle finestre degli slot | Z | Come Alt | R S |

- Davide preferirebbe Option: la Z resta finché nell'app Claude non c'è un modo per spegnere quel gesto. Dove Option arriva, vale ancora.
- Si preme prima la Z, poi gli altri tasti, poi si usa il mouse.
- Cmd Z e Cmd Shift Z restano annulla e ripeti: lì Cmd si preme per primo.
- La Z vale anche con la tastiera: Z e S fanno lo staccato, come Alt S. Restano fuori **Alt Z** (accento e staccato) e **Alt Shift Z** (accento e portato), perché la Z non può fare due parti insieme: lì serve Option.
- In bach la Z da sola è libera, anche nell'inserimento lineare. Mentre si scrive un testo resta una lettera. Se uno slot dell'utente usa la Z, vince lo slot e il sostituto non è disponibile.

### Provati nell'app Claude, senza cambiamenti

Prova a mano di Davide su Mac, 24 dicembre 2026: arrivano e restano come in bach.

| bach | Azione | Dove |
|---|---|---|
| Cmd Alt 2 … 9 | Dividi ogni accordo singolarmente | S |
| Cmd R | Riscrivi le alterazioni * | R S |
| Cmd Shift R | Porta le altezze alla griglia di toni * | R S |
| Cmd P | Mostra il cursore | R S |
| Cmd L, Cmd Shift L | Blocca, loop, testo | R S |
| Cmd F, G, Y | Distribuisci, raggruppa, allinea | R |
| Cmd D | Duplica le misure * | S |
| Cmd J | Solo | R S |
| Cmd Shift J, H, G, F, D, Y | Albero ritmico, dinamiche, unisci | S |
| Cmd Alt Shift I | Accelerando o rallentando | S |
| Cmd frecce | Seleziona l'elemento vicino | R S |
| Ctrl Shift ↑ ↓, Alt Ctrl ← → | Altezza, durata | R S |
| Cmd I, Cmd U, Cmd Alt V, Cmd Shift C, X, V | Inspector, mute, copia e incolla | R S |
| Ctrl clic | Velocity, loop, inserimento lineare | R S |

Ctrl Alt F, G e D, tenuti di riserva per Cmd F, G e D, non servono nell'app.

### Gli stessi tasti nell'app Claude e nel browser

La pagina è la stessa nei due posti e accetta sia i tasti di bach sia i sostituti. Questi arrivano sia nell'app Claude sia in Firefox:

| Al posto di | Si usa ovunque |
|---|---|
| Cmd T, Cmd Shift T | Ctrl T, Ctrl Shift T |
| Cmd 2 … Cmd 9 | Ctrl 2 … Ctrl 9 |
| Option con il mouse | Z tenuta premuta (in Firefox non ancora provata a mano) |

Tutti gli altri restano quelli di bach. In Chrome e Safari non sono ancora provati.

### Firefox su Mac

Prova a mano di Davide, 25 dicembre 2026: arrivano 61 voci su 63.

- Cmd T non arriva: vale Ctrl T. Cmd Shift T arriva.
- Cmd 2 … Cmd 9 arrivano, e anche i sostituti Ctrl 2 … Ctrl 9.
- Ctrl clic non arrivava: Firefox su Mac non manda il clic nel modo consueto (`pointerdown`). Corretto in `web/interazione.js`, il gesto resta quello di bach. Riprovato a mano: arriva.

### Non ancora provati

- Gli stessi tasti in Chrome e Safari su Mac. Che Chrome tenga per sé Cmd T e Cmd Shift T risulta dal suo codice, non da una prova.
- Option e una lettera senza altri tasti (articolazioni, compresi Alt Z e Alt Shift Z), nell'app Claude.

L'elenco completo delle prove è in `prove/gesti/esiti.md`; la pagina per rifarle è `prove/gesti/conflitti.html`.

## 2. Tasti comuni a roll e score

### Modifica
| Tasto | Azione |
|---|---|
| Backspace | Elimina la selezione. Su una coda: toglie il glissando |
| ↑ ↓ | Altezza di un passo |
| Shift ↑ ↓ | Altezza di un'ottava |
| Ctrl Shift ↑ ↓ | Altezza senza cambiare voce |
| Ctrl A … Ctrl G | Trasforma in La, Si, Do, Re, Mi, Fa, Sol |
| Cmd R | Riscrivi le alterazioni * |
| Cmd Shift R | Porta le altezze alla griglia di toni * |
| Cmd L, con selezione | Blocca o sblocca |
| Cmd Z, Cmd Shift Z | Annulla, ripeti |
| Cmd C, Cmd X, Cmd V | Copia, taglia, incolla |
| Cmd Shift C | Copia tutti gli slot della nota |
| Cmd A | Seleziona tutto |
| Cmd frecce | Seleziona l'elemento vicino |
| Cmd I | Inspector |
| Esc su un punto del glissando | Curva riportata al valore iniziale |

### Ascolto
| Tasto | Azione |
|---|---|
| Spazio | Suona o ferma |
| Shift Spazio | Suona la selezione. Durante l'ascolto: pausa |
| Invio | Cursore all'inizio, o all'inizio del loop |
| V | Invia la selezione fuori dal tempo |
| Shift Alt V | Invia tutto il contenuto |
| Cmd P | Mostra il cursore |
| Cmd J | Solo |
| Cmd U | Mute |
| Cmd L, senza selezione | Mostra il loop |
| Cmd Shift L, senza selezione | Attiva il loop |

### Slot
| Tasto | Azione |
|---|---|
| 1 … 9, 0 | Apri lo slot da 1 a 10 |
| D, L, A, H, T | Apri dinamiche, testo, articolazioni, testa, annotazione * |
| Shift Tab | Slot successivo |
| Shift Alt Tab | Slot precedente |
| Backspace | Elimina i punti selezionati |
| Esc | Chiudi |

Le lettere valgono con una sola nota o un solo accordo selezionato, e si cambiano nello slotinfo.

### Testo e dinamiche
| Tasto | Azione |
|---|---|
| Cmd Shift L, con selezione | Scrivi il testo |
| Cmd Shift D | Scrivi le dinamiche |
| Tab, Shift Tab | Accordo successivo, precedente |
| - a fine sillaba | Trattino fino alla sillaba dopo |
| ↑ ↓ su una dinamica | Più forte, più piano |
| Esc | Fine |

### Articolazioni
| Tasto | Azione | Tasto | Azione |
|---|---|---|---|
| Alt S | Staccato | Alt Shift S | Staccatissimo |
| Alt A | Accento | Alt P | Portato |
| Alt Z | Accento e staccato | Alt Shift Z | Accento e portato |
| Alt W | Portato e staccato | Alt F | Corona |
| Alt J | Martellato | Alt Shift J | Martellato e staccato |
| Alt T | Trillo | Alt G | Gruppetto |
| Alt M | Mordente superiore | Alt Shift M | Mordente inferiore |
| Alt N | Doppio mordente | Alt H | Armonico * |
| Alt B | Arcata in su | Alt Shift B | Arcata in giù (la documentazione dice Alt Shift N) |
| Alt R | Tremolo a 3 | Alt Shift R | Tremolo a 2 |
| Alt Ctrl Shift R | Tremolo a 1 | Alt + | Pizzicato mano sinistra |
| Alt Backspace | Togli le articolazioni | | |

## 3. Solo bach.roll

| Tasto | Azione |
|---|---|
| ← → | Sposta l'onset. Su una coda: cambia la durata |
| Shift ← → | Lo stesso, più veloce |
| Alt ← → | Durata, con i punti del glissando in proporzione |
| Alt Ctrl ← → | Durata, con i punti fermi al loro posto |
| Shift Backspace | Elimina e chiudi il vuoto * |
| Cmd G | Raggruppa o separa |
| Cmd Y | Allinea gli onset |
| Cmd F | Distribuisci nel tempo |
| Cmd V | Incolla alla posizione del mouse |
| Cmd Shift V | Incolla sul posto |
| Cmd Alt V | Sostituisci la selezione |
| Alt V | Invia l'accordo intero |

## 4. Solo bach.score

| Tasto | Azione |
|---|---|
| Cmd 2 … Cmd 9 | Dividi in 2 … 9 parti |
| Cmd Alt 2 … 9 | Dividi ogni accordo singolarmente |
| Cmd Shift Y | Unisci gli accordi |
| Cmd T | Legatura di valore |
| Cmd D | Duplica le misure selezionate * |
| Shift Backspace | Elimina le misure. Su una stanghetta: larghezza iniziale |
| Cmd Shift L, con misure selezionate | Blocca le stanghette |
| Tab | Ricalcola le travature |
| Cmd Shift G | Aggiungi un livello ritmico |
| Cmd Shift H | Togli il livello più esterno |
| Cmd Shift J | Togli tutti i livelli |
| Cmd Shift F | Fissa i livelli |
| Cmd Shift T | Blocca l'albero ritmico |
| Cmd Alt Shift I, su un tempo | Accelerando o rallentando |
| Cmd V | Incolla sulle misure selezionate |
| Shift V | Invia l'accordo intero |

Per Tab con i modificatori, documentazione e codice non coincidono: la documentazione indica Shift per rileggere i gruppi irregolari, il codice legge Alt. Da provare in Max.

## 5. Inserimento lineare

Si entra con Ctrl clic sul rigo e si esce con Esc.

| Tasto | Roll | Score |
|---|---|---|
| ← → | Sposta il cursore | Accordo precedente, successivo |
| ↑ ↓ | Altezza del cursore (Shift: ottava) | uguale |
| Cmd frecce | Per accordi o per voci | Fra le misure |
| 1 … 9 | Durata, in multipli del passo | 1 = 1/64, 2 = 1/32, 3 = 1/16, 4 = 1/8, 5 = 1/4, 6 = 1/2, 7 = intero, 8 = breve |
| . | | Punto * |
| A … G | Inserisci o cambia la nota | uguale |
| N | Aggiungi una nota all'accordo | uguale |
| + - | Altezza su o giù | uguale |
| R | | Pausa * |
| T | | Legatura di valore |
| X | | Acciaccatura * |
| Alt 3, 5, 6, 7, 9 | | Gruppo irregolare |
| Alt ← → | Sposta di 1 ms | |
| Backspace, Shift Backspace | Elimina l'accordo, la nota | uguale |

## 6. Mouse

| Gesto | Roll | Score |
|---|---|---|
| Cmd clic sul vuoto | Aggiungi una nota | Aggiungi una misura |
| Cmd clic su una pausa | | Trasforma in nota |
| Cmd clic su una nota | Elimina | Elimina |
| Trascina la testa | Onset e altezza (Shift: uno solo) | Altezza |
| Alt trascina la testa | Copia in un nuovo accordo | Copia nello stesso accordo |
| Alt Shift trascina la testa | Copia nello stesso accordo | |
| Trascina la coda | Durata e glissando | Glissando |
| Ctrl trascina la testa | Velocity | Velocity |
| Alt clic sulla linea di durata | Nuovo punto | Nuovo punto |
| Ctrl trascina la linea di durata | Curva | Curva |
| Cmd clic su un punto | Elimina | Elimina |
| Shift Alt clic | Nuovo marker | Nuovo marker (fuori dai righi) |
| Alt trascina un marker | Duplica | Duplica |
| Ctrl trascina sul vuoto | Loop | Loop |
| Cmd Alt clic sul rigo | | Nuovo tempo |
| Ctrl trascina un tempo | | Cambia il valore |
| Shift trascina la stanghetta | | Larghezza della misura |
| Cmd rotella | Zoom | Zoom |
| Cmd Alt trascina | Zoom sulla zona (Shift: riduci) | uguale |
| Ctrl Alt trascina | Scorri | Scorri |
| Clic destro | Menu | Menu |

I gesti dentro le finestre degli slot cambiano per tipo di slot: il riferimento è la voce «mouse» della documentazione di bach (`docs/refpages/bach_ref/bach.roll.maxref.xml`).

## 7. Funzioni nostre, dopo il prototipo

| Tasto | Azione | Libero in bach? |
|---|---|---|
| S | Legatura di portamento | sì |
| W | Mostra i marker warp | sì |

Non valgono durante l'inserimento lineare o mentre si scrive un testo. Se uno slot o un comando dell'utente usa S o W, vince quello dell'utente.
