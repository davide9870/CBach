// filtro.js — il secondo filtro dell'editor, prima di quello che evita gli errori gravi: ferma
// i valori sbagliati che bach accetta senza dire nulla. Per aggiungere un segno inventato con
// «articulationinfo» (stress, respiro…): segni.add('stress').
import { leggi } from '../script/llll.js';

// Gli attributi che stanno nel brano («score [ clefs … ] …») e che quindi si annullano con lui.
export const TRASPORTATI = new Set(['clefs', 'keys', 'numparts', 'numvoices', 'voicenames', 'voicespacing', 'hidevoices', 'stafflines', 'midichannels', 'loop']);
const CHIAVI = /^(G|F|FG|FFGG|FFG|FGG|GG|FF|Alto|Tenor|Soprano|Mezzo|Bass|Treble|Perc|G8|G15|F8|F15|8G|15G|8F|15F|None)$/i;
const TONI = /^(auto|[A-G][#b]?[Mm]?)$/, STANGHETTE = /^[andptsfhki]$/;
export const segni = new Set('acc mart stacc port staccmo portstacc accstacc accport martstacc lhpiz ferm tr grupp umord dmord mmord ubow dbow trem1 trem2 trem3'.split(' '));
const DINAMICA = /^(p{1,8}|f{1,8}|m[pf]|sf|sfz|fz|rf|rfz|fp|sfp|n|o|<|>|=|_|\||auto)$/;

const primo = (l, va, che) => { const x = l.find((y) => !va(y)); return x === undefined ? null : `unknown ${che}: ${x}`; };
const numero = (x) => typeof x === 'string' && x !== '' && Number.isFinite(Number(x));
function metro([num, den]) {
  const parti = [num].flat(), d = Number(den);
  return parti.length && parti.every((n) => Number(n) > 0 && Number.isInteger(Number(n))) && d > 0 && Number.isInteger(Math.log2(d)) ? null : `invalid time signature: ${parti.join('+')}/${den}`;
}
// null se va bene, altrimenti perché no (in inglese: si mostra).
export function controlla(messaggio) {
  let l; try { l = leggi(String(messaggio)); } catch (e) { return e.message; }
  const [capo, ...r] = l, piatti = r.flat(9); if (typeof capo !== 'string') return 'empty message';
  if (capo === 'clefs') return piatti.length ? primo(piatti, (x) => CHIAVI.test(x), 'clef') : 'clefs needs a value';
  if (capo === 'keys') return piatti.length ? primo(piatti, (x) => TONI.test(x), 'key signature') : 'keys needs a value';
  if (capo === 'numparts') return primo(piatti, (x) => /^[1-9]\d*$/.test(x), 'number of parts');
  if (capo === 'measureinfo') {
    const s = r.find((e) => Array.isArray(e) && e[0] === 'barline');
    if (s && !(s.length === 2 && STANGHETTE.test(s[1]))) return `unknown barline: ${s.slice(1).flat(9).join(' ')}`;
    const m = r.find((e) => Array.isArray(e) && e.length === 2 && e[0] !== 'barline' && (Array.isArray(e[0]) ? e[0].every(numero) : numero(e[0]) || numero(e[1])));
    return m ? metro(m) : null;
  }
  if (capo === 'setslot') for (const s of r.filter(Array.isArray)) {
    const [n, ...v] = s, parole = v.flat(9);
    const no = n === '22' ? primo(parole, (x) => segni.has(x), 'articulation') : n === '20' ? primo(parole, (x) => DINAMICA.test(x) || numero(x), 'dynamic') : null;
    if (no) return no;
  }
  return null;
}
