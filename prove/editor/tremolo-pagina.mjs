// tremolo-pagina.mjs — i tremoli nella pagina vera: campo Shift+R, elenco, disegno, ascolto, esportazione, editor spento.
//   APP=/percorso/app USCITA=/tmp node prove/editor/tremolo-pagina.mjs
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const M = (metro, x) => `[ [[${metro}]] ${x} ]`, n = (d, p, l = 0) => `[${d} [${p} 100 ${l}]]`;
const UNA = [M('4 4', `${n('1/4', 6000)} ${n('1/4', 6700)} ${n('1/8', 7200)} ${n('1/8', 7600)} ${n('1/4', 7900)}`), M('4 4', `${n('1/2', 6000)} [1/2 [6400 100] [6700 100]]`), M('4 4', `${n('1/16', 6000)} ${n('1/16', 6700)} ${n('1/16', 6200)} ${n('1/16', 6900)} ${n('1/4', 6500)} ${n('1/4', 7100)} [-1/4]`)];
const DUE = [M('4 4', `${n('1/4', 4800)} ${n('1/4', 6700)} ${n('1/2', 6000)}`), M('4 4', n('1/1', 5000)), M('4 4', n('1/1', 5000))], S = `score [clefs G FG] [ ${UNA.join(' ')} ] [ ${DUE.join(' ')} ]`;
const { p, errori, chiudi } = await pagina(S, { opzioni: { viewport: { width: 1300, height: 560 }, deviceScaleFactor: 2 } });
const ev = (f, a) => p.evaluate(f, a), att = (t = 250) => p.waitForTimeout(t), testo = () => ev(() => base.testo()), coppie = () => ev(() => JSON.stringify(base.tremolo.coppie()));
const scegli = (...l) => ev((l) => { const m = base.musica(); base.scegli(l.map(([v, b, i]) => m[v - 1][b - 1].accordi[i - 1])); }, l), scatta = async (nome) => { await att(400); await p.screenshot({ path: `${USCITA}/tremolo-${nome}.png` }); };
const campo = async (t) => { await ev(() => base.riquadro.tela.focus()); await p.keyboard.press('Shift+R'); await p.keyboard.type(t); await p.keyboard.press('Enter'); await att(); };
const t0 = await testo();
await scegli([1, 1, 1]); await campo('3'); ok('Shift+R 3', /trem3/.test(await testo())); const t1 = await testo(); await scegli([1, 1, 2]); await campo('////'); ok('////', /trem4/.test(await testo()));
await scegli([1, 1, 3], [1, 1, 4]); await campo('32'); ok('32: fra due note, disegnato', await coppie() === '[[1,1,3,3]]', await coppie());
await p.keyboard.press('Control+z'); await att(); ok('un Cmd Z', await coppie() === '[]'); await p.keyboard.press('Control+Shift+z'); await att(); ok('ripeti', await coppie() === '[[1,1,3,3]]', await coppie());
await scegli([1, 2, 1]); await p.getByLabel('Tremolo', { exact: true }).selectOption('32'); await att(); ok('dall’elenco', (await coppie()).includes('[1,2,1,3]'), await coppie());
await scegli([1, 3, 1], [1, 3, 2], [1, 3, 3], [1, 3, 4], [1, 3, 5], [1, 3, 6]); await campo('///2'); await scegli([2, 1, 1]); await campo('32'); ok('due righi, più coppie', (await coppie()) === '[[1,1,3,3],[1,2,1,3],[1,3,1,3],[1,3,3,3],[1,3,5,3],[2,1,1,3]]', await coppie());
await campo('9'); ok('errore nel campo', await p.locator('.cbach-popover [role=alert]').textContent().then((t) => /^Try 3/.test(t))); await p.keyboard.press('Escape'); await ev(() => { base.motore.cambia(base.oggetto, 'vzoom', '170'); base.motore.cambia(base.oggetto, 'zoom', '130'); base.scegli([]); }); await scatta('1-tutti');
const gira = await ev(async () => { let q = 0; const v = base.motore.su('cambio', () => q++); await new Promise((f) => setTimeout(f, 1000)); v(); return q; }); ok('da ferma la pagina non lavora', gira === 0, String(gira));
// Ascolto: ciò che arriva al suono
const ascolta = (scelte) => ev(async (scelte) => {
  const a = base.ascolto, v = a.suoni, prima = v.suona, l = []; v.suona = (_, c, n, q) => l.push([Math.round(n.c[0][1] / 100), q, n.durata]); await a.suoni.prepara?.('sine');
  const m = base.musica(); base.scegli(scelte.map(([x, b, i]) => m[x - 1][b - 1].accordi[i - 1])); a.suona(base.oggetto, scelte.length > 0); await new Promise((f) => setTimeout(f, 2700)); a.ferma(base.oggetto); v.suona = prima; const t = Math.min(...l.map((x) => x[1])); return l.map(([c, q, d]) => [c, Math.round((q - t) * 1000), Math.round(d * 1000)]).sort((x, y) => x[1] - y[1]); }, scelte);
let l = await ascolta([[1, 1, 1], [1, 1, 3], [1, 1, 4]]); ok('ascolto: otto trentaduesimi', l.filter((x) => x[0] === 60).length === 8 && l[1][1] > 115 && l[1][1] < 135, JSON.stringify(l.slice(0, 9)));
const due = l.filter((x) => x[0] > 70).map((x) => x[0]).join(' '); ok('ascolto: do e mi alternati', due === Array(4).fill('72 76').join(' '), due);
// Esportazione, con la voce normale del menu
const xml = await ev(() => new TextDecoder().decode(base.chiavi.musicxml())); ok('MusicXML', ['<tremolo type="single">4</tremolo>', '<tremolo type="start">3</tremolo>', '<tremolo type="stop">3</tremolo>'].every((x) => xml.includes(x)) && !/dtremolo|tremolo4/.test(xml)); ok('MusicXML ben formato', await ev((x) => !new DOMParser().parseFromString(x, 'text/xml').querySelector('parsererror'), xml));
const [file] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), ev(() => { const m = base.documento.elemento.querySelector('select'); m.value = [...m.options].find((o) => /^MusicXML/.test(o.textContent)).value; m.dispatchEvent(new Event('change', { bubbles: true })); })]);
const scritto = file ? await (await import('node:fs/promises')).readFile(await file.path(), 'utf8') : ''; ok('dal menu Export esce quello corretto', /<tremolo type="start">3/.test(scritto) && !/dtremolo/.test(scritto), scritto.slice(0, 200));
// Con una chiave a metà brano; editor spento; riaperto
const t2 = await testo(); await ev(() => base.cambiaChiave({ voce: 1, misura: 2, posizione: '0' }, 'F')); await att(500); ok('con una chiave a metà brano', (await coppie()).includes('[1,2,1,3]') && /dtrem3/.test(await testo()), await coppie()); await scatta('2-chiave'); await p.keyboard.press('Control+z'); await att(400); ok('annullata', await testo() === t2);
await ev(() => cbach.invia('score', 'cbach.editor 0')); await att(); ok('editor spento: si vedono ancora', (await coppie()).includes('[1,2,1,3]')); await ev(() => cbach.invia('score', 'cbach.editor 1')); await scegli([1, 1, 1], [1, 1, 2]); await campo('0'); ok('0', !/ trem[34] /.test((await testo()).split('noteheadinfo')[1]), (await testo()).split('noteheadinfo')[1].slice(0, 600) + await ev(() => document.querySelector('.cbach-popover')?.textContent + JSON.stringify(base.scelta().map((a) => a.indice))));
await ev((t) => cbach.invia('score', t), t0); await att(400); ok('senza tremoli non si disegna', await coppie() === '[]', await coppie());
await ev(() => { base.motore.cambia(base.oggetto, 'vzoom', '200'); base.motore.cambia(base.oggetto, 'zoom', '180'); }); await scegli([1, 1, 3]); await campo('12'); await scatta('3-grande');
const lungo = await ev(async () => { const v = `[ ${'[ [[4 4]] [1/4 [6000 100 0 [slots [22 trem3]]]] [1/4 [6200 100]] [1/4 [6400 100 0 [slots [22 trem2]]]] [1/4 [6400 100]] ] '.repeat(200)}]`; cbach.invia('score', `score ${v} ${v}`); await new Promise((f) => setTimeout(f, 600)); const t = performance.now(); base.scegli([base.musica()[0][0].accordi[0]]); const r = base.tremolo(3, true), a = performance.now() - t; await new Promise((f) => setTimeout(f, 500)); const b = performance.now(); base.motore.invia(base.oggetto, 0, 'unsel all'); base.tremolo.stato(); return [r.ok, Math.round(a), Math.round(performance.now() - b)]; }); console.log('400 misure: comando ms, rilettura ms', lungo.slice(1).join(' ')); ok('400 misure', lungo[0]);
ok('nessun errore in console', !errori.length, errori.join(' · ').slice(0, 600));
// Un brano con tremoli fra due note, aperto a editor mai acceso
await chiudi(); const b = await pagina(t2, { acceso: false }); await b.p.waitForTimeout(1500); ok('mai acceso: si attacca da solo', await b.p.evaluate(() => modulo.editor.base?.tremolo?.coppie().length > 0)); await b.chiudi(); process.exit(no ? 1 : 0);
