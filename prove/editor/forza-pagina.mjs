// forza-pagina.mjs — la durata forzata nella pagina vera, con i tasti dell'inserimento, le travature e le chiavi.
//   APP=/percorso/app USCITA=/tmp node prove/editor/forza-pagina.mjs
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const n = (d, p) => `[${d} [${p} 100]]`, m = (x) => `[ [[4 4] [[1/4 60]]] ${x} ]`;
const T = `score [ ${m(`${n('1/8', 'G5')} ${n('1/4', 'A5')} ${n('1/4', 'B5')} ${n('1/8', 'G5')} ${n('1/8', 'A5')} ${n('1/8', 'B5')}`)} ${m('[-1/1]')} ${m('[-1/1]')} ] [ ${m(n('1/1', 'C5'))} ${m(n('1/1', 'C5'))} ${m(n('1/1', 'C5'))} ]`;
const { p, errori, chiudi } = await pagina(T, { opzioni: { viewport: { width: 1100, height: 420 }, deviceScaleFactor: 2 } });
const ev = (f, a) => p.evaluate(f, a), testo = () => ev(() => base.testo());
const figure = (misura) => ev((i) => base.musica()[0][i - 1].accordi.map((a) => `${a.durata.join('/')}${a.pausa ? 'r' : ' ' + a.note.map((x) => x.mostrato + (x.legata ? '~' : '')).join('+')}`).join(', '), misura);
const sopra = async () => { const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(b.x + 700, b.y + 150); };
const preme = async (...t) => { for (const x of t) { await p.keyboard.press(x); await p.waitForTimeout(150); } };
const scatta = async (nome) => { await p.waitForTimeout(250); await p.screenshot({ path: `${USCITA}/forza-${nome}.png` }); };
await sopra(); await p.waitForTimeout(150); const t0 = await testo(); console.log(await figure(1)); await scatta('1-prima');
const scegli = (...l) => ev((l) => { base.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice }))); base.riquadro.tela.focus(); }, l);
await scegli([1, 1, 3]); await preme('o'); const f1 = await figure(1); ok('O sulla nota scelta', f1 === '1/8 G4, 1/4 A4, 1/4 B4, 1/8 G4, 1/8 A4, 1/8 B4', f1); await scatta('2-forzata');
ok('la nota resta scelta', await ev(() => base.scelta().map((a) => a.durata.join('/')).join()) === '1/4', await ev(() => JSON.stringify(base.scelta().map((a) => [a.indice, a.durata]))));
const t1 = await testo(); await preme('Control+z'); ok('un solo Cmd Z', await testo() === t0); await preme('Control+Shift+z'); ok('ripeti', await testo() === t1);
await scegli([1, 1, 3]); await preme('o'); ok('O di nuovo: come la scrive bach', await figure(1) === '1/8 G4, 1/4 A4, 1/8 B4~, 1/8 B4, 1/8 G4, 1/8 A4, 1/8 B4', await figure(1)); await preme('Control+z'); ok('annulla', await testo() === t1);
// Inserimento: Shift+N, O, e poi i tasti di sempre
await ev(() => { base.scegli([]); base.mettiPunto({ voce: 1, misura: 2, posizione: '0' }); base.inserimento.attiva(true); base.riquadro.tela.focus(); }); await p.waitForTimeout(200);
await preme('o'); ok('O in inserimento accende il modo', await ev(() => base.forza.attivo));
await preme('4', 'g', '6', 'a', '5', 'b', 'a', '6', 'g'); const f2 = await figure(2); ok('note scritte con la figura battuta', f2 === '1/16 G4, 1/4 A4, 1/8 B4, 1/8 A4, 1/4 G4, 3/16r', f2); await scatta('3-scritte');
ok('la misura 1 non cambia', await figure(1) === f1, await figure(1));
await preme(...Array(5).fill('Control+z')); ok('un Cmd Z per nota', await testo() === t1, await figure(2));
await ev(() => { base.mettiPunto({ voce: 1, misura: 2, posizione: '0' }); }); await preme('5', 'g', 't', 'g'); const f3 = await figure(2); ok('due ottavi legati restano due', f3.startsWith('1/8 G4~, 1/8 G4,'), f3);
await preme(',', '5', 'a', '6', 'b'); console.log(await figure(2)); await scatta('4-legate');
await preme('o'); ok('O spegne il modo', !(await ev(() => base.forza.attivo))); await preme('Escape');
// Con le altre parti
const s1 = await testo(), alt = () => ev(() => base.musica()[0].flatMap((x) => x.accordi).flatMap((a) => a.note.map((y) => y.nome)).join(' ')), a1 = await alt(), g1 = await figure(1);
const chiave = await ev(() => base.cambiaChiave({ voce: 1, misura: 1, posizione: '1/2' }, 'F')); await p.waitForTimeout(300);
ok('chiave a metà della nota forzata', chiave.ok && await alt() === a1 && await figure(1) === g1, `${chiave.errore} ${await alt()} ${await figure(1)}`); await scatta('5-chiave'); await preme('Control+z'); ok('chiave: un solo Cmd Z', await testo() === s1);
await scegli([1, 1, 3]); await preme('Alt+ArrowUp'); ok('freccia su: cambia solo l’altezza', (await figure(1)).split(', ')[2].startsWith('1/4 C5'), await figure(1)); await preme('Control+z');
const r = await ev(() => base.offerto('gruppo') && (base.scegli([{ voce: 1, misura: 1, indice: 5 }]), base.gruppo('3:2'))); console.log('gruppo', JSON.stringify(r), await figure(1)); if (r.cambiato !== false && r.ok) { ok('terzina accanto: la forzata resta', (await figure(1)).includes('1/4 B4'), await figure(1)); await scatta('6-gruppo'); await preme('Control+z'); }
await ev(() => { cbach.invia('score', 'sel chord 1 1 1'); cbach.invia('score', 'sel chord 1 1 3'); }); await scegli([1, 1, 1], [1, 1, 3]); await ev(() => { base.glissando(); }); await p.waitForTimeout(500); console.log('gliss', await figure(1)); ok('glissando con una forzata: misura piena', (await figure(1)).includes('1/4 '), await figure(1)); await scatta('7-gliss'); await preme('Control+z');
ok('dopo tutto, come prima', await testo() === s1);
const xml = await ev(() => { try { return base.motore.chiedi(base.oggetto, 'dump header') ? 'x' : ''; } catch (e) { return e.message; } }); void xml;
const lungo = `score ${Array.from({ length: 2 }, () => `[ ${'[ [[4 4]] [1/8 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/8 [6500 100]] [1/4 [6700 100]] ] '.repeat(60)} ]`).join(' ')}`;
console.log('120 misure:', JSON.stringify(await ev((l) => { cbach.invia('score', l); const senza = performance.now(); base.azione('overtype [[1 5 0]] [ [ [1/8 [7000 100]] ] ]'); const una = performance.now() - senza; const s = base.musica()[0].slice(0, 30).map((m) => m.accordi.find((a) => a.posizione.join('/') === '3/8')); let t = performance.now(); const r = base.forza.cambia(s); const forza = performance.now() - t; t = performance.now(); base.azione('overtype [[1 5 0]] [ [ [1/8 [7100 100]] ] ]'); return { ok: r.ok, senza: Math.round(una), forza30: Math.round(forza), poi: Math.round(performance.now() - t) }; }, lungo)));
ok('nessun errore in console', !errori.length, errori.join(' | ')); await chiudi(); process.exit(no ? 1 : 0);
