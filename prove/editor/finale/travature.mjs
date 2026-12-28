// travature.mjs — unire, separare e ridare a bach le travature, dal tasto destro e con un solo annulla.
import { pagina } from '../pagina.mjs';
import { foglia, leggiScore } from '../../../web/editor/scorrimento-calcolo.js';
const n = (p) => `[1/8 [${p} 100]] `;
const T = `score [ [ [[4 4]] ${[6000, 6200, 6400, 6500, 6700, 6500, 6400, 6200].map(n).join('')} ] ]`;
let no = 0; const ok = (si, t) => { console.log(`${si ? 'ok ' : 'NO '} ${t}`); if (!si) no++; };
const { p, chiudi } = await pagina(T), f = (h, a) => p.evaluate(h, a);
await f(() => base.accendi(true)); await p.waitForTimeout(700);
// Le travature, come numero di note sotto ciascuna.
const gruppi = async () => {
  const conta = (x) => (foglia(x) ? 1 : x.filter(Array.isArray).reduce((s, y) => s + conta(y), 0));
  return leggiScore(await f(() => base.testo())).voci[0].misure[0].corpo.filter((x) => Array.isArray(x) && x[0] !== 'leveltype').map(conta).join(' ');
};
const scegli = (l) => f((l) => base.scegli(l.map((i) => ({ voce: 1, misura: 1, indice: i }))), l);
const testa = (i) => f((i) => { const t = base.testeNota.tutte()[i - 1], r = base.riquadro.tela.getBoundingClientRect(); return [r.left + t.x, r.top + t.y]; }, i);
const voce = async (nome, i) => { const [x, y] = await testa(i); await p.mouse.click(x, y, { button: 'right' }); await p.waitForTimeout(200); await p.getByRole('menuitem', { name: nome }).click(); await p.waitForTimeout(500); };
const scelte = () => f(() => base.scelta().map((a) => a.indice).join(' '));
const inizio = await gruppi();
await scegli([1, 2, 3, 4]); await voce('Beam Together', 2); ok(await gruppi() === '4 2 2', `quattro unite: ${await gruppi()} (prima ${inizio})`);
ok(await scelte() === '1 2 3 4', `la scelta resta: ${await scelte()}`);
await p.screenshot({ path: '/tmp/travature.png', clip: { x: 0, y: 160, width: 500, height: 110 } });
await scegli([]); await voce('Make Unbeamed', 2); ok(await gruppi() === '1 1 2 2 2', `una separata col tasto destro sopra: ${await gruppi()}`);
await f(() => base.annulla()); await p.waitForTimeout(400); ok(await gruppi() === '4 2 2', `un Cmd Z: ${await gruppi()}`);
await scegli([4, 5]); await voce('Beam Together', 4); ok(await gruppi() === '3 2 1 2', `a cavallo di due gruppi: ${await gruppi()}`);
await scegli([1, 2, 3, 4, 5, 6, 7, 8]); await voce('Reset Beaming', 1); ok(await gruppi() === inizio, `ridate a bach: ${await gruppi()}`);
const [x, y] = await testa(1); await scegli([1]); await p.mouse.click(x, y, { button: 'right' }); await p.getByRole('menuitem', { name: 'bach menu…' }).click(); await p.waitForTimeout(500);
ok(await f(() => document.querySelectorAll('[role=menu]').length) >= 1, 'il menu di bach si apre ancora');
await chiudi();
// Con un'acciaccatura e una terzina: nessuna nota persa e la terzina resta intera.
const t = (p) => `[1/12 [${p} 100]] `;
const due = await pagina(`score [ [ [[4 4]] ${n(6000)}[g [1/8 [6700 100]]] ${n(6200)}[[leveltype 16] ${t(6400)}${t(6500)}${t(6700)}] ${n(6000)}${n(6200)}[1/4 [6400 100]] ] ]`);
const g = (h) => due.p.evaluate(h);
await g(() => base.accendi(true)); await due.p.waitForTimeout(700);
const conta = () => g(() => base.musica()[0][0].accordi.map((a) => `${a.durata}${a.grazia ? 'g' : ''}:${a.note.map((x) => x.cents)}`).join(' '));
const era = await conta();
const e = await g(() => { base.scegli(base.musica()[0][0].accordi.slice(0, 7).map((a) => ({ voce: 1, misura: 1, indice: a.indice }))); return base.travature.cambia('join'); });
await due.p.waitForTimeout(400);
ok(e.ok && await conta() === era, `acciaccatura e terzina: ${e.errore || 'musica uguale'}`);
await due.p.screenshot({ path: '/tmp/travature2.png', clip: { x: 0, y: 160, width: 500, height: 110 } });
await due.chiudi();
console.log(no ? `${no} NO` : 'tutto ok');
process.exit(no ? 1 : 0);
