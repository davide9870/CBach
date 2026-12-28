// La freccia fra due tecniche segue il segno spostato.
import { pagina } from '../pagina.mjs';
const n = (x) => `[1/4 [${x} 100]]`;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4]] ${[6000, 6200, 6400, 6500].map(n).join(' ')} ] [ [[4 4]] ${[6000, 6200, 6400, 6500].map(n).join(' ')} ] ]`, { opzioni: { deviceScaleFactor: 2 } });
const w = () => p.waitForTimeout(1000), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => base.accendi(true)); await w();
for (const [i, t] of [[1, 'pizz.'], [3, 'arco']]) { await f(([i, t]) => { base.scegli([{ voce: 1, misura: 1, indice: i }]); base.popover.esegui('Shift+P', t); base.scegli([]); }, [i, t]); await w(); }
await f(() => { base.scegli([1, 3].map((indice) => ({ voce: 1, misura: 1, indice }))); base.tecniche.unisci(); base.scegli([]); }); await w();
const stato = () => f(() => JSON.stringify(base.tecniche.stato().note.filter((n) => n.testi.length || n.linea).map((n) => `${n.misura}.${n.indice} ${n.testi.join('+')}${n.linea ? ' ->' : ''}`)) + ' linee ' + base.tecniche.linee());
let male = 0; const vero = async (nome, atteso) => { const s = await stato(); if (s !== atteso) male++; console.log(s === atteso ? 'ok ' : 'NO ', nome, s); };
await vero('legate', '["1.1 pizz. ->","1.3 arco"] linee 1');
const clicca = async (testo) => { const k = await f((t) => { const k = base.tecniche.caselle().find((k) => k.s.testo === t), b = base.riquadro.tela.getBoundingClientRect(); return { x: b.left + (k.x0 + k.x1) / 2, y: b.top + (k.y0 + k.y1) / 2 }; }, testo); await p.mouse.click(k.x, k.y); await w(); };
const tasto = async (k) => { await p.keyboard.press(k); await w(); await w(); };
await clicca('pizz.'); await tasto('ArrowRight'); await vero('spostata la partenza', '["1.2 pizz. ->","1.3 arco"] linee 1');
await clicca('arco'); await tasto('ArrowRight'); await vero('spostato l’arrivo', '["1.2 pizz. ->","1.4 arco"] linee 1');
await tasto('ArrowRight'); await vero('arrivo oltre la stanghetta', '["1.2 pizz. ->","2.1 arco"] linee 1');
await tasto('Control+z'); await vero('un annulla solo', '["1.2 pizz. ->","1.4 arco"] linee 1');
await clicca('arco'); await tasto('Delete'); await vero('tolto l’arrivo', '["1.2 pizz."] linee 0');
console.log(errori.filter((e) => !/dynamic/.test(e)).join(' ').slice(0, 300)); await chiudi(); console.log(male ? `${male} NO` : 'tutto ok'); process.exit(male ? 1 : 0);
