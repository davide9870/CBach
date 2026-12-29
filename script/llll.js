// llll.js — un llll scritto come testo, da leggere, ritoccare e riscrivere. Gli atomi
// restano testo, com'erano scritti: ciò che non si tocca torna a bach identico.

// Come bach scrive i testi: "due parole"; `testo\ con\ [segni], che finisce al primo spazio senza
// barra; altrimenti una parola sola. Dà un elenco: ogni elemento è un testo (un atomo) o un altro elenco.
export function leggi(testo, atomo = (p) => p) {
  const pila = [[]], pezzi = /\s+|\[|\]|"(?:[^"\\]|\\[^])*"|`(?:[^\s\\]|\\[^])*|(?:[^\s[\]\\]|\\[^])+/gy; let m;
  while (pezzi.lastIndex < testo.length) {
    const da = pezzi.lastIndex; m = pezzi.exec(testo); if (!m) throw Error(`unreadable llll at character ${da + 1}`);
    const p = m[0];
    if (p === '[') pila.push([]);
    else if (p === ']') { if (pila.length < 2) throw Error('unbalanced brackets'); const l = pila.pop(); pila.at(-1).push(l); }
    else if (p.trim()) pila.at(-1).push(atomo(p));
  }
  if (pila.length > 1) throw Error('unbalanced brackets');
  return pila[0];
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
