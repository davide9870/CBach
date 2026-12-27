# Editor in stile Dorico per bach.score: apri i fili in parallelo

Costruiamo l'editor completo per `bach.score` in cbach, in una fase sola. L'indagine è finita: non rifarla. **Si parte solo quando do il via io, in chat.** Fino ad allora i fili possono leggere, ma non scrivono codice. Al via partono insieme i fili da A a F e H; G parte quando A è finito.

Il modello lo scegli tu, filo per filo, in base alla difficoltà: Sonnet per le parti semplici o ripetitive, Opus per quelle difficili. La tabella è il punto di partenza; se un compito si rivela più facile o più difficile, cambia modello senza chiedermelo.

| Filo | Parte | Che cosa aspetta | Modello consigliato |
|---|---|---|---|
| A. Base | al via | niente; il primo commit è la versione minima di `base.js` | Opus |
| B. Inserimento e griglia | al via | `base.js` minimo per annulla e selezione; griglia e clic no | Opus |
| C. Glissandi, teste, articolazioni | al via | `base.js` minimo solo per i comandi; disegno e suono no | Opus |
| D. Popover e testi | al via | `base.js` minimo per confermare; campo e controllo del testo no | Sonnet |
| E. Cambi di chiave | al via | `base.js` completo prima di finire | Opus |
| F. Musica che scorre | al via | `base.js` minimo; il calcolo della riscrittura no | Opus |
| H. Armature a metà brano | al via, con la ricerca | lo score mostrato di E prima di costruire; la ricerca no | Opus |
| G. Unione e prova | quando A è finito | gli altri, man mano che sono pronti | Sonnet, Opus per i conflitti |

## Da leggere (solo questo)
- Ramo `claude/project-thread-s9xa5i`: `prove/editor-dorico/README.md` e, in fondo a `DIARIO.md`, la voce «Indagine: editor in stile Dorico».
- Rapporto: https://claude.ai/artifact/6s3gAVNdDTdfPBr97hwTbm
- Ogni filo legge solo le prove che lo riguardano. Sono prototipi: si riusa l'idea, non si copia il codice così com'è.

## Regole per tutti
1. Si parte dal ramo della alpha v0.0.1, `claude/project-thread-qjqj0e` (PR 3). Ogni filo lavora sul proprio ramo e, quando gli serve la base, unisce lì dentro il ramo di A. **Ogni funzione la provo io prima che entri in `main`**: le prove dei fili non bastano. Quello che non ho provato e approvato resta fuori da `main`.
2. Non si modifica il codice di bach, il ponte o il finto Max. L'editor sta tutto in file nuovi, in `web/editor/`. Solo A può aggiungere a un file esistente le righe che accendono l'editor, e me lo dice. Per ogni altra modifica a un file esistente il filo si ferma e me lo chiede.
3. Tutto passa per messaggi, attributi e slot di bach. Ciò che bach non ha lo disegna la pagina, ma il dato resta in uno slot o in un marker.
4. Un'azione è un solo Cmd+Z. Un errore non cambia nulla e si vede.
5. Interfaccia in inglese, spiegazioni in italiano. Do centrale = C4 nei nomi mostrati. Bravura.
6. L'editor si accende con un comando. Da spento, tasti e aspetto di cbach non cambiano.
7. Gli shortcut si verificano alla fine, tutti insieme, nella prova finale. Intanto ogni filo usa tasti provvisori, scritti in un elenco solo all'inizio del proprio file, e non spende token in ricerche sui conflitti.
8. Esclusi: ritornelli, durata forzata, pitch before duration, lock durations, editor grafici.
9. Ogni filo scrive solo nei propri file e nella propria voce di `DIARIO.md`: fatto, provato, non provato, prossimo passo.
10. Token: fili brevi, un compito solo, niente ricerche già fatte. Se un filo supera il limite indicato, si ferma e mi scrive.

## Accordo fra i fili (così possono partire insieme)
`web/editor/base.js` offre queste funzioni. Il filo A pubblica subito, come primo commit, una versione minima con questi nomi; gli altri la usano da lì e non la modificano.
- `azione(messaggi)`: esegue tutto come un solo passo di annulla, oppure niente. Risponde `{ ok, errore }`.
- `controlla(messaggio)`: il secondo filtro, prima di quello che evita gli errori gravi.
- `musica()`: voci, misure e accordi con posizione, durata, altezze a nome e slot.
- `scelta()`: gli accordi scelti, con voce, misura e posizione.
- `punto()` e `mettiPunto(...)`: la posizione del cursore di inserimento.
- `gruppo(rapporto)`, per esempio `gruppo('5:4')`: la scrive B in `inserimento.js`, la usa D.
- `cambiaMetro(misura, metro)`: la scrive F in `scorrimento.js`, la usa D.
- `cambiaChiave(punto, chiave)`: la scrive E in `chiavi.js`, la usa D.
- `cambiaArmatura(misura, armatura)`: la scrive H in `armature.js`, la usa D.
- `aggiungiTasto(tasto, funzione)` e `aggiungiDisegno(funzione)`: tasti e disegno sopra lo score.

## I fili

**A. Base** (`base.js`, limite 30 milioni di token in totale, cache compresa)
Annulla, filtro, lettura della musica, selezione, accensione dell'editor.
- Per le azioni composte e per chiavi, armature e `numparts`: si preparano su uno score nascosto e si consegnano con un solo messaggio `score …`. Attenzione: `droplastundo` dopo un messaggio che non ha creato un passo cancella un'azione mia.
- Da verificare subito: selezione e scorrimento restano dopo la consegna?
- Prove: `copia.mjs`, `annulla-casi.mjs`, `filtro-prova.mjs`.

**B. Inserimento e griglia** (`inserimento.js`, limite 45 milioni)
Griglia da 1/4 a 1/32 e gruppi irregolari, clic agganciato, durate con i numeri, accordi, pause, punto, legatura di valore, Alt + ← → di un'unità, forbici.
- Numeri e lettere cambiano significato solo in modalità di inserimento.
- Gruppi irregolari come in Dorico: 3, 5, 6, 7, 9 e rapporti scritti a mano (`5:4`, `7:4`), con valori misti, pause e un gruppo dentro l'altro. Si scrivono con `overtype` e durate come `1/20` o `1/28`; la griglia segue il gruppo. Per un gruppo dentro l'altro serve `autoparserhythm 0`, altrimenti bach lo spezza sul quarto: verificare gli effetti sul resto del brano.
- Pulsante dei gruppi irregolari come in Dorico, con l'elenco 2:3, 3:2, 4:3, 5:4, 6:4, 7:8 e x:y. Premendo un rapporto il gruppo nasce subito sulla nota scelta, e **la figura di quella nota è l'unità**: con un ottavo scelto, 5:4 fa cinque ottavi nel tempo di quattro. In inserimento, senza una nota scelta, l'unità è la durata attiva.
  - Le note coperte dal gruppo entrano nel gruppo in ordine, con slot e articolazioni; il posto che resta diventa pausa. Se non ci stanno o il gruppo esce dalla misura, avvisa e non cambia nulla (provato in `gruppo-da-nota.mjs`, solo in 4/4).
  - Limiti di grafia di bach, con durate comunque esatte: 2:3 e 4:3 diventano figure puntate senza numero, 7:8 diventa 7:4 con figure doppie. 6:4 di ottavi si divide in due terzine, salvo `autoparserhythm 0`. In 6:4 una nota lunga può dividersi in due note legate.
- Il resto di una nota lunga dopo un inserimento diventa pausa. Oltre l'ultima misura si aggiunge una misura.
- Prove: `note.mjs`, `posizioni.mjs`, `gesti.mjs`, `irregolari.mjs`, `gruppo-da-nota.mjs`, `pagina-prova.js`.

**C. Glissandi, teste e articolazioni** (`glissando.js`, `segni.js`, limite 30 milioni)
- La linea è sempre dritta fra la nota di partenza e quella di arrivo, e si ferma poco prima dell'arrivo.
- Le note in mezzo hanno la testa nascosta (slot 23 `none`), non sono legate e la loro altezza si ricalcola per stare sulla linea, senza alterazioni. Il gambo arriva alla linea.
- Nell'ascolto le note nascoste sono ignorate: un suono solo fino alla fine della nota di arrivo, che continua se da lì parte un altro glissando. L'anticipo è regolabile (60 ms nella prova).
- Il punto di valore delle note nascoste segue il gambo: gambo in su, punto sopra la linea; gambo in giù, punto sotto. Sta nello spazio libero più vicino e non tocca la linea. bach non lo sposta da solo: lo copre e lo ridisegna la pagina (provato in `glissando-linea.mjs`).
- La linea non tocca tagli addizionali e alterazioni; i tagli delle note nascoste non si vedono.
- Se sposto una nota o cambia la spaziatura, tutto si ricalcola.
- Teste delle note con lo slot 23. Articolazioni con lo slot 22, più stress, respiro e cesura con `articulationinfo`.
- Prove: `glissando-linea.mjs`, `gliss-suono.mjs`, `glissando.mjs`.

**D. Popover e testi** (`popover.js`, limite 35 milioni, adatto a Sonnet)
Campo sul punto: Invio conferma, Esc annulla, l'errore si vede. Shift+M metri, T tempo, D dinamiche, O ornamenti, H corone e respiri, P tecniche, B stanghette e battute, un campo per i gruppi irregolari (`5:4`, con la funzione di B), C chiave e K armatura, per tutto il brano o dal punto scelto (con le funzioni di E e H; finché non sono pronte, solo per tutto il brano).
- Tecniche nello slot 24. «Lento» e «rit.» sono marker nascosti, disegnati dalla pagina.
- Metri: il popover chiama la funzione di F per far scorrere la musica. Finché F non è pronto, se il metro taglierebbe note avvisa e non cambia nulla.
- Prove: `gesti.mjs`, `errori.mjs`, `testo-tempo.mjs`.

**E. Cambi di chiave a metà brano** (`chiavi.js`, limite 50 milioni)
Lo score mostrato ha le note spostate sul rigo; la musica vera si ricava da lì ed è quella che si suona, si salva per Max e si esporta. I cambi sono marker. Soluzioni già provate:
- alterazioni saltate: il trascinamento lo fa la pagina, contando i semitoni sulla nota vera;
- nomi sbagliati: legenda di bach spenta, nome vero scritto dalla pagina; anche nell'inspector serve un'indicazione nostra, ancora da fare;
- inizio rigo: la pagina disegna sopra la chiave del momento;
- poco spazio: testo invisibile nello slot 21 sulla nota prima, con `lyricsaffectspacing 2` e `lyricsalignment 1`. Va con una voce sola; con due voci e note fitte non basta, e non deve toccare un testo cantato vero.
Da provare: copia e incolla, più voci, glissandi dopo un cambio di chiave (con C). Pubblica presto lo score mostrato, perché serve a H.
Prove: `chiavi-pagina.mjs`, `chiavi-mostrate.js`.

**F. Musica che scorre** (`scorrimento.js`, limite 50 milioni)
Modo inserimento (I) e cambio di metro con tutte le voci allineate. Gli spostamenti che spezzano terzine e altri gruppi irregolari non sono permessi.
Prova: `scorrimento.mjs`.

**H. Armature a metà brano** (`armature.js`, limite 45 milioni)
bach ha una sola armatura per voce, per tutto il brano. Finora è provato solo il disegno: un secondo score con altra `keys`, mostrato dalla misura del cambio. Il filo lavora in due tempi.

*Prima la ricerca* (al massimo 15 milioni): per ogni problema prova una o due soluzioni, scegli e annota nel diario che cosa riesce e che cosa no. Le idee qui sotto non sono ancora provate.
- Più cambi: evitare uno score per ogni armatura. Idea: lo score mostrato di E senza armatura, con l'armatura disegnata dalla pagina.
- Alterazioni davanti alle note: devono seguire l'armatura del momento, comprese le alterazioni già scritte nella misura e i bequadri. Idea: calcolarle nella pagina e vedere se bach permette di nasconderle o forzarle nota per nota; altrimenti coprirle e ridisegnarle.
- Spazio per l'armatura nuova, fino a sette segni più i bequadri di quella vecchia. Idea: il testo invisibile delle chiavi, ricordando che con due voci e note fitte non basta.
- Inizio rigo dopo lo scorrimento: chiave e armatura del momento, anche quando l'armatura è più larga di quella iniziale.
- Cambio di chiave e di armatura nello stesso punto, e armature diverse fra le voci.
- Grafia: una nota nuova o trascinata prende il nome giusto per l'armatura (Fa diesis o Sol bemolle), senza cambiare le note già scritte.
- Annulla, copia e incolla, ascolto, salvataggio per Max e MusicXML con l'armatura alla misura giusta.

*Poi la costruzione*, sullo score mostrato di E. Il dato sta in un marker, come per le chiavi. Se un problema non ha una soluzione buona, il filo si ferma e mi porta le alternative con un'immagine.
Prove: `chiavi-pagina.mjs`, `chiavi-mostrate.js`, `disegni.mjs`.

## Unione
**G. Unione e prova finale** (limite 15 milioni): unisce sul proprio ramo prima A, poi gli altri man mano che sono pronti. Poi prepara:
1. un artifact di prova con tutte le funzioni unite;
2. un elenco breve per il mio Mac: per ogni funzione, che cosa fare e che cosa deve succedere;
3. la verifica degli shortcut, tutti insieme: conflitti fra editor, bach, app Claude e browser, tastiera italiana, Alt + frecce, e la proposta dei tasti definitivi.

Io provo e rispondo funzione per funzione. Ciò che non va torna al suo filo e lo riprovo. Si unisce a `main` solo ciò che ho provato e approvato, e solo dopo il mio sì.

## Come aggiornarmi
Un messaggio solo quando un filo finisce o ha bisogno di una mia scelta. I limiti dei fili fanno 300 milioni di token in totale, cache compresa; la stima è circa 230.
