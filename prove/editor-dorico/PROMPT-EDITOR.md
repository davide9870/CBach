# Editor in stile Dorico per bach.score: apri i fili in parallelo

Costruiamo la prima alpha dell'editor per `bach.score` in cbach. L'indagine è finita: non rifarla. Apri i fili qui sotto **anche insieme**, senza aspettare che uno finisca per far partire l'altro, tranne dove è scritto.

## Da leggere (solo questo)
- Ramo `claude/project-thread-s9xa5i`: `prove/editor-dorico/README.md` e, in fondo a `DIARIO.md`, la voce «Indagine: editor in stile Dorico».
- Rapporto: https://claude.ai/artifact/6s3gAVNdDTdfPBr97hwTbm
- Ogni filo legge solo le prove che lo riguardano. Sono prototipi: si riusa l'idea, non si copia il codice così com'è.

## Regole per tutti
1. Si parte dal ramo della alpha v0.0.1, `claude/project-thread-qjqj0e` (PR 3). Un ramo per filo. Niente unioni a `main` senza il mio sì.
2. Non si modifica il codice di bach, il ponte o il finto Max. L'editor sta tutto in file nuovi, in `web/editor/`. Se serve toccare un file esistente, il filo si ferma e me lo chiede.
3. Tutto passa per messaggi, attributi e slot di bach. Ciò che bach non ha lo disegna la pagina, ma il dato resta in uno slot o in un marker.
4. Un'azione è un solo Cmd+Z. Un errore non cambia nulla e si vede.
5. Interfaccia in inglese, spiegazioni in italiano. Do centrale = C4 nei nomi mostrati. Bravura.
6. L'editor si accende con un comando. Da spento, tasti e aspetto di cbach non cambiano.
7. Esclusi: ritornelli, durata forzata, pitch before duration, lock durations, editor grafici.
8. Ogni filo scrive solo nei propri file e nella propria voce di `DIARIO.md`: fatto, provato, non provato, prossimo passo.
9. Token: fili brevi, un compito solo, niente ricerche già fatte. Per le parti semplici usa Sonnet, per A ed E usa Opus. Se un filo supera il limite indicato, si ferma e mi scrive.

## Accordo fra i fili (così possono partire insieme)
`web/editor/base.js` offre queste funzioni. Il filo A pubblica subito, come primo commit, una versione minima con questi nomi; gli altri la usano da lì e non la modificano.
- `azione(messaggi)`: esegue tutto come un solo passo di annulla, oppure niente. Risponde `{ ok, errore }`.
- `controlla(messaggio)`: il secondo filtro, prima di quello che evita gli errori gravi.
- `musica()`: voci, misure e accordi con posizione, durata, altezze a nome e slot.
- `scelta()`: gli accordi scelti, con voce, misura e posizione.
- `punto()` e `mettiPunto(...)`: la posizione del cursore di inserimento.
- `aggiungiTasto(tasto, funzione)` e `aggiungiDisegno(funzione)`: tasti e disegno sopra lo score.

## Fase 1: quattro fili insieme

**A. Base** (`base.js`, limite 30 milioni di token in totale, cache compresa)
Annulla, filtro, lettura della musica, selezione, accensione dell'editor.
- Per le azioni composte e per chiavi, armature e `numparts`: si preparano su uno score nascosto e si consegnano con un solo messaggio `score …`. Attenzione: `droplastundo` dopo un messaggio che non ha creato un passo cancella un'azione mia.
- Da verificare subito: selezione e scorrimento restano dopo la consegna?
- Prove: `copia.mjs`, `annulla-casi.mjs`, `filtro-prova.mjs`.

**B. Inserimento e griglia** (`inserimento.js`, limite 45 milioni)
Griglia da 1/4 a 1/32 e terzine, clic agganciato, durate con i numeri, accordi, pause, punto, legatura di valore, Alt + ← → di un'unità, forbici.
- Numeri e lettere cambiano significato solo in modalità di inserimento.
- Il resto di una nota lunga dopo un inserimento diventa pausa. Oltre l'ultima misura si aggiunge una misura.
- Prove: `note.mjs`, `posizioni.mjs`, `gesti.mjs`, `pagina-prova.js`.

**C. Glissandi, teste e articolazioni** (`glissando.js`, `segni.js`, limite 30 milioni)
- La linea è sempre dritta fra la nota di partenza e quella di arrivo, e si ferma poco prima dell'arrivo.
- Le note in mezzo hanno la testa nascosta (slot 23 `none`), non sono legate e la loro altezza si ricalcola per stare sulla linea, senza alterazioni. Il gambo arriva alla linea.
- Nell'ascolto le note nascoste sono ignorate: un suono solo fino alla fine della nota di arrivo, che continua se da lì parte un altro glissando. L'anticipo è regolabile (60 ms nella prova).
- Il punto di valore si sposta se tocca la linea. La linea non tocca tagli addizionali e alterazioni; i tagli delle note nascoste non si vedono.
- Se sposto una nota o cambia la spaziatura, tutto si ricalcola.
- Teste delle note con lo slot 23. Articolazioni con lo slot 22, più stress, respiro e cesura con `articulationinfo`.
- Prove: `glissando-linea.mjs`, `gliss-suono.mjs`, `glissando.mjs`.

**D. Popover e testi** (`popover.js`, limite 35 milioni, adatto a Sonnet)
Campo sul punto: Invio conferma, Esc annulla, l'errore si vede. Shift+M metri, T tempo, D dinamiche, O ornamenti, H corone e respiri, P tecniche, B stanghette e battute, C chiave e K armatura per tutto il brano.
- Tecniche nello slot 24. «Lento» e «rit.» sono marker nascosti, disegnati dalla pagina.
- In questa fase un metro nuovo non fa scorrere la musica: se taglierebbe note, avvisa e non cambia nulla.
- Prove: `gesti.mjs`, `errori.mjs`, `testo-tempo.mjs`.

## Fase 2: partono quando A ha finito, anche mentre B, C e D lavorano

**E. Cambi di chiave a metà brano** (`chiavi.js`, limite 50 milioni)
Lo score mostrato ha le note spostate sul rigo; la musica vera si ricava da lì ed è quella che si suona, si salva per Max e si esporta. I cambi sono marker. Soluzioni già provate:
- alterazioni saltate: il trascinamento lo fa la pagina, contando i semitoni sulla nota vera;
- nomi sbagliati: legenda di bach spenta, nome vero scritto dalla pagina; anche nell'inspector serve un'indicazione nostra, ancora da fare;
- inizio rigo: la pagina disegna sopra la chiave del momento;
- poco spazio: testo invisibile nello slot 21 sulla nota prima, con `lyricsaffectspacing 2` e `lyricsalignment 1`. Va con una voce sola; con due voci e note fitte non basta, e non deve toccare un testo cantato vero.
Da provare: copia e incolla, più voci, glissandi dopo un cambio di chiave (con C). Le armature a metà brano restano fuori.
Prove: `chiavi-pagina.mjs`, `chiavi-mostrate.js`.

**F. Musica che scorre** (`scorrimento.js`, limite 50 milioni)
Modo inserimento (I) e cambio di metro con tutte le voci allineate. Gli spostamenti che spezzano le terzine non sono permessi.
Prova: `scorrimento.mjs`.

## Unione
**G. Unione e prova finale** (limite 15 milioni): unisce prima A, poi gli altri man mano che sono pronti, su un ramo `editor-alpha`. Prepara un artifact di prova e un elenco breve di cose da provare sul mio Mac (tastiera italiana, Alt + frecce, MusicXML in Dorico). A `main` si unisce solo dopo il mio sì.

## Come aggiornarmi
Un messaggio solo quando un filo finisce o ha bisogno di una mia scelta. Se vuoi risparmiare, apri solo la fase 1 e chiedimi prima della fase 2.
