// Uso: node prove/prototipo/giro.mjs     (dopo compila/web.sh; serve playwright)
// Serve una lingua di sistema UTF-8 (LC_ALL=C.UTF-8), o i nomi di file con accenti falliscono.
// Il giro completo nella pagina vera, in Chromium: apri un llll di Max, modificalo,
// ascoltalo, esportalo e riaprilo. I file si passano dai pulsanti, come farebbe una persona.
// I roll e gli score veri delle patch di bach li prova patch.mjs.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apri } from '../ascolto/banco.mjs';
const qui = new URL('../..', import.meta.url).pathname, KIT = join(qui, 'kit-max/risultati');
const banco = await apri(join(qui, 'uscita/web')), { p } = banco;
let riuscite = 0, fallite = 0;
const vero = (si, perche) => { if (!si) throw new Error(perche); };
async function prova(nome, f) {
  try { await f(); riuscite++; console.log(`ok      ${nome}`); }
  catch (e) { fallite++; console.log(`FALLITA ${nome}\n        ${e.message.slice(0, 900)}`); }
}
function diverso(a, b) {   // dove due file cominciano a essere diversi
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return `lunghezze ${a.length} e ${b.length}, dal byte ${i}:\n        ${a.subarray(Math.max(0, i - 60), i + 60)}\n        ---\n        ${b.subarray(Math.max(0, i - 60), i + 60)}`;
}
const uguale = (a, b, che) => vero(Buffer.compare(a, b) === 0, `${che}: ${diverso(a, b)}`);

const sezione = (t) => p.locator('section', { has: p.locator(`#${t}`) });
const stato = (t) => sezione(t).locator('.doc-stato').textContent();
const attendi = () => p.waitForTimeout(50);
async function apriFile(t, file) {   // file: percorso, oppure { name, buffer }
  await sezione(t).locator('.doc-stato').evaluate((e) => { e.textContent = ''; });
  await sezione(t).locator('input[type=file]').setInputFiles(typeof file === 'string' ? file : { mimeType: 'text/plain', ...file });
  await p.waitForFunction((t) => document.getElementById(t).closest('section').querySelector('.doc-stato').textContent, t, { timeout: 60000 });
  return stato(t);
}
async function esporta(t, etichetta) {
  const [d] = await Promise.all([p.waitForEvent('download'), sezione(t).getByLabel(`Export ${t}`).selectOption({ label: etichetta })]);
  return { nome: d.suggestedFilename(), byte: readFileSync(await d.path()) };
}
const TXT = 'Text for Max (.txt)', LLLL = 'bach file (.llll)';
const contenuto = (t) => p.evaluate(async (t) => (await import('./llll.js')).testoLlll(motore, riquadri[t].oggetto), t);
const invia = (t, m) => p.evaluate(([t, m]) => { motore.invia(riquadri[t].oggetto, 0, m); motore.avanza(0); }, [t, m]);
// Travature: bach le ricalcola a ogni modifica e «undo» non le riporta (vedi il Filo 1 nel diario).
const senzaTravature = (s) => s.replace(/\[ leveltype \d+ \] /g, '');

async function testa(t) {   // posizione nella pagina della prima nota: [x [..] [y] ..] nel roll, [x fine [y] ..] nello score
  await p.locator(`#${t}`).scrollIntoViewIfNeeded();
  const q = await p.locator(`#${t} canvas[role=application]`).boundingBox(), r = await p.evaluate((t) => { const o = riquadri[t].oggetto; motore.disegna(o); return motore.chiedi(o, 'dumpnotepixelpos').map(([, s]) => s).find((s) => s.startsWith('notepixelpos')); }, t);
  const [, x, y] = (t === 'roll' ? /([\d.]+) \[[^\]]*\] \[ ([\d.]+)/ : /([\d.]+) [\d.]+ \[ ([\d.]+)/).exec(r); return [q.x + Number(x), q.y + Number(y)];
}
const esempi = readdirSync(KIT).filter((f) => f.endsWith('.txt') && /^(roll|score)-/.test(f)).map((f) => f.slice(0, -4));
vero(esempi.length === 8, 'mancano gli esempi del kit');
await prova('ottavi di tono in un oggetto nuovo, a semitoni: si passa a quarti, le alterazioni scritte restano', async () => {
  vero(await p.evaluate(() => motore.leggi(riquadri.roll.oggetto, 'tonedivision')) === '2', 'non parte da semitoni');
  const s = await apriFile('roll', join(KIT, 'roll-2-quarti-e-ottavi.txt')); vero(s === 'Opened.', s);
  vero(await p.evaluate(() => motore.leggi(riquadri.roll.oggetto, 'tonedivision')) === '4', 'non passa a quarti');
  uguale(readFileSync(join(KIT, 'roll-2-quarti-e-ottavi.txt')), (await esporta('roll', TXT)).byte, '.txt');
  await p.evaluate(() => motore.cambia(riquadri.roll.oggetto, 'tonedivision', '2'));
});
for (const n of esempi) {
  const t = n.split('-')[0];
  for (const e of ['txt', 'llll']) await prova(`${n}.${e}: aperto ed esportato, identico al file di Max`, async () => {
    const s = await apriFile(t, join(KIT, `${n}.${e}`));
    vero(s === 'Opened.', s);
    const a = await esporta(t, TXT), b = await esporta(t, LLLL);
    vero(a.nome === `${n}.txt` && b.nome === `${n}.llll`, `${a.nome}, ${b.nome}`);
    uguale(readFileSync(join(KIT, `${n}.txt`)), a.byte, '.txt'); uguale(readFileSync(join(KIT, `${n}.llll`)), b.byte, '.llll');
  });
  await prova(`${n}: ascoltato per intero, il contenuto non cambia`, async () => {
    const prima = await contenuto(t);
    await p.evaluate((t) => { window.sentite = 0; const v = ascolto.suoni.suona; ascolto.suoni.suona = function (...a) { sentite++; return v.apply(this, a); }; window.rimetti = () => { ascolto.suoni.suona = v; }; }, t);
    await sezione(t).getByRole('button', { name: 'Play', exact: true }).click();
    await p.waitForFunction((t) => sentite > 0 && !ascolto.staSuonando(riquadri[t].oggetto), t, { timeout: 90000 });
    const sentite = await p.evaluate(() => { rimetti(); return window.sentite; }); vero(sentite > 1, `note sentite: ${sentite}`);
    const dopo = await contenuto(t); vero(prima === dopo, diverso(Buffer.from(prima), Buffer.from(dopo)));
    uguale(readFileSync(join(KIT, `${n}.txt`)), (await esporta(t, TXT)).byte, '.txt dopo l\'ascolto');
  });
}
for (const t of ['roll', 'score']) {
  const n = esempi.filter((e) => e.startsWith(t)).at(t === 'roll' ? 2 : 1), originale = readFileSync(join(KIT, `${n}.txt`));
  await prova(`${t}: nota spostata con la tastiera, ascoltata, esportata e riaperta`, async () => {
    await apriFile(t, join(KIT, `${n}.txt`)); const prima = await contenuto(t);
    await invia(t, 'domain 0 6000');   // la vista resta dove l'ha lasciata l'ascolto precedente: la prima nota può essere fuori
    await p.mouse.click(...await testa(t)); await p.keyboard.press('ArrowUp'); await attendi();
    const mosso = await contenuto(t); vero(mosso !== prima, 'il tasto non cambia nulla');
    await sezione(t).getByRole('button', { name: 'Play', exact: true }).click(); await p.waitForTimeout(700); await sezione(t).getByRole('button', { name: 'Stop', exact: true }).click(); await attendi();
    vero(await contenuto(t) === mosso, 'l\'ascolto cambia il contenuto');
    for (const [f, nome] of [[TXT, 'mio.txt'], [LLLL, 'mio.llll']]) {
      const { byte } = await esporta(t, f); await invia(t, 'clear'); vero(await contenuto(t) !== mosso, 'clear non svuota');
      const s = await apriFile(t, { name: nome, buffer: byte }); vero(s === 'Opened.', s);
      const riaperto = await contenuto(t); vero(riaperto === mosso, `${nome}: ${diverso(Buffer.from(mosso), Buffer.from(riaperto))}`);
      uguale(byte, (await esporta(t, f)).byte, `${nome} riesportato`);
    }
  });
  await prova(`${t}: Copy llll, incollato nella riga dei messaggi, ridà tutto`, async () => {
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await apriFile(t, join(KIT, `${n}.txt`)); await sezione(t).getByRole('button', { name: 'Copy llll' }).click(); await attendi();
    vero(await stato(t) === 'llll copied.', await stato(t));
    await invia(t, 'clear'); await p.evaluate((t) => fianco.mostra(t, 'console'), t); await p.getByLabel(`Message to ${t}`).focus(); await p.keyboard.press('Control+v'); await p.keyboard.press('Enter'); await attendi();
    uguale(originale, (await esporta(t, TXT)).byte, 'incollato');
  });
  await prova(`${t}: l'apertura si annulla con undo`, async () => {
    await apriFile(t, join(KIT, `${n}.txt`)); const prima = await contenuto(t), altro = esempi.find((e) => e.startsWith(t));
    await apriFile(t, join(KIT, `${altro}.txt`)); vero(await contenuto(t) !== prima, 'stesso contenuto');
    await invia(t, 'undo'); const dopo = await contenuto(t);
    vero(senzaTravature(dopo) === senzaTravature(prima), diverso(Buffer.from(prima), Buffer.from(dopo)));
  });
  await prova(`${t}: file trascinato sulla notazione`, async () => {
    await invia(t, 'clear');
    await p.locator(`#${t} canvas[role=application]`).evaluate((e, [testo, nome]) => { const d = new DataTransfer(); d.items.add(new File([testo], nome)); for (const k of ['dragover', 'drop']) e.dispatchEvent(new DragEvent(k, { dataTransfer: d, bubbles: true, cancelable: true })); }, [originale.toString(), `${n}.txt`]);
    await p.waitForTimeout(300); uguale(originale, (await esporta(t, TXT)).byte, 'trascinato');
  });
  const s = originale.toString(), altro = t === 'roll' ? 'score' : 'roll';
  const SBAGLIATI = { 'file tagliato a metà': s.slice(0, s.length / 2), 'parentesi in più': `${s} ]`, 'testo qualsiasi': 'ciao come va', vuoto: '', numeri: '1 2 3', JSON: '{ "a": 1 }', XML: '<?xml version="1.0"?><a/>', [`${altro} nel ${t}`]: readFileSync(join(KIT, `${esempi.find((e) => e.startsWith(altro))}.txt`)) };
  if (t === 'score') SBAGLIATI['senza la parola «score»'] = '[ [ 0. [ 6000. 500. 100 ] ] ]';
  for (const [che, buffer] of Object.entries(SBAGLIATI)) await prova(`${t}, ${che}: rifiutato con una spiegazione, il contenuto resta`, async () => {
    await apriFile(t, join(KIT, `${n}.txt`)); const m = await apriFile(t, { name: 'x.txt', buffer: Buffer.from(buffer) });
    vero(m.startsWith('x.txt not opened. This file '), m); uguale(originale, (await esporta(t, TXT)).byte, 'contenuto');
  });
  await prova(`${t}: testi con accenti, virgolette e simboli`, async () => {
    for (const testo of ['a\\\\b c', 'perché \\"sì\\" — ♯ 日本 100% [a] ; , $1 a\\\\b']) {
      const nota = `[ slots [ 7 "${testo}" ] ]`;
      await apriFile(t, { name: 'è.txt', buffer: Buffer.from(t === 'roll' ? `roll [ [ 0. [ 6000. 500. 100 ${nota} ] ] ]` : `score [ [ [ [ 4 4 ] ] [ 1 [ 6000. 100 0 ${nota} ] ] ] ]`) });
      const prima = await contenuto(t); vero(/perché.*日本.*a|a.*b c/.test(prima), prima.slice(-200));
      const { nome, byte } = await esporta(t, TXT); vero(nome === 'è.txt', nome); await invia(t, 'clear'); await apriFile(t, { name: nome, buffer: byte });
      const dopo = await contenuto(t); vero(prima === dopo, diverso(Buffer.from(prima), Buffer.from(dopo)));
      await apriFile(t, { name: 'x.txt', buffer: Buffer.from(prima) }); vero(await contenuto(t) === prima, 'dal testo di Copy llll cambia');
    }
  });
}
await prova('negli artifact: .txt così com\'è, .llll in uno zip leggibile, rifiuto e assenza spiegati', async () => {
  await apriFile('score', join(KIT, 'score-1-metri.txt'));
  const con = async (etichetta, come) => {
    await p.evaluate((come) => { window.salvati = []; window.claude = { use: async () => come === 'assente' ? null : { save: async ({ filename, data }) => { if (come) throw Object.assign(new Error('no'), { code: come }); salvati.push([filename, [...data]]); return { status: 'saved' }; } } }; }, come);
    await sezione('score').getByLabel('Export score').selectOption({ label: etichetta }); await p.waitForTimeout(200);
    const r = [await stato('score'), await p.evaluate(() => salvati)]; await p.evaluate(() => { delete window.claude; }); return r;
  };
  let [s, [[nome, byte]]] = await con(TXT); vero(s === 'score-1-metri.txt exported.' && nome === 'score-1-metri.txt', s); uguale(readFileSync(join(KIT, 'score-1-metri.txt')), Buffer.from(byte), '.txt');
  [s, [[nome, byte]]] = await con(LLLL); vero(nome === 'score-1-metri.llll.zip', nome);
  const f = join(tmpdir(), 'prototipo.zip'); writeFileSync(f, Buffer.from(byte));
  execFileSync('python3', ['-I', '-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None and z.read("score-1-metri.llll")==open(sys.argv[2],"rb").read()', f, join(KIT, 'score-1-metri.llll')]);
  vero((await con(TXT, 'declined'))[0] === '', 'dopo un rifiuto resta un messaggio'); s = (await con(TXT, 'assente'))[0]; vero(s.includes('Use Copy llll'), s);
});
await prova('nessun errore nella pagina', async () => { const e = banco.console.filter((x) => x.startsWith('ERRORE')); vero(!e.length, e.join('\n')); });
mkdirSync(join(qui, 'uscita/immagini'), { recursive: true });
await apriFile('roll', join(KIT, 'roll-3-slot-glissandi-curve.txt')); await apriFile('score', join(KIT, 'score-2-gruppi-e-travature.txt'));
await p.setViewportSize({ width: 1360, height: 1450 }); await attendi(); await p.screenshot({ path: join(qui, 'uscita/immagini/prototipo.png') });
console.log(`${riuscite} prove riuscite, ${fallite} fallite`);
await banco.chiudi(); process.exit(fallite ? 1 : 0);
