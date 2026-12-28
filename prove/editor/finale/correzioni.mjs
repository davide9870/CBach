// Uso: node prove/editor/finale/correzioni.mjs     (serve uscita/web e playwright)
// I difetti trovati nel report del 28 dicembre 2026 e corretti: ognuno nella pagina, con i tasti, e con un solo annulla.
import { pagina } from '../pagina.mjs';
const q = (n, d = '1/4', v = 100) => `[${d} [${n} ${v}]] `, m = (x, t = '4 4') => `[ [[${t}] [[1/4 60]]] ${x}] `;
const BRANO = `score [clefs G] [ ${[6000, 6200, 6400, 6500].map((n) => m([0, 200, 400, 500].map((k) => q(n + k)).join(''))).join('')}]`;
const { p, errori, chiudi } = await pagina(BRANO), calma = (n = 150) => p.waitForTimeout(n); let no = 0;
const scegli = async (...l) => { await p.evaluate((l) => { base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))); base.riquadro.tela.focus(); }, l); await calma(60); };
const tasto = async (t) => { await p.keyboard.press(t); await calma(); };
const campo = async (t, x) => { await p.keyboard.press(t); await calma(80); await p.keyboard.type(x); await tasto('Enter'); };
const battuta = async (n) => { await p.evaluate((n) => { cbach.invia('score', 'unsel all'); cbach.invia('score', `sel measure 1 ${n}`); base.riquadro.tela.focus(); }, n); await calma(60); };
const testo = () => p.evaluate(() => base.testo());
const trem = () => p.evaluate(() => base.musica()[0].slice(0, 2).map((m) => m.accordi.map((a) => a.durata.join('/') + ':' + a.note.flatMap((n) => (n.slot.get(22) ?? []).flat(9)).join('+')).join(' ')).join(' | '));
const forze = () => p.evaluate(() => base.musica()[0].map((m) => m.accordi.map((a) => a.note[0]?.velocita ?? '-').join(' ')).join(' | '));
const ottave = () => p.evaluate(() => base.testo().match(/\d+ \d+ [\d/]+ \] clef-\w+/g)?.join(' ') ?? '');
const suoni = () => p.evaluate(() => base.musica()[0].map((m) => m.accordi.flatMap((a) => a.note.map((n) => n.cents)).join(' ')));
const ok = (nome, si, altro = '') => { console.log(`${si ? 'ok ' : 'NO '} ${nome}${si ? '' : `: ${altro}`}`); if (!si) no++; };
const apri = async (t = BRANO) => { errori.length = 0; await p.evaluate((t) => { cbach.invia('score', t); base.scegli([]); }, t); await calma(200); };
const uno = async (nome, prima) => { await p.evaluate(() => base.annulla()); await calma(); const t = await testo(); ok(`${nome}: un solo annulla`, t === prima, t.slice(0, 500)); };

await apri(); await scegli([1, 1]); await campo('Shift+R', '3'); let t0 = await testo(), r;
await scegli([1, 1]); await tasto('u'); r = await trem(); ok('forbici su una semiminima con tre tagli: due crome con due tagli', r.startsWith('1/8:trem2 1/8:trem2 1/4: '), r); await uno('forbici', t0);
await apri(); await scegli([1, 1]); await campo('Shift+R', '3'); await tasto('.'); await calma(); r = await trem(); console.log('   ', r);
await apri(`score [clefs G] [ ${m(q(6000, '1/2') + q(6400, '1/2'))} ]`); await scegli([1, 1]); await campo('Shift+R', '3'); t0 = await testo(); await scegli([1, 1]); await tasto('u'); r = await trem(); ok('una minima: due semiminime con tre tagli', r.startsWith('1/4:trem3 1/4:trem3 1/2:'), r); await uno('forbici sulla minima', t0);
await p.evaluate(() => { base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 8] }); base.inserimento.attiva(true); base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 8] }); base.riquadro.tela.focus(); }); await calma(); t0 = await testo(); await tasto('u');
r = await trem(); ok('forbici al cursore dentro una minima con tremolo', /^1\/8:trem2 .*trem[23]/.test(r) && !/:( |$)/.test(r.split(' 1/2:')[0]), r); await uno('forbici al cursore', t0); await p.evaluate(() => base.inserimento.attiva(false));

await apri(); await scegli([1, 1]); await campo('Shift+D', 'pp'); await scegli([3, 1]); await campo('Shift+D', 'ff'); t0 = await testo(); const f0 = await forze(); console.log('   ', f0);
await battuta(3); await p.locator('canvas').first().hover({ position: { x: 300, y: 60 } }); await tasto('Control+c'); await battuta(2); await tasto('Control+v'); r = (await forze()).split(' | '); const s = await suoni();
ok('incollare con Cmd V: la musica arriva', s[1] === s[2], s.join(' | ')); ok('e le velocity seguono le dinamiche', r[1] === r[2] && r[0] === f0.split(' | ')[0], r.join(' | ')); await uno('incollare', t0);
await battuta(1); await tasto('Control+c'); await battuta(4); await tasto('Control+v'); r = (await forze()).split(' | '); ok('pp incollato dopo il ff: piano', r[3] === r[0] && r[2] === f0.split(' | ')[2], r.join(' | '));
await apri(); await battuta(1); await tasto('Control+c'); await battuta(2); t0 = await testo(); await tasto('Control+v'); r = await suoni(); ok('senza dinamiche incolla come bach', r[1] === r[0] && /^(100( \| | |$))+$/.test(await forze()), r.join('|')); await uno('incollare senza dinamiche', t0);

await apri(); await scegli([1, 1], [2, 1]); await campo('Shift+O', 'gliss'); t0 = await testo(); await scegli([1, 3], [2, 3]); await campo('Shift+O', 'gliss'); ok('un glissando da dentro un altro non si scrive', await testo() === t0); await tasto('Escape');

const M1 = [[1, 1], [1, 2], [1, 3], [1, 4]], M2 = M1.map(([, i]) => [2, i]), M3 = M1.map(([, i]) => [3, i]);
const togli = async (a, b = a) => { await p.evaluate(([a, b]) => base.scorrimento.togliMisure(a, b), [a, b]); await calma(300); };
await apri(); await scegli(...M1, ...M2, ...M3); await campo('Shift+C', '8va'); t0 = await testo(); let s0 = await suoni(); console.log('   ', await ottave());
await togli(1); r = await ottave(); ok('tolta la battuta dove comincia l’8va: il segno parte dalla nuova prima', /1 1 0 ?\] clef-8va/.test(r) && /1 3 0 ?\] clef-loco/.test(r), r); ok('e il suono resta', String(await suoni()) === String(s0.slice(1)), String(await suoni())); await uno('8va, prima battuta', t0);
await togli(2); r = await ottave(); ok('tolta una battuta in mezzo: il segno resta intero', (r.match(/8va/g) ?? []).length === 1 && /1 3 0 ?\] clef-loco/.test(r), r);
await apri(); await scegli(...M2); await campo('Shift+C', '8va'); await togli(2); r = await ottave(); ok('tolta la sola battuta sotto l’8va: il segno se ne va', !/8va/.test(r), r);
await apri(); await scegli(...M2, ...M3.slice(0, 2)); await campo('Shift+C', '8va'); s0 = await suoni(); await togli(3); r = await ottave(); ok('tolta la battuta dove finisce: il segno non si allunga', /1 2 0 ?\] clef-8va/.test(r) && /1 3 0 ?\] clef-loco/.test(r), r); ok('e il suono dopo resta', (await suoni())[2] === s0[3], String(await suoni()));

await apri(); await scegli([1, 3], [1, 4]); await campo('Shift+R', '32'); t0 = await testo(); ok('tremolo fra due', /dtrem3/.test(await trem()), await trem()); await scegli([1, 1]); await campo('Shift+M', '7/8'); r = await testo(); console.log('   ', await trem());
await apri(); await scegli([1, 4], [2, 1]); t0 = await testo(); await campo('Shift+R', '32'); ok('tremolo fra due oltre la stanghetta: non si scrive', await testo() === t0, await trem()); await tasto('Escape');
await apri(); await scegli([1, 3], [1, 4]); await campo('Shift+R', '32'); t0 = await testo(); await scegli([1, 1]); await campo('Shift+M', '3/4'); r = await testo(); ok('il metro porta la coppia sulla stanghetta: tremolo e teste si tolgono', !/dtrem/.test(await trem()) && !await p.evaluate(() => base.musica()[0].some((m) => m.accordi.some((a) => a.note.some((n) => n.slot.has(23))))), await trem()); await uno('metro', t0);
console.log(no ? `${no} no` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
