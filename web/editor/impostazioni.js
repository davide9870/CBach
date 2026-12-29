// impostazioni.js — un file con tutto ciò che si può regolare: teste personalizzate, playing techniques, opzioni
// dell'editor e vista dello score. La musica non c'è: resta nel file di bach. Si salva e si carica a mano.
//
//   base.impostazioni.leggi()          l'oggetto da salvare
//   base.impostazioni.applica(dati)    { ok, errore, avvisi }; teste e tecniche si aggiungono a quelle del brano,
//                                      a parità di nome vince il file
import { consegna } from '../documento.js';
import { barraDi, pulsante } from './segni.js';
import { leggiDistanze, scriviDistanze } from './disposizione.js';

const FORMATO = 'cbach-settings', VERSIONE = 1;
// Attributi di bach che riguardano la vista.
export const VISTA = ['clefs', 'zoom', 'vzoom', 'voicespacing', 'inset', 'spacingtype', 'notationfont', 'showmeasurenumbers', 'showaccidentalspreferences', 'tonedivision', 'dynamicsaffectspacing'];

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  const suono = () => { for (let e = base.riquadro?.tela; e; e = e.parentElement) { const s = e.querySelector?.('select[aria-label="Sound"]'); if (s) return s; } return null; };
  function leggi() {
    const gliss = base.glissando?.parte, griglia = base.inserimento?.leggiGriglia();
    return {
      format: FORMATO, version: VERSIONE,
      noteheads: base.teste?.elenco() ?? [],
      playingTechniques: (base.tecniche?.elenco() ?? []).map(({ nome, breve, font, codice, sotto, ordine = 0 }) => ({ nome, breve, font, codice, sotto, ordine })),
      editor: { dorico: base.acceso, grid: griglia, glissandoEarly: gliss?.anticipo() ?? null, wavySpeed: base.linee?.velocita() ?? null, forceDuration: !!base.forza?.attivo, fermatas: base.corona ? { short: base.corona('short'), normal: base.corona('normal'), long: base.corona('long') } : null },
      distances: leggiDistanze(),   // in spazi del rigo: «fromStaff» il minimo dal rigo, «gap» il vuoto dal segno più interno
      score: { ...Object.fromEntries(VISTA.map((n) => [n, motore.leggi(oggetto, n)]).filter(([, v]) => v !== null)), ...(suono() ? { sound: suono().value } : {}) },
    };
  }
  function applica(dati) {
    const no = (errore) => { base.avvisa(errore); return { ok: false, errore, avvisi: [] }; };
    if (dati?.format !== FORMATO) return no('This is not a cbach settings file');
    if (!(dati.version <= VERSIONE)) return no('This settings file is from a newer version');
    const avvisi = [], unisci = (ora, nuove) => { const n = new Set(nuove.map((t) => t.nome)); return [...ora.filter((t) => !n.has(t.nome)), ...nuove]; };
    for (const [chiave, parte, cosa] of [['noteheads', base.teste, 'Noteheads'], ['playingTechniques', base.tecniche, 'Playing techniques']]) {
      const nuove = Array.isArray(dati[chiave]) ? dati[chiave].filter((t) => typeof t?.nome === 'string') : [];
      if (!nuove.length || !parte) continue;
      // Le stringhe finiscono in un messaggio a bach: chi controlla sono le stesse regole delle finestre.
      const r = parte.salva(unisci(parte.elenco(), nuove.map((t) => chiave === 'noteheads'
        ? { nome: t.nome, nera: Number(t.nera) | 0, bianca: Number(t.bianca) | 0, intera: Number(t.intera) | 0 }
        : { nome: t.nome, breve: String(t.breve ?? ''), font: t.font === 'November for bach' ? t.font : 'Bravura', codice: Number(t.codice) | 0, sotto: !!t.sotto, ordine: Math.max(0, Math.min(99, Number(t.ordine) | 0)) })));
      if (!r.ok) avvisi.push(`${cosa}: ${r.errore}`);
    }
    const score = dati.score ?? {};
    for (const n of VISTA) {
      const v = score[n];
      if (typeof v !== 'string' || !/^[\w .\-#+\[\]]{0,200}$/.test(v) || v === motore.leggi(oggetto, n)) continue;
      motore.cambia(oggetto, n, v);
    }
    const s = suono(); if (s && (score.sound === 'sine' || score.sound === 'piano')) { s.value = score.sound; s.dispatchEvent(new Event('change')); }
    if (dati.distances) { scriviDistanze(dati.distances); base.spazio?.chiedi(); }
    const e = dati.editor ?? {};
    if (e.grid) base.inserimento?.impostaGriglia(e.grid.visibile, e.grid.unita);
    if (Number.isFinite(e.glissandoEarly) && base.glissando?.parte) { const scelti = base.scelta(); base.scegli([]); const r = base.glissando.parte.anticipo(e.glissandoEarly); base.scegli(scelti); if (!r.ok) avvisi.push(`Glissando: ${r.errore}`); }
    if (Number.isFinite(e.wavySpeed) && base.linee) { const r = base.linee.velocita(e.wavySpeed); if (!r.ok) avvisi.push(`Wavy line: ${r.errore}`); }
    for (const t of ['short', 'normal', 'long']) if (Number.isFinite(e.fermatas?.[t]) && base.corona) { const r = base.corona(t, e.fermatas[t]); if (!r.ok) avvisi.push(r.errore); }
    if (typeof e.forceDuration === 'boolean') base.forza?.accendi(e.forceDuration);
    base.ridisegna(); base.riquadro?.chiedi();
    if (e.dorico === false) base.accendi(false);
    if (avvisi.length) base.avvisa(avvisi.join(' · '));
    return { ok: !avvisi.length, errore: avvisi.join(' · '), avvisi };
  }
  base.impostazioni = { leggi, applica };

  const b = barraDi(base);
  if (b) {
    const file = document.createElement('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true; file.setAttribute('aria-label', 'Settings file');
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      let dati; try { dati = JSON.parse(await f.text()); } catch { base.avvisa('This is not a cbach settings file'); return; }
      if (applica(dati).ok) base.avvisa('Settings loaded');
    });
    const salva = pulsante('Save settings', 'Save settings to a file: noteheads, playing techniques, editor and view options', async () => {
      try { base.avvisa(`${await consegna('cbach-settings.json', new TextEncoder().encode(JSON.stringify(leggi(), null, 2)))} saved`); }
      catch (e) { if (e.code !== 'declined') base.avvisa(`Not saved: ${e.message}`); }
    });
    const carica = pulsante('Load settings', 'Load a settings file', () => file.click());
    b.append(salva, carica, file); via.push(() => { salva.remove(); carica.remove(); file.remove(); });
  }
  return () => { via.forEach((f) => f()); delete base.impostazioni; };
}
