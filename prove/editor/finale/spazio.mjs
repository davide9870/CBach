// spazio.mjs — con note molto alte o molto basse lo score fa posto da solo, e torna com'era quando rientrano.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t) => { console.log(`${si ? 'ok ' : 'NO '} ${t}`); if (!si) no++; };
const T = 'score [ [ [[4 4]] [1/4 [6000 100]] [1/4 [6000 100]] [1/2 [6000 100]] ] ] [ [ [[4 4]] [1/4 [6000 100]] [1/4 [6000 100]] [1/2 [6000 100]] ] ]';
const { p, errori, chiudi } = await pagina(T), f = (h, a) => p.evaluate(h, a);
// Quanto le note escono dal riquadro, e quanto distano le note di due righi nello stesso posto.
const misura = () => f(() => {
  const m = base.motore, per = Map.groupBy(m.accordi(base.oggetto, 0), (a) => a.voce), y = [...per.values()].map((l) => m.posizioni(base.oggetto, l[0].id, l.at(-1).id).accordi.map((a) => a.note.map((n) => n[1])));
  return { alto: Math.min(...y.flat(2)), fondo: modulo.pixel() - Math.max(...y.flat(2)), fra: y[1] ? Math.min(...y[0].map((n, i) => Math.min(...y[1][i]) - Math.max(...n))) : 99, h: modulo.pixel(), v: m.leggi(base.oggetto, 'voicespacing') };
});
const cambia = async (voce, indice, nome) => { await f(([v, i, n]) => { base.scegli([{ voce: v, misura: 1, indice: i }]); base.azione([`pitch = ${n}`]); }, [voce, indice, nome]); await p.waitForTimeout(700); };
await p.waitForTimeout(600); const prima = await misura();
await cambia(1, 1, 'C9'); await cambia(1, 3, 'C2'); await cambia(2, 1, 'C8'); await cambia(2, 3, 'C1');
const dopo = await misura(); await p.screenshot({ path: '/tmp/spazio.png' });
ok(dopo.alto > 0 && dopo.fondo > 0, `tutto dentro il riquadro: sopra ${dopo.alto}, sotto ${dopo.fondo}`);
ok(dopo.fra > 0, `i due righi non si toccano: ${dopo.fra} px`);
ok(dopo.h > prima.h, `il riquadro è cresciuto: ${prima.h} → ${dopo.h}`);
for (const [v, i] of [[1, 1], [1, 3], [2, 1], [2, 3]]) await cambia(v, i, 'C5');
const fine = await misura(); ok(fine.h === prima.h && fine.v === prima.v, `rientrate le note torna com'era: ${fine.h}, ${fine.v}`);
ok(!errori.length, `nessun errore ${errori.join(' ')}`);
{ // Due voci sullo stesso rigo non devono chiedere spazio fra loro (lo score si rimpiccioliva).
  const { p: q, chiudi: c2 } = await pagina('score [numparts 1 2] [ [ [[4 4]] [1/1 [6000 100]] ] [ [[4 4]] [1/1 [6400 100]] ] [ [[4 4]] [1/1 [5500 100]] ] ]');
  await q.waitForTimeout(900); const v = await q.evaluate(() => base.motore.leggi(base.oggetto, 'voicespacing'));
  ok(v.split(' ').every((x) => Number(x) < 90), `due voci sullo stesso rigo: spazio ${v}`); await c2();
}
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
