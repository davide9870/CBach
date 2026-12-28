// forza-dorico.mjs — la durata forzata insieme ai comandi rifatti dopo le prove in Dorico:
// resto di una nota lunga, gruppi irregolari che prendono le note seguenti, acciaccature, Alt e frecce.
//   APP=/percorso/app USCITA=/tmp node prove/editor/forza-dorico.mjs
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const n = (d, p) => `[${d} [${p} 100]]`, m = (x) => `[ [[4 4] [[1/4 60]]] ${x} ]`;
const T = `score [ ${m(`${n('1/8', 'G5')} ${n('1/4', 'A5')} ${n('1/4', 'B5')} ${n('1/8', 'G5')} ${n('1/8', 'A5')} ${n('1/8', 'B5')}`)} ${m(`${n('1/8', 'G5')} ${n('3/4', 'A5')} ${n('1/8', 'G5')}`)} ${m('[-1/1]')} ]`;
const { p, errori, chiudi } = await pagina(T, { opzioni: { viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 } });
const ev = (f, a) => p.evaluate(f, a), testo = () => ev(() => base.testo());
const figure = (misura) => ev((i) => base.musica()[0][i - 1].accordi.map((a) => `${a.grazia ? 'g' : ''}${a.durata.join('/')}${a.pausa ? 'r' : ' ' + a.note.map((x) => x.mostrato + (x.legata ? '~' : '')).join('+')}`).join(', '), misura);
const preme = async (...t) => { for (const x of t) { await p.keyboard.press(x); await p.waitForTimeout(150); } };
const scegli = (...l) => ev((l) => { base.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice }))); base.riquadro.tela.focus(); }, l);
const punto = (misura, posizione) => ev((x) => { base.scegli([]); base.mettiPunto({ voce: 1, ...x }); base.riquadro.tela.focus(); }, { misura, posizione });
const scatta = async (nome) => { await p.waitForTimeout(250); await p.screenshot({ path: `${USCITA}/forza-${nome}.png` }); };
const una = async (che, fa, misura, atteso) => { const prima = await testo(); await fa(); const f = await figure(misura); ok(che, typeof atteso === 'function' ? atteso(f) : f === atteso, f); console.log('     ', f); const cambia = await testo() !== prima; if (cambia) { await scatta('d-' + che.replace(/\W+/g, '-').slice(0, 24)); await preme('Control+z'); ok('  un solo Cmd Z', await testo() === prima); } return cambia; };
const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(b.x + 700, b.y + 100);

await scegli([1, 1, 3]); await preme('o'); await scegli([1, 2, 2]); await preme('o');
ok('due misure con una forzata', (await figure(1)).includes('1/4 B4,') && (await figure(2)).startsWith('1/8 G4, 3/4 A4, 1/8'), await figure(2)); const base0 = await testo();
await preme('Shift+N');
await una('nota dentro la lunga forzata: il resto resta nota', async () => { await punto(2, '3/8'); await preme('5', 'c'); }, 2, '1/8 G4, 1/4 A4, 1/8 C5~, 1/8 C5, 1/4 A4, 1/8 G4');
await una('nota accanto alla forzata', async () => { await punto(1, '0'); await preme('4', 'd'); }, 1, (f) => f.includes('1/4 B4,'));
await una('acciaccatura davanti alla forzata', async () => { await punto(1, '3/8'); await preme('/', '3', 'c'); }, 1, (f) => /1\/4 B4/.test(f)); await preme('/');
await una('accordo sulla forzata', async () => { await punto(1, '3/8'); await preme('q', 'd'); }, 1, (f) => /1\/4 (B4\+D|D\d\+B)/.test(f)); await preme('q');
await una('acciaccatura con O acceso', async () => { await punto(3, '0'); await preme('o', '/', '3', 'c'); }, 3, (f) => /r/.test(f)); await preme('/');
await una('con O: nota oltre la stanghetta', async () => { await punto(2, '7/8'); await preme('5', 'f'); }, 3, (f) => f.startsWith('1/8 F4')); await preme('o', 'Escape');
ok('le misure sono come prima', await testo() === base0);
for (const [r, i] of [['3:2', 2], ['3:2', 3], ['5:4', 1], ['3:2', 5]]) await una(`gruppo ${r} dalla nota ${i}`, async () => { await scegli([1, 1, i]); const x = await ev((r) => base.gruppo(r), r); console.log('     ', JSON.stringify(x)); }, 1, () => true);
await una('Alt freccia sulla forzata', async () => { await scegli([1, 1, 3]); await preme('Alt+ArrowRight'); }, 1, () => true);
await una('Alt freccia accanto', async () => { await scegli([1, 1, 6]); await preme('Alt+ArrowLeft'); }, 1, () => true);
ok('nessun errore in console', !errori.length, errori.join(' · ').slice(0, 400));
await chiudi(); process.exit(no ? 1 : 0);
