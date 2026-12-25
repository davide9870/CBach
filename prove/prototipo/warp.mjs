// Uso: node prove/prototipo/warp.mjs     (dopo compila/web.sh; serve playwright)
// Il warp nella pagina vera: pulsante, marker messo e trascinato col mouse, undo, e un file aperto
// che azzera i marker. Il warp in sé lo prova prove/warp.sh.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { apri } from '../ascolto/banco.mjs';
const qui = new URL('../..', import.meta.url).pathname, KIT = join(qui, 'kit-max/risultati');
const banco = await apri(join(qui, 'uscita/web')), { p } = banco;
let ok = 0, ko = 0;
const prova = (nome, si, x = '') => { si ? ok++ : ko++; console.log(`${si ? 'ok     ' : 'FALLITA'} ${nome}${si ? '' : ': ' + x}`); };
const sezione = p.locator('section', { has: p.locator('#roll') }), pulsante = sezione.getByRole('button', { name: 'Warp markers' });
const contenuto = () => p.evaluate(async () => (await import('./llll.js')).testoLlll(motore, riquadri.roll.oggetto));
const apriFile = async (n) => { await sezione.locator('input[type=file]').setInputFiles(join(KIT, n)); await p.waitForTimeout(300); };
await apriFile('roll-3-slot-glissandi-curve.txt');
const prima = await contenuto();
await pulsante.click(); await p.waitForTimeout(100);
const striscia = sezione.getByRole('img', { name: 'Warp markers' });
prova('il pulsante mostra la striscia', await striscia.isVisible() && await pulsante.getAttribute('aria-pressed') === 'true');
const s = await striscia.boundingBox(), x = async (t) => s.x + await p.evaluate((t) => Number(motore.chiedi(riquadri.roll.oggetto, `timetopixel ${t}`)[0][1].split(' ')[1]), t);
for (const t of [1500, 4000]) { await p.mouse.dblclick(await x(t), s.y + s.height - 6); await p.waitForTimeout(100); }
prova('due marker col doppio clic, senza spostare nulla', await p.evaluate(() => warp.marker.length) === 2 && await contenuto() === prima, await p.evaluate(() => JSON.stringify(warp.marker)));
const da = await x(1500);
await p.mouse.move(da, s.y + s.height - 6); await p.keyboard.down('Control'); await p.mouse.down(); await p.mouse.move(da + 60, s.y + s.height - 6, { steps: 8 }); await p.mouse.up(); await p.keyboard.up('Control'); await p.waitForTimeout(150);
const mosso = await contenuto();
prova('trascinare un marker sposta le note', mosso !== prima);
mkdirSync(join(qui, 'uscita/immagini'), { recursive: true }); await p.screenshot({ path: join(qui, 'uscita/immagini/prototipo-warp.png') });
await p.locator('#roll canvas').first().hover(); await p.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await p.waitForTimeout(150);
prova('undo riporta le note', await contenuto() === prima);
await p.keyboard.press('w'); await p.waitForTimeout(100);
prova('W nasconde la striscia', !await striscia.isVisible() && await pulsante.getAttribute('aria-pressed') === 'false');
await apriFile('roll-1-note-semplici.txt');
prova('un file aperto parte senza marker', await p.evaluate(() => warp.marker.length) === 0, await p.evaluate(() => JSON.stringify(warp.marker)));
prova('nessun errore nella pagina', !banco.console.some((c) => c.startsWith('ERRORE')), banco.console.join('\n'));
console.log(`${ok} prove riuscite, ${ko} fallite`);
await banco.chiudi(); process.exit(ko ? 1 : 0);
