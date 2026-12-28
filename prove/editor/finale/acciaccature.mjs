// Uso: node prove/editor/finale/acciaccature.mjs     (serve uscita/web e playwright)
// Acciaccature: griglia sulle note, cursore fra le note del gruppo, gruppo prima della stanghetta e ritorno.
import { pagina } from '../pagina.mjs';
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, g = (...n) => `[g ${n.map((x) => q(x, '1/8')).join('')}] `;
const T = `score [ [ [[4 4]] ${g(6200, 6200, 6200, 6400)}${q(6000)}${g(6200, 6400, 6500, 6700)}${q(6000)}${q(6200)}${q(6200)} ] [ [[4 4]] ${g(6200, 6500)}${q(6400)} [-3/4] ] ]`;
const { p, errori, chiudi } = await pagina(T), w = () => p.waitForTimeout(200), f = (h, a) => p.evaluate(h, a); let no = 0;
const ok = (che, si, altro = '') => { console.log(`${si ? 'ok ' : 'NO '} ${che}${si ? '' : `: ${altro}`}`); if (!si) no++; };
const nomi = () => f(() => base.musica()[0].map((m) => m.accordi.map((a) => (a.grazia ? 'g' : '') + a.note.map((n) => n.nome).join('+')).join(' ')).join(' | '));
await f(() => { base.accendi(true); base.inserimento.attiva(true); base.riquadro.tela.focus(); base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 4] }); base.inserimento.comandi.acciaccature(); }); await w();
const gr = await f(() => [...base.inserimento.calcola().grazie.values()]), l = await f(() => base.inserimento.calcola().linee.filter((x) => x.m === 1 && x.p[0] === 1 && x.p[1] === 4).map((x) => x.x));
ok('la griglia del secondo tempo sta sulla nota, dopo le sue acciaccature', gr.length === 3 && Math.abs(l[0] - gr[1].nota) < 1 && l[0] > gr[1].xs.at(-1), JSON.stringify([l, gr[1]]));
const t0 = await f(() => base.testo()), prima = await nomi();
await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await w(); await p.keyboard.press('b'); await w();
ok('due frecce a sinistra e una lettera: la nota entra fra la seconda e la terza', (await nomi()).includes('C5 gD5 gE5 gB4 gF5 gG5 C5'), await nomi());
await p.keyboard.press('a'); await w(); ok('e la seguente dopo di lei', (await nomi()).includes('gE5 gB4 gA4 gF5'), await nomi());
await f(() => { base.annulla(); base.annulla(); }); await w(); ok('un annulla per nota', await f(() => base.testo()) === t0);
await f(() => { base.mettiPunto({ voce: 1, misura: 2, posizione: [0, 1] }); base.inserimento.comandi.stanghetta(); }); await w();
ok('prima della stanghetta', (await nomi()).includes('D5 gD5 gF5 | E5'), await nomi()); const t1 = await f(() => base.testo());
await f(() => base.inserimento.comandi.stanghetta()); await w(); ok('e di nuovo dopo', await nomi() === prima, await nomi());
await f(() => base.annulla()); await w(); ok('un solo annulla', await f(() => base.testo()) === t1);
await f(() => base.annulla()); await w(); ok('e torna all’inizio', await f(() => base.testo()) === t0);
await f(() => { base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); }); await f(() => base.inserimento.comandi.stanghetta()); await w(); ok('alla prima battuta non si può', await f(() => base.testo()) === t0);
// Con il mouse, fra le acciaccature: il clic fra la seconda e la terza le mette lì.
await f(() => { base.inserimento.attiva(true); if (!base.inserimento.stato.grazia) base.inserimento.comandi.acciaccature(); }); await w(); await p.waitForTimeout(400);
const m = await f(() => { const c = base.inserimento.calcola(), r = base.riquadro.tela.getBoundingClientRect(), q = c.righi[0], g = c.grazie.values().next().value; return { x: r.x + (g.xs[1] + g.xs[2]) / 2 + 2, y: r.y + (q.y0 + q.y1) / 2 }; });
const primaM = (await nomi()).split(' '); await p.mouse.click(m.x, m.y); await p.waitForTimeout(500); const dopoM = (await nomi()).split(' ');
ok('clic fra due acciaccature', dopoM.length === primaM.length + 1 && dopoM[1] === primaM[1] && dopoM[3] === primaM[2] && dopoM[2].startsWith('g'), JSON.stringify([primaM, dopoM]));
// Chord sulle acciaccature: acceso dopo averne scritta una, la nota seguente va nello stesso accordo.
await f(() => { base.annulla(); base.inserimento.attiva(false); base.inserimento.attiva(true); base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 2] }); base.inserimento.comandi.acciaccature(); }); await w();
const conta = async () => (await nomi()).split(' ');
const c0 = await conta(); await p.keyboard.press('c'); await w(); await p.keyboard.press('q'); await w(); await p.keyboard.press('e'); await w(); const c1 = await conta();
ok('Chord acceso dopo un’acciaccatura: un solo accordo di acciaccatura', c1.length === c0.length + 1 && c1.some((x) => /^gC\d\+E\d$/.test(x)), JSON.stringify(c1));
await p.keyboard.press('g'); await w(); const c2 = await conta(); ok('la terza nota si aggiunge', c2.length === c1.length && c2.some((x) => /^gC\d\+E\d\+G\d$/.test(x)), JSON.stringify(c2));
// Con Chord acceso, il clic sopra la testa di un'acciaccatura aggiunge la nota a quella.
await f(() => { base.annulla(); base.annulla(); base.annulla(); base.inserimento.attiva(true); if (!base.inserimento.stato.grazia) base.inserimento.comandi.acciaccature(); if (!base.inserimento.stato.accordo) base.inserimento.comandi.accordo(); }); await w(); await p.waitForTimeout(400);
const t = await f(() => { const c = base.inserimento.calcola(), r = base.riquadro.tela.getBoundingClientRect(), q = c.righi[0], g = c.grazie.values().next().value; return { x: r.x + g.xs[1], y: r.y + q.y0 - 6 }; });
const h0 = await conta(); await p.mouse.click(t.x, t.y); await p.waitForTimeout(500); const h1 = await conta();
ok('Chord e clic sopra un’acciaccatura: la nota va in quella', h1.length === h0.length && h1[1].startsWith(`${h0[1]}+`), JSON.stringify([h0.slice(0, 4), h1.slice(0, 4)]));
ok('nessun errore', !errori.some((e) => !/bell|initializing/.test(e)), errori.join(' | '));
console.log(no ? `${no} no` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
