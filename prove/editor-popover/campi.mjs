// campi.mjs — tutti i campi di testo dell'editor, uno per uno, nella pagina: testi buoni, testi
// sbagliati, Esc, annulla e casi insoliti. Ogni caso controlla il dato e che un solo annulla riporti tutto.
//   APP=…/app node prove/editor-popover/campi.mjs [numeri,…]     IMMAGINI=cartella per le immagini
import { writeFile } from 'node:fs/promises';
import { pagina } from '../editor/pagina.mjs';
import { CASI, BRANI } from './casi-campi.mjs';

const solo = process.argv[2]?.split(',').map(Number), IMG = process.env.IMMAGINI;
let p, errori, chiudi;
let fallite = 0; const esiti = [];

// Ciò che si guarda dopo un comando.
const stato = () => p.evaluate(async () => {
  const { vociDa, altriMarker } = await import('/editor/popover.js'), leggi = (a) => String(base.motore.leggi(base.oggetto, a));
  const m = base.musica(), v = vociDa(m);
  const righe = v.map((voce, i) => voce.map((b, k) => {
    const s = b.metro.sopra, accordi = m[i][k].accordi.map((a, j) => `${a.pausa ? 'r' : ''}${a.durata.join('/')}${[20, 22, 24].flatMap((n) => {
      const x = n === 22 ? b.accordi[j].slot[22] : a.slot.get(n);   // le articolazioni stanno sulla nota più alta
      return x?.length ? [`{${n} ${x.flat(9).join(' ')}}`] : [];
    }).join('')}`);
    return `${[s].flat().join('+')}/${b.metro.sotto}: ${accordi.join(' ')}`;
  }).join(' | '));
  return { musica: righe.join(' || '), chiavi: leggi('clefs'), armature: leggi('keys'), testo: base.testo(),
    marker: base.motore.chiedi(base.oggetto, 'dump markers')?.map(([, t]) => t).join(' ') ?? '' };
});
const foto = async (k, alto) => { if (!IMG) return; await p.mouse.move(2, 2); await p.waitForTimeout(120); const b = await p.locator('canvas').first().boundingBox(); await p.screenshot({ path: `${IMG}/k${k}.png`, clip: { x: b.x, y: b.y, width: 700, height: alto ?? b.height } }); };

let brano = null;
for (const [i, c] of CASI.entries()) {
  const k = i + 1; if (solo && !solo.includes(k)) continue;
  // Ogni caso in una pagina nuova: chiavi, armature e marker non passano al seguente.
  ({ p, errori, chiudi } = await pagina(BRANI[c.brano ?? 'base'], { opzioni: { viewport: { width: 1000, height: 600 } } }));
  const problemi = [];
  const comanda = async (tasto, testo, sel = [], punto, fine = 'Enter') => {
    await p.evaluate(([l, punto]) => { base.motore.invia(base.oggetto, 0, 'unsel all'); base.mettiPunto(punto ? { voce: punto[0], misura: punto[1], posizione: punto[2] } : null); if (l.length) base.scegli(l.map((x) => { const [voce, misura, indice] = x.length === 3 ? x : [1, ...x]; return { voce, misura, indice }; })); base.riquadro.tela.focus(); }, [sel, punto]);
    await p.keyboard.press(tasto);
    if (!await p.locator('.cbach-popover').count()) { problemi.push(`${tasto} non apre il campo`); return ''; }
    await p.keyboard.type(testo); await p.keyboard.press(fine); await p.waitForTimeout(150);
    if (!await p.locator('.cbach-popover').count()) return '';
    const errore = await p.locator('.cbach-popover [role=alert]').textContent();
    await p.keyboard.press('Escape');
    if (await p.locator('.cbach-popover').count()) problemi.push('Esc non chiude il campo');
    return errore || '(campo aperto senza messaggio)';
  };
  if (c.tecniche) { const r = await p.evaluate((l) => base.tecniche.salva(l, new Map()), c.tecniche); if (!r.ok) problemi.push(`tecniche non salvate: ${r.errore}`); }
  for (const [t, testo, sel, punto] of c.prima ?? []) { const e = await comanda(t, testo, sel, punto); if (e) problemi.push(`preparazione «${testo}»: ${e}`); }
  const inizio = await stato();
  const errore = await comanda(c.tasto, c.testo, c.sel, c.punto, c.esc ? 'Escape' : 'Enter');
  const dopo = await stato();
  const uguale = (a, b) => ['musica', 'chiavi', 'armature', 'marker'].every((n) => a[n] === b[n]);
  if (c.errore) {
    if (!errore) problemi.push('accettato, doveva essere rifiutato'); else if (!c.errore.test(errore)) problemi.push(`messaggio inatteso: ${errore}`);
    if (!uguale(inizio, dopo)) problemi.push('il rifiuto ha cambiato qualcosa');
  } else if (c.esc || c.nulla) {
    if (errore) problemi.push(errore); if (!uguale(inizio, dopo)) problemi.push('doveva restare tutto com’era');
  } else {
    if (errore) problemi.push(errore);
    else for (const [campo, re] of Object.entries(c.atteso ?? {})) if (!re.test(dopo[campo])) problemi.push(`${campo}: ${dopo[campo].slice(0, 300)}`);
  }
  const avviso = await p.evaluate(() => document.querySelector('.editor-avviso:not([hidden])')?.textContent ?? '');
  await p.evaluate(() => { base.scegli([]); document.querySelector('.editor-avviso')?.setAttribute('hidden', ''); base.ridisegna(); });
  await foto(k, c.alto);
  if (!c.errore && !c.esc && !c.nulla && !errore) {
    await p.evaluate(() => base.annulla()); await p.waitForTimeout(150);
    const tornato = await stato();
    for (const n of ['musica', 'chiavi', 'armature', 'marker']) if (tornato[n] !== inizio[n]) problemi.push(`dopo l’annulla ${n} diverso: ${tornato[n].slice(0, 200)} / prima ${inizio[n].slice(0, 200)}`);
  }
  const veri = errori.splice(0).filter((e) => !/no initial dynamics|velocity assignment for dynamic mark/.test(e));
  if (veri.length) problemi.push(`errori nella pagina: ${veri.slice(0, 3).join(' | ')}`);
  if (problemi.length) fallite++;
  esiti.push({ k, errore, avviso, problemi, musica: dopo.musica });
  await chiudi();
  console.log(`${problemi.length ? 'NO ' : 'ok '} ${k} ${c.tasto} «${c.testo}» ${c.nome}${errore ? ` — ${errore}` : ''}${avviso ? ` [${avviso}]` : ''}${problemi.length ? `\n      ${problemi.join('\n      ')}` : ''}`);
}
if (IMG) await writeFile(`${IMG}/esiti-campi.json`, JSON.stringify(esiti));
console.log(`${esiti.length - fallite} ok, ${fallite} no`);
process.exit(fallite ? 1 : 0);
