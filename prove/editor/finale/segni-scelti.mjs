// Uso: node prove/editor/finale/segni-scelti.mjs     (serve uscita/web e playwright)
// Dinamiche e forcelle scelte da sole, Canc, doppio clic, trascinamento sotto le acciaccature.
import { pagina } from '../pagina.mjs';
const T = `score [ [ [[4 4]] [1/4 [6000 100]] [1/4 [6200 100]] [g [1/8 [6400 100]] [1/8 [6500 100]]] [1/4 [6700 100]] [1/4 [6200 100]] ] ]`;
let no = 0;
const ok = (che, si, altro = '') => { console.log(`${si ? 'ok ' : 'NO '} ${che}${si ? '' : `: ${altro}`}`); if (!si) no++; };
for (const zoom of [100, 250]) {
  const { p, errori, chiudi } = await pagina(T), w = (t = 500) => p.waitForTimeout(t), f = (h, a) => p.evaluate(h, a);
  await f((z) => { base.accendi(true); cbach.invia('score', `zoom ${z}`); base.riquadro.tela.focus(); }, zoom); await w();
  await f(() => { for (const [indice, testo] of [[1, 'p<'], [5, 'f']]) { base.scegli([{ voce: 1, misura: 1, indice }]); base.popover.esegui('Shift+D', testo); } base.scegli([]); }); await w(900);
  // I punti delle dinamiche: sotto la testa di ogni accordo.
  const punti = async () => f(() => { const m = base.motore, o = base.oggetto, l = m.accordi(o, 0), r = base.riquadro.tela.getBoundingClientRect(), q = base.posto({ voce: 1, misura: 1, posizione: [0, 1] }), sp = (q.y1 - q.y0) / 4;
    return m.posizioni(o, l[0].id, l.at(-1).id).accordi.map((a) => [a.note[0][0] + r.left, q.y1 + 4 * sp + r.top]); });
  const segni = () => f(() => base.musica()[0][0].accordi.map((a) => (a.slot.get(20) ?? []).flat().join(' ')).join(' / '));
  const P = await punti(), inizio = await segni(), mezzo = [(P[0][0] + P[1][0]) / 2, P[0][1]];
  const clic = async ([x, y]) => { await p.mouse.click(x, y); await w(700); }, tasto = async (k) => { await p.keyboard.press(k); await w(); }, annulla = async () => { await f(() => base.annulla()); await w(); };
  await clic(P[4]);  await tasto('Delete');
  let s = await segni(); ok(`${zoom}: Canc sulla dinamica toglie solo lei, la nota resta e il resto non cambia`, s === 'auto p < / auto  = /  /  /  / ' && (await f(() => base.musica()[0][0].accordi.length)) === 6, `${inizio} -> ${s}`);
  await annulla(); ok(`${zoom}: un annulla la rimette`, (await segni()) === inizio, await segni());
  await clic(mezzo); await w(600); ok(`${zoom}: la forcella scelta non sceglie note`, (await f(() => base.scelta().length)) === 0); await tasto('Backspace');
  s = await segni(); ok(`${zoom}: Canc sulla forcella lascia le due dinamiche`, s === 'auto p = /  /  /  / auto f = / ', s);
  await annulla();
  await p.mouse.dblclick(...P[0]); await w(800);
  const campo = await f(() => document.querySelector('.cbach-popover input')?.value); ok(`${zoom}: doppio clic riapre il popover con il testo`, campo === 'p<', String(campo));
  await p.keyboard.press('Escape'); await w();
  // Trascinare il f sotto la prima acciaccatura.
  await p.mouse.move(...P[4]); await p.mouse.down(); await p.mouse.move(P[2][0] + 8, P[2][1], { steps: 4 }); await p.mouse.move(...P[2], { steps: 4 }); await p.mouse.up(); await w(800);
  s = await segni(); ok(`${zoom}: la dinamica si trascina sotto l'acciaccatura`, s === 'auto p < / auto  = / auto f = /  /  / ', s);
  await p.screenshot({ path: `/tmp/segni-${zoom}.png`, clip: { x: 0, y: 160, width: 700, height: 130 } });
  ok(`${zoom}: nessun errore`, !errori.filter((e) => !/Could not find velocity/.test(e)).length, errori.join(' | ')); await chiudi();
}
console.log(no ? `${no} NO` : 'tutto ok'); process.exit(no ? 1 : 0);
