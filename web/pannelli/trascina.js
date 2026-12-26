// trascina.js — i numeri dell'inspector si cambiano anche trascinando, come in Max:
// su aumenta, giù diminuisce. Un clic senza movimento scrive come sempre.
// Trascinando dalla parte dei decimali cambiano i decimali (la cifra sotto il puntatore),
// come in Max. Con Shift il passo è dieci volte più fine. Il puntatore resta quello del testo.
const NUMERO = /^-?(\d+\.?\d*|\.\d+)$/;
const SOGLIA = 3, PIXEL = 2;   // px prima di cominciare; px per ogni passo

// Il valore da cui si parte, o null se il campo non si trascina.
function valore(e) {
  if (!(e instanceof HTMLInputElement) || (e.type !== 'text' && e.type !== 'number') || e.disabled || e.readOnly) return null;
  const t = e.value.trim();
  if (e.dataset.misura === 'height' && t === 'auto') return e.dataset.attuale ?? null;
  return e.dataset.misura !== 'name' && NUMERO.test(t) ? t : null;
}

// Il passo dei decimali se il puntatore è sul punto o dopo, altrimenti 0 (parte intera).
let tela;
function passoDecimale(e, t, x) {
  const punto = t.indexOf('.'); if (punto < 0 || e.value.trim() !== t) return 0;
  const s = getComputedStyle(e), c = (tela ??= document.createElement('canvas').getContext('2d'));
  c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const largo = (testo) => c.measureText(testo).width, q = e.getBoundingClientRect();
  const sinistra = parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth), destra = parseFloat(s.paddingRight) + parseFloat(s.borderRightWidth);
  const inizio = s.textAlign === 'right' || s.textAlign === 'end' ? q.right - destra - largo(t) : s.textAlign === 'center' ? (q.left + q.right - largo(t)) / 2 : q.left + sinistra;
  const dx = x - inizio, cifre = t.length - punto - 1;
  // Un po' di margine dopo l'ultima cifra; più in là il campo è vuoto e vale la parte intera.
  if (dx < largo(t.slice(0, punto)) || dx > largo(t) + largo('00')) return 0;
  let k = 1;
  while (k < cifre && dx > largo(t.slice(0, punto + 1 + k))) k++;
  // Oltre le cifre scritte («11.», «0.5») si va ai centesimi.
  if (cifre < 2 && dx > largo(t)) k = 2;
  return 10 ** -k;
}

export function trascinabili(dentro) {
  dentro.addEventListener('pointerdown', (ev) => {
    const e = ev.target, t = ev.button === 0 ? valore(e) : null; if (t === null) return;
    const inizio = Number(t);
    // I campi limitati a un intervallo di 1 (opacità) vanno a centesimi.
    const base = passoDecimale(e, t, ev.clientX) || (e.max !== '' && Number(e.max) - Number(e.min) <= 1 ? 0.01 : 1);
    const min = e.min === '' ? -Infinity : Number(e.min), max = e.max === '' ? Infinity : Number(e.max);
    let mosso = false, ultimo = t;
    const muovi = (m) => {
      const su = ev.clientY - m.clientY;
      if (!mosso) { if (Math.abs(su) < SOGLIA) return; mosso = true; e.blur(); }
      m.preventDefault();
      const passo = m.shiftKey ? base / 10 : base;
      const v = String(+Math.min(max, Math.max(min, inizio + Math.trunc(su / PIXEL) * passo)).toFixed(6));
      if (v === ultimo) return;
      ultimo = v; e.value = v; e.dispatchEvent(new Event('change'));
    };
    const fine = () => {
      removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('pointercancel', fine);
      if (mosso) e.blur();
    };
    addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('pointercancel', fine);
  });
  dentro.addEventListener('dragstart', (ev) => { if (ev.target instanceof HTMLInputElement) ev.preventDefault(); });
}
