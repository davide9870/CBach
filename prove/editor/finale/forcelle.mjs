// forcelle.mjs — le forcelle si spostano e si ridimensionano da sole, sui punti della griglia.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [1/2 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] ] [ [[4 4]] [1/4 [6500 100]] [1/4 [6500 100]] [1/2 [6500 100]] ] ]'), w = () => p.waitForTimeout(700);
const segni = () => p.evaluate(() => base.musica()[0].flatMap((m) => m.accordi).map((a) => (a.slot.get(20) ?? []).map((s) => s.map((y) => (Array.isArray(y) && !y.length ? '|' : y)).filter((y) => y !== '=').join(' ')).join(', ')).join(' ; '));
await p.waitForTimeout(500);
await p.evaluate(() => { base.accendi(true); base.scegli([1, 2, 3].map((indice) => ({ voce: 1, misura: 1, indice }))); base.popover.esegui('Shift+D', 'p<f'); }); await w();
const inizio = await segni();
const dove = (presa) => p.evaluate((presa) => { const l = base.inserimento.calcola().linee, r = base.riquadro.tela.getBoundingClientRect(), righi = base.inserimento.calcola().righi[0];
  return { x: r.x, y: r.y + righi.y1 + 4 * (righi.y1 - righi.y0) / 4 + (base.spazio?.scostamento(1, l.find((q) => q.voce === 1).x) ?? 0), linee: l.filter((q) => q.voce === 1).map((q) => ({ m: q.m, p: q.p[0] / q.p[1], x: r.x + q.x })) }; }, presa);
const x = (d, m, t) => d.linee.find((q) => q.m === m && Math.abs(q.p - t) < 1e-6).x;
const trascina = async (x0, x1, y) => { await p.mouse.move(x0, y); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, y, { steps: 4 }); await p.mouse.move(x1, y, { steps: 4 }); await p.mouse.up(); await w(); };
let d = await dove();
// La forcella va dalla prima nota alla terza (battuta 1, tre quarti). Si accorcia da destra fino al secondo quarto e mezzo.
await trascina(x(d, 1, .75) - 14, x(d, 1, .75) - 14 - (x(d, 1, .75) - x(d, 1, .625)), d.y);
const corta = await segni(); ok(corta !== inizio && corta === 'auto p < ;  ; 1. | ; auto f ;  ; ', 'si accorcia dal capo destro e la f resta dov’è', corta);
await p.screenshot({ path: '/tmp/forcella.png', clip: { x: 0, y: d.y - 90, width: 560, height: 150 } });
await p.evaluate(() => base.annulla()); await w(); ok(await segni() === inizio, 'un Cmd Z la rimette', await segni());
d = await dove(); await trascina(x(d, 1, 0) + 16, x(d, 1, .25), d.y);
const tarda = await segni(); ok(/^auto p\b(?! <)/.test(tarda) && /0\.25 \| </.test(tarda.split(' ; ')[0]), 'si accorcia dal capo sinistro, di un posto della griglia, e la p resta', tarda);
d = await dove(); const xm = (x(d, 1, .25) + x(d, 1, .75)) / 2 - 8; await trascina(xm, xm + x(d, 1, .625) - x(d, 1, .5), d.y);
ok(/auto p/.test(await segni()) && /0\.75 \| </.test(await segni()) === false, 'trascinata dal mezzo contro la f non la scavalca', await segni());
d = await dove(); await trascina(xm, xm - (x(d, 1, .25) - x(d, 1, .125)), d.y);
ok(/0\.25 \| </.test((await segni()).split(' ; ')[0]), 'dal mezzo si sposta tutta di un posto della griglia', await segni());
const [cx, cy] = [(x(d, 1, .125) + x(d, 1, .5)) / 2 + 10, d.y]; await p.mouse.click(cx, cy); await p.waitForTimeout(300); console.log('vel con forcella spostata', await p.evaluate(() => JSON.stringify([...base.testo().matchAll(/\[ 6[0-9]00\. (\d+) /g)].map((m) => m[1]).join(' ')))); await p.keyboard.press('Delete'); await w();
ok(/^auto p ;  ;  ; auto f/.test(await segni()), 'Canc toglie la forcella e lascia p e f', await segni());
// bach avvisa per il segno invisibile «|», che non ha una velocity: è atteso.
const veri = errori.filter((e) => !/velocity assignment for dynamic mark(ing)? ''/.test(e)); ok(!veri.length, 'nessun errore', veri.join(' '));
console.log('vel', await p.evaluate(() => JSON.stringify([...base.testo().matchAll(/\[ 6[0-9]00\. (\d+) /g)].map((m) => m[1]).join(' '))));
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
