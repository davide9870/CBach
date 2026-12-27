// popover.js — il campo di testo sul punto scelto: Invio conferma, Esc annulla, un errore
// si vede e non cambia nulla. Ciò che si scrive lo controlla e lo traduce testi.js.
// Qui non c'è nulla di bach: il collegamento con l'editor è l'oggetto «editor»:
//   contesto()        ciò che serve a testi.js (vedi là)
//   esegui(messaggi)  → { ok, errore }: un solo passo di annulla, oppure niente
//   chiama(nome, …)   → { ok, errore }: funzione di un'altra parte dell'editor
//   posizione(punto)  → { x, y } in punti sopra la tela, dove mettere il campo
//   casa, tela        l'elemento che contiene il campo e quello a cui torna il fuoco
import { POPOVER } from './testi.js';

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
      if (fatto?.ok !== false && r.tuttoIlBrano) editor.avviso?.('Applied to the whole piece');
    } catch (e) { return e.message || 'It did not work'; }
    return fatto?.ok === false ? fatto.errore || 'bach refused it: nothing changed' : '';
  }

  function apri(definizione) {
    chiudi();
    const { x, y } = editor.posizione(editor.contesto().punto) ?? { x: 8, y: 0 };   // punto fuori vista
    const scatola = document.createElement('div'), campo = document.createElement('input'), nota = document.createElement('div');
    scatola.className = 'cbach-popover';
    scatola.style.cssText = 'position:absolute;z-index:5;display:flex;flex-direction:column;gap:3px;padding:5px 6px;background:#fff;color:#111;border:1px solid #888;border-radius:6px;box-shadow:0 2px 8px #0003;font:12px/1.3 system-ui,sans-serif';
    const titolo = document.createElement('label');
    titolo.textContent = definizione.nome;
    campo.setAttribute('aria-label', definizione.nome);
    campo.placeholder = definizione.esempio;
    campo.autocomplete = 'off'; campo.spellcheck = false; campo.autocapitalize = 'off';
    campo.style.cssText = 'width:150px;font:13px system-ui,sans-serif;padding:2px 4px';
    nota.setAttribute('role', 'alert');
    nota.style.cssText = 'color:#b00020;max-width:200px';
    scatola.append(titolo, campo, nota);
    editor.casa.append(scatola);
    // Il campo resta dentro il riquadro anche vicino ai bordi.
    scatola.style.left = `${Math.max(0, Math.min(x, editor.casa.clientWidth - scatola.offsetWidth))}px`;
    scatola.style.top = `${y - scatola.offsetHeight - 6 >= 0 ? y - scatola.offsetHeight - 6 : y + 60}px`;   // senza posto sopra, sotto il rigo
    aperto = { scatola, campo, nota, definizione };

    // I tasti scritti nel campo non devono arrivare a bach né all'editor.
    for (const tipo of ['keydown', 'keyup', 'keypress', 'pointerdown', 'dblclick'])
      scatola.addEventListener(tipo, (e) => e.stopPropagation());
    campo.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); chiudi(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const errore = conferma(definizione, campo.value);
        if (errore) { nota.textContent = errore; campo.select(); } else chiudi();
      }
    });
    campo.addEventListener('input', () => { nota.textContent = ''; });
    campo.focus({ preventScroll: true });
  }

  return { apri: (nome) => apri(POPOVER.find((p) => p.nome === nome || p.tasto === nome)), chiudi, aperto: () => aperto?.definizione.nome ?? null, tasti: POPOVER.map((p) => [p.tasto, () => apri(p)]) };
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
