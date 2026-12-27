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
nuovi('editor spento'); ok('nessun errore in console', !errori.length, errori.join(' | ')); await chiudi(); process.exit(no ? 1 : 0);
