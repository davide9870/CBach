# Note: completare l'editor rispetto a Dorico (indagine)

## Stato
- Solo indagine, 29 dicembre 2026: nessun codice cambiato. Confronto fra il ramo `claude/project-thread-zk6rd3` e il manuale di Dorico Pro.
- Documento con tabelle, costi e scelte di Davide: https://claude.ai/artifact/YDHZo8cy2kzkqtMbBmkxB5

## Richiesta del 30 dicembre: Setup, pannelli, Cmd+8 (solo ciò che serve)
- Costi in milioni di token, prima versione: Setup ridotto 64-118, pannelli laterali di Write 39-71, pannello inferiore 21-39; totale 124-228, almeno il doppio con le correzioni.
- Setup: righi da mostrare (attributo `hidevoices` di bach), viste salvate, finestra Setup, player con più strumenti, più flow nel documento. Dopo: più flow visibili insieme.
- Idea di Davide: interruttore per player che nasconde i tratti vuoti e mostra i suoi strumenti su un rigo solo (20-36). Al cambio si scrive solo il nome del nuovo strumento, sulla sua prima nota (deciso da Davide). Chiesti da Davide: scritte nascondibili, nome dello strumento attivo a sinistra, cambi dentro la battuta (sovrapposizione provata), nome del flow all'inizio. Più flow insieme: proposta, uno sotto l'altro. Provato con `voicespacing` a -42: due righi con la stessa chiave si sovrappongono, le voci restano separate. Da risolvere: pause dei soli tratti vuoti, chiavi diverse, clic, secondo rigo aperto solo nei tratti in cui suonano insieme (deciso da Davide). Specifiche complete: file del progetto `editor-dorico/setup/specifiche-setup.txt`.
- `hidevoices` provato in bach.score con tre righi: lo spazio si chiude, la musica resta nel testo e nel MusicXML. Non provati ascolto e segni della pagina.
- Pannelli: quasi tutti i segni ci sono già nei popover; mancano i pulsanti, ffz, rffz, mfz, z del tremolo, catalogo delle tecniche, linee libere.
- Pannello inferiore: solo Properties e Keyboard. Fuori ritornelli, tonalità, Key Editor, Mixer, Drum Pads.

## Conclusioni della prima indagine
- I segni ci sono quasi tutti; mancano soprattutto i comandi per correggere note già scritte.
- Tappa 1 (correggere le note): allungare e accorciare di un passo di griglia, gradi e semitoni con Option e frecce, nome enarmonico (bach ha `respell`), abbreviazioni dei campi, Shift+I, filtri, copia fra righi e voci, incollare a metà battuta.
- Tappa 2 (segni e ascolto): rit. e accel. che cambiano la velocità, trillo con intervallo, armonici, 15mb e unstressed, glissando oltre le pause.
- Tappa 3 (lavori grandi): Insert mode su tutti i righi, cue, tastiera MIDI, esplosione e riduzione con trasformazioni.
- Limiti di bach: legature di valore fra voci, travature oltre la stanghetta, metro a metà battuta.

## Problemi aperti
- La velocità con molti strumenti viene prima: vedi le note sulle partiture grandi (ramo `claude/project-thread-oye7ud`).
- Da verificare se la pagina può ricevere il MIDI nell'app Claude.

## Prossimo passo
- Scelte di Davide nel documento, poi un thread per i righi da mostrare e la finestra Setup, dalla versione veloce (ramo `claude/project-thread-3buyhw`).
