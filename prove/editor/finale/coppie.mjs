// Uso: node prove/editor/finale/coppie.mjs [segno]  (DUE=1: anche due segni sulle stesse note)    (serve uscita/web e playwright)
// Ogni segno insieme a ogni azione che muove la musica: il segno sta sulle note delle misure 3 e 4, l'azione tocca altro.
// Dopo, quelle note devono avere le stesse altezze vere, gli stessi slot e gli stessi segni della pagina; poi un solo annulla.
import { pagina } from '../pagina.mjs';
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, m = (x) => `[ [[4 4] [[1/4 72]]] ${x}] `;
const V1 = m(q(6000) + q(6200) + q(6400) + q(6500)) + m(q(6000, '1/2') + q(6200, '1/2')) + m(q(7000) + q(7200) + q(7400) + q(7500)) + m(q(7700) + q(7700) + q(7900) + q(8100)) + m(q(6000, '1/1'));
const V2 = m(q(4800, '1/1')) + m(q(5000, '1/1')) + m(q(5100, '1/2') + q(5200, '1/2')) + m(q(5300, '1/1')) + m(q(4800, '1/1'));
const BRANO = `score [clefs G F] [ ${V1}] [ ${V2}]`, solo = process.argv[2];
const { p, errori, chiudi } = await pagina(BRANO), calma = (n = 120) => p.waitForTimeout(n), ev = (f, a) => p.evaluate(f, a);
await ev(() => { window.scegli = (...l) => { base.scegli(l.map(([misura, indice, voce = 1]) => ({ voce, misura, indice }))); base.riquadro.tela.focus(); }; });
const pop = (t, x) => async () => { const e = await ev(([t, x]) => base.popover.esegui(t, x), [t, x]); if (e) throw Error(String(e)); }, tasto = (t) => () => p.keyboard.press(t), fa = (f) => () => ev(f);
const su = (...l) => (f) => async () => { await ev((l) => scegli(...l), l); await calma(40); await f(); };
const SEGNI = {
  dinamica: su([3, 1])(pop('Shift+D', 'mf')), forcella: su([3, 1], [3, 2], [3, 3])(pop('Shift+D', 'p<f')), 'al niente': su([3, 2])(pop('Shift+D', 'f>o')),
  '8va': su([3, 1], [3, 2], [3, 3], [3, 4])(pop('Shift+C', '8va')), '8va fra due misure': su([3, 3], [3, 4], [4, 1], [4, 2])(pop('Shift+C', '8va')), chiave: su([3, 1])(pop('Shift+C', 'bass')), 'chiave a metà': su([3, 3])(pop('Shift+C', 'alto')),
  'testo libero': su([3, 2])(fa(() => base.scritte.metti('sempre legato'))),
  tremolo: su([3, 1], [3, 2])(pop('Shift+R', '3')), 'tremolo fra due': su([3, 1], [3, 2])(pop('Shift+R', '32')), glissando: su([3, 1], [4, 1])(pop('Shift+O', 'gliss')), trillo: su([3, 2])(pop('Shift+O', 'tr')),
  tecnica: su([3, 1])(pop('Shift+P', 'pizz.')), respiro: su([3, 2])(pop('Shift+H', 'breath')), corona: su([3, 4])(pop('Shift+H', 'fermata')), 'legatura di valore': su([4, 1], [4, 2])(tasto('t')),
  'legatura di portamento': su([3, 1], [3, 2], [3, 3])(tasto('s')), accento: su([3, 1])(fa(async () => (await import('/editor/segni.js')).creaSegni(base).articola('acc'))), terzina: su([3, 3])(pop('Shift+G', '3:2')), forbici: su([3, 1])(tasto('u')), testa: su([3, 1])(fa(async () => (await import('/editor/segni.js')).creaSegni(base).testa('cross'))),
};
const AZIONI = {
  'misura aggiunta prima': [fa(() => base.scorrimento.aggiungiMisure(1, 1)), 1], 'misura 1 tolta': [fa(() => base.scorrimento.togliMisure(1, 1)), -1],
  'metro 2/4 prima': [fa(() => base.cambiaMetro(1, '2/4')), 'metro'], 'metro 5/8 prima': [fa(() => base.cambiaMetro(1, '5/8')), 'metro'], 'metro 3/4 dalla misura 3': [fa(() => base.cambiaMetro(3, '3/4')), 'metro'],
  'chiave prima': [su([2, 1])(pop('Shift+C', 'tenor')), 0], '8vb prima': [su([1, 1], [1, 2])(pop('Shift+C', '8vb')), 0], 'armatura prima': [su([2, 1])(pop('Shift+K', 'D')), 0],
  'nota tolta in inserimento': [async () => { await ev(() => { base.scorrimento.accendi(true); scegli([1, 1]); }); await calma(40); await p.keyboard.press('Backspace'); await calma(); await ev(() => base.scorrimento.accendi(false)); }, 'metro'],
  'gruppo prima': [su([1, 1])(pop('Shift+G', '5:4')), 0], 'tremolo prima': [su([1, 1], [1, 2])(pop('Shift+R', '32')), 0], 'editor spento e acceso': [async () => { await ev(() => base.accendi(false)); await calma(); await ev(() => base.accendi(true)); }, 0],
  'salvato e riletto': [fa(() => cbach.invia('score', base.testo())), 0],
};
// Le note con altezza da La4 in su della voce 1 (le altre stanno sotto): altezza, slot, legature; unite se sono pezzi legati.
const firma = () => ev(() => {
  const out = []; let legata = false;
  for (const mi of base.musica()[0]) for (const a of mi.accordi) { if (a.pausa) { legata = false; continue; } for (const n of a.note) {
    const slot = [...n.slot].filter(([k]) => ![21, 29].includes(Number(k)) || Number(k) === 29 && /inizio|fine/.test(JSON.stringify(n.slot.get(k)))).map(([k, v]) => `${k}:${JSON.stringify(v).replace(/"(inizio|fine)",\s*"?\d+"?/g, '$1')}`);
    const lunga = Math.abs(a.durata[0] / a.durata[1]);
    if (n.cents < 6700 || !window.tutte && /none/.test(JSON.stringify(n.slot.get(23) ?? n.slot.get('23') ?? '')))   // le note nascoste dei glissandi seguono la linea
      { legata = false; continue; }
    if (legata && out.length && out.at(-1).c === n.cents) { out.at(-1).d += lunga; out.at(-1).s.push(...slot); } else out.push({ c: n.cents, d: lunga, s: slot }); legata = n.legata ?? n.legatura;
  } }
  return out.map((x) => `${x.c}(${[...new Set(x.s)].sort().join(' ')})`);
});
const contorno = () => ev(() => ({ coppie: base.tremolo?.coppie?.().length ?? 0, chiavi: base.chiavi.cambi().map((c) => c.chiave).sort().join(), scritte: base.testo().match(/\b(octave-|8va|15ma|8vb)/g)?.length ?? 0 }));
let ok = 0, no = 0, rifiuti = 0;
await ev(() => { const a = base.avvisa; window.avvisi = []; base.avvisa = (t) => { avvisi.push(t); return a(t); }; });
for (const [segno, metti] of Object.entries(SEGNI)) {
  if (solo && segno !== solo) continue; const righe = [];
  for (const [azione, [fai, tipo]] of Object.entries(AZIONI)) {
    const guai = []; errori.length = 0;
    try {
      await ev((t) => { cbach.invia('score', t); base.scorrimento.accendi(false); base.scegli([]); }, BRANO); await calma(150);
      const vuoto = await ev(() => base.testo()); await metti(); await calma(); const t0 = await ev(() => base.testo()); if (t0 === vuoto) guai.push('il segno non si è messo'); const f0 = await firma(), c0 = await contorno();
      await ev(() => base.scegli([])); await ev(() => avvisi.splice(0)); await fai(); await calma(150);
      const f1 = await firma(), c1 = await contorno(), t1 = await ev(() => base.testo());
      const semplice = (l) => { const o = []; for (const x of l) if (o.at(-1) !== x) o.push(x); return o.join(' '); };
      const nudo = (l) => l.map((x) => x.replace(/\(.*/, '')).filter((x, i, a) => x !== a[i - 1]).join(' '), slot = (l) => l.map((x) => /\((.*)\)/.exec(x)[1]).filter(Boolean).join(' ').split(' ').filter((x, i, a) => x && a.indexOf(x) === i).sort().join(' ');
      if (nudo(f0) !== nudo(f1)) guai.push(`altezze ${nudo(f0)} → ${nudo(f1)}`); // Come in Dorico: una nota tolta porta la coppia sulla stanghetta, e il tremolo si toglie.
      const oltre = segno === 'tremolo fra due' && azione === 'nota tolta in inserimento' && !/dtrem|white/.test(slot(f1));
      if (!oltre && slot(f0) !== slot(f1)) guai.push(`slot ${slot(f0)} → ${slot(f1)}`);
      if (tipo !== 'metro' && semplice(f0) !== semplice(f1) && !guai.length) guai.push(`segni su altre note ${semplice(f0)} → ${semplice(f1)}`);
      if (!oltre && c1.coppie < c0.coppie) guai.push(`tremoli fra due ${c0.coppie} → ${c1.coppie}`); if (c0.chiavi.split(',').some((k) => k && !c1.chiavi.split(',').includes(k))) guai.push(`chiavi ${c0.chiavi} → ${c1.chiavi}`);
      const detto = await ev(() => (window.avvisi ?? []).splice(0)); if (t0 === t1 && tipo !== 0 && detto.length) { rifiuti++; righe.push(`    ${segno} + ${azione}: rifiutata, «${detto.at(-1)}»`); continue; }
      if (t0 === t1 && tipo !== 0) guai.push('l’azione non fa nulla');
      if (!/spento|riletto/.test(azione)) { const n = (t) => t.replace(/\[ articulationinfo .*?(?=\[ noteheadinfo)/s, ''); let k = 0; do { await ev(() => base.annulla()); await calma(); } while (++k < 2 && azione === 'x'); if (n(await ev(() => base.testo())) !== n(t0)) guai.push('un annulla non basta'); }
      const e = errori.filter((x) => !/no initial dynamics|velocity assignment/.test(x)); if (e.length) guai.push(`errore: ${e[0].slice(0, 120)}`);
    } catch (e) { guai.push(`eccezione: ${String(e.message ?? e).split('\n')[0].slice(0, 160)}`); }
    if (guai.length) { no++; righe.push(`NO  ${segno} + ${azione}: ${guai.join('; ')}`); } else ok++;
  }
  for (const r of righe) console.log(r);
}
// Due segni sulle stesse note: il secondo non toglie il primo e il suo annulla riporta esattamente al primo.
// Attesi: una dinamica prende il posto di un’altra; le note nascoste dai glissandi tengono i loro segni; le forbici cambiano la testa bianca del tremolo.
const ATTESI = /^(dinamica e poi forcella|forcella e poi dinamica|tremolo fra due e poi forbici)$/;
if (process.env.DUE) await ev(() => { window.tutte = true; });
if (process.env.DUE) for (const [a, mettiA] of Object.entries(SEGNI)) for (const [b, mettiB] of Object.entries(SEGNI)) {
  if (a === b || (solo && a !== solo)) continue; const guai = []; errori.length = 0;
  try {
    await ev((t) => { cbach.invia('score', t); base.scegli([]); }, BRANO); await calma(120); await mettiA(); await calma(100);
    const t0 = await ev(() => base.testo()), f0 = await firma(), c0 = await contorno(); await ev(() => avvisi.splice(0)); await mettiB(); await calma(120);
    const t1 = await ev(() => base.testo()), f1 = await firma(), c1 = await contorno(), detto = await ev(() => avvisi.splice(0));
    if (t0 === t1) { if (detto.length) { rifiuti++; console.log(`    ${a} e poi ${b}: rifiutata, «${detto.at(-1)}»`); } else { no++; console.log(`NO  ${a} e poi ${b}: il secondo non fa nulla`); } continue; }
    const pezzi = (l) => l.flatMap((x) => (/\((.*)\)/.exec(x)[1].match(/\d+:(?:(?! \d+:).)*/g) ?? [])), tolti = pezzi(f0).filter((x) => !pezzi(f1).includes(x) && !pezzi(f1).some((y) => y.split(':')[0] === x.split(':')[0] && [...x.matchAll(/"([^"]+)"/g)].every((z) => y.includes(z[1]))));
    if (tolti.length && !ATTESI.test(`${a} e poi ${b}`)) guai.push(`spariscono ${tolti.join(' ')}`); if (c1.coppie < c0.coppie) guai.push('sparisce il tremolo fra due'); if (c0.chiavi && !c1.chiavi.includes(c0.chiavi)) guai.push(`chiavi ${c0.chiavi} → ${c1.chiavi}`);
    const n = (t) => t.replace(/\[ articulationinfo .*?(?=\[ noteheadinfo)/s, ''); await ev(() => base.annulla()); await calma(100); if (n(await ev(() => base.testo())) !== n(t0)) guai.push('un annulla non riporta al primo');
    const e = errori.filter((x) => !/no initial dynamics|velocity assignment/.test(x)); if (e.length) guai.push(`errore: ${e[0].slice(0, 120)}`);
  } catch (e) { guai.push(`eccezione: ${String(e.message ?? e).split('\n')[0].slice(0, 160)}`); }
  if (guai.length) { no++; console.log(`NO  ${a} e poi ${b}: ${guai.join('; ')}`); } else ok++;
}
console.log(`${ok} ok, ${no} no, ${rifiuti} rifiutate con un avviso`); await chiudi(); process.exit(no ? 1 : 0);
