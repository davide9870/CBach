// fianco.js — una sola finestra a destra, come in Max: mostra l'inspector o la
// console. L'inspector e il campo dei messaggi sono quelli del riquadro cliccato
// per ultimo; la console è una per tutti. «Inspector» e «Console» aprono una
// vista o l'altra, e premuti di nuovo chiudono la finestra; Cmd I apre l'inspector.
import { creaRegistro } from './pannelli/messaggi.js';

const CHIAVE = 'cbach.vista';
const maiuscola = (nome) => nome[0].toUpperCase() + nome.slice(1);
const h = (tag, proprieta) => Object.assign(document.createElement(tag), proprieta);

export function creaFianco({ motore, elemento, tasti }) {
  const scelta = h('div', { className: 'quale' }), voci = new Map(), registro = creaRegistro({ motore });
  const console_ = h('div', { className: 'console bp-pannello' });
  console_.append(registro.svuota, registro.elemento);
  scelta.setAttribute('role', 'group'); scelta.setAttribute('aria-label', 'Shown for'); elemento.append(scelta, console_);
  const chiudi = h('button', { type: 'button', className: 'chiudi', textContent: '✕', title: 'Close inspector and console' });
  chiudi.setAttribute('aria-label', 'Close inspector and console'); chiudi.addEventListener('click', () => apri('')); scelta.append(chiudi);
  let vista = 'inspector', attivo = null, avviso = false;
  try { vista = localStorage.getItem(CHIAVE) ?? vista; } catch { /* senza archivio del browser si riparte dall'inspector */ }

  function disegna() {
    if (vista === 'console') avviso = false;
    elemento.hidden = !vista;
    console_.hidden = vista !== 'console';
    for (const [tipo, v] of voci) {
      const si = tipo === attivo;
      v.tasto.setAttribute('aria-pressed', si);
      v.lato.hidden = !(si && vista === 'inspector'); v.sotto.hidden = !(si && vista === 'console');
    }
    for (const [cosa, t] of Object.entries(tasti)) t.setAttribute('aria-pressed', vista === cosa);
    // Un errore arrivato a console chiusa non deve passare sotto silenzio.
    tasti.console.textContent = avviso ? 'Console •' : 'Console';
  }
  function apri(cosa) {
    vista = cosa;
    try { localStorage.setItem(CHIAVE, cosa); } catch { /* la scelta vale fino alla chiusura */ }
    disegna();
  }
  for (const [cosa, t] of Object.entries(tasti)) t.addEventListener('click', () => apri(vista === cosa ? '' : cosa));
  motore.su('console', (o, livello) => { if (livello && vista !== 'console') { avviso = true; disegna(); } });

  return {
    registro,
    // Rende i contenitori del riquadro nuovo, da dare a creaPannelli.
    aggiungi(tipo, sezione) {
      const lato = h('div', { className: 'lato' }), sotto = h('div', { className: 'sotto' }), tasto = h('button', { type: 'button', textContent: maiuscola(tipo) });
      lato.dataset.tipo = sotto.dataset.tipo = tipo;
      voci.set(tipo, { lato, sotto, tasto }); attivo ??= tipo;
      const scegli = () => { if (attivo !== tipo) { attivo = tipo; disegna(); } };
      tasto.addEventListener('click', scegli);
      sezione.addEventListener('pointerdown', scegli, true);
      scelta.insertBefore(tasto, chiudi); elemento.insertBefore(lato, console_); elemento.append(sotto); disegna();
      return { lato, sotto, registro };
    },
    // Un riquadro nascosto esce dalla scelta; se era quello scelto si passa a un altro.
    nascondi(tipo, si) {
      voci.get(tipo).tasto.hidden = si;
      if (si && attivo === tipo) attivo = [...voci].find(([, v]) => !v.tasto.hidden)?.[0] ?? null;
      else if (!si) attivo ??= tipo;
      disegna();
    },
    togli(tipo) {
      const v = voci.get(tipo); if (!v) return;
      this.nascondi(tipo, true); v.tasto.remove(); v.lato.remove(); v.sotto.remove(); voci.delete(tipo); disegna();
    },
    rinomina(tipo, nuovo) { voci.get(tipo).tasto.textContent = maiuscola(nuovo); },
    // Senza interfaccia la finestra parte chiusa (la riapre Cmd I), senza cambiare la scelta ricordata.
    chiudi() { vista = ''; disegna(); },
    // Cmd I e Cmd Shift M: apre la vista, o chiude la finestra se è quella che si vede.
    commuta(cosa) { const chiude = vista === cosa; apri(chiude ? '' : cosa); return !chiude; },
    // Sceglie un riquadro e apre la vista chiesta (Cmd I: 'inspector').
    mostra(tipo, cosa) { attivo = tipo; if (cosa === undefined) disegna(); else apri(cosa); },
    get attivo() { return attivo; },
  };
}
