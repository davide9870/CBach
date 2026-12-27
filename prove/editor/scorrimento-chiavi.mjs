// scorrimento-chiavi.mjs — nella pagina vera, le chiavi a metà brano ferme mentre la musica scorre, come in Dorico.
//   APP=/percorso/app USCITA=/tmp node prove/editor/scorrimento-chiavi.mjs
// Serve anche web/editor/chiavi.js, che sta nel ramo del filo E: senza, lo dice ed esce.
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const voce = (n) => `[ [ [[4 4] [[1/4 60]]] [1/4 [${n[0]} 100]] [1/4 [${n[1]} 100]] [1/4 [${n[2]} 100]] [1/4 [${n[3]} 100]] ] [ [[4 4]] [1/2 [${n[4]} 100]] [1/2 [${n[5]} 100]] ] ]`;
const { p, errori, chiudi } = await pagina(`score ${voce(['G5', 'A5', 'C4', 'D4', 'E4', 'B5'])} ${voce(['G5', 'A5', 'D4', 'E4', 'C5', 'D5'])}`, { opzioni: { viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 } });
if (!(await p.evaluate(() => !!base.chiavi))) { console.log('manca web/editor/chiavi.js: prova non fatta'); await chiudi(); process.exit(2); }
const messe = await p.evaluate(() => [[1, 1, '1/2', 'F'], [1, 2, '1/2', 'G'], [2, 1, '1/2', 'F']].map(([voce, misura, posizione, k]) => base.cambiaChiave({ voce, misura, posizione }, k).ok));
ok('tre cambi messi', messe.every(Boolean)); await p.waitForTimeout(400);
// Il primo suono sotto ogni cambio, le altezze vere (una nota legata conta una volta), quante chiavi sono disegnate.
const stato = () => p.evaluate(() => {
  const m = base.musica(), t = (x) => (Array.isArray(x) ? x[0] / x[1] : Number(x));
  return { chiavi: base.chiavi.cambi().map((q) => `${q.v}:${q.m}:${q.t}:${q.chiave}→${m[q.v - 1][q.m - 1]?.accordi.find((a) => Math.abs(t(a.posizione) - q.t) < 1e-9)?.note[0]?.nome}`), note: m.map((v) => v.flatMap((b) => b.accordi).filter((a, i, l) => !l[i - 1]?.note[0]?.legata).flatMap((a) => a.note.map((n) => n.nome)).join(' ')), disegnate: base.chiavi.disegnate().map((d) => d[1]).join() };
});
const testo = () => p.evaluate(() => base.testo()), preme = async (t) => { await p.keyboard.press(t); await p.waitForTimeout(250); };
// Il puntatore si misura dalla tela: le barre delle altre parti spostano lo score.
const sopra = async () => { const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(b.x + 400, b.y + 60); };
const scatta = async (n) => { await p.mouse.move(5, 400); await p.waitForTimeout(250); await p.screenshot({ path: `${USCITA}/scorre-chiavi-${n}.png` }); await sopra(); };
const dopo = async (che, attese, note) => { await p.waitForTimeout(250); const s = await stato(); ok(`${che}: chiavi`, s.chiavi.join() === attese.join(), JSON.stringify(s)); ok(`${che}: altezze vere`, s.note[0] === note && s.note[1] === inizioS.note[1], JSON.stringify(s.note)); ok(`${che}: disegnate`, s.disegnate === 'F,G,F', s.disegnate); };
const indietro = async (che) => { await preme('Control+z'); const s = await stato(); ok(`${che}: un solo Cmd Z`, (await testo()) === inizio && JSON.stringify(s) === JSON.stringify(inizioS), JSON.stringify(s)); };
await sopra(); await p.waitForTimeout(100); const inizio = await testo(), inizioS = await stato(); console.log(JSON.stringify(inizioS)); await scatta('1-prima');
await preme('i');
const metti = (posizione, contenuto) => p.evaluate(([posizione, c]) => { const r = base.scorrimento.inserisci({ voce: 1, misura: 1, posizione }, c); return r.ok || r.errore; }, [posizione, contenuto]);
const FERME = (a, b) => [`1:1:0.5:F→${a}`, `1:2:0.5:G→${b}`, '2:1:0.5:F→D4'];
ok('inserisce', (await metti('1/4', '[1/4 [B5 100]]')) === true);
await dopo('una nota prima', FERME('A5', undefined), 'G5 B5 A5 C4 D4 E4 B5'); await scatta('2-inserito'); await indietro('una nota prima');
ok('inserisce', (await metti('0', '[1/1 [B5 100]]')) === true);
await dopo('una misura prima', FERME(undefined, 'C4'), 'B5 G5 A5 C4 D4 E4 B5'); await scatta('3-nota-tenuta'); await indietro('una misura prima');
ok('inserisce', (await metti('0', '[1/8 [B5 100]]')) === true);
await dopo('un ottavo prima', FERME('A5', undefined), 'B5 G5 A5 C4 D4 E4 B5'); await scatta('4-in-mezzo'); await indietro('un ottavo prima');
ok('inserisce', (await metti('0', '[[leveltype 16] [1/6 [B5 100]] [1/6 [B5 100]] [1/6 [B5 100]]] [1/4 [G5 100]]')) === true);
ok('inserisce', (await metti('0', '[1/4 [G5 100]]')) === true);
await dopo('una terzina a cavallo della chiave', FERME(undefined, 'C4'), 'G5 B5 B5 B5 G5 G5 A5 C4 D4 E4 B5'); await scatta('5-gruppo'); await preme('Control+z'); await indietro('una terzina a cavallo della chiave');
await p.evaluate(() => base.scegli([{ voce: 1, misura: 1, indice: 1 }])); await preme('Backspace');
await dopo('Backspace prima', FERME('D4', undefined), 'A5 C4 D4 E4 B5'); await scatta('6-tolta'); await indietro('Backspace prima');
await p.evaluate(() => base.scegli([{ voce: 1, misura: 1, indice: 3 }])); await preme('Backspace');
await dopo('Backspace sulla nota della chiave', FERME('D4', undefined), 'G5 A5 D4 E4 B5'); await indietro('Backspace sulla nota della chiave');
{ const r = await p.evaluate(() => base.scorrimento.durata({ voce: 1, misura: 1, posizione: '0' }, '1/2')); ok('durata', r.ok, r.errore); }
await dopo('durata', FERME('A5', undefined), 'G5 A5 C4 D4 E4 B5'); await indietro('durata');
ok('nessun errore in console', !errori.length, errori.join(' | ')); await chiudi(); process.exit(no ? 1 : 0);
