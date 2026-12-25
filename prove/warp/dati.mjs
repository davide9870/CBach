// Prova il warp sui dati, con bach in WebAssembly dentro Chromium. Si lancia con prove/warp.sh.
// I valori attesi si calcolano qui con una mappa scritta in un altro modo, non con script/warp.js.
import { apri } from '../ascolto/banco.mjs';
import { leggi, numero } from '../../script/llll.js';
import { controlla, leggiStato, mostrato, originale, scriviStato } from '../../script/warp.js';

let riuscite = 0, fallite = 0;
const prova = (nome, ok, d) => { ok ? riuscite++ : fallite++; console.log(`${ok ? 'ok     ' : 'FALLITA'} ${nome}`); if (!ok && d !== undefined) console.log('        ' + JSON.stringify(d).slice(0, 700)); };
const vicini = (a, b, e = 2e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= e);

// ---- La mappa da sola
const punti = (mappa) => [[0, 0], ...mappa, [mappa.at(-1)[0] + 1e6, mappa.at(-1)[1] + 1e6]];
const atteso = (mappa, t) => { if (!mappa.length || t <= 0) return t; const p = punti(mappa), i = p.findIndex((q) => q[0] >= t), [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
{
  let male = 0, storti = 0, s = 7; const caso = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 2000; n++) {
    let o = 0, m = 0; const mappa = Array.from({ length: 1 + Math.floor(caso() * 6) }, () => [o += 1 + caso() * 3000, m += 1 + caso() * 3000]);
    let prima = -1;
    for (const t of Array.from({ length: 20 }, () => caso() * 20000).sort((a, b) => a - b)) {
      const y = mostrato(mappa, t); if (Math.abs(y - atteso(mappa, t)) > 1e-7 || Math.abs(originale(mappa, y) - t) > 1e-7) male++; if (y <= prima) storti++; prima = y;
    }
  }
  prova('mappa: 40.000 tempi a caso, andata come atteso e ritorno esatto', !male, male); prova('mappa: sempre crescente', !storti, storti);
  const rifiuta = (m) => { try { controlla(m); return false; } catch { return true; } };
  prova('mappa: rifiutati i marker che si scavalcano, uguali o non numerici', rifiuta([[1, 5], [2, 4]]) && rifiuta([[5, 1], [5, 2]]) && rifiuta([[0, 0]]) && rifiuta([[NaN, 1]]));
  const st = { mappa: [[2200, 2400.5, 'warp 1'], [5600, 5200, 'a "b" \\ [c] ♯, `d'], [6000, 6000, '']], scelte: { 1: false, 4: true } };
  prova('mappa: scritta come llll e riletta', JSON.stringify(leggiStato(scriviStato(st))) === JSON.stringify(st), scriviStato(st));
}

// ---- Con bach
const b = await apri('uscita/web'), { p } = b;
await p.evaluate(async () => { const { Warp } = await import('./script/warp.js'); window.Warp = Warp; window.o = riquadri.roll.oggetto; window.w = new Warp(motore, o);
  window.di = (m) => { const r = motore.invia(o, 0, m); if (r.esito) throw Error(r.errore); }; window.dump = () => motore.chiedi(o, 'dump roll').find(([, t]) => t.startsWith('roll'))[1]; });
const fa = (f, a) => p.evaluate(f, a), dump = () => fa(() => dump()), stato = () => fa(() => w.testo());
// Un elenco semplice dal testo di bach: onset, fine, punti dei glissandi e degli slot in ms assoluti.
const campo = (l, n) => l.find((e) => Array.isArray(e) && e[0] === n)?.slice(1) ?? [];
function note(testo) {
  return leggi(testo).filter((v) => Array.isArray(v) && Array.isArray(v[0])).flatMap((v, i) => v.filter(Array.isArray).flatMap((a) => a.filter((n) => Array.isArray(n) && !Number.isNaN(numero(n[1]))).map((n) => {
    const on = numero(a[0]), d = numero(n[1]);
    return { voce: i, on, fine: on + d, d, altezza: n[0], vel: n[2], bp: campo(n, 'breakpoints').map((q) => q.map(numero)), slot: Object.fromEntries(campo(n, 'slots').map((s) => [s[0], s.slice(1).map((q) => Array.isArray(q) ? q.map(numero) : q)])) };
  })));
}
const ROLL = `roll [ slotinfo [ 1 [ name amp ] [ type function ] [ range 0. 1. ] [ domain 0. 1. ] [ temporalmode relative ] ] [ 2 [ name ms ] [ type function ] [ range 0. 1. ] [ domain 0. 1000. ] [ temporalmode milliseconds ] ] [ 3 [ name fermo ] [ type function ] [ domain 0. 1. ] [ temporalmode none ] ] [ 4 [ name largo ] [ type function ] [ domain 10. 30. ] [ temporalmode relative ] ] [ 5 [ name giro ] [ type spat ] [ temporalmode relative ] ] [ 6 [ name "a, b" ] [ type text ] ] ] [ markers [ 1500. A none ] ]
 [ [ 0. [ 6000. 1000. 100 ] ] [ 1500. [ 6100. 2000. 90 [ breakpoints [ 0. 0. 0. ] [ 0.25 200. 0.3 ] [ 0.75 -100. 0. ] [ 1. 50. -0.2 ] ] [ slots [ 1 [ 0. 0. 0. ] [ 0.5 1. 0. ] [ 1. 0. 0. ] ] [ 2 [ 0. 0. 0. ] [ 500. 1. 0. ] [ 900. 0. 0. ] ] [ 3 [ 0. 0. 0. ] [ 0.5 1. 0. ] ] [ 4 [ 10. 0. 0. ] [ 15. 1. 0. ] [ 30. 0. 0. ] ] [ 5 [ 0. 1. 0. 0 ] [ 0.5 2. 1. 0 ] [ 1. 3. 2. 0 ] ] [ 6 "uno, due; [tre]" ] ] ] [ 6500. 500. 80 [ name "x y" ] ] ] [ 4000. [ 6200. 800. 70 ] ] 0 ]
 [ [ 700. [ 4800. 5000. 60 ] 1 ] 0 ]`.replace(/\n/g, '');
await fa((r) => { motore.cambia(o, 'numvoices', '2'); di(r); }, ROLL);
// La prima volta che bach annulla un cambio di tutto il roll, anche senza il warp, riscrive "width temporal"
// come "width duration": lo si fa fare subito, così i confronti restano alla lettera.
await fa(() => { di('roll [ ] [ ]'); di('undo'); });
const inizio = await dump(), n0 = note(inizio);
prova('il roll di prova ha 5 note, con glissando e slot', n0.length === 5 && n0[1].bp.length === 4 && Object.keys(n0[1].slot).length === 6, n0);

prova('aggiungere un marker non sposta nulla', await fa(() => w.aggiungi(2000)) === 0 && await dump() === inizio);
prova('un marker troppo vicino a un altro, o a 0, è rifiutato', await fa(() => [w.aggiungi(2000.5), w.aggiungi(0), w.aggiungi(.5), w.marker.length].join()) === '-1,-1,-1,1');
await fa(() => w.aggiungi(4000)); await fa(() => w.sposta(0, 2600));
const M = [[2000, 2600], [4000, 4000]], f = (t) => atteso(M, t); let testo = await dump(), n1 = note(testo);
prova('onset e fine di ogni nota seguono la mappa', vicini(n1.map((n) => n.on), n0.map((n) => f(n.on))) && vicini(n1.map((n) => n.fine), n0.map((n) => f(n.fine))), n1.map((n) => [n.on, n.fine]));
const dentro = (n, q, x0 = 0, x1 = 1) => q.map((v) => n.on + n.d * (v[0] - x0) / (x1 - x0));
prova('i punti del glissando seguono, senza punti in più; altezze e curve intatte', vicini(dentro(n1[1], n1[1].bp), dentro(n0[1], n0[1].bp).map(f)) && JSON.stringify(n1[1].bp.map((q) => q.slice(1))) === JSON.stringify(n0[1].bp.map((q) => q.slice(1))), n1[1].bp);
for (const [s, x0, x1, che] of [[1, 0, 1, 'function relativo'], [4, 10, 30, 'relativo con dominio 10–30'], [5, 0, 1, 'spat relativo']])
  prova(`slot ${che}: segue`, vicini(dentro(n1[1], n1[1].slot[s], x0, x1), dentro(n0[1], n0[1].slot[s], x0, x1).map(f)), n1[1].slot[s]);
prova('slot in millisecondi, non temporale e di testo: identici', [2, 3, 6].every((s) => JSON.stringify(n1[1].slot[s]) === JSON.stringify(n0[1].slot[s])), n1[1].slot);
prova('il marker di bach si sposta con la musica', Math.abs(numero(campo(leggi(testo), 'markers')[0][0]) - f(1500)) < 1e-6);
{ // tutto ciò che non è un tempo è rimasto uguale
  const senza = (t) => { const a = leggi(t); for (const m of campo(a, 'markers')) m[0] = 0; for (const v of a) if (Array.isArray(v) && Array.isArray(v[0])) for (const c of v) if (Array.isArray(c)) { c[0] = 0; for (const n of c) if (Array.isArray(n)) { n[1] = 0; for (const q of campo(n, 'breakpoints')) q[0] = 0; for (const s of campo(n, 'slots')) for (const q of s) if (Array.isArray(q)) q[0] = 0; } } return JSON.stringify(a); };
  prova('nomi, altezze, dinamiche, note mute e intestazione identici', senza(testo) === senza(inizio)); }

prova('testi con segni speciali: riscritti identici', await fa(() => { const t = dump(), r = []; for (const x of ['"uno, due; [tre]"', '"a \\" b"', '"a\\\\b"', '"a \\\\ b"', '"l\'x (y) `z"', '"$1 #2"', '"è — ♯"']) { w.apri(`roll [ [ 100. [ 6000. 100. 100 [ slots [ 6 ${x} ] ] [ name ${x} ] ] ] ]`); const a = dump(); w.aggiungi(50); if (dump() !== a) r.push(x, a.slice(-90), dump().slice(-90)); di('undo'); di('undo'); } return dump() === t && !r.length || r; }) === true);

// ---- Annulla e ripeti
const giri = async (m) => { await fa((m) => { di(m); motore.avanza(0); }, m); return [await dump(), await stato()]; };
const mossa = await stato(); let [t, s] = await giri('undo');
prova('annulla: un passo riporta note e mappa insieme', t === inizio && s === 'warp [ 2000. 2000. "warp 1" ] [ 4000. 4000. "warp 2" ]', s);
[t, s] = await giri('redo'); prova('ripeti: tornano le note e la mappa', t === testo && s === mossa, s);
await giri('undo'); await giri('undo'); [t, s] = await giri('undo'); prova('annulla fino all’inizio: mappa vuota', t === inizio && s === 'warp', s);
await giri('redo'); await giri('redo'); [t, s] = await giri('redo'); prova('ripeti fino in fondo', t === testo && s === mossa, s);

// Una nota cambiata a mano fra due spostamenti
await fa(() => { di('sel chord 1 1'); di('onset = 3000'); di('clearselection'); }); const aMano = note(await dump()).map((n) => n.on), cambiata = aMano.findIndex((v) => v === 3000);
prova('una nota è stata portata a mano a 3000 ms', cambiata >= 0, aMano);
[, s] = await giri('undo'); prova('annullare la nota non tocca la mappa', s === mossa, s); await giri('redo');
await fa(() => w.sposta(0, 1800));
const M2 = [[2000, 1800], [4000, 4000]], indietro = (y) => { let a = 0, z = 1e5; for (let i = 0; i < 80; i++) { const c = (a + z) / 2; f(c) < y ? a = c : z = c; } return a; };
prova('spostando di nuovo il marker, la nota cambiata a mano è già a posto', vicini(note(await dump()).map((n) => n.on).sort((a, b) => a - b), aMano.map((v) => atteso(M2, indietro(v))).sort((a, b) => a - b)));
[t, s] = await giri('undo'); prova('annulla torna alla nota cambiata a mano', s === mossa && vicini(note(t).map((n) => n.on), aMano), s);
await giri('undo');

// Un trascinamento di molti movimenti è un passo solo
const passi = () => fa(() => { let n = 0; const id = []; while (n < 200) { const p = dump(); di('undo'); if (dump() === p) { di('redo'); break; } n++; } for (let i = 0; i < n; i++) di('redo'); return n; });
await fa(() => { w.inizia(0); for (let t = 2600; t <= 3000; t += 10) w.muovi(t); w.fine(); }); const finale = await dump(); s = await stato();
prova('trascinamento di 41 movimenti: risultato come uno spostamento solo', vicini(note(finale).map((n) => n.on), n0.map((n) => atteso([[2000, 3000], [4000, 4000]], n.on))), s);
[t, s] = await giri('undo'); prova('… e un solo annulla lo toglie', t === testo && s === mossa, s); [t, s] = await giri('redo'); prova('… e un solo ripeti lo rimette', t === finale && s.includes('[ 2000. 3000. '), s); await giri('undo');
await fa(() => { w.inizia(0); w.muovi(3000); w.muovi(3100); w.interrompi(); }); prova('trascinamento interrotto: tutto come prima', await dump() === testo && await stato() === mossa);
await fa(() => { w.inizia(0); w.fine(); }); prova('un clic senza movimento non crea passi', await dump() === testo && (await giri('undo'))[1] !== mossa && (await giri('redo'))[1] === mossa);
prova('un marker non scavalca i vicini', await fa(() => { w.inizia(0); const a = w.muovi(99999), b = w.muovi(-5); w.interrompi(); return a < 4000 && a > 3900 && b >= 20 && b < 21; }));

// I passi vecchi di bach funzionano ancora dopo un trascinamento (bach li ritrova per numero di accordo)
prova('annulla di un cambio di nota fatto prima di un trascinamento', await fa(() => {
  const errori = []; const smetti = motore.su('console', (x, l, t) => { if (l) errori.push(t); }); const a = dump();
  di('sel chord 1 1'); di('cents = 7777'); di('clearselection'); const b = dump(); w.inizia(1); for (let t = 4000; t < 4500; t += 50) w.muovi(t); w.fine();
  di('undo'); const c = dump() === b; di('undo'); const d = dump() === a; di('redo'); di('redo'); di('undo'); di('undo'); const e = dump() === a; smetti(); return c && d && e && !errori.length || { c, d, e, errori }; }) === true);

// Ritorno senza deriva
prova('200 spostamenti e ritorno: errore sotto 0,001 ms', await fa(() => { const v = () => JSON.stringify(motore.chiedi(o, 'dump onsets')); return v(); }) !== '' && await (async () => {
  await fa(() => { for (let i = 0; i < 200; i++) w.sposta(0, 1500 + (i * 137) % 2000); w.sposta(0, 2600); }); const n = note(await dump()); return vicini(n.map((x) => x.on), n1.map((x) => x.on), 1e-3) && vicini(n.map((x) => x.fine), n1.map((x) => x.fine), 1e-3) && vicini(n[1].bp.map((q) => q[0]), n1[1].bp.map((q) => q[0]), 1e-6); })());

// Scelta per ogni slot
await fa((r) => { w.apri(r, 'warp [ 2000. 2600. ] [ 4000. 4000. ]'); }, testo);
prova('slot: elenco di quelli nel tempo, con la scelta iniziale', JSON.stringify(await fa(() => w.slot().map((s) => [s.numero, s.nome, s.segue]))).startsWith('[["1","amp",true],["2","ms",false],["4","largo",true],["5","giro",true]'), await fa(() => w.slot()));
await fa(() => { w.scegliSlot(1, false); w.scegliSlot(2, true); }); let q = note(await dump())[1];
prova('slot 1 lasciato fermo: torna alle posizioni originali', vicini(q.slot[1].map((v) => v[0]), [0, .5, 1], 1e-9), q.slot[1]);
prova('slot 2, in millisecondi, fatto seguire', vicini(q.slot[2].map((v) => q.on + v[0]), [0, 500, 900].map((v) => f(1500 + v))), q.slot[2]);
s = await stato(); prova('la scelta si salva con la mappa', s.endsWith('[ slots [ 1 fixed ] [ 2 follow ] ]'), s);
await fa(() => w.scegliSlot(1, true)); await fa(() => w.scegliSlot(2, false)); q = note(await dump())[1];
prova('rimessa la scelta, tornano i valori di prima', [1, 2].every((k) => vicini(q.slot[k].map((v) => v[0]), n1[1].slot[k].map((v) => v[0]), 1e-5)), q.slot);

// Salvare e riaprire, togliere, esportare
await fa(() => { di('clear'); w.apri('roll [ ] [ ]'); }); prova('un roll vuoto senza mappa', await stato() === 'warp');
await fa(([a, b]) => w.apri(a, b), [testo, mossa]); prova('riaperti insieme: roll e mappa identici', await dump() === testo && await stato() === mossa, await stato());
[t, s] = await giri('undo'); prova('annullare l’apertura riporta anche la mappa di prima', s === 'warp', s); await giri('redo');
prova('una mappa sbagliata è rifiutata e nulla cambia', await fa(() => { try { w.apri('roll [ ]', 'warp [ 5. 1. ] [ 4. 2. ]'); return false; } catch (e) { return /increasing/.test(e.message); } }) && await dump() === testo);
await fa(() => w.esportaMarker()); await fa(() => w.esportaMarker()); t = await dump();
prova('esportati come marker di bach, una volta sola, accanto a quelli che c’erano', JSON.stringify(campo(leggi(t), 'markers').map((m) => [numero(m[0]), m[1]])) === JSON.stringify([[1950, 'A'], [2600, ['"warp 1"', '"original 2000"']], [4000, ['"warp 2"', '"original 4000"']]]), campo(leggi(t), 'markers'));
await fa(([a, b]) => w.apri(a, b), [testo, mossa]); await fa(() => { w.togli(0); w.togli(0); }); n1 = note(await dump());
prova('tolti tutti i marker, tornano i tempi originali', vicini(n1.map((n) => n.on), n0.map((n) => n.on)) && vicini(n1.map((n) => n.fine), n0.map((n) => n.fine)) && vicini(n1[1].bp.map((x) => x[0]), n0[1].bp.map((x) => x[0]), 1e-8) && await stato() === 'warp');
prova('con l’annulla di bach spento il warp funziona lo stesso', await fa((r) => { const v = motore.leggi(o, 'maxundosteps'); di(r); motore.cambia(o, 'maxundosteps', '0'); const a = dump(); w.aggiungi(2000); w.inizia(0); w.muovi(2500); w.muovi(2600); const b = dump() !== a; w.interrompi(); const c = dump() === a; motore.cambia(o, 'maxundosteps', v); w.apri(r); return b && c; }, ROLL));

// Etichette e ritorno al tempo originale
await fa((r) => { w.apri(r); w.aggiungi(2000); w.aggiungi(4000); w.sposta(0, 2600); w.sposta(1, 4500); }, inizio);
const conDue = await dump(), etichette = () => fa(() => w.marker.map((m) => m[2]).join('|'));
prova('etichette iniziali: warp 1, warp 2', await etichette() === 'warp 1|warp 2', await etichette());
await fa(() => w.rinomina(0, 'Entrata "A" \\ [1]')); prova('rinominare non tocca il roll', await dump() === conDue && await etichette() === 'Entrata "A" \\ [1]|warp 2', await etichette());
await giri('undo'); prova('annulla riporta l’etichetta di prima', await dump() === conDue && await etichette() === 'warp 1|warp 2', await etichette()); await giri('redo');
prova('… e ripeti la rimette', await etichette() === 'Entrata "A" \\ [1]|warp 2', await etichette());
await fa(() => w.sposta(0, 2700)); prova('spostando il marker l’etichetta resta', (await etichette()).startsWith('Entrata'), await etichette()); await giri('undo');
{ const s = await stato(), d = await dump(); await fa(([a, b]) => { w.apri('roll [ ]'); w.apri(a, b); }, [d, s]); prova('salvata e riaperta con la mappa', await stato() === s && await dump() === d, s); }
prova('un numero libero si riusa', await fa(() => { w.aggiungi(6000); const n = w.marker[2][2]; di('undo'); motore.avanza(0); return n; }) === 'warp 1');
await fa(() => { w.esportaMarker(); w.rinomina(0, 'B'); w.esportaMarker(); }); t = campo(leggi(await dump()), 'markers').filter((m) => [].concat(m[1]).some((n) => /original/.test(n)));
prova('copiati in bach con etichetta e tempo originale; rinominati, sostituiscono quelli di prima', JSON.stringify(t.map((m) => m[1])) === JSON.stringify([['B', '"original 2000"'], ['"warp 2"', '"original 4000"']]), t);
await fa(() => { di('undo'); di('undo'); di('undo'); motore.avanza(0); });
prova('ripristina: il marker torna al suo tempo originale e resta', await fa(() => w.ripristina(1) && w.marker.length === 2 && w.marker[1][0] === w.marker[1][1] && w.marker[0][1] === 2600), await stato());
await fa(() => w.ripristina(0)); { const n = note(await dump()); prova('ripristinati tutti, le note sono ai tempi originali', vicini(n.map((x) => x.on), n0.map((x) => x.on)) && vicini(n.map((x) => x.fine), n0.map((x) => x.fine))); }
[t] = await giri('undo'); prova('ripristina è un passo di annulla', await fa(() => w.marker[0][1]) === 2600);
prova('se un vicino occupa il posto originale, ripristina non fa nulla e dice chi è', await fa(() => { w.sposta(1, 9000); w.sposta(0, 8000); const a = dump(), r = [w.ostacolo(1), w.ripristina(1), dump() === a, w.ostacolo(0)]; return r.join(); }) === '0,false,true,-1');

// Gruppi, esempi veri del kit
import { readFile, readdir } from 'node:fs/promises';
for (const nome of (await readdir('kit-max/risultati')).filter((n) => /^roll.*\.txt$/.test(n))) {
  const r = (await readFile(`kit-max/risultati/${nome}`, 'utf8')).replace(/\s+/g, ' ');
  const e = await fa((r) => { w.apri(r); const a = dump(); w.aggiungi(1000); w.aggiungi(3000); w.sposta(0, 1700); const m = dump(); w.sposta(0, 1000); const b = dump(); w.sposta(0, 1700); di('undo'); di('undo'); di('undo'); return { a, m, b, c: dump() }; }, r);
  const g = (x) => note(x), T = (t) => atteso([[1000, 1700], [3000, 3000]], t), A = g(e.a), X = g(e.m), B = g(e.b);
  prova(`${nome}: ${A.length} note, andata`, A.length > 0 && vicini(X.map((n) => n.on), A.map((n) => T(n.on))) && vicini(X.map((n) => n.fine), A.map((n) => T(n.fine))));
  prova(`${nome}: ritorno e annulla`, vicini(B.map((n) => n.on), A.map((n) => n.on)) && vicini(B.map((n) => n.fine), A.map((n) => n.fine)) && e.c === e.a);
}
for (const divisione of ['8', '2']) {   // le alterazioni scelte a mano, anche con una divisione del tono che non le mostra
  const r = (await readFile('kit-max/risultati/roll-2-quarti-e-ottavi.txt', 'utf8')).replace(/\s+/g, ' ');
  prova(`quarti e ottavi di tono, tonedivision ${divisione}: un cambiamento del warp non tocca altro`, await fa(([r, d]) => { motore.cambia(o, 'tonedivision', d); w.apri(r); const a = dump(); w.aggiungi(1000); return dump() === a || [a, dump()].map((x) => x.slice(-900)); }, [r, divisione]) === true);
}
prova('i gruppi di bach restano', await fa(() => { w.apri('roll [ [ 0. [ 6000. 100. 100 ] ] [ 500. [ 6100. 100. 100 ] ] [ 900. [ 6200. 100. 100 ] ] ]'); di('sel chord 1 1'); di('sel chord 1 2'); di('group'); di('clearselection'); const g = () => /\[ groups.*? \[ markers/.exec(dump())?.[0], a = g(); w.aggiungi(500); w.sposta(0, 700); return a && a.length > 22 && a === g() || [a, g()]; }) === true, await fa(() => dump().match(/\[ groups[^\n]{0,80}/)?.[0]));

// Quanto costa
const tempo = await fa(() => { let v = ''; for (let i = 0; i < 1000; i++) v += `[ ${i * 100}. [ ${6000 + (i % 24) * 100}. 90. 100 [ breakpoints [ 0. 0. 0. ] [ 0.5 50. 0. ] [ 1. 0. 0. ] ] ] ] `; w.apri(`roll [ ${v}]`); w.aggiungi(50000); w.inizia(0); const t = performance.now(); for (let i = 0; i < 10; i++) w.muovi(50000 + i * 100); const d = (performance.now() - t) / 10; w.fine(); return d; });
console.log(`       1000 note: ${tempo.toFixed(0)} ms per ogni movimento`);
if (b.console.length) console.log('console:', [...new Set(b.console)].slice(0, 8));
await b.chiudi(); console.log(`${riuscite} prove riuscite, ${fallite} fallite`); process.exit(fallite ? 1 : 0);
