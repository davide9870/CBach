# Registro degli aggiornamenti di cbach

Si aggiorna a ogni cambiamento che arriva a chi usa la skill o la pagina. La versione più nuova sta in alto.

## alpha v0.0.1 — 26 dicembre 2026

Prima versione numerata.

**Che cosa c'è**
- `bach.roll` e `bach.score` originali (bach 0.8.3) in una pagina e da riga di comando.
- Note con mouse e tastiera, ascolto, inspector, console dei messaggi, riferimento di messaggi e attributi.
- Legature di portamento, warp e griglia con snap sul roll.
- Quantizzazione dal roll allo score: Find tempo (predefinita), Given tempo, Pulses, marker «new tempo».
- Apertura e salvataggio di llll; esportazione in MusicXML, MIDI e PNG; salvataggio automatico nella pagina.

**Cambiato in questa versione**
- La skill spiega come mettere più roll e score dentro un'interfaccia, in un artifact o in un'applicazione: una pagina e un motore, ogni modulo nel suo riquadro.
- Senza interfaccia non si vedono i tasti «Inspector» e «Console» nemmeno nelle pagine di altri programmi.
- Cmd I mostra o nasconde l'inspector, anche senza selezione; Cmd Shift M mostra o nasconde la console.
- I numeri dell'inspector si cambiano trascinando su o giù; dalla parte dei decimali cambiano i decimali (Shift: passo ancora più fine).
- «Added by cbach» è una categoria degli attributi; nascondere tasti e menu lascia aperto l'inspector.
- Di partenza roll e score si vedono da soli, con la sola scelta del suono; il resto si mostra a richiesta (`cbach.interface 1`).
- I moduli si possono eliminare (con conferma) e rinominare; regola dei nomi: minuscole, cifre e trattini.
- L'altezza di ogni riquadro segue i righi; si può fissare.
- Nome, altezza, legature, griglia e snap stanno nell'inspector, in una sezione segnata come aggiunta di cbach.
- Messaggi `cbach.…` per tutti i parametri aggiunti, da console, da Claude e da altri programmi (`cbach.invia`).
- Tasto ✕ per chiudere la finestra di inspector e console.
- Più roll e score nella stessa pagina, con un motore solo: «+ Roll», «+ Score», «Hide», «Delete», e l'elenco dei nascosti. Ognuno si salva col suo nome.
- Comando per gli altri programmi (`cbach.js`): `creaCbach`, poi `crea(tipo, elemento, nome)` e `mostra(nome, sì/no)`.
- Le pagine create prima di questa versione non sono compatibili per chi le integra: la struttura della pagina è cambiata.
- Una sola finestra a destra, come in Max, per inspector e console: si passa dall'uno all'altra con i tasti «Inspector» e «Console», che premuti di nuovo la chiudono. Cmd I apre l'inspector.
- La console è una sola per roll e score, e ogni riga dice da dove viene. Con la console chiusa, un errore mette un punto sul tasto «Console».
- L'inspector e il campo dei messaggi sono quelli del roll o score cliccato per ultimo, o scelto con «Roll» e «Score».
- Claude può mandare messaggi anche durante l'ascolto: la pagina ferma il playback, li esegue e lo scrive nella risposta.
- La skill dice che roll e score si usano solo con messaggi e attributi di bach: il codice non si modifica senza richiesta espressa.
