# Sintesi della conversazione del 24 dicembre 2026

## Da dove si parte
La skill attuale `bach-notazione` imita bach con codice riscritto da zero. Copre solo una parte delle funzioni, soprattutto nello score, e le legature funzionano male. Si è deciso di ripartire dal codice originale di bach. La skill attuale resta in uso finché la nuova non la sostituisce.

## La scelta tecnica
bach chiede a Max ogni cosa: disegnare, misurare il tempo, creare attributi. Invece di riscrivere bach si costruisce un «finto Max» che risponde al suo posto.

**Verificato**
- 67 file su 69 si compilano fuori da Max, roll e score compresi, sia su Linux sia in WebAssembly.
- Le funzioni di Max da ricostruire sono 271.
- È bastata una modifica a bach: due righe tolte per il compilatore.
- Bravura è già prevista nel codice, con misure in parte da completare.
- bach non supporta le legature di portamento.

**Non verificato:** nulla è stato ancora eseguito. La difficoltà maggiore sono classi e attributi di Max, nel Filo 1.

## Decisioni prese
| Tema | Decisione |
|---|---|
| Ordine | Prima la skill, poi la traccia roll per Reaper |
| Codice di bach | Intatto, salvo necessità; funzioni nuove da fuori |
| Oggetti | Roll e score, separati |
| Shortcut | Quelli di bach; si cambiano solo in caso di conflitto |
| Conflitti quasi certi | Cmd T e Cmd Shift T, nello score: diventano Ctrl T e Ctrl Shift T |
| Interfaccia | In inglese |
| Pannello | Selection, Roll o Score, Reference |
| Messaggi | Riga «Message to roll» sotto la notazione |
| Pulsanti tolti | Legatura e Slot |
| Rimandati | Quantizzazione |
| Esclusi | Prompt sulla selezione, confronto fra versioni |
| Dopo il prototipo | Warp e legature |

## Come funzioneranno warp e legature
**Warp:** solo nel roll, con marker messi a mano. Quando un marker si muove, ogni tempo torna all'originale e passa nella nuova mappa. Gli slot relativi seguono, quelli in millisecondi restano fissi.

**Legature:** si creano con S e si salvano in uno slot sulle note iniziale e finale. Nel suono, un modificatore fuori dal roll allunga ogni nota legata fino alla successiva più 20 ms, se il vuoto è al massimo 100 ms. Il roll non cambia e gli inviluppi si sentono come sono disegnati. L'idea del prolungamento è di Davide e sostituisce la prima proposta, una sola voce continua.

## Proposte di Claude da confermare provando
- 20 ms di sovrapposizione e 100 ms di vuoto massimo.
- Warp: se un marker cade dentro una nota non si aggiungono punti, quindi il glissando segue il warp in modo approssimato.
- Ctrl al posto di Cmd per gli shortcut in conflitto.
- Con il piano Pro, un filo alla volta: i fili paralleli consumano più in fretta.

## Impegno e licenza
È un progetto impegnativo. Conviene impegnarsi per i Fili 0 e 1 e poi decidere: se il motore non regge, si torna a migliorare la skill attuale.

bach è GPLv3. L'uso personale non comporta obblighi; chi distribuisce un programma che contiene il suo codice deve rilasciarlo con i sorgenti, sotto la stessa licenza.
