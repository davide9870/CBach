// chiavi-pagina.mjs — cambi di chiave nella pagina vera: trascinamento, annulla, ascolto con il cursore, scorrimento, MusicXML.
import { readFile, writeFile } from 'node:fs/promises';
import { corto, pulisci } from './banco.mjs';
const PR3 = process.env.PR3 ?? '/tmp/pr3', { apri } = await import(`${PR3}/prove/ascolto/banco.mjs`), b = await apri(`${process.env.CBACH ?? '/tmp/alpha/cbach'}/app`), p = b.p, dico = (t, x) => console.log(`${t}: ${x}`), breve = (t) => corto(pulisci(t));
await p.route('**/chiavi-mostrate.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('./chiavi-mostrate.js', import.meta.url), 'utf8') }));
const brano = 'score [ [ [[4 4] [[1/4 120]]] [1/4 [E5 100]] [1/4 [Bb4 100]] [1/8 [C4 100]] [1/8 [F#4 100]] [1/4 [G3 100 0 [slots [22 stacc]]]] ] [ [[4 4]] [1/4 [A3 100]] [1/4 [A4 100] [C5 100]] [1/2 [D5 100]] ] [ [[4 4]] [1/4 [Bb5 100]] [3/4 [C6 100]] ] ]';
await p.evaluate(async (t) => { const { creaChiavi } = await import('/chiavi-mostrate.js'), r = riquadri.score, m = motore; window.R = r; window.O = r.oggetto; m.invia(O, 0, t); m.avanza(600); window.K = await creaChiavi(m, r, ascolto); K.togliMarker(); m.invia(O, 0, 'zoom 160'); m.avanza(100); window.V = () => K.allinea(); window.D = () => m.chiedi(O, 'dump body')[0][1]; }, brano);
const vero = () => p.evaluate(() => V()), mostrato = () => p.evaluate(() => D()), aspetta = () => p.waitForTimeout(250);
const v0 = await vero(); dico('nome mostrato della terza nota', breve(await mostrato())); await p.evaluate(() => { K.chiave(1, 1, '1/2', 'F'); }); await aspetta(); const d1 = await mostrato();
await p.evaluate(() => { K.chiave(1, 2, '1/4', 'Alto'); K.chiave(1, 3, '0', 'G'); }); await aspetta();
dico('mostrato con tre cambi', breve(await mostrato())); dico('cambi', JSON.stringify(await p.evaluate(() => [K.cambi(), K.disegnate()]))); dico('i cambi di chiave non toccano la musica vera', (await vero()) === v0); const d3 = await mostrato();
await p.screenshot({ path: '/tmp/cp1.png' });
// Annulla con la tastiera vera
const tela = async () => p.evaluate(() => { const r = R.tela.getBoundingClientRect(); return [r.left, r.top]; });
const nota = async (i, k = 0) => { const [x, y] = await tela(), q = await p.evaluate(([i, k]) => { const a = motore.accordi(O, 0); return motore.posizioni(O, a[0].id, a.at(-1).id).accordi[i].note[k]; }, [i, k]); return [x + q[0], y + q[1]]; };
const [tx, ty] = await tela(); await p.mouse.move(tx + 400, ty + 15); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await aspetta();
dico('due annulla: un cambio solo, note come allora', (await p.evaluate(() => K.cambi().length)) === 1 && (await mostrato()) === d1 && (await vero()) === v0);
await p.keyboard.press('Control+Shift+z'); await p.keyboard.press('Control+Shift+z'); await aspetta(); dico('due ripeti', (await p.evaluate(() => K.cambi().length)) === 3 && (await mostrato()) === d3 && (await vero()) === v0);
// Trascinamento vero: il Do in chiave di basso, su di un poco alla volta
let [x, y] = await nota(2); await p.mouse.move(x, y); await p.mouse.down(); const visti = [];
for (let i = 1; i <= 32; i++) { await p.mouse.move(x, y - i, { steps: 1 }); await p.waitForTimeout(30); const s = breve(await vero()).match(/1\/8:(\S+)/)[1]; if (visti.at(-1) !== s) visti.push(s); }
await p.mouse.up(); await aspetta(); dico('trascinando in su, la nota vera passa per', visti.join(' ')); dico('dopo il trascinamento', breve(await vero()));
await p.screenshot({ path: '/tmp/cp2.png' }); await p.keyboard.press('Control+z'); await aspetta(); dico('un annulla riporta tutto', (await vero()) === v0 && (await mostrato()) === d3);
// Una nota sola di un accordo, dopo un altro cambio di chiave
{ const [x, y] = await nota(6, 1); await p.mouse.move(x, y); await aspetta(); dico('nome sotto il puntatore (vero, Do centrale C4)', await p.evaluate(() => K.legenda())); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 7; i++) await p.mouse.move(x, y - i); await p.mouse.up(); await aspetta(); dico('trascinata una nota dell’accordo', breve(await vero())); await p.keyboard.press('Control+z'); await aspetta(); dico('annullata', (await vero()) === v0); }
// Ascolto: altezze sentite contro altezze vere; il cursore è quello dello score mostrato
await p.evaluate(() => { motore.invia(O, 0, 'unsel all'); }); await p.waitForTimeout(700); let foto = p.waitForTimeout(3300).then(() => p.screenshot({ path: '/tmp/cp3.png' }));
const r = await b.registra('score', 7600, [[300, '(o, a) => a.suona(o)']]); await foto; const { y: Y, sr } = r, primo = Y.findIndex((v) => Math.abs(v) > .002);
const alt = (t) => { const da = primo + Math.round(t * sr), n = Math.round(.09 * sr), z = []; for (let i = da; i < da + n; i++) if (Y[i - 1] < 0 && Y[i] >= 0) z.push(i - Y[i] / (Y[i] - Y[i - 1])); return z.length > 1 ? Math.round(6900 + 1200 * Math.log2((z.length - 1) * sr / (z.at(-1) - z[0]) / 440)) : '-'; };
dico('sentite', [.1, .6, 1.1, 1.35, 1.6, 2.1, 3.2, 4.1, 5].map(alt).join(' ')); dico('vere    ', '6400 5800 4800 5400 4300 4500 (accordo saltato) 6200 7000 7200');
dico('cursore in movimento', r.cursore.filter(([, q]) => Number.isFinite(q)).length > 50); dico('avvisi', b.console.filter((t) => !/built-in|SuperSonic/.test(t)).join(' | ') || 'nessuno');
// MusicXML
const xml = await p.evaluate(() => K.musicxml()); await writeFile('/tmp/chiavi.musicxml', xml); dico('chiavi nel MusicXML', [...xml.matchAll(/<measure[^>]*number="(\d+)"|<clef[^>]*>\s*<sign>(\w)<\/sign>\s*<line>(\d)|<step>(\w)<\/step>/g)].map((m) => (m[1] ? `| ${m[1]}:` : m[2] ? `«${m[2]}${m[3]}»` : m[4])).join(' '));
dico('XML ben formato', await p.evaluate((t) => !new DOMParser().parseFromString(t, 'text/xml').querySelector('parsererror'), xml));
// Riapertura e scorrimento
const file = await p.evaluate(async () => { const { leggiBrano, unisci } = await import('/condividi.js'); return unisci(leggiBrano(motore, O)); }); await p.evaluate((t) => { motore.invia(O, 0, 'clear'); motore.avanza(100); motore.invia(O, 0, t); motore.avanza(300); }, file); await aspetta(); dico('salvato e riaperto', (await vero()) === v0);
await p.evaluate(() => { const c = [...Array(12)].map(() => '[ [[4 4]] [1/4 [C4 100]] [1/4 [E4 100]] [1/4 [G4 100]] [1/4 [B4 100]] ]').join(' '); motore.invia(O, 0, `score [ ${c} ]`); motore.avanza(300); for (let i = 1; i <= 12; i++) { K.chiave(1, i, '0', i % 2 ? 'F' : 'Alto'); K.chiave(1, i, '1/2', i % 2 ? 'Tenor' : 'F'); } }); await aspetta();
const righe = []; for (const q of [0, 5, 9]) { await p.evaluate((q) => { motore.invia(O, 0, `inscreenpos 0.1 [1 ${q + 1} 0]`); motore.avanza(100); }, q); await aspetta(); righe.push(JSON.stringify(await p.evaluate(() => [K.inizio(), K.disegnate()]))); await p.screenshot({ path: `/tmp/cp-s${q}.png` }); } dico('atteso', 'pari Alto poi F, dispari F poi Tenor'); dico('scorrimento, chiavi disegnate', '\n  ' + righe.join('\n  '));
// Note fitte, due voci, chiavi a metà misura
await p.evaluate(() => { const s = '[ [[4 4]] ' + ['C4','E4','G4','B4','D5','F5','A4','C4','C5','E5','G5','B5','A5','F5','D5','C5'].map((n) => `[1/16 [${n} 100]]`).join(' ') + ' ]', l = '[ [[4 4]] [1/4 [C4 100]] [1/4 [F#4 100]] [1/2 [G4 100]] ]'; motore.invia(O, 0, `score [clefs G G] [ ${s} ${s} ] [ ${l} ${l} ]`); motore.avanza(300); window.v2 = V(); K.chiave(1, 1, '3/16', 'F'); K.chiave(1, 1, '1/2', 'G'); K.chiave(2, 1, '1/4', 'F'); K.chiave(1, 2, '0', 'Alto'); }); await aspetta(); dico('due voci: musica vera intatta', await p.evaluate(() => V() === v2)); await p.screenshot({ path: '/tmp/cp4.png' });
await b.chiudi();
