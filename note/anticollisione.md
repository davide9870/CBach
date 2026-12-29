# Note: regole anticollisione e simboli nuovi (editor)

## Stato
- Ramo `claude/project-thread-zk6rd3` (contiene `claude/project-thread-qwytzm` fino a 2e39b8f: correzioni di velocità).
- Pagina «cbach editor test» aggiornata da questo ramo il 2026-12-29.
- In attesa: la prova a mano di Davide. Niente unione a main prima della sua prova.

## Decisioni e perché
- Un solo modulo dispone i segni, senza modificare bach; dinamiche e forcelle le disegna la pagina.
- Legature: forma misurata in 465 legature dei PDF di Dorico (l'algoritmo non è pubblicato). Vale solo a editor acceso.
- Il testo cantato allarga lo spazio solo se la voce ha dinamiche (altrimenti l'annulla lasciava uno spazio diverso).
- Distanze regolabili nel file delle impostazioni, chiave `distances`.

## File
- `web/editor/disposizione.js` distanze e profilo; `segni-dinamici.js`, `segni-esterni.js`, `simboli.js`, `spazio.js`.
- `web/legature.js`: forma delle legature (`DORICO`).
- Prove: `prove/editor/finale/{spazio,collisioni,legature-ottave,legature-spazio,simboli,forcelle,scritte}.mjs`.

## Problemi aperti
- Spazio per l'arpeggio a sinistra delle alterazioni: senza modificare bach servirebbe il trucco del testo invisibile. Chiedere se serve.
- Legatura corta dentro una terzina passa sopra la parentesi (bach la disegna a posto fisso).
- I simboli nuovi non si importano dai file .dorico.
- Dopo l'annulla lo spazio fra i righi può non tornare identico (non fa parte dell'annulla di bach).
- Falliscono anche sulla versione di partenza e204fcc: serie.mjs 18, armature 2, base-pagina 5, chiavi-pagina 1, glissando 1 (suono), scorrimento-pagina 5.
- Segnalati dall'altro lavoro, da controllare: legature con due voci su un rigo a volte sotto nella prima voce; lineetta isolata sopra il rigo dove una voce ha una pausa.
- Non provati: Mac, Safari, Dorico con il file esportato.

## Prossimo passo
- Correggere ciò che Davide trova nella prova; poi i due difetti segnalati.
