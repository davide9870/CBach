// frecce.mjs — nella pagina vera: le frecce scelgono le note fuori dall'inserimento.
//   APP=/percorso/app node prove/editor/frecce.mjs
import { pagina } from './pagina.mjs';
const q = (n) => `[1/4 [${n} 100]] `, m = (x) => `[ [[4 4] [[1/4 72]]] ${x} ]`;
const { p, errori, chiudi } = await pagina(`score [ ${m(q(6000) + q(6200) + '-1/4 ' + q(6500))} ${m(q(6700) + q(6900) + q(7100) + q(7200))} ]`);
let no = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok ' : 'NO ', n, x); if (!c) no++; };
const scelte = () => p.evaluate(() => base.scelta().map((a) => `${a.misura}.${a.indice}`).join(' '));
const scegli = async (m, i) => { await p.evaluate(([m, i]) => { base.scegli([{ voce: 1, misura: m, indice: i }]); base.riquadro.tela.focus(); }, [m, i]); const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(b.x + 400, b.y + 60); await p.waitForTimeout(150); };
const preme = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(300); errori.splice(0, errori.length, ...errori.filter((e) => !/wrong input list/.test(e)));  /* lo scrive bach alla prima scelta con freccia, anche con il suo Cmd freccia */ return scelte(); };
let visti = 0; const nuovi = (dove) => { if (errori.length > visti) console.log('   errori dopo', dove, errori.slice(visti).join(' | ')); visti = errori.length; };
const testo = () => p.evaluate(() => base.testo()), inizio = await testo();
await scegli(1, 1);
let s = await preme('ArrowRight'); ok('destra: nota seguente', s === '1.2', s);
s = await preme('ArrowRight'); ok('destra: la pausa', s === '1.3', s);
await preme('ArrowRight'); s = await preme('ArrowRight'); ok('destra: passa la stanghetta', s === '2.1', s);
s = await preme('ArrowLeft'); ok('sinistra: torna indietro', s === '1.4', s);
ok('la musica non cambia', (await testo()) === inizio);
nuovi('frecce'); await p.evaluate(() => base.inserimento.attiva(true)); await scegli(1, 1);
s = await preme('ArrowRight'); ok('in inserimento la freccia muove il cursore, non la scelta', s !== '1.2', s);
nuovi('inserimento'); await p.evaluate(() => base.inserimento.attiva(false)); await scegli(1, 1); await p.evaluate(() => cbach.invia('score', 'cbach.editor 0')); await p.waitForTimeout(200);
s = await preme('ArrowRight'); ok('editor spento: la freccia resta quella di bach', s === '1.1', s);
// Su e giù fra i righi e dentro gli accordi, Alt su e giù per l'altezza, P per l'ascolto, comandi per misure e chiavi.
{ const due = `score [ ${m(q(7200) + q(7400) + q(7600) + q(7700))} ${m(q(7200) + q(7200) + q(7200) + q(7200))} ] [ ${m('[1/2 [6000 100] [6400 100]] [1/2 [6200 100]]')} ${m('[1/1 [6000 100]]')} ]`;
  await p.evaluate((t) => { cbach.invia('score', 'cbach.editor 1'); cbach.invia('score', t); }, due); await p.waitForTimeout(500);
  const chi = () => p.evaluate(() => base.scelta().map((a) => `${a.voce}.${a.misura}.${a.indice}:${a.note}`).join(' ')), altezze = () => p.evaluate(() => base.musica().map((v) => v.map((x) => x.accordi.map((a) => a.note.map((n) => n.cents).join('+')).join(' ')).join(' | ')).join(' // '));
  await scegli(1, 2); const t0 = await testo(), a0 = await altezze();
  await preme('ArrowDown'); s = await chi(); ok('giù: il rigo sotto', s.startsWith('2.1.1'), s); await preme('ArrowUp'); s = await chi(); ok('su: torna sopra', s.startsWith('1.1.'), s); ok('su e giù non cambiano la musica', (await testo()) === t0);
  await scegli(1, 2); await preme('Alt+ArrowUp'); s = await altezze(); ok('Alt su: un semitono in su', s === a0.replace('7400', '7500'), s); await preme('Alt+ArrowDown'); ok('Alt giù: torna', (await altezze()) === a0);
  await preme('Control+Alt+ArrowUp'); s = await altezze(); ok('Ctrl Alt su: un’ottava', s === a0.replace('7400', '8600'), s); await preme('Control+Alt+ArrowDown'); ok('Ctrl Alt giù: torna', (await altezze()) === a0);
  // Cmd clic (Ctrl fuori dal Mac): aggiunge alla scelta e toglie, senza cancellare.
  { const testa = (v, i, k) => p.evaluate(([v, i, k]) => { const suoi = base.motore.accordi(base.oggetto, 0).filter((a) => a.voce === v), r = base.riquadro.tela.getBoundingClientRect(), n = base.motore.posizioni(base.oggetto, suoi[i].id, suoi[i].id).accordi[0].note[k]; return [r.x + n[0], r.y + n[1]]; }, [v, i, k]);
    const clic = async (...q) => { const [x, y] = await testa(...q); await p.keyboard.down('Control'); await p.mouse.click(x, y); await p.keyboard.up('Control'); await p.waitForTimeout(200); return chi(); };
    await scegli(1, 1); s = await clic(1, 2, 0); ok('Cmd clic: aggiunge la nota', s === '1.1.1:1 1.1.3:1', s); s = await clic(2, 0, 1); ok('Cmd clic: una nota di un accordo', s === '1.1.1:1 1.1.3:1 2.1.1:2', s);
    s = await clic(1, 2, 0); ok('Cmd clic su una scelta: la toglie', s === '1.1.1:1 2.1.1:2', s); ok('Cmd clic non cancella nulla', (await testo()) === t0 || (await altezze()) === a0);
    // Vicino alla testa e sul gambo; sul vuoto; un riquadro con Cmd premuto prima o dopo: mai misure in più, mai il riquadro di bach.
    const misure = () => p.evaluate(() => base.musica().map((v) => v.length).join()), quante0 = await misura0(), premi = async (x, y, f) => { await p.keyboard.down('Control'); await p.mouse.move(x, y); await p.mouse.down(); await f?.(); await p.mouse.up(); await p.keyboard.up('Control'); await p.waitForTimeout(200); return chi(); };
    async function misura0() { return misure(); }
    const [x, y] = await testa(1, 1, 0), [xb, yb] = await testa(2, 1, 0);
    await scegli(1, 1); s = await premi(x + 4, y + 16); ok('Cmd clic sul gambo: aggiunge la nota', s === '1.1.1:1 1.1.2:1', s);
    await scegli(1, 1); s = await premi(x + 500, y + 60); ok('Cmd clic sul vuoto: la scelta resta', s === '1.1.1:1', s);
    await scegli(1, 1); s = await premi(xb - 9, yb - 26, async () => { await p.mouse.move(xb + 9, yb + 9, { steps: 4 }); }); ok('Cmd trascina: aggiunge le note del riquadro', s === '1.1.1:1 2.1.2:1', s);
    const altezze0 = await altezze();
    await scegli(1, 1); await p.mouse.move(xb - 9, yb - 26); await p.mouse.down(); await p.mouse.move(xb - 4, yb - 20); await p.keyboard.down('Control'); await p.mouse.move(xb + 9, yb + 9, { steps: 4 }); await p.mouse.up(); await p.keyboard.up('Control'); await p.waitForTimeout(700);
    await p.mouse.move(xb + 5, yb - 26); await p.mouse.down(); await p.mouse.move(xb + 9, yb + 30, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(200);
    ok('Cmd premuto dopo: nessun riquadro che sposta le altezze', (await altezze()) === altezze0, await altezze()); ok('e nessuna misura in più', (await misure()) === quante0, await misure());
    // Con uno slot aperto Cmd clic resta di bach: la scelta della pagina non cambia.
    await scegli(1, 1); await p.evaluate(() => base.motore.tasto(base.oggetto, 49, 0)); await p.waitForTimeout(400); s = await premi(xb, yb); ok('Cmd clic con uno slot aperto: non è suo', !s.includes('2.1.2'), s); await preme('Escape');
    await p.evaluate((t) => cbach.invia('score', t), due); await p.waitForTimeout(400); }
  const ascolta = async (k) => { await p.evaluate(() => { window.uscite = []; window.via?.(); window.via = base.motore.su('uscita', (o, n, t) => { if (/^(note|chord|play|stop|end)\b/.test(t)) uscite.push(t); }); }); await p.keyboard.press(k); await p.waitForTimeout(3200); return p.evaluate(() => uscite.filter((t) => /^(note|chord)/.test(t)).map((t) => t.match(/\b7[2467]00\b/)?.[0] ?? 'basso')); };
  await scegli(1, 3); let u = await ascolta('p'); ok('P con una nota: parte da lì', u.length > 2 && !u.includes('7400') && u.includes('7600') && u.includes('7700'), u.join()); 
  await preme('p'); ok('P durante l’ascolto: ferma', !(await p.evaluate(() => base.ascolto.staSuonando(base.oggetto))));
  await p.evaluate(() => base.scegli([{ voce: 1, misura: 1, indice: 2 }, { voce: 1, misura: 1, indice: 3 }])); u = await ascolta('p'); ok('P con due note: solo quelle', u.join() === '7400,7600', u.join());
  // Finite le note scelte l'ascolto si ferma, anche con una nota legata e con due righi; prima di allora no.
  { const dura = async (testo, scelta, tempo) => { await p.evaluate(([t, s]) => { cbach.invia('score', t); base.scegli(s); base.riquadro.tela.focus(); }, [testo, scelta]); await p.waitForTimeout(300); await p.keyboard.press('p');
      await p.waitForFunction(() => base.ascolto.staSuonando(base.oggetto)); const t = Date.now(); let cursore = 0; while (Date.now() - t < tempo + 3000) { const c = await p.evaluate(() => base.ascolto.staSuonando(base.oggetto) ? base.ascolto.cursore(base.oggetto) : -1); if (c < 0) break; cursore = c; await p.waitForTimeout(20); } return Math.round(cursore); };
    const v = m(q(6000) + q(6200) + q(6400) + q(6500)).replace('1/4 72', '1/4 120'), lunga = v + v + v, uno = (indice, voce = 1) => ({ voce, misura: 1, indice }), vicino = (x, y) => x > y - 150 && x <= y + 60;
    let f = await dura(`score [ ${lunga} ]`, [uno(1), uno(2)], 1000); ok('P: finite le due note si ferma', vicino(f, 1000), f);
    f = await dura(`score [ ${lunga} ] [ ${lunga} ]`, [uno(1), uno(4, 2)], 2000); ok('P: due righi, aspetta la nota che finisce per ultima', vicino(f, 2000), f);
    const legate = m('[1/4 [6000 100]] [1/4 [6200 100 1]] [1/4 [6200 100]] [1/4 [6500 100]]').replace('1/4 72', '1/4 120');
    f = await dura(`score [ ${legate + v + v} ]`, [uno(1), uno(2)], 1500); ok('P: una nota legata suona fino in fondo', vicino(f, 1500), f);
    await p.evaluate((t) => cbach.invia('score', t), due); await p.waitForTimeout(400); }
  await scegli(1, 2); const quante = () => p.evaluate(() => base.musica().map((v) => v.length).join());
  await p.getByRole('spinbutton', { name: 'How many bars' }).fill('2'); await p.getByRole('button', { name: 'Add bars after the selected one' }).click(); await p.waitForTimeout(300); s = await quante(); ok('Add: due misure in più in ogni voce', s === '4,4', s);
  await scegli(2, 1); await p.getByRole('button', { name: 'Delete bars, from the selected one' }).click(); await p.waitForTimeout(300); s = await quante(); ok('Delete: due in meno', s === '2,2', s); ok('la musica è quella di prima', (await altezze()) === a0, await altezze());
  await scegli(1, 3); await p.getByRole('combobox', { name: 'Clef' }).selectOption('bass'); await p.waitForTimeout(400); s = await p.evaluate(() => base.chiavi.cambi().map((c) => `${c.v}.${c.m} ${c.chiave}`).join()); ok('Clef: il cambio nel punto scelto', s === '1.1 F', s);
  const a1 = await altezze(); await scegli(1, 4); await preme('Alt+ArrowUp'); s = await altezze(); ok('Alt su dopo un cambio di chiave: un semitono vero', s === a1.replace('7700', '7800'), s);
}
nuovi('editor spento'); ok('nessun errore in console', !errori.length, errori.join(' | ')); await chiudi(); process.exit(no ? 1 : 0);
