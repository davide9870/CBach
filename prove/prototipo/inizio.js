// inizio.js — nella pagina di prova apre un esempio del kit per il roll e uno per lo score.
while (!window.ascolto) await new Promise((f) => setTimeout(f, 50));
for (const [tipo, nome] of [['roll', 'roll-3-slot-glissandi-curve'], ['score', 'score-3-tempi-diversi']])
  documenti[tipo].apri(new Uint8Array(await (await fetch(`./esempi/${nome}.txt`)).arrayBuffer()), nome);
