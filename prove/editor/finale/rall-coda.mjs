// La fine della linea di «rall.» si trascina (accorcia e allunga, anche oltre la stanghetta), e la scritta sta sopra le note alte.
import { pagina } from '../pagina.mjs';
let male = 0; const ok = (nome, vero, altro = '') => { if (!vero) male++; console.log(`${vero ? 'ok ' : 'NO '} ${nome}${vero ? '' : ` ${altro}`}`); };
const n = (c) => `[1/4 [${c} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4] [1/4 72]] ${n(6700)}${n(8900)}${n(8900)}${n(6700)} ] [ [[4 4]] ${n(6700)}${n(6700)}${n(6700)}${n(6700)} ] ]`, { opzioni: { deviceScaleFactor: 2 } });
const w = () => p.waitForTimeout(1500), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => { base.scegli([1, 2, 3, 4].map((indice) => ({ voce: 1, misura: 1, indice }))); base.popover.esegui('Shift+T', 'rall.'); base.scegli([]); }); await w();
const lunga = () => f(() => (base.motore.chiedi(base.oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ').match(/tempotext "?rall\."? ?([\d/]*)/)?.[1]);
const punto = (misura, pos, dx) => f(([misura, pos, dx]) => { const q = base.posto({ voce: 1, misura, posizione: pos }), r = base.riquadro.tela.getBoundingClientRect(); return [r.left + q.x + dx, r.top + q.y0 - 19 - (base.spazio?.alzataTempi ?? 0)]; }, [misura, pos, dx]);
const trascina = async (da, a) => { await p.mouse.move(...da); await p.mouse.down(); await p.mouse.move((da[0] + a[0]) / 2, da[1], { steps: 4 }); await p.mouse.move(a[0], da[1], { steps: 4 }); await p.mouse.up(); await w(); };
const prima = await lunga(); ok('la linea nasce con una lunghezza', !!prima, prima);
await p.screenshot({ path: '/tmp/h/r1.png', clip: { x: 0, y: 130, width: 1100, height: 470 } });
const fine = async () => { const [x, y] = await f(() => { const t = base.tempiScritti().find((t) => t.testo); const q = base.posto({ voce: 1, misura: t.fino.misura, posizione: t.fino.posizione }), r = base.riquadro.tela.getBoundingClientRect(); return [r.left + q.x - 10, r.top + q.y0 - 16 - (base.spazio?.alzataTempi ?? 0)]; }); return [x, y]; };
await trascina(await fine(), await punto(1, [1, 2], 0)); const corta = await lunga(); ok('accorciata', corta === '1/2', corta);
await trascina(await fine(), await punto(2, [1, 2], 0)); const lungo = await lunga(); ok('allungata oltre la stanghetta', lungo === '3/2', lungo);
await p.screenshot({ path: '/tmp/h/r2.png', clip: { x: 0, y: 130, width: 1100, height: 470 } });
ok('nessun errore', !errori.length, errori.join(' ').slice(0, 300)); console.log(male ? `${male} prove fallite` : 'tutto ok'); await chiudi(); process.exit(male ? 1 : 0);
