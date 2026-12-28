// Uso: APP=… node prove/editor/armature.mjs [parte del nome]     (serve il pacchetto di cbach e playwright)
// I cambi di armatura nella pagina vera: segni, scorrimento, annulla, tasti, mouse, appunti, ascolto, file.
import assert from 'node:assert/strict';
import { pagina } from './pagina.mjs';
const N = (l, d = '1/8') => l.split(' ').map((n) => (n === 'r' ? `[-${d}]` : `[${d} [${n} 100]]`)).join(' '), M = (l, d, ts = '4 4') => `[ [[${ts}] [[1/4 240]]] ${N(l, d)} ]`;
// Sopra lo score ci sono le barre delle parti: il punto si misura dalla tela, dovunque stia.
const sopra = async () => { const b = await p.locator('canvas').first().boundingBox(); await p.mouse.move(700, b.y + 50); };
const solo = process.argv[2], { p, errori, chiudi } = await pagina('', { opzioni: { deviceScaleFactor: 1, viewport: { width: 1100, height: 1000 } } });
let riuscite = 0, fallite = 0;
const prova = async (nome, f) => { if (solo && !nome.includes(solo)) return; try { const r = await f(); riuscite++; console.log(`ok      ${nome}${r ? ` · ${r}` : ''}`); } catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${String(e.message).slice(0, 700)}`); } };
const fai = (f, a) => p.evaluate(f, a), quiete = () => p.waitForTimeout(150);
const invia = (m) => fai((m) => cbach.invia('score', m), m), apri = async (t) => { await invia('clear'); await invia(t); await quiete(); };
const cambia = async (...q) => { for (const x of q) { const r = await fai((x) => base.cambiaArmatura(...x), x); assert.ok(r.ok, r.errore); } await quiete(); };
// I nomi veri, misura per misura; e i segni disegnati davanti alle note: { 'misura accordo nota': alterazione }.
const nomi = (v = 1) => fai((v) => base.musica()[v - 1].map((m) => m.accordi.map((a) => a.note.map((n) => n.nome).join('+') || 'r').join(' ')), v);
const segni = (v = 1) => fai((v) => Object.fromEntries(base.armature.disegnate().filter((x) => x.length === 7 && x[0] === v).map((x) => [x.slice(1, 4).join(' '), x[4]])), v);
const armature = () => fai(() => base.armature.disegnate().filter((x) => x.length === 5).map((x) => x.slice(0, 3).join(' ')));
const scoperti = async () => assert.equal(await fai(() => base.armature.scoperti()), 0, 'posti senza segno');
const T = `score [ keys BbM ] [ ${M('Bb4 F5 Eb5 D5 G5 A5 Bb5 B5')} ${M('F#5 C#5 G5 F5 F#5 C5 C#5 A4')} ${M('Db5 Eb5 Gb5 G5', '1/4')} ${M('C5 E5 G5 C6', '1/4')} ]`, NOTE = ['Bb4 F5 Eb5 D5 G5 A5 Bb5 B5', 'F#5 C#5 G5 F5 F#5 C5 C#5 A4', 'Db5 Eb5 Gb5 G5', 'C5 E5 G5 C6'];
const TRE = [[2, 'D'], [3, 'Db'], [4, 'C']], punto = (v, m, a, k = 1) => fai(([v, m, a, k]) => { const id = base.motore.accordi(base.oggetto, 0).filter((x) => x.voce === v), musica = base.musica()[v - 1]; let i = 0; for (const mis of musica) for (const x of mis.accordi) { if (x.pausa) continue; if (x.misura === m && x.indice === a) { const q = base.motore.posizioni(base.oggetto, id[i].id, id[i].id).accordi[0].note[k - 1], r = document.querySelector('canvas').getBoundingClientRect(); return [q[0] + r.x, q[1] + r.y]; } i++; } }, [v, m, a, k]);

await prova('tre cambi: segni giusti, note vere intatte', async () => {
  await apri(T); await cambia(...TRE); await scoperti(); assert.deepEqual(await armature(), ['1 2 DM', '1 3 DbM', '1 4 CM']); assert.deepEqual(await nomi(), NOTE);
  assert.deepEqual(await segni(), { '1 8 1': 0, '2 4 1': 0, '2 5 1': 4, '2 6 1': 0, '2 7 1': 4, '3 4 1': 0 });
  assert.deepEqual(await fai(() => [1, 2, 3, 4].map((misura) => base.armaturaA({ voce: 1, misura }))), ['BbM', 'DM', 'DbM', 'CM']);
});
await prova('annulla e ripeti: un passo per cambio, fino a com’era', async () => {
  await apri(T); const a = await fai(() => [base.testo({ mostrato: true }), base.motore.leggi(base.oggetto, 'accidentalsfont')]); await cambia(...TRE); const b = await fai(() => base.testo({ mostrato: true }));
  await sopra(); for (const n of [2, 1, 0]) { await p.keyboard.press('Control+z'); await quiete(); assert.equal((await armature()).length, n); }
  assert.deepEqual(await fai(() => [base.testo({ mostrato: true }), base.motore.leggi(base.oggetto, 'accidentalsfont')]), a);
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Control+Shift+z'); await quiete(); } assert.equal(await fai(() => base.testo({ mostrato: true })), b); await scoperti();
});
await prova('togliere e cambiare un’armatura; gli errori non cambiano nulla', async () => {
  await apri(T); await cambia(...TRE); await cambia([3, null]); assert.deepEqual(await armature(), ['1 2 DM', '1 4 CM']); await cambia([4, 'F#m'], [1, 'E']); assert.deepEqual(await fai(() => [1, 3, 4].map((misura) => base.armaturaA({ misura }))), ['EM', 'DM', 'F#m']); assert.deepEqual(await nomi(), NOTE); await scoperti();
  const avvisi = await fai(() => { const n = [], f = base.avvisa; base.avvisa = (t) => n.push(t); base.cambiaArmatura(2, 'H', { muto: true }); const zitto = n.length; base.cambiaArmatura(2, 'H'); base.avvisa = f; return [zitto, n.length]; }); assert.deepEqual(avvisi, [0, 1]);
  const prima = await fai(() => base.testo()); for (const q of [[2, 'H'], [9, 'D'], [3, null], [1, null], [2, 'D']]) { const r = await fai((q) => base.cambiaArmatura(...q), q); assert.equal(r.ok, false, String(q)); assert.ok(r.errore); } assert.equal(await fai(() => base.testo()), prima);
});
await prova('un marker «key-Eb» scritto a mano, e un brano riaperto a editor spento', async () => {
  await apri(T); await invia('addmarker [1 3 0] key-EbM'); await quiete(); await quiete(); assert.deepEqual(await armature(), ['1 3 EbM']); assert.deepEqual(await nomi(), NOTE);
  await cambia([4, 'D']); const t = await fai(() => base.testo()); assert.match(t, /key-EbM/); assert.ok(!/armatura-/.test(t));
  await fai(async (t) => { const d = document.createElement('div'); document.body.append(d); window.m2 = cbach.crea('score', d, 'altro'); cbach.invia('altro', t); await new Promise((f) => setTimeout(f, 900)); await m2.editor.pronto; }, t); await quiete();
  assert.deepEqual(await fai(() => [m2.editor.acceso, m2.editor.base.armature.disegnate().filter((x) => x.length === 5).map((x) => x[2]).join(), m2.editor.base.testo()]), [false, 'EbM,DM', t]); await fai(() => cbach.elimina('altro'));
});
await prova('scorrendo, a inizio rigo resta l’armatura del momento, con il suo posto', async () => {
  const lungo = `[ ${Array.from({ length: 24 }, () => M('C5 D5 E5 F5 G5 A5 B5 C6')).join(' ')} ]`; await apri(`score [ clefs G F ] ${lungo} ${lungo}`);
  await cambia([6, 'C#'], [12, 'Bb', { voci: [1] }], [12, 'A', { voci: [2] }], [18, 'C']); const out = [];
  for (const [m, a] of [[8, 'C#M C#M'], [15, 'BbM AM'], [21, 'CM CM'], [2, ''], [15, 'BbM AM'], [8, 'C#M C#M']]) {
    await invia(`inscreenpos 0.05 [${m}]`); await quiete(); await quiete(); await scoperti(); const [i, pad] = await fai(() => [base.armature.inizio().map((x) => x[1]).join(' '), Number(base.motore.leggi(base.oggetto, 'additionalstartpad'))]);
    out.push(`${m}: ${i} ${pad}`); if (a) assert.equal(i, a); if (/^CM/.test(i)) assert.equal(pad, 0); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/scorri_${out.length}.png` });
  }
  return out.join(', ');
});
await prova('frecce: la nota nuova prende il nome dall’armatura del momento, le altre restano', async () => {
  await apri(T); await cambia(...TRE); await sopra(); await fai(() => base.scegli([{ voce: 1, misura: 2, indice: 3 }, { voce: 1, misura: 3, indice: 1 }])); await p.keyboard.press('Alt+ArrowDown'); await quiete();
  assert.deepEqual(await nomi(), [NOTE[0], NOTE[1].replace('G5', 'F#5'), NOTE[2].replace('Db5', 'C5'), NOTE[3]]); await p.keyboard.press('Alt+ArrowUp'); await p.keyboard.press('Alt+ArrowUp'); await quiete(); assert.deepEqual((await nomi()).slice(1, 3), [NOTE[1].replace('G5', 'G#5'), NOTE[2].replace('Db5', 'D5')]);
  await p.keyboard.press('Shift+ArrowUp'); await quiete(); assert.match((await nomi())[1], /G#6/); await scoperti(); for (let i = 0; i < 4; i++) await p.keyboard.press('Control+z'); await quiete(); assert.deepEqual(await nomi(), NOTE);
});
await prova('trascinare una nota dopo il cambio, e annullare', async () => {
  await apri(T); await cambia(...TRE); const [x, y] = await punto(1, 3, 2), sp = 7; await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(x, y - i * sp / 4); await p.mouse.up(); await quiete();
  const n = (await nomi())[2].split(' ')[1]; assert.equal(n, 'Ab5'); await scoperti(); await p.keyboard.press('Control+z'); await quiete(); assert.deepEqual(await nomi(), NOTE); return `Eb5 → ${n}`;
});
await prova('copia e incolla di misure fra armature diverse: restano le note vere', async () => {
  await apri(T); await cambia(...TRE); await sopra(); await invia('sel measure 1 2'); await p.keyboard.press('Control+c'); await invia('unsel all'); await invia('sel measure 1 4'); await p.keyboard.press('Control+v'); await quiete();
  const n = await nomi(); assert.equal(n[3], NOTE[1]); assert.deepEqual(n.slice(0, 3), NOTE.slice(0, 3)); await scoperti(); return (await armature()).join(', ');
});
await prova('copia e incolla di note fra armature diverse', async () => {
  await apri(T); await cambia(...TRE); await sopra(); await fai(() => base.scegli([{ voce: 1, misura: 2, indice: 1 }])); await p.keyboard.press('Control+c'); await fai(() => base.scegli([{ voce: 1, misura: 4, indice: 2 }])); await p.keyboard.press('Control+v'); await quiete();
  return (await nomi()).join(' | ');
});
await prova('ascolto e file: altezze vere, armature nel MusicXML', async () => {
  await apri(T); await cambia(...TRE); const c = await fai(() => { let n = base.motore.note(base.oggetto).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)); return n.length; });
  const xml = await fai(async () => { const t = new TextDecoder().decode(await base.chiavi.musicxml()); return /<fifths>2</.test(t) ? t : base.armature.musicxml(t); }); const k = [...xml.matchAll(/<measure[^>]*number="(\d+)"[\s\S]*?<\/measure>/g)].map((m) => `${m[1]}:${/<fifths>(-?\d+)/.exec(m[0])?.[1] ?? ''}`);
  assert.equal(k.join(' '), '1:-2 2:2 3:-5 4:0'); const passi = [...xml.matchAll(/<step>(\w)<\/step>\s*(?:<alter>(-?[\d.]+)<\/alter>)?/g)].map((m) => m[1] + ({ 1: '#', '-1': 'b' }[Number(m[2])] ?? '')).join(' '); assert.equal(passi, NOTE.join(' ').replace(/\d/g, '')); return `note suonate ${c}`;
});
await prova('ascolto: l’elenco delle note che suonano ha le altezze vere', async () => {
  await apri(T); await cambia(...TRE); const cents = await fai(async () => { const { completa, leggiNote } = await import('/ascolto/note.js'); let l = completa(base.motore.note(base.oggetto).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t))); for (const m of base.ascolto.modificatori) l = m(l, base.oggetto); return [l.map((n) => n.cents), base.musica()[0].flatMap((m) => m.accordi.map((a) => a.note[0].cents))]; });
  assert.deepEqual(cents[0], cents[1]);
});
await prova('i messaggi di bach che tolgono o spostano un cambio non cambiano le note, e si annullano', async () => {
  const casi = [[['sel measure 1 2', 'deletemeasures'], [0, 2, 3]], [['sel measure 1 2', 'sel measure 1 3', 'deletemeasures'], [0, 3]], [['insertmeasure 3'], [0, 1, 'r', 2, 3]], [['clearmarkers'], [0, 1, 2, 3]], [['insertvoice 2'], [0, 1, 2, 3]], [['keys GM'], [0, 1, 2, 3], true]];
  for (const [messaggi, resta, noAnnulla] of casi) {
    await apri(T); await cambia(...TRE); const chiave = await fai(() => base.armaturaA({ misura: 1 })); for (const m of messaggi) await invia(m); await quiete(); assert.deepEqual(await nomi(), resta.map((i) => NOTE[i] ?? i), messaggi.join()); await scoperti();
    assert.equal(await fai(() => base.armaturaA({ misura: 1 })), messaggi[0] === 'keys GM' ? 'GM' : chiave, messaggi.join()); if (noAnnulla) continue;
    await sopra(); await p.keyboard.press('Control+z'); await quiete(); assert.deepEqual(await nomi(), NOTE, `annulla ${messaggi}`); assert.equal((await armature()).length, 3, messaggi.join()); await scoperti();
  }
});
await prova('una legatura di valore a cavallo del cambio, poi tolta', async () => {
  await apri(`score [ keys DM ] [ ${M('F#5', '1/1').replace('100]', '100 1]')} ${M('F#5 F5 C5 C#5', '1/4')} ]`); await cambia([2, 'C']); const n = await nomi(); await scoperti(); assert.equal(n[1], 'F#5 F5 C5 C#5'); assert.match(await fai(() => base.testo()), /F#5 100 1 /);
  await fai(() => base.scegli([{ voce: 1, misura: 1, indice: 1 }])); await invia('tie 0'); await quiete(); assert.deepEqual(await nomi(), n); await scoperti(); assert.doesNotMatch(await fai(() => base.testo()), /F#5 100 1 /); return JSON.stringify(await segni());
});
await prova('chiave e armatura nello stesso punto, e chiave a metà misura', async () => {
  await apri(T.replace('[ keys', '[ clefs G ] [ keys')); assert.ok((await fai(() => base.cambiaChiave({ voce: 1, misura: 2, posizione: 0 }, 'F'))).ok); await cambia([2, 'E']); assert.ok((await fai(() => base.cambiaChiave({ voce: 1, misura: 2, posizione: [1, 2] }, 'G'))).ok); await quiete(); await cambia([3, 'Ab']); assert.deepEqual(await nomi(), NOTE); await scoperti();
  const xml = await fai(async () => new TextDecoder().decode(await base.chiavi.musicxml())); const m2 = /<measure[^>]*number="2"[\s\S]*?<\/measure>/.exec(xml)[0]; assert.match(m2, /<fifths>4</); assert.equal((m2.match(/<sign>/g) ?? []).length, 2); return `${(await armature()).join(', ')} · ${JSON.stringify(await segni())}`;
});
await prova('inspector: mostra e cambia l’altezza vera, con un annulla', async () => {
  await apri(T); await cambia(...TRE); const n = await nomi(); await invia('cbach.interface 1'); await p.getByRole('button', { name: 'Inspector' }).click(); await p.getByText('Selection', { exact: true }).click(); await fai(() => base.scegli([{ voce: 1, misura: 2, indice: 1 }])); await quiete(); await p.waitForTimeout(400);
  const i = p.locator('.editor-inspector-vero canvas').first(); await i.click({ position: { x: 200, y: 300 } }); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await i.dblclick({ position: { x: 235, y: 117 } }); await p.waitForTimeout(300);
  const c = p.locator('[data-bach-testo]'), visto = await c.inputValue(); assert.equal(visto, n[1].split(' ')[0]); await c.fill('A3'); await p.keyboard.press('Enter'); await quiete(); await p.waitForTimeout(300);
  assert.deepEqual(await nomi(), n.map((m, k) => k === 1 ? ['A3', ...m.split(' ').slice(1)].join(' ') : m)); await scoperti(); await p.keyboard.press('Control+z'); await quiete(); assert.deepEqual(await nomi(), n); return visto;
});
await prova('menu del tasto destro: enarmonia e «Retranscribe Pitches» lavorano sull’altezza vera', async () => {
  await apri(T); await cambia(...TRE); const n = await nomi(), testa = (id) => fai((k) => { const m = base.motore, a = m.accordi(base.oggetto, 0), q = m.posizioni(base.oggetto, a[0].id, a.at(-1).id).accordi[k].note[0], r = base.riquadro.tela.getBoundingClientRect(); return [q[0] + r.left, q[1] + r.top]; }, id);
  const voce = (t) => p.locator('[role=menu]').getByText(t, { exact: true }), apriMenu = async () => { const [x, y] = await testa(8); await p.mouse.click(x, y, { button: 'right' }); await p.waitForTimeout(200); await p.getByRole('menuitem', { name: 'bach menu…' }).click(); await p.waitForTimeout(200); };
  const vera = n.join(' ').split(' ')[8]; await apriMenu(); await voce('Enharmonicity').hover(); await p.waitForTimeout(200); const lista = await p.locator('[role=menu]').last().locator('span:not([aria-hidden])').allTextContents();
  const mostrata = vera.replace(/(-?\d+)$/, (o) => o - 1); assert.ok(lista.includes(mostrata), `${vera}: ${lista}`); const altra = lista.find((x) => x !== mostrata); await voce(altra).click(); await quiete();
  assert.equal((await nomi()).join(' ').split(' ')[8], altra.replace(/(-?\d+)$/, (o) => +o + 1)); await scoperti(); await sopra(); await p.keyboard.press('Control+z'); await quiete(); assert.deepEqual(await nomi(), n);
  const cents = () => fai(() => base.musica()[0].flatMap((m) => m.accordi.map((a) => a.note[0].cents))), c0 = await cents(); await apriMenu(); await voce('Retranscribe Pitches').click(); await quiete(); assert.deepEqual(await cents(), c0); await scoperti(); return `${mostrata}: ${lista.join(' ')}`;
});
await prova('immagine PNG: uguale da una finestra stretta e da una larga, con metri e armature insieme', async () => {
  const png = (largo) => p.setViewportSize({ width: largo, height: 600 }).then(quiete).then(() => fai(async () => { const i = await createImageBitmap(new Blob([await (await import('/editor/immagine.js')).immagine(base)])), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return { W: i.width, scuri: [...c.getImageData(0, 0, Math.min(i.width, 850), i.height).data].filter((_, k) => k % 4 === 0) }; }));
  await apri(`score [ keys BbM ] [ ${M('D5 Eb5 F5 G5 A5 Bb5 F#5 F5')} ${M('F#5 C#5 G5 F5 F#5 C5 C#5 A4')} ${M('Ab5 Bb5 C6', '1/4', '3 4')} ${M('F5 E5 D5 C#5', '1/4')} ]`); await cambia([2, 'D'], [3, 'Db'], [4, 'C']);
  const larga = await png(2200), stretta = await png(400), righe = larga.scuri.length / 850; await p.setViewportSize({ width: 1100, height: 600 }); await quiete(); assert.ok(stretta.W >= 850, `larga ${stretta.W}`); assert.equal(larga.scuri.filter((x, i) => Math.abs(x - stretta.scuri[i]) > 80).length, 0); return `${stretta.W} e ${larga.W} punti per ${righe}`;
});
await prova('dopo l’immagine la vista torna dov’era, anche due volte', async () => {
  await p.setViewportSize({ width: 500, height: 600 }); await apri(`score [ keys BbM ] [ ${Array.from({ length: 16 }, () => M('F5 E5 D5 C#5', '1/4')).join(' ')} ]`); await cambia([2, 'D'], [4, 'C#']);
  const dove = (m) => fai((m) => { const a = base.motore.accordi(base.oggetto, 0); return base.motore.posizioni(base.oggetto, a[0].id, a.at(-1).id).accordi[4 * m - 4].x; }, m);
  for (const m of [5, 8]) { await invia(`inscreenpos 0.05 [${m}]`); await quiete(); const prima = await dove(m); for (let i = 0; i < 2; i++) { await fai(async () => { await (await import('/editor/immagine.js')).immagine(base); }); await quiete(); assert.ok(Math.abs(await dove(m) - prima) < .01, `misura ${m}: ${prima} → ${await dove(m)}`); } }
  await p.setViewportSize({ width: 1100, height: 600 }); await quiete();
});
await prova('lista di annulla piena: dopo una riparazione basta ancora un annulla', async () => {
  const testo = () => fai(() => base.testo()), piena = () => fai(() => { const m = (t) => { base.motore.invia(base.oggetto, 0, t); base.motore.avanza(0); }; for (let i = 0; i < 60; i++) { m('unsel all'); m('sel chord 1 1 1'); m(`velocity = ${40 + i}`); } m('unsel all'); }).then(quiete);
  const annulla = async () => { await sopra(); await p.keyboard.press('Control+z'); await quiete(); await p.waitForTimeout(150); };
  for (const messaggi of [['sel measure 1 2', 'deletemeasures'], ['clearmarkers'], ['addmarker [1 3 0] key-EM']]) {
    await apri(T); if (!messaggi[0].startsWith('add')) await cambia(...TRE); await piena(); const a = await testo(); for (const m of messaggi) await invia(m); await quiete(); await p.waitForTimeout(150); assert.notEqual(await testo(), a, messaggi.join());
    await annulla(); assert.equal(await testo(), a, `annulla ${messaggi}`); await scoperti(); await annulla(); assert.notEqual(await testo(), a); assert.deepEqual(await nomi(), NOTE);
  }
});
await prova('voci sullo stesso rigo', async () => {
  await apri(`score [ numparts 2 ] [ clefs G G ] [ ${M('E5 F5 G5 A5', '1/4')} ${M('B5 r F5 C6', '1/4')} ] [ ${M('C4 D4 E4 F4', '1/4')} ${M('F4 C5 F#4 G4', '1/4')} ]`);
  await cambia([2, 'D']); await scoperti(); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/stesso_rigo.png` }); return JSON.stringify([await segni(1), await segni(2), await armature()]);
});
await prova('brano lungo: 4 voci, 120 misure', async () => {
  const v = `[ ${Array.from({ length: 120 }, () => M('C5 D5 E5 F5 G5 A5 B5 C6')).join(' ')} ]`; await apri(`score ${[v, v, v, v].join(' ')}`); const t0 = Date.now(); await cambia([60, 'Eb'], [90, 'A']); const t1 = Date.now(); await invia('inscreenpos 0.05 [60]'); await quiete();
  const ms = await fai(async () => { const quadro = () => new Promise((f) => requestAnimationFrame(f)), l = []; for (let i = 0; i < 12; i++) { await quadro(); const t = performance.now(); base.ridisegna(); await quadro(); await new Promise((f) => setTimeout(f)); l.push(performance.now() - t); } return l; }); await scoperti(); return `due cambi ${t1 - t0 - 150} ms; un disegno della pagina ${Math.round(ms.sort((a, b) => a - b)[6])} ms`;
});
await prova('nessun errore nella pagina', () => assert.deepEqual(errori.filter((x) => !/key signature|there is no|can be changed/.test(x)), []));
await chiudi(); console.log(`${riuscite} riuscite, ${fallite} fallite`); process.exitCode = fallite ? 1 : 0;
