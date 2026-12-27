// segni.js — teste delle note (slot 23) e articolazioni (slot 22) per l'editor.
// bach ha già quasi tutto: qui si sceglie, si toglie e si evitano le coppie impossibili.
// Stress, respiro e cesura non ci sono in bach: si definiscono con «articulationinfo», che
// resta scritto nel brano; il disegno è di bach.
//
//   segniDi(base).articola('stacc')      mette, o toglie se ce l'hanno tutte le note scelte; { ok, errore }
//   segniDi(base).testa('diamond')       'default' rimette la testa normale
//   definizioni(base)                    [] o il messaggio da mettere PRIMA di un «setslot [22 breath]»
//                                        (nomi: breath, caesura, stress) nella stessa base.azione
import { leggi, scrivi } from '../script/llll.js';
import { segni as ammessi } from './filtro.js';

// ---- Tasti provvisori. Le altre articolazioni hanno già quelli di bach (Alt S, Alt A…).
const TASTI = { 'Alt+Shift+A': (s) => s.articola('stress') };

export const TESTE = [['default', 'Normal'], ['diamond', 'Diamond'], ['cross', 'Cross'], ['triangle', 'Triangle'], ['square', 'Square'], ['rhombus', 'Rhombus'], ['plus', 'Plus']];
// nome in bach, nome per la persona, segno di Bravura, gruppo: dello stesso gruppo ne resta uno solo.
export const ARTICOLAZIONI = [
  ['acc', 'Accent', '\uE4A0', 'forza'], ['mart', 'Marcato', '\uE4AC', 'forza'], ['stress', 'Stress', '\uE4B6', 'forza'],
  ['stacc', 'Staccato', '\uE4A2', 'durata'], ['staccmo', 'Staccatissimo', '\uE4A6', 'durata'], ['port', 'Tenuto', '\uE4A4', 'durata'], ['portstacc', 'Tenuto-staccato', '\uE4B2', 'durata'],
  ['breath', 'Breath mark', '\uE4CE', 'respiro'], ['caesura', 'Caesura', '\uE4D1', 'respiro'],
];
// I segni di bach che ne valgono due, e i nomi lunghi: si sciolgono prima di aggiungere o togliere.
const SCIOGLI = { accstacc: ['acc', 'stacc'], accport: ['acc', 'port'], martstacc: ['mart', 'stacc'], accentstaccato: ['acc', 'stacc'], accentportato: ['acc', 'port'], martellatostaccato: ['mart', 'stacc'],
  accent: ['acc'], martellato: ['mart'], staccato: ['stacc'], staccatissimo: ['staccmo'], portato: ['port'], por: ['port'], portatostaccato: ['portstacc'] };
const GRUPPO = new Map(ARTICOLAZIONI.map(([n, , , g]) => [n, g]));

// Il testo di Bravura comincia molto sopra il segno: gli spostamenti in alto lo compensano (misurati nella pagina).
const DEFINITI = {
  stress: '[fullname stress] [shortname stress] [font Bravura] [basept 24] [position noteside] [mainchar 58550] [flippedchar 58551] [mainheight 5] [flippedheight 5] [mainyshift 50] [flippedyshift 46] [options outsidestaff centerovernote] [xmlarticulations stress]',
  breath: '[fullname breath] [shortname breath] [font Bravura] [basept 24] [position abovenote] [mainchar 58574] [mainheight 5] [mainxshift 16] [mainyshift 46] [options outsidestaff] [xmlarticulations breath-mark]',
  caesura: '[fullname caesura] [shortname caesura] [font Bravura] [basept 24] [position abovenote] [mainchar 58577] [mainheight 5] [mainxshift 16] [mainyshift 42] [options outsidestaff] [xmlarticulations caesura]',
};
for (const n of Object.keys(DEFINITI)) ammessi.add(n);

// «articulationinfo» sostituisce tutto l'elenco: si tengono i segni che la persona ha già definito.
export function definizioni(base) {
  const info = leggi(base.testo()).find((e) => Array.isArray(e) && e[0] === 'articulationinfo') ?? ['articulationinfo'];
  const nomi = new Set(info.slice(1).flatMap((a) => (Array.isArray(a) ? a.filter((c) => c[0] === 'fullname' || c[0] === 'shortname').map((c) => c[1]) : [])));
  const mancano = Object.keys(DEFINITI).filter((n) => !nomi.has(n)); if (!mancano.length) return [];
  return [`score [articulationinfo ${info.slice(1).map(scrivi1).join(' ')} ${mancano.map((n) => `[${DEFINITI[n]}]`).join(' ')}]`];
}
const scrivi1 = (l) => (Array.isArray(l) ? `[ ${scrivi(l)} ]` : l);

const fatti = new WeakMap();
export const segniDi = (base) => fatti.get(base);

export function creaSegni(base) {
  const note = () => base.scelta().filter((a) => !a.pausa && a.accordo.note.length);
  const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
  const sigla = (a) => `${a.voce} ${a.misura} ${a.indice}`;

  // I segni di un accordo, da tutte le sue note, nell'ordine in cui sono scritti.
  const suoi = (a) => [...new Set(a.accordo.note.flatMap((n) => n.slot.get(22) ?? []).flat(9).flatMap((x) => SCIOGLI[x] ?? [x]))];
  function articola(nome) {
    if (!GRUPPO.has(nome)) return no(`unknown articulation: ${nome}`);
    const scelti = note(); if (!scelti.length) return no('Select one or more notes first');
    const togli = scelti.every((a) => suoi(a).includes(nome)), m = [];
    for (const a of scelti) {
      const ora = suoi(a), dopo = togli ? ora.filter((x) => x !== nome) : ora.includes(nome) ? ora : [...ora.filter((x) => GRUPPO.get(x) !== GRUPPO.get(nome)), nome];
      if (dopo === ora) continue;
      // Come fa bach con i suoi tasti: il segno sta sulla nota più alta dell'accordo.
      m.push('unsel all', `sel chord ${sigla(a)}`, 'eraseslot 22');
      if (dopo.length) m.push('unsel all', `sel note ${sigla(a)} ${a.accordo.note.length}`, `setslot [22 ${dopo.join(' ')}]`);
    }
    return esegui([...(!togli && DEFINITI[nome] ? definizioni(base) : []), ...m], scelti);
  }
  function testa(nome) {
    if (!TESTE.some(([n]) => n === nome)) return no(`unknown notehead: ${nome}`);
    const scelti = note(); if (!scelti.length) return no('Select one or more notes first');
    return esegui([nome === 'default' ? 'eraseslot 23' : `setslot [23 ${nome}]`], scelti);
  }
  // Dopo l'azione resta scelto ciò che lo era.
  function esegui(messaggi, scelti) {
    const r = base.azione(messaggi); if (r.ok) base.scegli(scelti); return r;
  }
  const segni = { articola, testa, definizioni: () => definizioni(base) };
  fatti.set(base, segni); return segni;
}

// ---- I pulsanti, sopra lo score. Glissando ci aggiunge i suoi (barraDi).
const barre = new WeakMap();
export function barraDi(base) {
  if (!base.riquadro) return null; if (barre.has(base)) return barre.get(base);
  const b = document.createElement('div'); b.className = 'editor-segni'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Notes and signs');
  b.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:4px 0;font:13px Arial,Helvetica,sans-serif'; b.hidden = true; b.style.display = 'none';
  base.riquadro.tela.parentElement.before(b);
  base.su('acceso', (si) => { b.hidden = !si; b.style.display = si ? 'flex' : 'none'; }); if (base.acceso) { b.hidden = false; b.style.display = 'flex'; }
  barre.set(base, b); return b;
}
export function pulsante(testo, titolo, f, bravura = false) {
  const p = document.createElement('button'); p.type = 'button'; p.textContent = testo; p.title = titolo; p.setAttribute('aria-label', titolo);
  p.style.cssText = bravura ? 'width:30px;height:28px;padding:0;font:22px/28px Bravura;overflow:hidden' : 'height:28px';
  // Il clic non toglie la tastiera allo score.
  p.addEventListener('pointerdown', (e) => e.preventDefault()); p.addEventListener('click', f); return p;
}

export function attacca(base) {
  const segni = creaSegni(base), via = Object.entries(TASTI).map(([t, f]) => base.aggiungiTasto(t, () => { f(segni); })), b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    for (const [n, titolo, segno] of ARTICOLAZIONI) gruppo.append(pulsante(segno, titolo, () => segni.articola(n), true));
    const s = document.createElement('select'); s.setAttribute('aria-label', 'Notehead'); s.title = 'Notehead'; s.style.height = '28px';
    s.append(new Option('Notehead…', ''), ...TESTE.map(([n, t]) => new Option(t, n)));
    s.addEventListener('change', () => { const v = s.value; s.value = ''; if (v) segni.testa(v); base.riquadro.tela.focus({ preventScroll: true }); });
    b.append(gruppo, s); via.push(() => { gruppo.remove(); s.remove(); });
  }
  return () => { via.forEach((f) => f()); fatti.delete(base); };
}
