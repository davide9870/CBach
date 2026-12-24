# Port di bach.roll e bach.score per la skill

Sei uno dei fili di lavoro di questo progetto. Leggi tutto, poi svolgi **solo il filo che ti indico** (per esempio «Filo 2A»). Se non ne indico uno, leggi `DIARIO.md` nel repository, dimmi a che punto siamo e quale filo conviene aprire.

Valgono sempre le istruzioni del progetto (`ISTRUZIONI.md`): regole, ruoli e modo di lavorare stanno lì. `SINTESI.md` spiega come si è arrivati alle scelte.

## Obiettivo

Far funzionare il codice originale di bach (bachfamily/bach, GPLv3) fuori da Max, con `bach.roll` e `bach.score` identici per aspetto e comportamento. Primo uso: una skill per Claude, come pagina in WebAssembly. Più avanti lo stesso motore, compilato in nativo, servirà per una traccia roll collegata a Reaper.

**Conta un port che funziona bene, non il numero di funzioni.**

## Fuori dal progetto per ora

Quantizzazione (anche `bach.quantize`), quantizzatore di parziali, conversione fra roll e score, prompt sulla selezione, confronto fra versioni, Reaper.

## Struttura

| Strato | Cartella | Contenuto |
|---|---|---|
| bach | `esterni/bach` | codice originale, versione fissata, scaricato dallo script |
| Finto Max | `finto-max/` | le 271 funzioni di Max elencate in `doc/funzioni-max.txt` |
| Ponte | `ponte/` | i pochi comandi usati dall'esterno, uguali per WebAssembly e nativo |
| Adattatore | `web/` | schermo, mouse, tastiera, testo, menu, audio nel browser |
| Script | `script/` | warp, legature, modificatore delle durate |
| Pannelli | `web/pannelli/` | inspector dell'oggetto, riferimento, riga dei messaggi |

Il finto Max non deve contenere nulla che riguardi il browser: tutto ciò che dipende dalla piattaforma passa per l'adattatore. È quello che permetterà di riusarlo in nativo.

**Comandi minimi del ponte:** crea roll o score, distruggi, invia un messaggio in forma di llll, ricevi le uscite, elenca messaggi e attributi registrati, leggi e cambia un attributo, disegna, mouse, tasto, avanza il tempo, avvisa quando qualcosa cambia.

**Catena del suono:** bach → uscita → modificatori → player. I modificatori lavorano sulle note già uscite da bach e non cambiano mai il roll o lo score.

## Punto di partenza, già verificato

- `compila/compila.sh nativo` e `compila/compila.sh wasm` compilano 67 file su 69, roll e score compresi. Restano `llll_files.c` e `bach_codableobj.cpp`, per variabili definite solo per Mac e Windows.
- È servita una modifica: due righe in `bach_threads.h`.
- **Nulla è ancora stato collegato né eseguito.** Mancano le librerie SDIF e MusicXML e l'oggetto `bach`.
- Gli header di Max vengono da `Cycling74/max-sdk-base` (licenza MIT).
- In bach le misure di Bravura sono in parte segnate «TO DO».
- `strumenti/estrai-riferimento.py` ricava dal codice e dalla documentazione 130 messaggi e 198 attributi di `bach.roll`, 147 e 274 di `bach.score`, con tipo, categoria, valore iniziale e descrizione.

Rischi da affrontare presto: classi e attributi di Max; puntatori a 32 bit in WebAssembly mentre gli header dichiarano 64; thread e mutex nel browser; eccezioni e `setjmp`.

## Interfaccia

**Tutta in inglese**: pulsanti, schede, messaggi, errori, testi di aiuto. Bozza di riferimento, ancora modificabile: `doc/interfaccia/` (file `.dc.html` da leggere come riferimento, non da riusare come codice) e https://claude.ai/artifact/U8fEH9M5kFZW8N62LM1U6M

- **Al centro:** l'oggetto di bach, con i suoi colori e la sua grafica. Font Bravura.
- **Barra in alto:** titolo, Play, Stop, Loop, scelta del suono, Warp markers (solo roll, dal Filo 6W), Copy llll, Export. Nessun pulsante per legature e slot: si usano S e i numeri, come in bach.
- **Sotto la notazione:** riga «Message to roll» o «Message to score» con Send e le risposte. Fa da message box: accetta ogni messaggio e ogni `attributo valore`.
- **Pannello a destra, tre schede:**
  1. **Selection:** l'inspector originale di bach per l'elemento scelto. Cmd I porta qui.
  2. **Roll** o **Score:** l'inspector dell'oggetto, come in Max. Tutti gli attributi per categoria, con ricerca, controllo adatto al tipo (casella, colore, menu, testo), valori cambiati in evidenza e «Reset to defaults». Il «?» apre la voce del riferimento.
  3. **Reference:** messaggi e attributi con ricerca, argomenti, descrizione ed esempi, più le voci di bach su mouse e tastiera. «Use in message» copia il nome nella riga dei messaggi.

Gli elenchi si generano da bach, mai a mano. Le descrizioni si mostrano per intero.

## Tappe e fili

```
0 Base → 1 Motore ─┬─ 2A Disegno ────┐
                   ├─ 2B Interazione ─┤
                   ├─ 2C Ascolto ─────┼─ 3 Prototipo ─┬─ 4R Roll ──┐
                   └─ 2D Pannelli ────┘               └─ 4S Score ─┴─ 5 Skill ─┬─ 6W Warp
                                                                               └─ 6L Legature
```

### Filo 0 · Base
- Prepara il repository con questi file, i due compilatori e le prove automatiche.
- Sistema gli ultimi due file, aggiungi SDIF, MusicXML e l'oggetto `bach`.
- Scrivi `ponte/ponte.h` e `DIARIO.md`.
- Prepara il **kit per Max**: una patch che apre gli esempi, salva gli llll ed esporta le immagini con un solo clic. Esempi: 4 roll (note semplici; quarti e ottavi di tono; slot, glissandi e curve; marker e più voci) e 4 score (metri diversi; gruppi irregolari e travature; tempi diversi per voce; legature di valore, acciaccature, dinamiche e articolazioni).

**Fatto quando:** tutto si compila nei due modi e il kit è pronto.

### Filo 1 · Motore senza finestra
- Finto Max: memoria, simboli, atomi, dizionari, classi, attributi, messaggi, uscite, orologi.
- Crea un roll e uno score, carica un llll, riscrivilo.

**Fatto quando:** gli 8 esempi tornano uguali a quelli salvati da Max, anche in WebAssembly, e undo e redo funzionano da messaggio. **Se classi e attributi si rivelano ingestibili, fermati e dimmelo: è il punto in cui si decide se continuare.**

### Filo 2A · Disegno
- `jgraphics`, livelli, testo e font su una superficie astratta, con una versione per il browser.
- Prima «November for bach», per il confronto con Max. Poi Bravura, correggendo le misure nel finto Max.

**Fatto quando:** le 8 immagini coincidono con quelle di Max, salvo la sfumatura dei bordi.

### Filo 2B · Interazione
- Mouse, tastiera, campi di testo, menu, appunti, cursori, inspector originale di bach per l'elemento scelto.
- Tabella degli shortcut e prova di ogni conflitto nel browser e nell'app Claude.
- Finché 2A non è pronto, controlla i risultati sui dati e non sull'immagine.

**Fatto quando:** ogni riga di `doc/SHORTCUT.md` è provata e segnata.

### Filo 2C · Ascolto
- Orologi, cursore, loop, solo, mute, selezione.
- Le note in uscita da bach suonano con SuperCollider nel browser. Usa come riferimento la skill attuale `bach-notazione`, se disponibile: SuperSonic, suoni e pianoforte. Non copiarne il legato.
- Prevedi nella catena un posto per i modificatori fra l'uscita di bach e il player, con accesso all'elenco completo delle note prima dell'avvio.

**Fatto quando:** onset, durate, glissandi, slot di ampiezza e tempi diversi per voce arrivano giusti e il cursore è a tempo.

### Filo 2D · Pannelli
- Inspector dell'oggetto, riferimento e riga dei messaggi, come in «Interfaccia».
- Nomi, tipi e valori attuali vengono da ciò che bach registra nel finto Max; descrizioni, categorie e argomenti da `strumenti/estrai-riferimento.py`. Se i due elenchi non coincidono, segnalalo nel diario.

**Fatto quando:** ogni attributo di roll e score si legge e si cambia dal pannello, il valore torna uguale se richiesto a bach, e un messaggio sbagliato dà una risposta chiara.

### Filo 3 · Prototipo
- Unisci 2A, 2B, 2C e 2D in una pagina con roll e score, ciascuno nel proprio riquadro.

**Fatto quando:** apro un llll, lo modifico, lo ascolto e lo riporto in Max senza perdere nulla.

### Filo 4R · Rifinitura roll — Filo 4S · Rifinitura score
- Correggono ciò che trovo provando il prototipo: slot di ogni tipo, inspector, marker, gruppi nel roll; misure, alberi ritmici, inserimento lineare, spaziatura nello score.
- Per lo score annota le differenze rispetto a *Behind Bars*, senza intervenire: decideremo dopo.

### Filo 5 · Skill
- Pagina leggera, salvataggio, dati leggibili e modificabili da Claude, esportazione llll, MusicXML, MIDI e immagine con le funzioni di bach.
- Nome diverso dalla skill attuale, che resta in uso finché non approvo il cambio. Consegna l'intera cartella come pacchetto.

### Filo 6W · Warp (solo roll)
- Marker messi a mano, mai in automatico, uguali per tutte le voci. Il warp è sempre attivo; W mostra o nasconde i marker, disegnati su un livello sopra bach.
- Un marker collega un tempo originale a un tempo mostrato; fra due marker il rapporto è lineare e deve restare crescente.
- Quando un marker si muove, ogni tempo torna al suo valore originale con la vecchia mappa e poi passa nella nuova. Così le note modificate a mano sono già a posto, senza conservare una copia.
- Onset e fine nota si trasformano separatamente. I punti di glissandi e slot relativi seguono la mappa; gli slot in millisecondi restano fissi. Scelta per ogni slot.
- Nessun punto aggiunto quando un marker cade dentro una nota.
- Un trascinamento è un solo passo di undo, insieme alla mappa.
- La mappa si salva accanto all'llll; a richiesta si esporta come marker di bach.

### Filo 6L · Legature (roll e score)
Legatura di portamento, da non confondere con la legatura di valore (Cmd T, già in bach). **Non prendere a modello la skill `bach-notazione`: lì funziona male.** Il messaggio `legato` di bach è un'altra cosa: cambia le durate, quindi non si usa.

**Che cos'è.** Un arco con una nota iniziale e una finale nella stessa voce. Le note in mezzo non si salvano: sono tutte quelle che in quel momento stanno fra i due estremi. Una nota può chiudere un arco e aprirne un altro. Niente archi annidati.

**Tasto S.**
- Due o più note scelte: arco dalla prima all'ultima. Più voci: un arco per voce.
- Una sola nota: arco fino alla nota successiva.
- Stessi estremi di un arco che c'è già: lo toglie.
- Se il nuovo arco ne incrocia un altro, lo sostituisce. Avere un estremo in comune non è un incrocio.
- Ogni S è un solo passo di undo.

**Dati.** Slot `legato` di tipo llll, primo posto libero partendo dal 30. Contiene `[inizio id]`, `[fine id]` o entrambi, su tutte le note dell'accordo estremo. In una catena di legature di valore: inizio sul primo accordo, fine sull'ultimo.

**Modifiche alle note.**
- Spostata, trasposta o allungata: l'arco la segue. Se gli estremi si scambiano di ordine, si scambiano i ruoli.
- Nota aggiunta fra gli estremi: entra nell'arco. Nota interna eliminata: l'arco resta.
- Estremo eliminato o passato a un'altra voce: l'arco sparisce e l'undo lo riporta.
- Copia di entrambi gli estremi: nuovo arco con un nuovo id. Copia di uno solo: nessun arco.
- Nello score, provare anche divisione e unione degli accordi.

**Suono.** Un modificatore di durate allunga la nota **fuori dal roll**: roll → uscita → modificatore → player. Non tocca né i dati né il disegno.
- Vale per ogni nota sotto un arco, tranne l'ultima. «Successiva» è l'onset distinto che viene dopo, fra le note dello stesso arco. In un accordo vale per tutte le sue note.
- La fine sonora diventa onset della successiva + **20 ms**, se il vuoto fra le due note è al massimo **100 ms**. Oltre, il silenzio resta.
- Il modificatore può solo allungare. Se la nota finisce già più tardi, non cambia nulla.
- Score: una pausa scritta resta pausa.
- Inviluppi e glissandi restano sulla durata scritta, mai stirati; nella parte aggiunta la nota tiene l'ultimo valore. Se l'inviluppo finisce a zero, si sente zero.
- Le dissolvenze contro i click coincidono con la sovrapposizione: mentre una nota scende, l'altra sale.
- Sovrapposizione e soglia del vuoto si regolano dall'interfaccia. I valori iniziali vanno verificati all'ascolto.
- La lista si prepara leggendo tutto l'oggetto prima di suonare, così funziona anche partendo da metà frase.
- Vale per ogni player. Il pianoforte collega le note, ma ognuna mantiene il suo attacco.

**Disegno.** Su un livello sopra bach, ricalcolato a ogni ridisegno.
- Roll: sopra le note. Score: dalla parte opposta ai gambi; sopra se i gambi sono misti.
- Gli estremi stanno al centro della testa, o alla punta del gambo se l'arco è dalla parte del gambo. La curva evita teste, gambi e alterazioni interne.
- `dumpnotepixelpos` dà le teste e le alterazioni, non i gambi: per quelli il ponte legge i dati di bach senza modificarlo.
- Clic seleziona, Backspace elimina, il menu contestuale cambia lato. Se un estremo è fuori dalla vista, l'arco esce dal bordo.

**Esportazione.** Aggiunta al MusicXML dopo l'esportazione di bach.

**Fatto quando** passano queste prove: due note attaccate senza inviluppo suonano senza click né cali evidenti; un vuoto di 60 ms si riempie, uno di 300 ms resta; una sovrapposizione scritta di 50 ms non cambia; durate e onset nel roll sono identici prima e dopo l'ascolto; un inviluppo legato non si stira; due archi con una nota in comune suonano come due frasi; un arco sopravvive a spostamento, copia, undo, salvataggio e passaggio in Max; l'arco non tocca le note a tre livelli di zoom.

## Per cominciare

Se non hai accesso al repository, chiedimi quale usare. Poi ripeti in poche righe che cosa farai nel filo indicato e parti.
