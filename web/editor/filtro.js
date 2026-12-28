// filtro.js — il secondo filtro dell'editor, prima di quello che evita gli errori gravi: ferma
// i valori sbagliati che bach accetta senza dire nulla. Per aggiungere un segno inventato con
// «articulationinfo» (stress, respiro…): segni.add('stress').
import { leggi } from '../script/llll.js';

// Gli attributi che stanno nel brano («score [ clefs … ] …») e che quindi si annullano con lui.
export const TRASPORTATI = new Set(['clefs', 'keys', 'numparts', 'numvoices', 'voicenames', 'voicespacing', 'hidevoices', 'stafflines', 'midichannels', 'loop']);
// I nomi della documentazione di bach (attributi clefs e keys).
const CHIAVI = /^(G|F|FG|FGG|FFG|FFGG|[GF](8va|15ma|8vb|15mb)|Soprano|Mezzo|Alto|Tenor|Barytone|Percussion|None|auto)$/i;
const TONO = /^(do|re|mi|fa|sol|la|si|[a-g])([#b]*)([Mm]?)$/i, STANGHETTE = /^[andptsfhki]$/;
const QUINTE = { f: -1, c: 0, g: 1, d: 2, a: 3, e: 4, b: 5, fa: -1, do: 0, sol: 1, re: 2, la: 3, mi: 4, si: 5 };
// Quanti diesis (o bemolli, con il meno) ha un'armatura scritta come in bach: «DM» 2, «Cm» -3. NaN se non esiste.
export function quinte(tono) {
  if (/^auto$/i.test(tono)) return NaN;
  const m = TONO.exec(tono); if (!m) return NaN;
  const n = QUINTE[m[1].toLowerCase()] + 7 * [...m[2]].reduce((s, c) => s + (c === '#' ? 1 : -1), 0) - (m[3] === 'm' ? 3 : 0);
  return Math.abs(n) <= 7 ? n : NaN;
}
export const segni = new Set('acc mart stacc port staccmo portstacc accstacc accport martstacc lhpiz ferm tr grupp umord dmord mmord ubow dbow trem1 trem2 trem3'.split(' '));
const DINAMICA = /^(p{1,8}|f{1,8}|m[pf]|sf{1,3}|sf{1,2}z|sf{1,2}p{1,2}|fz|fzp|rf|rfz|fp|n|o|<|<<|>|=|_|\||auto)$/;

const primo = (l, va, che) => { const x = l.find((y) => !va(y)); return x === undefined ? null : `unknown ${che}: ${x}`; };
const numero = (x) => typeof x === 'string' && x !== '' && Number.isFinite(Number(x));
function metro([num, den]) {
  const parti = [num].flat(), d = Number(den);
  return parti.length && parti.every((n) => Number(n) > 0 && Number.isInteger(Number(n))) && d > 0 && Number.isInteger(Math.log2(d)) ? null : `invalid time signature: ${parti.join('+')}/${den}`;
}
function slot([n, ...v], altri) {
  const parole = v.flat(9);
  return n === '22' ? primo(parole, (x) => segni.has(x) || altri.has(x), 'articulation') : n === '20' ? primo(parole, (x) => DINAMICA.test(x) || numero(x), 'dynamic') : null;
}
// null se va bene, altrimenti perché no (in inglese: si mostra). altri: articolazioni in più, definite nel brano.
export function controlla(messaggio, altri = new Set()) {
  let l; try { l = leggi(String(messaggio)); } catch (e) { return e.message; }
  const [capo, ...r] = l, piatti = r.flat(9); if (typeof capo !== 'string') return 'empty message';
  if (capo === 'clefs') return piatti.length ? primo(piatti, (x) => CHIAVI.test(x), 'clef') : 'clefs needs a value';
  if (capo === 'keys') return piatti.length ? primo(piatti, (x) => /^auto$/i.test(x) || Number.isFinite(quinte(x)), 'key signature') : 'keys needs a value';
  if (capo === 'numparts') return primo(piatti, (x) => /^[1-9]\d*$/.test(x), 'number of parts');
  if (capo === 'measureinfo') {
    const s = r.find((e) => Array.isArray(e) && e[0] === 'barline');
    if (s && !(s.length === 2 && STANGHETTE.test(s[1]))) return `unknown barline: ${s.slice(1).flat(9).join(' ')}`;
    const m = r.find((e) => Array.isArray(e) && e.length === 2 && e[0] !== 'barline' && (Array.isArray(e[0]) ? e[0].every(numero) : numero(e[0]) || numero(e[1])));
    return m ? metro(m) : null;
  }
  if (capo === 'setslot') return r.filter(Array.isArray).map((s) => slot(s, altri)).find(Boolean) ?? null;
  // «overtype» no: riscrive anche musica che c'era già, com'era.
  return null;
}
