// Uso: node prove/editor/ottave-pagina.mjs     (serve uscita/web, vedi pagina.mjs)
// Segni di ottava (8va, 8vb, 15ma) nella pagina, in Chromium, con mouse e tasti simulati.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pagina } from './pagina.mjs';
const T = 'score [ [ [[4 4] [[1/4 120]]] [1/4 [C5 100]] [1/8 [E5 100]] [1/8 [F#5 100]] [1/4 [A4 100] [C5 100]] [1/4 [G5 100 1]] ] [ [[4 4]] [1/4 [G5 100]] [1/4 [D5 100]] [-1/4] [1/4 [B4 100]] ] [ [[4 4]] [1/1 [C5 100]] ] ]';
let riuscite = 0, fallite = 0, aperta, p, errori = [];
const prova = async (nome, testo, f) => { try { await apri(testo); await f(); assert.deepEqual(errori, []); riuscite++; console.log(`ok      ${nome}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); } finally { await aperta?.chiudi(); aperta = null; } };
const ev = (f, a) => p.evaluate(f, a), w = (ms = 250) => p.waitForTimeout(ms);
async function apri(testo) {
  aperta = await pagina(testo, { opzioni: { acceptDownloads: true, viewport: { width: 1100, height: 1300 } } }); ({ p, errori } = aperta);
  await ev(() => {
    const B = base, o = B.oggetto, m = B.motore;
    window.scrivi = (l) => l.map((v) => v.map((b) => b.accordi.map((a) => a.note.map((n) => n.nome).join('+') || '-').join(' ')).join(' | ')).join(' // ');
    window.vere = () => scrivi(B.musica());
    window.rigo = async () => { const M = await import('/editor/mostrato.js'); return [...M.accordi(M.leggi(B.testo({ mostrato: true })))].map((x) => x.note.map((n) => n[0]).join('+') || '-').join(' '); };
    window.scegli = (l) => B.scegli(l.map(([voce, misura, indice]) => ({ voce, misura, indice, note: [] })));
    window.segni = () => B.chiavi.linee().map((l) => `${l.tipo}@${l.s.v}:${l.s.m}:${l.s.t}×${l.note.length}`).join(' ');
    window.sulloSchermo = (x, y) => { const r = B.riquadro.tela.getBoundingClientRect(); return [x + r.left, y + r.top]; };
    window.testa = (i, k = 0) => { const a = m.accordi(o, 0), q = m.posizioni(o, a[0].id, a.at(-1).id).accordi[i].note[k]; return sulloSchermo(q[0], q[1]); };
    window.cifra = (i) => { const l = B.chiavi.linee()[i]; return sulloSchermo(l.x0 + 5, (l.y0 + l.y1) / 2); };
  });
}
const vere = () => ev(() => vere()), rigo = () => ev(() => rigo()), segni = () => ev(() => segni()), testo = () => ev(() => base.testo({ mostrato: true }));
const metti = async (scelti, tipo) => { const r = await ev(([s, t]) => { scegli(s); return base.ottava(t); }, [scelti, tipo]); await w(); return r; };
const tasto = async (t) => { await p.keyboard.press(t); await w(); };
const V = 'C5 E5 F#5 A4+C5 G5 | G5 D5 - B4 | C5';

for (const [tipo, suono] of [['8va', 'C5 E6 F#6 A5+C6 G5 | G5 D5 - B4 | C5'], ['8vb', 'C5 E4 F#4 A3+C4 G5 | G5 D5 - B4 | C5'], ['15ma', 'C5 E7 F#7 A6+C7 G5 | G5 D5 - B4 | C5']])
  await prova(`${tipo}: le note restano sul rigo, il suono si sposta, un solo annulla e ripristina`, T, async () => {
    const r0 = await rigo(), t0 = await testo(); assert.equal(await vere(), V); assert.ok((await metti([[1, 1, 2], [1, 1, 4]], tipo)).ok);
    assert.equal(await vere(), suono); assert.equal(await rigo(), r0); assert.equal(await segni(), `${tipo}@1:1:0.25×3`);
    await p.mouse.move(...await ev(() => testa(0))); await tasto('Control+z'); assert.equal(await testo(), t0); assert.equal(await segni(), ''); await tasto('Control+Shift+z'); assert.equal(await vere(), suono);
  });
await prova('ascolto: dalle note escono le altezze nuove', T, async () => {
  await metti([[1, 1, 2], [1, 1, 3]], '8va');
  const cents = await ev(async () => { const { completa, leggiNote } = await import('/ascolto/note.js'); let l = completa(base.motore.note(base.oggetto).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t))); for (const f of base.ascolto.modificatori) l = f(l, base.oggetto); return l.map((n) => n.cents); });
  assert.deepEqual(cents.slice(0, 3), [6000, 7600, 7800]);
});
await prova('campo Shift+C e menu: 8va, none, 15ma, togliere; senza note scelte dice che cosa manca', T, async () => {
  const scrivi = async (t) => { await p.mouse.move(...await ev(() => testa(0))); await tasto('Shift+C'); await p.keyboard.type(t); await tasto('Enter'); };
  await ev(() => scegli([[1, 1, 1], [1, 1, 2]])); await scrivi('8va'); assert.equal(await vere(), 'C6 E6 F#5 A4+C5 G5 | G5 D5 - B4 | C5'); await scrivi('none'); assert.equal(await vere(), V); assert.equal(await segni(), '');
  const menu = p.getByRole('combobox', { name: 'Octave line' }); await menu.selectOption('15ma'); await w(); assert.match(await vere(), /^C7 E7 F#5/); await p.getByRole('combobox', { name: 'Clef' }).selectOption('none'); await w(); assert.match(await vere(), /^C7 E7 F#5/);   // toglie solo una chiave
  await menu.selectOption('loco'); await w(); assert.equal(await vere(), V);
  await ev(() => scegli([])); assert.match(await ev(() => base.popover.esegui('Shift+C', '8va')) ?? '', /select the notes/); assert.equal(await vere(), V);
  // Con un cambio di chiave nello stesso punto «none» toglie prima la chiave, poi il segno.
  await ev(() => { base.cambiaChiave({ voce: 1, misura: 2, posizione: '1/4' }, 'F'); scegli([[1, 2, 2]]); base.ottava('8va'); }); await w();
  const e = () => ev(() => base.popover.esegui('Shift+C', 'none')); await e(); await w(); assert.deepEqual(await ev(() => [base.chiavi.cambi().length, segni()]), [0, '8va@1:2:0.25×1']); await e(); await w(); assert.equal(await segni(), ''); assert.equal(await vere(), V);
});
await prova('una nota legata porta con sé tutta la catena; trascinata sotto il segno resta legata', T, async () => {
  await metti([[1, 2, 1]], '8va'); assert.match(await vere(), /A4\+C5 G6 \| G6 D5/);
  const [x, y] = await ev(() => testa(4)); await p.mouse.move(x, y); await p.mouse.down(); for (let d = 1; d <= 8; d++) await p.mouse.move(x, y - d); await p.mouse.up(); await w();
  const v = await vere(), m = / (\S+) \| (\S+) D5/.exec(v); assert.equal(m[1], m[2]); assert.notEqual(m[1], 'G6'); assert.match(m[1], /6$/); assert.match(await testo(), /100 1 /);
  await tasto('Control+z'); assert.match(await vere(), /A4\+C5 G6 \| G6 D5/);
});
await prova('frecce sotto il segno: un semitono, Shift un\'ottava, sull\'altezza vera', T, async () => {
  await metti([[1, 1, 2], [1, 1, 3]], '8va'); await p.mouse.move(...await ev(() => testa(1))); await ev(() => scegli([[1, 1, 2]]));
  const su = await ev(() => vere()); await tasto('Alt+ArrowUp'); const a = await vere(); if (a === su) await tasto('ArrowUp'); assert.match(await vere(), /^C5 F6 F#6/); await tasto('Control+z'); assert.equal(await vere(), su);
});
await prova('scrivere con il mouse sotto il segno: la nota va dove si clicca e suona un\'ottava sopra', T, async () => {
  await metti([[1, 1, 1], [1, 1, 3]], '8va'); await ev(() => { scegli([]); base.mettiPunto({ voce: 1, misura: 1, posizione: [0, 1] }); });
  const [x, y] = await ev(() => testa(0)); await p.mouse.move(x, y); await tasto('Shift+N'); await tasto('5'); await p.mouse.click(x, y - 7); await w();
  assert.match(await vere(), /^[DE]6 E6 F#6/); assert.equal(await segni(), '8va@1:1:0×3');
});
await prova('un clic sceglie il segno, Backspace lo toglie; un clic altrove lo lascia', T, async () => {
  await metti([[1, 1, 2], [1, 1, 4]], '8va'); const v = await vere(); await p.mouse.click(...await ev(() => cifra(0))); await w(); assert.equal(await vere(), v); assert.equal(await ev(() => base.scelta().length), 0);
  await tasto('Escape'); await tasto('Backspace'); assert.equal(await segni(), '8va@1:1:0.25×3');
  await p.mouse.click(...await ev(() => cifra(0))); await w(); await tasto('Backspace'); assert.equal(await segni(), ''); assert.equal(await vere(), V); await tasto('Control+z'); assert.equal(await vere(), v);
});
await prova('con un cambio di chiave dentro il segno, e tolta la chiave', T, async () => {
  await metti([[1, 1, 2], [1, 2, 2]], '8va'); const v = await vere(); await ev(() => base.cambiaChiave({ voce: 1, misura: 1, posizione: '1/2' }, 'F')); await w();
  assert.equal(await vere(), v); assert.equal(await segni(), '8va@1:1:0.25×6'); await ev(() => base.cambiaChiave({ voce: 1, misura: 1, posizione: '1/2' }, null)); await w(); assert.equal(await vere(), v);
});
await prova('due voci: il segno vale solo per la sua', T.replace(/ \]$/, ' [ [[4 4]] [1/1 [E4 100]] ] ]').replace('score [ [', 'score [ clefs G G ] [ [').replace(' [ [[4 4]] [1/1 [E4 100]] ] ]', ' ] [ [ [[4 4]] [1/1 [E4 100]] ] [ [[4 4]] [1/1 [F4 100]] ] [ [[4 4]] [1/1 [G4 100]] ] ]'), async () => {
  await metti([[2, 1, 1], [2, 2, 1]], '8vb'); assert.equal(await vere(), `${V} // E3 | F3 | G4`); assert.equal(await segni(), '8vb@2:1:0×2');
});
await prova('con un\'armatura a metà brano', T, async () => {
  await ev(() => base.cambiaArmatura(2, 'DM')); await w(400); const r0 = await rigo(); await metti([[1, 2, 2], [1, 3, 1]], '8va'); assert.equal(await rigo(), r0); assert.equal(await vere(), 'C5 E5 F#5 A4+C5 G5 | G5 D6 - B5 | C6');
  await metti([[1, 2, 2]], null); assert.equal(await vere(), V); assert.equal(await rigo(), r0);
});
await prova('con un glissando sotto il segno e che ne esce', T, async () => {
  await ev(() => { scegli([[1, 1, 1], [1, 1, 3]]); base.glissando(); }); await w(500); await metti([[1, 1, 1], [1, 1, 2]], '8va'); await w(400);
  const v = await vere(); assert.match(v, /^C6 \S+6 F#5/); assert.equal(await segni(), '8va@1:1:0×2'); await metti([[1, 1, 1]], null); await w(400); assert.equal(await vere(), V);
});
await prova('Export: .txt e MusicXML', T, async () => {
  await metti([[1, 1, 2], [1, 1, 4]], '8va');
  const esporta = async (che) => { const [d] = await Promise.all([p.waitForEvent('download'), ev((che) => { const s = modulo.documento.elemento.querySelector('select'); s.value = [...s.options].find((o) => !o.hidden && o.textContent.includes(che)).value; s.dispatchEvent(new Event('change', { bubbles: true })); }, che)]); return readFile(await d.path(), 'utf8'); };
  const t = await esporta('.txt'); assert.match(t, /clef-8va/); assert.doesNotMatch(t, /chiave-/);
  const r = [...(await esporta('MusicXML')).matchAll(/octave-shift type="(\w+)"|<step>(\w)<\/step>\s*(?:<alter>[^<]*<\/alter>)?\s*<octave>(\d)/g)].map((m) => (m[1] ? `<${m[1]}>` : m[2] + m[3])).join(' '); assert.match(r, /^C4 <down> E5 F5 A4 C5 <stop> G4/);
  // Riaperto in un altro score, a editor spento: si vede ancora il segno e le altezze sono quelle.
  const v = await vere(); await aperta.chiudi(); aperta = await pagina(t, { acceso: false }); ({ p, errori } = aperta); await w(900);
  assert.deepEqual(await ev(() => { const b = modulo.editor?.base; return [b?.chiavi.linee().map((l) => l.tipo).join(), b?.musica().map((x) => x.map((m) => m.accordi.map((a) => a.note.map((n) => n.nome).join('+') || '-').join(' ')).join(' | ')).join()]; }), ['8va', v]);
});
await prova('scorrendo, la cifra si ripete a inizio rigo', `score [ ${Array(24).fill('[ [[4 4]] [1/4 [C5 100]] [1/4 [D5 100]] [1/4 [E5 100]] [1/4 [F5 100]] ]').join(' ')} ]`, async () => {
  await metti([[1, 1, 1], [1, 20, 4]], '8va'); await ev(() => { for (let i = 0; i < 4; i++) { base.motore.invia(base.oggetto, 0, 'inscreenpos 0.2 [10]'); base.motore.avanza(0); } }); await w(500);
  assert.deepEqual(await ev(() => base.chiavi.linee().map((l) => [l.tipo, l.ripetuta])), [['8va', true]]); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
});
await prova('misure copiate, tolte e duplicate: nessuna altezza cambia da sola', T, async () => {
  await metti([[1, 1, 2], [1, 1, 4]], '8va'); const v = await vere(); await ev(() => base.popover.esegui('Shift+B', '-1')); await w(400); console.log('        ', await vere(), '·', await segni());
  await p.mouse.move(...await ev(() => testa(0))); await tasto('Control+z'); assert.equal(await vere(), v); assert.equal(await segni(), '8va@1:1:0.25×3');
});
await prova('immagine PNG con due voci: i disegni della pagina hanno la grandezza della musica, e la vista torna', T.replace(/ \]$/, ' ] [ [ [[4 4]] [1/1 [E4 100]] ] [ [[4 4]] [1/1 [F4 100]] ] [ [[4 4]] [1/1 [G4 100]] ] ]'), async () => {
  await metti([[1, 1, 1], [1, 1, 3]], '8va');
  const r = await ev(async () => { const { immagine } = await import('/editor/immagine.js'), px = () => base.motore.chiedi(base.oggetto, 'dumpmeasurepixelpos')[0][1], alto = () => { const [, a, b] = /\[ ([\d.]+) ([\d.]+) \] \] \]/.exec(px()) ?? []; return Math.round((b - a) * 10); }, prima = px(), h = alto(), visti = [], f = () => { if (base.perImmagine) visti.push(alto()); }; base.riquadro.dopo.add(f); await immagine(base); base.riquadro.dopo.delete(f); return { h, visti, uguale: prima === px(), vzoom: base.motore.leggi(base.oggetto, 'vzoom') }; });
  assert.ok(r.h > 0 && r.visti.length); assert.deepEqual(new Set(r.visti), new Set([r.h])); assert.ok(r.uguale); assert.equal(r.vzoom, 'Auto');
});
console.log(`\n${riuscite} riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
