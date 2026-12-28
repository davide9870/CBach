// popover.js — il campo di testo sul punto scelto: Invio conferma, Esc annulla, un errore
// si vede e non cambia nulla. Ciò che si scrive lo controlla e lo traduce testi.js.
// Qui non c'è nulla di bach: il collegamento con l'editor è l'oggetto «editor»:
// Lo riempie «attacca», in fondo, con la base dell'editor.
//   contesto()        ciò che serve a testi.js (vedi là)
//   esegui(messaggi)  → { ok, errore }: un solo passo di annulla, oppure niente
//   chiama(nome, …)   → { ok, errore }: funzione di un'altra parte dell'editor
//   posizione(punto)  → { x, y } in punti sopra la tela, dove mettere il campo
//   casa, tela        l'elemento che contiene il campo e quello a cui torna il fuoco
import { POPOVER } from './testi.js';
import { segni, TRASPORTATI } from './filtro.js';
import { trascinaDinamiche, velocitaDopoTaglio } from './dinamiche.js';
import { leggi } from '../script/llll.js';
import { proteggi } from '../condividi.js';

// Le funzioni delle altre parti che il popover sa usare.
const ALTRE = ['gruppo', 'cambiaMetro', 'cambiaChiave', 'ottava', 'cambiaArmatura', 'glissando', 'tremolo'];

export function creaPopover(editor) {
  let aperto = null;

  function chiudi() {
    if (!aperto) return;
    const { scatola } = aperto; aperto = null;
    scatola.remove();
    editor.tela.focus({ preventScroll: true });
  }

  // Ciò che succede a Invio; risponde il testo dell'errore, o '' se è andata.
  function conferma(definizione, testo) {
    let fatto;
    try {
      const r = definizione.leggi(testo, editor.contesto());
      if (r.errore) return r.errore;
      fatto = r.chiama ? editor.chiama(...r.chiama) : editor.esegui(r.messaggi);
      if (fatto?.ok !== false) {
        if (r.tuttoIlBrano) editor.avviso?.('Applied to the whole piece');
        else if (r.chiama && fatto?.avvisi?.length) editor.avviso?.(fatto.avvisi.join(' '));   // fatto, ma qualcosa si è perso
      }
    } catch (e) { return e.message || 'It did not work'; }
    return fatto?.ok === false ? fatto.errore || 'bach refused it: nothing changed' : '';
  }

  function apri(definizione, valore = '') {
    chiudi();
    const { x, y } = editor.posizione(editor.contesto().punto) ?? { x: 8, y: 0 };   // punto fuori vista
    const scatola = document.createElement('div'), campo = document.createElement('input'), nota = document.createElement('div');
    scatola.className = 'cbach-popover';
    scatola.style.cssText = 'position:absolute;z-index:50;display:flex;flex-direction:column;gap:3px;padding:5px 6px;background:#fff;color:#111;border:1px solid #888;border-radius:6px;box-shadow:0 2px 8px #0003;font:12px/1.3 system-ui,sans-serif';
    const titolo = document.createElement('label');
    titolo.textContent = definizione.nome;
    campo.setAttribute('aria-label', definizione.nome);
    campo.placeholder = definizione.esempio;
    campo.autocomplete = 'off'; campo.spellcheck = false; campo.autocapitalize = 'off';
    campo.style.cssText = 'width:150px;font:13px system-ui,sans-serif;padding:2px 4px';
    nota.setAttribute('role', 'alert'); campo.value = valore;
    // Il menù di completamento: si filtra con ciò che si scrive; frecce per scegliere, Invio o Tab, o un clic.
    const menu = document.createElement('div'), contesto = editor.contesto(), tutte = definizione.voci?.(contesto) ?? [];
    menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Suggestions'); menu.style.cssText = 'max-height:132px;overflow:auto;display:flex;flex-direction:column';
    let viste = [], scelta = -1;
    const mostra = () => {
      const q = campo.value.trim().toLowerCase(), dove = (v) => (v.cerca ? `${v.testo} ${v.cerca}` : v.testo).toLowerCase(), peso = (v) => (v.testo.toLowerCase().startsWith(q) ? 2 : Number(dove(v).split(' ').some((p) => p.startsWith(q))));
      viste = tutte.filter((v) => dove(v).includes(q) && v.testo.trim().toLowerCase() !== q).sort((a, b) => peso(b) - peso(a)); scelta = -1;
      menu.replaceChildren(...viste.map((v) => {
        const riga = document.createElement('div'), sotto = document.createElement('span'); riga.setAttribute('role', 'option'); riga.textContent = v.testo.trim();
        sotto.textContent = v.dice ? `  ${v.dice}` : ''; sotto.style.cssText = 'color:#777;font-size:11px'; riga.append(sotto); riga.style.cssText = 'padding:1px 4px;cursor:pointer;white-space:nowrap';
        riga.addEventListener('pointerdown', (e) => { e.preventDefault(); prendi(v); }); return riga;
      }));
    };
    const segna = (i) => { scelta = i; [...menu.children].forEach((r, k) => { r.setAttribute('aria-selected', String(k === i)); r.style.background = k === i ? '#dce8fb' : ''; }); menu.children[i]?.scrollIntoView({ block: 'nearest' }); };
    // Una voce che vuole un valore («velocity ») riempie il campo e aspetta; le altre si eseguono.
    const prendi = (v) => { campo.value = v.testo; nota.textContent = ''; if (v.testo.endsWith(' ')) { mostra(); campo.focus(); } else esegui(); };
    const esegui = () => { const errore = conferma(definizione, campo.value); if (errore) { nota.textContent = errore; campo.select(); } else chiudi(); };
    nota.style.cssText = 'color:#b00020;max-width:200px';
    scatola.append(titolo, campo, nota, menu);
    mostra();
    // Fisso sulla finestra: il riquadro è basso e taglierebbe il menù. Sopra il punto se c'è posto, altrimenti sotto il rigo.
    const r = editor.casa.getBoundingClientRect(), alto = scatola.offsetHeight, sopra = r.top + y - alto - 6;
    scatola.style.position = 'fixed';
    scatola.style.left = `${Math.max(0, Math.min(r.left + x, window.innerWidth - scatola.offsetWidth - 4))}px`;
    scatola.style.top = `${Math.max(0, Math.min(sopra >= 0 ? sopra : r.top + y + 60, window.innerHeight - alto - 4))}px`;
    editor.casa.append(scatola);
    aperto = { scatola, campo, nota, definizione };

    // I tasti scritti nel campo non devono arrivare a bach né all'editor.
    for (const tipo of ['keydown', 'keyup', 'keypress', 'pointerdown', 'dblclick'])
      scatola.addEventListener(tipo, (e) => e.stopPropagation());
    campo.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); chiudi(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (viste.length) segna(e.key === 'ArrowDown' ? (scelta + 1) % viste.length : (scelta <= 0 ? viste.length : scelta) - 1); }
      else if (e.key === 'Tab' && viste.length) { e.preventDefault(); const v = viste[Math.max(0, scelta)]; campo.value = v.testo; mostra(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (viste[scelta]) prendi(viste[scelta]); else esegui(); }
    });
    campo.addEventListener('input', () => { nota.textContent = ''; mostra(); });
    campo.focus({ preventScroll: true }); campo.select();
  }

  const trova = (nome) => POPOVER.find((p) => p.nome === nome || p.tasto === nome);
  // esegui: come scrivere nel campo e premere Invio, senza aprirlo; risponde l'errore, o ''.
  return { apri: (nome, valore) => apri(trova(nome), valore), esegui: (nome, testo) => conferma(trova(nome), testo), chiudi, aperto: () => aperto?.definizione.nome ?? null, tasti: POPOVER.map((p) => [p.tasto, () => apri(p)]) };
}

// «Lento», «rit.»: marker di bach nascosti (showmarkers 0) con nome [tempotext "…"],
// scritti dalla pagina sopra il rigo. «testo» è la risposta a «dump markers» o l'intestazione.
export function testiDiTempo(testo) {
  const trovati = [];
  const re = /\[\s*(\d+)\s+(\d+)\s+(-?[\d./]+)\s*\]\s*\[\s*tempotext\s+("(?:[^"\\]|\\.)*"|[^\s\[\]]+)\s*\]/g;
  for (const m of testo.matchAll(re)) {
    const [n, d = 1] = m[3].split('/').map(Number);
    const scritta = m[4].startsWith('"') ? m[4].slice(1, -1).replace(/\\(.)/g, '$1') : m[4];
    trovati.push({ voce: Number(m[1]), misura: Number(m[2]), pos: [n, d], testo: scritta });
  }
  return trovati;
}
export function disegnaTesti(ctx, testi, posizione) {
  ctx.fillStyle = '#000';
  ctx.font = 'italic bold 14px "Times New Roman", serif';
  ctx.textBaseline = 'bottom';
  for (const t of testi) {
    const p = posizione({ voce: 1, misura: t.misura, pos: t.pos });
    if (p) ctx.fillText(t.testo, p.x, p.y - 14);
  }
}

// Con «showmarkers 0» bach nasconde tutti i marker: quelli della persona li ridisegna la
// pagina (si vedono, ma non si trascinano). Quelli dell'editor (testi, chiavi…) restano suoi.
const DELL_EDITOR = /^(tempotext$|chiave-|clef-|armatura-|key-|timesig-)/;
export function altriMarker(testo) {
  if (!testo) return [];
  const elenco = leggi(testo).find((e) => Array.isArray(e) && e[0] === 'markers')?.slice(1) ?? [];
  return elenco.flatMap(([dove, nome]) => {
    const parole = [nome].flat(9);
    if (!Array.isArray(dove) || dove.length < 3 || DELL_EDITOR.test(parole[0] ?? '')) return [];
    const [n, d = 1] = String(dove[2]).split('/').map(Number);
    return [{ voce: Number(dove[0]), misura: Number(dove[1]), pos: [n, d], testo: parole.join(' ').replace(/^"|"$/g, '') }];
  });
}

// ---- Il collegamento con base.js

// Da come base.js legge la musica a come la vuole testi.js.
export function vociDa(musica) {
  return musica.map((v) => v.map((m) => ({
    metro: { sopra: m.metro[0], sotto: Number(m.metro[1]) },
    accordi: m.accordi.map((a) => ({ indice: a.indice, pos: a.posizione, dur: a.durata, pausa: a.pausa, acciaccatura: a.grazia, note: a.note.length,
      slot: { 20: a.slot.get(20), 22: a.note.length ? [...new Set(a.note.flatMap((n) => n.slot.get(22) ?? []))] : a.slot.get(22), 24: a.note.flatMap((n) => n.slot.get(24) ?? []) } })),
  })));
}

export function attacca(base) {
  const { riquadro, motore, oggetto } = base;
  if (!riquadro) return undefined;
  // Respiro e cesura li definisce la parte C (segni.js): se c'è, le definizioni vanno davanti.
  let definizioni = () => [];
  import('./segni.js').then((m) => { definizioni = () => m.definizioni(base); }, () => {});
  const nomi = (attributo) => String(motore.leggi(oggetto, attributo)).split(' ').filter(Boolean);
  // Il punto: il primo accordo scelto, altrimenti il cursore, altrimenti l'inizio.
  function punto() {
    const s = base.scelta()[0], p = s ?? base.punto() ?? { voce: 1, misura: 1, posizione: [0, 1] };
    return { voce: p.voce, misura: p.misura, posizione: p.posizione };
  }
  // Chiavi e armature che valgono per tutto il brano: quelle della musica vera.
  const delBrano = (nome) => new RegExp(`\\[\\s*${nome}\\s+([^\\[\\]]+?)\\s*\\]`).exec(base.testo())?.[1].split(/\s+/) ?? nomi(nome);

  const nomiSlot = () => {
    const testata = leggi(base.testo()).find((e) => Array.isArray(e) && e[0] === 'slotinfo')?.slice(1) ?? [];
    const nomi = new Map(testata.map((x) => [Number(x[0]), [x.find((e) => Array.isArray(e) && e[0] === 'name')?.slice(1) ?? []].flat(9).join(' ').replace(/^"|"$/g, '')]));
    return Array.from({ length: 30 }, (_, i) => [i + 1, nomi.get(i + 1) ?? '']);
  };
  // La finestra di uno slot, sulla prima nota scelta.
  base.apriSlot = (n, a) => {
    motore.invia(oggetto, 0, 'unsel all'); motore.invia(oggetto, 0, `sel chord ${a.voce} ${a.misura} ${a.indice}`); motore.invia(oggetto, 0, `openslotwin ${n}`);
    motore.avanza(0); base.ridisegna(); return { ok: true };
  };
  // bach non annulla le impostazioni, salvo quelle che viaggiano con la musica.
  const imposta = (nome, valore) => {
    if (TRASPORTATI.has(nome)) return base.azione([`${nome} ${valore}`], { muto: true });
    const prima = String(motore.leggi(oggetto, nome));
    try { motore.cambia(oggetto, nome, valore); motore.avanza(0); } catch (e) { return { ok: false, errore: e.message }; }
    base.ridisegna(); return { ok: true, avvisi: [String(motore.leggi(oggetto, nome)) === prima ? `${nome} is already ${prima}` : `${nome}: was ${prima} (not undoable)`] };
  };
  base.attributoScore = imposta;
  base.attributoRigo = (nome, valore, voci) => {
    const quante = base.musica().length, ora = String(motore.leggi(oggetto, nome) ?? '').match(/"[^"]*"|\S+/g) ?? [];
    const vuoto = nome === 'voicenames' ? '""' : nome === 'stafflines' ? '5' : '1';
    const lista = Array.from({ length: quante }, (_, i) => ora[i] ?? ora.at(-1) ?? vuoto);
    for (const v of voci) lista[v - 1] = nome === 'voicenames' && /\s/.test(valore) ? `"${valore.replaceAll('"', '')}"` : valore;
    return imposta(nome, lista.join(' '));
  };
  const editor = {
    casa: riquadro.tela.parentElement, tela: riquadro.tela,
    contesto() {
      const p = punto();
      return {
        punto: { voce: p.voce, misura: p.misura, pos: p.posizione },
        scelta: base.scelta(), voci: vociDa(base.musica()), chiavi: delBrano('clefs'), armature: delBrano('keys'),
        pronte: new Set([...ALTRE.filter((n) => base.offerto(n)), ...(base.scorrimento?.togliMisure ? ['misure'] : [])]), articolazioni: segni, tecniche: base.tecniche?.elenco() ?? [], slot: nomiSlot(), attributi: motore.attributi(oggetto).filter((a) => a.categoria && !a.alias_di && !a.sola_lettura).map((a) => a.nome),
        ottavaScelta: !!base.chiavi?.ottavaScelta?.(),
      };
    },
    esegui(messaggi) {
      // «showmarkers» è un'impostazione della vista: sta fuori dal passo di annulla.
      const vista = messaggi.filter((m) => m.startsWith('showmarkers '));
      const resto = messaggi.filter((m) => !vista.includes(m));
      const prima = resto.some((m) => /^setslot \[22 .*\b(breath|caesura)\b/.test(m)) ? definizioni() : [];
      const r = base.azione([...prima, ...resto], { muto: true });
      if (r.ok) for (const m of vista) motore.cambia(oggetto, 'showmarkers', m.split(' ')[1]);
      base.ridisegna();
      return r;
    },
    chiama: (nome, primo, ...altri) => (/Misure$|^togliMetro$/.test(nome) ? base.scorrimento : base)[nome](nome === 'cambiaChiave' ? punto() : primo, ...altri, { muto: true }),   // l'errore lo mostra il campo
    posizione() { const q = base.posto(punto()); return q && { x: q.x, y: q.y0 }; },
    avviso: (t) => base.avvisa(t),
  };
  const popover = base.popover = creaPopover(editor);
  const via = popover.tasti.map(([tasto, apri]) => base.aggiungiTasto(tasto, apri));
  via.push(...velocitaDopoTaglio(base, proteggi));
  via.push(base.aggiungiDisegno((ctx, larga, alta) => {
    const marker = (motore.chiedi(oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ');
    const dove = (p) => { const q = base.posto({ voce: p.voce, misura: p.misura, posizione: p.pos }); return q && { x: q.x, y: q.y0, y1: q.y1 }; };
    const testi = testiDiTempo(marker);
    if (testi.length) disegnaTesti(ctx, testi, dove);
    if (motore.leggi(oggetto, 'showmarkers') !== '0' || !/tempotext|chiave-|timesig-/.test(marker)) return;
    ctx.strokeStyle = ctx.fillStyle = '#7a5c00'; ctx.lineWidth = 1; ctx.font = '11px Arial, Helvetica, sans-serif'; ctx.textBaseline = 'bottom';
    for (const t of altriMarker(marker)) {
      const p = dove(t); if (!p) continue;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 26); ctx.lineTo(p.x, p.y1); ctx.stroke(); ctx.fillText(t.testo, p.x + 3, p.y - 18);
    }
  }));
  via.push(base.aggiungiDisegno(trascinaDinamiche(base)));
  via.push(base.su('acceso', (si) => { if (!si) popover.chiudi(); }));
  return () => { popover.chiudi(); via.forEach((f) => f()); delete base.popover; };
}
