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

## 24 dicembre 2026 — Filo 2A, disegno (ramo `filo-2a`)
**Fatto**
- `finto-max/disegno.cpp`: `jgraphics`, livelli, testo e font. Non disegna da solo: passa segni semplici (linee, curve, testo, immagini) a chi sa disegnare, descritto in `ponte/ponte.h` alla voce «Schermo».
- `web/`: la pagina comune ai fili. `adattatore.cpp` e `schermo.js` portano i segni sul canvas, `motore.js` carica bach nel browser, `riquadro.js` mette un oggetto nella pagina. Si prepara con `bash compila/web.sh`, il risultato è in `uscita/web`.
- Roll e score nascono con Bravura; November for bach si può scegliere (deciso da Davide). Per vedere come in Max si sceglie November. La scelta sta negli attributi di bach `notationfont`, `accidentalsfont` e `articulationsfont`, anche dall'inspector.
- Nessuna modifica a bach.

**Provato** (`bash prove/disegno.sh`)
- Le 8 immagini, disegnate con November in Chromium, coincidono con quelle di Max: stesse misure, stessi segni al loro posto. Il confronto ammette un pixel e la sfumatura dei bordi; Mac disegna i tratti sottili un poco più spessi.
- I segni che bach disegna per gli 8 esempi, con i due font, sono identici in nativo e in WebAssembly (1599 righe).
- Con Bravura ogni segno musicale degli esempi ha il suo corrispondente. A occhio, accanto a November: teste di ogni forma, pause, codette fino a 1/128, alterazioni di ottavo di tono, articolazioni e dinamiche.
- A occhio, senza un'immagine di Max: zoom verticale, schermo ad alta densità, selezione, righello, legenda, slot 1–7 sullo sfondo, finestra di uno slot di tipo function, colore di sfondo.
- Il disegno degli esempi non fa errori di memoria (valgrind, in nativo). Le prove del Filo 1 con gli 8 esempi passano ancora, nei due modi.
- Il font cambiato su uno score già aperto, un attributo alla volta: il risultato è identico, pixel per pixel, a quello di uno score creato con Bravura, e tornando a November si riottiene l'immagine di partenza.

**Non provato**: Safari, Firefox e Mac; le finestre degli slot di altro tipo; inspector; cursore di `play` e loop; immagini JPEG e su più pagine; le funzioni Jitter, che si segnalano con il loro nome.

**Errori trovati e corretti fuori da bach**
- In WebAssembly comparivano caratteri sbagliati: 8/8 al posto di 4/4, chiave di do al posto di fa. Alcune funzioni di bach ricevono una fila di `int` e la leggono come `long`: su Mac funziona, in WebAssembly legge due numeri per volta. Risolto con `compila/argomenti.h`, applicato solo ai tre file che ne hanno bisogno (tipo `arg` in `compila/file.txt`).
- Max su Mac appoggia il testo sul primo pixel intero più in basso, e misura le parole in precisione semplice: nello score quest'ultima cosa decide se una travatura è inclinata. La pagina fa lo stesso.

**Scelte tecniche (si possono cambiare)**
- Le misure di bach per Bravura sono incomplete (nel suo codice sono segnate «TO DO»): pause, codette, tempo metronomico e articolazioni finivano fuori posto, e le dinamiche sono comunque scritte in November. Perciò bach continua a disporre tutto con le misure di November, e il finto Max disegna al suo posto il segno di Bravura, corretto in posizione e grandezza. La disposizione resta quella verificata con Max. La tabella è `finto-max/bravura.inc`, creata da `strumenti/crea-bravura.py`.
- Chi scrive «Bravura» in uno dei tre attributi rilegge «Bravura», ma bach riceve un altro modo di scrivere November (`NovemberForBach`: bach non guarda spazi e maiuscole). Il finto Max riconosce quel nome e disegna Bravura. Ogni attributo vale per i propri segni e per il proprio oggetto. Le dinamiche, che in bach hanno il font fisso, seguono `notationfont`.
- Il font di partenza lo mette `ponte_crea`; per bach e per Max resta November. `ponte_attributi` elenca i due font come scelte. Altri nomi si possono scrivere, come in Max, ma il loro font non è nella pagina.
- Per ±3/8 di tono November e Bravura usano segni diversi (per esempio diesis con freccia in giù): la scelta è quella di bach per Bravura.
- Le larghezze dei font stanno in una tabella (`finto-max/metriche.inc`): la disposizione non dipende dal browser. Arial e Times usano Liberation, che ha le stesse larghezze.

**Prossimo passo**: unire a `main` i Fili 2B, 2C e 2D. Ramo unito a `main` con l'approvazione di Davide.
**Prossimo passo**: unire a `main` il Filo 2D. Ramo unito a `main` con l'approvazione di Davide.

**Prossimo passo**: unire a `main` i Fili 2B, 2C e 2D. Ramo unito a `main` con l'approvazione di Davide.

**Prossimo passo**: unire a `main` i Fili 2B e 2D. Ramo unito a `main` con l'approvazione di Davide.

## 24 dicembre 2026 — Filo 2C, ascolto (ramo `filo-2c`)
**Fatto**
- `web/ascolto/`: `note.js` legge le note e le curve che escono da bach, `suoni.js` le fa suonare con SuperCollider nel browser (SuperSonic 0.106.3) o con il pianoforte, `ascolto.js` tiene insieme tempo, loop, cursore e modificatori, `barra.js` ha Play, Stop, Loop e scelta del suono.
- `ponte/ascolto.*`: tempo presente, elenco completo delle note, cursore. Aggiunte al ponte, nessuna modifica a bach.
- `compila/suoni.sh` scarica SuperSonic e i campioni del pianoforte, che non stanno nel repository. Licenze in `web/ascolto/LICENZE.md`.
- Sul ramo sono cambiati anche file del Filo 2A: `web/index.html` (il ciclo del tempo è quello dell'ascolto), `web/motore.js`, `web/adattatore.cpp` e `compila/web.sh` (aggiunte).

**Come funziona**
- A decidere che cosa suona è sempre bach: loop, solo, mute, selezione e modifiche durante l'ascolto sono i suoi. bach corre 100 ms in anticipo e ogni nota viene prenotata all'istante giusto; il cursore si disegna in ritardo della stessa quantità.
- **Posto per i modificatori**: `ascolto.modificatori` è una lista di funzioni. Prima dell'avvio ricevono tutte le note e possono cambiarne onset, durata, altezza, velocity, curve e slot; roll e score non cambiano. Per ora la lista è vuota: legato ed espressione arriveranno lì.
- L'ampiezza è (velocity/127)². La moltiplica il primo slot di tipo function con un nome da inviluppo (amp, env, invil, dyn, veloc).

**Provato** (`bash prove/ascolto.sh`, suono registrato in Chromium su Linux; errori massimi)
- Onset 0,3 ms, durate 1,2 ms. Score con due tempi e accelerando: 0,4 ms.
- Altezze 6 cents, compreso l'errore della misura quando più note suonano insieme; note da sole 0,4 cents. Glissandi 1,1 cents, inviluppi 0,7%.
- Loop di 4 giri, mute, solo, selezione, pausa e ripresa a metà glissando, modifiche durante l'ascolto, stop senza click, pagina nascosta, acciaccature, un modificatore di prova.
- Cursore rispetto al suono: scarto tipico 2 ms, massimo 11 ms; la linea disegnata sta entro 2 pixel.
- Pianoforte: onset 1,2 ms, altezze 2,2 cents. Senza SuperCollider suonano gli oscillatori del browser, con un avviso.
- Le 8 immagini coincidono ancora con quelle di Max. Prove del ponte in nativo: 16 su 16.
- Con 5000 note nessun ritardo.

**Limite trovato**: se la pagina resta ferma più di 100 ms, qualche nota arriva tardi. È successo con tre o quattro browser aperti insieme sulla macchina di prova (scarti fino a 28 cents e 47% su un glissando partito tardi). Se capita nell'uso vero, l'anticipo si può alzare: le modifiche fatte durante l'ascolto si sentirebbero un poco più tardi.

**Non provato**
- L'ascolto a orecchio: timbro, attacchi, equilibrio, pianoforte.
- Safari, Firefox, Mac, app di Claude. Confronto del suono con Max.
- `maxslope`, velocity nei breakpoint, inviluppi con più di 64 tratti (vengono semplificati, con un avviso).

**Comportamenti di bach da conoscere**
- In uno score nuovo `showloop 1` seguito da `play` gira all'infinito, perché il suo loop è lungo zero. Evitato da fuori in `ponte_avanza`; se mentre suona la regione è davvero vuota, il loop si spegne con un avviso.
- Le acciaccature escono con durata 0: il player le tiene fino alla nota seguente della voce. Quelle prima del primo tempo hanno onset negativo e `play` dall'inizio le salta; dal codice, in Max è lo stesso.
- Nell'accelerando cresce in modo lineare la durata del quarto, non il numero del metronomo.
- Dopo un loop il cursore resta all'inizio del loop.
- bach non avvisa quando il contenuto cambia per messaggio: l'elenco delle note si rifà a ogni Play.

**Limiti scelti**: il pianoforte non fa glissandi né inviluppi. Le note aggiunte durante l'ascolto suonano, ma i modificatori le vedono solo al Play seguente. I campioni sono Salamander (CC BY 3.0) e non quelli della skill, che non hanno un'origine scritta.

**Prossimo passo**: unire a `main` i Fili 2B e 2D; la pagina comune è `web/index.html`. Ramo unito a `main` con l'approvazione di Davide.

## 24 dicembre 2026 — Filo 2B, mouse e tastiera (ramo `filo-2b`)
**Fatto**
- Mouse, rotella, tastiera, menu, campi di testo, cursori, appunti e inspector originale di bach funzionano attraverso il ponte (`finto-max/interazione.cpp`, `ponte/ponte.cpp`).
- `web/interazione.js` li collega alla pagina. Si usa con `creaInterazione(motore, riquadro, { tipo, selezione, apri })`: `selezione` è l'elemento dove appare l'inspector, `apri` la funzione che ne apre la scheda.
- Il filtro ferma anche il tasto: Cmd X con una dinamica selezionata e nessuno slot aperto chiudeva il programma, ora taglia.
- Tabella degli esiti in `prove/gesti/esiti.md`. In `doc/SHORTCUT.md`, su richiesta di Davide, la sezione 1 riporta tutti i cambiamenti ai tasti.
- Uniti `filo-2a` e `main` in questo ramo. Nessuna modifica a bach.

**Scelte tecniche (si possono cambiare)**
- Menu: bach si aspetta la risposta subito, la pagina la dà dopo. Alla scelta si ripete lo stesso clic, con la risposta già pronta.
- Il testo si scrive in un campo della pagina sopra il disegno; ogni tasto passa prima da bach.
- La tastiera vale solo quando il riquadro della notazione è attivo; lo stesso per la rotella.
- Nello score Cmd T, Cmd Shift T e Cmd 2 … 9 si possono fare anche con Ctrl al posto di Cmd: i primi due in Chrome, i numeri nell'app Claude non arrivano. Sono le uniche sostituzioni, in `web/interazione.js`. Quella dei numeri è scelta da Davide.
- Option con il mouse: nell'app Claude apre i commenti dell'artifact, e dalla pagina non si riesce a spegnerli. La Z tenuta premuta vale come Option, per tutti i gesti (scelta di Davide). Cmd Z resta annulla. Alt Z e Alt Shift Z non hanno sostituto.
- La velocità della rotella è scelta da me: non c'è un riferimento preso da Max.

**Provato**
- 204 prove sui dati, che coprono le sezioni 2–6 di `doc/SHORTCUT.md`, in nativo e in WebAssembly: tutte riuscite.
- A mano, da Davide: nell'app Claude su Mac arrivano 55 combinazioni su 63, compresi i sostituti Ctrl 2 … Ctrl 9; non arrivano solo Cmd 2 … Cmd 9.
- 33 prove nella pagina con mouse e tastiera simulati, in Chromium su Linux: tutte riuscite.
- Prove dei fili 1 e 2A rifatte su questo ramo: tutte riuscite, compresi gli 8 esempi di Max.
- Roll e score dentro una copia locale del visore degli artifact di Claude: 218 combinazioni di tasti (109 per oggetto), tutte arrivate a bach. Trovato e corretto un difetto: Alt + non era riconosciuto, perché negli artifact il browser non dice quale tastiera è in uso.

- Dopo l'unione con l'ascolto (Filo 2C) rifatte tutte le prove: motore, disegno, gesti, pagina, ascolto. Trovato un guasto: l'ascolto leggeva anche l'inspector di bach come se avesse un loop. Corretto in `ponte/ascolto.cpp` con la modifica già fatta dal Filo 2C sul suo ramo.

**Non provato**
- I conflitti di tasti in un browser vero su Mac: `prove/gesti/conflitti.html`.
- Uso a mano, Safari, Firefox, trackpad; confronto dei gesti con Max.
- La pagina insieme ai pannelli del filo 2D.

**Da sapere**: in cinque punti `doc/SHORTCUT.md` e il codice di bach non coincidono (elenco in fondo a `prove/gesti/esiti.md`). Vale il codice.

**Provato a mano da Davide**: la Z nell'app Claude funziona; se un giorno si potrà spegnere il gesto dei commenti, preferisce Option.

**Prossimo passo**: unire a `main` il Filo 2D. Ramo unito a `main` con l'approvazione di Davide.


**Prossimo passo**: Davide prova la Z nell'app Claude; poi si unisce il ramo a `main`, con la sua approvazione.

## 24 dicembre 2026 — Filo 2D, pannelli (ramo `filo-2d`)
**Fatto**
- `web/pannelli/`: inspector dell'oggetto, riferimento, riga dei messaggi; come si usano è in `web/pannelli/LEGGIMI.md`. Nessuna modifica a bach.
- Il ramo parte da `main` e contiene già `filo-2a` e `filo-2b`: i pannelli stanno nella loro pagina, e Cmd I apre l'inspector di bach nella scheda Selection. `web/index.html` ha ora la disposizione della bozza: notazione, messaggi sotto, pannello a destra, una volta per il roll e una per lo score.
- Aggiunto, senza cambiare ciò che c'era: `ponte_disattivato` in `ponte.h` (dice se bach ha messo un attributo in grigio) e la stessa funzione in `web/motore.js`; `compila/web.sh` crea anche `riferimento.json`.

**Provato, in Chromium con bach in WebAssembly** (`prove/pannelli.mjs`, 63 prove)
- Tutti gli attributi, 199 del roll e 275 dello score: cambiati uno per uno dal loro controllo e riletti uguali da bach.
- `Reset to defaults`; messaggi giusti, sbagliati, incompleti e con parentesi aperte; tutte le voci dei messaggi del riferimento; ricerca; «Use in message»; «Edit in inspector».
- Le prove del motore (`prove/motore.sh`) passano ancora, in nativo e in WebAssembly.

**Non provato**
- Altri browser, Mac, app Claude, schermi stretti.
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

- I font si scelgono dagli attributi `notationfont`, `accidentalsfont` e `articulationsfont`. L'inspector mostra un menu con November for bach e Bravura. Provato in Chromium nel roll e nello score: si parte da Bravura, si sceglie November nei tre attributi, bach lo ridà e il disegno cambia; «Reset to defaults» torna a Bravura.

- Il pannello si apre sulla scheda Roll o Score, non su Selection che all'inizio è vuota.
- Con Selection davanti, l'inspector di bach si apre da sé alla prima nota selezionata e poi segue la selezione; la tastiera resta alla notazione (chiesto da Davide). Cmd I funziona come prima e porta avanti la scheda. In Max serve sempre Cmd I.
- Aggiunto `ponte_altezza`: con altre chiavi o voci bach restringe la propria scatola, e sotto il roll restava del vuoto. `web/riquadro.js` ora ridà l'altezza della pagina.

**Prossimo passo**: approvazione di Davide, poi unione a `main`, che contiene già 2A, 2B e 2C.

## 25 dicembre 2026 — Fili 2B, 2C e 2D insieme (ramo `claude/project-thread-kkxu9l`)
**Fatto**
- `web/index.html` ha la disposizione del Filo 2D, con mouse e tastiera del 2B e ascolto del 2C. Il tempo lo manda avanti solo l'ascolto.
- `prove/ascolto/pagina.sh` prepara la stessa pagina con in più gli esempi del kit (`prove/ascolto/esempi.js`).
- Unendo le prove è venuto fuori un difetto dell'ascolto: Ctrl e trascina spegneva il loop appena iniziato. Corretto, anche su `main`.
- Altri due difetti corretti solo su questo ramo: il controllo del loop e del cursore guardava anche l'inspector di bach, che non è né roll né score, e leggeva memoria non sua; al primo Play la prima nota poteva arrivare tardi, ora l'attesa iniziale è più lunga di 0,2 secondi.

**Provato**, con mouse e tastiera simulati in Chromium su Linux: nota cambiata con le frecce, aggiunta con Cmd clic, trascinata, e cambiata mentre suona; ogni volta esce la versione nuova. La barra spaziatrice avvia e ferma. Rifatte su questo ramo, con la Z al posto di Option: 58 prove del suono, 16 del ponte, 63 dei pannelli, 204 righe di gesti in nativo, 34 gesti nella pagina, le 8 immagini di Max.

**Non provato**: uso a mano, Mac, app Claude.

**Prossimo passo**: Davide prova la pagina; poi, con la sua approvazione, il Filo 2D si unisce a `main`. Il ramo `filo-2d` contiene ora tutto questo.


**Prossimo passo**: Davide prova la pagina; poi, con la sua approvazione, i Fili 2B e 2D si uniscono a `main` da questo ramo.

## 24 dicembre 2026 — Filo 5, skill: la parte che non dipende dal prototipo (ramo `filo-5`)
Il ramo parte da `claude/project-thread-kkxu9l`. Nessuna modifica a bach né ai file degli altri fili.

**Fatto**
- `web/esporta.js`: MusicXML, MIDI e PNG scritti da bach, uguali nella pagina e da riga di comando.
- `web/condividi.js`: la pagina salva da sola il brano nell'archivio dell'artifact (capacità «db») circa un secondo dopo ogni modifica, lo riapre, ed esegue i messaggi di bach che Claude scrive nello stesso archivio. Ogni documento ha un solo autore. Se il brano è cambiato a mano dopo la lettura di Claude, la pagina rifiuta i messaggi e lo dice.
- `skill/`: istruzioni per Claude (`SKILL.md`), formato degli llll con esempi eseguiti dalle prove, `strumenti/bach.mjs`, che apre, modifica ed esporta senza browser con lo stesso WebAssembly della pagina.
- Diviso con il Filo 3: lui apre e scrive i file llll (`web/llll.js`, `web/documento.js`), qui il salvataggio automatico e le altre esportazioni.

**Risposta alla domanda sull'app Claude**: a una pagina aperta non si scrive direttamente. Si passa dall'archivio dell'artifact: Claude vi scrive, la pagina è avvisata e agisce; le modifiche a mano fanno il percorso inverso. Un documento può arrivare a 256 KiB: i brani più grandi vanno a pezzi.

**Provato**
- `node prove/condividi.mjs`, in Node con un archivio finto: 11 su 11. Gli 8 esempi salvati e riaperti tornano uguali, attributi compresi; messaggi, rifiuto, selezione, brano di 12000 note.
- `node prove/skill.mjs`: 10 esempi del formato, nessun errore.
- MusicXML degli esempi letti con music21, MIDI con mido: misure, note e durate attese. PNG in Chromium.
- In una copia locale del visore degli artifact, con la capacità «db» simulata: messaggio di Claude eseguito e confermato, nota aggiunta con il mouse salvata, brano ritrovato alla riapertura.
- Nell'app Claude per Mac, con Davide: messaggi scritti prima dell'apertura eseguiti all'apertura; la nota aggiunta a mano è arrivata a Claude; una nota di Claude è stata eseguita e confermata a pagina aperta, in meno di un secondo.

**Non provato**
- MIDI in un sequencer.
- MusicXML in altri programmi: non serve provarlo (deciso da Davide), perché l'esportazione è quella di bach. Se darà problemi si potrà aggiungere un filtro sul file in uscita, fuori da bach.
- `bach.mjs` legge e scrive i file con un `llll.js` provvisorio, non salvato qui: quello vero arriva dal Filo 3.
- La stessa pagina aperta due volte insieme: tutte e due eseguirebbero i messaggi.

**Da sapere**
- Il MIDI di bach arrotonda le altezze al semitono: nessun pitch bend. Nel MusicXML quarti e ottavi di tono restano.
- `tonedivision` non sta nell'llll. Un brano a ottavi di tono riaperto in un oggetto nuovo dà avvisi, e riscrivendolo le alterazioni scelte a mano cambiano. `condividi.js` salva anche gli attributi, i file no.
- `@dpi` di `exportimage` non cambia i pixel: la grandezza dipende da `vzoom`.
- Negli artifact si possono scaricare solo alcuni tipi di file, e `.mid`, `.xml` e `.llll` non ci sono: serve uno zip.

**Scelte tecniche (si possono cambiare)**: nome provvisorio della skill `bach-roll-score`; il file MusicXML si chiama `.musicxml`.

**Prossimo passo**: `llll.js` del Filo 3, la pagina definitiva e il pacchetto.

## 25 dicembre 2026 — Filo 3, prototipo (ramo `filo-3`)
**Prossimo passo**: Davide prova la pagina; poi, con la sua approvazione, il Filo 2D si unisce a `main`. Il ramo `filo-2d` contiene ora tutto questo.

## 25 dicembre 2026 — Rotella e trackpad senza scegliere il riquadro (stesso ramo)

Chiesto da Davide: far scorrere roll e score quando il puntatore ci passa sopra, senza sceglierli prima.

**Fatto**
- La rotella (o due dita sul trackpad) muove la notazione sotto il puntatore, in orizzontale e in verticale; Cmd e rotella fa lo zoom. La tastiera resta dov'era. `web/interazione.js`.
- In verticale, se la notazione è già tutta visibile o è in fondo, scorre la pagina. Si decide all'inizio di ogni gesto, così arrivati in fondo la pagina non parte da sola. Se il riquadro è scelto resta come prima: tutto va a bach.
- Il ponte ha una funzione in più, `ponte_scorre`, che dice se la vista può ancora muoversi in verticale. Nessuna modifica a bach.
- L'inspector di bach scorre ancora solo se è scelto.
- Preso da `main`: Ctrl clic in Firefox e filtro degli errori. La riga dei messaggi riconosce anche l'avviso del filtro per le parentesi non chiuse.

**Provato** in Chromium con una rotella simulata: roll e score, nei due sensi (`prove/gesti/pagina.mjs`).

**Non provato**: trackpad vero, Mac, app Claude, Safari, Firefox.

**Prossimo passo**: prova di Davide sul trackpad.

## 25 dicembre 2026 — Tastiera senza cliccare (stesso ramo)

Chiesto da Davide: usare mouse e tastiera su roll e score senza cliccarli prima, e togliere la cornice che cambiava.

**Fatto**
- La tastiera va al riquadro sotto il puntatore. Non la toglie a un testo in corso (quello di bach, o un campo della pagina non vuoto), a un menu aperto o a un trascinamento.
- Cornice spessa di bach spenta con il suo attributo `showfocus 0`, anche in «Reset to defaults». Resta la cornice sottile fissa. Nessuna modifica a bach.
- La rotella segue ora la stessa regola con o senza tastiera; con la finestra di uno slot aperta è sempre di bach.

**Provato** in Chromium: `prove/gesti/pagina.mjs`, `prove/pannelli.mjs`, prove del suono.

**Prossimo passo**: Davide prova `prove/prototipo/pagina.sh`, cioè la pagina «Prototipo di roll e score», e riapre in Max un file esportato. Poi, con la sua approvazione, il ramo si unisce a `main`.

## 25 dicembre 2026 — Filo 5, pagina definitiva e pacchetto (ramo `filo-5`)

Fatto:
- Il prototipo del Filo 3 è unito in `filo-5`. Apertura e scrittura degli llll sono le sue (`web/llll.js`): non ce ne sono due versioni.
- La pagina `web/index.html` ora salva da sola (accanto ai pulsanti c'è «Saved»), si riapre con lo stesso brano e lo stesso titolo, esegue i messaggi di Claude, e ha in Export anche MusicXML (solo score), MIDI e immagine. Fuori dagli artifact funziona come prima, senza salvataggio.
- `web/condividi.js`: la stessa pagina aperta due volte resta uguale nelle due copie, e un messaggio di Claude lo esegue una copia sola. La barra rovesciata nei testi non si perde più riaprendo.
- Riaprendo, il brano si mette con «inhibitundo»: altrimenti il primo Cmd Z svuoterebbe tutto. «droplastundo» viene accettato da bach ma, dopo un messaggio «roll …», non toglie il passo.
- `compila/skill.sh` fa la cartella intera (`skill/` + pagina in `app/` + licenze + modifiche a bach) e lo zip: 118 file, 8 MB. `bach.mjs pagina cartella` prepara i file per creare l'artifact.

Provato:
- `prove/condividi.mjs` 13 su 13, `prove/skill.mjs` 10 esempi, `prove/pagina.mjs` (nuova, Chromium con archivio finto) 11 su 11, `prove/pannelli.mjs` 63 su 63, `prove/prototipo/giro.mjs` 54 su 54. Quest'ultima, senza una lingua di sistema UTF-8 (`LC_ALL=C.UTF-8`), fallisce sui nomi di file con accenti: è l'ambiente, non la pagina.
- Il pacchetto estratto in un'altra cartella: lettura, messaggi, esportazione in txt, mid, musicxml e png da riga di comando.
- La pagina in una copia locale del visore di Claude: apertura, salvataggio, riapertura, messaggio, richiesta di scaricare il file.

Non provato: la pagina definitiva nell'app di Claude; la skill caricata nell'account; il MIDI in un sequencer.

Scelte di Claude, da confermare: il nome `bach-roll-score`; una pagina con un roll e uno score.

Pagina di prova: https://claude.ai/artifact/QZL4uDWKUcSX5UVcKJJarA

Limite: due accordi sullo stesso istante possono scambiarsi di posto quando bach riapre un brano (caso raro, visto dal Filo 3).

Prossimo passo: prova di Davide, poi il cambio dalla skill attuale, che resta in uso.

## 25 dicembre 2026 — Filo 5, correzione dello scorrimento (ramo `filo-5`)

Fatto: ripresa la sola correzione a48b857 di `filo-6l` (la vista non torna più all'inizio dopo lo scorrimento), senza le legature. Pagina di prova aggiornata (cambia solo `motore-wasm.wasm`) e pacchetto rifatto. In `prove/prototipo/giro.mjs` una prova contava sul ritorno all'inizio: ora torna all'inizio da sola prima di cliccare.

Provato: in Chromium, con roll e score lunghi, la pagina di prima tornava all'inizio e quella nuova resta dov'è. Prove del ponte dell'ascolto 18, ascolto nel browser 58, giro 54, pagina 11, condivisione 13, pannelli 63, skill 10 esempi: nessuna fallita. Non provato nell'app di Claude.

Nota: poiché la vista ora resta dov'è, aprendo un altro file il roll può mostrarsi già scorso.

Non ripresa: la console dei messaggi nuova del Filo 2D (dfacbe5), finché Davide non la chiede per questa pagina.


## 25 dicembre 2026 — Filo 5, console dei messaggi e file aperti dall'inizio (ramo `filo-5`)

Fatto: ripresa la console dei messaggi nuova di `filo-2d` (dfacbe5: Copy per ogni messaggio, Clear, 3 righe con Show all), chiesta da Davide. In `web/documento.js` un file appena aperto si vede dall'inizio; dopo, la vista resta dove la lascia la persona. Pagina di prova e pacchetto aggiornati.

Provato: `prove/pagina.mjs` 12, `pannelli.mjs` 81, `condividi.mjs` 13, `skill.mjs` 10 esempi, `prototipo/giro.mjs` 54: nessuna fallita. La prova dell'inizio vale per il roll: nello score lo scorrimento non si è riusciti a provocare. Non provato nell'app di Claude.

**Provato a mano da Davide**: la Z nell'app Claude funziona; se un giorno si potrà spegnere il gesto dei commenti, preferisce Option.
**Non provato**: app Claude, Mac, Safari, Firefox. Nell'app può servire un primo clic nella pagina prima che la tastiera arrivi.

## 25 dicembre 2026 — Unione a `main`

Davide ha provato la pagina e ha approvato l'unione: pannelli (Filo 2D), rotella e tastiera senza cliccare.

**Provato prima di unire**: gesti nella pagina (37), pannelli (81), suono (58), ponte (18), motore in nativo (350), disegno.

**Non provato**: le stesse cose insieme a warp e legature, che entrano in `main` dai loro fili.


## 24 dicembre 2026 — Crash test dei messaggi (ramo `claude/project-thread-zz4ii3`)
Davide ha scelto: prova completa e report, le soluzioni le decide lui dopo. Nessun filtro nuovo, bach intatto.

**Fatto**
- `prove/crash.sh`: manda tutti i messaggi e gli attributi modificabili di roll e score con argomenti mancanti, sbagliati ed enormi, contenuti rovinati e sequenze a caso ripetibili. Ogni prova è in un programma separato; le sequenze che falliscono si riducono da sole ai pochi messaggi che bastano.
- `prove/crash-casi.txt`: 66 casi minimi, numerati per causa come nel report. `bash prove/crash.sh nativo casi` li rilancia in 15 secondi.
- Modo `controllo` in `compila/`: il motore nativo che si ferma al primo accesso sbagliato alla memoria.
- Report con cause e soluzioni: https://claude.ai/artifact/D2bhUkw18zZTBEfMjnrrKK

**Trovato**: 28 cause in bach. Dodici con messaggi scritti bene, per esempio `exportpwgl`, `symduration … @adaptts 1`, `tail = 1000` su una sola nota di un accordo, `deletevoice` con note selezionate. Le altre con argomenti sbagliati o enormi; la più diffusa è una parentesi in più o in meno.

**Provato**
- Senza il filtro del ponte il test ritrova da solo `cut slot` ed `exportmidi`; con il filtro no.
- In nativo circa 500.000 prove senza disegno, più 37.500 sequenze con il disegno.
- Con il controllo della memoria e con il disegno, circa 236.000 prove; quelle combinate sono un campione.
- In WebAssembly i casi minimi, 15.000 sequenze e un campione delle altre parti (circa 25.000 prove).
- `prove/motore.sh nativo|wasm kit-max`: tutto riuscito dopo le modifiche a `compila/`.

**Non provato**: dentro Max; mouse e tastiera; messaggi dai file aperti con `read`; i modi di evitare gli errori come filtro vero e proprio (provati solo a mano, con il messaggio alternativo).

**Da sapere**
- In WebAssembly un puntatore vuoto non ferma il programma: quasi tutti gli errori passano in silenzio e si vedono solo in nativo.
- `ponte_invia` con un ingresso che non esiste blocca il motore: è del ponte, non di bach.
- Nella documentazione di bach `adapttsscope` è un nome sbagliato: il codice legge `adaptscope`.

## 25 dicembre 2026 — Filtro per gli errori del crash test (stesso ramo)
Davide ha scelto: filtro esterno per tutti i gruppi (A, B, C), bach intatto.

**Fatto**
- `ponte/difese.cpp`, chiamato da `filtro_messaggio` e dal ponte: controlla messaggi, attributi e argomenti di nascita prima che arrivino a bach, e rimette in ordine alcune cose dopo ogni messaggio e prima di ogni disegno.
- I messaggi giusti che facevano cadere bach si eseguono in un altro modo (per esempio `@adaptts 1` con `@adaptscope 0`, `tail = 1000` come `tail 1000`). Quelli sbagliati si fermano con un errore in inglese che dice che cosa non va.
- `exportpwgl` si ferma sempre; `exportlilypond` se l'ultimo tempo è un accelerando o un rallentando.
- Tre cause nuove, prima nascoste dalle altre: 29 (`exportxml` con una voce senza misure scrive un file che fa cadere bach quando lo rilegge), 30 (`showtimesignatures 2` con una voce vuota), 31 (finestra dello slot aperta su una pausa che sparisce).
- `prove/crash-casi.txt` ha 88 casi. Parte nuova `uguali`: controlla che il filtro non cambi le risposte ai messaggi giusti. Prove del filtro in `prove/motore.cpp`.
- Unito `main` (Fili 2B e 2C). Nessuna modifica a bach, né a `finto-max/`.

**Scelte tecniche (si possono cambiare)**: 1000 misure o 1000 parti alla volta, 256 tempi in una misura, 100.000 campioni, 100 onset senza parentesi nel secondo ingresso del roll (bach farebbe una voce per ciascuno), durate fino a 1000 interi, `onseteqthresh` non sotto 0.0001; durante `play` il suono si ferma prima di `undo` e `redo` (score), `insertvoice` e `deletevoice`; `exportxml` si ferma se una voce non ha misure.

**Provato**
- I casi minimi: in nativo e in WebAssembly restano solo i 3 della causa 4.
- In nativo circa 540.000 prove, poi altre 400.000 dopo le ultime correzioni: nessuna chiusura. Prima del filtro, su 12.000 sequenze a caso ne fallivano circa 1.200; ora nessuna, a parte gli avvisi della causa 4.
- Con il controllo della memoria circa 235.000 prove, in WebAssembly circa 3.700.
- `uguali`: 9.590 risposte confrontate, 143 diverse, tutte dove il filtro interviene apposta.
- Rifatte le prove di motore, gesti e disegno in nativo e in WebAssembly, e l'ascolto: tutte riuscite. Gesti, disegno e ascolto prima delle ultime correzioni al filtro.

**Restano, innocui nel nostro motore**: causa 4 (`loop` e `goto` con nomi: bach chiude due volte la stessa serratura), 25 e 26 (memoria riletta subito dopo averla liberata: si vede solo con il controllo della memoria, in molti messaggi, per esempio `merge`, `setdurationline`, `velocities2dynamics`). Una lista di 2000 marker è solo lenta.

**Non provato**: dentro Max; errori causati da mouse e tastiera o dal contenuto dei file aperti con `read`, che il filtro non controlla.

- Su richiesta di Davide, `skill/riferimenti/differenze.md` elenca dove il comportamento è diverso da bach in Max, da dire solo quando serve. Le istruzioni della skill (`skill/SKILL.md`, ramo `filo-5`) devono ancora richiamarlo.

**Prossimo passo**: il Filo 5 prende `main`, richiama il file dalle istruzioni e rifà il pacchetto. Ramo unito a `main` con l'approvazione di Davide.

## 25 dicembre 2026 — Filo 5, filtro e differenze rispetto a bach nella skill (ramo `filo-5`)

Fatto: unito `main` in `filo-5` (filtro `ponte/difese.cpp`, crash test, `skill/riferimenti/differenze.md`), come chiesto da Davide. `skill/SKILL.md` richiama il file e dice di non elencare le differenze di propria iniziativa. La console dei messaggi ora dice una sola volta che mancano parentesi (bach e il filtro lo segnalavano entrambi). Motore ricompilato, pagina di prova e pacchetto aggiornati.

Provato: `crash.sh wasm casi` 88 su 88, con i 3 avvisi SERRATURA già noti; `pagina.mjs` 12, `pannelli.mjs` 81, `condividi.mjs` 13, `skill.mjs` 10, `prototipo/giro.mjs` 54, ascolto 58, gesti in WebAssembly e nella pagina: nessuna fallita. Una prova sulle altezze dell'ascolto è fallita una volta mentre altre prove erano in corso sulla stessa macchina e poi è passata. Non provato nell'app di Claude.

## 25 dicembre 2026 — Filo 5, i due quantizzatori nella skill (ramo `filo-5`)

Fatto: su richiesta di Davide («allega solo i due codici, che posso richiamare per fare la quantizzazione») i due algoritmi di `bach-notazione` sono in `skill/quantizza/`, non modificati (`quantizza.js`, `quantizza-pulsazioni.js`). Con loro, pure copiati, i tre file che servono a leggere il roll e scrivere lo score (`musica.js`, `incisione.js`, `esporta.js`), `da-pulsazioni.js` (tre funzioni copiate da `app.js`) e il comando `skill/strumenti/quantizza.mjs`. Nessun pulsante nella pagina. `PROMPT.md` mette la quantizzazione «fuori dal progetto per ora»: non l'ho cambiato.

Provato: sui quattro roll del kit, con tempo cercato (soluzioni 0 e 1) e tempo dato, lo score in llll è identico a quello di `bach-notazione`; bach del port lo apre ed esporta senza avvisi. Pulsazioni: provato su due curve costruite apposta, lo score si apre; non confrontato con la skill vecchia. Non provato in Max né sui suoi dati veri.

**Limite visto dal Filo 6L**: nel modo pulsazioni gli slot diversi dalla curva d'ampiezza (per esempio «legato») restano solo sulla prima nota di tutto il risultato (`j === 0` in `daPulsazioni`). È il comportamento di `bach-notazione`, lasciato così finché Davide non chiede di cambiarlo.

**Decisione di Davide** (25 dicembre): «cerca il tempo» è la quantizzazione predefinita, tempo dato e pulsazioni si propongono come opzioni; le legature nel modo pulsazioni non si correggono. Scritto in `skill/SKILL.md`, pacchetto rifatto. Il comando non è cambiato.

**Nomi in inglese** (25 dicembre, chiesto da Davide): i metodi di quantizzazione si chiamano Find tempo (predefinito), Given tempo e Pulses; `--modo find|given|pulses`; anche i tipi di soluzione escono in inglese. Algoritmi e nomi dei file invariati.

**Find tempo fra i marker «new tempo»** (25 dicembre, chiesto da Davide). `skill/quantizza/intervalli.js`, usato da `quantizza.mjs` quando il roll ha marker con quel nome; `quantizza.js` non è cambiato. Provato: tre intervalli a 60, 90 e 72 con una nota che scavalca il marker, un intervallo vuoto, roll senza marker, score riletto da bach senza avvisi, `prove/skill.mjs`. Non provato: in Max, su materiale suonato, con il warp. Prossimo passo: prove di Davide.

**Chiusura del filo** (25 dicembre). Davide ha provato la quantizzazione sul roll di prova nella pagina «Prova new tempo», spostando due marker, e ha chiuso. Il ramo `filo-5` non è unito a `main`; la skill attuale `bach-notazione` resta in uso finché Davide non approva il cambio.
## 25 dicembre 2026 — Filo 2B, prova in Firefox (ramo `filo-2b`)
**Fatto**: corretto il Ctrl clic in Firefox su Mac (`web/interazione.js` e la pagina `prove/gesti/conflitti.html`): Firefox non manda `pointerdown`. Nessuna modifica a bach.

**Provato**: a mano da Davide in Firefox, 61 voci su 63 arrivavano (non Cmd T e Ctrl clic). Dopo la correzione, 34 prove nella pagina in Chromium, compresa una che imita gli eventi di Firefox e che senza correzione fallisce.

Poi Davide ha riprovato il Ctrl clic in Firefox: arriva.

**Non provato**: Chrome e Safari; la Z in Firefox.

**Prossimo passo**: con l'approvazione di Davide si unisce a `main`.



## 25 dicembre 2026 — Filo 3, prototipo (ramo `filo-3`)
**Fatto**
- Nella barra di roll e score ci sono **Open**, **Copy llll** ed **Export** (`.txt` e `.llll`). Un file si apre anche trascinandolo sulla notazione. Nessuna modifica a bach.
- `web/llll.js` apre e riscrive i file con le funzioni di bach; non usa nulla del browser, così serve anche al Filo 5. `web/documento.js` ha i pulsanti; altre esportazioni si aggiungono con `aggiungiEsportazione`. `web/zip.js` crea uno zip.
- Il ramo parte da `claude/project-thread-kkxu9l`, che contiene i Fili 2B, 2C e 2D.

**Come funziona**
- bach spesso non dice che un file è sbagliato, e uno score senza la parola iniziale cancella ciò che c'era. Perciò ogni file si apre prima in un oggetto di prova: se bach non lo legge, la pagina lo spiega e il contenuto resta. L'apertura si annulla con «undo».
- Negli artifact si può salvare solo con la capacità «downloads», che non accetta `.llll`: lì il file va in uno zip. Il `.txt` si salva così com'è.

**Tre perdite trovate e corrette da fuori**
- Una barra rovesciata in un testo (`a\b`): bach la scrive senza proteggerla nel `.txt` e in `dump`, e rileggendo la perde. La pagina la raddoppia.
- `writetxt` di bach arrotonda a 6 decimali, anche in Max. Quando non bastano, la pagina ne chiede di più con `@maxdecimals`. Se bastano, il file resta identico a quello di Max.
- `tonedivision` (semitoni, quarti, ottavi) non sta nel file: in Max lo tiene la patch. Un file con alterazioni di quarto di tono, aperto in un oggetto a semitoni, veniva poi salvato con note cambiate. Se bach avvisa, la pagina passa a quarti o a ottavi di tono, il primo che basta (scelta mia, si può cambiare).

**Provato**, in Chromium su Linux
- `prove/prototipo/giro.mjs`, 54 prove: gli 8 esempi di Max, aperti da `.txt` e da `.llll` ed esportati, sono identici byte per byte ai file di Max, anche dopo averli ascoltati per intero. Nota spostata con la tastiera, ascoltata, esportata, riaperta. Copia e incolla, trascinamento, «undo», accenti e simboli, 17 file sbagliati, salvataggio negli artifact con una capacità simulata.
- `prove/prototipo/patch.mjs`: 1168 roll e score veri, presi dalle patch di bach; 1162 tornano uguali, numero per numero, nei due formati.
- Rifatte dopo l'unione con gli altri rami: 63 prove dei pannelli, 34 gesti nella pagina, le 8 immagini di Max, 58 prove del suono.

**Differenze di bach, non corrette** (le altre 6): gli accordi con lo stesso onset si scambiano di posto a ogni apertura (4 roll); un valore iniziale di uno slot fuori dai limiti torna nei limiti (1 roll); alcune durate legate vengono divise in un altro modo alla prima apertura (1 score). Succede anche con il formato `.llll`.

**Da sapere**: `clearall` non svuota l'oggetto, a differenza di `clear`: nel codice di bach azzera solo le uscite.

**Non provato**: i file esportati riaperti dentro Max; Mac, app Claude, Safari, Firefox; il salvataggio vero in un artifact.

**Non ancora nel prototipo**: warp (Filo 6W), legature (Filo 6L), salvataggio automatico ed esportazioni MusicXML, MIDI e immagine (Filo 5). Hanno i loro rami.

**Prossimo passo**: Davide prova `prove/prototipo/pagina.sh`, cioè la pagina «Prototipo di roll e score», e riapre in Max un file esportato. Poi, con la sua approvazione, il ramo si unisce a `main`.

### Aggiunte dopo la prima consegna (25 dicembre)

- La vista non torna più all'inizio dopo lo scorrimento (correzione del Filo 6L in `ponte/ascolto.cpp`). Provato nella pagina con rotella e clic simulati: prima della correzione la vista tornava indietro, ora resta.
- Console dei messaggi nuova del Filo 2D (Copy per messaggio, Clear, 3 righe con Show all).
- Una prova di `giro.mjs` contava sul ritorno della vista all'inizio: ora riporta lei la vista prima di cliccare.
- Rifatte: 54 prove del giro, 81 dei pannelli, 58 del suono, 18 del ponte. Non provato: Mac e app Claude.
- Un file aperto con Open si mostra dall'inizio anche se la vista era stata scorsa (correzione del Filo 5 in `web/documento.js`). Provato nella pagina: il roll ripartiva da dove si era rimasti, ora da zero; 54 prove del giro.

### Dopo la prova di Davide in Max (25 dicembre)

- **Copy di `dump`**: la console copiava tutte le uscite con «Outlet n:», e incollate in Max davano un roll con molte voci vuote. Ora Copy dà solo l'llll intero (prima uscita), senza altro. In generale, di una risposta di bach si copia il contenuto senza «Outlet n:».
- **Data e ora** accanto a ogni voce della console (ora del computer). Non entrano in ciò che si copia.
- Ripresi dalla pagina dell'ascolto: rotella e tasti vanno al riquadro sotto il puntatore, senza cliccare; niente cornice spessa. Arriva con loro il Ctrl clic in Firefox su Mac.
- Per llll molto lunghi: Export in `.txt` e in Max il messaggio `read`.
- Provato in Chromium su Linux: 83 prove dei pannelli, 54 del giro, 58 del suono, 18 del ponte, 36 righe di gesti. Non provato: l'incolla in Max, Mac, app Claude.

**Prossimo passo**: Davide prova la pagina; poi, con la sua approvazione, i Fili 2B e 2D si uniscono a `main` da questo ramo.

## 24 dicembre 2026 — Filo 6L, legature di portamento (ramo `filo-6l`)
Parte da `claude/project-thread-kkxu9l`. Nessuna modifica al codice di bach.

**Fatto**
- `script/legature.js` decide quali archi ci sono. Ogni arco è scritto nello slot `legato` (tipo llll, il primo libero da 30 in giù) delle note dei due accordi estremi: `[inizio id]` e `[fine id]`. S crea, toglie o sostituisce, con un solo passo di undo.
- `script/durate.js` allunga le note legate, solo per l'ascolto: 20 ms oltre la nota seguente, se il vuoto è al massimo 100 ms. Le due misure si cambiano dalla pagina. Il roll non viene toccato.
- `web/legature.js` disegna gli archi sul livello comune al warp (`web/livello.js`, Filo 6W) e gestisce clic, Backspace, Esc e menu (Above, Below, Automatic side, Delete slur).
- `script/musicxml.js` aggiunge `<slur>` al file scritto da bach. La pagina non ha ancora un pulsante di esportazione: chi lo farà deve chiamare `conLegature`.
- `ponte/legature.h` e `.cpp`, nuovi: elenco degli accordi, posizioni disegnate, scrittura di uno slot con un solo undo.
- Aggiunte a file di altri fili: `web/motore.js` e `web/adattatore.cpp` (le chiamate del ponte nuovo), `compila/web.sh` (copia `script/`), `web/interazione.js` (`creaMenu` esportata), `web/ascolto/note.js` (dissolvenze `sale` e `scende`; la sovrapposizione delle legature non abbassa il volume).
- `prove/legature.sh` esegue tutte le prove; `prove/legature/pagina.sh` prepara la pagina per provare a mano.

**Scelte tecniche, reversibili**
- Il lato scelto dal menu sta nello stesso slot: `[inizio 3 below]`. Senza parola il lato è automatico.
- Una copia si riconosce dal numero che bach dà a ogni accordo e non riusa mai. Copie e resti di archi si sistemano da soli, senza un passo di undo.
- Nello score un vuoto di più di 1 ms fra due note è una pausa scritta, e resta.
- Una nota legata di valore conta come una sola: l'arco comincia sulla prima parte o finisce sull'ultima.

**Provato** su Linux, con Chromium e con mouse e tasti simulati: 22 prove del ponte in nativo, senza errori di memoria con valgrind; 80 sui dati (undo, spostamenti, copia, taglia e incolla, divisione e unione nello score, salvataggio `.txt` e `.llll` riaperto dal motore); 29 sul suono, in parte registrato; 18 sul disegno, contando i pixel in comune fra archi e note, con roll a zoom 65, 100 e 250 e score a 70, 100 e 180; 42 sui gesti; 4 sul MusicXML. Misure: fra due note attaccate il suono cala di 17,7 dB senza arco e di meno di 1 dB con l'arco. Rifatte anche le prove di motore, gesti, pannelli, ascolto e disegno: passano.

**Non provato**: passaggio da Max vero, ascolto a orecchio, Mac, app Claude. Il MusicXML non si prova in altri programmi, per scelta di Davide. Zoom molto piccoli (roll 40, score 45): le note si coprono fra loro e qualche arco tocca l'alterazione di una nota vicina. Il numero di misura può finire sotto un arco.

**Difetto dell'ascolto corretto qui**, dopo la segnalazione di Davide (25 dicembre): nelle pagine con l'ascolto la vista di roll e score tornava all'inizio dopo ogni scorrimento. `ponte_note` (`ponte/ascolto.cpp`) suona il brano da capo per avere l'elenco delle note, e bach scorreva fin lì. Ora durante quella chiamata `catch_playhead` è spento, poi torna com'era; mentre si suona la vista segue ancora il cursore. È un commit a sé, da riprendere negli altri rami. Provato con rotella e clic simulati su roll e score, prima e dopo la correzione, e con una prova nuova in `prove/ascolto/ponte.cpp`.

**Prossimo passo**: Davide prova la pagina (https://claude.ai/artifact/5TukWeNFAoZqEDygzvRxcv) e fa passare un file con archi da Max. Poi il Filo 3 mette le legature nella pagina vera, e il ramo si unisce a `main`.

**25 dicembre, legature e quantizzazione.** Provati i due quantizzatori della skill (`filo-5`, commit f3a5de0; non sono `bach.quantize`) su roll con legature fatte con S, poi lo score aperto nel motore. Modi «cerca» e «dato», 5 casi su 5 con note distinte: archi al loro posto, anche con note spezzate sulla battuta (l'arco finisce sull'ultima parte legata) e con due voci. Due note a 20 ms finiscono nello stesso accordo e l'arco fra loro sparisce. Modo «pulsazioni»: l'arco si perde, perché `quantizza/da-pulsazioni.js` conserva gli slot diversi dalla curva solo sulla prima nota di tutto il risultato (`j === 0`); non corretto, segnalato al filo della skill. Ritorno da score a roll con `daScore` e `aRoll` dello stesso pacchetto: stessi archi. Non provato: bach.quantize, bach.score2roll, Max.

**25 dicembre, maniglie delle legature** (richiesta di Davide, «come in Dorico»). Un clic sull'arco lo sceglie e mostra un tondino a ciascun capo. Trascinandolo compare un arco tratteggiato e un cerchio sulla nota a cui si aggancerà; al rilascio l'arco va lì, con un solo passo di undo. Esc annulla. Scelte mie, reversibili: l'estremo resta nella stessa voce, non scavalca l'altro capo e non incrocia un altro arco (un estremo in comune va bene), così il trascinamento non cancella mai nulla; si spostano solo i capi, non la curvatura; la vista non scorre mentre si trascina. Codice: `mete` e `sposta` in `script/legature.js`, maniglie in `web/legature.js`. Provato con il mouse simulato in Chromium, roll e score (`prove/legature.sh`, 60 gesti e le altre prove passano). Non provato: app Claude, Mac, Max, trackpad.

**25 dicembre, incroci e archi annidati** (regola di Davide, che sostituisce quella di `PROMPT.md` «niente archi annidati» e «S che incrocia sostituisce»; `PROMPT.md` non è toccato): «l'unico caso proibito è mettere due legature sulle stesse note». S aggiunge quindi anche un arco dentro, fuori o a cavallo di un altro; sugli stessi estremi lo toglie, come prima. Le maniglie si fermano solo davanti a un arco uguale. Due archi uguali arrivati da un file: ne resta uno. Il disegno fa passare l'arco più lungo sopra quelli che contiene; due archi incrociati si incrociano anche a video. MusicXML: numeri diversi per archi che si sovrappongono. Provato: `prove/legature.sh` passa; guardate le figure nel roll con annidati, incrociati, estremo comune e tre livelli. Non provato: figure nello score con archi annidati, suono a orecchio, lettura del MusicXML in altri programmi, Max.

**25 dicembre, unione a `main`** (Davide: «unisci»). Unito `filo-6l` al `main` di quel momento (29ae263, con pannelli e tastiera al puntatore). Conflitti solo in `DIARIO.md` e `prove/README.md`. Passano `prove/legature.sh`, motore, disegno, gesti (nativo e pagina) e pannelli. In `prove/ascolto.sh` una prova sul cursore («linea disegnata», scarto 3,1 pixel) è fallita nella serie intera ed è passata due volte da sola. La pagina vera non mostra ancora le legature: il codice è in `main`, il collegamento alla pagina resta da fare.

## 25 dicembre 2026 — Filo 6W, warp del roll (ramo `filo-6w`)
Anticipato rispetto al piano, su richiesta di Davide. Parte da `claude/project-thread-kkxu9l`.

**Fatto**
- `script/warp.js`: la mappa (tempo originale → tempo mostrato) e i cambiamenti del roll. `script/llll.js` legge e riscrive un llll lasciando identico ciò che non si tocca.
- `web/warp.js`: striscia dei marker sopra il roll e linee tratteggiate. `web/livello.js`: il livello di disegno sopra bach, comune con il Filo 6L.
- `ponte/annulla.*` (aggiunta al ponte): un numero su un passo di annulla, così la mappa va avanti e indietro insieme alle note. Nessuna modifica a bach.
- `web/interazione.js` esporta il suo menu; `web/riquadro.js` avvisa dopo ogni disegno; `compila/web.sh` copia `script/`.
- Pagina di prova: `bash prove/warp/pagina.sh`, risultato in `uscita/warp`; già pronta in https://claude.ai/artifact/Uh1APKD745rd8ovprecoS8. `web/index.html` non è cambiato: lo unisce il Filo 3. Come si collega è in `prove/warp/pagina.js`.

**Come si usa**: W mostra e nasconde. Nella striscia: doppio clic nel vuoto aggiunge, su un marker cambia l'etichetta, si trascina, clic e Backspace toglie, Esc interrompe, clic destro apre il menu (aggiungi, riporta all'originale, togli, slot che seguono, copia nei marker di bach).

**Come funziona**: a ogni spostamento il roll si legge con `dump`, ogni tempo torna all'originale con la mappa vecchia, passa nella nuova, e il roll si rimanda a bach con un messaggio. Il primo movimento crea il passo di annulla, i seguenti lo aggiornano.

**Provato** (`bash prove/warp.sh`, in Chromium su Linux)
- 55 prove sui dati: onset, fine, glissandi, slot relativi (function e spat), slot in millisecondi, marker di bach, testi con segni speciali, annulla e ripeti, note cambiate a mano fra due spostamenti, 200 spostamenti e ritorno (errore sotto 0,001 ms), i 4 roll del kit, gruppi, alterazioni scelte a mano con due valori di `tonedivision`.
- 28 prove nella pagina con mouse e tastiera simulati, compresi il suono e la vista che scorre.
- Rifatte: 63 prove dei pannelli, 33 gesti nella pagina, 58 del suono, 33 del motore in nativo con gli 8 esempi, le 8 immagini di Max.

**Non provato**: uso a mano, Mac, app Claude, trackpad; slot `3dfunction` e `dynfilter`; spostare un marker mentre il roll suona; `ponte/annulla` in nativo (solo compilato); la pagina insieme alle legature.

**Scelte tecniche (si possono cambiare)**
- L'inizio, 0, resta fermo. Dopo l'ultimo marker le durate restano quelle originali e tutto si sposta in blocco.
- I marker di bach si spostano con la musica. La regione di loop e il cursore no.
- Vicino a un attacco (7 punti) il doppio clic mette il marker esattamente lì, altrimenti al millisecondo.
- Un tratto si può comprimere al massimo di 100 volte: oltre, note diverse finirebbero insieme.
- La striscia sta fuori dal riquadro di bach, così non copre righello e nomi dei marker e non gli toglie nessun gesto. Quando compare, il roll si abbassa di 36 punti.
- La mappa si salva come llll: `warp [ 1500. 2100. ] [ slots [ 1 fixed ] ]`. Salvataggio e riapertura insieme al roll: `warp.testo()` e `warp.apri(llll, testo)`.

**Limiti**
- A ogni cambiamento del warp la selezione e la finestra dello slot si chiudono: è il comportamento di bach quando riceve un roll intero.
- I marker si vedono solo nella vista a scorrimento.
- `droplastundo` di bach fonde due passi: se uno è del warp, dopo l'annulla la mappa può non corrispondere.
- 1000 note con glissando: circa 30 ms a movimento.

**Comportamenti di bach da conoscere**: scrive `a\b` senza raddoppiare la barra e rileggendolo la perde (lo evita `script/llll.js`); annullando un cambio di tutto il roll riscrive `width temporal` degli slot come `width duration`, anche senza il warp.

**Dopo la prima prova di Davide** (stessa notte, app Claude per Mac)
- Ogni marker ha un'etichetta: `warp 1`, `warp 2` … Doppio clic sul marker o sull'etichetta e il testo si modifica, come nei marker di bach; Invio, Esc o un clic altrove lo tengono. Si salva con la mappa: `warp [ 1500. 2100. "warp 1" ]`. Le mappe senza etichetta si aprono ancora.
- La striscia ha due righe, 36 punti: sopra le etichette, sotto i tempi. Un'etichetta che non entra prima del marker seguente è accorciata con «…».
- Menu: «Add Warp Marker» nel punto del clic; «Reset Marker» riporta il marker al suo tempo originale senza toglierlo. Se un vicino occupa quel posto la voce è spenta e dice quale marker lo blocca, perché i marker non si scavalcano.
- «Copy to bach Markers»: due nomi, l'etichetta e `original 1500`. Nella copia la barra rovesciata diventa `/`, perché bach rileggerebbe male il nome.
- La vista tornava all'inizio dopo lo scorrimento: corretto dal Filo 6L in `ponte/ascolto.cpp` (preso con cherry-pick).
- La vista saltava anche con un clic nel vuoto sotto il roll: con altre chiavi bach restringe la propria scatola, e tutto ciò che sta sotto vale come barra di scorrimento. Corretto riprendendo dal Filo 3 le stesse righe che tengono pieno il riquadro (`ponte_altezza`, `web/riquadro.js`).
- Provato: 67 prove sui dati, 41 nella pagina (comprese etichette, menu e rotella), 33 gesti nella pagina, 204 righe di gesti in nativo, 63 dei pannelli, 58 del suono, 18 del ponte dell'ascolto. Tutto con mouse e tastiera simulati in Chromium su Linux; trackpad, Mac e app Claude li prova Davide.
- Console dei messaggi (Copy per ogni messaggio, Clear, 3 righe con Show all): ripresa dal Filo 2D con cherry-pick di dfacbe5. Rifatte 81 prove dei pannelli e 41 del warp nella pagina.
- `prove/ascolto/banco.mjs` serve ora i `.css` con il tipo giusto: prima le prove vedevano la pagina senza lo stile dei pannelli.

**Provata a mano da Davide** nell'app Claude: «testato va bene puoi unire».

**Unione a `main`** (25 dicembre): da `main` sono arrivati il filtro degli errori e la tastiera che segue il puntatore. L'etichetta aperta ora la tiene anche se il puntatore passa sul roll. Rifatte sul risultato: 67 prove sui dati, 42 nella pagina, 37 gesti nella pagina, 204 righe di gesti in nativo, 33 del motore, 81 dei pannelli, 18 del ponte dell'ascolto, 58 del suono (una, la pausa, è fallita con 12,5 ms contro un limite di 12 e poi è passata tre volte su tre).

**Warp e legature insieme** (`prove/warp/legature.mjs`, 17 prove nella pagina): trascinando un marker, annullando e ripetendo gli archi restano sulle stesse note; S, W e Backspace non si disturbano. Rifatte sul risultato, tutte riuscite: motore, gesti, disegno, pannelli, suono, legature e warp. Dopo ogni cambio del warp gli accordi hanno numeri nuovi e `script/legature.js` rinumera gli archi da sé. Conflitti dell'unione risolti in `DIARIO.md`, `web/adattatore.cpp`, `web/motore.js` (restano le righe di tutti e due) e `web/livello.js` (in più c'è `prima`, che le legature non usano).

**Prossimo passo**: il Filo 3 mette pulsante e livello in `web/index.html`: in `main` il warp c'è, ma per ora si apre solo dalla sua pagina di prova.

**25 dicembre, legature nella pagina principale** (Davide: «si collega le legature»; ramo `filo-6l`). `web/legature-pagina.js` crea su roll e score archi, maniglie, suono legato e le due misure «Slur overlap» e «Fill gaps up to»; se la pagina ha il comando Export (`documento.js`, Filo 3, non ancora in `main`) vi aggiunge «MusicXML, with slurs» per lo score. Prova nuova: `prove/legature/pagina-vera.mjs`. Il livello di disegno è in `riquadro.livello`, perché il warp possa usare lo stesso. Non provato: il comando Export (manca in `main`), app Claude, Mac.

## 25 dicembre — Il prototipo entra in main

- Davide: «testato va bene», e sì all'unione del prototipo, pannelli compresi.
- Uniti in `filo-3` il main con pannelli, filtro degli errori, legature e warp; poi `filo-3` portato in `main`.
- Sul risultato: 54 prove del giro, 83 dei pannelli, 37 righe di gesti nella pagina, warp, legature e disegno passano; in nativo, prima di legature e warp, anche motore, gesti e i casi noti del crash test.
- Prove del suono: a volte una misura sfora (altezze dello score, o la pausa per pochi ms) e passa ripetendola. Il codice del suono è quello di main.
- Warp e legature non hanno ancora un comando in `web/index.html`: le legature le collega il Filo 6L, su `filo-6l`.

**25 dicembre, legature in `main`.** Unito il `main` con il prototipo (78e1f23) e ora il comando «MusicXML, with slurs» è nell'Export dello score, provato scaricando il file. Passano `prove/legature.sh`, ascolto, pannelli, gesti nella pagina e il giro del prototipo (quest'ultimo con `LC_ALL=C.UTF-8`). Nelle prove dei gesti e del giro il riquadro di bach si cerca ora con `canvas[role=application]`, perché sopra c'è il foglio delle legature. Non provato: app Claude, Mac.

**La skill nuova diventa quella in uso** (25 dicembre). Davide: bach-notazione resta fra le skill, ma per la notazione si usa solo cbach (`bach-roll-score`). Unito `main` in `filo-5` (legature e warp come libreria): nel pacchetto la pagina ora ha le legature. Un solo MusicXML nel menu dello score, quello con le legature. Provato: legature, warp, giro, condividi, pagina, pannelli, skill, tutte riuscite. Non provato: la pagina unita nell'app Claude, il caricamento del pacchetto su claude.ai. Manca nella pagina (è sul ramo `filo-3`, non in `main`): pulsante Warp markers, griglia in BPM e figura, snap. `filo-5` non è unito a `main`.

**Shortcut e riferimento nella skill** (25 dicembre, chiesto da Davide). `compila/riferimento-skill.mjs`, chiamato da `compila/skill.sh`, mette in `riferimenti/` la copia di `doc/SHORTCUT.md` e il riferimento di messaggi e attributi di roll e score; `modifiche.md` riassume le differenze da bach in Max. Davide vuole installare la skill solo dopo l'unione delle ultime cose (`filo-3`): allora si unisce `main`, si rifà il pacchetto e si aggiungono i tasti nuovi.

**Nome della skill** (25 dicembre, chiesto da Davide): `bach-roll-score` si chiama ora `b4c`, nella skill, nel pacchetto (`b4c.zip`) e nello script. Pagina e comandi invariati. Il repository non è stato toccato.

**Correzione del nome** (25 dicembre): Davide vuole che la skill si chiami `cbach`, non `b4c`. Cambiato nella skill, nel pacchetto (`cbach.zip`) e nello script.
## 25 dicembre — Warp markers nel prototipo

- Richiesta di Davide: il pulsante **Warp markers** nella pagina (`web/warp-pagina.js`), accanto ai comandi del roll; anche con W.
- Un file aperto con Open azzera i marker. La mappa del warp non sta nell'llll e Export non la salva: si esportano le note già spostate.
- Provato in Chromium con mouse simulato: `prove/prototipo/warp.mjs` 7 prove, giro 54, pannelli 83, suono 58, gesti 37 righe, legature nella pagina 5. Non provato a mano.

## 25 dicembre — Griglia, snap e nuovo trascinamento dei warp marker

Richiesta di Davide: allineare marker e note; griglia e snap da BPM e figura; warp marker: trascina sposta il marker, Ctrl trascina applica il warp; lo snap vale anche per le note.

- `web/griglia-pagina.js`: Grid, ♩ = BPM, figura, Snap. Imposta attributi di bach (`rulermode` Fixed, `gridperiodms`, `numgridsubdivisions`, `grid`, `snapmarkers`, `snaponset`): lo snap di note e marker è quello di bach, non riscritto. Il codice di bach non è toccato.
- Warp marker: trascinato da solo va sull'attacco vicino (Maiusc: sul più vicino) o sulla griglia, e non muove note; con Ctrl applica il warp e va sulla griglia. Annulla vale per entrambi.
- Da bach: un marker normale trascinato con Maiusc va sugli attacchi e sulle code; con «snapmarkers» acceso la griglia vince, quindi per le note si spegne Snap.
- La griglia parte da 0 e riguarda solo il roll.
- Provato in Chromium su Linux con mouse simulato: griglia 15, warp 67+42+17, legature, giro 54, pannelli 83, gesti 37 righe, suono 58. Non provato: Mac, Ctrl clic vero, app Claude.

- Warp marker con «Custom Spacing Mode» acceso: la striscia si spostava, perché si leggeva la domanda di bach invece della risposta (`web/warp.js`). Provato in Chromium, Absolute e Relative: `prove/prototipo/warp.mjs`, 11 prove.
- Warp marker: con Maiusc trascina ora va anche sulla fine delle note e sui breakpoint, oltre che sugli attacchi (`script/warp.js`: `punti()`; `web/warp.js`). Provato in Chromium, mouse simulato: `prove/prototipo/griglia.mjs`, 18 prove.
- Collaudo di inspector e funzioni (`prove/collaudo.mjs`, nuovo): 199 attributi del roll e 275 dello score, 127 e 144 messaggi (882 invii), nessuna caduta e nessun errore di pagina. Rifatte anche tutte le prove esistenti: passate (una del suono è fallita di 1 volta su misura di tempo e passa ripetendola). Da confrontare in Max: gli esempi con le parentesi quadre nelle espressioni (`cents = 6000 + [cents % 1200]`) danno errore, con le tonde funzionano. Non provati: Mac, tasti veri, ascolto a orecchio, incolla in Max.
## 25 dicembre 2026 — Esempio a due voci da un'immagine (ramo `claude/project-thread-2gi26w`)

Fatto: ricostruito con il motore del port lo score di un'immagine di Davide (voci «sinusoidi» e «ciao», chiavi GG, ottavi di tono, croma = 88, misure in 3/8 e poi 4/8, glissandi con velocity per punto, inviluppi dello slot 1 sullo sfondo). Ignorati i controlli dell'interfaccia che non sono di roll e score (ears, forma d'onda, gain). File in `prove/esempi/due-voci.txt` e `.llll`.

Attributi usati: `tonedivision 8`, `showdurations 1`, `showvelocity 4`, `durationlinewidth 4.`, `breakpointshavenoteheads 1`, `breakpointshavevelocity 1`, `bgslots 1`, `zoom 143.`, `vzoom 140`. Nell'immagine lo zoom è 229: qui con 143 le stanghette cadono dove stanno lì.

Provato: in Chromium su Linux la pagina esegue i messaggi, salva e si riapre uguale; la legenda del breakpoint selezionato coincide con quella dell'immagine (5.183s, 53%, 10750, +1950, velocity 100). Ricostruito a occhio il resto: velocity e inviluppi sono stimati. Non provato: in Max, nell'app Claude, l'ascolto.

**Unione finale e skill `cbach`** (25 dicembre, Davide: «procedi a unire tutti e a creare la skill»). Preso `main` con griglia, snap e warp. Aggiunto: i marker del warp si salvano con il roll nella pagina della skill (`condividi.js`, campo `warp`; `Warp.riprendi` in `script/warp.js`), prima si perdevano alla riapertura. Skill aggiornata su warp e griglia. Poi `filo-5` unito a `main`. Provato: condividi, pagina, pannelli, giro, warp, griglia, legature, skill. Non provato: la pagina nell'app Claude, il caricamento del pacchetto. Prossimo passo: Davide carica `cbach.zip`.

## 26 dicembre 2026 — alpha v0.0.1: moduli, finestra unica, registro (ramo `claude/project-thread-qjqj0e`)

Fatto, chiesto da Davide: un motore e n roll/score nella stessa pagina (`web/cbach.js`, `web/moduli.js`), con il comando `creaCbach` per altri programmi; una sola finestra per inspector e console come in Max, console comune (`web/fianco.js`); un messaggio di Claude ferma l'ascolto invece di essere rifiutato; regola «solo messaggi e attributi» e comportamento con più moduli in `skill/SKILL.md`; `CHANGELOG.md`, copiato nella skill come `REGISTRO.md`. bach e il ponte non sono cambiati.

Scelte tecniche: nascondere non distrugge il modulo (niente cancellazione); l'elenco sta in `moduli/elenco`; il motore WASM è quello del pacchetto precedente, sono cambiati solo pagina e skill.

Provato in Chromium: moduli, pagina, pannelli, condivisione, warp, griglia, legature, giro (52 su 54: i 2 nomi di file accentati fallivano anche prima). 16 moduli aggiunti in circa 0,6 s.

Non provato: app di Claude, Mac, Safari, Firefox; ascolto di più moduli insieme; `compila/skill.sh` intero (mancano le fonti di bach in questa macchina, il pacchetto è stato composto da quello precedente).

## 26 dicembre 2026 — alpha v0.0.1, seconda parte: parametri aggiunti e vista spoglia (stesso ramo)

Chiesto da Davide: vista di partenza con sola notazione e scelta del suono; sezione «Added by cbach» nell'inspector (nome, altezza, legature, griglia); messaggi `cbach.…` (`web/aggiunte.js`); eliminare i moduli; altezza in base ai righi (`web/altezza.js`, chiesta a bach con un oggetto di prova); tasto di chiusura; regola dei nomi nella skill. bach e ponte invariati.

Scelta tecnica: ogni modulo ha un id fisso (sotto cui si salva) e un nome che si cambia.

Visto e non corretto (c'era già): se la pagina si ricarica entro 10 s da un messaggio di Claude, il messaggio seguente può saltare, perché il turno della copia chiusa non è ancora scaduto.

Provato in Chromium: moduli 13, pagina 13, pannelli 83, condivisione 15, legature 5, griglia 18, warp 11, giro 52 su 54 (i 2 di prima). Non provato: app di Claude, Mac, Safari, Firefox; note molto fuori dal rigo con l'altezza automatica.


## 26 dicembre 2026 — Inspector e scorciatoie (stesso ramo)

Chiesto da Davide: «Added by cbach» come categoria degli attributi; numeri trascinabili (`web/pannelli/trascina.js`); spegnere i comandi lascia l'inspector; Cmd I apre e chiude l'inspector anche vuoto; Cmd Shift M la console. Il tasto Cmd I non arriva più a bach: l'inspector di bach compare nella scheda Selection come prima. `doc/SHORTCUT.md` non è stato cambiato (serve l'ok di Davide): le novità sono in `skill/riferimenti/modifiche.md`.

Provato in Chromium (con Ctrl al posto di Cmd): moduli 15, pagina 13, pannelli 83, condivisione 15, legature 5, griglia 18, warp 11, giro 52 su 54. Non provato: Cmd Shift M nell'app di Claude su Mac, che potrebbe tenerlo per sé.

## 26 dicembre 2026 — Roll e score dentro un'interfaccia (stesso ramo)

Chiesto da Davide: scritto nella skill che con più roll e score si usa una pagina e un motore solo, un riquadro per modulo, per artifact e per applicazioni. Controllando, in una pagina ospite senza `tasti` restavano visibili «Inspector» e «Console» anche senza interfaccia: corretto in `web/cbach.js`. Provato in Chromium con una pagina ospite (prove/moduli.mjs). Non provato: un'interfaccia così pubblicata come artifact, o un'applicazione vera.

Chiesto poi da Davide: nel trascinamento il puntatore resta quello del testo; dalla parte dei decimali cambiano i decimali (la cifra sotto il puntatore, centesimi oltre l'ultima). Corretta anche una prova che a volte falliva già prima (controllava lo stop dell'ascolto troppo presto). moduli 15 su 15, quattro volte; pannelli 83, pagina 13. Non provato su Mac.

## 27 dicembre 2026 — Editor in stile Dorico, filo D: popover e testi (ramo `claude/project-thread-rmx8ct`)

**Fatto:** `web/editor/testi.js` (controllo di ciò che si scrive e traduzione in messaggi di bach; l'elenco dei tasti provvisori è in fondo, `POPOVER`) e `web/editor/popover.js` (il campo: Invio, Esc, errore visibile; disegno dei testi di tempo). Nessun file esistente cambiato. Il respiro e la cesura aspettano le definizioni del filo C; gruppi, scorrimento, chiavi e armature dal punto aspettano le funzioni di B, F, E, H (finché mancano: chiave e armatura per tutto il brano, metro solo se non taglia note).

**Provato:** nella pagina vera con la base del filo A (`prove/editor-popover/prova.mjs`): ogni voce scrive il suo dato e un solo annulla lo toglie; errori e Esc non cambiano nulla. Con la base completa del filo A passano tutte, comprese le chiavi all'ottava.

**Non provato:** tastiera e Mac veri; MusicXML; gruppi, e le funzioni di B, F, E, H. `showmarkers 0` nasconde in bach tutti i marker: quelli messi dalla persona li ridisegna la pagina (si vedono ma non si trascinano). Shift+M usa `cambiaMetro` del filo F (la musica scorre, un solo annulla), provato copiando `scorrimento.js` e `scorrimento-calcolo.js` sopra il ramo. Il campo dei gruppi usa `gruppo` del filo B (provato sulla nota scelta, un solo annulla, copiando `inserimento.js` e `inserimento-calcoli.js`). Da vedere con gli shortcut: in inserimento Shift+lettera scrive per B la nota un'ottava sopra, ma Shift+C, D, B, G aprono i popover, che vincono. Shift+K usa `cambiaArmatura` del filo H a ogni misura (provato copiando `armature.js`, `tonalita.js`, `chiavi.js`, `mostrato.js` e la sua `base.js`); «none» toglie un cambio di armatura o di chiave. Ogni popover è quindi collegato, ciascuno provato con la sua parte da sola: le parti tutte insieme le prova il filo G. Shift+C dal punto scelto usa `cambiaChiave` del filo E, provato copiando `chiavi.js` e `mostrato.js` sopra il ramo.

**Appunti su bach:** nello slot 20 una forcella senza segno si scrive `[auto | <]` e finisce con `[auto |]`; `[auto <]` da solo disegna il carattere «<». Stanghette: n semplice, t doppia, f finale, d tratteggiata, p punteggiata, s spessa, k tacca, h nascosta. `insertmeasures N` aggiunge in tutte le voci, `appendmeasures` solo nella prima. Per togliere battute: `sel measure if …` e `delete`.

Respiro e cesura usano `definizioni` di `segni.js` (filo C), provati copiando quel file sopra il ramo: dopo l'annulla il segno sparisce, le definizioni `articulationinfo` restano nel brano.

**Prossimo passo:** unione e prova finale (filo G).

## 27 dicembre 2026 — Editor in stile Dorico, filo A: la base (ramo `claude/project-thread-07tvfk`)

**Fatto.** `web/editor/base.js` (azione, annulla, lettura, selezione, punto, tasti, disegno, traduzione per chiavi e armature), `web/editor/filtro.js` (secondo filtro), `web/editor/editor.js` (accensione e caricamento delle parti). L'editor si accende con il messaggio `cbach.editor 1`, solo per gli score; parte spento e la scelta non si salva. Righe aggiunte a file esistenti: `web/cbach.js` (crea e chiude l'editor) e `web/aggiunte.js` (il messaggio e il suo aiuto). bach, ponte e finto Max non sono cambiati.

**Come funziona un'azione.** Si copia il brano su uno score nascosto, con la stessa selezione e gli stessi attributi; lì si eseguono i messaggi; se uno sbaglia ci si ferma e lo score vero non è stato toccato. Se tutto va bene si consegna con un solo messaggio «score …», cioè un solo annulla, anche per `clefs`, `keys` e `numparts`.

**Risposta alla domanda da verificare subito.** Selezione e scorrimento *non* restano da soli: bach li perde alla consegna e anche all'annulla. La base li rimette: la selezione per indirizzo (voce, misura, accordo, nota), lo scorrimento con `inscreenpos`.

**Scelte tecniche, reversibili.**
- Un'azione che contiene un attributo che non sta nel brano (`zoom`…) è rifiutata: bach non lo annullerebbe.
- Un'azione che non cambia nulla non crea un passo di annulla.
- A editor acceso Cmd Z e Cmd Shift Z passano dalla base, che li manda a bach e rimette la vista. Un `undo` mandato come messaggio torna invece all'inizio del brano, come in bach.
- Un'azione durante l'ascolto lo ferma.
- Un brano con marker `chiave-`, `clef-`, `armatura-` o `key-`, oppure con lo slot «glissando», fa caricare le parti anche a editor spento: altrimenti si vedrebbero note spostate senza la loro chiave. Gli altri brani, da spento, sono come prima.

**Provato** in Node (`prove/editor/base.mjs`, 15 prove) e in Chromium con mouse e tasti simulati (`prove/editor/base-pagina.mjs`, 8 prove): due voci, acciaccature, terzine, quintine, sestupletti, 2+2+3/8, quarti di tono, legature di portamento dopo azioni, annulla e ripeti; finestra dello slot e inspector aperti; ascolto in corso; due score insieme. Gli esempi del kit restano identici dopo una consegna. Tempi: 240 note circa 40 ms, 3840 note circa 0,6 s. Le prove di prima passano ancora: moduli 15, pagina 13, pannelli 83, condivisione 15, legature 5.

**Non provato.** Mac, Safari, Firefox, app di Claude; lo scorrimento verticale dopo una consegna; griglia, warp e giro non rifatti (riguardano il roll e i file, non toccati).

**Trappole.** Nel testo di uno score una pausa va scritta fra parentesi, `[-1/1]`: senza, bach avvisa «wrong input list» e poi le note di tutto il brano mancano da `dumpselection`. Gli indirizzi della selezione si hanno con `playoutfullpath 1` e `playtiedelementsseparately 1`. bach scrive anche liste `tupletinfo` fra gli accordi.

**Prossimo passo.** Il filo G unisce questo ramo e poi le altre parti; Davide prova prima di `main`.

## 27 dicembre 2026 — Editor in stile Dorico, filo G: unione e prova finale (ramo `claude/project-thread-mnlyqw`)

**Fatto:** uniti la base (A) e i popover (D). Struttura della pagina di prova in `prove/editor/finale/` (`monta.mjs` mette insieme la pagina in una cartella vuota; il brano e l'elenco dei tasti sono in `prova.js`).

**Provato:** `prove/editor/base.mjs` 15 su 15, `base-pagina.mjs` 8 su 8, `prove/editor-popover/prova.mjs` tutte (respiro e cesura saltati: manca `segni.js`). La pagina di prova si apre in Chromium e Shift+M apre il campo del metro.

**Non provato:** Mac, Safari, app di Claude; artifact non ancora pubblicato.

**Prossimo passo:** unire le parti B, C, E, F, H quando sono finite, provare gli incroci, pubblicare la pagina e scrivere l'elenco per Davide con la verifica dei tasti.
**Correzione (stesso giorno, segnalata dal filo delle armature).** Una voce senza misure, che bach scrive `[ 0 ]` dopo `insertvoice`, non era contata da `base.musica()`: le voci dopo avevano il numero sbagliato. Corretto; anche lo scorrimento ora resta se la prima voce è vuota. Provato con la voce vuota in cima, in mezzo e in fondo (base 16 prove, pagina 9).

## 27 dicembre 2026 — Editor, filo F: la musica che scorre (ramo `claude/project-thread-3wtcju`)

Fatto: `web/editor/scorrimento-calcolo.js` (il calcolo, senza browser e senza motore) e `web/editor/scorrimento.js` (tasti, cambio di metro, consegna). bach, il ponte e i file esistenti non sono cambiati.

Come funziona, passo per passo:
1. Dalla misura toccata in poi, la musica di ogni voce diventa un elenco di eventi: accordi, pause e gruppi irregolari. Le note legate tornano una nota sola; un gruppo irregolare è un pezzo unico.
2. Si inserisce, si toglie o si cambia il metro sull'elenco, poi si rimettono gli eventi nelle misure. Una nota che attraversa la stanghetta si divide e si lega; articolazioni, dinamiche e testi restano solo sulla prima parte.
3. Una misura che contiene ancora esattamente ciò che conteneva resta scritta com'era.
4. Si consegna con un messaggio «score …» solo: un Cmd Z annulla tutto.

- **Modo inserimento** (tasto provvisorio I): la musica dopo scorre, nella voce scelta; le altre voci stanno ferme e ricevono le stesse misure in più. Canc e Backspace tolgono le note e chiudono il buco. Gli altri file usano `base.scorrimento` (`inserisci`, `sostituisci`, `durata`, `togli`).
- **Cambio di metro** (`base.cambiaMetro`): da quella misura al prossimo cambio di metro, in tutte le voci. L'ultima misura si completa con pause, così ciò che segue comincia ancora su una stanghetta. Tempi, marker e loop restano sullo stesso punto della musica.
- **Non permessi**, con un avviso e senza cambiare nulla: un punto dentro un gruppo irregolare, un gruppo diviso dalla stanghetta, un pezzo di gruppo da solo, togliere una parte sola di un gruppo, voci con metri diversi nel cambio di metro.

Scelte tecniche: a metà di una nota il resto diventa pausa, come nell'inserimento normale; tempi, chiavi, armature e marker non si spostano quando si inserisce; una stanghetta speciale che non cade più su una stanghetta si toglie e si dice; una nota legata oltre il prossimo cambio di metro si allunga e si dice.

**Le chiavi a metà brano restano ferme nel modo inserimento, come in Dorico** (scelta di Davide; per poche ore avevano seguito la musica). Le note scorrono con la loro altezza vera e cambia solo come sono scritte quando passano sotto un'altra chiave; vale anche togliendo note e cambiando durate. Il cambio di metro non le sposta nel tempo. Se la chiave cade in mezzo a una nota tenuta, vale dalla nota dopo. Provato in Node (nove casi a mano, 300 a caso) e in Chromium sull'unione del filo G con `prove/editor/scorrimento-chiavi.mjs` (36 controlli: chiavi, altezze, disegno, un solo annulla; anche nota tenuta e terzina a cavallo della chiave). Non provato: Mac, app Claude, più voci sullo stesso rigo. Limite trovato, del disegno delle chiavi (filo E): davanti a una pausa la chiave si sovrappone alla pausa.

Scoperte:
- `[leveltype 16]` come primo elemento di un gruppo dice a bach che è irregolare: il gruppo resta intero anche in levare, anche 6:4 e anche annidato, senza `autoparserhythm 0`.
- bach, quando divide sul quarto una nota con glissando, ricopia il glissando intero su ogni pezzo; dopo, anche `slice` parte da valori sbagliati. Qui a ogni pezzo si dà la sua parte, con la stessa curva di bach (`f^((1+s)/(1-s))`), controllata con due divisioni di `slice`. I pezzi di un glissando non sono legati, come fa `slice`.

Provato in Node (`prove/editor/scorrimento.mjs`): casi a mano (due voci, 5/8, terzine, gruppi di 5, 6, 7 e 9 in levare, annidati, acciaccature, slot, glissandi) e 600 casi a caso confrontati suono per suono con un calcolo fatto in un altro modo. In Chromium con tasti simulati (`prove/editor/scorrimento-pagina.mjs`): tasto I, Backspace, avvisi, legature di portamento che restano sulle loro note, Cmd Z, vista ferma, immagini guardate; 120 misure in circa 0,25 s.

Non provato: Mac e app di Claude, Max, ascolto, insieme con le armature a metà brano, insieme con l'inserimento del filo B, `autoparserhythm 0`.

Limiti: le travature scritte a mano si perdono nelle misure che cambiano; annullando, bach a volte aggiunge un livello di travatura dentro una terzina con pause (la musica è la stessa).

Prossimo passo: collegare il filo B a `base.scorrimento` e il popover dei metri a `cambiaMetro`, poi la prova di Davide.
**Correzione (stesso giorno, segnalata dal filo delle armature).** Una voce senza misure, che bach scrive `[ 0 ]` dopo `insertvoice`, non era contata da `base.musica()`: le voci dopo avevano il numero sbagliato. Corretto; anche lo scorrimento ora resta se la prima voce è vuota. Provato con la voce vuota in cima, in mezzo e in fondo (base 16 prove, pagina 9).

## 27 dicembre 2026 — Editor in stile Dorico, filo B: inserimento e griglia (ramo `claude/project-thread-ugfamc`)

**Fatto.** `web/editor/inserimento.js` (tasti, cursore, griglia, barra «Note input», menu dei gruppi) e `web/editor/inserimento-calcoli.js` (i conti e i messaggi per bach, usabili anche in Node). Nessun file esistente è cambiato, a parte questo diario; bach, ponte e finto Max neppure.
- Griglia da 1/4 a 1/32, anche a terzine; dentro un gruppo irregolare segue il gruppo. Il clic cade sulla linea più vicina.
- Note con le lettere o con il clic, durate con i numeri, punto, pausa, legatura di valore, accordi, alterazioni, forbici (`slice`), Alt ←/→ per spostare di un'unità.
- Gruppi 2:3, 3:2, 4:3, 5:4, 6:4, 7:8 e rapporti scritti a mano. Con una nota scelta l'unità è la sua figura; in inserimento senza note scelte è la durata attiva. Le note coperte entrano in ordine con slot e articolazioni, ciò che avanza è pausa. Se non ci stanno, o il gruppo esce dalla misura, compare un avviso e non cambia nulla.
- Ciò che resta di una nota lunga dopo un inserimento diventa pausa. Oltre l'ultima misura se ne aggiunge una.

**Tasti provvisori** (elencati una volta sola in cima a `inserimento.js`): Shift N inserimento; Esc o Invio esce; ← → passo di griglia; ↑ ↓ voce; Spazio avanza; 1–9 da 1/128 a 2/1 (6 = 1/4); `.` punto; `,` pausa; T legatura; Q accordo; U forbici; `=` `-` `0` diesis, bemolle, bequadro; `[` `]` griglia; a–g note, Shift un'ottava sopra, Alt sotto. Numeri e lettere cambiano significato solo in inserimento.

**Scelte tecniche, reversibili.**
- Ogni gruppo irregolare toccato si riscrive intero, con `[leveltype 16]` come primo elemento (anche nei gruppi interni): bach così non lo spezza, senza spegnere `autoparserhythm`.
- La griglia è la stessa per tutte le voci con la stessa misura; dove ci sono solo pause le linee sono distribuite in proporzione.

**Limiti di bach, durate comunque esatte.** 2:3 e 4:3 diventano figure puntate senza numero; 7:8 diventa 7:4 con figure doppie; 6:4 può dividere una nota lunga in note legate.

**Provato.** In Node, sul motore di bach (`prove/editor-inserimento/conti.mjs`): 118 controlli, 0 errori. In Chromium su Linux con mouse e tasti simulati (`prove/editor-inserimento/gesti.mjs`): 42 controlli, 0 errori. Una voce senza misure è saltata dalle frecce ↑ ↓ (prima dava errore). Unito in prova al ramo del filo F (`claude/project-thread-3wtcju`), altri 13 controlli, 0 errori: con il modo inserimento acceso, note, pause, clic e terzine scritte nota per nota spostano il seguito, l'altra voce resta ferma, un solo Cmd Z annulla. Unito in prova al filo E (`claude/project-thread-xvv7xm`), altri 9, 0 errori: dopo un cambio di chiave clic, lettere, Alt → e gruppi danno le altezze vere giuste. Unito in prova al filo H (`claude/project-thread-ah594z`), altri 6, 0 errori: clic e lettere prendono i segni dell'armatura del momento, il bequadro vale, Alt → non cambia le note. Due voci, 5/8, stanghette attraversate, gruppi annidati, un solo annulla per azione. 60 misure a 2 voci: griglia circa 20 ms, una nota circa 250 ms.

**Non provato.** Mac, tastiera italiana vera, Safari, Firefox, app di Claude; insieme ai glissandi; tutte le parti insieme; legature di portamento con Alt e frecce; ascolto e MusicXML dopo un inserimento.

**Da decidere con i tasti.** In inserimento Shift+lettera scrive un'ottava sopra, ma Shift C, D, B, G aprono i popover del filo D, che hanno la precedenza.

**Trappole.** `overtype` che finisce subito prima di una nota con acciaccature le cancella: la zona riscritta comprende anche quella nota. `timetopixel` in una misura vuota parte dalla stanghetta. Le risposte in pixel escono dall'uscita 7.

**Prossimo passo.** Il filo G unisce il ramo (con il filo F l'unico conflitto è in questo diario: si tengono entrambe le voci); Davide prova prima di `main`; i tasti si decidono alla fine tutti insieme.
**Correzione (stesso giorno, segnalata dal filo delle armature).** Una voce senza misure, che bach scrive `[ 0 ]` dopo `insertvoice`, non era contata da `base.musica()`: le voci dopo avevano il numero sbagliato. Corretto; anche lo scorrimento ora resta se la prima voce è vuota. Provato con la voce vuota in cima, in mezzo e in fondo (base 16 prove, pagina 9).

### Filo B, cambi dopo le prove in Dorico (stesso ramo, partendo da `claude/project-thread-mnlyqw`)

Chiesti da Davide sul report delle prove in Dorico (punti 1-5) e poi «facciamo anche le acciaccature». Cambiano solo `inserimento.js`, `inserimento-calcoli.js` e le loro prove; bach, ponte e finto Max no. Dove questa parte contraddice quella sopra, vale questa.

**Fatto.**
1. *Il resto di una nota lunga rimane nota*, scrivendoci dentro e con Alt e frecce. Gli slot restano sul pezzo che ha l'attacco. Una nota coperta tutta è persa.
2. *Un gruppo irregolare si riempie con le note seguenti*, anche della misura dopo. Il posto lasciato è pausa, il resto sta fermo. Una nota che entrerebbe solo in parte resta fuori; se è già sotto il gruppo, avviso e nulla cambia. Non si apre un altro gruppo per prenderne le note.
3. *Più note scelte, più gruppi*, uno dopo l'altro, finché le scelte li riempiono interi; quelle che avanzano stanno ferme. Una nota scelta lontana comincia un gruppo al suo posto. Se uno esce dalla misura, avviso e nulla cambia.
4. *Un'alterazione vale fino a fine misura* per le note scritte dopo sulla stessa riga e nella stessa voce. Il segno si nasconde solo se la nota si ripete subito: Fa♯ Fa♯ nascosto; Fa♯ pausa Fa♯ e Fa♯ Sol Fa♯ mostrato (confermato da Davide). È un attributo di bach, `showaccidentalspreferences 3` («Altered Notes (No Repetition)»), messo a editor acceso e tolto a editor spento, solo se era quello di partenza. Per cambiare regola basta la costante `SENZA_RIPETERE`.
5. *Shift Alt e lettera* per la nota sopra; Shift e lettera resta ai campi di testo.
6. *Acciaccature*: `/` o il pulsante accende il modo; ogni nota va davanti a quella (o alla pausa) del cursore, dopo quelle che ci sono già, con la figura scelta. Il cursore resta fermo. Con Q si aggiungono note all'ultima. La barra la disegna bach. Una nota scritta dove ci sono acciaccature le tiene.

**Provato.** `conti.mjs` 160 su 160 in Node; `gesti.mjs` in Chromium su Linux con mouse e tasti simulati, tutte le 11 parti (la 10 è nuova). Rifatte anche base, chiavi, segni, scorrimento, popover e incroci: passano. Due prove di altri fili falliscono, e falliscono uguali senza questi cambi: `prove/editor/armature.mjs` (menu del tasto destro, Fa♯ letto Sol♭) e `prove/editor/glissando.mjs` (con l'armatura di Re resta visibile l'alterazione di una nota nascosta). Nel MusicXML bach segue la stessa regola dei segni, e le acciaccature ci sono (senza la barra).

**Non provato.** Mac, tastiera italiana vera, Safari, Firefox, app di Claude; ascolto delle acciaccature. Dal codice di bach: quelle davanti al primo tempo del brano hanno onset negativo e «play» dall'inizio le salta.

**Da sapere.** Se una nota alterata è legata oltre la stanghetta e subito dopo si ripete, bach non scrive il segno nella misura nuova: è la regola delle note ripetute.

**Prossimo passo:** il filo G riprende il ramo e aggiorna la pagina di prova; Davide prova; i tasti si verificano alla fine.

### Filo B, cambi dopo la prova di Davide nella pagina (28 dicembre 2026, stesso ramo)

Cambiano solo `inserimento.js`, `inserimento-calcoli.js` e le loro prove; bach, ponte e finto Max no.

**Fatto.**
1. *Forbici (U)*. Al cursore dividono la nota in quel punto; se il cursore è all'inizio della nota, o a inserimento spento sulle note scelte, la dividono in due metà. Su una nota legata tolgono la legatura.
2. *T a inserimento spento* lega la nota scelta alla seguente della stessa altezza (o alla precedente); con altezze diverse avvisa. Non si apre più lo slot. Senza note scelte i tasti restano a bach.
3. *Note legate*: Alt e frecce, o il trascinamento, le muovono insieme e restano legate. Dopo un cambio di chiave il trascinamento è del filo E.
4. *Valori, a inserimento spento*: tasti, pulsanti e punto cambiano le note scelte. Più breve lascia una pausa; più lungo copre chi segue e si ferma alla nota scelta dopo.
5. *Quarti di tono*: quattro pulsanti, oppure `=` e `-` ripetuti (♯, quarto sopra, tre quarti, spento). Al primo quarto di tono si mette `tonedivision 4`, senza cui bach mostra un'altra alterazione: da lì le frecce dell'altezza vanno a quarti di tono. Valgono per le note che si scrivono, non per quelle già scritte.
6. *Gruppi irregolari interi*. Prima si riconoscevano dalle sole durate: una terzina di semiminime con dentro crome si leggeva come due gruppi, e si rompeva. Ora si leggono i livelli di bach (`leveltype`, bit 16). Riscrivendo, le note che dividono un'unità del gruppo stanno fra parentesi, altrimenti bach spezza sul quarto. Il numero mostrato resta quello di prima (3, non 12), con `[leveltype 272] [tupletinfo rapporto figura 1 k]`; nei gruppi uno dentro l'altro il numero lo sceglie bach.
7. *Griglia nei gruppi*: almeno una linea per ogni nota del gruppo (cinque in una quintina di semicrome anche con la griglia a 1/8), più fitta se la griglia o le note scritte sono più brevi.

**Da sapere.** Dopo un gruppo con `tupletinfo`, un «overtype» che comincia dove il gruppo finisce mette le note dentro quel gruppo: qui si riscrivono insieme. Un altro file che facesse «overtype» in quel punto deve fare lo stesso.

**Limiti.** Se dentro una terzina una nota puntata dura quanto una figura normale (croma puntata di terzina = una croma), bach riduce il gruppo alle altre note: durate giuste, gruppo più corto. Le figure con due punti bach le scrive come due note legate.

**Correzione.** Sopra è scritto che `armature.mjs` e `glissando.mjs` fallivano anche senza i cambi di questo filo. È sbagliato per `glissando.mjs`: le prove nella pagina leggono sempre `web/` del repository, quindi i miei cambi c'erano. La causa era `showaccidentalspreferences 3` insieme a un'armatura; l'ha corretta il filo G.

**Provato**, dopo l'unione con `claude/project-thread-mnlyqw` (commit 1d4df9c). `conti.mjs` 230 su 230 in Node; `gesti.mjs` in Chromium su Linux con mouse e tasti simulati, tutte le 13 parti (la 12 è nuova: note più brevi in una terzina e in una quintina). Passano anche tutte le prove in `prove/editor` e `prove/editor-popover`. A parte, circa 700 modifiche a caso dentro gruppi di 3, 5, 6 e 7: un solo gruppo ridotto, nel caso descritto nei limiti. MusicXML: terzina e quintina con note più brevi escono 3:2 e 5:4, intere.

**Non provato.** Mac, tastiera italiana vera, Safari, Firefox, app di Claude; ascolto dei quarti di tono; il MusicXML aperto in un altro programma.

**Prossimo passo:** il filo G unisce il ramo e aggiorna la pagina; Davide prova.

### Filo B, notte del 28 dicembre 2026 (stesso ramo)

**Fatto.**
- *Alterazioni sulle note già scritte*, quarti di tono compresi: a inserimento spento, con note scelte, i sette pulsanti e i tasti `=`, `-`, `0`. Messaggio di bach `pitch = nome`, un solo annulla. Valgono anche per una nota sola di un accordo e per le acciaccature; le note legate cambiano insieme. `0` con una nota scelta non apre più lo slot 10: torna naturale.
- *Nota puntata in una terzina*: il gruppo non si accorcia più. Con una nota che da sola è una figura normale si scrive sempre `tupletinfo`. Resta un caso: se tutte le note del gruppo sono figure normali (due crome puntate di terzina = due crome), bach toglie il gruppo; le durate sono giuste.
- *Serie di test* in `prove/editor-inserimento/casi.mjs` (i casi, con il risultato atteso scritto a mano) e `foglio.mjs` (li esegue nella pagina, `1/3`, `2/3`, `3/3` per farli in tre insieme, `--foglio cartella` per il foglio con le immagini).

**Provato.** 91 casi della serie nella pagina in Chromium su Linux, tutti riusciti; `conti.mjs` 233; `gesti.mjs` parte 13 (nuova); circa 2100 modifiche a caso nei gruppi irregolari. Diverse attese scritte a mano erano sbagliate e sono state corrette dopo averle ricontrollate una per una: nel codice, dopo la serie, non è servita nessuna correzione.

**Non provato.** Mac, tastiera italiana, Safari, app di Claude, ascolto dei quarti di tono.

## 27 dicembre 2026 — Editor in stile Dorico, filo E: chiavi a metà brano (ramo `claude/project-thread-xvv7xm`)

**Fatto.** `web/editor/mostrato.js` (passaggio fra musica vera e score mostrato, senza browser), `web/editor/chiavi.js` (comando, disegno, trascinamento, tasti, ascolto, file), `web/editor/chiavi-bach.js` (inspector e menu del tasto destro sulle altezze vere) e `web/editor/immagine.js` (PNG con tutto ciò che disegna la pagina, non solo le chiavi). bach, ponte, finto Max e file esistenti non sono cambiati; il ramo contiene la base del filo A.

**Come funziona.** Il dato è un marker di bach: `clef-F` nella musica vera. Sullo schermo le note dopo il cambio sono spostate di gradi interi, così cadono sul rigo dove le vuole la chiave nuova, e il marker diventa `chiave-F-G` (chiave nuova, chiave di partenza). La musica vera si ricava da lì ed è quella che si suona e si esporta. Comando: `base.cambiaChiave({ voce, misura, posizione }, 'F')`, `null` per togliere; oppure il messaggio di bach `addmarker [1 2 1/2] clef-F`. Quindici chiavi su rigo singolo.

**Problemi segnalati e soluzioni.**
- *Il trascinamento saltava alterazioni*: lo fa la pagina, sui semitoni veri (o sui quarti e ottavi di tono di `tonedivision`).
- *Nomi e cents falsi di bach*: la sua legenda si spegne finché ci sono cambi; il nome vero si legge in basso a destra sotto il puntatore. Al posto dell'inspector dello score mostrato si vede quello, sempre di bach, dello score nascosto con le altezze vere: ogni modifica torna sullo score con un solo annulla. Nel menu del tasto destro Enharmonicity, Snap Pitch To Grid e Retranscribe Pitches lavorano sull'altezza vera.
- *Immagine PNG senza le chiavi*: è quella di bach, con sopra il foglio della pagina alla stessa misura. Vale anche per le armature, e con lo score scorso (la vista torna al punto). Se la vista va oltre la fine del brano bach allunga il rigo, anche nell'immagine.
- *Chiave a inizio rigo scorrendo*: ridisegnata con quella del momento.
- *Scegliere e spostare le chiavi (28 dicembre)*: una chiave dopo la prima si sceglie con un clic, si trascina su un'altra nota o pausa dello stesso rigo (a inizio misura va prima della stanghetta) e si toglie con Backspace; un solo annulla. Sopra un'altra chiave ne prende il posto. Non va all'inizio del brano, dove c'è la chiave di partenza, e quella ridisegnata a inizio rigo quando si scorre non si prende.
- *Note legate trascinate dopo un cambio (28 dicembre)*: cambiano insieme e restano legate.
- *Segni di ottava (28 dicembre)*: 8va, 8vb e 15ma sulle note scelte, dalla prima all'ultima di ogni voce, dal campo Shift+C o dal menu «Octave…». Le note restano dove sono sul rigo e cambia il suono (scelta di Davide). Il dato è un marker di bach per l'inizio (`clef-8va`, `clef-8vb`, `clef-15ma`) e uno per la fine (`clef-loco`), voce per voce; in fondo al brano la fine non si scrive. La musica vera, l'ascolto, il .txt, il MIDI e il MusicXML (`<octave-shift>`) hanno l'altezza che si sente. Si tolgono con `none` o `loco` nel campo (se nel punto c'è anche un cambio di chiave, `none` toglie prima quello), dal menu, o con un clic sulla linea e Backspace: si toglie il segno intero. Una nota legata porta con sé tutta la catena. Scrivendo con il mouse sotto il segno, la nota va dove si clicca e suona spostata (tre righe in `inserimento.js`, che è del filo B). Limiti: il segno non si trascina e i suoi estremi si cambiano rimettendolo su altre note; se si toglie la misura con l'inizio del segno il segno sparisce e le altezze restano; in modo inserimento il segno resta fermo mentre le note scorrono, con la loro altezza vera, come le chiavi.
- *Immagine PNG con vzoom «Auto» (28 dicembre)*: con due o più voci i disegni della pagina potevano uscire più grandi della musica e fuori posto, perché bach cambia da solo la grandezza durante l'esportazione. Ora `immagine.js` la tiene ferma, e dopo torna «Auto».
- *Provato*: `prove/editor/ottave-pagina.mjs`, 17 prove in Chromium con mouse e tasti simulati (annulla, ascolto letto dalle note, trascinamento, frecce, inserimento, chiave dentro il segno, armatura, glissando, due voci, export, scorrimento, PNG, editor spento); tre prove nuove in `prove/editor/chiavi.mjs`. *Non provato*: Mac, app Claude, Max, suono all'orecchio, MusicXML in un altro programma.
- *Annulla incompleto*: con 50 passi in lista bach non unisce più i passi con «droplastundo»; e una nota cambiata sotto «inhibitundo 1» non si annulla alla modifica seguente. Il trascinamento ora annulla e riparte a ogni passo; più altezze insieme si consegnano alla fine come un'azione sola.
- *Poco spazio davanti a note fitte*: testo invisibile nello slot 21 (un testo vero resta); per un cambio a inizio misura si allarga la misura prima. Davanti a una pausa lo slot 21 non ha effetto: la chiave sta a sinistra della pausa e, se la nota che precede è breve, si allarga la misura (fino a 4 volte, con sedicesimi o più brevi) e, se serve ancora, la chiave si restringe fino al 70%.
- *Trovato adesso*: con un cambio a metà misura bach può tacere un'alterazione che serve, perché conta le righe del rigo e non le note. La scrive la pagina.

**Scelte tecniche, reversibili.** Frecce, Ctrl A…G, Cmd R e copia, incolla, taglia, duplica di misure li esegue bach sulla musica vera. Un cambio dentro una nota legata comincia dopo la legatura, per tutte le voci del rigo: bach toglierebbe la legatura. I marker sono nascosti finché ci sono cambi.

**Provato.** In Node, `prove/editor/chiavi.mjs`, 7 prove (3780 altezze: 15 chiavi, semitoni, quarti e ottavi, cents). In Chromium su Linux con mouse e tasti simulati, `prove/editor/chiavi-pagina.mjs`, 23 prove: trascinamento, accordi, annulla, frecce, misure, inspector, menu, esportazione, immagine, legature di portamento, editor spento. Con il ramo del filo C (`claude/project-thread-bjv4mg`), a parte: glissandi dopo un cambio e a cavallo di un cambio, linea e annulla giusti, stesse altezze suonate che senza chiavi (dai dati passati all'ascolto, non da una registrazione). A parte: ascolto registrato con la sinusoide (9 altezze su 9 giuste); due voci con sedicesimi, due voci sullo stesso rigo, 24 cambi con scorrimento, guardati nelle immagini. Con 3840 note e 233 cambi: un passo di trascinamento circa 0,07 s, una freccia circa 1,6 s, un cambio in più circa 1 s.

**Non provato.** La registrazione del suono dei glissandi dopo un cambio; Mac, Safari, Firefox, app di Claude; il file `.txt` aperto in Max; il MusicXML aperto in Dorico.

**Limiti.**
- Voci su due o più righi (`FG`…): il cambio è rifiutato con un avviso.
- Con un'armatura di partenza diversa da Do serve la parte del filo H, altrimenti le alterazioni dopo il cambio sono sbagliate.
- A metà misura può comparire un bequadro in più, di bach.
- Agiscono sulle altezze mostrate, non su quelle vere: i messaggi di altezza mandati direttamente a bach, l'inserimento di note proprio di bach, Alt e trascinamento.
- Dopo un annulla l'inspector torna dalla nota all'accordo.
- Con note fuori dalla griglia di `tonedivision` la console riceve molti avvisi innocui.

**Prossimo passo.** Provare con i glissandi quando il filo C pubblica; il filo G unisce; Davide prova prima di `main`.
**Prossimo passo.** Il filo C corregge le code; il filo G unisce; Davide prova prima di `main`.
**Prossimo passo.** Il filo G unisce; Davide prova prima di `main`.

## 27 dicembre 2026 — Filo G: unite anche inserimento (B) e chiavi (E)

**Provato** sulla versione unita: prove di A, D, F, B, E tutte riuscite; incroci in `prove/editor/finale/incroci.mjs` (chiave a metà brano con cambio di metro, nota scritta, Canc in inserimento).

**Da decidere:** in inserimento i cambi di chiave non scorrono con le note (i marker restano dove sono); con il cambio di metro invece sì. In Dorico la chiave scorre con la musica.

**Non provato:** Mac, Safari, app di Claude. Mancano C e H.
**Correzione (stesso giorno, segnalata dal filo delle armature).** Una voce senza misure, che bach scrive `[ 0 ]` dopo `insertvoice`, non era contata da `base.musica()`: le voci dopo avevano il numero sbagliato. Corretto; anche lo scorrimento ora resta se la prima voce è vuota. Provato con la voce vuota in cima, in mezzo e in fondo (base 16 prove, pagina 9).

## 27 dicembre 2026 — Editor in stile Dorico, filo C: glissandi, teste e articolazioni (ramo `claude/project-thread-bjv4mg`)

**Fatto.** `web/editor/glissando.js` e `web/editor/segni.js`, con una riga di pulsanti sopra lo score visibile solo a editor acceso. Nessun file esistente cambiato, a parte questo diario; bach, ponte e finto Max non toccati.

**Glissando** (`gliss` nel campo ornamenti, Shift O, o il pulsante). Con una nota scelta va alla seguente; con più note scelte ognuna va alla prossima scelta e quelle in mezzo perdono la testa. Di nuovo lo stesso comando li toglie, ma le altezze nascoste non tornano quelle di prima: per quelle c'è Cmd Z.
- Dato: `gliss` in uno slot chiamato `glissando` (tipo llll, il primo libero dal 30 in giù) sulla nota di partenza; note in mezzo con slot 23 `none`, non legate; code native delle note, così anche Max ha il glissando.
- La pagina disegna linea, gambi fino alla linea e punto di valore dalla parte del gambo; toglie i tagli addizionali delle note nascoste ricopiando ciò che bach ha disegnato accanto.
- Se cambia una nota o la spaziatura, le altezze nascoste si ricalcolano fuori dall'annulla (`inhibitundo`), mai durante un gesto del mouse. Stanno sul grado più vicino alla linea: sulla linea esatta arriva il gambo.
- Ascolto: un suono solo fino alla fine dell'ultimo arrivo, che arriva 60 ms prima («Arrive early»). Il pianoforte non fa glissandi: tiene ogni nota visibile fino alla seguente.

**Teste** nello slot 23, **articolazioni** nello slot 22; `stress`, `breath` e `caesura` sono definiti con `articulationinfo` (messaggio di sola testata `score [articulationinfo …]`), in Bravura.

**Provato** in Chromium su Linux con mouse e tasti simulati: `prove/editor/glissando.mjs` (24 prove) e `prove/editor/segni.mjs` (13). Due voci, 5/8 e 5/4, terzina e quintina, note con slot, accordi, armatura, chiave FG, tagli sopra e sotto, zoom, scorrimento, trascinamento, annulla e ripeti, salvataggio e riapertura, 3840 note (circa 50-75 ms per rileggere). Suono registrato: nessun buco, altezze entro 25 cents.

**Non provato.** Max, Mac, Safari, Firefox, app di Claude; loop e pausa dentro un glissando; glissando insieme a una legatura di portamento; MusicXML dei segni nuovi e dei glissandi.

**A editor spento** linea, correzione e suono unico restano attivi (comandi e pulsanti no). La base (filo A) carica le parti anche a editor mai acceso, se il brano ha lo slot `glissando`.

**Con le chiavi a metà brano** (ramo del filo E, b15402b, unito solo per prova): glissandi dopo un cambio e a cavallo di un cambio, linea dritta e code uguali alla distanza vera.

**Limiti.** Le linee non sono nell'immagine esportata da bach. Un glissando non attraversa le pause.

**Trappole.** `sel chords [..]` e `sel notes [..]` scelgono tutto: serve un `sel chord v m i` per volta. `glissando` ignora `inhibitundo`. Le code si scelgono con `sel tail if voice == … && measure == … && chordindex == …`.

**Prossimo passo.** Il filo G unisce questo ramo; Davide prova prima di `main`.
**Correzione (stesso giorno, segnalata dal filo delle armature).** Una voce senza misure, che bach scrive `[ 0 ]` dopo `insertvoice`, non era contata da `base.musica()`: le voci dopo avevano il numero sbagliato. Corretto; anche lo scorrimento ora resta se la prima voce è vuota. Provato con la voce vuota in cima, in mezzo e in fondo (base 16 prove, pagina 9).
**Aggiunta (stesso giorno, punto 6 del report su Dorico, approvato da Davide): un segno solo sulle note legate di valore.** Parte dal ramo unito del filo G (a687588); cambia solo `web/editor/segni.js`.
- Ovunque si scelga lungo le note legate, il segno è uno: accento, marcato e stress sulla prima; staccato, staccatissimo, tenuto, tenuto-staccato, respiro e cesura sull'ultima. Per tenuto e stress vale il manuale di Dorico; respiro e cesura sull'ultima è una scelta mia.
- Mettendo un segno, quelli della stessa famiglia ripetuti sulle altre note legate spariscono; lo stesso comando lo toglie da qualunque nota della catena. Ornamenti e corone restano dove sono.
- Un accordo legato solo in parte (una nota si ripete, o ne entra una nuova) conta come suono nuovo.
- I tasti di bach (Alt S, Alt A, Alt Z… e la Z al posto di Alt) passano dall'editor solo se fra le note scelte ce n'è una legata; altrimenti, e a editor spento, li esegue bach come prima.
- **Provato** in Chromium con tasti simulati: `segni.mjs` 28 prove (15 nuove), `glissando.mjs` 24, `base-pagina.mjs` 10, `finale/incroci.mjs`. **Non provato:** Max, Mac, app di Claude.
- **Limiti.** Il segno si sistema quando si mette: se la legatura nasce dopo, resta dov'era. Respiro e corona scritti nel campo di testo (filo D) vanno ancora su ogni accordo scelto.
**Aggiunta (28 dicembre 2026, dopo la prova di Davide): il glissando fra gli ornamenti.** Parte dal ramo unito del filo G (d489e58).
- **Shift O, poi `gliss`** (anche `gliss.` e `glissando`) mette il glissando sulle note scelte; ripetuto, lo toglie. Un errore si legge nel campo e non cambia nulla. Shift L non serve più ed è tolto; il pulsante resta.
- **«Arrive early»** non è più sopra lo score: è nell'inspector dello score, sezione «Added by cbach», riga «Glissando arrives early, ms». Vale per i glissandi scelti; se non ce n'è nessuno scelto, per tutti e per i prossimi. Se i valori sono diversi si legge `mixed`. Messaggio: `cbach.glissandoearly [ms]`.
- **Linea più spessa**: 0,28 di spazio invece di 0,17. Davide ha scritto «il font del glissando più spezzo»: non c'è una scritta, quindi l'ho letto come la linea più spessa.
- **Corretto**: con un glissando nel brano la pagina si ridisegnava di continuo anche da ferma, perché ogni controllo delle note nascoste ne chiedeva un altro. Ora da ferma non ridisegna.
- **Corretto (segnalato dal filo E)**: dopo che l'editor aveva riallineato le note nascoste, una modifica fatta a una di quelle note, o alla partenza, non si annullava. bach le segna «già salvate» quando cambiano con `inhibitundo 1`. Ora, appena prima della modifica, `addmeasures 0` toglie quel segno; il passo vuoto che ne nasce ha un numero e si salta da solo annullando e ripetendo. Vale per tasti, mouse e campi della pagina. Resta fuori un messaggio mandato da Claude o da uno script proprio a quelle note.
- File di altri toccati: `web/aggiunte.js` (la riga nell'inspector e il messaggio), una riga in `web/editor/editor.js`, `testi.js` e `popover.js` (d'accordo con il filo D), e tre prove che usavano Shift L. bach, ponte e finto Max non toccati.
- **Provato** in Chromium con tasti simulati: `glissando.mjs` 39 prove (15 nuove), `segni.mjs` 28, `base-pagina.mjs` 10, `forza-pagina.mjs`, `finale/incroci.mjs`. **Non provato:** Max, Mac, app di Claude.
**Aggiunta (28 dicembre 2026, chiesta da Davide): playing techniques con un simbolo.** `web/editor/tecniche.js`, `web/editor/tecniche-finestra.js` e `web/editor/glifi.js` (l'elenco dei segni, scritto da `strumenti/glifi.py`).
- **Finestra** «Edit Playing Techniques», pulsante «Techniques…»: a sinistra le tecniche del brano con New, Duplicate, Delete; a destra Name, Popover text, Type (Text o Glyph), Placement, Font (Bravura o November for bach), Range e Search, anteprima. Lasciati fuori playback, cues, tablature, bowing mark, continuation e disegno a mano.
- **Uso**: Shift P e il testo breve, o il nome. Nello slot 24 resta il nome; sulla nota si vede il simbolo. Un testo non associato si vede come testo. Cambiando nome cambiano anche le note già scritte; togliendo una tecnica resta il testo.
- **Dove stanno i dati**: in `articulationinfo` di bach, dentro il brano: `fullname` è il nome, `alias` il testo breve, `mainchar` e `font` il segno, `position` sopra o sotto, `xmlarticulations playingtechnique` le distingue dalle articolazioni. bach non annulla `articulationinfo`: il passo porta un numero (`ponte/annulla.h`) e l'elenco lo segue.
- **Disegno**: bach non sa mostrare un segno al posto di un testo. Finché il brano ne usa uno, `showannotations` è 0 e tutti i testi dello slot 24 li disegna la pagina; poi torna 1. Il segno si allontana dalla nota finché trova posto fra articolazioni e dinamiche, senza superare il rigo vicino. Si vede anche a editor spento e nell'immagine PNG.
- **Provato** in Chromium con mouse e tasti simulati: `prove/editor/tecniche.mjs`, 23 prove. **Non provato:** Max (lì si vede il testo, non il simbolo), Mac, app di Claude.
- **Limiti.** Le tecniche stanno nel brano: in un brano nuovo vanno rifatte. Se fra due righi non c'è posto il segno si sovrappone. Se con dei simboli nel brano si riaccende `showannotations`, la pagina lo rispegne. MusicXML porta il testo come fa bach, non il simbolo.
- **Trappole.** `score [articulationinfo]` senza nulla dentro non svuota l'elenco: serve `[articulationinfo []]`. `motore.firma` non cambia quando cambia solo il testo dello slot 24.

## 27 dicembre 2026 — Editor in stile Dorico, filo H: armature a metà brano (ramo `claude/project-thread-ah594z`)

**Fatto.** `web/editor/tonalita.js` (calcoli, senza browser) e `web/editor/armature.js` (comando, disegno, frecce, MusicXML, custode). bach, ponte, finto Max e file esistenti non sono cambiati; il ramo contiene i fili A ed E.

**Come funziona.** Il dato è un marker di bach, `key-DM`, uno per voce all'inizio della misura. Comando: `base.cambiaArmatura(misura, 'Eb', { voci })`, oppure `addmarker [1 3 0] key-EbM`. Le note vere non cambiano mai nome. Sullo schermo lo score resta senza armatura, e ogni nota ha come alterazione la differenza dall'armatura del momento (in Re maggiore Fa diesis si scrive Fa, Fa si scrive Fa bemolle). Così è bach a decidere dove serve un segno, contando anche quelli già scritti nella misura, e a tenergli il posto; la pagina scrive in quel posto il segno giusto.

**Ricerca: che cosa funziona e che cosa no.**
- *Più cambi*: non serve uno score per armatura, basta quello mostrato delle chiavi. L'idea dell'indagine (un secondo score con un'altra `keys`) è scartata.
- *Segni di bach da nascondere*: farli trasparenti non basta, perché su una nota scelta tornano visibili e sbagliati. Funziona `accidentalsfont Accidentals`, un nome che bach conosce, con un font di segni vuoti.
- *Posto per l'armatura*: testo invisibile nello slot 21 della prima nota, con `lyricsalignment 3`. Va bene con 1-4 voci e note fitte, anche se il testo sta in una voce sola. Su una pausa il testo non ha effetto: in una misura di sole pause si usa `widthfactor` (con `width` bach mostra un lucchetto).
- *Metro e pause prima della prima nota*: bach apre il vuoto dopo di loro, quindi la pagina li sposta a destra ricopiando il disegno di bach.
- *Inizio rigo*: `additionalstartpad` cambia con l'armatura del momento. bach però non sfuma le note in quel posto in più, e le copre la pagina.
- *Trappole di bach*: `C5+12c` perde i cents senza avviso; Do bemolle maggiore scrive diesis per le note in cents, come bach da solo.

**Trovato provando.** Se un messaggio di bach toglie o sposta un cambio (`deletemeasures`, `clearmarkers`, `insertvoice`) o si toglie una legatura a cavallo del cambio, le note mostrate si leggerebbero con l'armatura sbagliata. Un custode ricorda che nota è davvero ogni accordo, con il numero che gli dà bach, e rimette a posto tutto nello stesso annulla. Vale anche per le chiavi.

**Scelte tecniche, reversibili.** I bequadri che annullano l'armatura vecchia si scrivono sempre, solo per i segni che spariscono e prima dei nuovi. Una nota legata a cavallo del cambio resta come prima della stanghetta. Le frecce scrivono la nota nuova secondo l'armatura del momento. Togliendo la misura del cambio, il cambio sparisce e le note restano.

**Provato.** In Node, `prove/editor/tonalita.mjs`, 9 prove: nomi uguali a bach in 26 armature, segni negli stessi posti di bach in 7 armature, altezze identiche dopo andata e ritorno. In Chromium su Linux con mouse e tasti simulati, `prove/editor/armature.mjs`, 21 prove: segni, annulla e ripeti, scorrimento, frecce, trascinamento, misure copiate, elenco delle note da suonare, inspector e menu del tasto destro (Enharmonicity, Retranscribe Pitches), immagine PNG, MusicXML, riapertura a editor spento, voci sullo stesso rigo, chiave e armatura insieme, 4 voci per 120 misure. A occhio: confronto con il disegno di bach in 4 armature e 3 chiavi.

**Non provato.** L'ascolto con le orecchie o registrato (solo l'elenco delle note); glissandi, legature di portamento e popover con le armature; Mac, Safari, Firefox, app di Claude; il file aperto in Max; il MusicXML aperto in Dorico.

**Limiti.**
- L'armatura cambia solo all'inizio di una misura.
- Le pause e i metri spostati dalla pagina si scelgono con il mouse nel posto dove li ha messi bach, un po' più a sinistra.
- «Image (PNG)» del menu Export contiene armature, alterazioni e metri (filo E). `exportimage` mandato direttamente a bach no.
- `accidentalsgraphic` in frazioni o cents e le tabelle enarmoniche personali non valgono nei brani con cambi.
- I messaggi di altezza mandati direttamente a bach agiscono sulla nota mostrata (vedi filo E).
- Con 3840 note un cambio di armatura richiede circa 1,3 secondi.

**Correzione (28 dicembre).** Con la lista di annulla piena (50 passi) `droplastundo` non unisce più i passi, e dopo una riparazione del custode Cmd Z non riportava il brano com'era. Ora si manda `undo` prima di consegnare il testo riparato. Riprodotto con il codice di prima; prova nuova in `armature.mjs`, che ora ne ha 22.

**Prossimo passo.** Davide non usa le armature di chiave (27 dicembre): questa parte resta com'è, senza altre funzioni. Il custode serve anche ai cambi di chiave.
**Prossimo passo.** Il filo C corregge le code; il filo G unisce; Davide prova prima di `main`.
**Prossimo passo.** Il filo G unisce; Davide prova prima di `main`.

## 27 dicembre 2026 — Filo G: unione completa, pagina di prova ed elenco

**Fatto:** unite tutte le parti (A–F, H). Pagina di prova: https://claude.ai/artifact/8WfZ9RWmGq9uJoXi1kir9H. Elenco per Davide, con conflitti dei tasti e proposta: https://claude.ai/artifact/RTcNGLpotX1t9ujNVD424e. Negli incroci: glissando spostato su Shift+L, griglia e segno del modo fuori dal PNG, prove adattate alle barre sopra lo score.

**Non provato:** Mac, Safari, app di Claude, Max, Dorico.

**Prossimo passo:** Davide prova funzione per funzione; ciò che non va torna al suo filo. In `main` solo ciò che approva. Tasti definitivi da decidere.

## 27 dicembre 2026 — Editor, filo D: l'arrivo di «p<f» come in Dorico (ramo `claude/project-thread-rmx8ct`)

**Fatto:** con più note scelte la forcella le copre tutte e il segno d'arrivo sta sulla nota dopo l'ultima scelta (se non ce n'è, resta sull'ultima). Sulla nota d'arrivo la forcella che già parte da lì non si perde; con «<» senza segno d'arrivo, una dinamica già scritta lì non si tocca. Cambiati `web/editor/testi.js` e la sua prova, sopra il ramo unito `claude/project-thread-mnlyqw`.

**Provato:** `prove/editor-popover/prova.mjs` nella pagina con tutte le parti unite: passa tutta.

**Non provato:** tastiera e Mac veri.

**Prossimo passo:** il filo G riprende questo ramo.

## 27 dicembre 2026 — Editor, filo F: durata forzata («force duration»)

Chiesta da Davide provando la pagina. Fatto: `web/editor/forza-calcolo.js`, `web/editor/forza.js`. bach, ponte e finto Max non sono cambiati. File dell'editor già esistenti toccati: `base.js` (la funzione `rifinisci`), `editor.js` (il nome del file nell'elenco), `scorrimento-calcolo.js`.

- **Tasto provvisorio O**, come in Dorico. Su note o pause scelte: le scrive con una figura sola, o le lascia di nuovo a bach. In inserimento: accende il modo, e ogni nota o pausa resta con la figura battuta; due ottavi legati restano due.
- **Dov'è il dato:** uno slot «force duration» (llll) sulla nota, con la figura, e il blocco dell'albero ritmico di bach (flag 8, lo stesso di Cmd Shift T) sulla misura. Il flag da solo non basta: tiene fermo tutto, e le note nuove restano senza travature.
- **Come funziona:** dopo ogni azione le misure con una figura forzata si rimpaginano. Uno score nascosto dice come bach disporrebbe le altre note, poi le forzate tornano intere. Tutto nello stesso passo di annulla.
- Una figura che non esiste (5/8) si scrive con più note legate, la più lunga prima. Dentro un gruppo irregolare non si può: avviso, e nulla cambia. Se una forzata passa la stanghetta, ogni pezzo resta forzato.
- Il segno rosso con cui bach mostra le misure bloccate si spegne (`showrhythmictreelocks 0`) la prima volta che si forza una durata; vale anche per le misure bloccate a mano.

Scoperte: bach divide le figure con due punti (7/16) anche in una misura bloccata; «overtype» unisce le note legate che riscrive. L'avvertenza che una misura bloccata guasta gli «overtype» seguenti qui non si è ripresentata.

Provato in Node (`prove/editor/forza.mjs`): casi a mano e 750 casi a caso, musica confrontata prima e dopo, un annulla per azione, brano riaperto uguale. In Chromium (`prove/editor/forza-pagina.mjs`): tasti simulati, travature guardate nelle immagini, insieme a inserimento, legature, chiavi a metà nota, terzine, glissando. Con i comandi rifatti dopo le prove in Dorico, ripresi qui dai fili B ed E (`prove/editor/forza-dorico.mjs`): resto di una nota lunga, gruppi irregolari, acciaccature, accordi, Alt e frecce; un annulla ciascuno. Un gruppo che prende una nota forzata la scrive come gruppo. Con 120 misure un'azione passa da circa 165 a 173 ms.

Non provato: Mac, app Claude, ascolto, MusicXML di una misura forzata, copia e incolla di misure forzate. Le modifiche fatte da bach senza l'editor non rimpaginano la misura.

Prossimo passo: prova di Davide; un pulsante nella barra dell'inserimento (filo B).

## 27 dicembre 2026 — Filo G: frecce per scegliere le note

**Detto da Davide:** fuori dall'inserimento non si scelgono le note come in Dorico.

**Fatto:** nuovo file `web/editor/frecce.js`: sinistra e destra scelgono la nota o pausa precedente e seguente (è il Cmd freccia di bach, mandato al posto della freccia sola, che nello score non faceva nulla). Su e giù restano l'altezza, come in bach. In inserimento le frecce non cambiano. Unita anche la chiave ferma del filo F.

**Provato:** `prove/editor/frecce.mjs` in Chromium, con tasti simulati. Alla prima freccia di scelta bach scrive in console «wrong input list», anche con il suo Cmd freccia: la scelta riesce lo stesso.

**Non provato:** Mac.

## 27 dicembre 2026 — Filo G: alterazioni con l'armatura

**Trovato:** con `showaccidentalspreferences 3` e un'armatura, bach scrive il segno anche alle note già alterate dall'armatura (Fa♯ in Re maggiore).

**Fatto:** in `inserimento.js` l'attributo si mette solo se tutte le voci hanno `keys` senza armatura; altrimenti resta il valore di bach. Con un'armatura di partenza la regola «fino a fine misura» di Davide quindi non vale. Le armature a metà brano non cambiano `keys` nello score mostrato.

**Provato:** glissando (tornano 24 su 24), gesti, armature, incroci, base-pagina, frecce in Chromium.

## 28 dicembre 2026 — Editor, filo D: dinamiche dopo la prova di Davide (ramo `claude/project-thread-rmx8ct`)

**Fatto:** «>o» (e «mf>o», «p<>o») chiude la forcella col cerchio alla fine dell'ultima nota scelta, così la nota dopo prende un'altra dinamica: nello slot 20 il cerchio è `[1. o]` sullo stesso accordo. Le dinamiche si trascinano sotto un'altra nota della stessa voce (`web/editor/dinamiche.js`, un solo annulla); un clic sceglie la nota. Con una sola nota scelta «>o» copre quella nota.

**Provato:** `prove/editor-popover/prova.mjs` nella pagina, con mouse e tasti simulati, con tutte le parti di `claude/project-thread-mnlyqw`: passa tutta.

**Non provato:** Mac e trackpad veri; ascolto e MusicXML del cerchio `[1. o]`; trascinamento con due voci sullo stesso rigo.

**Appunti su bach:** il port non lascia trascinare le dinamiche col mouse, lo fa la pagina.

**Prossimo passo:** il filo G unisce il ramo.

## 28 dicembre 2026 — Filo G: correzioni dopo la prova di Davide sul Mac

**Chiesto da Davide:** su e giù per passare agli altri righi, Alt su e giù per l'altezza, Ctrl Alt per l'ottava, P per l'ascolto, Cmd clic che non cancella le note scelte, comandi visibili per misure e chiavi. Il resto della lista è negli altri fili.

**Fatto.** `frecce.js` (tutte le frecce), `suona.js` (P: dalla nota scelta; con due o più, solo quelle; di nuovo, ferma), `clic.js` (Cmd clic su una testa la aggiunge alla scelta o la toglie; sul vuoto e sulle pause resta bach), `misure-chiavi.js` (Bars, Add, Delete, Clef sopra lo score; passano da `base.popover.esegui`). Unite le dinamiche del filo D.

**Provato.** `prove/editor/frecce.mjs` e le altre prove dell'editor in Chromium, con mouse e tasti simulati. Le prove che cambiavano altezza con la freccia sola ora usano Alt.

**Non provato.** Mac.

**Da sapere.** Due voci sullo stesso rigo: `numparts 2`; bach gira i gambi e in inserimento le frecce su e giù cambiano voce.

**P si ferma alla fine delle note scelte** (chiesto da Davide): «play selection» di bach andava avanti in silenzio fino in fondo al brano; `suona.js` calcola la fine dell'ultima nota scelta, legature comprese, e lì manda «stop». Provato in `frecce.mjs` con due note, due righi, una nota legata. Uniti anche i tre punti del filo C sul glissando.

**Cmd clic** (Davide: compariva un riquadro con due maniglie). È il «dilation rectangle» di bach: nasce con Cmd e un piccolo trascinamento dal vuoto, resta aperto e il gesto dopo sposta le altezze. Con l'editor acceso non si apre più, nemmeno premendo Cmd a trascinamento cominciato: Cmd e trascina aggiunge alla scelta le note del riquadro. Vale come clic sulla nota anche il gambo; sul vuoto Cmd clic non aggiunge più misure (c'è Bars, Add). A editor spento è tutto come in bach. Provato in Chromium con Ctrl, che lì sta al posto di Cmd.

**Velocity e dinamiche.** Misurato il suono in uscita: velocity 20, 60, 100, 127 suonano sempre più forti con Sine e Piano. Le dinamiche scritte invece non cambiano le velocity. Davide le vuole automatiche: lo fa il filo D con «dynamics2velocities».

**Uniti** anche le chiavi trascinabili (filo E) e il cambio di metro a misure intere (filo F). Il menu Clef cambia o toglie la chiave scelta con un clic. Le 18 prove dell'editor passano sull'unione.

**Uniti** segni di ottava (filo E) e tremoli (filo F). Provati insieme: 8va con tremolo sulla stessa nota, tremolo fra due note, dinamica; l'ascolto dà le altezze e le ripetizioni giuste. Consumo a riposo con 60 battute e due voci: 1–8 % di un processore; un'azione richiede da 0,1 a 0,4 s.

**Uniti** le correzioni del filo B (forbici, T, valori delle note scelte, quarti di tono, gruppi interi) e del filo D (forcelle nei casi insoliti, velocity automatiche). Riprovati in Chromium i casi segnalati da Davide, uno per uno, e le prove nella pagina.

**Nella striscia delle misure resta solo Delete** (chiesto da Davide): tolti Select e Add; per aggiungere c'è Add nella barra sopra.

**Unita la striscia delle misure (filo F).** Con il filo F presente, Bars Add e Delete e il campo Shift+B usano `base.scorrimento.aggiungiMisure` e `togliMisure`, così chiavi, tempi e marker seguono la musica (`testi.js`, `popover.js`).

## 28 dicembre 2026 — Editor, filo F: striscia delle misure e cambio di metro come in Dorico

Chiesti da Davide dopo aver provato la pagina. File nuovi: `web/editor/misure.js`, `prove/editor/misure-pagina.mjs`. Cambiati: `scorrimento-calcolo.js`, `scorrimento.js`, `editor.js` (l'elenco delle parti). bach, ponte e finto Max non sono cambiati.

**Striscia delle misure (il «system track»):** sta sopra lo score, una casella per misura. Clic, Maiusc clic o trascinamento scelgono misure intere in tutte le voci; Delete (anche Canc) le toglie e il seguito viene indietro, Add ne aggiunge altrettante vuote dopo, Select sceglie le loro note. Un Cmd Z per azione. Alt Maiusc T (provvisorio) la nasconde: Alt T in bach è il trillo.
- Con le misure cadono anche le chiavi, i tempi e i marker che contengono, come in Dorico. Tolto l'inizio del brano, il tempo iniziale resta. La stanghetta finale resta in fondo. Tutte le misure insieme non si possono togliere.
- Diverso da Dorico: si scelgono solo misure intere, non singoli tempi.
- Per gli altri file: `base.scorrimento.aggiungiMisure(dopo, quante)` e `togliMisure(da, a)`.

**Cambio di metro:** a modo inserimento spento ciò che viene dopo il prossimo cambio di metro non si sposta più; l'ultima misura può restare più corta. bach riempie sempre le misure, quindi la corta ha un metro suo, che si vede (in Dorico no). È segnata con la stanghetta «n» sulla misura prima, uguale a vedersi: un altro cambio di metro la riprende insieme alle altre. A modo inserimento acceso si completa con pause e il seguito scorre. Se la zona è più corta di una misura nuova, o è in fondo al brano, si completa sempre.

Provato in Node (`prove/editor/scorrimento.mjs`): casi a mano e 300 a caso, suoni confrontati prima e dopo. In Chromium con mouse e tasti simulati, anche con una chiave a metà brano. Con 200 misure e 2 voci togliere due misure richiede circa 0,4 s.

Non provato: Mac, app Claude, ascolto, voci con numeri di misure diversi nella striscia, trascinamento oltre il bordo della finestra (lì serve Maiusc clic dopo aver fatto scorrere).

Prossimo passo: il filo G unisce e collega i comandi visibili.

## 28 dicembre 2026 — Editor, filo F: cambio di metro precisato da Davide

**Detto da Davide:** un metro nuovo vale fino al cambio seguente, con tante misure nuove quante ne servono alla musica; anche lo stesso metro (4/4 su 4/4) deve poter essere inserito.

**Fatto** (sostituisce la regola delle misure corte della voce precedente):
- Le misure sono tutte intere: l'ultima si completa con pause e il seguito si sposta. La regola di Dorico (seguito fermo, ultima misura corta) resta nel codice, spenta: `CORTE` in `scorrimento.js`.
- Lo stesso metro resta come cambio vero: si vede sullo score, ferma i cambi messi prima e segue la sua misura. bach scrive il metro solo dove cambia, quindi il dato è un marker di bach, «timesig-again», e le cifre le disegna la pagina (`web/editor/metro.js`, nuovo) nello spazio aperto davanti alla prima nota, come per chiavi e armature. Una pausa iniziale si sposta nel disegno.
- Shift M e «none» toglie il cambio che sta lì, anche se diverso: torna a valere il metro di prima (`base.scorrimento.togliMetro`).
- Il metro ripetuto va anche nel MusicXML.

File di altri fili toccati: `editor.js` (parte «metro» e i nomi dei marker), `popover.js` e `testi.js` (Shift M «none», marker da non mostrare). bach, ponte e finto Max non sono cambiati.

**Provato:** in Node (`prove/editor/scorrimento.mjs`) casi a mano e a caso; in Chromium con mouse e tasti simulati (`prove/editor/misure-pagina.mjs`): annulla e ripeti, misure tolte prima, pause, alterazioni, un'armatura nella stessa misura, MusicXML.

**Non provato:** Mac, app Claude, Max (lì si vedrebbe solo il marker), ascolto, voci con due righi (chiave FG), pausa iniziale insieme a un'armatura.


## 28 dicembre 2026 — Editor, filo D: dinamiche nei casi insoliti e velocity (ramo `claude/project-thread-rmx8ct`)

**Fatto.** Corrette le forcelle che si perdevano o correvano fino in fondo: segni d'arrivo che sparivano in catena (restano alla fine della nota prima), «>o» dopo «o<f», segno aggiunto o trascinato dentro una forcella, cambio della partenza, «none» sull'arrivo, «p» sulla nota col cerchio, trascinamenti che rovesciano una forcella (ora rifiutati con avviso), «o<f>o» su una nota sola. Le velocity seguono le dinamiche scritte e trascinate con `dynamics2velocities`, nello stesso annulla (scelta di Davide); le note rimaste senza dinamica tornano a 100. La funzione è `velocita` in `testi.js`.

**Provato.** 60 casi nella pagina in Chromium (dato, immagine e velocity): foglio in `/mnt/project-files/editor-dorico/dinamiche/foglio-dinamiche.html`. `prove/editor-popover/prova.mjs` passa.

**Non provato.** Mac di Davide, ascolto a orecchio, velocity con glissandi, MusicXML. Cancellare note o incollarle non ricalcola le velocity.

**Limiti.** Per bach «o» vale velocity 1: le note che partono da «o», o che seguono un «>o», non si sentono.

**Prossimo passo.** Davide guarda il foglio e decide sul «o» muto.

## 28 dicembre 2026 — Editor, filo F: tremoli

**Chiesto da Davide:** una funzione per i tremoli, come in Dorico.

**Fatto** (`web/editor/tremolo.js`, nuovo):
- Shift R apre il campo, con le scritte di Dorico: `3` o `///` su ogni nota scelta (da 1 a 4 tagli), `32` o `///2` fra due note, `0` toglie. Le stesse cose nell'elenco «Tremolo…» sopra lo score.
- Su note legate il tremolo vale per tutte e i tagli si adattano, perché la velocità resti la stessa (croma con 2, semiminima con 3).
- Fra due note: a coppie, o con la nota dopo se la scelta è una sola. Come in Dorico ogni nota si scrive con il valore di tutte e due (due semiminime diventano due minime); le durate vere non cambiano. Devono avere la stessa durata e non essere legate.
- Il dato sta nello slot 22 di bach: trem1, trem2 e trem3 sono suoi; trem4 e dtrem1-4 sono definiti con «articulationinfo». Le teste stanno nello slot 23. I tagli fra due note li disegna la pagina, che copre la travatura o il gambo di troppo.
- Se la seconda nota sparisce o cambia durata, il segno e le teste si tolgono da soli nella stessa azione.
- Ascolto: le ripetizioni sono quelle scritte (con tre tagli, trentaduesimi); sotto i 30 ms si dimezzano. Non c'è il tremolo «non misurato» di Dorico.
- MusicXML: 4 tagli e tremoli fra due note con «start» e «stop».

File di altri toccati: `web/ascolto/ascolto.js` (una nota può essere divisa in «colpi»; senza colpi tutto è come prima), `chiavi.js` (l'esportazione passa dalla copia corretta), `segni.js`, `testi.js`, `popover.js`, `editor.js`. bach, ponte e finto Max non sono cambiati.

**Provato:** in Node (`prove/editor/tremolo.mjs`) e in Chromium con tasti e mouse simulati (`prove/editor/tremolo-pagina.mjs`), anche con una chiave a metà brano, voci con due righi, terzine, accordi, 400 misure.

**Non provato:** Mac, Max (lì un tremolo fra due note mostra solo le teste), l'orecchio, il MusicXML aperto in altri programmi.

**Non c'è:** il tremolo «z», quello fra tre o più note; dentro un glissando il tremolo si vede ma non suona; il MIDI esporta le note senza ripetizioni.

## 28 dicembre 2026 — Editor, filo D: dinamiche nei casi insoliti e velocity (ramo `claude/project-thread-rmx8ct`)


## 28 dicembre 2026 — Editor, filo D: prove di tutti i campi e confronto con Dorico

**Fatto.** Velocity ricalcolate anche con Canc (su una dinamica) e con le azioni dell'editor che cancellano o incollano; note che partono da «o» udibili (velocity 27, scelta di Davide); prove ripetibili dei campi (`prove/editor-popover/campi.mjs`). Report: `/mnt/project-files/editor-dorico/report/filo-d-campi-e-dinamiche.md`.

**Provato.** 139 casi dei campi e 60 delle dinamiche nella pagina, sul ramo unito con tremoli e ottave: passa tutto tranne i gruppi 5:4 e 5. **Non provato.** Mac di Davide, ascolto a orecchio, Cmd V di bach (non ricalcola).

**Prossimo passo.** Filo B: divisione per zero nei gruppi 5:4, 6:4, 7:4 su un quarto. Davide: scegliere le migliorie proposte nel report.

### Filo B, notte del 28 dicembre: gruppi che passano la stanghetta (ramo claude/project-thread-ugfamc)

- Fatto: corretto «Rational division by zero detected» con 5, 5:4, 6:4, 7:4 quando le note prese passano la stanghetta: ciò che segue il gruppo va con un «overtype» suo. Parte del report in `editor-dorico/report/filo-b-inserimento.md` (file del progetto).
- Provato: 39 gruppi di prove e i 139 casi dei campi, tutti riusciti (motore di bach e Chromium con tasti simulati).
- Non provato: Mac, tastiera italiana, Safari, Firefox, app Claude, ascolto.
- Prossimo passo: la prova di Davide; le differenze da Dorico restano proposte.

## 28 dicembre 2026 — Filo G: cinque difetti del report corretti

**Fatto** (solo script dell'editor, bach non è toccato):
- Forbici su una nota con tremolo: il tremolo sta su tutti i pezzi, alla stessa velocità (una semiminima con 3 tagli diventa due crome con 2). `inserimento-calcoli.js`, `tremolo.js`.
- Cmd V nativo di bach: se la musica ha dinamiche, le velocity si ricalcolano nello stesso annulla. Incolla bach, poi il risultato si riconsegna. `dinamiche.js`.
- Un glissando che parte da una nota nascosta di un altro non si scrive, con un avviso: prima i due si fondevano. `glissando.js`.
- Togliendo battute, il segno di ottava resta sulle note che copriva: riparte dalla battuta tolta, o finisce lì. `scorrimento-calcolo.js`.
- Un tremolo fra due note non sta a cavallo della stanghetta: non si scrive, e se un metro nuovo o una nota tolta ce lo porta si toglie, con le teste. Così fa Dorico (guida, «Rhythmic positions of notes with tremolos»). `tremolo.js`.

**Provato** (Chromium su Linux, comandi simulati): `finale/correzioni.mjs` nuovo; tutte le prove dell'editor; `serie` 102 casi, due con il risultato atteso cambiato di proposito (C21, E15); `coppie` con due segni; sette giri di azioni a caso, circa 500 azioni. «Incoherent hairpin» è un avviso di bach quando una forcella va fra due dinamiche uguali: senza danno.

**Non provato.** Mac, Safari, app Claude, Max, orecchio.

**Restano aperti:** quadratini delle terzine puntate (limite di bach), chiave ripetuta (scelta di Davide), contatti fra segni e chiavi, glissandi nel MusicXML, cambi di chiave su voci a due righi.

**Prossimo passo:** la prova di Davide sul Mac, prima di `main`.

## 28 dicembre 2026 — Filo G: prove finali fra tutte le parti

**Fatto.** Uniti tremoli, segni di ottava, playing techniques, dinamiche che cambiano le velocity e la correzione dei gruppi 5:4. Tre prove nuove in `prove/editor/finale/`:
- `mischiati.mjs`: azioni a caso di tutte le parti su tre brani (`BRANO=0|1|2`). Dopo ognuna controlla annulla, ripeti, misure piene, salvataggio e rilettura, errori di pagina. A ogni seme la stessa sequenza.
- `coppie.mjs`: 20 segni per 13 azioni che muovono la musica; con `DUE=1` anche due segni sulle stesse note.
- `ascolto-incroci.mjs`: altezze, forza e ripetizioni che escono dall'ascolto con più funzioni insieme.

**Provato** (Chromium su Linux, comandi simulati): circa 1900 azioni a caso, 640 coppie, 16 casi di ascolto, e tutte le prove delle singole parti sul ramo unito. Nessun guasto aperto da queste prove. Rileggendo un brano salvato le legature di portamento cambiano numero: è solo il numero.

**Rifiuti voluti, con avviso.** Un cambio di metro, o una nota tolta in modo inserimento, che metterebbe un gruppo irregolare a cavallo della stanghetta.

**Limiti visti.** I glissandi non escono nel MusicXML. Dividendo con le forbici la prima nota di un tremolo fra due note, il tremolo resta fra le due metà.

**Non provato.** Mac, Safari, app Claude, Max, tastiera italiana, ascolto a orecchio.

**Prossimo passo:** le parti del report su chiavi e misure, poi la prova di Davide prima di `main`.

## 28 dicembre 2026 — Editor, filo F: serie di prove finali

**Fatto.** `prove/editor/finale/serie.mjs` e `serie-casi.mjs`: 102 casi con immagini prima e dopo. Corretti: tremolo sui pezzi di una nota divisa, Canc su un tremolo fra due note, legatura dopo il taglio di misure, inserimento all'inizio di una terzina. Report in `/mnt/project-files/editor-dorico/report/filo-f-misure-metri-tremoli.md`.

**Provato.** Chromium con comandi simulati, sul ramo unito 1cc0488. **Non provato.** Mac, Max, orecchio.

**Prossimo passo.** Davide guarda il foglio e sceglie le migliorie.

## 28 dicembre 2026 — Editor, filo E: spazio per le chiavi e prove estese (ramo `claude/project-thread-xvv7xm`)

**Corretto.** La cifra dell'ottava e i numeri blu della griglia non si coprono più. Con una chiave dopo una nota la misura non si allarga più: lo spazio è un testo invisibile in coda alla nota che precede (`lyricsalignment 1`); il vecchio modo resta dove c'è una pausa più breve di un quarto, o un metro riscritto. La chiave si disegna prima del primo elemento del rigo (qualunque voce), o prima della stanghetta. Le liste `tupletinfo` non si contano più come accordi.

**Provato** (Chromium, mouse e tasti simulati): azioni a caso `prove/editor/chiavi-caso.mjs`, l'ultimo giro 66 brani e circa 1260 azioni, un caso aperto; `ottave-pagina` 17, `chiavi-pagina` 23, `armature` 22, `segni` 28, `glissando` 39, `frecce` 36, `misure-pagina` 42, `scorrimento-chiavi` 36; `finale/coppie` 259 (1 rifiutata con avviso), `finale/mischiati` e `finale/ascolto-incroci` senza guasti; `finale/filo-e-insoliti` 6 (MusicXML, PNG). **Non provato:** Mac, Max, suono all'orecchio, MusicXML aperto in Dorico o MuseScore.

**Limiti.** Con due voci sullo stesso rigo e note fitte la chiave può toccare di pochi punti la nota che segue (seme 707 della prova a caso). Scrivere la chiave già in vigore a metà brano aggiunge un cambio ripetuto.

## 28 dicembre 2026 — Editor: correzioni dalle prove di Davide (mattina)

**Fatto.** I numeri delle durate seguono il Dorico di Davide (5 = semiminima). Acciaccature: griglia allineata alle note, cursore fra ogni nota del gruppo, pulsante «Grace |» per portarle prima della stanghetta. Gruppi irregolari uno dentro l'altro, anche tre livelli e due gruppi di seguito. Pulsante «Force». Segno di ottava trascinabile dai due capi. Playing techniques: più d'una per nota (nello slot 24 separate da «|»), ordine con il «tucking index» (finestra Techniques), clic e frecce o mouse per spostarle; con l'editor acceso i testi dello slot 24 li scrive la pagina. Legatura da e verso un tremolo senza perderlo (figura forzata più la legatura di bach). Il glissando attraversa le acciaccature. Popover di bach (Shift+virgola): slot per numero sulla prima nota scelta, parametri di nota sulle scelte, di rigo sui righi scelti, dello score su tutto; menù di completamento in tutti i popover.

**Limiti.** Gli attributi di rigo e di score cambiati dal popover non si annullano con Cmd Z (bach non li annulla): l'avviso lo dice. Con «tie on» bach riunisce in una figura due note uguali, come sempre.

**Provato** in Chromium su Linux con tasti e mouse simulati. **Non provato:** Mac, tastiera italiana (Shift+virgola), ascolto a orecchio, Dorico.

### Problemi da risolvere in futuro
- Una terzina fatta di due sole crome puntate perde la parentesi (limite di bach). Caso che Davide non usa di norma; non si corregge per ora (28/12).

### 28 dicembre — Glissandi nel MusicXML
- Fatto: con l'editor acceso, «Export» in MusicXML aggiunge i glissandi (`<glissando>` sulla nota di partenza e su quella d'arrivo, uno per ogni coppia di note negli accordi). Modificati `script/musicxml.js` e `web/editor/glissando.js`; bach non è toccato.
- Provato: `prove/editor/finale/gliss-xml.mjs` in Chromium, più le prove di glissando e chiavi. Non provato: apertura del file in Dorico o MuseScore. L'anticipo in millisecondi non ha un equivalente nel MusicXML.

## 28 dicembre 2026 — Editor: acciaccature, selezione, teste, impostazioni, altro rigo

**Fatto.** Cmd clic e Cmd trascina non cancellano più. Un gruppo irregolare dentro un altro si sposta intero. Il rigo si sceglie solo dalla chiave (le misure dalla fascia in alto). Acciaccature inserite in mezzo al gruppo con il mouse; il glissando arriva alle teste anche fra acciaccature. «Hide» (note invisibili) e «No dot» (punto di valore nascosto). Teste di nota personalizzate (finestra «Edit noteheads…», salvate in `noteheadinfo` di bach). «Save settings» e «Load settings»: un file con teste, tecniche, opzioni dell'editor e vista dello score, senza la musica. «Staff ↑» e «Staff ↓»: una nota, anche di un accordo, mostrata sul rigo di sopra o di sotto, che resta della sua voce (slot `altrorigo`, altezze vere per ascolto ed esportazioni). Modificati solo l'editor e `script/musicxml.js`; bach non è toccato.

**Provato** in Chromium, mouse e tasti simulati: 40 prove in serie, tutte passate. **Non provato:** Mac, tastiera italiana, suono all'orecchio, Max, Dorico.

**Limiti.** Per le note sull'altro rigo la distanza fra i due righi viene portata a un numero intero di spazi. Se si cambia chiave o distanza dei righi dopo aver spostato una nota, va riportata indietro e rispostata. Due note vicine di voci diverse sullo stesso attacco possono coprirsi (non si scostano da sole). La pausa della voce che riceve la nota resta visibile. Può restare una traccia chiara dei tagli addizionali. In MusicXML la nota esce sul suo rigo. Le definizioni di teste non si annullano con Cmd Z.

**Domande di Davide, solo verifica.** Oggetto Max con la musica dentro: possibile, non richiesto. Ritorno da Dorico: `bach.score` rilegge il MusicXML (provato con il file dell'editor, non con Dorico); si perdono velocity, glissandi, note invisibili, 8va e chiavi a metà brano; microtoni salvi solo a quarti o ottavi di tono.

## 28 dicembre 2026 — Editor: correzioni dopo la seconda prova, collisioni, travature, freccia fra tecniche

**Fatto.** Glissandi sulle acciaccature, anche consecutive. Tagli addizionali nascosti per le note spostate sull'altro rigo. Si sceglie la singola nota di un accordo. Dinamiche: trascinabili sotto le acciaccature, doppio clic riapre il popover, Canc toglie solo la dinamica o la forcella scelta. Tasto destro: «Beam Together», «Make Unbeamed», «Reset Beaming», «Group / Ungroup Playing Techniques» (la freccia di Dorico). Lo score fa posto da solo alle note molto alte o basse; le dinamiche scendono sotto le note basse e sotto l'8vb. Nuovi file: `web/editor/travature.js`, `web/editor/spazio.js`. bach non è toccato; corretto `web/motore.js` (file comune): la posizione delle acciaccature.

**Attributi di bach cambiati da soli.** `dynamicsvadj` e `voicespacing` (spazio), `leveltobeam` e `showrhythmictreelocks` (travature). La freccia usa uno slot intero chiamato «linea tecnica», creato al primo uso nel primo slot libero dal 30 in giù.

**Limiti.** Le collisioni gestite sono solo quelle di dinamiche e 8vb (la freccia evita da sé i numeri di misura). Le travature a mano bloccano la misura («Reset Beaming» la rende a bach); bach non unisce oltre la stanghetta.

**Trovati riprovando e corretti:** un nome doppio nel codice rompeva il salvataggio delle teste personalizzate; con due voci sullo stesso rigo lo spazio automatico rimpiccioliva lo score.

**Provato** in Chromium su Linux, mouse e tasti simulati: 47 prove, tutte passate; pagina di prova aggiornata; lista per il Mac fino alla riga 62. **Non provato:** Mac, Max, tastiera italiana, suono all'orecchio.

### 28 dicembre — Chord e acciaccature
- Fatto: con «Chord» acceso le note si aggiungono all'acciaccatura che precede il cursore, anche se è acceso dopo averla scritta; il clic sopra una testa aggiunge a quella (`web/editor/inserimento.js`).
- Provato: `finale/acciaccature.mjs` e `editor-inserimento/gesti.mjs` in Chromium. Non provato: Mac.

### 28 dicembre — Glissandi scelti e cancellati, legature, forcelle indipendenti
- Fatto: un clic sulla linea sceglie un glissando e Canc lo toglie, le note restano (`glissando.js`). Legare una nota a una che ha un glissando o un altro segno suo non lo perde più: le due figure restano separate con la legatura (`inserimento.js`). Le forcelle si trascinano da sole, dal mezzo o dai capi, sui punti della griglia; le dinamiche con la lettera restano ferme (`dinamiche.js`). Un capo a metà nota usa la posizione relativa dello slot 20 e il segno invisibile «|».
- Limiti: la forcella non scavalca il segno precedente né il seguente. Per un «|» bach avvisa che non ha una velocity.
- Trovato: bach disegna la dinamica di un'acciaccatura spostata a destra di una quantità che cresce con lo zoom orizzontale; correggerlo richiede di modificare bach (chiesto a Davide).
- Provato: Chromium, mouse e tasti simulati. Non provato: Mac, Max, ascolto.

### 28 dicembre — Passaggio a un nuovo filo
- Stato: ramo `claude/project-thread-mnlyqw`, nessuna richiesta di unione; niente di nuovo in `main`. Pagina di prova aggiornata con tutto il lavoro; lista per il Mac fino alla riga 66.
- Provato: 47 prove passate prima di Chord, glissandi e forcelle; dopo, solo le prove delle parti toccate (tutte passate). Non provato: Mac, Max, tastiera italiana, ascolto.
- Prossimo passo: allineare la dinamica sotto le acciaccature dalla pagina (spostando il disegno), senza modificare bach.

### 28 dicembre — Dinamica sotto le acciaccature (ramo `claude/project-thread-rotfw8`)
- Fatto: la dinamica e il capo della forcella di un'acciaccatura stanno sotto la sua testa (`web/editor/dinamiche-grazie.js`, aggiunto in `editor.js`). La correzione sposta il disegno mentre va sul canvas; bach, lo score e i file comuni non cambiano. Vale anche per l'immagine PNG.
- Limiti: agisce solo dopo che l'editor è stato acceso almeno una volta. Se su un rigo più in basso una dinamica cadesse esattamente nello stesso punto di una nota senza testa propria, potrebbe spostarsi.
- Provato: `prove/editor/finale/dinamiche-grazie.mjs` (zoom 100, 200, 300; due righi; forcella che parte e che arriva; PNG) e le prove `forcelle`, `acciaccature`, `collisioni`, `correzioni`, `gliss-scelta`, `segni-scelti`, `impostazioni`, `spazio`, in Chromium. Non provato: Mac, Max, ascolto.

### 28 dicembre — Distanze fra le acciaccature con glissando
- Causa: la testa «none» di bach è larga zero, e accanto a un'acciaccatura senza testa le note si stringevano.
- Fatto: le acciaccature in mezzo a un glissando ricevono la testa `nascosta` (definita in `noteheadinfo`: nessun segno, larga come una testa). Modificati `web/editor/glissando.js` e `teste.js`; bach non è toccato. Le note normali restano con «none». I glissandi scritti prima vanno tolti e rimessi.
- Provato: `finale/gliss-grazie.mjs`, `gliss-scelta`, `gliss-xml`, `teste`, `impostazioni`, `correzioni`, `glissando`, in Chromium. Non provato: Mac, Max, ascolto, MusicXML in Dorico.

## 28 dicembre 2026: glissando, linee incrociate e gambi più corti

**Chiesto da Davide:** un comando nel menu del tasto destro per invertire le linee fra le note; i gambi delle note senza testa si fermano alla linea di glissando più vicina.

**Fatto** (nessuna modifica a bach). Tasto destro sul glissando o sulle sue note: «Cross Glissando Lines» / «Uncross Glissando Lines». È la parola `cross` in più nello slot del glissando; note nascoste, code, ascolto e MusicXML la seguono. I gambi si fermano alla linea più vicina alla travatura.

**Provato** in Chromium: `prove/editor/finale/gliss-incrocio.mjs` e le altre prove del glissando.

**Non provato:** Mac, ascolto sulle acciaccature, MusicXML incrociato in Dorico.


## 28 dicembre 2026: travature delle acciaccature

**Chiesto da Davide:** «Make Unbeamed» non funzionava sulle acciaccature.

**Fatto** (nessuna modifica a bach). «Make Unbeamed», «Beam Together» e «Reset Beaming» valgono anche sulle acciaccature, e sceglierle non tocca più la travatura della nota che segue. Per farlo si spegne l'attributo `beamgracesequences` di bach, che altrimenti le riunisce da sé.

**Limite.** L'attributo non sta nella musica salvata: riaprendo un file le acciaccature staccate tornano unite, e dopo un distacco le acciaccature nuove possono nascere staccate.

**Provato** in Chromium: `prove/editor/finale/travature-grazie.mjs` e `travature.mjs`. **Non provato:** Mac.

## 28 dicembre 2026: note fra i due righi

**Chiesto da Davide:** scarabocchi spostando le note fra i righi; cambiando chiave al rigo di sotto le note spostate non si aggiornavano.

**Fatto** (nessuna modifica a bach). Le note sull'altro rigo si ricalcolano quando cambia una chiave. Spariscono le ombre dei tagli addizionali e il gambo a trattini sugli schermi Retina; le note nascoste di un glissando non cancellano più le righe dell'altro rigo.

**Provato** in Chromium, anche a schermo doppio (deviceScaleFactor 2): `altrorigo.mjs` e le prove del glissando. **Non provato:** Mac.

## 28 dicembre 2026: ancora le note fra i righi, e i tagli di tremolo

**Chiesto da Davide:** difetti anche spostando una nota sola fra i righi (gambo grosso a trattini, linea interrotta); tagli di tremolo sovrapposti a teste e linee.

**Fatto** (nessuna modifica a bach). La correzione di prima sui righi era sbagliata: provata su un caso troppo semplice. Ora i tagli addizionali di troppo si tolgono allungando ciò che sta sopra e sotto, senza ridisegnare il gambo. I tagli di tremolo su una nota li ridisegna la pagina nel tratto libero del gambo (con le acciaccature e il gambo in giù bach li mette sopra le teste; sui gambi senza testa finivano sulla linea). A editor non caricato restano quelli di bach.

**Provato** in Chromium a schermo doppio: casi a schermo, `altrorigo.mjs`, `tremolo.mjs`, `tremolo-pagina.mjs`, `lega-tremolo.mjs`, glissandi, travature. **Non provato:** Mac.

## 28 dicembre 2026: più voci sullo stesso rigo

**Chiesto da Davide:** «puoi introdurre i comandi di dorico per la polifonia?».

**Fatto** (nessuna modifica a bach). In inserimento, Shift V apre una voce nuova sul rigo del cursore e V passa fra le voci di quel rigo (frecce su e giù restano). La voce è una voce di bach nella stessa parte (`insertvoice` e `numparts`), con un solo annulla. Una voce del rigo senza note si riusa. Le pause delle due voci si vedono tutte e due: le disegna bach.

**Provato** in Chromium: `prove/editor/finale/voci.mjs`. **Non provato:** Mac, ascolto delle voci nuove.

**Correzione (stesso giorno).** Davide: «shift v mi separa i righi». La voce nuova nasceva senza il tempo delle altre (bach le dava 60): le stanghette non coincidevano più, bach non le univa fra i righi e ripeteva il metronomo sul rigo di sotto. Ora copia metro e tempi della voce accanto. La parentesi `[` sul rigo con due voci la disegna bach. **Provato** in Chromium.

## 2026-12-28 — Editor: note sull'altro rigo, End Voice, crescendo «<<»
- Tolti il taglio addizionale di troppo, i puntini sotto i gambi accorciati e le interruzioni nelle linee di glissando.
- Semiminime e minime mostrate sull'altro rigo hanno il gambo di lunghezza normale (crome con codetta: non fatto).
- «End Voice» / «Restart Voice» nel tasto destro (web/editor/voci.js): la voce aggiunta non mostra pause nelle misure senza note.
- Dinamiche: «p<<f» disegna la forcella con la punta svasata, che bach ha già di suo (crescendo esponenziale). bach non è modificato.
- Provato: prove in prove/editor e prove/editor/finale in Chromium. Non provato: Mac, ascolto a orecchio.
- Linee lampeggianti: con una nota sull'altro rigo la pagina ridisegnava senza fine (base.musica() dentro il disegno, in altrorigo.js e voci.js). Ora legge dal corpo del brano: da ferma, zero ridisegni.
- Cmd o Shift clic scelgono più tecniche, poi «Group Playing Techniques».
- Tempi (web/editor/tempi.js): «rit.» e le cifre di metronomo si trascinano (non il primo tempo); «rit.», «rall.», «accel.» su più note hanno linea tratteggiata e gancio. La lunghezza sta nel marker: [tempotext "rit." 3/4].
- MusicXML per Dorico (web/editor/esporta-editor.js): aggiunge «rit.»/«Lento» con linea, barretta delle acciaccature, teste nascoste, pause nascoste, note sull'altro rigo come pianoforte a due righi; una sola cifra di metronomo. Prova: prove/editor/finale/xml-dorico.mjs. Non provato in Dorico. Non passano: freccia fra tecniche (restano le parole), punta svasata (forcella normale), velocity.

- La freccia fra due tecniche segue il segno quando lo si sposta o lo si toglie (prova finale/freccia-spostata.mjs).
- «End Voice» ha anche il pulsante nella barra, accanto a «Techniques…».

## 2026-12-28 — Gambi, pause, tempi, teste
- «Flip Stem» nel tasto destro (web/editor/gambi.js, slot «gambo»). bach non ha un comando per il verso del gambo: lo fa il ponte (ponte/gambi.cpp, nuovo) chiamando le funzioni di bach prima di ogni disegno. **bach non è modificato**; serve il motore ricompilato. In una travatura o in un gruppo girano tutte le note insieme; di nuovo, e torna il verso di bach. Nel MusicXML il verso scelto non passa (non provato).
- Seconda voce senza note: le pause della prima stanno al posto normale (ponte/gambi.cpp).
- Il metronomo e le scritte di tempo salgono sopra le note alte (attributo «tempovadj» di bach), tutti insieme su una riga.
- La fine della linea di «rit.», «rall.», «accel.» si trascina.
- Note sull'altro rigo: le teste non sono più schiacciate dove si toglie una riga.
- Provato in Chromium: prove/editor/finale/{gambi,tempi-note,rall-coda}.mjs e le altre prove dell'editor. Non provato: Mac.

## 2026-12-28 — Griglia dopo «Flip Stem», trillo
- Girando un gambo la testa si spostava e la griglia non stava più sulle note: ora il ponte rifà anche la spaziatura (ponte/gambi.cpp). Prova finale/griglia-gambi.mjs.
- Il trillo si sente (web/editor/trillo.js): la nota si alterna con la nota di sopra senza alterazioni, un colpo ogni 80 ms circa, finendo sulla nota scritta. Tace dentro un glissando o con un tremolo. Prova finale/trillo.mjs (elenco delle note dell'ascolto, non a orecchio). Non fatto: scegliere l'alterazione della nota superiore e la velocità.

## 2026-12-28 — Acciaccature, teste nascoste, trillo che si toccava
- Una pausa preceduta da acciaccature: griglia e cursore stavano sull'inizio del gruppo; ora sulla pausa (inserimento.js, prova finale/griglia-grazie-pausa.mjs). Il cursore fra due acciaccature sta a metà fra le teste; con «Chord» acceso sta sulla testa. Il «>» blu è il segno di «Insert mode», non un errore.
- Trattini in più sui gambi delle note senza testa: il pezzo mancante del gambo ora ripete i punti disegnati da bach (glissando.js). Da ferma la pagina non ridisegna (contato), il lampeggio visto da Davide non si è riprodotto in altro modo.
- Trillo: la linea ondulata conta nello spazio fra i righi, e la griglia lascia il posto a trillo e dinamiche (spazio.js).
- Provato in Chromium, non sul Mac.

## 2026-12-28 — La «testa» di troppo sul glissando
- A grandezza piccola, l'allungamento dei gambi senza testa (fatto oggi) copiava anche un pezzo di rigo: sembrava una testa quadrata. Ora legge solo centro e spessore del gambo, in mezzo a uno spazio, e disegna il tratto (web/editor/glissando.js).
- Provato in Chromium, non sul Mac.

## 2026-12-28 — Griglia senza numeri
- Tolti i numeri delle pulsazioni, richiesta di Davide: restano le lineette (web/editor/inserimento.js). Provato in Chromium, non sul Mac.

## 2026-12-28 — Nomi dei righi
- Shift+, «voicename» dava «unbalanced brackets» da due righi in su: bach restituisce i nomi fra parentesi (web/editor/popover.js). Un nome di due parole si vede su due righe. Provato in Chromium, non sul Mac.

## 2026-12-28 (sera) — righi e strumenti, parentesi, linea ondulata, brano di prova

**Fatto** (codice di bach non toccato):
- «Add instrument…» / «Remove instrument» / «Rename staff» e «Bracket», «Brace», «Sub-bracket», «Remove bracket» (`web/editor/righi.js`). I gruppi stanno in un marker di bach (`staffgroup …`); nel MusicXML sono `part-group`.
- «Wavy line» (`web/editor/linee.js`): su una nota sola o fra due, segno di Bravura orizzontale; suono che scorre di un semitono sopra e sotto, con velocità nell'inspector («Wavy line speed», `cbach.wavyspeed`, anche nel file delle impostazioni) e variazioni a caso. Nel MusicXML `glissando` ondulato o `wavy-line`.
- `web/ascolto/ascolto.js`: un colpo può avere una sua curva d'altezza.
- Corretto: il bottone ♭ dell'inserimento copriva i pulsanti della riga sopra.
- Brano di prova nuovo nella pagina (`prove/editor/finale/prova.js`) e MusicXML in `export-dorico/`.

**Provato**: in Chromium, con schermate e controllo del MusicXML; prove trillo, gliss-xml, voci, correzioni, segni, impostazioni, xml-dorico, popover-bach, spazio, collisioni passate. In Dorico guardato solo il comportamento di parentesi e linee.
**Non provato**: Mac, ascolto a orecchio, apertura dell'XML in Dorico.
**Da fare**: `glissando.mjs` ha 1 prova su 39 fallita («Play da metà glissando e Play della selezione»), causa non ancora cercata; nel brano le dinamiche del rigo di sopra finiscono sul rigo di sotto e «Lento» si sovrappone alla cifra di metronomo.

## 2026-12-29 (notte) — corone, nome del piano, linea ondulata, tempo

**Fatto.** Corone nostre sopra il rigo: normale, triangolare, quadrata (segni definiti con «articulationinfo»; la «ferm» di bach sta sotto le note e finiva sulle dinamiche, e non si può ridefinire). Alt F mette la nostra. Nell'ascolto la corona ferma il tempo per 4, 2 o 6 secondi in più (inspector, messaggi cbach.fermata*, file delle impostazioni; 0 la ignora): `web/ascolto/ascolto.js` ha le «soste». In MusicXML escono come <fermata>. Nome dello strumento a due righi a metà graffa (`schermo.js`, nostro). Linea ondulata più grande. Il primo metronomo si trascina se non sta all'inizio.
**Imparato.** Il metronomo scritto con Shift T va sulla nota scelta: per questo può non stare all'inizio.
**Provato** in Chromium: disegno delle corone, XML, sosta misurata sugli istanti delle note, nome, prove dell'editor e dell'ascolto (glissandi 38 su 39: il guasto di prima; ascolto 58 su 58, una prova è fallita una volta e poi passata).
**Non provato.** Mac, a orecchio, XML in Dorico, sosta con P su una selezione, con loop (vale solo al primo giro).
**Da fare.** Scorrimento: per andare oltre servirebbe far scorrere l'immagine già disegnata invece di ridisegnare.

## 2026-12-28 (notte) — pianoforte, stanghette, ordine dei righi, collisioni, Dorico

**Fatto**
- Pianoforte, arpa e marimba sono due righi veri (due parti unite da una graffa), ognuno con le sue pause; nel MusicXML restano uno strumento solo.
- Stanghette spezzate fra un gruppo e l'altro (`web/schermo.js`) e linea d'inizio sistema.
- «Staff order…» per spostare i righi e «Blank staff» in «Add instrument».
- Scorrimento con molti righi: i canvas di bach si riusano e i pixel non si rileggono a ogni disegno (in Chromium 6,7 s → 4,2 s per 30 passi con 11 righi).
- Collisioni: lo spazio fra i righi si adatta anche con note sull'altro rigo; «Lento» sta prima del metronomo; le dinamiche non allargano più lo spazio fra le note (`dynamicsaffectspacing 0`, ora salvato nel file delle impostazioni).
- Dorico: teste nascoste con `color="#00000000"`, «Lento» unito al metronomo, nome dello strumento al posto di «Grand Piano».

**Imparato su Dorico 6.2.30**: non legge `<notehead>none</notehead>`; il suo stesso MusicXML non porta la svasatura delle forcelle né il collegamento fra tecniche, e la linea ondulata è diventata un glissando dritto. Un file `.dorico` non si può scrivere (binario non documentato).

**Provato (Chromium)**: collisioni, spazio, altrorigo, incroci, ascolto-incroci, tempi-note, rall-coda, tecniche, linea-tecniche, impostazioni, xml-dorico, popover-bach, gliss-xml, gliss-incrocio, forcelle, dinamiche-grazie, correzioni, voci, mischiati, fine-voce. In `glissando.mjs` 38 passate e 1 fallita («Play da metà glissando e Play della selezione»), come prima di oggi.

**Non provato**: Mac, ascolto a orecchio, il nuovo XML in Dorico (teste trasparenti), il file di varianti.

**Da fare**: PDF delle varianti da Davide; prova di Play della selezione; il gambo di una voce incrociata può ancora passare vicino a «sul pont.» o a una dinamica; nelle immagini esportate le stanghette non sono spezzate.


## 2026-12-29 — importazione dei progetti di Dorico in bach.score

**Fatto** (codice di bach non toccato)
- «Open» e il trascinamento accettano un file `.dorico` in uno score: si accende l'editor e il brano arriva con un solo passo di annulla. In un roll dà un errore chiaro.
- `web/dorico/`: `lettore.js` (zip e albero del progetto), `parametri.js` (l'elenco di ciò che si porta: per un parametro nuovo basta una voce, e lì andrà anche la scrittura per l'esportazione), `modello.js` (il brano senza nulla di Dorico né di bach), `importa.js` (il testo «score …», con gli stessi slot e marker dell'editor).
- Si portano: note con il nome scritto in Dorico, quarti di tono, legature di valore, più voci e strumenti, metri anche composti, chiavi a metà brano, 8va, 8vb e 15ma, gruppi irregolari anche uno dentro l'altro, force duration, acciaccature, articolazioni, tremoli, legature, glissandi fra note vicine, dinamiche e forcelle (niente e svasate), tecniche con testo o segno e la loro freccia, note sull'altro rigo, metronomo, testi di tempo, rit. con la sua linea, stanghette.
- Ciò che c'è nel file e non si porta è scritto per nome e con il numero di misura accanto a «Open». Impaginazione, spostamenti fatti in Engrave, suoni e mixer non sono previsti (scelta di Davide) e non compaiono.
- Corretti nell'editor, trovati con questo brano: note sull'altro rigo quando un rigo ha due voci (`altrorigo.js`); pause della seconda voce non tolte, o tolte insieme a un pezzo di forcella, di gambo o del nome del rigo (`voci.js`); «rit.» e metronomo sopra le tecniche (`tecniche.js`).
- `skill/LICENZE.md`: citati i progetti di Kamil Barański da cui viene la descrizione del formato.

**Scelte tecniche (si possono cambiare)**: «rit.» si vede ma non rallenta l'ascolto (nel progetto c'è la velocità d'arrivo, 75%): con i tempi graduali di bach comparirebbero cifre di metronomo in più. Le velocity seguono le dinamiche con la funzione di bach, voce per voce: un rigo senza dinamiche resta a 100. Un metro nuovo a metà misura accorcia la misura prima.

**Provato**: il brano di Davide (Dorico 6.2.30) contro il MusicXML esportato da Dorico: uguali 4 metri, 2 tempi, 4 chiavi, 88 note con altezza, nome, durata e figure, 1 acciaccatura, 21 segni (`prove/dorico/confronto.mjs`). 21 casi difficili scritti a mano (`casi.mjs`). In Chromium: Open, un annulla e un ripeti, salvataggio e riapertura, file sbagliato, roll (`pagina.mjs`). Prove dell'editor sulle parti toccate: 18 passate. `base-pagina.mjs` ha 4 prove fallite, le stesse anche senza queste modifiche.

**Non provato**: altri progetti veri di Dorico (ce n'è uno solo), altre versioni, brani lunghi, tecniche con un segno prese da un progetto vero, Mac, ascolto a orecchio.

**Prossimo passo**: prova di Davide; poi un piccolo `.dorico` scritto da noi (poche note, forcella svasata, freccia) da aprire nel suo Dorico.

## 2026-12-29 (notte) — note di altro rigo in rosso e brano di prova completo

**Fatto**
- Le note spostate su un altro rigo hanno la testa rossa (`web/editor/altrorigo.js`). È solo disegno sullo schermo: dati e MusicXML non cambiano.
- I nomi delle corone nei popover Shift+H e Shift+P usano le corone nuove, quelle sopra il rigo (`testi.js`, `popover.js`).
- La pagina di prova ha ora un brano di 16 battute con le funzioni dell'editor (`prove/editor/finale/prova.js`).
- Lo scorrimento più fluido è segnato nel documento dei test fra le «Modifiche eventuali».
- Nessuna modifica al codice di bach, nessun parametro nuovo nel file delle impostazioni.

**Provato** (Chromium): segni 28/0 e le prove finali altrorigo, popover-bach, xml-dorico, correzioni, collisioni, impostazioni, spazio, incroci, voci, linea-tecniche. Brano ricaricato da zero e guardato.

**Non provato**: Mac, Dorico, ascolto a orecchio del brano nuovo. Nel brano non ci sono due voci sullo stesso rigo.

## 29 dicembre 2026 — Importazione da Dorico: secondo rigo, grandezza dello score, corone (ramo `claude/project-thread-qwytzm`)
**Fatto**
- Unito il ramo dell'editor (`claude/project-thread-rotfw8`).
- Secondo rigo fuori vista: con tecniche su misure che hanno note sull'altro rigo, `web/editor/spazio.js` allargava senza fine. Ora quegli ingombri seguono la regola delle note spostate. Chi è già a posto resta fermo, e sotto l'ultimo rigo c'è spazio per la barra di scorrimento.
- Score a volte grande un terzo: cambiando misura alla scatola, Max manda a bach «oksize» e bach ricalcola vzoom «Auto». Il finto Max non lo manda. `web/riquadro.js` riscrive «vzoom Auto» dopo ogni cambio di misura; bach e finto Max non sono toccati.
- `web/editor/righi.js`: quando cambia il punto in cui si spezzano le stanghette manda «refresh», se no bach rimette il livello già disegnato. `web/editor/immagine.js`: dopo un'immagine PNG lo score torna identico.
- Importazione: corone (corta, normale, lunga) sulle note. Respiri, cesure, altre corone e corone sulle pause sono elencati per nome.

**Provato**
- Prove di `prove/dorico` (nuova: `spazio.mjs`), di `prove/editor/finale`, tecniche, segni e tremolo, in Chromium. `coppie.mjs` è lunga: si lancia un segno per volta.
- Due prove passavano solo perché lo score era rimpicciolito: allargata la tolleranza in `voci.mjs` (gli unisoni affiancati di bach distano una testa) e in `dinamiche-grazie.mjs` (2,5 pixel).
- Un progetto vero per pianoforte: le note rilette da bach sono uguali al file.

**Non provato:** Mac e app Claude, brani con molti strumenti, ascolto a orecchio.

**Da sapere**
- Le tecniche scritte nel brano arrivano con testo e freccia. L'elenco delle tecniche create nella libreria del progetto non si importa: quelle fatte di più pezzi (testo e simbolo insieme) non entrano nel nostro elenco, che ne vuole uno solo.
- Lo spazio si calcola sulle note visibili: scorrendo può restare qualche sovrapposizione.

**Prossimo passo:** prova piccola di esportazione in `.dorico`.

## 2026-12-29 (notte) — correzioni con Behind Bars

**Fatto** (nessuna modifica al codice di bach, nessun parametro nuovo nelle impostazioni)
- Corone più vicine al rigo o al gambo (`mainyshift` 49, era 62). Le definizioni già salvate in un brano restano come sono.
- Il lucchetto rosso di bach sulle battute bloccate non si disegna quando l'editor è acceso (`base.js`).
- Travature tutte spostate sull'altro rigo: ridisegnate accanto alle note con il gambo normale (`altrorigo.js`).
- Tagli addizionali di troppo attorno alle note spostate tolti; rosso esteso all'orlo della testa.
- Tremolo dentro il rigo anche per le note sui tagli addizionali (`tremolo.js`).
- Le lineette della griglia passano dietro a note e corone.

**Provato** (Chromium): segni, altrorigo, xml-dorico, correzioni, collisioni, impostazioni, spazio, incroci, voci, linea-tecniche, popover-bach, gambi, tremolo: tutte passate. Il clic sulle note spostate le sceglie (battute 6 e 11).

**Non provato**: Mac, Dorico. Il difetto «le note spostate non si selezionano» non si è ripresentato. Con due voci che finiscono sullo stesso rigo a distanza di seconda, le teste si sovrappongono.

## 2026-12-29 — note in seconda e all'unisono, corone sugli accordi interi
- Una nota spostata sull'altro rigo, a seconda o all'unisono con una nota di quel rigo, ora le si mette accanto (Behind Bars, p. 52-53): sotto a destra, a sinistra se le parti sono incrociate; anche l'incrocio di terza o più, quando i due gambi si attraversano. Unisono con la stessa figura nera o minima: una testa sola con due gambi.
- La testa e il gambo vecchi si coprono con una colonna pulita del rigo, così le righe restano quelle di bach (web/editor/altrorigo.js). bach non è stato modificato. La selezione col mouse della testa affiancata non è stata provata: può ancora stare al posto di prima.
- Corone su accordi interi o brevi con il gambo "in su": bach le metteva in cima al gambo che non si vede. In ponte/gambi.cpp (nostro, aggiunta) quegli accordi prendono il verso in giù, che non si vede.
- Provato in Chromium con un brano di seconde, unisoni e incroci e con corone su accordi; non in Dorico né sul Mac.

## 2026-12-29 (notte) — testo libero e importazione da Dorico più vicina alla pagina stampata

**Fatto** (nessuna modifica al codice di bach, nessun parametro nuovo nelle impostazioni)
- Testo libero sullo score (`web/editor/scritte.js`): sta nello slot «free text» di bach, su una nota o una pausa. Shift+X o il pulsante «Text…» lo scrivono; clic, frecce, trascinamento, doppio clic e Backspace lo scelgono, spostano, riaprono e tolgono. Esce nel MusicXML come `<words>`.
- Dall'importazione arrivano anche: testi, chiave di partenza dello strumento, teste a rombo, legature tratteggiate e il loro lato, «laissez vibrer» (articolazione nuova `lv`), tremoli fra due note, corone sulle pause, pause nascoste e fine di una voce, glissando verso un'acciaccatura, «rit.» che finisce al tempo seguente, figure divise come in Dorico.
- Tremolo fra due righi: gambi uno verso l'altro, tagli corti in mezzo, nessuna travatura con la nota vicina (`tremolo.js`, `forza-calcolo.js`).
- Le pause da non mostrare si saltano mentre bach disegna (`schermo.js`, `voci.js`), invece di cancellarle dopo: la gomma si portava via pezzi di note e corone.
- La chiave a inizio rigo resta sul rigo anche con un nome di strumento lungo e la graffa (`chiavi.js`); le note spostate di rigo non lasciano più resti a sinistra quando escono dalla vista (`altrorigo.js`).

**Provato** (Node e Chromium): 28 casi dell'importazione, prova nuova `scritte.mjs`, le prove dell'editor e i 21 segni di `coppie.mjs` con ogni azione.
Un progetto vero per pianoforte confrontato a occhio con il PDF di Dorico, battuta per battuta.

**Non tornano, ma era così anche prima di queste modifiche**: `base-pagina.mjs` (5), `chiavi-pagina.mjs` (1), i casi di `serie.mjs` con l'inserimento (i tasti delle durate sono cambiati dopo che erano stati scritti), «ripeti» dopo aver tolto la prima misura o una misura con cambio di chiave, «Play della selezione» in `glissando.mjs`, il menu doppio in `legature/pagina.mjs gesti`; `dorico/pagina.mjs` per un avviso di Chrome sulla lettura della tela. `glissando.mjs` non finisce nel tempo dato: le ultime tre prove non sono state eseguite. In `serie.mjs` F5 «ripeti» ora dà una distanza fra i righi diversa (`voicespacing`), con la stessa musica.

**Non provato**: Mac e app Claude; il MusicXML con testi, legature tratteggiate e «laissez vibrer» riaperto in Dorico.

**Restano diversi da Dorico**: intervallo del metronomo, metronomo ripetuto uguale (bach non lo ridisegna), gambi nascosti, alterazioni mostrate o nascoste a mano, verso delle legature di valore, linee di pedale (non importate), battuta in levare scritta con un metro proprio.

**Prossimo passo:** prova piccola di esportazione in `.dorico`.

## 29 dicembre 2026 — Editor dello score: brani grandi e collisioni (ramo `claude/project-thread-qwytzm`)
Segnalato da Davide: con un brano grande la pagina è inutilizzabile, e ci sono collisioni. bach non è stato modificato.

**Fatto: velocità**
- La causa: a ogni domanda bach ricalcola e riscrive tutto il brano, e l'editor gli chiedeva le stesse cose migliaia di volte per ogni disegno. Ora `web/motore.js` ricorda la risposta finché quell'oggetto non cambia: il contenuto fino alla prima modifica, pixel e attributi fino al primo disegno o scorrimento.
- Il testo già letto non si rilegge (`leggiFermo` in `script/llll.js`), e per disegnare si chiedono solo le note che si vedono (`motore.visibili`).
- Con circa 2000 archi la pagina si chiudeva: bach in WebAssembly si guasta se uno slot si scrive con più di 32000 caratteri. `script/legature.js` scrive a pezzi. Un comando su più di 800 accordi per volta è rifiutato con un avviso.

Misure in Chromium, brano inventato di 4 righi × 100 misure (3200 note), prima → dopo: disegno 5,8 → 0,02 s; un passo di scorrimento da 6-19 → 0,08 s; scelta 6,4 → 0,15 s; una dinamica 13-25 → 1,9 s; annulla → 1,1 s; una nota inserita circa 2 s, come prima. Con 10 righi × 150 misure: scorrimento 0,33 s, dinamica 10 s, annulla 7,5 s, e la pagina non si chiude più.

**Fatto: collisioni**
- Le legature di portamento contano per lo spazio fra i righi, la riga delle dinamiche, l'8va e le scritte di tempo; contano anche i segni fuori dallo schermo. Il riquadro cresce se le dinamiche dell'ultimo rigo scendono.
- Le legature che partono da una nota con corona, respiro o cesura non volano più in alto: bach conta come altezza lo spostamento del segno Bravura.
- Due archi che cominciano o finiscono sulla stessa nota: quello esterno parte appena più fuori.
- Dopo annulla e ripeti lo spazio fra i righi torna quello giusto, senza restare più largo.

**Provato**
- Prova nuova: `prove/editor/finale/legature-spazio.mjs`. Azioni a caso (`mischiati.mjs`, semi 1-4), coppie (272), serie (102), le prove di pagina, quelle dei moduli, dell'importazione da Dorico e delle legature.
- Falliscono come prima di questo lavoro: 20 casi di `serie.mjs`, 2 di `armature.mjs`, 5 di `base-pagina.mjs`, Export in `chiavi-pagina.mjs`, «Play della selezione» in `glissando.mjs`.
- `mischiati.mjs` accetta fino a 3 unità di differenza nello spazio fra i righi dopo annulla e ripeti: bach può rimettere le note qualche pixel più in là.

**Non provato**
- Il brano grande di Davide, Safari, e il Mac vero. Le prove di pagina e di serie fatte prima delle ultime due correzioni alle legature non sono state rifatte tutte: solo quelle con legature, spazio, trilli, scritte, segni e le azioni a caso.
- Le lineette della griglia passano ancora sopra le note acute con tagli addizionali. Una corona, un respiro o una cesura seguiti da un altro segno sulla stessa nota lasciano un vuoto fra i due.
- La modifica 02 a bach (note sull'altro rigo, ramo `rotfw8`) non è unita qui: vuole un `bach.wasm` nuovo, e qui manca Emscripten.

**Prossimo passo**: il brano grande di Davide nella pagina, poi un primo `.dorico` scritto da noi.

## 2026-12-29 — note sull'altro rigo: modifica 02 a bach (approvata da Davide)

**Fatto**
- `modifiche-bach/02-altro-rigo.patch`: bach ora sa che una nota è disegnata sull'altro rigo. Tagli addizionali calcolati sul rigo di arrivo, gambi e travature non più tirati verso il rigo di partenza, testa rossa. Senza la funzione del ponte bach si comporta come prima.
- `ponte/altrorigo.cpp` (nuovo): dice a bach il rigo di arrivo e affianca seconde, unisoni e incroci (Behind Bars p. 52-57).
- `web/editor/altrorigo.js`: tolte tutte le cancellature e i ridisegni sopra l'immagine.
- Chi ha già `esterni/bach` scaricato deve applicare la patch a mano (`git -C esterni/bach apply ../../modifiche-bach/02-altro-rigo.patch`): `compila.sh` applica le modifiche solo al primo scaricamento.

**Provato** (Chromium): senza note spostate l'immagine è identica a prima a quattro grandezze; tagli e centratura a vzoom 120, 180, 250; clic sulle teste spostate; prove dell'editor (vedi messaggio nel filo).

**Non provato**: Mac, Dorico. Restano come prima: accordo diviso fra i due righi (gambo di bach), articolazioni e corone riferite al rigo di partenza.

## 2026-12-29 (mattina) — brano di prova grande e passaggio fra righi
- Scorrendo, la griglia dell'inserimento ripassava tutta la voce per ogni misura: ora una volta sola (30 passi di rotella su 15 strumenti × 100 battute: da 5 a 3 secondi).
- Unito il ramo con la modifica 02 a bach (note sull'altro rigo), bach ricompilato. Provato in Chromium: prove dell'editor, coppie (272), serie (18 non tornano, come prima di questa unione o meno). Non provato sul Mac.

## 2026-12-29 (mattina) — lo score scorre nel suo riquadro, con due barre

**Fatto** (nessuna modifica al codice di bach, nessun parametro nuovo nelle impostazioni)
- Il riquadro dello score è alto quanto ci sta nello schermo e ha una barra verticale sua (`web/finestra.js`). La barra orizzontale sta sotto il riquadro, sempre in vista; quella disegnata da bach è resa trasparente (`ponte/vista.cpp`, `ponte_vista` e `ponte_vista_vai`).
- Trackpad in obliquo: i due assi si muovono insieme, e la pagina resta ferma (`web/interazione.js`).
- L'avviso dell'editor resta in vista anche quando il riquadro è scorso.

**Provato** (Chromium, `prova-15-strumenti-100-battute.llll`): rotella obliqua, le due barre, clic su una nota dopo aver scorso; prove dell'editor.

**Non provato**: Mac (trackpad vero). Le frecce della tastiera non fanno seguire la vista in verticale, come prima.

## 29 dicembre 2026 — Editor dello score: regole anticollisione e nuovi simboli (ramo `claude/project-thread-zk6rd3`, parte da `claude/project-thread-rotfw8`)
**Fatto** (tutto nella pagina, nessuna modifica a bach)
- `web/editor/disposizione.js`: un solo modulo con le distanze e l'ordine dei segni; dinamiche e forcelle disegnate per catene collegate, ognuna alla sua quota (`segni-dinamici.js`).
- `segni-esterni.js`: accenti ai capi delle legature, trillo, corone e arcate fuori dalle legature. I segni di bach restano nei dati, se ne nasconde solo il disegno.
- `simboli.js`: parole con le dinamiche («sempre p sub.», nel campo Shift D), linea di durata delle tecniche, pedale, arpeggio, numeri di prova, testo cantato (Shift L). Pulsanti «Ped.», «Ped ∧», «Arpeggio», «Tech line», «Rehearsal». Tutto finisce in slot di bach (l'editor crea gli slot «pedal», «arpeggio», «rehearsal», «technique line», «dynamic words» alla prima volta; il testo cantato è lo slot 21) e nel MusicXML.
- Teste «Ornate X» e «Old diamond» nel menu Notehead; glissando ondulato (pulsante «Wavy gliss»).

**Provato** (Linux, Chromium): tutte le prove di `prove/editor/finale/` più la nuova `simboli.mjs`; `mischiati` aveva trovato un errore nel ripeti dopo annulla (spazio fra i righi calcolato con le legature vecchie), corretto in `spazio.js`. `serie.mjs` ha 18 casi su 102 che non tornano, `armature.mjs` 2 e `base-pagina.mjs` 5: falliscono anche sul ramo di partenza (casi scritti con i vecchi tasti).

**Non provato**: Mac, Safari, apertura in Dorico del MusicXML esportato, il brano grande a 15 strumenti, velocità.

**Limiti noti**: le dinamiche stanno sempre sotto (anche per le voci, sotto il testo cantato); una legatura più lunga di un'ottava non va fuori dall'ottava; ordine fra parentesi delle terzine e legature non trattato; l'arpeggio non allarga lo spazio a sinistra delle alterazioni; i nuovi simboli non si importano dai file .dorico; le distanze sono costanti in `disposizione.js`, non ancora nel file delle impostazioni.

**Prossimo passo**: prova di Davide sulla pagina di prova; poi distanze nelle impostazioni e correzioni.

## 29 dicembre 2026 — completamento delle regole, legature come in Dorico (stesso ramo)
**Fatto** (nessuna modifica a bach)
- Dinamiche sopra il rigo per le voci (con testo cantato o con un nome di voce) e per il rigo sotto di uno strumento a due righi; anche nel MusicXML.
- Legatura più lunga del segno di ottava: passa fuori. Più corta: dentro.
- Distanze nel file delle impostazioni (`distances`: dynamicsBelow, dynamicsAbove, accent, trill, fermata, bowing, pedal, rehearsal; `fromStaff` e `gap` in spazi).
- Legature (solo con l'editor acceso): forma misurata in 465 legature dei PDF di Dorico 6 di Davide, dato che l'algoritmo non è pubblicato. Colmo alto 0,4·√L (al più 3,3 spazi), punti di controllo alla stessa altezza e rientrati di 0,16·L (al più 5,5 spazi), spessore 0,25.
- Forcelle, dinamiche e gli altri disegni della pagina si fermano dove comincia la musica quando si scorre.

**Velocità** (brano di prova 15 strumenti × 100 battute, Chromium): contro il punto di partenza, una modifica di dinamica circa 2,9 s invece di 2,4; annulla 1,9 s invece di 1,3; apertura circa 4,5 s invece di 4.

**Non fatto, con il perché**
- Spazio dell'arpeggio a sinistra delle alterazioni: senza toccare bach si può solo con la copia nascosta usata per le chiavi (spazi invisibili nello slot 21), accesa per tutto il brano. Da decidere.
- Legatura corta dentro un gruppo irregolare: la parentesi la disegna bach in un posto fisso, la legatura le passa sopra. Le legature lunghe passano già fuori.

## 29 dicembre 2026 — score grandi più veloci, importazione da Dorico confrontata con i PDF (ramo `claude/project-thread-qwytzm`, unito a `claude/project-thread-zk6rd3` fino a 07d4a5c)
**Fatto, velocità**
- Si disegna solo la striscia di score che si vede, con un margine (`schermo.js`, `riquadro.js`, `finestra.js`, `livello.js`).
- Il lettore delle llll scorre i caratteri una volta sola (`script/llll.js`); le risposte di bach e le letture dei moduli dell'editor si tengono finché il brano non cambia.
- Lo score nascosto delle modifiche non si ricarica se ha già lo stesso brano (`base.js`). Le legature non si rinumerano quando il brano si riconsegna intero.
- Compilazione: `-O2` e `mimalloc` al posto di `-Os` e dell'allocatore di partenza. Nessuna modifica a bach.

**Fatto, importazione**
- Battuta in levare e battute di lunghezza diversa: prima si perdevano e tutte le stanghette seguenti erano spostate. bach vuole misure piene, quindi prendono un metro proprio, detto per nome.
- Senza metro le stanghette stanno solo dove Dorico le ha messe.
- Progetti con più brani (flow): si apre il primo e un menu accanto al messaggio apre gli altri.
- Armature, testo cantato (prima riga, slot 21), pedale, arpeggi. Nomi dei righi di più parole senza virgolette e barre in più.
- Note sull'altro rigo: con la grandezza «Auto» la distanza fra i righi cresceva senza fermarsi e le note finivano all'altezza sbagliata (`altrorigo.js`, `spazio.js`). Armature a inizio rigo: ora dopo il nome dello strumento (`armature.js`).

**Provato**: 58 file di prove dell'editor e dell'importazione, più coppie e serie prima delle modifiche all'importazione; falliscono solo glissando, armature, chiavi-pagina, base-pagina, scorrimento-pagina e 18 casi di serie, gli stessi di prima. Quattro progetti di Dorico aperti in Chromium e confrontati a occhio con le prime pagine del PDF. Esportazione PNG intera con lo score scorso.

**Non provato**: velocità sul Mac di Davide; il confronto con i PDF oltre le prime pagine.

**Prossimo passo**: vedi `note/importazione-dorico.md`.

## 29 dicembre 2026 — Partiture grandi: indagine sulla velocità (ramo `claude/project-thread-oye7ud`)
**Fatto.** Solo indagine, nessun codice cambiato. bach ricalcola già solo le misure toccate; è l'editor che a ogni modifica gli riconsegna tutto il brano. Letto anche il codice di MuseScore 4.5.2 (vista continua) e la guida di Finale. Licenze: MuseScore e bach sono tutti e due GPL 3; del primo conviene prendere l'idea, non il codice.

**Provato.** Brano inventato di 46 righi × 57 misure, in Node e in Chromium: consegna intera circa 400 ms, una misura sostituita con `paste replace` circa 20. 206 modifiche a caso e 6 casi con legature e cambio di metro danno lo stesso risultato, tranne l'etichetta `leveltype`.

**Non provato.** Brano vero, Mac, note sull'altro rigo, chiavi a metà brano, 8va, armature, legature di portamento, due voci sul rigo, acciaccature.

**Prossimo passo.** Vedi `note/partiture-grandi.md`; decide Davide.

### Prova di velocità di due versioni (stesso ramo)
**Fatto.** In una copia separata, senza cambiare il codice del repository: versione 1, l'editor consegna a bach solo le misure cambiate; versione 2, in più ricalcolo locale di bach in annulla e in `overtype` (`score.c`).

**Provato.** Con un brano vero di 46 righi × 57 misure: una nota da circa 2,0 a 1,0 s in tutte e due; scrivere note da 2,1 a 1,35 (versione 1) o 0,97 (versione 2); annulla da 1,3 a 1,2 o 1,1. 27 modifiche a caso per versione con musica e suono uguali alla consegna intera; 29 file di prove dell'editor con gli stessi esiti di prima. L'apertura resta circa 10 s.

**Non provato.** Mac, modifica a bach dentro Max, lettura parziale (B) e apertura (C).

**Prossimo passo.** Decide Davide: vedi `note/partiture-grandi.md`.

### Cinque piste sopra la versione 2, e scorrimento (stesso ramo)
**Fatto.** In una copia separata, senza cambiare il codice del repository: rilettura delle sole misure cambiate, segni della pagina disegnati dopo, modifiche semplici senza score nascosto, ascolto preparato con Play, apertura con meno ricalcoli. Davide ha scelto «per ora niente» sulla scheda delle soluzioni.

**Provato.** Brano vero di 46 righi × 57 misure, in Chromium: apertura da 10,4 a 5,3 s, una modifica da 1,5-2 a 0,5-0,7 s, scorrimento verticale da 4-8 a circa 45 fotogrammi al secondo, obliquo da 4 a 9, orizzontale fermo a 8-9. 54 modifiche a caso con musica e suono uguali; 29 file di prove dell'editor con gli stessi esiti. Una correzione intermedia perdeva slot e marker: trovata dalla prova a caso e tolta.

**Non provato.** Mac, Max, altri brani veri, trascinamento con il mouse.

**Prossimo passo.** Vedi `note/partiture-grandi.md`; decide Davide.

### Scorrimento nuovo e demo con tre versioni (stesso ramo)
**Fatto.** In una copia separata, senza cambiare il codice del repository: scorrere lo score spostando immagini già pronte, con la colonna di nomi e chiavi ferma. Una pagina demo a parte apre le tre versioni (Oggi, Versione 2, Con le 5 piste più lo scorrimento nuovo), con un brano inventato o un progetto Dorico scelto da chi la usa, e ne misura i tempi.

**Provato.** Brano vero di 46 righi × 57 misure, in Chromium: orizzontale da 8 a 40-50 fotogrammi al secondo, verticale da 9 a circa 48, obliquo da 4 a 18-25. Righello, barra, clic e modifica mentre si scorre; 24 modifiche a caso con musica e suono uguali; prove dell'editor con gli stessi esiti di oggi.

**Non provato.** Mac, trackpad vero, Safari; `finale/serie` intera (fermata a 270 s, come oggi).

**Prossimo passo.** Prova di Davide sul Mac; vedi `note/partiture-grandi.md`.

### Demo aggiornata: scorrimento obliquo e modifica di una nota (stesso ramo)
**Fatto.** Sempre nella copia separata: immagini più grandi e preparate in anticipo; la modifica di una nota non ricarica più tutta la copia nascosta quando cambia solo lo spazio fra i righi. Corretti due errori della nuova versione trovati con le prove: musica spostata e note mancanti mentre si scorre.

**Provato.** In Chromium, brano vero: orizzontale 54, verticale 53, obliquo 47 fotogrammi al secondo. 24 modifiche a caso con musica e suono uguali (in alcune cambia di circa 15 px la larghezza di una misura, come già prima); ascolto; 28 file di prove dell'editor con gli stessi esiti di oggi, compresi i tre che non passano già oggi.

**Non provato.** Mac, trackpad vero, Safari; `finale/serie` intera (fermata a 270 s, come oggi).

**Prossimo passo.** Prova di Davide sul Mac.

**Prova di Davide sul Mac (30 dicembre).** Obliquo da 11 a 98 fotogrammi al secondo, nota da 0,78 a 0,14 s, annulla da 0,41 a 0,18 s, blocco peggiore 0,06 s. Prossimo passo: Davide decide se portare la versione nell'editor.

## 2026-12-30 — versione veloce nell'editor, tappa 1 (scelta da Davide)
**Fatto.** L'editor consegna a bach solo le misure cambiate, con un passo di annulla solo (`ponte/misure.cpp`, aggiunte a `ponte.cpp` e `ponte.h`). Due modifiche a bach approvate da Davide, in file separati: `03-overtype-locale.patch` e `04-annulla-locale.patch`; nessun parametro nuovo.

**Provato.** Le quattro modifiche si applicano in fila al bach originale; compilazione WebAssembly; 14 modifiche a caso su un brano vero grande con musica e suono uguali alla consegna intera, anche dopo annulla e ripeti; 8 file di prove dell'editor con gli stessi esiti di prima.

**Non provato.** Compilazione nativa, gli altri file di prove, Mac.

**Prossimo passo.** Tappe 2 e 3 in un altro thread; vedi `note/partiture-grandi.md`.

## 2026-12-30 — versione veloce nell'editor, tappe 2 e 3 (ramo `claude/project-thread-3buyhw`)
**Fatto.** Applicate così com'erano le due differenze pronte: apertura, modifiche e ascolto più veloci (`web/editor/parziale.js` e altro); scorrimento con immagini già pronte (`web/scorri.js`). Nessuna nuova modifica a bach.

**Provato.** Compilazione WebAssembly e nativa, `prove/prova.sh`, `motore.sh` e `gesti.sh` in nativo, `ascolto.sh`, giro, warp, griglia: tutto riuscito. Prove dell'editor con gli stessi esiti di prima, salvo `base-pagina` che ora arriva più avanti (lo scorrimento dopo Cmd Z è corretto). `gesti/pagina.mjs` (8 righe) e `pannelli.mjs` (2) falliscono uguale sulla versione di partenza. Sul brano vero: 24 modifiche a caso con musica e suono uguali (posizioni diverse in 2, come già succedeva), ascolto, scorrimento.

**Non provato.** Mac e trackpad, trascinamento con il mouse, modifiche a bach compilate per Max, `disegno.sh`, `gesti.sh` in WebAssembly, nuove misure di velocità sul brano vero.

**Prossimo passo.** Prova di Davide sul Mac, poi unione con gli altri rami dell'editor; `main` dopo.

## 2026-12-30 — difetti dello scorrimento veloce (ramo `claude/project-thread-3buyhw`)
**Fatto.** Corretti, solo in `web/` e senza toccare bach, i difetti trovati da Davide sul Mac: forcelle a strisce e dinamiche fuori posto dopo uno zoom; musica di un altro punto da fermi, senza segni e senza la linea che unisce i righi; effetto di messa a fuoco; linea fra le tecniche che spariva al margine (ora è tagliata); griglia disegnata prima dell'inizio del sistema; scritta «Cents» che scorreva a pezzi con la musica. Se cambiano i segni della pagina, le immagini pronte si rifanno.

**Provato.** In Chromium, confronto automatico fra immagine in movimento e disegno da fermo, anche dopo due zoom, su un brano inventato di 15 strumenti e su un brano grande: restano differenze di meno di un punto e una striscia di 5 punti al bordo destro. Fotogrammi al secondo sul brano grande, prima / ora: destra 45 / 43, obliquo 44 / 42, verticale 50 / 50, sinistra 44 / 43. Linea fra le tecniche e «Cents» guardate fotogramma per fotogramma. 30 file di prove dell'editor con gli stessi esiti di prima, compresa `finale/serie` intera (18 casi su 102 non tornano, come prima).

**Non provato.** Mac e trackpad, Safari, trascinamento della barra di scorrimento, ascolto dopo queste correzioni.

**Prossimo passo.** Prova di Davide sul Mac.

### Margine bianco e altezza delle tecniche legate (stesso ramo)
**Fatto.** Da fermi la musica arriva al bordo destro come in movimento: bach lascia vuoti gli ultimi punti della sua scatola, quindi dove si scorre la scatola è 7 punti più larga della tela (`web/riquadro.js`). Le tecniche legate tengono la stessa altezza mentre si scorre: si calcola su tutte le note della fila, anche fuori vista, e si ricorda fino alla modifica seguente (`web/editor/tecniche.js`). Nessun cambio a bach.

**Provato.** In Chromium, avanti e indietro su un brano inventato: 14 scritte legate, nessuna cambia altezza (prima 2). Fine del brano con la stanghetta intera. 18 file di prove dell'editor con gli stessi esiti di prima; fotogrammi al secondo 41-49, prima 36-55.

**Non provato.** Mac; una fila più lunga di ciò che si vede con un ostacolo (per esempio una legatura) ancora fuori vista può spostarsi una volta, quando l'ostacolo compare.

### Linea fra tecniche e trilli con note altissime (stesso ramo)
**Fatto.** La linea fra tecniche spariva perché saliva oltre il bordo alto del riquadro, che contava come spazio libero: ora si ferma al bordo (`web/editor/tecniche.js`). La linea ondulata del trillo arrivava fino alla nota dopo, anche oltre la stanghetta: ora si ferma prima della stanghetta (`web/editor/segni-esterni.js`).

**Provato.** In Chromium, trascinando in su con il mouse quattro note fino a molto acute (la linea resta sempre visibile) e scorrendo con i trilli. `fila.mjs`: 14 scritte, nessuna cambia altezza.

**Non provato.** Mac. Con note così alte, mentre si trascina note e trilli escono dal riquadro e tornano al rilascio; se sopra non c'è posto la linea passa sotto i trilli e attraversa la legatura.

### La linea fra tecniche saltava selezionando (stesso ramo)
**Fatto.** Con note altissime la linea cambiava altezza a ogni selezione: la scritta «N Selected Items» in alto a sinistra contava come ostacolo, e senza posto libero la linea tornava in basso. Ora la scritta non conta e, arrivata al bordo, la linea resta lì (`web/editor/tecniche.js`).

**Provato.** In Chromium, tre rettangoli di selezione e i clic fra l'uno e l'altro: sempre la stessa altezza. `fila.mjs` e le prove delle tecniche e dei segni passano.

**Non provato.** Mac. Mentre si trascinano note così alte, le note salgono sopra trilli e linea (bach risistema il rigo solo al rilascio) e i trilli possono sparire per un attimo: non corretto.

### La linea saliva passandoci sopra il rettangolo di selezione (stesso ramo)
**Fatto.** La pagina legge i punti della tela per non coprire altri segni, e il rettangolo di selezione di bach contava come segno. Col pulsante giù su un gesto di bach, linea e scritte delle tecniche tengono l'altezza di prima (`web/editor/tecniche.js`, `web/livello.js` dice se il pulsante è giù).

**Provato.** In Chromium, sei rettangoli partendo da altezze diverse: linea sempre alla stessa altezza (prima saliva). `fila.mjs` e le prove di tecniche e segni passano.

**Non provato.** Mac. Le altre scritte disegnate dalla pagina (non le tecniche) non sono state controllate durante la selezione.
