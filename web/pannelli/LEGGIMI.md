# Pannelli

Il pannello a destra (Selection, Roll o Score, Reference) e la riga dei messaggi. Moduli ES senza librerie.

```js
import { creaPannelli } from './pannelli/pannelli.js';   // e pannelli/pannelli.css nella pagina
const p = creaPannelli({ motore, oggetto, tipo: 'roll', riferimento, lato, sotto });
```

- `motore`: quello di `web/motore.js`. I pannelli usano solo `crea`, `distruggi`, `messaggi`, `attributi`, `leggi`, `cambia`, `invia`, `disattivato`, `avanza` e `su`.
- `riferimento`: il contenuto di `riferimento.json`, che `compila/web.sh` ricava da bach.
- `lato`, `sotto`: due elementi vuoti, con un'altezza data dalla pagina.

Restituisce:
- `selezione`: elemento nella scheda Selection, per l'inspector originale di bach (Filo 2B). Finché è vuoto dice di cliccare una nota; ci si aggiunge con `append`.
- `apri(scheda, nome)`: scheda `'selection'`, `'object'` o `'reference'`; `nome` apre un attributo o una voce.
- `distruggi()`: toglie tutto. Va chiamato prima di distruggere l'oggetto di bach.

| File | Contenuto |
|---|---|
| `dati.js` | elenchi, valori iniziali, controllo e scrittura dei valori |
| `inspector.js` | scheda Roll o Score |
| `riferimento.js` | scheda Reference |
| `messaggi.js` | riga dei messaggi |

Prove: `prove/pannelli.mjs`.
