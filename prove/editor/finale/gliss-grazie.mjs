// Uso: node prove/editor/finale/gliss-grazie.mjs     (serve uscita/web e playwright)
// Un glissando sulle acciaccature non cambia le distanze fra loro, e le note senza testa restano tali.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const q = (n, d = '1/8') => `[${d} [${n} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4]] [g ${[7200, 7200, 7100, 7200, 7200, 7700, 6800].map((n) => q(n)).join('')}]${q(7200, '1/4')}[-3/4] ] ]`);
const w = () => p.waitForTimeout(600), f = (h, a) => p.evaluate(h, a);
await f(() => base.accendi(true)); await w();
const x = () => f(() => { const a = base.motore.accordi(base.oggetto, 0); return base.motore.posizioni(base.oggetto, a[0].id, a.at(-1).id).accordi.slice(0, 7).map((c) => c.x); });
const passi = (l) => l.slice(1).map((v, i) => Math.round((v - l[i]) * 10) / 10);
const tratti = () => f(() => base.glissando.parte.stato().tratti.length);
const gliss = async (da, a) => { await f(([da, a]) => { base.scegli([da, a].map((indice) => ({ voce: 1, misura: 1, indice }))); base.glissando(); base.scegli([]); }, [da, a]); await w(); };
const tutti = async () => { for (const [da, a] of [[1, 3], [3, 6], [6, 7]]) await gliss(da, a); };   // due volte: si tolgono
for (const z of [100, 200]) {
  await f((z) => { base.motore.invia(base.oggetto, 0, `zoom ${z}`); base.motore.avanza(0); }, z); await w();
  const prima = passi(await x()); await tutti();
  const dopo = passi(await x());
  ok(prima.every((v, i) => Math.abs(v - dopo[i]) <= 1.5), `zoom ${z}: stesse distanze`, JSON.stringify([prima, dopo]));
  ok(await tratti() === 3, `zoom ${z}: tre tratti di glissando`, await tratti());
  if (z === 100) await tutti(); else await p.screenshot({ path: '/tmp/h/gliss-grazie.png', clip: { x: 0, y: 150, width: 700, height: 180 } });
}
ok(await f(() => !base.teste.elenco().some((t) => t.nome === 'nascosta')), 'la testa vuota non è nell’elenco delle teste');
ok((await f(() => base.teste.salva([]).ok)) && (await f(() => base.testo().includes('nascosta'))) && await tratti() === 3, 'salvando le teste la vuota resta');
ok(!errori.length, 'nessun errore', errori.join(' '));
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
