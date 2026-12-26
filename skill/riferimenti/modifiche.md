# Che cosa è diverso da bach in Max

- **Tasti e mouse**: elenco in `shortcut.md`, sezioni 1 e 7. In breve: Ctrl 2 … 9 al posto di Cmd 2 … 9 e Ctrl T al posto di Cmd T dove il browser li trattiene; la Z tenuta premuta al posto di Option con il mouse; S per le legature.
- **Pagina**: tastiera, rotella e due dita vanno al riquadro sotto il puntatore, senza cliccare; font Bravura (November for bach a scelta); il do centrale si chiama C4 nei nomi mostrati, i dati restano come in bach.
- **Griglia e snap**: sopra il roll, «Grid», il tempo (♩ =), la figura e «Snap». Usano la griglia di bach; lo snap vale per i marker, per le note spostate e per i marker del warp.
- **Warp** (solo roll): pulsante «Warp markers» o W. Doppio clic nella striscia aggiunge un marker; trascinarlo sposta solo il marker; Ctrl e trascina applica il warp alle note; Maiusc aggancia attacchi, fine delle note e breakpoint; Backspace toglie il marker scelto; clic destro apre il menu.
- **Messaggi**: alcuni si comportano diversamente per non chiudere il programma: `differenze.md`.
- **Funzioni aggiunte**: legature di portamento; quantizzazione Find tempo (anche fra marker «new tempo»), Given tempo e Pulses, che non è `bach.quantize`.
- **Codice di bach**: una sola modifica, `../modifiche-bach/01-atomiche.patch`, serve alla compilazione e non cambia il comportamento.

## Finestra di inspector e console (alpha v0.0.1)

- Cmd I (Ctrl I fuori dal Mac) mostra o nasconde l'inspector, anche senza nulla di scelto. In bach apre l'inspector di ciò che è scelto.
- Cmd Shift M mostra o nasconde la console.
- I numeri dell'inspector si trascinano: su aumenta, giù diminuisce; trascinando dalla parte dei decimali cambiano i decimali; con Shift il passo è più fine.

