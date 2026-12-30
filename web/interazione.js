// interazione.js — mouse, tastiera, menu, campi di testo, cursori e inspector di
// bach nella pagina. Traduce gli eventi del browser per ponte.h; che cosa fa ogni
// tasto lo decide bach. L'unica traduzione di shortcut è SOSTITUZIONI.
import { creaRiquadro } from './riquadro.js';

const SHIFT = 1, CMD = 2, CTRL = 4, ALT = 8, BLOCMAIUSC = 16;
const ENTRA = 0, MUOVE = 1, ESCE = 2, GIU = 3, TRASCINA = 4, SU = 5, DOPPIO = 6, ROTELLA = 7;
const MENU = 0, TESTO = 1, VIA_TESTO = 2, CURSORE = 3, INSPECTOR = 4, VIA_INSPECTOR = 5;
const TASTI = Object.fromEntries(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab', 'Escape', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown'].map((n, i) => [n, 0x110000 + i]));
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);

// Shortcut che non arrivano alla pagina, T in Chrome e 2 … 9 nell'app Claude: Ctrl al posto di Cmd
// (doc/SHORTCUT.md, sezione 1). La combinazione originale resta valida dove arriva.
const SOSTITUZIONI = { score: [{ tasto: 't', da: CTRL, a: CMD }, { tasto: 't', da: CTRL | SHIFT, a: CMD | SHIFT },
  ...[...'23456789'].map((tasto) => ({ tasto, da: CTRL, a: CMD }))] };
// Combinazioni di bach che il browser userebbe per altro: non gli arrivano mai,
// nemmeno quando bach in quel momento non ha nulla da fare.
const MAI_ALLA_PAGINA = /^(Arrow.*|Backspace|Delete|[ acdfghijlpruvxyz2-9])$/;

const CSS = { none: 'none', arrow: 'default', wait: 'wait', ibeam: 'text', crosshair: 'crosshair', copying: 'copy', pointinghand: 'pointer', dragginghand: 'grabbing', resize_leftright: 'ew-resize', resize_updown: 'ns-resize', resize_fourway: 'move', resize_topedge: 'n-resize', resize_bottomedge: 's-resize', resize_leftedge: 'w-resize', resize_rightedge: 'e-resize', resize_topleftcorner: 'nw-resize', resize_toprightcorner: 'ne-resize', resize_bottomleftcorner: 'sw-resize', resize_bottomrightcorner: 'se-resize' };
const tele = new Set();      // il puntatore è uno solo: il cursore vale per tutti i riquadri
let cursore = 'default';

// Con Alt il Mac dà un simbolo al posto della lettera: serve la lettera del tasto.
// Negli artifact di Claude il browser non dice quale tastiera è: valgono i tasti
// già premuti senza Alt e, per il più, la sua posizione sulla tastiera italiana.
const visti = new Map();
let disposizione = null;
navigator.keyboard?.getLayoutMap?.().then((m) => { disposizione = m; }, () => {});
const FISICI = { Equal: '=', Minus: '-', BracketRight: '+', Period: '.', NumpadAdd: '+', NumpadSubtract: '-', NumpadDecimal: '.' };
function lettera(e) {
  if (e.key === '+') return '+';
  if (!e.altKey && e.key.length === 1) { if (!e.shiftKey) visti.set(e.code, e.key); return e.key.toLowerCase(); }
  const c = disposizione?.get(e.code) ?? visti.get(e.code) ?? FISICI[e.code] ?? /^(?:Key|Digit|Numpad)(\w)$/.exec(e.code)?.[1];
  return (c ?? (e.key.length === 1 ? e.key : '')).toLowerCase();
}

// Nell'app Claude Option e un clic aprono i commenti dell'artifact, e il gesto non
// arriva alla pagina. La Z tenuta premuta vale come Option, che resta valido.
// Se bach usa la Z (uno slot dell'utente), non arriva fin qui.
const OPTION = 'z';
let tieneZ = false;
const siScrive = (n) => n?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n?.tagName);
// Con Cmd premuto il Mac non avvisa quando si lascia una lettera, e una lettera tenuta premuta
// si ripete: la ripetizione non è un Cmd Z, una pressione nuova sì.
addEventListener('keydown', (e) => { if (tieneZ && !e.repeat && lettera(e) === OPTION) tieneZ = false; }, true);
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || lettera(e) !== OPTION || siScrive(e.target)) return;
  if (tieneZ) { e.preventDefault(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;   // Cmd Z resta annulla: la Z si preme per prima
  tieneZ = true; e.preventDefault();
});
addEventListener('keyup', (e) => { if (e.key === 'Meta' || lettera(e) === OPTION) tieneZ = false; });
addEventListener('blur', () => { tieneZ = false; });

const modificatori = (e) => (e.shiftKey ? SHIFT : 0) | (e.altKey || tieneZ ? ALT : 0) | (e.metaKey ? (MAC ? CMD : CTRL) : 0) | (e.ctrlKey ? (MAC ? CTRL : CMD) : 0) | (e.getModifierState?.('CapsLock') ? BLOCMAIUSC : 0);

// riquadro: quello di creaRiquadro. tipo: 'roll', 'score' o 'inspector'.
// selezione: l'elemento in cui mostrare l'inspector di bach; apri: chiamata quando va in primo piano.
export function creaInterazione(motore, riquadro, { tipo, selezione = null, apri = () => {} }) {
  const { tela, oggetto } = riquadro, casa = tela.parentElement, fine = new AbortController();
  const ascolta = (chi, nome, f, altro) => chi.addEventListener(nome, f, { signal: fine.signal, ...altro });
  let menu = null, campo = null, ispettore = null;
  if (getComputedStyle(casa).position === 'static') casa.style.position = 'relative';
  tela.tabIndex = 0; tela.setAttribute('role', 'application'); tela.setAttribute('aria-label', `bach.${tipo}`);
  tela.style.outline = 'none'; tela.style.touchAction = 'none'; tela.style.cursor = cursore; tele.add(tela);

  // ---- Mouse
  function manda(evento, e, tasto = 0, dx = 0, dy = 0, mod = modificatori(e)) {
    const r = tela.getBoundingClientRect();
    motore.mouse(oggetto, evento, e.clientX - r.left, e.clientY - r.top, tasto, mod, dx, dy); motore.avanza(0);
  }
  let premuto = 0, puntatore = null;
  // La tastiera va al riquadro sotto il puntatore, senza cliccare. Non la toglie a un testo che si
  // sta scrivendo (quello di bach, o un campo della pagina non vuoto), a un menu o a un trascinamento.
  function prendiTastiera(e) {
    const a = document.activeElement;
    if (e.pointerType === 'touch' || e.buttons || a === tela || document.querySelector('[role=menu]')) return;
    if (a?.dataset?.bachTesto !== undefined || (a?.matches?.('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])') && a.value) || a?.isContentEditable) return;
    tela.focus({ preventScroll: true });
  }
  ascolta(tela, 'pointerenter', (e) => { if (!premuto) { prendiTastiera(e); manda(ENTRA, e); } });
  ascolta(tela, 'pointerleave', (e) => { if (!premuto) manda(ESCE, e); });
  ascolta(tela, 'pointermove', (e) => { puntatore = e.pointerId; if (!premuto) prendiTastiera(e); manda(premuto ? TRASCINA : MUOVE, e, premuto); });
  function giu(e, tasto, id) {
    premuto = tasto; try { tela.setPointerCapture(id); } catch {}
    motore.disegna(oggetto);       // bach calcola le posizioni mentre disegna: devono essere quelle di adesso
    manda(GIU, e, premuto);
  }
  ascolta(tela, 'pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault(); tela.focus({ preventScroll: true });
    if (!premuto) giu(e, e.button === 2 ? 2 : 1, e.pointerId);
  });
  // Firefox su Mac, con Ctrl clic, non manda pointerdown (errore 1504210 di Mozilla): resta mousedown.
  // Negli altri casi il clic è già arrivato da pointerdown.
  ascolta(tela, 'mousedown', (e) => {
    if (!MAC || !e.ctrlKey || premuto) return;
    e.preventDefault(); tela.focus({ preventScroll: true }); giu(e, 1, puntatore);
  });
  const rilascia = (e) => { if (!premuto) return; const t = premuto; premuto = 0; manda(SU, e, t); };
  ascolta(tela, 'pointerup', rilascia); ascolta(tela, 'pointercancel', rilascia); ascolta(window, 'mouseup', rilascia);
  ascolta(tela, 'dblclick', (e) => manda(DOPPIO, e, 1));
  ascolta(tela, 'contextmenu', (e) => e.preventDefault());
  // La rotella muove la notazione sotto il puntatore, come in Max. Un gesto in verticale
  // che la notazione non può seguire resta alla pagina. Si decide all'inizio del gesto:
  // arrivati in fondo la pagina non parte da sola, e scorrendo la pagina la notazione non lo ruba.
  let ultimo = -Infinity, suo = false;
  // Il riquadro che scorre in verticale attorno allo score (finestra.js), se la musica non ci sta.
  const scorrevole = () => { const f = tela.closest('.finestra'); return f && f.scrollHeight > f.clientHeight + 1 ? f : null; };
  function spettaABach(e) {
    if (campo) return false;
    if (tipo === 'inspector') return document.activeElement === tela;
    if (scorrevole()) return true;   // lo score che non sta nel riquadro: la pagina resta ferma
    return e.metaKey || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || motore.scorre(oggetto, Math.sign(e.deltaY));
  }
  ascolta(window, 'wheel', (e) => {
    const qui = e.target === tela;
    if (!qui) suo = false; else if (e.timeStamp - ultimo > 200) suo = spettaABach(e);
    ultimo = e.timeStamp;
  }, { capture: true, passive: true });
  // Le misure fanno seguire il contenuto alle dita; con Cmd, o pizzicando, cambia lo zoom.
  ascolta(tela, 'wheel', (e) => {
    if (!suo) return;
    e.preventDefault();
    const u = e.deltaMode === 1 ? 16 : 1, zoom = e.metaKey || e.ctrlKey;
    // In verticale scorre il riquadro, salvo che bach voglia la rotella (finestra di uno slot); i due assi insieme.
    const f = zoom ? null : scorrevole(), giu = f && !motore.scorre(oggetto, Math.sign(e.deltaY));
    if (f && giu && riquadro.moto?.rotella(e.deltaX * u, e.deltaY * u)) return; else riquadro.moto?.ferma();
    if (giu) f.scrollTop += e.deltaY * u;
    if (giu && !e.deltaX) return;
    manda(ROTELLA, e, 0, -e.deltaX * u / 375, giu ? 0 : -e.deltaY * u / (zoom ? 60 : 15), zoom ? CMD | (e.shiftKey ? SHIFT : 0) : modificatori(e));
  }, { passive: false });

  // ---- Tastiera: solo quando il riquadro, o il suo campo di testo, ha il fuoco
  function tasto(e) {
    let mod = modificatori(e), codice = TASTI[e.key];
    const l = codice ? e.key : lettera(e);
    if (!codice) {
      if (!l || (l === OPTION && tieneZ)) return false;
      codice = l.codePointAt(0);
      if ((l === '=' || l === '+') && (mod & ALT) && (mod & SHIFT)) { codice = 43; mod &= ~SHIFT; }   // Alt + dove il più sta su =
      for (const s of SOSTITUZIONI[tipo] ?? []) if (l === s.tasto && (mod & ~BLOCMAIUSC) === s.da) mod = s.a;
    }
    const scrive = e.key.length === 1 && !(mod & (CMD | CTRL)) ? e.key.codePointAt(0) : 0;
    let usato = motore.tasto(oggetto, codice, mod, scrive);
    // Nell'inserimento lineare dello score bach dice «usato» per ogni tasto, anche per uno che non esiste.
    if (usato && l === OPTION && !(mod & (CMD | CTRL | ALT)) && !campo && motore.tasto(oggetto, 0xE000)) usato = false;
    motore.avanza(0);
    return usato || (!campo && MAI_ALLA_PAGINA.test(l) && (l.length > 1 || l === ' ' || !!(mod & CMD)));
  }
  ascolta(tela, 'keydown', (e) => {
    if (e.isComposing || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
    if (menu) { menu.tasto(e); return; }
    if (tasto(e)) { e.preventDefault(); e.stopPropagation(); }
  });
  ascolta(tela, 'focus', () => motore.fuoco(oggetto, true));
  ascolta(tela, 'blur', () => { if (!campo) motore.fuoco(oggetto, false); });

  // ---- Campo di testo
  function apriTesto(t) {
    chiudiTesto(false);
    const [sinistra, sopra, destra, sotto] = t.margini, [r, g, b, a] = t.colore;
    const c = campo = document.createElement(t.a_capo ? 'textarea' : 'input');
    c.value = t.testo; c.spellcheck = false; c.setAttribute('aria-label', 'Text');
    Object.assign(c.style, { position: 'absolute', boxSizing: 'border-box', margin: 0, padding: 0, border: 0, outline: 0, resize: 'none', overflow: 'hidden', background: 'transparent',
      left: `${sinistra}px`, top: `${sopra}px`, width: `${Math.max(20, tela.clientWidth - sinistra - destra)}px`, height: `${Math.max(t.corpo * 1.3, tela.clientHeight - sopra - sotto)}px`,
      font: `${t.corpo}px ${t.carattere ? `"${t.carattere}", ` : ''}Arial, sans-serif`, color: `rgba(${r * 255},${g * 255},${b * 255},${a})`, textAlign: t.allinea });
    if (t.in_basso) c.style.paddingTop = `${Math.max(0, parseFloat(c.style.height) - t.corpo * 1.3)}px`;
    c.addEventListener('input', () => motore.scrivi(oggetto, c.value));
    c.addEventListener('keydown', (e) => { e.stopPropagation(); if (!e.isComposing && tasto(e)) e.preventDefault(); });
    c.addEventListener('blur', () => { if (campo === c) { motore.fuoco(oggetto, false); motore.avanza(0); } });
    c.dataset.bachTesto = '';
    casa.append(c); c.focus({ preventScroll: true }); c.select();
  }
  function chiudiTesto(torna = true) {
    if (!campo) return;
    const c = campo, attivo = document.activeElement === c; campo = null; c.remove();
    if (torna && attivo) tela.focus({ preventScroll: true });
  }

  // ---- Inspector: un altro oggetto di bach, nel suo riquadro
  function apriInspector() {
    const o = motore.inspector(oggetto); if (!o) return;
    if (ispettore && ispettore.oggetto !== o) chiudiInspector();
    if (!ispettore) {
      const elemento = document.createElement('div'); elemento.style.cssText = 'position:relative;width:100%;height:100%;min-height:400px;overflow:hidden';
      (selezione ?? casa).append(elemento);
      const q = creaRiquadro(motore, o, elemento), i = creaInterazione(motore, q, { tipo: 'inspector' });
      ispettore = { oggetto: o, tela: q.tela, chiudi() { i.chiudi(); q.chiudi(); elemento.remove(); } };
    }
    if (daSe) return;
    apri();
    ispettore.tela.focus({ preventScroll: true });
  }
  // Con la scheda Selection davanti l'inspector si apre da sé alla prima selezione: è il
  // Cmd I di bach, ma la tastiera resta alla notazione. Poi è bach che segue la selezione.
  let daSe = false;
  function ispeziona() {
    if (!selezione?.offsetParent || ispettore || menu || campo || premuto) return;
    daSe = true;
    try { motore.tasto(oggetto, 105, CMD); motore.avanza(0); } finally { daSe = false; }
  }
  if (selezione) {
    ascolta(tela, 'pointerup', ispeziona);
    ascolta(tela, 'keyup', (e) => { if (e.key !== 'Escape') ispeziona(); });
    const occhio = new ResizeObserver(ispeziona); occhio.observe(selezione);   // la scheda viene davanti
    fine.signal.addEventListener('abort', () => occhio.disconnect());
  }
  function chiudiInspector() {
    if (!ispettore) return;
    const i = ispettore, attivo = i.tela === document.activeElement; ispettore = null; i.chiudi();
    if (attivo) tela.focus({ preventScroll: true });
  }

  const smetti = motore.su('richiesta', (o, cosa, testo) => {
    if (cosa === CURSORE && (o === oggetto)) {
      const c = JSON.parse(testo);
      cursore = CSS[c.nome] ?? `url("${motore.base}risorse/${c.nome}.png") ${c.x} ${c.y}, default`;
      for (const t of tele) t.style.cursor = cursore;
    }
    if (o !== oggetto) return;
    if (cosa === MENU) { const m = JSON.parse(testo), r = tela.getBoundingClientRect(); menu?.via(); menu = creaMenu(m.voci, r.left + m.x, r.top + m.y, (id) => { menu = null; motore.menu(oggetto, id); motore.avanza(0); if (!campo && !ispettore) tela.focus({ preventScroll: true }); }); }
    else if (cosa === TESTO) apriTesto(JSON.parse(testo));
    else if (cosa === VIA_TESTO) chiudiTesto();
    else if (cosa === INSPECTOR) apriInspector();
    else if (cosa === VIA_INSPECTOR) chiudiInspector();
  });
  return {
    tasto,
    chiudi() { smetti(); fine.abort(); menu?.via(); menu = null; chiudiTesto(false); chiudiInspector(); tele.delete(tela); },
  };
}

// ---- Menu. scelto(id) una volta sola; 0 se si chiude senza scegliere.
export function creaMenu(voci, x, y, scelto) {
  const fine = new AbortController(), radice = pannello(voci); let aperti = [radice], corrente = -1;
  function via() { fine.abort(); for (const p of aperti) p.remove(); aperti = []; }
  const chiudi = (id) => { via(); scelto(id); };
  function pannello(elenco) {
    const p = document.createElement('div'); p.setAttribute('role', 'menu');
    p.style.cssText = 'position:fixed;z-index:1000;min-width:140px;max-height:min(70vh,480px);overflow:auto;padding:4px 0;background:#fff;color:#1a1a1a;border:1px solid #999;box-shadow:0 2px 8px #0004;font:13px/1.5 Arial,Helvetica,sans-serif;user-select:none';
    for (const v of elenco) {
      const r = document.createElement('div'); p.append(r);
      if (v.linea) { r.setAttribute('role', 'separator'); r.style.cssText = 'height:1px;margin:4px 0;background:#ccc'; continue; }
      r.setAttribute('role', v.segno ? 'menuitemcheckbox' : 'menuitem'); if (v.segno) r.setAttribute('aria-checked', 'true');
      r.style.cssText = `display:flex;gap:16px;padding:1px 12px 1px 22px;position:relative;white-space:nowrap;${v.spenta ? 'color:#999' : 'cursor:default'}`;
      const t = document.createElement('span'); t.textContent = v.testo; t.style.flex = '1'; r.append(t);
      for (const [segno, stile] of [[v.segno && '✓', 'position:absolute;left:7px'], [v.voci && '▸', '']]) if (segno) { const s = document.createElement('span'); s.textContent = segno; s.style.cssText = stile; s.ariaHidden = 'true'; r.append(s); }
      r.voce = v;
      r.addEventListener('pointerenter', () => { scegliRiga(r); if (v.voci) apriSotto(r); });
      r.addEventListener('click', () => { if (v.spenta) return; if (v.voci) apriSotto(r); else chiudi(v.id); });
    }
    return p;
  }
  const righe = (p) => [...p.children].filter((r) => r.voce && !r.voce.spenta);
  function scegliRiga(r) {
    const livello = aperti.indexOf(r.parentElement); while (aperti.length > livello + 1) aperti.pop().remove();
    for (const q of r.parentElement.children) if (q.voce) q.style.background = q === r && !q.voce.spenta ? '#cfe0f5' : '';
    corrente = righe(r.parentElement).indexOf(r); r.scrollIntoView({ block: 'nearest' });
  }
  function posa(p, px, py, sinistra) {
    document.body.append(p); const { width: w, height: h } = p.getBoundingClientRect();
    p.style.left = `${Math.max(0, px + w > innerWidth ? (sinistra ?? innerWidth) - w : px)}px`; p.style.top = `${Math.max(0, Math.min(py, innerHeight - h))}px`;
  }
  function apriSotto(r) { const p = pannello(r.voce.voci), q = r.getBoundingClientRect(); aperti.push(p); posa(p, q.right - 2, q.top - 4, q.left + 2); return p; }
  posa(radice, x, y);
  addEventListener('pointerdown', (e) => { if (!aperti.some((p) => p.contains(e.target))) chiudi(0); }, { capture: true, signal: fine.signal });
  addEventListener('blur', () => chiudi(0), { signal: fine.signal });
  return {
    via,
    tasto(e) {
      e.preventDefault(); e.stopPropagation();
      const p = aperti.at(-1), r = righe(p), ora = r[corrente];
      if (e.key === 'Escape') chiudi(0);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (r.length) scegliRiga(r[(corrente + (e.key === 'ArrowDown' ? 1 : corrente < 0 ? 0 : -1) + r.length) % r.length]); }
      else if ((e.key === 'ArrowRight' || e.key === 'Enter') && ora?.voce.voci) { const s = apriSotto(ora); if (righe(s)[0]) { const k = righe(s)[0]; scegliRiga(k); } }
      else if (e.key === 'ArrowLeft' && aperti.length > 1) { aperti.pop().remove(); const q = aperti.at(-1); corrente = righe(q).findIndex((k) => k.style.background); }
      else if (e.key === 'Enter' && ora) chiudi(ora.voce.id);
    },
  };
}
