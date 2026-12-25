# Esiti delle prove di mouse e tastiera (Filo 2B)

Le righe seguono `doc/SHORTCUT.md`. I cambiamenti ai tasti sono riportati lì, su richiesta di Davide.

- **Nativo e WASM**: la prova esegue il gesto sul codice vero di bach e controlla i dati, o il testo sullo schermo per menu, slot e inspector. Si rifà con `bash prove/gesti.sh nativo` e `bash prove/gesti.sh wasm`.
- **Pagina**: 33 prove con mouse e tastiera simulati in Chromium su Linux, `node prove/gesti/pagina.mjs`.
- **A mano, sul Mac**: Davide ha provato i tasti della sezione 1 nell'app Claude (24 dicembre 2026). Il resto non è provato a mano, né confrontato con Max.

## 1. Conflitti con il browser

La colonna «simulato» viene da Chromium su Linux, con eventi simulati: i tasti che il browser tiene per sé si vedono solo a mano. Da provare con `prove/gesti/conflitti.html`. I tre Ctrl Alt sono una riserva, non ancora collegata: servono solo se Cmd F, G o D non arrivano.

**Dentro un artifact di Claude** (24 dicembre 2026): roll e score girano con il vero bach in una copia locale del visore degli artifact, in Chromium su Linux. Tutte le combinazioni delle sezioni 1–5, 109 per il roll e 109 per lo score, arrivano a bach con il tasto e i modificatori giusti; nessuna combinazione con Cmd passa al browser. I tasti sono simulati: non dicono che cosa trattengono il Mac, Chrome o l'app Claude prima della pagina.

- Cmd T e Cmd Shift T: Chrome li tiene per sé (lo dice il codice di Chromium). Valgono Ctrl T e Ctrl Shift T.
- Cmd 2 … Cmd 9 non arrivano nell'app Claude (prova di Davide). Al loro posto Ctrl 2 … Ctrl 9 nello score (scelta di Davide), liberi in bach; gli originali restano dove arrivano. Cmd Alt 2 … 9 arrivano e non cambiano.
- Option con il mouse, nell'app Claude: seleziona un'area da commentare e non arriva a bach (prova di Davide). Sostituto unico, scelto da Davide: la Z tenuta premuta. Davide l'ha provata nell'app Claude: funziona. In Chromium dà lo stesso risultato di Option in dieci gesti (roll e score) e con 27 tasti per oggetto; Cmd Z e Cmd Shift Z restano annulla e ripeti. Senza sostituto: Alt Z e Alt Shift Z. Non provati uno per uno: scorrere, duplicare un marker, la chiave, il cursore di ascolto e gli slot, che passano dalla stessa traduzione.
- Alt +: negli artifact il browser non dice quale tastiera è in uso. Corretto in `web/interazione.js`; da provare su una tastiera vera.

**Firefox su Mac** (a mano, Davide, 25 dicembre 2026): arrivano 61 voci su 63; non arrivano Cmd T (vale Ctrl T) e Ctrl clic. Ctrl clic: Firefox non manda `pointerdown` (errore 1504210 di Mozilla); corretto in `web/interazione.js`; riprovato da Davide: arriva. La colonna «Browser su Mac» resta per Chrome e Safari.

| Tasto | Pagina, simulato | Browser su Mac | App Claude |
|---|---|---|---|
| Cmd T | arriva a bach | da provare | arriva |
| Ctrl T | arriva a bach | da provare | arriva |
| Cmd Shift T | arriva a bach | da provare | arriva |
| Ctrl Shift T | arriva a bach | da provare | arriva |
| Cmd 2 | arriva a bach | da provare | **non arriva** |
| Cmd 3 | arriva a bach | da provare | **non arriva** |
| Cmd 4 | arriva a bach | da provare | **non arriva** |
| Cmd 5 | arriva a bach | da provare | **non arriva** |
| Cmd 6 | arriva a bach | da provare | **non arriva** |
| Cmd 7 | arriva a bach | da provare | **non arriva** |
| Cmd 8 | arriva a bach | da provare | **non arriva** |
| Cmd 9 | arriva a bach | da provare | **non arriva** |
| Ctrl 2, sostituto di Cmd 2 | arriva a bach | da provare | arriva |
| Ctrl 3, sostituto di Cmd 3 | arriva a bach | da provare | arriva |
| Ctrl 4, sostituto di Cmd 4 | arriva a bach | da provare | arriva |
| Ctrl 5, sostituto di Cmd 5 | arriva a bach | da provare | arriva |
| Ctrl 6, sostituto di Cmd 6 | arriva a bach | da provare | arriva |
| Ctrl 7, sostituto di Cmd 7 | arriva a bach | da provare | arriva |
| Ctrl 8, sostituto di Cmd 8 | arriva a bach | da provare | arriva |
| Ctrl 9, sostituto di Cmd 9 | arriva a bach | da provare | arriva |
| Cmd Alt 2 | non provato | da provare | arriva |
| Cmd Alt 3 | arriva a bach | da provare | arriva |
| Cmd Alt 4 | non provato | da provare | arriva |
| Cmd Alt 5 | non provato | da provare | arriva |
| Cmd Alt 6 | non provato | da provare | arriva |
| Cmd Alt 7 | non provato | da provare | arriva |
| Cmd Alt 8 | non provato | da provare | arriva |
| Cmd Alt 9 | non provato | da provare | arriva |
| Cmd R | arriva a bach | da provare | arriva |
| Cmd Shift R | arriva a bach | da provare | arriva |
| Cmd P | arriva a bach | da provare | arriva |
| Cmd L | arriva a bach | da provare | arriva |
| Cmd Shift L | arriva a bach | da provare | arriva |
| Cmd F | arriva a bach | da provare | arriva |
| Cmd G | arriva a bach | da provare | arriva |
| Cmd Y | arriva a bach | da provare | arriva |
| Cmd D | arriva a bach | da provare | arriva |
| Cmd J | arriva a bach | da provare | arriva |
| Cmd Shift J | arriva a bach | da provare | arriva |
| Cmd Shift H | arriva a bach | da provare | arriva |
| Cmd Shift G | arriva a bach | da provare | arriva |
| Cmd Shift F | arriva a bach | da provare | arriva |
| Cmd Shift D | arriva a bach | da provare | arriva |
| Cmd Shift Y | arriva a bach | da provare | arriva |
| Cmd Alt Shift I | arriva a bach | da provare | arriva |
| Cmd ← | arriva a bach | da provare | arriva |
| Cmd → | arriva a bach | da provare | arriva |
| Ctrl clic | arriva a bach | da provare | arriva |
| Ctrl Alt F | non provato | da provare | arriva |
| Ctrl Alt G | non provato | da provare | arriva |
| Ctrl Alt D | non provato | da provare | arriva |
| Altri tasti che il Mac o il browser possono usare | non provato | da provare | arriva |
| Cmd ↑ | non provato | da provare | arriva |
| Cmd ↓ | non provato | da provare | arriva |
| Ctrl Shift ↑ | non provato | da provare | arriva |
| Ctrl Shift ↓ | non provato | da provare | arriva |
| Alt Ctrl ← | non provato | da provare | arriva |
| Alt Ctrl → | non provato | da provare | arriva |
| Cmd I | arriva a bach | da provare | arriva |
| Cmd U | non provato | da provare | arriva |
| Cmd Alt V | non provato | da provare | arriva |
| Cmd Shift C | non provato | da provare | arriva |
| Cmd Shift X | non provato | da provare | arriva |
| Cmd Shift V | non provato | da provare | arriva |

## 2. Tasti comuni

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| Backspace: elimina la selezione | Roll | riuscita | riuscita |
| Backspace su una coda: toglie il glissando | Roll | riuscita | riuscita |
| Su e giù: altezza di un passo | Roll | riuscita | riuscita |
| Shift su e giù: altezza di un'ottava | Roll | riuscita | riuscita |
| Ctrl Shift su e giù: altezza senza cambiare voce | Roll | riuscita | riuscita |
| Ctrl A … Ctrl G: trasforma in La, Si, Do, Re, Mi, Fa, Sol | Roll | riuscita | riuscita |
| Cmd R: riscrivi le alterazioni | Roll | riuscita | riuscita |
| Cmd Shift R: altezze alla griglia di toni | Roll | riuscita | riuscita |
| Cmd L con selezione: blocca o sblocca | Roll | riuscita | riuscita |
| Cmd Z, Cmd Shift Z: annulla, ripeti | Roll | riuscita | riuscita |
| Cmd C, Cmd V: copia, incolla | Roll | riuscita | riuscita |
| Cmd X: taglia | Roll | riuscita | riuscita |
| Cmd Shift C: copia tutti gli slot della nota | Roll | riuscita | riuscita |
| Cmd A: seleziona tutto | Roll | riuscita | riuscita |
| Cmd frecce: seleziona l'elemento vicino | Roll | riuscita | riuscita |
| Cmd I: inspector | Roll | riuscita | riuscita |
| Esc su un punto del glissando: curva iniziale | Roll | riuscita | riuscita |
| Spazio: suona o ferma | Roll | riuscita | riuscita |
| Shift Spazio: suona la selezione; durante l'ascolto, pausa | Roll | riuscita | riuscita |
| Invio: cursore all'inizio, o all'inizio del loop | Roll | riuscita | riuscita |
| V: invia la selezione fuori dal tempo | Roll | riuscita | riuscita |
| Shift Alt V: invia tutto il contenuto | Roll | riuscita | riuscita |
| Cmd P: mostra il cursore | Roll | riuscita | riuscita |
| Cmd J: solo | Roll | riuscita | riuscita |
| Cmd U: mute | Roll | riuscita | riuscita |
| Cmd L senza selezione: mostra il loop | Roll | riuscita | riuscita |
| Cmd Shift L senza selezione: attiva il loop | Roll | riuscita | riuscita |
| 1 … 9, 0: apri lo slot da 1 a 10 | Roll | riuscita | riuscita |
| D, L, A, H, T: apri dinamiche, testo, articolazioni, testa, annotazione | Roll | riuscita | riuscita |
| D, L, A, H, T con più note selezionate: non aprono nulla | Roll | riuscita | riuscita |
| Shift Tab: slot successivo | Roll | riuscita | riuscita |
| Shift Alt Tab: slot precedente | Roll | riuscita | riuscita |
| Esc: chiudi lo slot | Roll | riuscita | riuscita |
| Cmd I con uno slot aperto: inspector dello slot | Roll | riuscita | riuscita |
| Cmd Shift L con selezione: scrivi il testo; Tab, Shift Tab; Esc | Roll | riuscita | riuscita |
| - a fine sillaba: trattino fino alla sillaba dopo | Roll | riuscita | riuscita |
| Cmd Shift D: scrivi le dinamiche | Roll | riuscita | riuscita |
| Su e giù su una dinamica: più forte, più piano | Roll | riuscita | riuscita |
| Cmd X su una dinamica, senza finestra di slot | Roll | riuscita | riuscita |
| Alt S: staccato | Roll | riuscita | riuscita |
| Alt Shift S: staccatissimo | Roll | riuscita | riuscita |
| Alt A: accent | Roll | riuscita | riuscita |
| Alt P: portato | Roll | riuscita | riuscita |
| Alt Z: accentstaccato | Roll | riuscita | riuscita |
| Alt Shift Z: accentportato | Roll | riuscita | riuscita |
| Alt W: portatostaccato | Roll | riuscita | riuscita |
| Alt F: fermata | Roll | riuscita | riuscita |
| Alt J: martellato | Roll | riuscita | riuscita |
| Alt Shift J: martellatostaccato | Roll | riuscita | riuscita |
| Alt T: trill | Roll | riuscita | riuscita |
| Alt G: gruppetto | Roll | riuscita | riuscita |
| Alt M: uppermordent | Roll | riuscita | riuscita |
| Alt Shift M: lowermordent | Roll | riuscita | riuscita |
| Alt N: doublemordent | Roll | riuscita | riuscita |
| Alt H: harmonic | Roll | riuscita | riuscita |
| Alt B: bowingup | Roll | riuscita | riuscita |
| Alt Shift B: bowingdown | Roll | riuscita | riuscita |
| Alt R: tremolo3 | Roll | riuscita | riuscita |
| Alt Shift R: tremolo2 | Roll | riuscita | riuscita |
| Alt Ctrl Shift R: tremolo1 | Roll | riuscita | riuscita |
| Alt +: lhpizz | Roll | riuscita | riuscita |
| Alt Backspace: togli le articolazioni | Roll | riuscita | riuscita |
| Backspace: elimina la selezione | Score | riuscita | riuscita |
| Backspace su una coda: toglie il glissando | Score | riuscita | riuscita |
| Su e giù: altezza di un passo | Score | riuscita | riuscita |
| Shift su e giù: altezza di un'ottava | Score | riuscita | riuscita |
| Ctrl Shift su e giù: altezza senza cambiare voce | Score | riuscita | riuscita |
| Ctrl A … Ctrl G: trasforma in La, Si, Do, Re, Mi, Fa, Sol | Score | riuscita | riuscita |
| Cmd R: riscrivi le alterazioni | Score | riuscita | riuscita |
| Cmd Shift R: altezze alla griglia di toni | Score | riuscita | riuscita |
| Cmd L con selezione: blocca o sblocca | Score | riuscita | riuscita |
| Cmd Z, Cmd Shift Z: annulla, ripeti | Score | riuscita | riuscita |
| Cmd C, Cmd V: copia, incolla sulle misure selezionate | Score | riuscita | riuscita |
| Cmd X: taglia | Score | riuscita | riuscita |
| Cmd X su una dinamica, senza finestra di slot | Score | riuscita | riuscita |
| Cmd Shift C: copia tutti gli slot della nota | Score | riuscita | riuscita |
| Cmd A: seleziona tutto | Score | riuscita | riuscita |
| Cmd frecce: seleziona l'elemento vicino | Score | riuscita | riuscita |
| Cmd su e giù: seleziona nella voce vicina | Score | riuscita | riuscita |
| Cmd I: inspector | Score | riuscita | riuscita |
| Esc su un punto del glissando: curva iniziale | Score | riuscita | riuscita |
| Spazio: suona o ferma | Score | riuscita | riuscita |
| Shift Spazio: suona la selezione; durante l'ascolto, pausa | Score | riuscita | riuscita |
| Invio: cursore all'inizio | Score | riuscita | riuscita |
| V: invia la selezione fuori dal tempo | Score | riuscita | riuscita |
| Shift Alt V: invia tutto il contenuto | Score | riuscita | riuscita |
| Cmd P: mostra il cursore | Score | riuscita | riuscita |
| Cmd J: solo | Score | riuscita | riuscita |
| Cmd U: mute | Score | riuscita | riuscita |
| Cmd L senza selezione: mostra il loop | Score | riuscita | riuscita |
| Cmd Shift L senza selezione: attiva il loop | Score | riuscita | riuscita |
| 1 … 9, 0: apri lo slot da 1 a 10 | Score | riuscita | riuscita |
| D, L, A, H, T: apri dinamiche, testo, articolazioni, testa, annotazione | Score | riuscita | riuscita |
| Shift Tab, Shift Alt Tab: slot successivo e precedente | Score | riuscita | riuscita |
| Esc: chiudi lo slot | Score | riuscita | riuscita |
| Cmd Shift L con selezione: scrivi il testo; Tab, Shift Tab; Esc | Score | riuscita | riuscita |
| Cmd Shift D: scrivi le dinamiche | Score | riuscita | riuscita |
| Su e giù su una dinamica: più forte, più piano | Score | riuscita | riuscita |

## 3. Solo roll

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| Sinistra e destra: sposta l'onset | Roll | riuscita | riuscita |
| Sinistra e destra su una coda: cambia la durata | Roll | riuscita | riuscita |
| Shift sinistra e destra: più veloce | Roll | riuscita | riuscita |
| Alt sinistra e destra: durata, con i punti in proporzione | Roll | riuscita | riuscita |
| Alt Ctrl sinistra e destra: durata, con i punti fermi | Roll | riuscita | riuscita |
| Shift Backspace: elimina e chiudi il vuoto | Roll | riuscita | riuscita |
| Cmd G: raggruppa o separa | Roll | riuscita | riuscita |
| Cmd Y: allinea gli onset | Roll | riuscita | riuscita |
| Cmd F: distribuisci nel tempo | Roll | riuscita | riuscita |
| Cmd V: incolla alla posizione del mouse | Roll | riuscita | riuscita |
| Cmd Shift V: incolla sul posto | Roll | riuscita | riuscita |
| Cmd Alt V: sostituisci la selezione | Roll | riuscita | riuscita |
| Alt V: invia l'accordo intero | Roll | riuscita | riuscita |
| Shift V: invia l'accordo intero | Roll | riuscita | riuscita |

## 4. Solo score

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| Cmd 2 … Cmd 9: dividi in 2 … 9 parti | Score | riuscita | riuscita |
| Cmd Alt 2 … 9: dividi ogni accordo singolarmente | Score | riuscita | riuscita |
| Cmd Shift Y: unisci gli accordi | Score | riuscita | riuscita |
| Cmd T: legatura di valore | Score | riuscita | riuscita |
| Cmd D: duplica le misure selezionate | Score | riuscita | riuscita |
| Shift Backspace: elimina le misure | Score | riuscita | riuscita |
| Cmd Shift L con misure selezionate: blocca le stanghette | Score | riuscita | riuscita |
| Cmd Shift J: togli tutti i livelli. Tab: ricalcola le travature | Score | riuscita | riuscita |
| Cmd Shift G, F, H: aggiungi un livello ritmico, fissalo, togli il più esterno | Score | riuscita | riuscita |
| Cmd Shift T: blocca l'albero ritmico | Score | riuscita | riuscita |
| Shift V: invia l'accordo intero | Score | riuscita | riuscita |
| Shift Backspace su una stanghetta: larghezza iniziale | Score | riuscita | riuscita |
| Cmd Alt Shift I su un tempo: accelerando o rallentando | Score | riuscita | riuscita |

## 5. Inserimento lineare

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| Ctrl clic sul rigo: entra; Esc: esci | Roll | riuscita | riuscita |
| A … G: inserisci la nota, o cambiala | Roll | riuscita | riuscita |
| 1 … 9: durata, in multipli del passo | Roll | riuscita | riuscita |
| 9: nel roll non inserisce nulla | Roll | riuscita | riuscita |
| Sinistra, destra: sposta il cursore | Roll | riuscita | riuscita |
| Alt sinistra, destra: sposta di 1 ms | Roll | riuscita | riuscita |
| Su, giù: altezza del cursore; Shift: ottava | Roll | riuscita | riuscita |
| Cmd sinistra, destra: per accordi | Roll | riuscita | riuscita |
| Cmd su, giù: per voci | Roll | riuscita | riuscita |
| N: aggiungi una nota all'accordo | Roll | riuscita | riuscita |
| + e -: altezza su o giù | Roll | riuscita | riuscita |
| Backspace: elimina l'accordo; Shift Backspace: la nota | Roll | riuscita | riuscita |
| 1 … 8: valori da 1/64 a breve | Score | riuscita | riuscita |
| .: punto | Score | riuscita | riuscita |
| A … G: inserisci o cambia la nota | Score | riuscita | riuscita |
| N: aggiungi una nota all'accordo | Score | riuscita | riuscita |
| + e -: altezza su o giù | Score | riuscita | riuscita |
| R: pausa | Score | riuscita | riuscita |
| T: legatura di valore | Score | riuscita | riuscita |
| X: acciaccatura | Score | riuscita | riuscita |
| Alt 3, 5, 6, 7, 9: gruppo irregolare | Score | riuscita | riuscita |
| Sinistra, destra: accordo precedente, successivo | Score | riuscita | riuscita |
| Cmd sinistra, destra: fra le misure | Score | riuscita | riuscita |
| Su, giù; Shift: ottava | Score | riuscita | riuscita |
| Backspace: elimina l'accordo; Shift Backspace: la nota | Score | riuscita | riuscita |
| Esc: esci | Score | riuscita | riuscita |
| Shift Backspace: elimina la nota all'altezza del cursore | Score | riuscita | riuscita |

## 6. Mouse

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| Cmd clic sul vuoto: aggiungi una nota | Roll | riuscita | riuscita |
| Cmd clic su una nota: elimina | Roll | riuscita | riuscita |
| Trascina la testa: onset e altezza | Roll | riuscita | riuscita |
| Shift trascina la testa: uno solo dei due | Roll | riuscita | riuscita |
| Alt trascina la testa: copia in un nuovo accordo | Roll | riuscita | riuscita |
| Alt Shift trascina la testa: copia nello stesso accordo | Roll | riuscita | riuscita |
| Trascina la coda: durata e glissando | Roll | riuscita | riuscita |
| Ctrl trascina la testa: velocity | Roll | riuscita | riuscita |
| Alt clic sulla linea di durata: nuovo punto | Roll | riuscita | riuscita |
| Ctrl trascina la linea di durata: curva | Roll | riuscita | riuscita |
| Cmd clic su un punto: elimina | Roll | riuscita | riuscita |
| Shift Alt clic: nuovo marker | Roll | riuscita | riuscita |
| Alt trascina un marker: duplica | Roll | riuscita | riuscita |
| Ctrl trascina sul vuoto: loop | Roll | riuscita | riuscita |
| Cmd rotella: zoom | Roll | riuscita | riuscita |
| Cmd Alt trascina: zoom sulla zona. Con Shift: riduci | Roll | riuscita | riuscita |
| Ctrl Alt trascina: scorri | Roll | riuscita | riuscita |
| Clic destro: menu su una nota, sul vuoto, sulla chiave | Roll | riuscita | riuscita |
| Clic destro e poi nessuna scelta: non cambia nulla | Roll | riuscita | riuscita |
| Clic e riquadro di selezione | Roll | riuscita | riuscita |
| Doppio clic su un testo: si scrive | Roll | riuscita | riuscita |
| Cmd clic sul vuoto: aggiungi una misura | Score | riuscita | riuscita |
| Cmd clic su una pausa: trasforma in nota | Score | riuscita | riuscita |
| Cmd clic su una nota: elimina | Score | riuscita | riuscita |
| Trascina la testa: altezza | Score | riuscita | riuscita |
| Alt trascina la testa: copia nello stesso accordo | Score | riuscita | riuscita |
| Trascina la coda: glissando | Score | riuscita | riuscita |
| Ctrl trascina la testa: velocity | Score | riuscita | riuscita |
| Alt clic sulla linea di durata: nuovo punto | Score | riuscita | riuscita |
| Ctrl trascina la linea di durata: curva | Score | riuscita | riuscita |
| Shift Alt clic: nuovo marker, fuori dai righi | Score | riuscita | riuscita |
| Alt trascina un marker: duplica | Score | riuscita | riuscita |
| Ctrl trascina sul vuoto: loop | Score | riuscita | riuscita |
| Cmd Alt clic sul rigo: nuovo tempo | Score | riuscita | riuscita |
| Ctrl trascina un tempo: cambia il valore | Score | riuscita | riuscita |
| Shift trascina la stanghetta: larghezza della misura | Score | riuscita | riuscita |
| Cmd rotella: zoom | Score | riuscita | riuscita |
| Cmd Alt trascina: zoom sulla zona | Score | riuscita | riuscita |
| Ctrl Alt trascina: scorri | Score | riuscita | riuscita |
| Clic destro: menu su nota, misura, vuoto, chiave | Score | riuscita | riuscita |

## Slot, testo e inspector: prove in più

| Prova | Oggetto | Nativo | WASM |
|---|---|---|---|
| slot function: clic aggiunge un punto, si trascina, Cmd clic lo elimina |  | riuscita | riuscita |
| slot function: Backspace elimina i punti selezionati |  | riuscita | riuscita |
| slot function: Ctrl trascina un segmento, curva |  | riuscita | riuscita |
| slot intlist: si trascina la barra |  | riuscita | riuscita |
| slot text: doppio clic, si scrive, Esc conferma |  | riuscita | riuscita |
| clic fuori dalla finestra: si chiude |  | riuscita | riuscita |
| inspector di un accordo: nome, onset, mute, frecce |  | riuscita | riuscita |
| inspector di una nota: altezza e velocity |  | riuscita | riuscita |
| inspector di uno slot |  | riuscita | riuscita |

## Dove il codice di bach e la documentazione non coincidono

Vale sempre il codice; bach non è stato cambiato. Le righe segnate con ◆ toccano `doc/SHORTCUT.md`.

- ◆ Ctrl Shift ↑ ↓: la documentazione dice «senza cambiare voce», il codice fa il contrario. La voce può cambiare solo con Ctrl Shift.
- ◆ Roll, invia l'accordo intero: è Shift V, come nello score. Alt V invia solo la selezione.
- ◆ Roll, Shift Alt V: invia solo la selezione. Nello score invia tutto.
- ◆ Tab con Alt o Shift nello score: nella prova stesso risultato. Da vedere in Max.
- ◆ Roll, inserimento lineare: il numero 9 non inserisce nulla.
- Roll, Shift Backspace su una nota sola di un accordo: la nota che resta prende durata 0.
- Score, menu della nota: «Delete Selection» e «Ripple Delete Selection» si vedono ma non fanno nulla.
- Cmd X con una dinamica selezionata e nessuna finestra di slot aperta: bach si chiude. Lo evita `ponte/filtro.cpp`, e il taglio riesce.
