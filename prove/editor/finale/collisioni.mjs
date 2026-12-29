// collisioni.mjs — come in Dorico: l'8vb sta sotto le note, le dinamiche sotto l'8vb, e il rigo dopo si allontana.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t) => { console.log(`${si ? 'ok ' : 'NO '} ${t}`); if (!si) no++; };
const n = (c) => `[1/4 [${c} 100]] `;
const T = `score [ [ [[4 4]] ${n(4000)}${n(4300)}${n(4000)}${n(4800)} ] ] [ [ [[4 4]] ${n(6000)}${n(6000)}${n(6000)}${n(6000)} ] ]`;
const { p, chiudi } = await pagina(T), f = (h, a) => p.evaluate(h, a);
const tutte = () => base_();
function base_() { return f(() => base.scegli([1, 2, 3, 4].map((i) => ({ voce: 1, misura: 1, indice: i })))); }
// Posti in pixel: fondo delle note della prima voce, linea dell'8vb, centro delle dinamiche, riga in alto del secondo rigo.
const stato = () => f(() => {
  const m = base.motore, l = m.accordi(base.oggetto, 0).filter((a) => a.voce === 1);
  const note = Math.max(...m.posizioni(base.oggetto, l[0].id, l.at(-1).id).accordi.flatMap((a) => a.note.map((n) => n[1])));
  const r = [...m.chiedi(base.oggetto, 'dumpmeasurepixelpos')[0][1].matchAll(/\[ ([\d.]+) ([\d.]+) \] \]/g)].map((x) => [Number(x[1]), Number(x[2])]);
  const o = base.chiavi?.postoOttave()?.[0], c = base.spazio.dinamiche.catene().find((c) => c.voce === 1), din = c ? r[0][1] + c.D * (r[0][1] - r[0][0]) / 4 : -Infinity;
  return { note, ottava: o?.y1 ?? null, din, secondo: r[1][0], catene: base.spazio.dinamiche.catene().length, spazi: m.leggi(base.oggetto, 'voicespacing') };
});
await p.waitForTimeout(600); await stato();
await tutte(); await f(() => { base.popover.esegui('Shift+D', 'p<f'); base.scegli([]); }); await p.waitForTimeout(900);
const a = await stato();
ok(a.din > a.note + 4, `le dinamiche stanno sotto le note basse: note ${a.note}, dinamiche ${a.din}`);
ok(a.secondo > a.din + 4, `il secondo rigo sta sotto le dinamiche: ${a.secondo}`);
await tutte(); await f(() => { base.ottava('8vb'); base.scegli([]); }); await p.waitForTimeout(900);
const b = await stato(); await p.screenshot({ path: '/tmp/collisioni.png', clip: { x: 0, y: 160, width: 520, height: 260 } });
ok(b.ottava !== null && b.din > b.ottava, `le dinamiche stanno sotto l'8vb: linea ${b.ottava}, dinamiche ${b.din}`);
ok(b.secondo > b.din + 4, `il secondo rigo si è spostato: ${b.secondo}`);
await tutte(); await f(() => { base.ottava(null); base.scegli([]); }); await p.waitForTimeout(900);
await tutte(); await f(() => { base.popover.esegui('Shift+D', 'none'); base.scegli([1, 2, 3, 4].map((i) => ({ voce: 1, misura: 1, indice: i }))); base.azione(['pitch = C5']); }); await p.waitForTimeout(1200);
const c = await stato(); ok(!c.catene && c.spazi === '0. 26. 26.', `senza segni e con note normali torna com'era: ${c.catene}, ${c.spazi}`);
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
