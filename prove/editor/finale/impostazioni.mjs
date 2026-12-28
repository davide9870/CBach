// File delle impostazioni: si salva, si carica in un brano nuovo, e la musica non c'entra.
import { readFile, writeFile } from 'node:fs/promises';
import { pagina } from '../pagina.mjs';
const brano = `score [ [ [[4 4]] [1/4 [C5 100 0]] [1/4 [E5 100 0]] [1/2 [G5 100 0]] ] ]`;
let male = 0; const vero = (nome, si, x = '') => { if (!si) male++; console.log(`${si ? 'ok ' : 'NO '} ${nome}${si ? '' : ` ${JSON.stringify(x)}`}`); };
const prova = async (fare) => { const s = await pagina(brano, { opzioni: { viewport: { width: 1000, height: 700 }, acceptDownloads: true } }); const w = (t = 600) => s.p.waitForTimeout(t); await w(); await fare(s.p, w); vero('nessun errore', !s.errori.filter((e) => !/bell|dynamic|microtonal|hairpin|unsupp/.test(e)).length, s.errori.slice(0, 3)); await s.chiudi(); };
let dati;
await prova(async (p, w) => {
  const r = await p.evaluate(() => [base.teste.salva([{ nome: 'my cross', nera: 57513, bianca: 57513, intera: 57513 }]).ok, base.tecniche.salva([{ nome: 'sul pont', breve: 'sp', font: 'Bravura', codice: 58912, sotto: false, ordine: 2, simbolo: true }]).ok]);
  vero('definite', r[0] && r[1], r);
  await p.evaluate(() => { base.inserimento.impostaGriglia(false, '1/16'); base.glissando.parte.anticipo(120); base.forza.accendi(true); base.motore.cambia(base.oggetto, 'clefs', 'F'); base.motore.cambia(base.oggetto, 'zoom', '150'); });
  await p.locator('select[aria-label=Sound]').selectOption('piano').catch(() => {}); await w();
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Save settings/ }).click()]);
  await d.saveAs('/tmp/sp/imp.json'); dati = JSON.parse(await readFile('/tmp/sp/imp.json', 'utf8')); console.log(JSON.stringify(dati));
  vero('nel file ci sono teste, tecniche, opzioni e vista', dati.noteheads.length === 1 && dati.playingTechniques.length === 1 && dati.editor.glissandoEarly === 120 && dati.editor.grid.unita === '1/16' && dati.score.clefs === 'F', dati);
  vero('la musica non c’è', !/C5|6000/.test(JSON.stringify(dati)));
});
await prova(async (p, w) => {
  const musica = () => p.evaluate(() => base.musica()[0][0].accordi.map((a) => `${a.durata.join('/')} ${a.note.map((n) => n.cents)}`).join());
  const prima = await musica();
  await p.locator('input[aria-label="Settings file"]').setInputFiles('/tmp/sp/imp.json'); await w(900);
  const ora = await p.evaluate(() => base.impostazioni.leggi());
  vero('caricate tali e quali', JSON.stringify(ora) === JSON.stringify(dati), [ora, dati]);
  vero('la musica non cambia', (await musica()) === prima);
  await writeFile('/tmp/sp/no.json', '{"format":"altro"}');
  await p.locator('input[aria-label="Settings file"]').setInputFiles('/tmp/sp/no.json'); await w();
  vero('un file estraneo non tocca nulla', JSON.stringify(await p.evaluate(() => base.impostazioni.leggi())) === JSON.stringify(dati));
  await p.screenshot({ path: '/tmp/sp/imp.png' });
});
console.log(male ? `${male} NO` : 'tutto ok'); process.exit(male ? 1 : 0);
