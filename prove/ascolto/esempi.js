// esempi.js — aggiunge alla pagina vera i pulsanti con gli esempi del kit, per
// provare a mano. Lo mette in fondo a index.html prove/ascolto/pagina.sh.
// [nome, file in esempi/ oppure testo, attributi come nel kit, che cosa provare, loop]
const ESEMPI = {
  roll: [
    ['Glissandi e curve', 'roll-3-slot-glissandi-curve', { tonedivision: '4', bgslots: '1' }, 'Glissandi dritti e curvi, volume che segue lo slot di ampiezza.'],
    ['Note semplici', 'roll-1-note-semplici', {}, 'Attacco e fine delle note con Sine, poi con Piano.'],
    ['Quarti e ottavi di tono', 'roll-2-quarti-e-ottavi', { tonedivision: '8' }, 'Altezze microtonali, con Sine e con Piano.'],
    ['Marker e voci', 'roll-4-marker-e-voci', {}, 'Più voci insieme: si sentono tutte?'],
    ['Loop', 'roll [ [ 0. [ 6000. 150. 100 ] ] [ 300. [ 6400. 200. 100 ] ] [ 700. [ 6900. 200. 100 ] ] [ 1200. [ 7400. 100. 100 ] ] ]', {}, 'Premi Loop e poi Play: si ripetono le due note centrali.', '300 1000'],
  ],
  score: [
    ['Tempi diversi', 'score-3-tempi-diversi', {}, 'Due voci con tempi diversi; la seconda accelera nella terza misura.'],
    ['Metri', 'score-1-metri', {}, 'Il ritmo corrisponde ai metri scritti?'],
    ['Gruppi e travature', 'score-2-gruppi-e-travature', {}, 'I gruppi irregolari cadono al posto giusto?'],
    ['Legature e segni', 'score-4-legature-e-segni', {}, 'Le note legate si sentono come una sola.'],
  ],
};
const DA_RIMETTERE = ['tonedivision', 'bgslots', 'voicenames'];   // attributi che un esempio lascia al seguente
while (!window.ascolto) await new Promise((f) => setTimeout(f, 50));
for (const tipo in ESEMPI) {
  const { oggetto } = riquadri[tipo], riga = document.createElement('div'), nota = document.createElement('span');
  const iniziale = Object.fromEntries(DA_RIMETTERE.map((n) => [n, motore.leggi(oggetto, n)]));
  riga.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center';
  const scegli = async ([, dove, attributi, testo, loop], b) => {
    const llll = dove.includes(' ') ? dove : (await (await fetch(`./esempi/${dove}.txt`)).text()).replace(/\s+/g, ' ');
    ascolto.ferma(oggetto);
    for (const n of DA_RIMETTERE) motore.cambia(oggetto, n, attributi[n] ?? iniziale[n]);
    const { esito, errore } = motore.invia(oggetto, 0, llll); if (esito) console.error(errore);
    motore.invia(oggetto, 0, 'setcursor 0'); if (loop) motore.invia(oggetto, 0, `loop ${loop}`);
    // Quando cambiano le chiavi bach restringe la propria scatola, come in Max: qui la riempie di nuovo.
    const q = document.getElementById(tipo).getBoundingClientRect(); motore.avanza(0); motore.misura(oggetto, q.width, q.height, devicePixelRatio); riquadri[tipo].chiedi();
    nota.textContent = testo; for (const x of riga.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
  };
  const bottoni = ESEMPI[tipo].map((e) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e[0]; b.addEventListener('click', () => scegli(e, b)); return b; });
  riga.append(...bottoni, nota); document.getElementById(tipo).parentElement.prepend(riga); await scegli(ESEMPI[tipo][0], bottoni[0]);
}
