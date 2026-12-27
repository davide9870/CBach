# Prove per l'editor in stile Dorico (solo indagine)

Non è l'editor e non cambia cbach. Le prove usano il motore già compilato della alpha v0.0.1.

    CBACH=/percorso/della/skill/cbach USCITA=/tmp/out node note.mjs

| File | Che cosa prova |
|---|---|
| `note.mjs` | `overtype`, `slice`, figure, breve, durate forzate, nomi delle alterazioni |
| `scorrimento.mjs` | modo inserimento e cambio di metro con la musica che scorre |
| `posizioni.mjs` | da ritmo a pixel, selezione, inserimento lineare di bach |
| `annulla.mjs`, `annulla-casi.mjs` | più messaggi in un solo annulla, e quando va male |
| `errori.mjs` | che cosa fa bach con valori sbagliati |
| `musicxml.mjs` | che cosa finisce nel MusicXML, che cosa resta riaprendo |
| `copia.mjs` | azione preparata su una copia nascosta: un solo annulla anche per chiavi e armature |
| `chiave-sopra.mjs` | chiave e armatura diverse da una misura in poi, con due score e la stessa llll (`/tmp/chiave1.png`) |
| `chiavi-copia.mjs` | molti cambi di chiave, anche a metà misura, con un solo score in più (`/tmp/chiavi2.png`) |
| `chiavi-pagina.mjs`, `chiavi-mostrate.js` | cambi di chiave nella pagina vera: trascinamento, annulla, ascolto registrato, scorrimento, MusicXML; usa `prove/ascolto` del ramo della alpha (`PR3=…`) |
| `glissando.mjs` | glissando nativo, note legate riunite da bach, teste delle note (`/tmp/gliss.png`) |
| `irregolari.mjs` | gruppi di 5, 6, 7, 9, valori misti, annidati, MusicXML (`/tmp/irregolari.png`) |
| `gruppo-da-nota.mjs` | pulsante x:y: il gruppo nasce sulla nota scelta, la sua figura è l'unità (`/tmp/gruppo.png`) |
| `glissando-linea.mjs` | linea dritta, note nascoste ricalcolate, punto e tagli addizionali senza collisioni (`/tmp/glinea.png`) |
| `gliss-suono.mjs` | teste nascoste, linea della pagina e un suono solo, misurato; usa `prove/ascolto` del ramo della alpha (`PR3=…`) |
| `testo-tempo.mjs` | «Lento» e «rit.» come marker nascosti, disegnati dalla pagina |
| `filtro-prova.mjs` | secondo filtro: ferma i valori che bach accetta in silenzio |
| `disegni.mjs`, `gesti.mjs` | immagini, griglia, clic, Alt frecce, popover (Playwright, tasti simulati) |

`banco.mjs` e `immagini.mjs` sono gli attrezzi comuni; `pagina-prova.js` è il minimo per provare nella pagina.

`PROMPT-EDITOR.md` è il testo con cui aprire i fili dell'editor.
