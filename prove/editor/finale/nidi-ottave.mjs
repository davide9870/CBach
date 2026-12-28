// Gruppi irregolari uno dentro l'altro, pulsante Force duration, segno di ottava trascinato dai due capi.
import { pagina } from '../pagina.mjs';
const n = (x) => `[1/4 [${x} 100 0]]`;
const MUSICA = `score [ [ [[4 4]] ${n('C5')} ${n('D5')} ${n('E5')} ${n('F5')} ] [ [[4 4]] ${n('G5')} ${n('A5')} ${n('B5')} ${n('C6')} ] ]`;
const { p, errori, chiudi } = await pagina(MUSICA, { opzioni: { viewport: { width: 1100, height: 470 } } });
let male = 0; const vero = (nome, si, x = '') => { if (!si) male++; console.log(`${si ? 'ok ' : 'NO '} ${nome}${si ? '' : ` ${x}`}`); };
const w = (t = 400) => p.waitForTimeout(t), f = (g, a) => p.evaluate(g, a);
const tup = async (r) => { await p.locator('button[aria-label^=Tuplet]').click(); await p.locator('.elenco input').fill(r); await p.keyboard.press('Enter'); await w(); };
const tasti = async (...k) => { for (const x of k) { await p.keyboard.press(x); await w(120); } await w(); };
const cornici = () => f(async () => { const C = await import('/editor/inserimento-calcoli.js'); const t = (c) => `${c.x}:${c.y}${c.dentro.length ? `{${c.dentro.map(t).join(' ')}}` : ''}`; return C.cornici(C.daMusica(base.musica(), base.testo())[0]).map(t).join(' '); });
const nuovo = async (musica) => { await f((m) => { cbach.invia('score', m); base.accendi(true); base.inserimento.attiva(false); base.inserimento.attiva(true); base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); base.riquadro.tela.focus(); }, musica); await w(); };
const VUOTO = 'score [ [ [[4 4]] [-1/1] ] ]';
await nuovo(VUOTO); await tasti('4'); await tup('5:4'); await tasti('c'); await tup('3:2'); await tasti('d', 'e', 'f', 'g', 'a', 'b');
vero('due terzine dentro una quintina restano due', (await cornici()) === '5:4{3:2 3:2}', await cornici());
await nuovo(VUOTO); await tasti('5'); await tup('3:2'); await tasti('c'); await tasti('4'); await tup('3:2'); await tasti('d'); await tasti('3'); await tup('3:2'); await tasti('e');
vero('tre livelli di terzine', (await cornici()) === '3:2{3:2{3:2}}', await cornici());
// Force duration dal pulsante.
const forza = p.locator('button[aria-label^="Force duration"]');
await nuovo(VUOTO); await forza.click(); await w(); vero('Force acceso', (await forza.getAttribute('aria-pressed')) === 'true');
await f(() => base.mettiPunto({ voce: 1, misura: 1, posizione: [1, 8] })); await tasti('6', 'c');
const forzata = () => f(() => base.musica()[0][0].accordi.some((a) => !a.pausa && a.durata[0] === 1 && a.durata[1] === 2));
vero('minima forzata in levare', await forzata());
await forza.click(); await w(); vero('Force spento', (await forza.getAttribute('aria-pressed')) === 'false');
// Ottava.
await f((m) => { base.inserimento.attiva(false); cbach.invia('score', m); base.scegli([{ voce: 1, misura: 1, indice: 2 }, { voce: 1, misura: 1, indice: 3 }]); base.ottava('8va'); }, MUSICA); await w(700);
const linea = () => f(() => { const l = base.chiavi.linee()[0], r = base.riquadro.tela.getBoundingClientRect(); return { x0: l.x0 + r.x, fine: l.fine + r.x, y: (l.y0 + l.y1) / 2 + r.y, note: l.note.map((q) => `${q.m}:${q.a}`).join(' ') }; });
const tira = async (capo, dx) => { const l = await linea(), x = capo === 'da' ? l.x0 + 4 : l.fine - 2; await p.mouse.move(x, l.y); await p.mouse.down(); await p.mouse.move(x + dx, l.y, { steps: 6 }); await p.mouse.up(); await w(700); };
await tira('a', 300); vero('la fine va in fondo', (await linea()).note === '1:2 1:3 1:4 2:1 2:2 2:3 2:4', (await linea()).note);
await tira('da', 100); vero('l’inizio va a destra', (await linea()).note === '2:1 2:2 2:3 2:4', (await linea()).note);
await tira('da', -300); vero('l’inizio torna alla prima nota', (await linea()).note === '1:1 1:2 1:3 1:4 2:1 2:2 2:3 2:4', (await linea()).note);
await f(() => base.inserimento.attiva(true)); await w(); const prima = await f(() => base.testo());
await tira('a', -600); vero('si trascina anche in inserimento, senza scrivere note', (await linea()).note === '1:1', (await linea()).note);
await f(() => base.annulla()); await w(700); vero('un solo annulla', (await f(() => base.testo())) === prima);
vero('nessun errore', !errori.filter((e) => !/bell|dynamic|microtonal|hairpin/.test(e)).length, errori.slice(0, 3));
await chiudi(); console.log(male ? `${male} NO` : 'tutto ok'); process.exit(male ? 1 : 0);
