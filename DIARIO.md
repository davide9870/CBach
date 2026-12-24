# Diario

## 24 dicembre 2026 — prima del Filo 0
- Fatto: script di compilazione, elenco delle funzioni di Max, mappa degli shortcut.
- Provato da zero: 67 file su 69 compilati, in nativo (Linux) e in WebAssembly.
- Non provato: collegamento, esecuzione, disegno, shortcut nel browser.
- Modifica a bach n. 1: tolte due dichiarazioni in `bach_threads.h`, scritte per il compilatore di Windows e incompatibili con clang.
- Prossimo passo: Filo 0.

## 24 dicembre 2026 — interfaccia e legature
- Fatto: bozza dell'interfaccia in inglese (`doc/interfaccia/`), script che estrae messaggi e attributi, istruzioni e sintesi.
- Deciso: legatura con prolungamento della nota fuori dal roll; nuovo Filo 2D per i pannelli.
- Provato: lo script di estrazione; nella bozza i pannelli e alcuni messaggi, con dati veri ma senza bach.
- Prossimo passo: Filo 0.

## 24 dicembre 2026 — Filo 0, base (ramo `filo-0`)
**Fatto**
- I file del progetto sono su `main`; `ponte/ponte.h` ha la prima versione dei comandi del ponte.
- Si compilano tutti i file, 112 su 112, in nativo e in WebAssembly: i 69 di prima, l'oggetto `bach`, MusicXML, FFT e SDIF. Nessuna nuova modifica a bach.
- Gli ultimi due file (`llll_files.c`, `bach_codableobj.cpp`) usano il ramo scritto per Mac, attivato da fuori con `compila/piattaforma.h`. Vale anche per `score_files.cpp`, che senza un ramo saltava in silenzio i file `.mxl` e il PDF di LilyPond. I comandi di sistema del Mac non si eseguono: si segnalano con il loro nome. Aprire un `.mxl` compresso quindi non funziona ancora; il MusicXML normale non passa di lì.
- Prove automatiche: `prove/prova.sh`.

**Scelte tecniche (si possono cambiare)**
- WebAssembly con Emscripten 7.0.5 al posto di wasi-sdk: gestisce eccezioni e `setjmp`, che in bach servono. L'opzione `MEMORY64=2` tiene numeri e puntatori a 64 bit nel codice, come su Mac, e produce un file adatto ai browser a 32 bit. Emscripten avvisa che potrebbe toglierla in futuro: per questo la versione è fissata.
- `EMULATE_FUNCTION_POINTER_CASTS`: Max chiama i metodi con argomenti diversi da quelli dichiarati, e senza questa opzione WebAssembly si ferma. Provato in un programma piccolo, con e senza.
- Roll, score e `bach` in Max sono tre file separati e ripetono 9 nomi. Qui stanno in un solo programma, quindi `compila/moduli.h` li distingue: gli avvii diventano `bach_ext_main`, `roll_ext_main`, `score_ext_main`.
- Corretti i numeri di versione passati a bach: 0.8.3.0 e, per gli llll, 0.8.0.0. Prima erano 0.8 e 1.

**Da sapere**
- Le funzioni di Max da scrivere sono 299: le 271 dell'elenco più le 28 di `compila/funzioni-in-piu.txt`.
- In Linux esiste già una funzione `error`, diversa da quella di Max: se manca nel finto Max, il programma si collega lo stesso ma usa quella sbagliata.
- `bach_pitch.cpp` chiede memoria a Max prima dell'avvio del programma.
- SDIF serve solo a `bach.readsdif` e `bach.writesdif`: roll e score non lo usano.

**Provato**: compilazione e collegamento nei due modi; frazioni, FFT, lettura e scrittura MusicXML, SDIF, eccezioni, in nativo e in WebAssembly, con Node e con Chromium. Tutto rifatto da una copia pulita del repository.

**Non provato**: roll, score e l'oggetto `bach` in esecuzione (serve il finto Max, Filo 1); compilazione su Mac.

**Prossimo passo**: Filo 1. Ramo unito a `main` con l'approvazione di Davide.

## 24 dicembre 2026 — Filo 0, kit per Max
- Fatto: cartella `kit-max/` con la patch, lo script `kit.js`, gli 8 esempi e le istruzioni (`kit-max/LEGGIMI.md`).
- Scelte, tutte reversibili: un oggetto per ogni esempio, così un esempio non lascia tracce nel successivo; `vzoom` fisso a 100 invece di `Auto`, perché altrimenti l'immagine dipende dall'altezza dell'oggetto; immagini con `@view line` a 72 dpi.
- Provato: il lettore di llll originale di bach, compilato in nativo su Linux con poche funzioni di Max sostituite, legge tutti gli 8 esempi. Le misure degli score sono piene. `kit.js` gira in un finto Max di prova, con i casi giusti e con quattro guasti. Il conteggio delle note legge 1119 llll veri presi dalle patch di aiuto di bach.
- Non provato: nulla è stato aperto in Max. Restano da vedere la patch, il salvataggio con il percorso completo (lo script prova due modi di scriverlo), l'aspetto degli esempi e il contenuto che bach salva.
- Utile per il Filo 1: per leggere e riscrivere un llll in testo bastano circa quindici funzioni del finto Max (memoria, simboli, stringhe) e l'avvio di `bach_setup`. Le patch in `esterni/bach/help` contengono più di mille roll e score veri, buoni come prove.
- Prossimo passo: Davide esegue il kit e manda la cartella `risultati`.

## 24 dicembre 2026 — Filo 0, risultati del kit in Max
- Fatto: Davide ha eseguito il kit in Max 9.0.3 su Mac, 8 esempi su 8. I file sono in `kit-max/risultati/` e fanno da riferimento per i fili 1 e 2A.
- Provato: note, durate, dinamiche, slot, glissandi, marker, metri, tempi, legature e acciaccature salvati da Max coincidono con gli esempi. `.txt` e `.llll` hanno lo stesso contenuto. Le 8 immagini, guardate una per una, mostrano la notazione attesa.
- Da sapere per i confronti: bach completa i dati quando salva (intestazione intera, `leveltype`, `tupletinfo` per la sestina); quindi si confronta con i file di `risultati/`, non con quelli di `esempi/`. Le note con alterazione scelta a mano tornano come nome (`Fq5`, `Dd6`) e non in midicent. Il marker di due parole appare fra virgolette anche in Max.
- Non coperto dalle immagini: gli slot 2–7 di `roll-3` sono nei dati ma non si vedono, perché sullo sfondo c'è solo lo slot 1.
- Da `rapporto.txt` è stata tolta solo la riga con il percorso della cartella, perché il repository è pubblico.
- Versione di bach nel Max di Davide: la stessa del port, 0.8.3 (lo dice lui; non è scritta nei file).

## 24 dicembre 2026 — Filo 1, motore senza finestra (ramo `filo-1`)
**Risposta alla domanda del piano**: classi e attributi si gestiscono, si può continuare. bach usa un insieme limitato e regolare di comandi di Max. Tutti gli attributi modificabili (212 del roll, 288 dello score) si leggono e si riscrivono.

**Fatto**
- `finto-max/`: memoria, simboli, atomi, dizionari, classi, attributi, messaggi, uscite, orologi, file. Il disegno c'è solo di nome: ogni funzione che manca si annuncia sulla console (Fili 2A e 2B).
- `ponte/ponte.cpp`: i comandi di `ponte.h`, tranne disegno, mouse e tastiera, che rispondono «non ancora disponibile».
- `compila/motore.sh`: mette bach, finto Max e ponte in `uscita/<modo>/libmotore.a`.
- `prove/motore.sh`: le prove di questo filo. Confronta anche gli 8 esempi con quelli di Max. Si lancia con `bash prove/motore.sh nativo kit-max`, e lo stesso con `wasm`.
- Nessuna modifica a bach.

**Provato, in nativo e in WebAssembly (con Node), con risultati identici**
- 6 llll di prova scritti da me: caricati, riscritti, copiati in un secondo oggetto, salvati e riaperti in `.txt` e in `.llll`.
- Annulla e ripeti da messaggio: 7 passi sul roll e 5 sullo score, avanti e indietro. Nello score il confronto lascia fuori le travature (`leveltype`): bach le ricalcola e «undo» non le riporta indietro.
- Attributi letti e riscritti, e scritti nella scatola alla creazione; `play` fa uscire le note al millisecondo giusto.
- **Confronto con Max**: gli 8 esempi, aperti e salvati dal motore, danno file `.txt` e `.llll` identici byte per byte a quelli salvati da Davide con il kit (Max 9.0.3, bach 0.8.3). I `.llll` di Max si aprono nel motore e tornano uguali.

**Provato solo in nativo**: 1117 messaggi (tutti quelli registrati e gli esempi della documentazione), uno alla volta, più un controllo degli errori di memoria.

**Non provato**
- Le 8 immagini del kit: servono al Filo 2A, qui non c'è ancora il disegno.
- Disegno, mouse, tastiera, browser, Mac.

**Errori di bach trovati (codice di bach non corretto; 1 e 2 evitati dal filtro, 3 dalla memoria del finto Max)**
1. `cut slot` con note selezionate e senza la finestra di uno slot aperta: in nativo il programma si chiude (`get_activeitem_undo_item`, `bach_slots.c`).
2. `exportmidi`, in roll e score, quando non resta nessuna voce valida: il programma si chiude, e l'oggetto resta «occupato» (`roll_dowritemidi`, `score_dowritemidi`). Succede anche con `[voices [[1 3]]]`, un esempio della documentazione di bach: la forma giusta è `[voices [1 3]]`.
3. In alcuni punti bach rilegge memoria appena liberata (annulla, `exportpwgl`, cambio del contenuto durante `play`). Aggirato da fuori, in `finto-max/memoria.cpp`: i blocchi piccoli si liberano un po' dopo.

**Scelte tecniche (si possono cambiare)**
- Il tempo va avanti solo con `ponte_avanza`: le prove danno sempre lo stesso risultato. `defer` esegue subito; `defer_low` e gli orologi aspettano.
- I numeri con la virgola escono nel testo più corto che, riletto, dà lo stesso numero.
- La finestra con i sostenitori di bach, che in Max si apre con il primo oggetto, è segnata come già mostrata. I ringraziamenti restano sulla console.
- `getdomain` risponde `undefined` nel roll finché non si disegna: lo calcola il disegno.

**Una differenza trovata e corretta nel confronto**: nei `.llll` Max scrive `"data_count" : [ 1 ]`, il finto Max scriveva `1`. Il contenuto musicale era già uguale. Corretto in `finto-max/raccolte.cpp`.

**Prossimo passo**: Fili 2A e 2B. Ramo unito a `main` con l'approvazione di Davide.

**Aggiunta, filtro per `cut slot` ed `exportmidi`** (scelta di Davide: filtro esterno, bach intatto)
- Fatto: `ponte/filtro.cpp`, chiamato da `ponte_invia` prima di bach. Senza finestra aperta, `cut slot N` e `cut slot all` diventano `copy slot` più `eraseslot`; senza numero o con uno slot che non esiste si fermano con un errore. `exportmidi` si ferma solo se nessuna voce richiesta è valida.
- Provato, in nativo e in WebAssembly: 76 prove in `prove/motore.cpp`, più gli 8 esempi del kit. Solo in nativo: nessun errore di memoria.
- Non provato: `cut slot` con la finestra dello slot aperta; i due crash dentro Max.
- Per il Filo 2B: il filtro vede solo i messaggi, non i tasti. Dal codice, Cmd X con una sola dinamica selezionata può dare lo stesso errore di `cut slot`.

## 24 dicembre 2026 — Filo 2D, pannelli (ramo `filo-2d`)
**Fatto**
- `web/pannelli/`: inspector dell'oggetto, riferimento, riga dei messaggi; come si usano è in `web/pannelli/LEGGIMI.md`. Nessuna modifica a bach.
- Il ramo parte da `main` e contiene già `filo-2a` (de327d3), perché i pannelli stanno nella sua pagina. `web/index.html` ha ora la disposizione della bozza: notazione, messaggi sotto, pannello a destra, una volta per il roll e una per lo score.
- Aggiunto, senza cambiare ciò che c'era: `ponte_disattivato` in `ponte.h` (dice se bach ha messo un attributo in grigio) e la stessa funzione in `web/motore.js`; `compila/web.sh` crea anche `riferimento.json`.

**Provato, in Chromium con bach in WebAssembly** (`prove/pannelli.mjs`, 63 prove)
- Tutti gli attributi, 199 del roll e 275 dello score: cambiati uno per uno dal loro controllo e riletti uguali da bach.
- `Reset to defaults`; messaggi giusti, sbagliati, incompleti e con parentesi aperte; tutte le voci dei messaggi del riferimento; ricerca; «Use in message»; «Edit in inspector».
- Le prove del motore (`prove/motore.sh`) passano ancora, in nativo e in WebAssembly.

**Non provato**
- Altri browser, Mac, app Claude, schermi stretti.
- L'inspector originale di bach nella scheda Selection: lo mette il Filo 2B. Ora la scheda è vuota.
- Confronto con l'inspector di Max: l'aspetto segue la bozza, non Max.

**I due elenchi: ciò che bach registra e la sua documentazione**
- Tutti i 198 e 274 attributi documentati sono registrati, con le stesse categorie, etichette e scelte. In più bach registra `markercolor`, che la documentazione non ha: nel pannello c'è, quindi i numeri sono 199 e 275.
- Fuori dal pannello, ma usabili come messaggi: 7 attributi della scatola di Max (posizione nel patcher e simili) e 6 nomi alternativi, segnati alla voce dell'attributo principale.
- Valori iniziali diversi fra documentazione e bach: nello score `showdurations` (1 e 0) e `tempodigits` (1 e 2). Il pannello usa sempre quelli veri, chiesti a un oggetto appena creato.
- Messaggi registrati ma non documentati: 25 nel roll e 30 nello score, per esempio `playselection` e `rebeam`. Nel riferimento ci sono, con scritto che la descrizione manca, tranne `int`, `float` e `anything`, che sono la voce `llll`.
- Il riferimento ha quindi 152 voci di messaggi per il roll e 174 per lo score, comprese mouse, tastiera e trascinamento.

**Scelte tecniche (si possono cambiare)**
- Max trasforma in 0 una parola scritta dove serve un numero, senza dirlo. Qui il pannello e la riga dei messaggi si fermano prima e lo spiegano. Vale solo per `attributo valore`; più messaggi divisi da virgole vanno a bach come sono.
- Dopo ogni cambio il valore si rilegge da bach. Se bach lo ha corretto o ignorato, il pannello lo dice.
- `Reset to defaults` non tocca ciò che bach salva insieme alla musica: voci, chiavi, armature, nomi, righi, canali, parti, voci nascoste, distanza fra le voci e loop. Altrimenti rimettere `clefs` o `numvoices` cancellerebbe delle voci. L'elenco si ricava dal `dump`, non è scritto a mano.
- Gli attributi in grigio si possono cambiare lo stesso.
- Un errore di bach compare nella riga dei messaggi anche se non è stato inviato nulla; se si ripete, resta una riga con il conto.

**Da sapere**
- `loop` dello score con un nome che non esiste (`loop pippo`): bach chiude due volte lo stesso mutex. Il finto Max lo segnala e prosegue; dentro Max potrebbe bloccarsi. Non provato in Max.
- Un elenco si svuota senza valori, ma `preventedit` ignora il messaggio vuoto: serve `preventedit null`. Lo fa il pannello.
- Nella pagina, con «November for bach», alcune teste di nota escono come riquadri e la chiave di F come chiave di C. Riguarda il disegno: segnalato al Filo 2A.

**Prossimo passo**: prova a mano di Davide, poi unione a `main` insieme al Filo 2A.
