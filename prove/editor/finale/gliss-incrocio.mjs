// Uso: node prove/editor/finale/gliss-incrocio.mjs     (serve uscita/web e playwright)
// Glissando fra bicordi: le linee si incrociano dal tasto destro, e i gambi senza testa si fermano alla linea più vicina.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const q = (a, b) => `[0 [${a} 100] [${b} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4]] [g ${q(8100, 7700).repeat(4)}${q(7600, 7200)}]${'[1/4 [7600 100] [7200 100]]'}[-3/4] ] ]`);
const w = () => p.waitForTimeout(900), f = (h, a) => p.evaluate(h, a);
await f(() => base.accendi(true)); await w();
await f(() => { base.motore.invia(base.oggetto, 0, 'zoom 200'); base.motore.avanza(0); }); await w();
await f(() => { base.scegli([1, 5].map((indice) => ({ voce: 1, misura: 1, indice }))); base.glissando(); base.scegli([]); }); await w();
const nomi = () => f(() => base.musica()[0][0].accordi.slice(0, 5).map((a) => a.note.map((n) => n.cents).join('+')).join(' '));
const stato = () => f(() => base.glissando.parte.stato().tratti.map((t) => t.incrocio));
// Per ogni linea, se sale o scende da sinistra a destra, e quanto distano le due all'inizio e alla fine.
const linee = () => f(() => base.glissando.parte.tracciate().map((t) => [t.x0, t.f(t.x0), t.x1, t.f(t.x1)].map(Math.round)));
const incrociate = async () => { const [a, b] = await linee(); return (a[1] - b[1]) * (a[3] - b[3]) < 0; };
const clip = { x: 0, y: 90, width: 700, height: 220 };
ok(!(await incrociate()), 'prima le linee non si incrociano', JSON.stringify(await linee()));
await p.screenshot({ path: '/tmp/h/incrocio-prima.png', clip });
const prima = await nomi();
// Il menu del tasto destro sulla linea.
const punto = await f(() => { const t = base.glissando.parte.tracciate()[0], x = (t.x0 + t.x1) / 2, r = base.riquadro.tela.getBoundingClientRect(); return [r.left + x, r.top + t.f(x)]; });
const voce = async (testo) => { await p.mouse.click(punto[0], punto[1], { button: 'right' }); await p.waitForTimeout(300); const l = p.getByText(testo, { exact: true }); const c = await l.count(); if (c) await l.click(); else await p.keyboard.press('Escape'); await w(); return c; };
ok(await voce('Cross Glissando Lines') === 1, 'il menu sulla linea ha «Cross Glissando Lines»');
ok(JSON.stringify(await stato()) === '[true]' && await incrociate(), 'le linee si incrociano', JSON.stringify([await stato(), await linee()]));
const dopo = await nomi();
ok(dopo !== prima && dopo.split(' ')[0] === prima.split(' ')[0] && dopo.split(' ')[4] === prima.split(' ')[4], 'partenza e arrivo invariati, le note nascoste seguono le linee nuove', JSON.stringify([prima, dopo]));
await p.screenshot({ path: '/tmp/h/incrocio-dopo.png', clip });
ok(await f(() => base.glissando.parte.perXml().tratti[0].incrocio), 'MusicXML: il tratto è segnato come incrociato');
await f(() => base.annulla()); await w();
ok(JSON.stringify(await stato()) === '[false]' && !(await incrociate()), 'un Cmd Z torna alle linee di prima', JSON.stringify(await stato()));
await f(() => base.annulla(true)); await w();
ok(JSON.stringify(await stato()) === '[true]' && await incrociate(), 'ripeti le incrocia di nuovo');
ok(await voce('Uncross Glissando Lines') === 1 && JSON.stringify(await stato()) === '[false]' && !(await incrociate()), 'il menu le rimette dritte', JSON.stringify([await stato(), await nomi()]));
await f(() => { base.scegli([{ voce: 1, misura: 1, indice: 1 }]); base.glissando.parte.incrocia(); base.scegli([]); }); await w();
ok(JSON.stringify(await stato()) === '[true]' && await nomi() === dopo, 'vale anche con la nota di partenza scelta', JSON.stringify([await stato(), await nomi()]));
ok(!errori.length, 'nessun errore', errori.join(' '));
await chiudi();
// L'ascolto, su crome (le acciaccature stanno tutte allo stesso istante: l'ascolto su di loro qui non si prova).
const due = await pagina(`score [ [ [[4 4]] ${'[1/8 [8100 100] [7700 100]] '.repeat(4)}[1/8 [7600 100] [7200 100]] [-3/8] ] ]`);
const h = (g, a) => due.p.evaluate(g, a), aspetta = () => due.p.waitForTimeout(900);
await aspetta(); await h(() => base.accendi(true)); await aspetta();
await h(() => { base.scegli([1, 5].map((indice) => ({ voce: 1, misura: 1, indice }))); base.glissando(); base.scegli([]); }); await aspetta();
await h(() => { base.scegli([{ voce: 1, misura: 1, indice: 1 }]); base.glissando.parte.incrocia(); base.scegli([]); }); await aspetta();
const suono = await h(() => { base.ascolto.staSuonando = () => true; const t = base.glissando.parte.stato().tratti[0], vera = base.musica()[0][0].accordi, n = [];
  [t.testa, ...t.mezzo, t.a].forEach((a) => vera[a.indice - 1].note.forEach((x) => n.push({ voce: a.voce, onset: a.onset, durata: a.durata, cents: x.cents, vel: 100 })));
  return base.glissando.parte.modifica(n, base.oggetto).slice(0, 2).map((m) => [m.cents, Math.round(m.cents + m.breakpoints.at(-1)[1])]); });
ok(suono.map((x) => x.join('>')).sort().join() === '7700>7600,8100>7200', 'ascolto: la nota alta arriva a quella bassa e viceversa', JSON.stringify(suono));
ok(!due.errori.length, 'nessun errore nell’ascolto', due.errori.join(' '));
console.log(no ? `${no} NO` : 'tutto ok'); await due.chiudi(); process.exit(no ? 1 : 0);
