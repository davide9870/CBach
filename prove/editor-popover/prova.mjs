// prova.mjs — il popover nella pagina vera, con la base dell'editor.
//   APP=/percorso/skill/cbach/app node prove/editor-popover/prova.mjs     (IMMAGINI=cartella, facoltativa)
import { pagina } from '../editor/pagina.mjs';

const BRANO = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [6700 100 0 [slots [22 acc]]]] [1/4 [6700 100]] [1/4 [6700 100]] [-1/4] ] [ [[4 4]] [1/1 [6700 100]] ] ]';
const { p, errori, chiudi } = await pagina(BRANO, { opzioni: { viewport: { width: 1100, height: 420 } } });
const foto = async (nome) => { if (process.env.IMMAGINI) await p.screenshot({ path: `${process.env.IMMAGINI}/${nome}.png` }); };
const corpo = () => p.evaluate(() => base.testo());
const attributo = (a) => p.evaluate((a) => String(base.motore.leggi(base.oggetto, a)), a);
const campi = () => p.locator('.cbach-popover').count();
let fallite = 0; const attendi = (cond, nome) => { console.log(cond ? 'ok ' : 'NO ', nome); if (!cond) fallite++; };
const annulla = async () => { await p.evaluate(() => base.annulla()); await p.waitForTimeout(150); };
// Mette il cursore, apre il campo, scrive e conferma; dice il testo dell'errore rimasto a schermo.
async function scrivi(tasto, testo, punto = [1, 1, [0, 1]]) {
  await p.evaluate(([voce, misura, posizione]) => { base.motore.invia(base.oggetto, 0, 'unsel all'); base.mettiPunto({ voce, misura, posizione }); base.riquadro.tela.focus(); }, punto);
  await p.keyboard.press(tasto); await p.keyboard.type(testo); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  if (!(await campi())) return '';
  const errore = await p.locator('.cbach-popover [role=alert]').textContent();
  await foto('errore'); await p.keyboard.press('Escape'); return errore;
}
// Ogni voce: fa ciò che deve, e un solo annulla riporta il brano com'era.
async function voce(nome, tasto, testo, verifica, punto) {
  const prima = await corpo(), errore = await scrivi(tasto, testo, punto), dopo = await corpo();
  attendi(!errore && verifica(dopo), `${nome}${errore ? ` (${errore})` : ''}`);
  if (dopo !== prima) { await annulla(); attendi(await corpo() === prima, `${nome}: un solo annulla`); }
}
const inizio = await corpo();
const scorre = await p.evaluate(() => base.offerto('cambiaMetro'));
const conChiavi = await p.evaluate(() => base.offerto('cambiaChiave'));
const conArmature = await p.evaluate(() => base.offerto('cambiaArmatura'));
const conSegni = await p.evaluate(() => import('/editor/segni.js').then(() => true, () => false));
if (scorre) await voce('metro 3/4: la musica scorre', 'Shift+M', '3/4', (t) => /\[ ?3 4 ?\]/.test(t));
else attendi(/not fit/.test(await scrivi('Shift+M', '3/4')) && await corpo() === inizio, 'metro che taglierebbe note: avvisa, nulla cambia');
attendi((await scrivi('Shift+M', '7/9')) !== '' && await corpo() === inizio, 'testo sbagliato: errore, nulla cambia');
await voce('metro 5/4', 'Shift+M', '5/4', (t) => /\[ ?5 4 ?\]/.test(t));
await voce('tempo q=72', 'Shift+T', 'q=72', (t) => /\[ ?1\/4 72\b/.test(t));
await voce('dinamiche mf<f', 'Shift+D', 'mf<f', (t) => /auto mf </.test(t) && /auto f =/.test(t));
// Come in Dorico: con note scelte il segno d'arrivo sta sulla nota dopo l'ultima scelta.
const forcella = async (testo, scelte) => {
  const prima = await corpo();
  await p.evaluate((l) => { base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))); base.riquadro.tela.focus(); }, scelte);
  await p.keyboard.press('Shift+D'); await p.keyboard.type(testo); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  const segni = await p.evaluate(() => base.musica()[0].flatMap((m) => m.accordi.map((a) => (a.slot.get(20)?.flat(3).slice(1).filter((x) => x !== '=').join('') ?? ''))));
  if (await corpo() !== prima) await annulla();
  return JSON.stringify(segni);
};
for (const [nome, testo, scelte, atteso] of [
  ['p<f su due note scelte: f sulla terza', 'p<f', [[1, 1], [1, 2]], ['p<', '', 'f', '', '']],
  ['p<f fino a fine battuta: f sulla battuta dopo', 'p<f', [[1, 2], [1, 3]], ['', 'p<', '', '', 'f']],
  ['p<f sull’ultima nota del brano: f resta lì', 'p<f', [[1, 3], [2, 1]], ['', '', 'p<', '', 'f']],
]) { const avuto = await forcella(testo, scelte); attendi(avuto === JSON.stringify(atteso), `${nome}${avuto === JSON.stringify(atteso) ? '' : ` ${avuto}`}`); }
// Il cerchio del niente chiude la forcella sull'ultima nota scelta: la nota dopo resta libera.
{
  const prima = await corpo();
  const slot = () => p.evaluate(() => JSON.stringify(base.musica()[0].flatMap((m) => m.accordi.map((a) => (a.slot.get(20) ?? []).map((s) => s.filter((x) => x !== '=').join(' ')).join(' / ')))));
  const scegli = (l) => p.evaluate((l) => { base.scegli(l.map(([misura, indice]) => ({ voce: 1, misura, indice }))); base.riquadro.tela.focus(); }, l);
  const dinamica = async (t) => { await p.keyboard.press('Shift+D'); await p.keyboard.type(t); await p.keyboard.press('Enter'); await p.waitForTimeout(200); };
  await scegli([[1, 1], [1, 2]]); await dinamica('mf>o'); await scegli([[1, 3]]); await dinamica('p');
  const avuto = await slot(), atteso = JSON.stringify(['auto mf >', '1. o', 'auto p', '', '']);
  attendi(avuto === atteso, `mf>o e poi p sulla nota dopo${avuto === atteso ? '' : ` ${avuto}`}`);
  await foto('niente');
  // Trascinare «p» sotto la nota seguente (una pausa non conta: la battuta dopo).
  await p.evaluate(() => base.scegli([]));
  const punti = await p.evaluate(() => { const r = base.riquadro.tela.getBoundingClientRect(), q = (misura, posizione) => base.posto({ voce: 1, misura, posizione }), a = q(1, [1, 2]), b = q(2, [0, 1]), sp = (a.y1 - a.y0) / 4; return { da: [r.x + a.x, r.y + a.y1 + 3.5 * sp], a: [r.x + b.x, r.y + a.y1 + 3.5 * sp] }; });
  const prePresa = await corpo();
  await p.mouse.move(...punti.da); await p.mouse.down(); await p.mouse.move(...punti.a, { steps: 6 }); await foto('trascina'); await p.mouse.up(); await p.waitForTimeout(250);
  const mosso = await slot(), dopoMosso = JSON.stringify(['auto mf >', '1. o', '', '', 'auto p']);
  attendi(mosso === dopoMosso, `trascinare «p» sotto un’altra nota${mosso === dopoMosso ? '' : ` ${mosso}`}`);
  await annulla(); attendi(await corpo() === prePresa, 'trascinamento: un solo annulla');
  await annulla(); await annulla(); attendi(await corpo() === prima, 'niente: annullato');
  // Le velocity seguono le dinamiche (funzione di bach), nello stesso annulla.
  const vel = () => p.evaluate(() => base.musica()[0].flatMap((m) => m.accordi).filter((a) => !a.pausa).map((a) => Math.round(a.note[0].velocita)).join(' '));
  const all_inizio = await vel();
  await scegli([[1, 1]]); await dinamica('pp'); await scegli([[1, 3]]); await dinamica('ff');
  attendi(await vel() === '39 39 103 103', `velocity dopo pp e ff: ${await vel()}`);
  await annulla(); await annulla(); attendi(await vel() === all_inizio && await corpo() === prima, 'velocity: annullate con la dinamica');
  await scegli([[1, 1]]); await dinamica('pp'); await scegli([[1, 1]]); await dinamica('none');
  attendi(await vel() === all_inizio, `tolta la dinamica, velocity di prima: ${await vel()}`);
  await annulla(); await annulla();
  // Crescendi dal niente in ordine inverso: nessun segno d'arrivo si perde.
  await scegli([[1, 2]]); await dinamica('o<mf'); await scegli([[1, 1]]); await dinamica('o<p');
  const catena = await slot(), voluta = JSON.stringify(['auto o < / 1. p', 'auto o <', 'auto mf', '', '']);
  attendi(catena === voluta, `o<p e o<mf in ordine inverso${catena === voluta ? '' : ` ${catena}`}`);
  attendi(await vel() === '27 27 81 81', `le note che partono da «o» si sentono piano: ${await vel()}`);
  await annulla(); await annulla(); attendi(await corpo() === prima, 'catena dal niente: annullata');
}
await voce('trillo, con l’accento che resta', 'Shift+O', 'tr', (t) => /22 acc tr/.test(t));
await voce('corona sulla pausa', 'Shift+H', 'fermata', (t) => /22 ferm/.test(t), [1, 1, [3, 4]]);
if (conSegni) {
  // Le definizioni («articulationinfo») restano nel brano anche dopo l'annulla: si controlla il segno.
  const errore = await scrivi('Shift+H', 'breath', [1, 1, [1, 4]]);
  attendi(!errore && /22 breath/.test(await corpo()), `respiro ${errore}`);
  await annulla(); attendi(!/22 breath/.test(await corpo()), 'respiro: un solo annulla toglie il segno');
  await voce('cesura', 'Shift+H', 'caesura', (t) => /22 caesura/.test(t), [1, 1, [1, 2]]);
} else console.log('-- respiro e cesura: segni.js (parte C) non c’è, non provati');
await voce('tecnica', 'Shift+P', 'sul pont.', (t) => /24 "sul pont\."/.test(t), [1, 1, [1, 4]]);
await voce('due battute in più', 'Shift+B', '2', (t) => t !== inizio);
await voce('una battuta in meno', 'Shift+B', '-1', (t) => t !== inizio, [1, 2, [0, 1]]);
await voce('doppia stanghetta', 'Shift+B', 'double', (t) => /barline t/.test(t), [1, 2, [0, 1]]);
for (const [nome, tasto, testo, a, atteso] of [['chiave', 'Shift+C', 'alto', 'clefs', 'Alto'], ['chiave all’ottava', 'Shift+C', 'G8vb', 'clefs', 'G8vb'], ['armatura', 'Shift+K', 'D', 'keys', 'DM']]) {
  const prima = await attributo(a), errore = await scrivi(tasto, testo);
  attendi(!errore && await attributo(a) === atteso, `${nome}${errore ? ` (${errore})` : ''}`);
  if (!errore) { await annulla(); attendi(await attributo(a) === prima, `${nome}: un solo annulla`); }
}
if (conArmature) {
  await voce('armatura da battuta 2', 'Shift+K', 'Bb', (t) => t !== inizio, [1, 2, [0, 1]]);
  const prima = await corpo(), errore = await scrivi('Shift+K', 'none', [1, 1, [0, 1]]);
  attendi(errore !== '' && await corpo() === prima, `armatura iniziale non si toglie: ${errore}`);
} else console.log('-- armatura dal punto: armature.js (parte H) non c’è, non provata');
await voce('testo di tempo', 'Shift+T', 'poco rit.', (t) => /tempotext "poco rit\."/.test(t), [1, 1, [1, 2]]);
if (conChiavi) {
  await voce('chiave dal punto scelto', 'Shift+C', 'bass', (t) => /chiave-F|clef-F/.test(t), [1, 2, [0, 1]]);
} else console.log('-- chiave dal punto: chiavi.js (parte E) non c’è, non provata');
await p.evaluate(() => { base.motore.invia(base.oggetto, 0, 'addmarker [2 0] mio'); });
await scrivi('Shift+T', 'Lento'); await scrivi('Shift+D', 'p'); await scrivi('Shift+O', 'turn', [1, 1, [1, 4]]); await scrivi('Shift+P', 'pizz.', [1, 1, [1, 2]]);
await foto('dopo');
// Gruppo irregolare: serve una nota scelta, la sua figura è l'unità (parte B).
if (await p.evaluate(() => base.offerto('gruppo'))) {
  const prima = await corpo();
  await p.evaluate(() => { base.scegli([{ voce: 1, misura: 1, indice: 1 }]); base.riquadro.tela.focus(); });
  await p.keyboard.press('Shift+G'); await p.keyboard.type('3'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  attendi(await campi() === 0 && /1\/6\b/.test(await corpo()), 'gruppo 3:2 sulla nota scelta');
  await annulla(); attendi(await corpo() === prima, 'gruppo: un solo annulla');
} else console.log('-- gruppi: inserimento.js (parte B) non c’è, non provati');
attendi(await p.evaluate(async () => (await import('/editor/popover.js')).altriMarker(base.motore.chiedi(base.oggetto, 'dump markers')[0][1]).map((m) => m.testo).join()) === 'mio', 'il marker della persona si ridisegna, quelli dell’editor no');
await p.evaluate(() => base.accendi(false));
await p.keyboard.press('Shift+M');
attendi(await campi() === 0, 'editor spento: il tasto non apre nulla');
// Avvisi di bach su note senza dinamica di partenza o sotto una forcella senza segni: non sono errori.
const veri = errori.filter((e) => !/no initial dynamics|velocity assignment for dynamic mark/.test(e));
attendi(!veri.length, `nessun errore nella pagina ${veri.join(' | ')}`);
await chiudi(); process.exit(fallite ? 1 : 0);
