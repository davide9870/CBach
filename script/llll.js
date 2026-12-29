// llll.js — un llll scritto come testo, da leggere, ritoccare e riscrivere. Gli atomi
// restano testo, com'erano scritti: ciò che non si tocca torna a bach identico.

// Come bach scrive i testi: "due parole"; `testo\ con\ [segni], che finisce al primo spazio senza
// barra; altrimenti una parola sola. Dà un elenco: ogni elemento è un testo (un atomo) o un altro elenco.
const RACCHIUSO = /"(?:[^"\\]|\\[^])*"|`(?:[^\s\\]|\\[^])*/y, spazio = (c) => c === 32 || (c >= 9 && c <= 13) || (c > 127 && /\s/.test(String.fromCharCode(c)));
// Un carattere per volta: in un brano grande si legge mezzo milione di caratteri, e così costa un quinto che con un'espressione sola.
export function leggi(testo, atomo = null) {
  const pila = [], fine = testo.length; let l = [], i = 0;
  while (i < fine) {
    const c = testo.charCodeAt(i), da = i;
    if (spazio(c)) { i++; continue; }
    if (c === 91) { pila.push(l); l = []; i++; continue; }
    if (c === 93) { if (!pila.length) throw Error('unbalanced brackets'); const su = pila.pop(); su.push(l); l = su; i++; continue; }
    if (c === 34 || c === 96) { RACCHIUSO.lastIndex = i; if (RACCHIUSO.test(testo)) i = RACCHIUSO.lastIndex; }   // virgolette mai chiuse: una parola come le altre
    if (i === da) for (; i < fine; i++) {
      const d = testo.charCodeAt(i);
      if (d === 92) { if (++i >= fine) { i--; break; } } else if (d === 91 || d === 93 || spazio(d)) break;
    }
    if (i === da) throw Error(`unreadable llll at character ${da + 1}`);
    const p = testo.slice(da, i); l.push(atomo ? atomo(p) : p);
  }
  if (pila.length) throw Error('unbalanced brackets');
  return l;
}
// Come leggi, per risposte di bach che più parti della pagina leggono nello stesso disegno (le misure in pixel): lo stesso
// testo si legge una volta. L'elenco è di tutti: chi lo riceve non lo cambia.
const pronti = new Map();
export function leggiFermo(testo) {
  let l = pronti.get(testo);
  if (!l) { l = leggi(testo); if (pronti.size > 11) pronti.delete(pronti.keys().next().value); pronti.set(testo, l); }
  return l;
}
// bach scrive a\b senza raddoppiare la barra, e rileggendolo la perderebbe: prima di
// rimandargli un suo testo si raddoppia dove non sta proteggendo un altro segno.
export const barre = (p) => p[0] === '`' ? p : p[0] === '"' ? '"' + p.slice(1, -1).replace(/\\(["\\])|\\/g, (m, c) => c ? m : '\\\\') + '"' : p.replace(/\\/g, '\\\\');
export const scrivi = (l) => l.map((e) => Array.isArray(e) ? (e.length ? `[ ${scrivi(e)} ]` : '[ ]') : e).join(' ');

// Il numero scritto in un atomo, oppure NaN (elenco, simbolo, altezza scritta come nome).
export const numero = (a) => typeof a === 'string' && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(a) ? Number(a) : NaN;
// Un numero con la virgola come lo scrive bach.
export function decimale(n, cifre) {
  const t = n.toFixed(cifre).replace(/0+$/, ''); return t === '-0.' ? '0.' : t;
}
// Il contenuto di [ nome ... ] dentro un elenco, o null.
export const campo = (l, nome) => l.find((e) => Array.isArray(e) && e[0] === nome)?.slice(1) ?? null;
