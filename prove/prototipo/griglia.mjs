// Uso: node prove/prototipo/griglia.mjs     (dopo compila/web.sh; serve playwright)
// Griglia in BPM e figura, snap di note e marker (quello di bach) e dei warp marker, col mouse.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { apri } from '../ascolto/banco.mjs';
const qui = new URL('../..', import.meta.url).pathname;
const banco = await apri(join(qui, 'uscita/web')), { p } = banco;
let ok = 0, ko = 0;
const prova = (nome, si, x = '') => { si ? ok++ : ko++; console.log(`${si ? 'ok     ' : 'FALLITA'} ${nome}${si ? (x === '' ? '' : ': ' + x) : ': ' + x}`); };
const barra = p.locator('section', { has: p.locator('#roll') }), sezione = p.locator('.lato[data-tipo=roll]'), leggi = (a) => p.evaluate((a) => motore.leggi(riquadri.roll.oggetto, a), a);
const fermo = () => p.waitForTimeout(100);
const onset = () => p.evaluate(() => warp.attacchi()), M = () => p.evaluate(() => warp.marker.map((m) => m.slice(0, 2)));
const marcatori = () => p.evaluate(() => JSON.stringify(motore.chiedi(riquadri.roll.oggetto, 'dump markers') ?? ''));
await p.evaluate(() => { const o = riquadri.roll.oggetto; motore.invia(o, 0, 'clear'); motore.invia(o, 0, 'roll [ [ 1030. [ 6000. 400. 100 ] ] [ 2710. [ 6700. 400. 100 ] ] ]'); motore.invia(o, 0, 'domain 0 6000'); motore.avanza(0); riquadri.roll.chiedi(); });
await fermo();
await sezione.getByLabel('Grid tempo').fill('120'); await sezione.getByLabel('Grid tempo').press('Enter'); await fermo();
await sezione.getByLabel('Grid note value').selectOption({ label: '1/8' }); await fermo();
prova('♩ = 120 in ottavi: periodo 500 ms, due parti, griglia accesa', Number(await leggi('gridperiodms')) === 500 && Number(await leggi('numgridsubdivisions')) === 2 && await leggi('grid') === '1');
await sezione.getByLabel('Snap', { exact: true }).check(); await fermo();
prova('Snap accende quello di bach per marker e note', await leggi('snapmarkers') === '1' && await leggi('snaponset') === '1');
const tela = () => p.locator('#roll canvas').first();
const nota = async () => { await tela().scrollIntoViewIfNeeded(); const q = await tela().boundingBox(), r = await p.evaluate(() => { const o = riquadri.roll.oggetto; motore.disegna(o); return motore.chiedi(o, 'dumpnotepixelpos').map(([, s]) => s).find((s) => s.startsWith('notepixelpos')); }); const [, x, y] = /([\d.]+) \[[^\]]*\] \[ ([\d.]+)/.exec(r); return [q.x + Number(x), q.y + Number(y)]; };
let [x, y] = await nota();
await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 47, y, { steps: 8 }); await p.mouse.up(); await fermo();
const primo = (await onset())[0];
prova('la nota trascinata va sulla griglia (multiplo di 250 ms)', primo !== 1030 && Math.abs(primo / 250 - Math.round(primo / 250)) < 1e-6, primo);
// warp marker
await barra.getByRole('button', { name: 'Warp markers' }).click(); await fermo();
const striscia = barra.getByRole('img', { name: 'Warp markers' });
const dove = async (t) => { const s = await striscia.boundingBox(); return [s.x + await p.evaluate((t) => Number(motore.chiedi(riquadri.roll.oggetto, `timetopixel ${t}`)[0][1].split(' ')[1]), t), s.y + s.height - 6]; };
const trascina = async (da, a, tasto) => { const [x, y] = await dove(da), [z] = await dove(a); await p.mouse.move(x, y); if (tasto) await p.keyboard.down(tasto); await p.mouse.down(); await p.mouse.move(z, y, { steps: 10 }); await fermo(); await p.mouse.up(); if (tasto) await p.keyboard.up(tasto); await fermo(); };
await p.mouse.dblclick(...await dove(2710)); await fermo();
prova('doppio clic su un attacco fuori griglia: il marker va sulla nota', (await M())[0]?.[1] === 2710, JSON.stringify(await M()));
const prima = await onset();
await trascina(2710, 3990);
prova('trascinare sposta solo il marker, sulla griglia', (await M())[0][1] === 4000 && JSON.stringify(await onset()) === JSON.stringify(prima), JSON.stringify([await M(), await onset()]));
await p.keyboard.press('Control+z'); await fermo();
prova('undo riporta il marker, le note restano', (await M())[0][1] === 2710 && JSON.stringify(await onset()) === JSON.stringify(prima), JSON.stringify(await M()));
await trascina(2710, 3040, 'Control');
prova('Ctrl trascina: la nota sotto il marker va sulla griglia', (await M())[0][1] === 3000 && (await onset())[1] === 3000, JSON.stringify([await M(), await onset()]));
await p.keyboard.press('Control+z'); await fermo();
prova('undo del warp riporta nota e marker', (await onset())[1] === 2710 && (await M())[0][1] === 2710, JSON.stringify([await M(), await onset()]));
await trascina(2710, 2760);
prova('vicino a un attacco il marker torna sulla nota, anche con la griglia', (await M())[0][1] === 2710, JSON.stringify(await M()));
await trascina(2710, 3500); await trascina(3500, 2400, 'Shift');
prova('Maiusc trascina: sull’attacco più vicino', (await M())[0][1] === 2710, JSON.stringify(await M()));
// con Maiusc anche la fine di una nota e un suo breakpoint
const bersagli = await p.evaluate(() => warp.punti().filter((t) => !warp.attacchi().includes(t)));
for (const t of bersagli.slice(0, 2)) {
  await trascina((await M())[0][1], t + 40, 'Shift');
  prova(`Maiusc trascina: sulla fine di una nota o su un breakpoint (${Math.round(t)} ms)`, Math.abs((await M())[0][1] - t) < .01, JSON.stringify([await M(), bersagli]));
}
await p.evaluate(() => { motore.invia(riquadri.roll.oggetto, 0, 'sel note 1'); motore.invia(riquadri.roll.oggetto, 0, 'addbreakpoint 0.5 100 @slope 0'); motore.invia(riquadri.roll.oggetto, 0, 'clearselection'); motore.avanza(0); riquadri.roll.chiedi(); });
await fermo();
const spezzata = await p.evaluate(() => { const extra = warp.punti().filter((t) => !warp.attacchi().includes(t)); return { extra, dump: motore.chiedi(riquadri.roll.oggetto, 'dump roll').find(([, r]) => r.startsWith('roll'))[1].slice(-900) }; });
const mezzo = spezzata.extra.find((t) => !bersagli.includes(t));
await trascina((await M())[0][1], mezzo + 40, 'Shift');
prova('Maiusc trascina: su un breakpoint interno aggiunto ora', mezzo !== undefined && Math.abs((await M())[0][1] - mezzo) < .01, JSON.stringify([await M(), bersagli, spezzata]));
await trascina((await M())[0][1], 3700);
prova('il passo è quello scelto: 3700 va a 3750', (await M())[0][1] === 3750, JSON.stringify(await M()));
// marker di bach: con la griglia lo snap è suo; con Maiusc e senza snap va sulle note
await p.evaluate(() => { const o = riquadri.roll.oggetto; motore.invia(o, 0, 'addmarker 4000 A'); motore.avanza(0); riquadri.roll.chiedi(); warp.dimentica(); });
await fermo();
const marker = async () => { const q = await tela().boundingBox(), X = (t) => p.evaluate((t) => Number(motore.chiedi(riquadri.roll.oggetto, `timetopixel ${t}`)[0][1].split(' ')[1]), t); return { q, X }; };
const { q, X } = await marker();
const sposta = async (a, tasto) => { await p.evaluate(() => { const o = riquadri.roll.oggetto; motore.invia(o, 0, 'clearmarkers'); motore.invia(o, 0, 'addmarker 4000 A'); motore.avanza(0); riquadri.roll.chiedi(); }); await fermo(); await p.mouse.move(q.x + await X(4000), q.y + q.height / 2); await p.mouse.down(); if (tasto) await p.keyboard.down(tasto); await p.mouse.move(q.x + await X(a), q.y + q.height / 2, { steps: 10 }); await p.mouse.up(); if (tasto) await p.keyboard.up(tasto); await fermo(); return Number(/markers \[ ([\d.]+)/.exec(await marcatori())?.[1]); };
let dovE = await sposta(3100);
prova('marker di bach trascinato con Snap: sulla griglia', dovE % 250 === 0 && dovE !== 4000, dovE);
await sezione.getByLabel('Snap', { exact: true }).uncheck(); await fermo();
dovE = await sposta(2850, 'Shift');
prova('marker di bach con Maiusc, senza Snap: sull’attacco della nota', dovE === 2710, dovE);
await sezione.getByLabel('Grid', { exact: true }).uncheck(); await fermo();
prova('senza Grid anche lo snap è spento', await leggi('grid') === '0' && await leggi('snaponset') === '0' && await leggi('snapmarkers') === '0' && await leggi('rulermode') === '1');
await sezione.getByLabel('Grid', { exact: true }).check(); await sezione.getByLabel('Snap', { exact: true }).check(); await fermo();
mkdirSync(join(qui, 'uscita/immagini'), { recursive: true }); await p.screenshot({ path: join(qui, 'uscita/immagini/prototipo-griglia.png') });
prova('nessun errore nella pagina', !banco.console.some((c) => c.startsWith('ERRORE')), banco.console.join('\n'));
console.log(`${ok} prove riuscite, ${ko} fallite`);
await banco.chiudi(); process.exit(ko ? 1 : 0);
