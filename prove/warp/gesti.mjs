// Prova i marker del warp nella pagina, con mouse e tastiera di Chromium. Si lancia con prove/warp.sh.
// Le immagini restano in uscita/warp-immagini.
import { mkdir } from 'node:fs/promises';
import { apri } from '../ascolto/banco.mjs';
let riuscite = 0, fallite = 0;
const prova = (nome, ok, d) => { ok ? riuscite++ : fallite++; console.log(`${ok ? 'ok     ' : 'FALLITA'} ${nome}`); if (!ok && d !== undefined) console.log('        ' + JSON.stringify(d).slice(0, 500)); };
const b = await apri('uscita/warp'), { p } = b; await mkdir('uscita/warp-immagini', { recursive: true });
await p.waitForFunction(() => window.marker);
const foto = (n) => p.locator('section[aria-label=Roll] .sinistra').screenshot({ path: `uscita/warp-immagini/${n}.png` });
const fa = (f, a) => p.evaluate(f, a), fermo = () => p.waitForTimeout(80), M = () => fa(() => warp.marker.map((m) => m.slice(0, 2).map((t) => Math.round(t * 1000) / 1000)));
await fa(() => { window.dump = () => motore.chiedi(warp.oggetto, 'dump roll')[0][1]; window.onset = () => warp.attacchi().map((t) => Math.round(t * 1000) / 1000); window.X = (t) => Number(motore.chiedi(warp.oggetto, `timetopixel ${t}`)[0][1].split(' ')[1]); });
// Un punto della striscia, dal tempo mostrato
const dove = async (t) => { const r = await fa((t) => { const q = marker.striscia.getBoundingClientRect(); return [q.left + X(t), q.top + 28]; }, t); return r; };
const doppio = async (t, dx = 0) => { const [x, y] = await dove(t); await p.mouse.dblclick(x + dx, y); await fermo(); };
const trascina = async (da, a, prima = async () => {}) => { const [x, y] = await dove(da), [z] = await dove(a); await p.mouse.move(x, y); await p.keyboard.down('Control'); await p.mouse.down(); for (let i = 1; i <= 12; i++) { await p.mouse.move(x + (z - x) * i / 12, y); await p.waitForTimeout(15); } await fermo(); await prima(); await p.mouse.up(); await p.keyboard.up('Control'); await fermo(); };

const inizio = await fa(() => dump()), on0 = await fa(() => onset());
await foto('1-vuota');
await fa(() => marker.mostra(false)); await p.locator('#roll canvas').first().click({ position: { x: 300, y: 250 } });
prova('nascosti, la striscia non c’è', !await fa(() => marker.striscia.isConnected)); await p.keyboard.press('w'); await fermo(); prova('W li mostra', await fa(() => marker.striscia.isConnected));
await p.keyboard.press('w'); await fermo(); prova('W li nasconde', !await fa(() => marker.striscia.isConnected));
await p.getByRole('button', { name: 'Warp markers' }).click(); await fermo(); prova('il pulsante fa lo stesso, e resta premuto', await fa(() => marker.visibili) && await p.getByRole('button', { name: 'Warp markers' }).getAttribute('aria-pressed') === 'true');
await p.keyboard.press('Shift+W'); await p.keyboard.press('Control+w').catch(() => {}); prova('Shift W e Ctrl W non sono W', await fa(() => marker.visibili));

const nota = on0[1];
await doppio(nota, 4); prova(`doppio clic vicino a un attacco: marker esattamente a ${nota}`, JSON.stringify(await M()) === JSON.stringify([[nota, nota]]), await M());
await doppio(nota + 1400); prova('doppio clic lontano dalle note: al millisecondo', (await M()).length === 2 && Number.isInteger((await M())[1][1]) && Math.abs((await M())[1][1] - nota - 1400) < 12, await M());
prova('le note non si sono mosse', JSON.stringify(await fa(() => onset())) === JSON.stringify(on0)); await foto('2-due-marker');
const secondo = (await M())[1][1];
await trascina(nota, nota + 400, () => foto('3-durante'));
let m = await M(); prova('trascinato: il primo marker si è spostato, il secondo no', Math.abs(m[0][1] - nota - 400) < 12 && m[0][0] === nota && m[1][1] === secondo, m);
prova('la nota sotto il marker è andata con lui', (await fa(() => onset())).includes(m[0][1]), await fa(() => onset())); await foto('4-trascinato');
// La linea sul roll cade sull'attacco disegnato
const linea = await fa(() => { const f = document.querySelector('#roll canvas[aria-hidden]'), x = f.getContext('2d'), d = f.width / f.clientWidth, y = x.getImageData(0, 0, f.width, 200 * d).data; let q = [], w = f.width; for (let i = 0; i < w; i++) for (let j = 0; j < 200 * d; j++) if (y[(j * w + i) * 4 + 3] > 128) { q.push(i / d); break; } return q; });
prova('la linea disegnata è al suo posto', await fa(([q, t]) => q.some((x) => Math.abs(x + .5 - X(t)) < 1.5), [linea, m[0][1]]), linea);

await p.keyboard.press('Control+z'); await fermo(); prova('Cmd Z: un passo annulla tutto il trascinamento, mappa compresa', JSON.stringify(await fa(() => onset())) === JSON.stringify(on0) && (await M())[0][1] === nota, await M());
await p.keyboard.press('Control+Shift+z'); await fermo(); if ((await M())[0][1] === nota) await p.keyboard.press('Control+y'); await fermo();
prova('ripeti con la tastiera', JSON.stringify(await M()) === JSON.stringify(m), await M());

await trascina(m[0][1], m[0][1] + 300, () => p.keyboard.press('Escape')); prova('Esc interrompe il trascinamento', JSON.stringify(await M()) === JSON.stringify(m), await M());
await trascina(m[0][1], secondo + 800); let q = await M(); prova('non scavalca il marker seguente', q[0][1] < q[1][1] && secondo - q[0][1] < 60, q); await p.keyboard.press('Control+z'); await fermo();

// Un clic sceglie, Backspace toglie; il clic sul roll lascia i tasti a bach
let [x, y] = await dove(secondo); await p.mouse.click(x, y); await p.keyboard.press('Backspace'); await fermo(); prova('clic e Backspace: tolto il marker scelto', (await M()).length === 1, await M());
await p.keyboard.press('Control+z'); await fermo(); prova('… e Cmd Z lo riporta', JSON.stringify(await M()) === JSON.stringify(m), await M());
[x, y] = await dove(secondo); await p.mouse.click(x, y); const prima = await fa(() => dump());
const r = await p.locator('#roll').boundingBox(); await p.mouse.click(r.x + 600, r.y + 230); await p.keyboard.press('Backspace'); await fermo();
prova('dopo un clic sul roll Backspace è di nuovo di bach', (await M()).length === 2 && await fa(() => dump()) === prima, await M());

// Menu
[x, y] = await dove(m[0][1]); await p.mouse.click(x, y, { button: 'right' }); await fermo(); await p.screenshot({ path: 'uscita/warp-immagini/5-menu.png' });
await p.getByRole('menuitem', { name: 'Slots Following' }).hover(); await fermo(); await p.screenshot({ path: 'uscita/warp-immagini/6-slot.png' });
const segno = p.getByRole('menuitemcheckbox').first(), quale = (await segno.innerText()).trim(); await segno.click(); await fermo(); prova(`menu: uno slot non segue più il warp (${quale})`, /\[ slots \[ \d+ fixed \] \]/.test(await fa(() => warp.testo())), await fa(() => warp.testo()));
await p.mouse.click(x, y, { button: 'right' }); await p.keyboard.press('Escape'); await fermo(); prova('menu: Esc lo chiude', !await p.getByRole('menu').count());
await p.mouse.click(x, y, { button: 'right' }); await p.getByRole('menuitem', { name: 'Copy to bach' }).click(); await fermo(); prova('menu: copiati come marker di bach', (await fa(() => dump())).includes(`"original ${nota}"`));
await foto('7-copiati'); await p.mouse.click(x, y, { button: 'right' }); await p.getByRole('menuitem', { name: 'Delete' }).click(); await fermo(); prova('menu: tolto', (await M()).length === 1);
for (let i = 0; i < 12 && (await M()).length; i++) { await p.keyboard.press('Control+z'); await fermo(); }
prova('annullando tutto si torna al roll di partenza', (await M()).length === 0 && JSON.stringify(await fa(() => onset())) === JSON.stringify(on0), await M());

// Etichetta: doppio clic, come nei marker di bach. Poi Add e Reset dal menu.
const N = () => fa(() => warp.marker.map((m) => m[2]).join('|')), campo = p.getByLabel('Warp marker label');
[x, y] = await dove(1500); await p.mouse.click(x, y, { button: 'right' }); await fermo(); await p.screenshot({ path: 'uscita/warp-immagini/9-menu-vuoto.png' });
prova('menu nel vuoto: Reset e Delete spenti', await fa(() => ['Reset Marker', 'Delete Marker'].every((n) => [...document.querySelectorAll('[role=menuitem]')].find((r) => r.textContent === n)?.voce.spenta)));
await p.getByRole('menuitem', { name: 'Add Warp Marker' }).click(); await fermo(); m = await M(); prova('menu: Add Warp Marker lo mette dove si è cliccato', m.length === 1 && Math.abs(m[0][1] - 1500) < 40 && await N() === 'warp 1', m);
const qui = m[0][1]; [x, y] = await dove(qui); await p.mouse.dblclick(x + 25, y - 17); await fermo(); await foto('10-etichetta-aperta');
prova('doppio clic sull’etichetta: si apre con il testo selezionato', await campo.count() === 1 && await campo.evaluate((c) => c === document.activeElement && c.value === 'warp 1' && c.selectionEnd === 6));
await p.keyboard.type('Wz w'); await p.keyboard.press('Backspace'); await p.keyboard.type('x'); await p.keyboard.press('Enter'); await fermo();
prova('Invio tiene il testo; le lettere non sono andate né a bach né a W', await N() === 'Wz x' && !await campo.count() && await fa(() => marker.visibili && document.activeElement === riquadri.roll.tela), await N());
await p.keyboard.press('Control+z'); await fermo(); prova('Cmd Z riporta il testo di prima', await N() === 'warp 1', await N()); await p.keyboard.press('Control+Shift+z'); await fermo();
await p.mouse.dblclick(x, y); await fermo(); prova('doppio clic sul marker: si apre anche da lì, e non ne aggiunge un altro', await campo.count() === 1 && (await M()).length === 1);
await p.keyboard.press('Backspace'); await p.mouse.move(r.x + 500, r.y + 200, { steps: 3 }); await fermo(); prova('passare sul roll non chiude il testo, nemmeno vuoto', await campo.count() === 1 && await campo.evaluate((c) => c === document.activeElement));
await p.keyboard.type('Entrata'); await p.mouse.click(r.x + 600, r.y + 230); await fermo(); prova('un clic sul roll chiude e tiene il testo', await N() === 'Entrata' && !await campo.count(), await N());
await p.mouse.move(x + 25, y - 17); await p.keyboard.down('Control'); await p.mouse.down(); await p.mouse.move(x + 60, y - 17, { steps: 5 }); await fermo(); await p.mouse.up(); await p.keyboard.up('Control'); await fermo(); prova('si trascina anche dall’etichetta, che resta', (await M())[0][1] > qui + 50 && await N() === 'Entrata', await M());
await foto('11-etichetta'); [x, y] = await dove((await M())[0][1]); await p.mouse.click(x, y, { button: 'right' }); await fermo(); await p.screenshot({ path: 'uscita/warp-immagini/12-menu-marker.png' });
await p.getByRole('menuitem', { name: 'Reset Marker' }).click(); await fermo(); prova('menu: Reset Marker lo riporta all’originale e non lo toglie', JSON.stringify(await M()) === JSON.stringify([[qui, qui]]) && JSON.stringify(await fa(() => onset())) === JSON.stringify(on0), await M());
await p.keyboard.press('Control+z'); await fermo(); prova('… e Cmd Z lo rimette dov’era', (await M())[0][1] > qui + 50, await M());
await fa(() => { warp.aggiungi(4500); warp.sposta(1, 7000); warp.sposta(0, 5000); }); await fermo(); [x, y] = await dove(5000);
await fa(() => { warp.sposta(0, 4800); }); await fa(() => motore.invia(warp.oggetto, 0, 'domain 0 9000')); await p.waitForTimeout(150); [x, y] = await dove(7000); await p.mouse.click(x, y, { button: 'right' }); await fermo();
prova('menu: Reset bloccato dice da chi', await p.getByRole('menuitem', { name: 'Reset Marker (blocked by Entrata)' }).count() === 1); await p.screenshot({ path: 'uscita/warp-immagini/13-bloccato.png' }); await p.keyboard.press('Escape');
await fa(() => { warp.rinomina(0, 'Un nome molto lungo che non entra prima del marker seguente'); warp.togli(1); warp.aggiungi(6500); }); await p.waitForTimeout(150); await foto('14-lungo');
await fa(() => { while (warp.marker.length) warp.togli(0); motore.invia(warp.oggetto, 0, 'domain 0 5000'); }); await p.waitForTimeout(150);

// Scorrimento, e suono
await fa(() => { warp.aggiungi(1500); warp.sposta(0, 1900); }); const a = await fa(() => X(1900)); await fa(() => motore.invia(warp.oggetto, 0, 'domain 800 5000')); await p.waitForTimeout(150);
prova('scorrendo la vista il marker segue', Math.abs(a - await fa(() => X(1900))) > 20); await foto('8-scorsa');
{ // Con la rotella: la vista resta dov'è, anche dopo l'attesa in cui l'ascolto prepara le note e dopo un clic
  const vista = () => fa(() => X(0)); await fa(() => motore.invia(warp.oggetto, 0, 'domain 0 3000')); await p.waitForTimeout(150); await p.mouse.click(r.x + 600, r.y + 230); const v0 = await vista();
  for (let i = 0; i < 10; i++) { await p.mouse.wheel(12, 0); await p.waitForTimeout(16); } const v1 = await vista(); await p.waitForTimeout(700); const v2 = await vista();
  await p.mouse.wheel(4, 0); await p.waitForTimeout(700); const v3 = await vista(); await p.mouse.click(r.x + 600, r.y + 230); await p.waitForTimeout(700); const v4 = await vista();
  prova('rotella: la vista non torna indietro da sola', v1 < v0 - 20 && Math.abs(v2 - v1) < 1 && v3 <= v2 && Math.abs(v4 - v3) < 1, [v0, v1, v2, v3, v4]);
  { const h = await fa(() => [motore.altezza(warp.oggetto), document.querySelector('#roll canvas').getBoundingClientRect().height]); prova('il riquadro di bach resta alto quanto la pagina (a meno del bordo)', Math.abs(h[0] - h[1]) <= 2, h); }
  await fa(() => motore.invia(warp.oggetto, 0, 'domain 800 5000')); await p.waitForTimeout(150); }
[x, y] = await dove(1900); await p.mouse.click(x, y); await p.keyboard.press('Backspace'); await fermo(); prova('… e si prende nel posto nuovo', !(await M()).length); await p.keyboard.press('Control+z'); await fermo();
const suona = await b.registra('roll', 2600, [[0, '(o, a) => a.suona(o)']]); const uscite = suona.uscite.filter(([, t]) => /^(note|chord) /.test(t)), atteso = (await fa(() => onset())).filter((t) => t < 2200);
prova('il suono segue i tempi mostrati', uscite.length >= 2 && atteso.length >= 2 && Math.abs(uscite[1][0] - uscite[0][0] - (atteso[1] - atteso[0])) < 1, [uscite.map((u) => u[0]), atteso]);
await fa(() => ascolto.ferma(warp.oggetto));
await fa(() => { window.giri = 0; const d = marker.striscia.getContext('2d'), v = d.clearRect; d.clearRect = function (...a) { giri++; return v.apply(this, a); }; }); await p.waitForTimeout(500); prova('da fermo non ridisegna di continuo', await fa(() => giri) < 5, await fa(() => giri));
const guai = b.console.filter((t) => /ERRORE|rror/.test(t)); prova('nessun errore nella pagina', !guai.length, guai);
await b.chiudi(); console.log(`${riuscite} prove riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
