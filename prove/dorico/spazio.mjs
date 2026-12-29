// Lo spazio fra i righi con tecniche e 8va sulle note spostate di rigo: cresceva senza fine e il secondo rigo usciva dalla
// vista. Il brano è scritto qui, note qualsiasi.   Uso: node prove/dorico/spazio.mjs
import assert from 'node:assert/strict';
import { pagina } from '../editor/pagina.mjs';
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [1 [6000 100]] ] ]', { opzioni: { viewport: { width: 1400, height: 760 } } });
await p.evaluate(async () => {
  const { scoreDa } = await import('/dorico/importa.js'); let id = 1;
  const nota = (pos, altezza, altro = {}) => ({ id: id++, pos: [pos, 1], dur: [1, 1], altezza: [altezza, 1], passo: null, rigo: -1, ...altro });
  const voce = (note, tecniche = []) => ({ note, grazie: [], gruppi: [], legature: [], tecniche, glissandi: [], dinamiche: [], giu: false });
  const rigo = (n, chiave, v, ottave = []) => ({ id: n, chiavi: [{ pos: [0, 1], chiave }], ottave, dinamiche: [], voci: [v] }), i32 = [...Array(32).keys()];
  const b = { fine: [32, 1], metri: [{ pos: [0, 1], metri: [['4', 4]], nascosto: false, stanghetta: null }], tempi: [], altro: new Map(),
    strumenti: [{ nome: 'Piano', righi: [rigo(0, 'G', voce(i32.map((i) => nota(i, 72)))), rigo(1, 'F', voce(i32.map((i) => nota(i, i % 4 === 2 ? 67 : 45, i % 4 === 2 ? { rigo: 0 } : {})),
      i32.filter((i) => i % 4 > 0 && i % 4 < 3).map((i) => ({ pos: [i, 1], testo: 'abc', gruppo: i >> 2 }))), [{ pos: [18, 1], dur: [1, 1], tipo: '8va' }])] }] };
  const e = modulo.editor.base.azione([scoreDa(b, modulo.editor.base.testo()).testo], { muto: true }); if (!e.ok) throw new Error(e.errore); modulo.editor.base.scegli([]);
});
const spazi = () => p.evaluate(() => modulo.editor.base.motore.leggi(modulo.editor.base.oggetto, 'voicespacing').split(/\s+/).map(Number));
await p.waitForTimeout(2500); const a = await spazi(); await p.waitForTimeout(2500); const b = await spazi();
assert.deepEqual(a, b, `lo spazio cambia ancora: ${a} → ${b}`); assert.ok(b[1] < 120, `spazio fra i righi ${b[1]}`); assert.deepEqual(errori.filter((e) => !/willReadFrequently/.test(e)), []);
console.log('ok  lo spazio si ferma', b.join(' ')); await chiudi();
