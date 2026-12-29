# Importazione da Dorico

## Stato attuale
- Ramo `claude/project-thread-qwytzm`. Si importano note, gruppi, dinamiche, tecniche, testi, 8va, chiavi, metri, battute in levare, armature, testo cantato, pedale, arpeggi, più flow (menu).
- Ciò che non si porta è elencato per nome nel messaggio di apertura.

## Decisioni
- Impaginazione, spostamenti a mano di Engrave, suoni e mixer: non previsti (Davide).
- Battuta in levare con un metro proprio: bach riempie sempre la misura fino al suo metro.
- Flow: uno per volta, perché ognuno può avere strumenti diversi.
- Niente brani, nomi di brani, file Dorico o PDF nel repository: le prove usano musica inventata.

## File
- `web/dorico/lettore.js` (ZIP e albero), `parametri.js` (un evento di Dorico = una voce), `modello.js`, `importa.js` (scrive lo score).
- `prove/dorico/casi.mjs` prove con brani inventati; `prove/editor/pagina.mjs` apre la pagina vera.

## Problemi aperti, dal confronto con i PDF
1. Dinamica su una pausa: va alla nota seguente. Con due righi potrebbe andare alla nota dell'altro rigo nello stesso punto.
2. Due dinamiche nello stesso punto; parole scritte prima e dopo una dinamica (lo slot «dynamic words» c'è, non si importa).
3. Linea di durata delle tecniche (lo slot «technique line» c'è, non si importa); numeri di prova.
4. Chiave di violino con l'ottava sotto (tenore): si vede come violino semplice.
5. Lineetta di taglio isolata sopra il rigo dove una voce ha una pausa.
6. Legature: con due voci sul rigo Dorico le mette dalla parte dei gambi.
7. Pedale: qui si disegna con la linea, Dorico in quel brano usa l'asterisco.
8. Linee fra due note (HorizontalLine), travature a mano, teste particolari, divisi, pedali dell'arpa, note piccole (Event Custom Scale).
9. Il formato vecchio (`score.xml`) non si apre.

## Velocità
- Brano di 46 righi e 57 battute, Chromium senza scheda grafica: ogni modifica costa ancora una riconsegna del brano a bach (circa mezzo secondo) più i ridisegni.

## Prossimo passo
- I punti 1-3, poi confronto con i PDF oltre la prima pagina. Solo dopo, l'esportazione in `.dorico`.
