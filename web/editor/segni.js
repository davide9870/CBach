// segni.js — teste delle note (slot 23) e articolazioni (slot 22) per l'editor.
// bach ha già quasi tutto: qui si sceglie, si toglie e si evitano le coppie impossibili.
// Stress, respiro e cesura non ci sono in bach: si definiscono con «articulationinfo», che
// resta scritto nel brano; il disegno è di bach.
//
//   segniDi(base).articola('stacc')      mette, o toglie se ce l'hanno tutte le note scelte; { ok, errore }
//       Anche più nomi insieme: articola('acc', 'stacc'). Le note legate di valore sono un suono solo e
//       portano un segno solo, ovunque si scelgano: vedi ULTIMA.
//   segniDi(base).testa('diamond')       'default' rimette la testa normale
//   definizioni(base)                    [] o il messaggio da mettere PRIMA di un «setslot [22 breath]»
//                                        (nomi: breath, caesura, stress) nella stessa base.azione
import { leggi, scrivi } from '../script/llll.js';
import { leggiMusicaFermo } from './base.js';
import { segni as ammessi } from './filtro.js';

// ---- Tasti provvisori.
// Alt+F è il tasto della corona di bach: la sua sta sotto le note e finisce sulle dinamiche, qui va sopra.
const TASTI = { 'Alt+Shift+A': (s) => s.articola('stress'), 'Alt+F': (s) => s.articola('fermup') };
// I tasti delle articolazioni sono quelli di bach, e li esegue bach. Solo se fra le note scelte ce n'è
// una legata passano di qui, perché bach metterebbe il segno su ognuna.
// In cbach la Z tenuta premuta vale come Alt (web/interazione.js): qui pure.
const DI_BACH = { 'Alt+S': ['stacc'], 'Alt+Shift+S': ['staccmo'], 'Alt+A': ['acc'], 'Alt+P': ['port'], 'Alt+W': ['portstacc'], 'Alt+J': ['mart'], 'Alt+Z': ['acc', 'stacc'], 'Alt+Shift+Z': ['acc', 'port'], 'Alt+Shift+J': ['mart', 'stacc'] };

export const TESTE = [['default', 'Normal'], ['diamond', 'Diamond'], ['cross', 'Cross'], ['triangle', 'Triangle'], ['square', 'Square'], ['rhombus', 'Rhombus'], ['plus', 'Plus']];
export const PRONTE = [{ nome: 'ornate x', nera: 0xE0AA, bianca: 0xE0AA, intera: 0xE0AA }, { nome: 'old diamond', nera: 0xE0E2, bianca: 0xE0E1, intera: 0xE0E0 }];
// nome in bach, nome per la persona, segno di Bravura, gruppo: dello stesso gruppo ne resta uno solo.
export const ARTICOLAZIONI = [
  ['acc', 'Accent', '\uE4A0', 'forza'], ['mart', 'Marcato', '\uE4AC', 'forza'], ['stress', 'Stress', '\uE4B6', 'stress'],
  ['stacc', 'Staccato', '\uE4A2', 'durata'], ['staccmo', 'Staccatissimo', '\uE4A6', 'durata'], ['port', 'Tenuto', '\uE4A4', 'durata'], ['portstacc', 'Tenuto-staccato', '\uE4B2', 'durata'],
  ['breath', 'Breath mark', '\uE4CE', 'respiro'], ['caesura', 'Caesura', '\uE4D1', 'respiro'],
  ['lv', 'Laissez vibrer tie', '\uE4BA', 'lv'],
  ['fermup', 'Fermata', '\uE4C0', 'corona'], ['fermshort', 'Short fermata (triangle)', '\uE4C4', 'corona'], ['fermlong', 'Long fermata (square)', '\uE4C6', 'corona'],
];
// I segni di bach che ne valgono due, e i nomi lunghi: si sciolgono prima di aggiungere o togliere.
const SCIOGLI = { accstacc: ['acc', 'stacc'], accport: ['acc', 'port'], martstacc: ['mart', 'stacc'], accentstaccato: ['acc', 'stacc'], accentportato: ['acc', 'port'], martellatostaccato: ['mart', 'stacc'],
  accent: ['acc'], martellato: ['mart'], staccato: ['stacc'], staccatissimo: ['staccmo'], portato: ['port'], por: ['port'], portatostaccato: ['portstacc'] };
// «ferm» è la corona di bach (sotto le note): mettendo una delle nostre se ne va.
const GRUPPO = new Map([...ARTICOLAZIONI.map(([n, , , g]) => [n, g]), ['ferm', 'corona']]);
// Su note legate, come in Dorico: la forza sta sulla prima, durata e respiro sull'ultima.
const ULTIMA = new Set(['durata', 'respiro', 'lv']);

// Il testo di Bravura comincia molto sopra il segno: gli spostamenti in alto lo compensano (misurati nella pagina).
export const DEFINITI = {
  stress: '[fullname stress] [shortname stress] [font Bravura] [basept 24] [position noteside] [mainchar 58550] [flippedchar 58551] [mainheight 5] [flippedheight 5] [mainyshift 50] [flippedyshift 46] [options outsidestaff centerovernote] [xmlarticulations stress]',
  breath: '[fullname breath] [shortname breath] [font Bravura] [basept 24] [position abovenote] [mainchar 58574] [mainheight 5] [mainxshift 16] [mainyshift 46] [options outsidestaff] [xmlarticulations breath-mark]',
  caesura: '[fullname caesura] [shortname caesura] [font Bravura] [basept 24] [position abovenote] [mainchar 58577] [mainheight 5] [mainxshift 16] [mainyshift 42] [options outsidestaff] [xmlarticulations caesura]',
  lv: '[fullname lv] [shortname lv] [font Bravura] [basept 24] [position noteside] [mainchar 58554] [flippedchar 58555] [mainheight 5] [flippedheight 5] [mainxshift 10] [flippedxshift 10] [mainyshift 49] [flippedyshift 49] [options outsidestaff] [xmlarticulations laissez-vibrer]',
  fermup: '[fullname fermup] [shortname fermup] [font Bravura] [basept 24] [position abovenote] [mainchar 58560] [mainheight 5] [mainyshift 49] [options outsidestaff centerovernote] [xmlarticulations fermata-normal]',
  fermshort: '[fullname fermshort] [shortname fermshort] [font Bravura] [basept 24] [position abovenote] [mainchar 58564] [mainheight 5] [mainyshift 49] [options outsidestaff centerovernote] [xmlarticulations fermata-angled]',
  fermlong: '[fullname fermlong] [shortname fermlong] [font Bravura] [basept 24] [position abovenote] [mainchar 58566] [mainheight 5] [mainyshift 49] [options outsidestaff centerovernote] [xmlarticulations fermata-square]',
};
for (const n of Object.keys(DEFINITI)) ammessi.add(n);

// «articulationinfo» sostituisce tutto l'elenco: si tengono i segni che la persona ha già definito.
export function definizioni(base, elenco = DEFINITI) {
  const info = leggi(base.testo()).find((e) => Array.isArray(e) && e[0] === 'articulationinfo') ?? ['articulationinfo'];
  const nomi = new Set(info.slice(1).flatMap((a) => (Array.isArray(a) ? a.filter((c) => c[0] === 'fullname' || c[0] === 'shortname').map((c) => c[1]) : [])));
  const mancano = Object.keys(elenco).filter((n) => !nomi.has(n)); if (!mancano.length) return [];
  return [`score [articulationinfo ${info.slice(1).map(scrivi1).join(' ')} ${mancano.map((n) => `[${elenco[n]}]`).join(' ')}]`];
}
const scrivi1 = (l) => (Array.isArray(l) ? `[ ${scrivi(l)} ]` : l);

// Le note legate di valore di cui fa parte un accordo, dalla prima all'ultima (lui solo, se non è legato).
// Contano solo gli accordi tenuti per intero: se una nota si ripete, il suono è nuovo.
const altezze = (a) => a.note.map((n) => n.cents).sort((x, y) => x - y).join(' ');
const tenuto = (a, b) => !!a && !!b && !a.pausa && !b.pausa && a.note.length > 0 && a.note.every((n) => n.legata) && altezze(a) === altezze(b);
export function catena(voce, i) {
  let da = i, a = i;
  while (tenuto(voce[da - 1], voce[da])) da--;
  while (tenuto(voce[a], voce[a + 1])) a++;
  return voce.slice(da, a + 1);
}

const fatti = new WeakMap();
export const segniDi = (base) => fatti.get(base);

export function creaSegni(base) {
  const note = () => base.scelta().filter((a) => !a.pausa && a.accordo.note.length);
  const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
  const sigla = (a) => `${a.voce} ${a.misura} ${a.indice}`;

  // I segni di un accordo, da tutte le sue note, nell'ordine in cui sono scritti.
  const suoi = (a) => [...new Set(a.note.flatMap((n) => n.slot.get(22) ?? []).flat(9).flatMap((x) => SCIOGLI[x] ?? [x]))];
  // Le note scelte come suoni: ogni catena di note legate una volta sola.
  function suoni(scelti) {
    const musica = base.musica(), voci = new Map(), visti = new Map();
    for (const a of scelti) {
      if (!voci.has(a.voce)) voci.set(a.voce, musica[a.voce - 1].flatMap((m) => m.accordi));
      const voce = voci.get(a.voce), c = catena(voce, voce.findIndex((x) => x.misura === a.misura && x.indice === a.indice));
      visti.set(sigla(c[0]), c);
    }
    return [...visti.values()];
  }
  function articola(...nomi) {
    const ignoto = nomi.find((n) => !GRUPPO.has(n)); if (ignoto || !nomi.length) return no(`unknown articulation: ${ignoto ?? ''}`);
    const scelti = note(); if (!scelti.length) return no('Select one or more notes first');
    const catene = suoni(scelti), tutti = (c) => [...new Set(c.flatMap(suoi))], togli = catene.every((c) => nomi.every((n) => tutti(c).includes(n))), m = [];
    const gruppi = new Set(nomi.map((n) => GRUPPO.get(n)));
    for (const c of catene) for (const a of c) {
      // Della famiglia del segno nuovo non resta altro, su nessuna nota della catena; le altre non si toccano.
      const ora = suoi(a), qui = nomi.filter((n) => a === (ULTIMA.has(GRUPPO.get(n)) ? c.at(-1) : c[0]));
      const dopo = togli ? ora.filter((x) => !nomi.includes(x)) : [...ora.filter((x) => qui.includes(x) || !gruppi.has(GRUPPO.get(x))), ...qui.filter((n) => !ora.includes(n))];
      if (dopo.join(' ') === ora.join(' ')) continue;
      // Come fa bach con i suoi tasti: il segno sta sulla nota più alta dell'accordo.
      m.push('unsel all', `sel chord ${sigla(a)}`, 'eraseslot 22');
      if (dopo.length) m.push('unsel all', `sel note ${sigla(a)} ${a.note.length}`, `setslot [22 ${dopo.join(' ')}]`);
    }
    return esegui([...(!togli && nomi.some((n) => DEFINITI[n]) ? definizioni(base) : []), ...m], scelti);
  }
  const legate = () => { const l = note(); return l.length > 0 && suoni(l).some((c) => c.length > 1); };
  function testa(nome) {
    // Quelle pronte si definiscono nel brano la prima volta, come una testa fatta nella finestra «Edit Noteheads».
    const pronta = PRONTE.find((t) => t.nome === nome), elenco = base.teste?.elenco() ?? [];
    if (pronta && base.teste && !elenco.some((t) => t.nome === nome)) { const r = base.teste.salva([...elenco, { ...pronta }]); if (!r.ok) return no(r.errore); }
    const propria = !TESTE.some(([n]) => n === nome);
    if (propria && !base.teste?.elenco().some((t) => t.nome === nome)) return no(`unknown notehead: ${nome}`);
    const scelti = note(); if (!scelti.length) return no('Select one or more notes first');
    return esegui([nome === 'default' ? 'eraseslot 23' : `setslot [23 ${propria ? `"${nome}"` : nome}]`], scelti);
  }
  // Dopo l'azione resta scelto ciò che lo era.
  function esegui(messaggi, scelti) {
    const r = base.azione(messaggi); if (r.ok) base.scegli(scelti); return r;
  }
  const segni = { articola, legate, testa, definizioni: () => definizioni(base) };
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
  p.addEventListener('mousedown', (e) => e.preventDefault()); p.addEventListener('click', f); return p;
}

// La corona nell'ascolto: quanti secondi in più si resta, per tipo (0 = ignorata). «ferm» è quella di bach.
const TIPI = { fermshort: 'short', fermup: 'normal', ferm: 'normal', fermata: 'normal', fermlong: 'long' };
export function soste(base) {
  const { motore, oggetto } = base, secondi = { short: 2, normal: 4, long: 6 };
  function elenco() {
    // «dump body» si legge senza avvisi di cambiamento, a differenza di base.musica().
    const testo = (motore.chiedi(oggetto, 'dump body') ?? []).map(([, t]) => t).join(' ');
    if (!/\bferm(up|short|long|ata)?\b/.test(testo)) return [];
    const musica = leggiMusicaFermo(testo), fine = new Map();
    for (const [voce, suoni] of Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce)) {
      const scritti = musica[voce - 1].flatMap((m) => m.accordi).filter((a) => !a.pausa);
      suoni.forEach((a, i) => {
        const d = Math.max(0, ...(scritti[i]?.note ?? []).flatMap((n) => n.slot.get(22) ?? []).flat(9).map((x) => secondi[TIPI[x]] ?? 0));
        if (d) { const t = Math.round(a.onset + a.durata); fine.set(t, Math.max(fine.get(t) ?? 0, d * 1000)); }
      });
    }
    return [...fine].map(([t, d]) => ({ t, d }));
  }
  // Senza argomento dice i secondi, con un numero li cambia.
  return (tipo, v) => {
    if (v === undefined) return tipo ? secondi[tipo] : elenco;
    if (!(v >= 0 && v <= 60)) return { ok: false, errore: 'A fermata takes from 0 to 60 extra seconds' };
    secondi[tipo] = v; base.ascolto?.cambio(oggetto); return { ok: true, errore: '' };
  };
}

export function attacca(base) {
  const corona = soste(base), elenco = corona(), mia = (o) => (o === base.oggetto ? elenco() : []);
  base.corona = corona; base.ascolto?.soste.push(mia);
  const segni = creaSegni(base), via = Object.entries(TASTI).map(([t, f]) => base.aggiungiTasto(t, () => { f(segni); })), b = barraDi(base);
  let z = false;
  const guarda = (e) => { if (e.type === 'blur' || e.key === 'Meta') z = false; else if (e.code === 'KeyZ' || /^z$/i.test(e.key)) z = e.type === 'keydown' && !e.metaKey && !e.ctrlKey && !e.altKey; };
  const legato = (nomi, vale) => () => { if (!vale() || !segni.legate()) return false; segni.articola(...nomi); return true; };
  for (const [t, nomi] of Object.entries(DI_BACH)) {
    via.push(base.aggiungiTasto(t, legato(nomi, () => true)));
    if (!t.endsWith('Z')) via.push(base.aggiungiTasto(t.replace('Alt+', ''), legato(nomi, () => z)));
  }
  via.push(base.aggiungiTasto('F', () => { if (!z) return false; segni.articola('fermup'); }));
  if (base.riquadro) for (const t of ['keydown', 'keyup', 'blur']) { addEventListener(t, guarda, true); via.push(() => removeEventListener(t, guarda, true)); }
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    for (const [n, titolo, segno] of ARTICOLAZIONI) gruppo.append(pulsante(segno, titolo, () => segni.articola(n), true));
    const s = document.createElement('select'); s.setAttribute('aria-label', 'Notehead'); s.title = 'Notehead'; s.style.height = '28px';
    s.append(new Option('Notehead…', ''), ...TESTE.map(([n, t]) => new Option(t, n)), new Option('Ornate X', 'ornate x'), new Option('Old diamond', 'old diamond'));
    // Le teste del brano si rileggono ogni volta che si apre l'elenco.
    const proprie = document.createElement('optgroup'); proprie.label = 'Custom';
    const riempi = () => { proprie.replaceChildren(...(base.teste?.elenco() ?? []).filter((t) => !PRONTE.some((p) => p.nome === t.nome)).map((t) => new Option(t.nome, t.nome))); if (proprie.childElementCount) s.insertBefore(proprie, s.lastChild); else proprie.remove(); };
    s.append(new Option('Edit noteheads…', '+edit'));
    for (const e of ['pointerdown', 'focus']) s.addEventListener(e, riempi);
    s.addEventListener('change', () => { const v = s.value; s.value = ''; if (v === '+edit') { base.teste?.apri(); return; } if (v) segni.testa(v); base.riquadro.tela.focus({ preventScroll: true }); });
    b.append(gruppo, s); via.push(() => { gruppo.remove(); s.remove(); });
  }
  return () => { via.forEach((f) => f()); fatti.delete(base); const i = base.ascolto?.soste.indexOf(mia) ?? -1; if (i >= 0) base.ascolto.soste.splice(i, 1); delete base.corona; };
}
