// simboli.mjs — parole con la dinamica, linea di durata, pedale, arpeggio, numeri di prova, testo cantato,
// teste pronte e glissando ondulato: scritti nei dati di bach e presenti nel MusicXML.
import { pagina } from '../pagina.mjs';
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const n = (c) => `[1/4 [${c} 100]] `, m = (l) => `[ [[4 4]] ${l} ]`;
const { p, errori, chiudi } = await pagina(`score [ ${m(n(6500) + n(6700) + n(6900) + n(7200))} ${m(n(6500) + n(6700) + n(6900) + n(7100))} ]`);
const w = () => p.waitForTimeout(700);
const fai = async (l, codice) => { const r = await p.evaluate(`(async () => { base.scegli(${JSON.stringify(l.map(([mm, i]) => ({ voce: 1, misura: mm, indice: i })))}); const r = await ${codice}; return r && r.ok === false ? r.errore : ''; })()`); ok(!r, codice, r); await w(); };
await w();
await fai([[1, 1], [1, 4]], 'base.simboli.pedale()'); await fai([[1, 3]], 'base.simboli.cambio()'); await fai([[1, 2]], 'base.simboli.arpeggio()'); await fai([[2, 1]], 'base.simboli.prova()');
await fai([[1, 1]], "base.popover.esegui('Shift+D', 'sempre p sub.')"); await fai([[2, 1]], "base.popover.esegui('Shift+P', 'sul pont.')"); await fai([[2, 1], [2, 2]], 'base.simboli.durata()');
await fai([[1, 1]], "base.popover.esegui('Shift+L', 'Al-le-lu-ia')");
await fai([[1, 1]], "import('/editor/segni.js').then((e) => e.segniDi(base).testa('ornate x'))"); await fai([[1, 2]], "import('/editor/segni.js').then((e) => e.segniDi(base).testa('old diamond'))");
await fai([[2, 3], [2, 4]], 'base.glissando()'); await fai([[2, 3]], 'base.glissando.parte.ondula()');
const slot = await p.evaluate(() => JSON.stringify(base.musica()[0].flatMap((q) => q.accordi).map((a) => [...a.slot].map(([k, v]) => `${k}:${v.flat(3).join(' ')}`))));
for (const [t, re] of [['testo cantato', /21:Al-.*21:le-.*21:lu-.*21:ia/], ['parole prima e dopo', /before sempre.*after sub\./], ['glissando ondulato', /gliss wavy/], ['teste pronte', /ornate x.*old diamond/]]) ok(re.test(slot), t, slot);
const xml = await p.evaluate(() => new TextDecoder().decode(base.chiavi.musicxml()));
for (const [t, re] of [['pedale', /pedal type="start"[\s\S]*pedal type="change"[\s\S]*pedal type="stop"/], ['linea di durata', /dashes type="start"[\s\S]*dashes type="stop"/], ['arpeggio', /<arpeggiate/], ['numero di prova', /<rehearsal[^>]*>A</], ['parole', />sempre<[\s\S]*>sub\.</], ['testo cantato', /<text>ia</], ['glissando ondulato', /glissando type="start" line-type="wavy"/], ['teste', /noteheadXOrnate[\s\S]*noteheadDiamondBlackOld/]]) ok(re.test(xml), `MusicXML: ${t}`);
ok(!errori.length, 'nessun errore', errori.join(' '));
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
