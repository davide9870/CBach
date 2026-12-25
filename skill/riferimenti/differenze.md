# Dove il comportamento è diverso da bach in Max

Il codice di bach è l'originale, ma un filtro (`ponte/difese.cpp`, `ponte/filtro.cpp`) controlla messaggi e attributi prima che gli arrivino. Interviene solo dove bach 0.8.3 chiude o blocca il programma, o rovina il contenuto.

**Quando dirlo.** Non elencare queste differenze di tua iniziativa. Dinne una, in una frase, quando la persona la incontra: vede uno di questi avvisi, chiede perché il risultato non è come in Max, oppure sta per usare in Max un messaggio che qui passa solo grazie al filtro.

**Che cosa è certo.** Gli errori sono stati provati fuori da Max, con lo stesso codice. Dentro Max non sono stati provati: di' che lì *possono* succedere, non che succedono. In Max il filtro non c'è: conviene salvare la patch prima di provare quei messaggi.

## Messaggi che qui si fermano

L'avviso compare nella console e il contenuto non cambia.

| Messaggio | Avviso | Che cosa fare |
|---|---|---|
| `exportpwgl` | `not available: bach 0.8.3 crashes with this message` | Non c'è un modo da fuori. Proporre MusicXML o llll |
| `exportlilypond`, `exportlilypondpdf` | `the last tempo of voice 1 is an accelerando or rallentando that leads nowhere` | Aggiungere un tempo d'arrivo dopo l'accelerando o il rallentando, o togliere l'interpolazione |
| `exportxml` con una voce senza misure | `voice 2 has no measures` | Aggiungere misure a quella voce o toglierla. bach scriverebbe il file, ma poi non saprebbe rileggerlo |
| `exportxml` con un accordo di durata zero | `… has a chord without a duration` | Dare una durata all'accordo |
| `exportmidi` | `there are no measures to export`, `no valid voices to export` | Per un gruppo di voci si scrive `[voices [1 3]]`; la forma `[voices [[1 3]]]` della documentazione di bach non va |
| `tail = …` con una formula, su una sola nota di un accordo | `a formula works only on whole chords` | Usare un numero, o `duration = …` |
| `interp timesig` | `a voice has no measures` | Aggiungere misure alla voce vuota |
| `overtype` | `voice 1 has no measure 5`, `there is no voice 5` | Creare prima la misura o la voce |
| Qualunque messaggio con una parentesi in più o in meno | `unbalanced brackets` | Correggere le parentesi |
| `1/0`, anche in una formula | `division by zero` | Correggere la formula |
| `restore_preset` | `this message is only for Max presets` | È un messaggio interno di Max |
| Slot o articolazioni con un numero che non esiste | `use a slot number from 1 to 30`, `no articulation number …` | Usare il numero giusto o il nome |

## Limiti sui numeri

Oltre questi valori bach si blocca o finisce la memoria, e il messaggio si ferma con un avviso.

- 250 voci (`numvoices`); 1000 misure alla volta; 256 tempi in una misura; durate fino a 1000 interi.
- `sample` fino a 100000, `split` fino a 1000.
- Un tempo non più lento di 0.001 semiminime al minuto.
- Roll, secondo ingresso: al massimo 100 onset senza parentesi. bach fa una voce per ogni numero; per una voce sola si scrive `[ 0 500 1000 ]`.

## Messaggi che qui passano in un altro modo

Il risultato è quello che ci si aspetta da bach, tranne dove è scritto.

- `symduration … @adaptts 1`: qui vale sempre `@adaptscope 0`, cioè si adattano solo le misure degli accordi scelti e non quelle delle altre voci. Un avviso lo dice.
- `tail = 1000` su una sola nota: diventa `tail 1000`.
- `sel measures` e poi `symduration`: cambia gli accordi di quelle misure.
- `cut slot` senza la finestra dello slot aperta; Cmd X su una dinamica: fanno copia e poi cancellano.
- `onseteqthresh` sotto 0.0001 diventa 0.0001; `@maxdecimals` fuori da 1–100 va al limite più vicino. Un avviso lo dice.
- Mentre suona, il suono si ferma prima di `insertvoice`, `deletevoice` e di un cambio del numero di voci; nello score anche prima di `undo`, `redo` e `playmeasures`.
- Prima di `deletevoice`, nello score, la selezione si svuota.
- La finestra dello slot si chiude se la sua nota o pausa sparisce.
- `showtimesignatures 2` si disegna come 1 finché una voce è senza misure.
- Score nuovo con `showloop 1` e poi `play`: il loop di partenza dura zero. In bach gira all'infinito, qui no.

## Che cosa il filtro non copre

- Errori causati da mouse e tastiera (tranne Cmd X su una dinamica) e dal contenuto di un file aperto con `read`. Se il programma si chiude così, chiedi il file o i gesti fatti: è un caso nuovo.
- `loop` e `goto` con un nome al posto di un numero, nello score: qui funzionano. In Max potrebbero bloccare il programma, quindi lì è meglio usare i numeri.
