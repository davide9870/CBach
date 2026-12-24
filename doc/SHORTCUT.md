# Mappa degli shortcut: bach.roll e bach.score

Fonte: documentazione ufficiale di bach (voci «mouse» e «keyboard») controllata con `roll_key` e `score_key` nel codice. Tasti per Mac.
**R** = roll, **S** = score. **\*** = presente nel codice ma non nella documentazione.

**Regola:** gli shortcut restano quelli di bach. Si cambia un tasto solo se il conflitto è reale, e la sostituzione è sempre la stessa: **Ctrl al posto di Cmd**. La traduzione sta nell'adattatore, mai nel codice di bach.

## 1. Conflitti

### Da sostituire: il browser tiene il tasto per sé

| bach | Azione | Dove | Sostituzione |
|---|---|---|---|
| Cmd T | Legatura di valore | S | Ctrl T |
| Cmd Shift T | Blocca l'albero ritmico della misura | S | Ctrl Shift T |

### Da provare: di solito la pagina può intercettarli

Se la prova riesce, restano come in bach. Se fallisce, si usa Ctrl.

| bach | Azione | Dove | Nel browser |
|---|---|---|---|
| Cmd 2 … Cmd 9 | Dividi gli accordi in 2 … 9 parti | S | cambia scheda |
| Cmd Alt 2 … 9 | Dividi ogni accordo singolarmente | S | |
| Cmd R | Riscrivi le alterazioni * | R S | ricarica |
| Cmd Shift R | Porta le altezze alla griglia di toni * | R S | ricarica senza cache |
| Cmd P | Mostra il cursore | R S | stampa |
| Cmd L, Cmd Shift L | Blocca, loop, testo | R S | barra dell'indirizzo |
| Cmd F | Distribuisci nel tempo | R | cerca |
| Cmd G | Raggruppa | R | cerca successivo |
| Cmd Y | Allinea gli onset | R | cronologia |
| Cmd D | Duplica le misure * | S | preferiti |
| Cmd J | Solo | R S | download |
| Cmd Shift J, H, G, F, D, Y | Albero ritmico, dinamiche, unisci | S | varie |
| Cmd Alt Shift I | Accelerando o rallentando | S | strumenti sviluppatore |
| Cmd ← → | Nota precedente, successiva | R S | indietro, avanti |
| Ctrl clic | Velocity, loop, inserimento lineare | R S | menu contestuale |

Attenzione: con Ctrl, le lettere da A a G sono già usate da bach (cambiano la nota). Se Cmd F, G o D falliscono, serve un altro tasto: **Ctrl Alt F, G, D**.
Anche gli shortcut dell'app Claude vanno provati dal vivo: non ne ho un elenco verificato.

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
