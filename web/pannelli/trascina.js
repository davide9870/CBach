// trascina.js — i numeri dell'inspector si cambiano anche trascinando, come in Max:
// su aumenta, giù diminuisce. Un clic senza movimento scrive come sempre.
// Con Shift il passo è dieci volte più fine.
const NUMERO = /^-?(\d+\.?\d*|\.\d+)$/;
const SOGLIA = 3, PIXEL = 2;   // px prima di cominciare; px per ogni passo

// Il valore da cui si parte, o null se il campo non si trascina.
function valore(e) {
  if (!(e instanceof HTMLInputElement) || (e.type !== 'text' && e.type !== 'number') || e.disabled || e.readOnly) return null;
  const t = e.value.trim();
  if (e.dataset.misura === 'height' && t === 'auto') return e.dataset.attuale ?? null;
  return e.dataset.misura !== 'name' && NUMERO.test(t) ? t : null;
}

export function trascinabili(dentro) {
  dentro.addEventListener('pointerover', (ev) => { if (ev.target instanceof HTMLInputElement) ev.target.style.cursor = valore(ev.target) === null ? '' : 'ns-resize'; });
  dentro.addEventListener('pointerdown', (ev) => {
    const e = ev.target, t = ev.button === 0 ? valore(e) : null; if (t === null) return;
    const inizio = Number(t), decimali = (t.split('.')[1] ?? '').length;
    // Fra -1 e 1 con decimali (opacità, proporzioni) si va a centesimi.
    const base = decimali && Math.abs(inizio) <= 1 ? 0.01 : 1;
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
