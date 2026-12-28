// Uso: node prove/editor/finale/ascolto-incroci.mjs     (serve uscita/web e playwright)
// Che cosa esce dall'ascolto (altezze, forza, ripetizioni) con più funzioni insieme. Non è ascolto a orecchio.
import { pagina } from '../pagina.mjs';
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, m = (x) => `[ [[4 4] [[1/4 60]]] ${x}] `;
const BRANO = `score [clefs G] [ ${m(q(6000) + q(6200) + q(6400) + q(6500))}${m(q(7000) + q(7000) + q(7200) + q(7400))} ]`;
const { p, errori, chiudi } = await pagina(BRANO), calma = (n = 130) => p.waitForTimeout(n); let no = 0;
const segno = async (l, t, x) => { await p.evaluate((l) => { base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))); base.riquadro.tela.focus(); }, l); await calma(50); if (!x) await p.keyboard.press(t); else { const e = await p.evaluate(([t, x]) => base.popover.esegui(t, x), [t, x]); if (e) throw Error(`${t} ${x}: ${e}`); } await calma(); };
const legge = () => p.evaluate(async () => {
  const { completa, leggiNote } = await import('/ascolto/note.js');
  let l = completa(base.motore.note(base.oggetto).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
  for (const f of base.ascolto.modificatori) l = f(l, base.oggetto) ?? l;
  return l.filter((n) => n.vel > .5).map((n) => ({ t: Math.round(n.onset), d: Math.round(n.durata), c: Math.round(n.cents), v: Math.round(n.vel), colpi: n.colpi?.length ?? 0, su: [...new Set((n.colpi ?? []).map((k) => Math.round(k.cents ?? n.cents)))], curva: (n.breakpoints?.length ?? 0) > 2 }));
});
// I glissandi si vedono solo suonando davvero: ciò che arriva al suono in 4,5 secondi, senza le note mute.
const suona = () => p.evaluate(async () => {
  const a = base.ascolto, v = a.suoni, prima = v.suona, l = []; await v.prepara?.('sine'); v.suona = (_, c, n, q) => { if (n.amp > 1e-5) l.push({ t: q, c: Math.round(n.c[0][1]), fine: Math.round(n.c.at(-1)[1]), d: n.durata }); };
  base.scegli([]); base.motore.invia(base.oggetto, 0, 'setcursor 0'); a.suona(base.oggetto); await new Promise((f) => setTimeout(f, 4500)); a.ferma(base.oggetto); v.suona = prima; return l;
});
const prova = async (nome, segni, giusto, esce = legge) => {
  errori.length = 0; await p.evaluate((t) => { cbach.invia('score', t); base.scegli([]); }, BRANO); await calma(200);
  try { for (const s of segni) await segno(...s); await calma(200); const l = await esce(), r = giusto(l); if (r !== true) no++; console.log(`${r === true ? 'ok ' : 'NO '} ${nome}${r === true ? '' : `: ${r || ''} ${JSON.stringify(l)}`}`); } catch (e) { no++; console.log(`NO  ${nome}: ${String(e.message).split('\n')[0]}`); }
};
const M1 = [[1, 1], [1, 2], [1, 3], [1, 4]], c = (l) => l.map((n) => n.c).join(' '), v = (l) => l.map((n) => n.v);
await prova('brano nudo', [], (l) => c(l) === '6000 6200 6400 6500 7000 7000 7200 7400' && l[1].t - l[0].t === 1000);
await prova('8va, chiave di basso e armatura insieme: solo l’8va sposta il suono', [[M1, 'Shift+C', '8va'], [[[2, 1]], 'Shift+C', 'bass']], (l) => c(l) === '7200 7400 7600 7700 7000 7000 7200 7400');
await prova('tremolo su una nota sotto 15ma', [[M1, 'Shift+C', '15ma'], [[[1, 1]], 'Shift+R', '3']], (l) => l[0].colpi === 8 && l[0].su.join() === '8400');
await prova('tremolo fra due sotto 8vb, forte', [[M1, 'Shift+C', '8vb'], [[[1, 1], [1, 2]], 'Shift+R', '32'], [[[1, 1]], 'Shift+D', 'ff']], (l) => { const a = l.filter((n) => n.colpi); return a.length > 0 && a.flatMap((n) => n.su).sort().join().includes('4800') && a[0].v > 100; });
await prova('note legate con T: un attacco solo, lungo il doppio', [[[[2, 1], [2, 2]], 't']], (l) => l.length === 7 && l[4].d > 1900);
await prova('legate con T e poi 8va: un attacco solo un’ottava sopra', [[[[2, 1], [2, 2]], 't'], [[[2, 1], [2, 2]], 'Shift+C', '8va']], (l) => l.length === 7 && l[4].c === 8200 && l[4].d > 1900);
await prova('forcella p<f con le note di mezzo più forti via via', [[[[1, 1], [1, 2], [1, 3]], 'Shift+D', 'p<f']], (l) => v(l)[0] < v(l)[1] && v(l)[1] < v(l)[2] && v(l)[2] < v(l)[3] && v(l)[4] === v(l)[3]);
await prova('f>o e poi mf sulla nota dopo', [[[[1, 1]], 'Shift+D', 'f>o'], [[[1, 2]], 'Shift+D', 'mf']], (l) => l[0].v > l[1].v && l.length === 8);
await prova('forcella e poi la prima nota divisa con U: nessuna muta', [[[[1, 1], [1, 2], [1, 3]], 'Shift+D', 'p<f'], [[[1, 1]], 'u']], (l) => l.every((n) => n.v > 20));
await prova('tempo q=120 dalla misura 2', [[[[2, 1]], 'Shift+T', 'q=120']], (l) => l[5].t - l[4].t === 500 && l[1].t - l[0].t === 1000);
await prova('glissando suonato: un suono solo da C4 a B♭4', [[[[1, 1], [2, 1]], 'Shift+O', 'gliss']], (l) => l[0].c === 6000 && l[0].fine === 7000 && l.length === 1, suona);
await prova('glissando suonato sotto 8va: un suono solo un’ottava sopra', [[[[1, 1], [2, 1]], 'Shift+O', 'gliss'], [[[1, 1], [2, 1]], 'Shift+C', '8va']], (l) => l[0].c === 7200 && l[0].fine === 8200 && l.length === 1, suona);
await prova('terzina con tremolo: durate della terzina, ripetizioni intere', [[[[1, 1]], 'Shift+G', '3:2'], [[[1, 1]], 'Shift+R', '2']], (l) => Math.abs(l[1].t - 667) < 2 && l[0].colpi >= 3);
await prova('metro 3/4: gli istanti non cambiano', [[[[1, 1]], 'Shift+M', '3/4']], (l) => c(l) === '6000 6200 6400 6500 7000 7000 7200 7400' && l.every((n, i) => n.t - l[0].t === i * 1000));
await prova('8va tolta con loco: tutto come prima', [[M1, 'Shift+C', '8va'], [M1, 'Shift+C', 'loco']], (l) => c(l) === '6000 6200 6400 6500 7000 7000 7200 7400');
await prova('tecnica con simbolo, accento e corona: non cambiano altezze e istanti', [[[[1, 1]], 'Shift+P', 'pizz.'], [[[1, 2]], 'Shift+H', 'fermata']], (l) => c(l) === '6000 6200 6400 6500 7000 7000 7200 7400' && l[2].t - l[1].t === 1000);
console.log(no ? `${no} no` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
