// glissando.mjs — glissando del tipo «testa solo all'inizio e all'arrivo, un suono solo», e teste delle note.
import { score, corto } from './banco.mjs'; import { foglio } from './immagini.mjs';
const p0 = score('score [ [ [[4 4]] [1/1 [6000 100]] ] ]'); console.log(['linknoteheadtoslot','linkdlcolortoslot','dlspansties','showdurations','durationlinewidth','playmode'].map((a)=>a+' '+p0.leggi(a)).join(' · ')); console.log(/\[ 23 \[.{0,260}/.exec(p0.tutto())?.[0]);
const T0 = '[ [ [[4 4] [[1/4 60]]] [1/4 [Db5 100 1 [breakpoints [0 0 0] [1 100 0]]]] [1/8 [Db5 100 1]] [1/8 [Db5 100 0]] [1/4 [F5 100]] [1/4 [C5 100]] ] ]';
const X = (b1, b2, b3) => `[ [ [[4 4] [[1/4 60]]] [1/4 [Db5 100 1 ${b1}]] [1/8 [Db5 100 1 ${b2}]] [1/8 [Db5 100 0 ${b3}]] [1/2 [F5 100]] ] [ [[4 4]] [1/1 [C5 100]] ] ]`;
const B = (...x) => `[breakpoints ${x.join(' ')}]`;
const T1 = X(B('[0 0 0]', '[1 200 0]'), B('[0 0 0]', '[1 300 0]'), B('[0 0 0]', '[1 400 0]')), T2 = X(B('[0 0 0]', '[1 400 0]'), '', ''), T3 = X('', '', B('[0 0 0]', '[1 400 0]'));
for (const [n, t] of [['un pezzo per nota', T1], ['solo sulla prima', T2], ['solo sull’ultima', T3]]) { const p = score(`score ${t}`); console.log('\n' + n, p.inizio.errori, p.inizio.avvisi); console.log(' llll:', corto(p.corpo())); console.log(' suona:', p.m('sel all', 'play offline').uscite.join('\n        ').slice(0, 900)); p.fine(); }
{ const p = score(`score ${X('', '', '')}`); p.m('sel all', 'glissando'); console.log('\nmessaggio glissando su tutto:', corto(p.corpo())); }
const dur = { showdurations: 1, durationlinewidth: 4 };
await foglio('/tmp/gliss.png', [
  { titolo: 'dlspansties 1, un pezzo di curva per nota', messaggi: [`score ${T1}`], attributi: { ...dur, dlspansties: 1 } },
  { titolo: 'dlspansties 2', messaggi: [`score ${T1}`], attributi: { ...dur, dlspansties: 2 } },
  { titolo: 'dlspansties 3', messaggi: [`score ${T1}`], attributi: { ...dur, dlspansties: 3 } },
  { titolo: 'dlspansties 3, curva solo sulla prima', messaggi: [`score ${T2}`], attributi: { ...dur, dlspansties: 3 } },
  { titolo: 'dlspansties 3, messaggio glissando', messaggi: [`score ${X('', '', '')}`, 'sel all', 'glissando', 'unsel all'], attributi: { ...dur, dlspansties: 3 } },
  { titolo: 'teste: slot delle teste', messaggi: ['score [ [ [[4 4]] [1/4 [6400 100]] [1/4 [6500 100]] [1/4 [6700 100]] [1/4 [6900 100]] ] [ [[4 4]] [1/4 [6400 100]] [1/4 [6500 100]] [1/2 [6700 100]] ] ]', ...['diamond', 'cross', 'none', 'triangle', 'square', 'rhombus', 'plus'].flatMap((t, i) => ['unsel all', `sel chord if measure == ${1 + (i >> 2)} && chordindex == ${1 + i % 4}`, `setslot [23 ${t}]`]), 'unsel all'] },
], { alta: 150 });
