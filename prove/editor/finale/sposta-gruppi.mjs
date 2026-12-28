// Alt e freccia: un gruppo irregolare dentro un altro, scelto tutto, si sposta nel gruppo di fuori senza disfarsi.
import { pagina } from '../pagina.mjs';
const { p, errori, chiudi } = await pagina('score [ [ [[4 4]] [-1/1] ] ]', { opzioni: { viewport: { width: 1100, height: 470 } } });
let male = 0; const vero = (nome, si, x = '') => { if (!si) male++; console.log(`${si ? 'ok ' : 'NO '} ${nome}${si ? '' : ` ${x}`}`); };
const w = (t = 500) => p.waitForTimeout(t), f = (g, a) => p.evaluate(g, a);
const tup = async (r) => { await p.locator('button[aria-label^=Tuplet]').click(); await p.locator('.elenco input').fill(r); await p.keyboard.press('Enter'); await w(); };
const tasti = async (...k) => { for (const x of k) { await p.keyboard.press(x); await w(150); } await w(); };
const cornici = () => f(async () => { const C = await import('/editor/inserimento-calcoli.js'); const t = (c) => `${c.x}:${c.y}@${c.da[0]}/${c.da[1]}${c.dentro.length ? `{${c.dentro.map(t).join(' ')}}` : ''}`; return C.cornici(C.daMusica(base.musica(), base.testo())[0]).map(t).join(' '); });
const note = () => f(() => base.musica()[0][0].accordi.filter((a) => !a.pausa).map((a) => `${a.posizione[0]}/${a.posizione[1]}`).join(' '));
// Una sestina di semicrome con dentro una terzina.
await f(() => { base.accendi(true); base.inserimento.attiva(true); base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 2] }); base.riquadro.tela.focus(); }); await w();
await tasti('4'); await tup('6:4'); await tasti('c'); await tasti('2'); await tup('3:2'); await tasti('d', 'e', 'f');
const c0 = await cornici(), n0 = await note(); console.log(c0, '|', n0);
await f(() => { base.inserimento.attiva(false); base.inserimento.stato.unita = [1, 32]; }); await w();
const scegliTerzina = () => f(() => base.scegli(base.musica()[0][0].accordi.filter((a) => !a.pausa).slice(1).map((a) => ({ voce: 1, misura: 1, indice: a.indice }))));
await scegliTerzina(); await f(() => base.riquadro.tela.focus()); await p.keyboard.press('Alt+ArrowRight'); await w(900);
const c1 = await cornici(), n1 = await note(); console.log(c1, '|', n1);
vero('la terzina si sposta a destra e restano i due gruppi', c1 !== c0 && (c1.match(/:/g) ?? []).length === 2 && n1.split(' ').length === n0.split(' ').length, c1);
await p.keyboard.press('Alt+ArrowLeft'); await w(900); vero('indietro torna com’era', (await cornici()) === c0 && (await note()) === n0, `${await cornici()} | ${await note()}`);
await p.screenshot({ path: '/tmp/sp/gruppi.png' });
vero('nessun errore', !errori.filter((e) => !/bell|dynamic|microtonal|hairpin/.test(e)).length, errori.slice(0, 3));
await chiudi(); console.log(male ? `${male} NO` : 'tutto ok'); process.exit(male ? 1 : 0);
