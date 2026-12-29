// Uso: node prove/editor/finale/dinamiche-grazie.mjs     (serve uscita/web e playwright)
// La dinamica e il capo della forcella di un'acciaccatura stanno sotto la sua testa, a ogni grandezza.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, g = (n) => `[g ${q(n, '1/8')}] `;
const voce = (n) => `[ [ [[4 4]] ${g(n)}${q(n)}${g(n)}${q(n)}[-1/2] ] ]`;
// Due righi: le dinamiche del secondo non si devono muovere per le acciaccature del primo.
const T = `score [clefs G F] ${voce(6200).replace(/\] \]$/, '] ]').slice(0, -1)} ] [ [ [[4 4]] ${q(4800)}${q(4800)}[-1/2] ] ]`;
const { p, errori, chiudi } = await pagina(T);
const w = () => p.waitForTimeout(600);
const metti = (indice, testo, voce = 1) => p.evaluate(([i, t, v]) => { base.scegli(i.map((indice) => ({ voce: v, misura: 1, indice }))); base.popover.esegui('Shift+D', t); base.scegli([]); }, [indice, testo, voce]);
await p.waitForTimeout(400); await p.evaluate(() => base.accendi(true));
// Si guarda ciò che arriva al canvas quando bach ridisegna tutto (cambiando zoom).
const disegno = async (zoom) => {
  await p.evaluate((z) => { base.motore.invia(base.oggetto, 0, `zoom ${z + 1}`); base.motore.avanza(0); }, zoom); await w();
  await p.evaluate((z) => {
    const P = CanvasRenderingContext2D.prototype, via = (window.via = { segni: [], linee: [], prima: { fillText: P.fillText, moveTo: P.moveTo, lineTo: P.lineTo } }); let da = null;
    P.fillText = function (t, x, y) { const c = t.codePointAt(0); if (c >= 0xe520 && c <= 0xe54f) via.segni.push([x + this.measureText(t).width / 2, y]); return via.prima.fillText.call(this, t, x, y); };
    P.moveTo = function (x, y) { da = [x, y]; return via.prima.moveTo.call(this, x, y); };
    P.lineTo = function (x, y) { if (da && Math.abs(y - da[1]) > .3 && Math.abs(y - da[1]) < .4 * Math.abs(x - da[0])) via.linee.push([da[0], x, y]); return via.prima.lineTo.call(this, x, y); };
    base.motore.invia(base.oggetto, 0, `zoom ${z}`); base.motore.avanza(0);
  }, zoom); await w();
  return p.evaluate(() => {
    Object.assign(CanvasRenderingContext2D.prototype, via.prima);
    const teste = (v) => { const a = base.motore.accordi(base.oggetto, 0).filter((x) => x.voce === v); return base.motore.posizioni(base.oggetto, a[0].id, a.at(-1).id).accordi.map((c) => c.note[0]?.[0]); };
    return { segni: via.segni.sort((a, b) => a[1] - b[1] || a[0] - b[0]), linee: via.linee, uno: teste(1), due: teste(2) };
  });
};
const uniche = (l) => l.filter((s, i) => !l.slice(0, i).some((t) => Math.abs(t[0] - s[0]) < .5 && Math.abs(t[1] - s[1]) < .5));
await metti([1], 'p'); await w(); await metti([4], 'f'); await w(); await metti([1], 'mf', 2); await w();
// Ogni catena ha la sua quota: i due righi si distinguono dall’altezza.
for (const z of [100, 200, 300]) {
  const d = await disegno(z), s = uniche(d.segni), sopra = s.filter((x) => x[1] < 150).sort((a, b) => a[0] - b[0]), sotto = s.filter((x) => x[1] >= 150);
  ok(sopra.length === 2 && Math.abs(sopra[0][0] - d.uno[0]) < 2, `zoom ${z}: la dinamica sotto l’acciaccatura`, JSON.stringify([sopra, d.uno]));
  ok(sopra.length === 2 && Math.abs(sopra[1][0] - d.uno[3]) < 2.5, `zoom ${z}: quella della nota normale resta dov’era`, JSON.stringify([sopra, d.uno]));
  ok(sotto.length === 1 && Math.abs(sotto[0][0] - d.due[0]) < 2, `zoom ${z}: quella del secondo rigo resta dov’era`, JSON.stringify([sotto, d.due]));
}
// Forcelle: che parte da un'acciaccatura, e che arriva su un'acciaccatura. Il margine dal capo alla testa deve essere
// lo stesso, entro 2 px, a ogni grandezza (senza correzione cresce con lo zoom).
for (const [nome, indici, testo, capo, testa] of [['parte', [1, 2], 'p<f', 0, 0], ['arriva', [2, 3], 'p<f', 1, 2]]) {
  await p.evaluate((t) => { cbach.invia('score', t); }, T); await w();
  await metti(indici, testo); await w();
  const margini = [];
  for (const z of [200, 250, 300]) {   // a 100 la forcella che arriva non ha posto e bach non la disegna
    const d = await disegno(z), x = d.linee.filter((l) => d.segni.some((s) => Math.abs(s[1] - l[2]) < 25)).map((l) => l.slice(0, 2).sort((a, b) => a - b)[capo]).sort((a, b) => (capo ? b - a : a - b));
    margini.push(x.length ? Math.round((x[0] - d.uno[testa]) * 10) / 10 : null);
    if (z === 200) await p.screenshot({ path: `/tmp/h/${nome}.png`, clip: { x: 0, y: 150, width: 600, height: 250 } });
  }
  ok(margini.every((m) => m !== null) && Math.max(...margini) - Math.min(...margini) < 3, `la forcella che ${nome} su un’acciaccatura`, JSON.stringify(margini));
}
const veri = errori.filter((e) => !/velocity assignment|no initial dynamics/.test(e)); ok(!veri.length, 'nessun errore', veri.join(' '));
const png = await p.evaluate(async () => (await (await import('/editor/immagine.js')).immagine(base)).length); ok(png > 1000, 'l’immagine PNG esce ancora', png);
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
