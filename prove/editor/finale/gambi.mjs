// «Flip Stem»: nota sola, travatura intera, di nuovo, annulla, menu del tasto destro. E le pause con la seconda voce.
import { pagina } from '../pagina.mjs';
let male = 0; const ok = (nome, vero, altro = '') => { if (!vero) male++; console.log(`${vero ? 'ok ' : 'NO '} ${nome}${vero ? '' : ` ${altro}`}`); };
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4] [1/4 72]] [1/4 [6000 100]] [1/8 [6200 100]] [1/8 [6400 100]] [1/2 [7900 100]] ] [ [[4 4]] [-1/1] ] ]`, { opzioni: { deviceScaleFactor: 2 } });
const w = () => p.waitForTimeout(1500), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => base.accendi(true)); await w();
await f(() => { base.motore.cambia(base.oggetto, 'vzoom', '250'); base.motore.avanza(0); }); await w();
const gambi = () => f(() => { const id = base.motore.accordi(base.oggetto, 0).map((a) => a.id); return base.motore.posizioni(base.oggetto, id[0], id.at(-1)).accordi.map((a) => a.gambo).join(' '); });
const foto = (n) => p.screenshot({ path: `/tmp/h/${n}.png`, clip: { x: 0, y: 130, width: 900, height: 450 } });
const gira = async (...i) => { await f((i) => { base.scegli(i.map((indice) => ({ voce: 1, misura: 1, indice }))); base.giraGambo(); }, i); await w(); };
ok('partenza', await gambi() === '1 1 1 -1', await gambi());
await gira(1); ok('nota sola', await gambi() === '-1 1 1 -1', await gambi());
await gira(2); ok('travatura intera', await gambi() === '-1 -1 -1 -1', await gambi());
await foto('g1');
await gira(3); ok('di nuovo: torna', await gambi() === '-1 1 1 -1', await gambi());
await f(() => base.annulla?.() ?? base.azione(['undo'])); await w(); ok('annulla', await gambi() === '-1 -1 -1 -1', await gambi());
await gira(1, 2, 4); ok('più note insieme', await gambi() === '1 1 1 1', await gambi());
// Il menu del tasto destro sulla prima nota.
await f(() => base.scegli([{ voce: 1, misura: 1, indice: 4 }])); await w();
const punto = await f(() => { const id = base.motore.accordi(base.oggetto, 0).map((a) => a.id), q = base.motore.posizioni(base.oggetto, id[0], id.at(-1)).accordi[3].note[0], r = base.riquadro.tela.getBoundingClientRect(); return [r.left + q[0], r.top + q[1]]; });
await p.mouse.click(punto[0], punto[1], { button: 'right' }); await w();
const voce = p.getByText('Flip Stem', { exact: true });
ok('la voce nel menu', await voce.count() === 1);
if (await voce.count()) { await voce.click(); await w(); ok('dal menu', await gambi() === '1 1 1 -1', await gambi()); }
// Seconda voce vuota su due righi: la pausa della prima torna al posto suo.
await f(() => { base.motore.cambia(base.oggetto, 'numparts', '2'); base.motore.avanza(0); }); await w();
ok('nessun errore', !errori.length, errori.join(' ').slice(0, 300));
console.log(male ? `${male} prove fallite` : 'tutto ok'); await chiudi(); process.exit(male ? 1 : 0);
