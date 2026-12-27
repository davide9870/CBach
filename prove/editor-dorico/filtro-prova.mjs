// filtro-prova.mjs — un secondo filtro, prima di bach e prima di quello che evita gli errori gravi:
// ferma i valori che bach accetta in silenzio. Prototipo per l'indagine, non fa parte di cbach.
import { parse, score } from './banco.mjs';
const CHIAVI = /^(G|F|FG|FFGG|FFG|FGG|GG|FF|Alto|Tenor|Soprano|Mezzo|Bass|Treble|Perc|G8|G15|F8|F15|8F|15F|8G|15G|None)$/i, TONI = /^[A-G][#b]?[Mm]$/, STANG = 'andptsfhki';
const ARTIC = new Set('acc mart stacc port staccmo portstacc accstacc accport martstacc ferm tr grupp umord dmord mmord ubow dbow trem1 trem2 trem3'.split(' '));
const DIN = /^(p{1,5}|f{1,5}|m[pf]|sf|sfz|fz|rf|rfz|fp|sfp|n|o|<|>|=|_|\|)$/;
export function filtro(testo, segni = ARTIC) {
  const [capo, ...r] = parse(testo), piatti = r.flat(3);
  const primo = (l, si, che) => { const x = l.find((y) => !si(y)); return x === undefined ? null : `${che} sconosciuta: ${x}`; };
  if (capo === 'clefs') return primo(piatti, (x) => CHIAVI.test(x), 'chiave');
  if (capo === 'keys') return primo(piatti, (x) => TONI.test(x), 'armatura');
  if (capo === 'measureinfo' && r[0]?.[0] === 'barline') return STANG.includes(r[0][1]) && r[0][1]?.length === 1 ? null : `stanghetta sconosciuta: ${r[0][1]}`;
  if (capo === 'measureinfo' && r[0]?.length === 2) { const d = Number(r[0][1]); return d > 0 && Number.isInteger(Math.log2(d)) ? null : `metro non valido: ${r[0].flat().join(' ')}`; }
  if (capo === 'setslot') { const [n, ...v] = r[0]; if (n === '22') return primo(v.flat(2), (x) => segni.has(x), 'articolazione'); if (n === '20') return primo(v.flat(2).filter((x) => x !== 'auto'), (x) => DIN.test(x) || Number.isFinite(Number(x)), 'dinamica'); }
  return null;
}
const casi = ['clefs pippo', 'clefs G', 'keys H', 'keys EbM', 'measureinfo [7 9]', 'measureinfo [7 8]', 'measureinfo [barline z]', 'measureinfo [barline d]', 'setslot [22 inventata]', 'setslot [22 stacc]', 'setslot [20 [auto xyz]]', 'setslot [20 [auto p <]]'];
for (const x of casi) { const p = score('score [ [ [[4 4]] [1/1 [6000 100]] ] ]'); const r = p.m('sel all', x); console.log(x.padEnd(28), 'bach:', r.errori.length || r.avvisi.length ? 'avvisa' : 'accetta', '· filtro:', filtro(x) ?? 'passa'); p.fine(); }
