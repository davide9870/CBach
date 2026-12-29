// legature-spazio.mjs — le legature di portamento nello spazio della pagina (musica inventata):
//   - non volano via dalle note con corona, respiro o cesura; - due archi che finiscono sulla stessa nota restano bassi;
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t) => { console.log(`${si ? 'ok ' : 'NO '} ${t}`); if (!si) no++; };
const n = '[1/4 [7600 100]] ', T = `score [ ${`[ [[4 4]] ${n.repeat(4)}] `.repeat(5)} ] [ ${`[ [[4 4]] ${n.repeat(4)}] `.repeat(5)} ]`;
const { p, errori, chiudi } = await pagina(T), f = (h, a) => p.evaluate(h, a), calma = (ms = 700) => p.waitForTimeout(ms);
const scegli = (v, m, l) => f(([voce, misura, l]) => base.scegli(l.map((indice) => ({ voce, misura, indice }))), [v, m, l]);
const arco = async (v, m, l) => { await scegli(v, m, l); await f(() => base.riquadro.tela.focus()); await p.keyboard.press('s'); await calma(300); };
const segno = async (v, m, l, tasto, testo) => { await scegli(v, m, l); const e = await f(([a, b]) => base.popover.esegui(a, b), [tasto, testo]); if (e) console.log('   ', e); await calma(300); };
// Quanto sale ogni arco sopra la riga alta del suo rigo, in altezze di rigo.
const alti = () => f(async () => {
  const { ingombri } = await import(new URL('legature.js', document.baseURI)), m = base.motore, l = base.legature; l.aggiorna();
  const r = [...m.chiedi(base.oggetto, 'dumpmeasurepixelpos')[0][1].matchAll(/\[ ([\d.]+) ([\d.]+) \] \]/g)].map((x) => [Number(x[1]), Number(x[2])]);
  const righi = [r[0], r.find((x) => x[0] > r[0][1])];
  return l.archi.map((x) => { const b = ingombri(m, l, (y) => y === x), [su, giu] = righi[x.voce - 1]; return { sopra: (su - Math.min(...b.map((q) => q.y0))) / (giu - su), sotto: Math.max(...b.map((q) => q.y1)) - giu }; });
});
await calma();
for (const [i, testo] of ['', 'fermata', 'breath', 'caesura'].entries()) { if (testo) await segno(2, i + 1, [1], 'Shift+H', testo); await arco(2, i + 1, [1, 2, 3]); }
await arco(2, 5, [1, 2, 3, 4]); await arco(2, 5, [3, 4]); await calma();
const l = await alti(), t = l.map((x) => x.sopra.toFixed(2)).join(' ');
ok(l.length === 6, `sei archi: ${l.length}`);
ok(l.slice(1, 4).every((x) => x.sopra < l[0].sopra + 1), `corona, respiro e cesura non li fanno volare: ${t}`);
ok(l.slice(4).every((x) => x.sopra < l[0].sopra + 1), `archi che finiscono insieme, bassi: ${t}`);
await p.screenshot({ path: '/tmp/legature-spazio.png', clip: { x: 0, y: 160, width: 1100, height: 330 } });
ok(!errori.length, `nessun errore di pagina ${errori.slice(0, 2)}`);
await chiudi(); console.log(no ? `${no} guasti` : 'tutto ok'); process.exit(no ? 1 : 0);
