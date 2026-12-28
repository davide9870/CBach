// Uso: node prove/editor/finale/griglia-grazie-pausa.mjs     (serve uscita/web e playwright)
// Una pausa preceduta da acciaccature: la griglia sta sulla pausa, non sull'inizio del gruppo.
import { pagina } from '../pagina.mjs';
const q = (n) => `[1/8 [${n} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[2 8]] [-1/8] [g ${q(7400)}${q(7700)}${q(8400)}${q(8600)}] [-1/8] ] ]`);
await p.evaluate(() => { base.accendi(true); base.inserimento.attiva(true); }); await p.waitForTimeout(500);
const r = await p.evaluate(() => { const c = base.inserimento.calcola(); return { xs: [...c.grazie.values()][0].xs, linea: c.linee.find((l) => l.p[0] === 1 && l.p[1] === 8).x, x1: c.righi[0].x1 }; });
const si = r.linea > r.xs.at(-1) + 5 && r.linea < r.x1;
console.log(`${si ? 'ok ' : 'NO '} griglia sulla pausa, dopo le acciaccature ${si ? '' : JSON.stringify(r)}`);
const male = errori.filter((e) => !/bell|initializing/.test(e)); console.log(male.length ? `NO  errori ${male}` : 'tutto ok'); await chiudi(); process.exit(si && !male.length ? 0 : 1);
