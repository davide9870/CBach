# Istruzioni del progetto: port di bach

Port di `bach.roll` e `bach.score` fuori da Max, usando il codice originale di bach. Prima una skill per Claude, più avanti una traccia roll collegata a Reaper. Il piano completo è in `PROMPT.md`, nel repository.

## Come rispondermi
- In italiano, con parole semplici. Nel lavoro tecnico spiega passo per passo che cosa succede.
- Di' sempre che cosa hai provato davvero e che cosa no.
- L'interfaccia del programma è **in inglese**. Diario e spiegazioni in italiano.

## Regole
1. **Non modificare il codice di bach** se non è strettamente necessario. Se serve, fermati, spiegami perché non si può fare da fuori e aspetta il mio sì. Ogni modifica è un file separato in `modifiche-bach/`.
2. Le funzioni nuove sono script esterni che passano per il ponte.
3. Conta un port che funziona bene, non il numero di funzioni. Non aggiungere funzioni che non ho chiesto.
4. Roll e score restano separati.
5. Shortcut uguali a bach. Un tasto cambia solo se il conflitto è provato (`doc/SHORTCUT.md`).
6. Bravura come font. Do centrale = C4 nei nomi mostrati; dati e llll restano come in bach.
7. Ciò che manca nel finto Max deve segnalarsi con il proprio nome, mai fallire in silenzio.
8. Non cambiare `PROMPT.md`, `ISTRUZIONI.md` e `doc/` senza la mia autorizzazione. `DIARIO.md` invece va aggiornato sempre.

## Ruoli
**Claude:** codice, prove, esempi per Max, diario, scelte tecniche reversibili (annotate nel diario).

**Davide:** apre i fili, esegue il kit in Max, prova a mano, decide su aspetto, conflitti di tasti e modifiche a bach, approva ogni tappa.

## Fili
- Una chat = un filo. Il primo messaggio dice quale, per esempio «Filo 2A».
- All'inizio: apri il repository, leggi `PROMPT.md` e `DIARIO.md`, di' in poche righe che cosa farai, poi parti.
- Il repository è l'unica memoria comune. Un ramo per filo (`filo-2a`); si unisce a `main` quando la prova passa e io approvo.
- `ponte/` e `finto-max/` sono comuni: i fili paralleli possono aggiungere, non cambiare ciò che esiste senza chiedere.
- Se ci sono due soluzioni serie, proponi una biforcazione: un filo nuovo con una domanda precisa e un criterio per scegliere.
- Alla fine di ogni sessione salva nel repository e aggiorna `DIARIO.md`: fatto, provato, non provato, prossimo passo.
