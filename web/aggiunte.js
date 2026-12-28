// aggiunte.js — ciò che cbach ha in più rispetto a bach: la sezione segnata nell'inspector
// e i messaggi «cbach.…», con cui le stesse cose si comandano da fuori (console,
// Claude, un altro programma). bach non li conosce: si fermano qui.
import { REGOLE } from './script/durate.js';
import { h } from './pannelli/dom.js';

const MISURE = { sluroverlap: ['sovrapposizione', 'Slur overlap'], fillgaps: ['vuoto', 'Fill gaps up to'] };
export const regole = () => Object.fromEntries(Object.entries(MISURE).map(([n, [k]]) => [n, REGOLE[k]]));
export function mettiRegola(nome, v) {
  if (!MISURE[nome] || !(v >= 0 && v <= 1000)) return false;
  REGOLE[MISURE[nome][0]] = v; return true;
}

const AIUTO = `cbach.name [name]
cbach.delete   (deletes this module and its saved music)
cbach.sound [sine|piano]
cbach.interface [0|1]   (buttons, menus, inspector and console; whole page)
cbach.height [pixels|auto]   (auto follows the staves)
cbach.sluroverlap [ms]   (all modules)
cbach.fillgaps [ms]   (all modules)
cbach.slur   (add or remove a slur on the selected notes)`;
const AIUTO_SCORE = `
cbach.editor [0|1]   (Dorico-style editing: more keys and signs on the score)
cbach.glissandoearly [ms]   (selected glissandi, or all of them; needs the editor)
cbach.wavyspeed [1 … 20]   (slides per second of the wavy lines; needs the editor)
cbach.fermatashort | cbach.fermata | cbach.fermatalong [0 … 60]   (extra seconds in playback; 0 ignores it; needs the editor)`;
const AIUTO_ROLL = `
cbach.grid [0|1]
cbach.tempo [quarter notes per minute]
cbach.figure [1/1 … 1/32, 1/8 triplet, 1/16 triplet]
cbach.snap [0|1]
cbach.warpmarkers [0|1]
cbach.warp list | add <ms> | move <n> <ms> | set <n> <ms> | label <n> <text> | reset <n> | delete <n>`;

// modulo: { nome, tipo }; rinomina(nuovo); cambiato(): dopo una misura, per salvarla e ridisegnare le sezioni.
export function creaComandi({ modulo, motore, interfaccia, rinomina, elimina, cambiato, comandi, archi, legature, editor, griglia, warp, marker }) {
  const bene = (testo) => ({ ok: true, testo }), male = (testo) => ({ ok: false, testo });
  function scatola(casella, nome, v) {
    if (v === '') return bene(`${nome} ${casella.checked ? 1 : 0}`);
    if (v !== '0' && v !== '1') return male(`${nome} takes 0 or 1`);
    casella.checked = v === '1'; casella.dispatchEvent(new Event('change')); return bene(`${nome} ${v}`);
  }
  function esegui(nome, resto) {
    if (nome === 'help') return bene(AIUTO + (modulo.tipo === 'roll' ? AIUTO_ROLL : AIUTO_SCORE));
    if (nome === 'name') {
      if (resto) rinomina(resto);
      return bene(`cbach.name ${modulo.nome}`);
    }
    if (nome === 'delete') { setTimeout(elimina); return bene(`cbach.delete ${modulo.nome}`); }   // dopo la risposta
    if (MISURE[nome]) {
      if (resto) { if (!mettiRegola(nome, Number(resto))) return male(`cbach.${nome} takes a number from 0 to 1000 (ms)`); cambiato(); }
      return bene(`cbach.${nome} ${regole()[nome]}`);
    }
    if (nome === 'sound') {
      const s = comandi.querySelector('select[aria-label="Sound"]');
      if (resto) { if (resto !== 'sine' && resto !== 'piano') return male('cbach.sound takes sine or piano'); s.value = resto; s.dispatchEvent(new Event('change')); }
      return bene(`cbach.sound ${s.value}`);
    }
    if (nome === 'interface') {
      if (resto) { if (resto !== '0' && resto !== '1') return male('cbach.interface takes 0 or 1'); interfaccia(resto === '1'); }
      return bene(`cbach.interface ${interfaccia() ? 1 : 0}`);
    }
    if (nome === 'height') {
      if (resto) { const v = resto === 'auto' ? null : Number(resto); if (v !== null && !(v >= 60 && v <= 2000)) return male('cbach.height takes auto or a number from 60 to 2000'); modulo.alta(v); }
      return bene(`cbach.height ${modulo.alta()}`);
    }
    if (nome === 'slur') {
      if (!legature.comanda()) return male('cbach.slur: select the notes first');
      motore.avanza(0); archi.livello?.chiedi(); return bene('cbach.slur done');
    }
    if (nome === 'editor' && editor) {
      if (resto) { if (resto !== '0' && resto !== '1') return male('cbach.editor takes 0 or 1'); editor.accendi(resto === '1'); }
      return bene(`cbach.editor ${editor.acceso ? 1 : 0}`);
    }
    if (nome === 'glissandoearly' && editor) {
      const g = editor.glissando;
      if (resto) { if (!g) return male('cbach.glissandoearly: turn the editor on first (cbach.editor 1)'); const r = g.anticipo(Number(resto)); if (!r.ok) return male(r.errore); }
      return bene(`cbach.glissandoearly ${g ? g.anticipo() ?? 'mixed' : ''}`.trim());
    }
    if (nome === 'wavyspeed' && editor) {
      const l = editor.linee;
      if (resto) { if (!l) return male('cbach.wavyspeed: turn the editor on first (cbach.editor 1)'); const r = l.velocita(Number(resto)); if (!r.ok) return male(r.errore); }
      return bene(`cbach.wavyspeed ${l ? l.velocita() : ''}`.trim());
    }
    const corona = { fermatashort: 'short', fermata: 'normal', fermatalong: 'long' }[nome];
    if (corona && editor) {
      const c = editor.corona;
      if (resto) { if (!c) return male(`cbach.${nome}: turn the editor on first (cbach.editor 1)`); const r = c(corona, Number(resto)); if (!r.ok) return male(r.errore); }
      return bene(`cbach.${nome} ${c ? c(corona) : ''}`.trim());
    }
    if (modulo.tipo !== 'roll') return male(`cbach.${nome} is not a message of a score`);
    if (nome === 'grid') return scatola(griglia.mostra, 'cbach.grid', resto);
    if (nome === 'snap') return scatola(griglia.snap, 'cbach.snap', resto);
    if (nome === 'tempo') {
      if (resto) { if (!(Number(resto) >= 10 && Number(resto) <= 600)) return male('cbach.tempo takes a number from 10 to 600'); griglia.bpm.value = Number(resto); griglia.bpm.dispatchEvent(new Event('change')); }
      return bene(`cbach.tempo ${griglia.bpm.value}`);
    }
    if (nome === 'figure') {
      if (resto) { const o = [...griglia.figura.options].find((x) => x.textContent === resto); if (!o) return male(`cbach.figure: unknown note value “${resto}”`); griglia.figura.value = o.value; griglia.figura.dispatchEvent(new Event('change')); }
      return bene(`cbach.figure ${griglia.figura.selectedOptions[0].textContent}`);
    }
    if (nome === 'warpmarkers') {
      if (resto === '0' || resto === '1') marker.mostra(resto === '1'); else if (resto) return male('cbach.warpmarkers takes 0 or 1');
      return bene(`cbach.warpmarkers ${marker.visibili ? 1 : 0}`);
    }
    if (nome === 'warp') return diWarp(resto);
    return male(`unknown message cbach.${nome}: send cbach.help for the list`);
  }
  // I marker si contano da 1. «move» porta con sé le note, «set» sposta solo il marker.
  function diWarp(resto) {
    const [cosa = 'list', ...a] = resto.split(/\s+/).filter(Boolean);
    const elenco = () => bene(warp.marker.length ? warp.marker.map(([o, t, n], i) => `${i + 1}: ${n} at ${t} ms (original ${o} ms)`).join('\n') : 'No warp markers');
    if (cosa === 'list') return elenco();
    if (cosa === 'add') { if (!(Number(a[0]) > 0) || warp.aggiungi(Number(a[0])) < 0) return male('cbach.warp add: no marker can go there'); }
    else {
      const i = Number(a[0]) - 1, t = Number(a[1]);
      if (!warp.marker[i]) return male(`cbach.warp: there is no marker ${a[0] ?? ''}`);
      if (cosa === 'delete') warp.togli(i);
      else if (cosa === 'label') warp.rinomina(i, a.slice(1).join(' '));
      else if (cosa === 'reset') { if (!warp.ripristina(i)) return male(`cbach.warp reset: marker ${i + 1} is blocked by a neighbor`); }
      else if ((cosa === 'move' || cosa === 'set') && Number.isFinite(t)) { warp.inizia(i, cosa === 'set'); warp.muovi(t); warp.fine(); }
      else return male('cbach.warp takes list, add, move, set, label, reset or delete');
    }
    motore.avanza(0); return elenco();
  }
  // null se il messaggio non è di cbach: allora va a bach.
  return (testo) => {
    const m = /^cbach\.([a-z]*)\s*([\s\S]*)$/.exec(String(testo).trim()); if (!m) return null;
    try { return esegui(m[1], m[2].trim()); } catch (e) { return male(e.message); }
  };
}

// La sezione dell'inspector: il nome del modulo e le misure delle legature.
export function creaSezione({ modulo, esegui }) {
  const tutto = h('input', { type: 'checkbox', onchange: () => esegui(`cbach.interface ${tutto.checked ? 1 : 0}`) });
  const errore = h('p', { class: 'bp-nota bp-errore', role: 'alert' });
  const riga = (testo, nome, proprieta, aiuto) => {
    const campo = h('input', { class: 'bp-campo', ...proprieta });
    campo.dataset.misura = nome;
    campo.addEventListener('change', () => { const r = esegui(`cbach.${nome} ${campo.value.trim()}`); errore.textContent = r.ok ? '' : r.testo; aggiorna(); });
    return { nome, campo, riga: h('label', { class: 'bp-riga cbach-riga', title: `${aiuto} Message: cbach.${nome}` }, h('span', {}, testo), campo) };
  };
  const righe = [riga('Name', 'name', { type: 'text', spellcheck: 'false' }, 'Lowercase letters, digits and dashes.'),
    riga('Height, pixels or auto', 'height', { type: 'text', spellcheck: 'false' }, 'Auto follows the staves.'),
    riga('Slur overlap, ms (all modules)', 'sluroverlap', { type: 'number', min: 0, max: 1000, step: 5 }, 'How long a slurred note goes on after the next one starts.'),
    riga('Fill gaps up to, ms (all modules)', 'fillgaps', { type: 'number', min: 0, max: 1000, step: 5 }, 'Longer silences between slurred notes are kept.')];
  if (modulo.tipo === 'score') {
    righe.push(riga('Glissando arrives early, ms', 'glissandoearly', { type: 'number', min: 0, max: 1000, step: 10 }, 'How long before the arrival note a glissando reaches its pitch. For the selected glissandi, or for all of them.'));
    righe.push(riga('Wavy line speed, slides per second', 'wavyspeed', { type: 'number', min: 1, max: 20, step: 1 }, 'How fast the voice slides around the note on wavy lines. Each slide varies a little at random.'));
    for (const [nome, tipo] of [['fermatashort', 'Short (triangle)'], ['fermata', 'Normal'], ['fermatalong', 'Long (square)']]) righe.push(riga(`${tipo} fermata, extra seconds`, nome, { type: 'number', min: 0, max: 60, step: .5 }, 'How much longer playback waits on this fermata. 0 ignores it.'));
    modulo.elemento.addEventListener('cbach-valore', () => aggiorna());
  }
  const griglia = modulo.tipo === 'roll' ? h('div', { class: 'cbach-griglia' }) : null;
  const elemento = h('div', { class: 'bp-gruppo cbach-aggiunte' }, h('h3', {}, 'Added by cbach · not in bach'), ...righe.map((r) => r.riga), h('label', { class: 'bp-riga cbach-riga', title: 'Message: cbach.interface' }, h('span', {}, 'Show buttons and menus'), tutto), griglia, errore,
    h('p', { class: 'cbach-nota' }, `Also added: sound, slurs (S)${modulo.tipo === 'roll' ? ', warp markers' : ''}. All have messages: send cbach.help.`));
  function aggiorna() {
    const v = { name: modulo.nome, height: modulo.altezza ?? 'auto', ...regole() };
    const presto = righe.find((r) => r.nome === 'glissandoearly');
    if (presto) { v.glissandoearly = esegui('cbach.glissandoearly')?.testo.split(' ')[1] ?? ''; presto.campo.placeholder = v.glissandoearly; if (v.glissandoearly === 'mixed') v.glissandoearly = ''; }
    if (righe.some((r) => r.nome === 'wavyspeed')) v.wavyspeed = esegui('cbach.wavyspeed')?.testo.split(' ')[1] ?? '';
    for (const n of ['fermatashort', 'fermata', 'fermatalong']) if (righe.some((r) => r.nome === n)) v[n] = esegui(`cbach.${n}`)?.testo.split(' ')[1] ?? '';
    tutto.checked = esegui('cbach.interface')?.testo.endsWith('1') ?? false;
    for (const { nome, campo } of righe) if (document.activeElement !== campo) campo.value = v[nome];
    // «auto» si trascina partendo dall'altezza che si vede.
    const alta = righe.find((r) => r.nome === 'height').campo, visti = modulo.pixel?.();
    if (visti) alta.dataset.attuale = String(visti);
  }
  aggiorna();
  return { elemento, griglia, aggiorna };
}
