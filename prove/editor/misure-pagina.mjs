// misure-pagina.mjs — la striscia delle misure e il cambio di metro come in Dorico, nella pagina vera con mouse e tasti simulati.
//   APP=/percorso/app USCITA=/tmp node prove/editor/misure-pagina.mjs
import { pagina } from './pagina.mjs';
const USCITA = process.env.USCITA ?? '/tmp'; let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const m = (metro, x, altro = '') => `[ [[${metro}] [] ${altro}] ${x} ]`, n = (d, p, l = 0) => `[${d} [${p} 100 ${l}]]`;
const UNA = [m('4 4', `${n('1/4', 'C5')} ${n('1/4', 'D5')} ${n('1/2', 'E5')}`), m('4 4', `${n('1/2', 'F5')} ${n('1/2', 'G5')}`), m('4 4', `${n('1/2', 'A5')} ${n('1/2', 'B5')}`), m('4 4', n('1/1', 'C6')), m('3 4', n('3/4', 'D6')), m('3 4', n('3/4', 'E6'), '[barline f]')];
const DUE = ['4 4', '4 4', '4 4', '4 4', '3 4'].map((x) => m(x, n(`${x[0]}/4`, 'C4'))).concat(m('3 4', n('3/4', 'C4'), '[barline f]'));
const { p, errori, chiudi } = await pagina(`score [clefs G F] [ ${UNA.join(' ')} ] [ ${DUE.join(' ')} ]`, { opzioni: { viewport: { width: 1300, height: 460 }, deviceScaleFactor: 2 } });
const ev = (f, a) => p.evaluate(f, a), testo = () => ev(() => base.testo()), att = (t = 180) => p.waitForTimeout(t);
const metri = () => ev(() => base.musica().map((v) => v.map((x) => `${[x.metro[0]].flat().join('+')}/${x.metro[1]}`).join(' ')).join(' | '));
const note = () => ev(() => base.musica()[0].map((x) => x.accordi.map((a) => (a.pausa ? '-' : a.note.map((y) => y.mostrato).join('+'))).join(' ')).join(' | '));
const scatta = async (nome) => { await att(300); await p.screenshot({ path: `${USCITA}/misure-${nome}.png` }); };
const cella = (i) => p.locator(`.editor-misure i[data-misura="${i}"]`), clic = async (i, o) => { await cella(i).click({ position: { x: 12, y: 8 }, ...o }); await att(); };
const preme = async (...t) => { for (const x of t) { await p.keyboard.press(x); await att(); } }, bottone = async (t) => { await p.locator('.editor-misure button', { hasText: t }).click(); await att(250); };
const scelte = () => ev(() => JSON.stringify(base.striscia.scelte)), uno = async (che, prima) => { await preme('Control+z'); ok(`${che}: un solo Cmd Z`, await testo() === prima); };
const t0 = await testo(), m0 = await metri();
ok('la striscia c’è', await p.locator('.editor-misure').isVisible() && await cella(6).count() === 1, String(await p.locator('.editor-misure i').count()));
const px = await ev(() => { const t = base.riquadro.tela.getBoundingClientRect().left; return [2, 4].map((i) => Math.abs(document.querySelector(`.editor-misure i[data-misura="${i}"]`).getBoundingClientRect().left - t - base.posto({ voce: 1, misura: i, posizione: '0' }).x)); });
ok('ogni casella sta sopra la sua misura', px.every((x) => x < 40), px.join());
await clic(2); ok('clic: una misura', await scelte() === '{"da":2,"a":2}', await scelte()); await clic(3, { modifiers: ['Shift'] }); ok('Maiusc clic: fino a lì', await scelte() === '{"da":2,"a":3}', await scelte()); await scatta('1-scelte');
await bottone('Delete'); ok('Delete toglie in tutte le voci', await metri() === '4/4 4/4 3/4 3/4 | 4/4 4/4 3/4 3/4' && await note() === 'C4 D4 E4 | C5 | D5 | E5', `${await metri()} ${await note()}`); await scatta('2-tolte'); await uno('Delete', t0);
await clic(2); await clic(3, { modifiers: ['Shift'] }); await bottone('Add'); ok('Add ne aggiunge altrettante dopo', await note() === 'C4 D4 E4 | F4 G4 | A4 B4 | - | - | C5 | D5 | E5' && (await metri()).startsWith('4/4 4/4 4/4 4/4 4/4 4/4 3/4 3/4 |'), await note()); await scatta('3-aggiunte'); await uno('Add', t0);
await clic(4); await clic(5, { modifiers: ['Shift'] }); await preme('Backspace'); ok('Backspace', (await note()) === 'C4 D4 E4 | F4 G4 | A4 B4 | E5', await note()); await uno('Backspace', t0);
const c = await cella(1).boundingBox(), d = await cella(3).boundingBox(); await p.mouse.move(c.x + 20, c.y + 8); await p.mouse.down(); await p.mouse.move(c.x + 90, c.y + 8, { steps: 3 }); await p.mouse.move(d.x + 20, d.y + 8, { steps: 6 }); await p.mouse.up(); await att(); ok('trascinando', await scelte() === '{"da":1,"a":3}', await scelte());
await bottone('Select'); ok('Select sceglie le note', await ev(() => base.scelta().length) === 10 && await scelte() === 'null', String(await ev(() => base.scelta().length)));
await clic(2); const q = await ev(() => { const t = base.riquadro.tela.getBoundingClientRect(), x = base.posto({ voce: 1, misura: 1, posizione: '1/4' }); return [t.left + x.x + 6, t.top + x.y1 + 2]; }); await p.mouse.click(...q); await att(); ok('un clic sullo score le lascia', await scelte() === 'null', await scelte());
await clic(2); await preme('ArrowRight'); ok('un altro tasto le lascia', await scelte() === 'null'); const t1 = await testo(); await preme('Escape'); await clic(6); await preme('Escape'); ok('Esc le lascia', await scelte() === 'null' && await testo() === t1);
await clic(1); await clic(6, { modifiers: ['Shift'] }); await preme('Delete'); ok('tutte: avviso, e nulla cambia', await testo() === t0 && await ev(() => /at least one bar/.test(document.querySelector('.editor-avviso')?.textContent ?? '')));
await clic(5); await clic(6, { modifiers: ['Shift'] }); await preme('Delete'); ok('tolte le ultime, resta la stanghetta finale', await ev(() => JSON.stringify(base.musica()[0].at(-1).info).includes('"f"'))); await uno('ultime', t0);
await preme('Escape', 'Alt+Shift+T'); ok('si nasconde', !(await p.locator('.editor-misure').isVisible())); await preme('Alt+Shift+T'); ok('e torna', await p.locator('.editor-misure').isVisible());
// Metro
let r = await ev(() => base.cambiaMetro(1, '5/4')); ok('5/4 a modo inserimento spento: il resto resta fermo', await metri() === '5/4 5/4 5/4 1/4 3/4 3/4 | 5/4 5/4 5/4 1/4 3/4 3/4', await metri()); console.log('     ', r.avvisi.join()); await scatta('4-metro'); await uno('metro', t0);
await ev(() => base.scorrimento.accendi(true)); r = await ev(() => base.cambiaMetro(1, '5/4')); ok('5/4 a modo inserimento acceso: si completa', (await metri()).startsWith('5/4 5/4 5/4 5/4 3/4 3/4 |'), await metri()); await scatta('5-metro-inserimento'); await uno('metro in inserimento', t0); await ev(() => base.scorrimento.accendi(false));
// Chiave a metà brano, legatura e scorrimento
await ev(() => base.cambiaChiave({ voce: 1, misura: 4, posizione: '0' }, 'F')); await att(300); const s1 = await testo(), n1 = await note(); await clic(2); await bottone('Delete'); ok('con una chiave dopo: le altezze restano', await note() === n1.replace(' | F4 G4', '') && /\[ 1 3 0(\/1)? \] clef-F/.test(await testo()), await note()); await scatta('6-chiave'); await uno('con una chiave', s1); await preme('Control+z');
const lungo = await ev(async () => { const v = `[ ${'[ [[4 4]] [1/4 [6000 100]] [1/4 [6200 100]] [1/2 [6400 100]] ] '.repeat(200)}]`; cbach.invia('score', `score ${v} ${v}`); await new Promise((f) => setTimeout(f, 500)); const d = []; for (let i = 0; i < 20; i++) { const t = performance.now(); base.ridisegna(); await new Promise((f) => requestAnimationFrame(() => setTimeout(f, 0))); d.push(performance.now() - t); } const t = performance.now(), x = base.scorrimento.togliMisure(3, 4); return { ridisegno: Math.round(d.sort((a, b) => a - b)[10]), togli: Math.round(performance.now() - t), ok: x.ok, celle: document.querySelectorAll('.editor-misure i').length }; });
console.log('200 misure, 2 voci:', JSON.stringify(lungo)); ok('200 misure', lungo.ok && lungo.celle < 40);
await ev(() => cbach.invia('score', 'cbach.editor 0')); await att(300); ok('editor spento: niente striscia', !(await p.locator('.editor-misure').isVisible()));
ok('nessun errore in console', !errori.length, errori.join(' · ').slice(0, 500));
await chiudi(); process.exit(no ? 1 : 0);
