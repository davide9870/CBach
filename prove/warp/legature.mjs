// Prova warp e legature insieme, nella pagina delle legature: un livello solo, gli archi restano sulle loro note
// quando un marker si sposta, e annulla li riporta insieme. Si lancia con prove/warp.sh.
import { apri } from '../ascolto/banco.mjs';
let riuscite = 0, fallite = 0;
const prova = (nome, ok, d) => { ok ? riuscite++ : fallite++; console.log(`${ok ? 'ok     ' : 'FALLITA'} ${nome}`); if (!ok && d !== undefined) console.log('        ' + JSON.stringify(d).slice(0, 700)); };
const b = await apri('uscita/legature'), { p } = b; await p.waitForFunction(() => window.apri_roll && window.legature?.roll && window.legature?.score);
const fa = (f, a) => p.evaluate(f, a), fermo = () => p.waitForTimeout(150);
await fa(async () => {
  const [{ creaMarkerWarp }, { Warp }] = await Promise.all([import('./warp.js'), import('./script/warp.js')]);
  apri_roll(0); window.w = new Warp(motore, riquadri.roll.oggetto); window.m = creaMarkerWarp(riquadri.roll, livelli.roll, w); m.mostra(true);
  // Gli archi come posizioni nella voce, che non dipendono dai numeri di bach.
  window.A = () => { const l = legature.roll; l.aggiorna(); const q = l.accordi; return l.archi.map((x) => `${x.voce}: ${q.filter((a) => a.voce === x.voce).indexOf(x.inizio)}-${q.filter((a) => a.voce === x.voce).indexOf(x.fine)} ${x.lato ?? 'auto'}`).join(', '); };
  window.T = () => JSON.stringify(w.attacchi().map((t) => Math.round(t * 1000) / 1000)); window.X = (t) => Number(motore.chiedi(w.oggetto, `timetopixel ${t}`)[0][1].split(' ')[1]);
});
await fermo(); const archi = await fa(() => A()), tempi = await fa(() => T());
prova('partenza: tre archi', archi.split(',').length === 3, archi);
const passo = async (nome, f) => { await f(); await fermo(); await fermo(); prova(`${nome}: gli stessi archi`, await fa(() => A()) === archi, [archi, await fa(() => A())]); };
const dove = (t) => fa((t) => { const r = m.striscia.getBoundingClientRect(); return [r.left + X(t), r.top + 28]; }, t);
await passo('marker aggiunti', () => fa(() => { w.aggiungi(1000); w.aggiungi(3000); }));
await passo('marker trascinato con il mouse', async () => { const [x, y] = await dove(1000), [z] = await dove(1500); await p.mouse.move(x, y); await p.keyboard.down('Control'); await p.mouse.down(); for (let i = 1; i <= 15; i++) { await p.mouse.move(x + (z - x) * i / 15, y); await p.waitForTimeout(20); } await p.mouse.up(); await p.keyboard.up('Control'); });
const mossi = await fa(() => T()), mappa = await fa(() => w.testo()); prova('le note si sono spostate', mossi !== tempi, mossi);
await passo('annulla', () => fa(() => { motore.invia(w.oggetto, 0, 'undo'); motore.avanza(0); })); prova('annulla: note al posto di prima, mappa anche', await fa(() => T()) === tempi && await fa(() => w.marker[0][1]) === 1000, [await fa(() => T()), await fa(() => w.testo())]);
await passo('ripeti', () => fa(() => { motore.invia(w.oggetto, 0, 'redo'); motore.avanza(0); })); prova('ripeti: note e mappa', await fa(() => T()) === mossi && await fa(() => w.testo()) === mappa, [mossi, await fa(() => T()), mappa, await fa(() => w.testo())]);
await passo('etichetta e ritorno all’originale', () => fa(() => { w.rinomina(0, 'A'); w.ripristina(0); }));
prova('riportato all’originale: tempi di partenza', await fa(() => T()) === tempi);
// Un arco tolto con Backspace, con i marker accesi; poi annulla
const clic = await fa(() => { const l = legature.roll; l.aggiorna(); return l.archi[0].id; });
await fa((id) => legature.roll.togli(id), clic); await fermo(); prova('un arco tolto', (await fa(() => A())).split(',').length === 2);
await fa(() => { w.sposta(0, 1400); }); await fermo(); prova('… e il warp non lo fa tornare', (await fa(() => A())).split(',').length === 2, await fa(() => A()));
await fa(() => { motore.invia(w.oggetto, 0, 'undo'); motore.avanza(0); }); await fermo(); await fa(() => { motore.invia(w.oggetto, 0, 'undo'); motore.avanza(0); }); await fermo();
prova('due annulla: torna l’arco', await fa(() => A()) === archi && await fa(() => T()) === tempi, [await fa(() => A()), await fa(() => T())]);
// Tasti: S è delle legature, W dei marker, Backspace di chi è scelto
const r = await p.locator('#roll').boundingBox(); await p.mouse.move(r.x + 400, r.y + 200); await fa(() => motore.invia(w.oggetto, 0, 'clearselection'));
await p.keyboard.press('w'); await fermo(); const spenti = await fa(() => !m.visibili); await p.keyboard.press('w'); await fermo(); prova('W spegne e riaccende i marker', spenti && await fa(() => m.visibili));
await fa(() => { motore.invia(w.oggetto, 0, 'sel chord 1 2'); motore.invia(w.oggetto, 0, 'sel chord 1 4'); }); await p.keyboard.press('s'); await fermo(); prova('S aggiunge un arco', (await fa(() => A())).split(',').length === 4, await fa(() => A()));
await fa(() => motore.invia(w.oggetto, 0, 'clearselection')); const [x, y] = await dove(1000), quanti = await fa(() => w.marker.length); await p.mouse.click(x, y); await p.keyboard.press('Backspace'); await fermo();
prova('Backspace toglie il marker scelto, non gli archi', await fa(() => w.marker.length) === quanti - 1 && (await fa(() => A())).split(',').length === 4, [await fa(() => w.testo()), await fa(() => A())]);
await p.screenshot({ path: 'uscita/warp-immagini/15-con-legature.png' });
const guai = b.console.filter((t) => /ERRORE|rror/.test(t)); prova('nessun errore nella pagina', !guai.length, guai);
await b.chiudi(); console.log(`${riuscite} prove riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
