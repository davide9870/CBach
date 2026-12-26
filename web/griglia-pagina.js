// griglia-pagina.js — la griglia di bach in musica: BPM e figura diventano il periodo e le
// suddivisioni della griglia del roll. «Snap» accende quello di bach per i marker («snapmarkers»)
// e per gli attacchi delle note spostate («snaponset»); i warp marker (warp.js) leggono gli stessi.
//
//   creaGrigliaPagina({ motore, riquadro, barra, dove });
// dove: l'elemento in cui mettere i controlli (l'inspector); senza, sotto la barra.
const FIGURE = [['1/1', 1], ['1/2', 1 / 2], ['1/4', 1 / 4], ['1/8', 1 / 8], ['1/8 triplet', 1 / 12], ['1/16', 1 / 16], ['1/16 triplet', 1 / 24], ['1/32', 1 / 32]];

// Il quarto dura 60000 / bpm ms. Fino al quarto la linea grande è il quarto e la figura lo divide.
export function griglia(bpm, figura) {
  const quarto = 60000 / bpm, durata = 4 * quarto * figura;
  return durata > quarto ? { periodo: durata, parti: 1 } : { periodo: quarto, parti: Math.round(quarto / durata) };
}

export function creaGrigliaPagina({ motore, riquadro, barra, dove = null }) {
  const { oggetto } = riquadro, crea = (tipo, proprieta) => Object.assign(document.createElement(tipo), proprieta);
  const etichetta = () => { const l = crea('label'); l.style.cssText = 'display:inline-flex;gap:4px;align-items:center;white-space:nowrap'; return l; };
  const casella = (testo) => { const c = crea('input', { type: 'checkbox' }), l = etichetta(); l.append(c, testo); return [c, l]; };
  const [mostra, lMostra] = casella('Grid'), [snap, lSnap] = casella('Snap');
  const bpm = crea('input', { type: 'number', min: 10, max: 600, step: 'any', value: 60 }); bpm.style.width = '5em';
  const lBpm = etichetta(); lBpm.append('♩ = ', bpm); bpm.setAttribute('aria-label', 'Grid tempo, quarter notes per minute');
  const figura = crea('select'); figura.setAttribute('aria-label', 'Grid note value');
  figura.append(...FIGURE.map(([nome], i) => crea('option', { value: i, textContent: nome }))); figura.value = 2;
  const cambia = (nome, valore) => motore.cambia(oggetto, nome, String(valore));
  function applica() {
    // Le scelte si leggono prima: ogni cambia() avvisa, e l'avviso riscrive le caselle.
    const vista = mostra.checked, aggancio = snap.checked, v = Number(bpm.value);
    if (vista && v >= 10 && v <= 600) { const g = griglia(v, FIGURE[figura.value][1]); cambia('gridperiodms', g.periodo); cambia('numgridsubdivisions', g.parti); }
    // Con «rulermode» Smart (quello di partenza) bach sceglie da sé il passo e ignora periodo e parti.
    cambia('rulermode', vista ? 0 : 1); cambia('grid', vista ? 1 : 0); for (const a of ['snapmarkers', 'snaponset']) cambia(a, aggancio ? 1 : 0); motore.avanza(0); riquadro.chiedi();
  }
  // Lo snap va sulla griglia che si vede: senza griglia non c'è dove agganciarsi.
  mostra.addEventListener('change', () => { if (!mostra.checked) snap.checked = false; applica(); });
  snap.addEventListener('change', () => { if (snap.checked) mostra.checked = true; applica(); });
  for (const e of [bpm, figura]) e.addEventListener('change', () => { mostra.checked = true; applica(); });
  // Le stesse opzioni si cambiano anche dall'inspector e dai messaggi.
  const smetti = motore.su('cambio', (o) => { if (o !== oggetto) return; mostra.checked = motore.leggi(oggetto, 'grid') === '1'; snap.checked = ['snapmarkers', 'snaponset'].every((a) => motore.leggi(oggetto, a) === '1'); });
  const gruppo = crea('span'); gruppo.className = 'griglia'; gruppo.style.cssText = 'display:flex;flex-wrap:wrap;flex-basis:100%;gap:12px;align-items:center';
  gruppo.append(lMostra, lBpm, figura, lSnap); if (dove) dove.append(gruppo); else barra.after(gruppo);   // su una riga sua: accanto ai pulsanti non ci sta
  return { mostra, snap, bpm, figura, chiudi() { smetti(); gruppo.remove(); } };
}
