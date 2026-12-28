// misure-chiavi.js — i comandi per misure e chiavi, in vista sopra lo score. Fanno le stesse cose dei
// campi Shift+B e Shift+C (testi.js), nel punto scelto. Con una chiave scelta (clic), Clef cambia o toglie quella.
import { barraDi, pulsante } from './segni.js';
import { CHIAVI as NOMI } from './testi.js';

const CHIAVI = [['treble', 'Treble'], ['bass', 'Bass'], ['alto', 'Alto'], ['tenor', 'Tenor'], ['soprano', 'Soprano'], ['mezzo', 'Mezzo-soprano'], ['baritone', 'Baritone'], ['g8va', 'Treble 8va'], ['g8vb', 'Treble 8vb'], ['f8va', 'Bass 8va'], ['f8vb', 'Bass 8vb'], ['percussion', 'Percussion'], ['none', 'Remove clef change']];

export function attacca(base) {
  const b = barraDi(base); if (!b) return undefined;
  const torna = () => base.riquadro.tela.focus({ preventScroll: true });
  const fai = (campo, testo) => { const e = base.popover ? base.popover.esegui(campo, testo) : 'The text fields are not loaded'; if (e) base.avvisa(e); torna(); };
  const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:4px;align-items:center'; gruppo.setAttribute('role', 'group'); gruppo.setAttribute('aria-label', 'Bars and clefs');
  const quante = Object.assign(document.createElement('input'), { type: 'number', min: 1, max: 200, value: 1, title: 'How many bars' }); quante.setAttribute('aria-label', 'How many bars'); quante.style.width = '48px';
  const n = () => (quante.value = Math.max(1, Math.min(200, Math.round(quante.valueAsNumber) || 1)));
  const chiave = document.createElement('select'); chiave.title = 'Clef at the selected note'; chiave.setAttribute('aria-label', 'Clef'); chiave.style.height = '28px';
  chiave.append(new Option('Clef…', ''), ...CHIAVI.map(([v, t]) => new Option(t, v)));
  chiave.addEventListener('change', () => { const v = chiave.value; chiave.value = ''; if (!v) return;
    const c = base.chiavi?.scelta(); if (c) { base.cambiaChiave(c, v === 'none' ? null : NOMI[v]); torna(); } else fai('Shift+C', v === 'none' ? 'none clef' : v); });
  const ottava = document.createElement('select'); ottava.title = 'Octave line on the selected notes'; ottava.setAttribute('aria-label', 'Octave line'); ottava.style.height = '28px';
  ottava.append(new Option('Octave…', ''), new Option('8va', '8va'), new Option('8vb', '8vb'), new Option('15ma', '15ma'), new Option('Remove octave line', 'loco'));
  ottava.addEventListener('change', () => { const v = ottava.value; ottava.value = ''; if (v) fai('Shift+C', v); });
  gruppo.append('Bars', quante, pulsante('Add', 'Add bars after the selected one', () => fai('Shift+B', `+${n()}`)), pulsante('Delete', 'Delete bars, from the selected one', () => fai('Shift+B', `-${n()}`)), chiave, ottava);
  b.append(gruppo); return () => gruppo.remove();
}
