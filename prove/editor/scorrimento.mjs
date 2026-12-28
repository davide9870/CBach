// scorrimento.mjs — la musica che scorre, in Node: casi scritti a mano e casi a caso.
//   APP=/percorso/app node prove/editor/scorrimento.mjs [quanti casi a caso] [seme]
// Il controllo rilegge lo score da bach e lo confronta con ciò che ci si aspetta, calcolato
// qui in un altro modo: l'elenco dei suoni con l'istante in cui cominciano e finiscono.
import { score, modulo, motore } from './banco.mjs';
const { raz, piu, meno, per, confronta, testoRaz } = await modulo('editor/base.js');
const { attacca } = await modulo('editor/scorrimento.js');
let fatte = 0, fallite = 0;
const ok = (che, si, altro = '') => { fatte++; if (!si) { fallite++; console.log('NO ', che, altro); } };
const apri = (testo) => { const s = score(testo); s.via = attacca(s.base); return s; };
const chiudi = (s) => { s.via(); s.base.chiudi(); motore.distruggi(s.oggetto); };

// I suoni di una voce: note legate unite. [inizio, fine, altezza, slot].
function suoni(voce) {
  const fuori = [], aperte = new Map(); let base = [0, 1];
  for (const m of voce) {
    for (const a of m.accordi) {
      if (a.grazia) { fuori.push(['g', testoRaz(piu(base, a.posizione)), a.note.map((n) => n.cents).join('+')].join(' ')); continue; }
      const da = piu(base, a.posizione), a2 = piu(da, a.durata), nuove = new Map();
      for (const n of a.note) {
        const p = aperte.get(n.cents), x = p ?? { da, cents: n.cents, slot: JSON.stringify([...n.slot]) }; x.a = a2;
        if (n.legata) nuove.set(n.cents, x); else fuori.push(x);
      }
      for (const [c, x] of aperte) if (!a.note.some((n) => n.cents === c)) fuori.push(x);
      aperte.clear(); for (const [c, x] of nuove) aperte.set(c, x);
    }
    base = piu(base, m.durata);
  }
  fuori.push(...aperte.values());
  return fuori.map((x) => (typeof x === 'string' ? x : `${testoRaz(x.da)} ${testoRaz(x.a)} ${x.cents} ${x.slot}`)).sort();
}
const tutti = (s) => s.base.musica().map(suoni);
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sposta = (l, da, quanto) => l.map((r) => { const p = r.split(' '), k = p[0] === 'g' ? 1 : 0; if (confronta(raz(p[k]), da) < 0) return r; for (const i of k ? [1] : [0, 1]) p[i] = testoRaz(piu(raz(p[i]), quanto)); return p.join(' '); }).sort();
const metri = (s) => s.base.musica().map((v) => v.map((m) => [m.metro[0]].flat().join('+') + '/' + m.metro[1]).join(' '));
const piene = (s) => s.base.musica().every((v) => v.every((m) => confronta(m.accordi.filter((a) => !a.grazia).reduce((t, a) => piu(t, a.durata), [0, 1]), m.durata) === 0));
const corto = (s) => s.base.testo().replace(/^.*?(?=\[ \[ \[)/s, '').replace(/\[ leveltype \d+ \] ?/g, '');

// ---- Casi a mano
const T = `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc] [20 [auto p <]]]]] [1/4 [6200 100 0 [slots [7 pizz]]]] [1/2 [Eb5 100]] ]
 [ [[3 4] []] [[1/12 [6500 100]] [1/12 [6600 100]] [1/12 [6700 100 0 [slots [22 stacc]]]]] [g [1/8 [7400 100]]] [1/4 [6900 100]] [1/4 [7000 100 1]] ] [ [[5 8] []] [1/8 [7000 100]] [1/4 [7100 100 0 [slots [20 [auto f =]]]]] [1/4 [7200 100]] ] ]
 [ [ [[4 4] [[1/4 60]]] [1/1 [5000 100]] ] [ [[3 4] []] [3/4 [5000 100]] ] [ [[5 8] []] [5/8 [5200 100]] ] ]`;
function prova(nome, testo, f, controlla) {
  const s = apri(testo), prima = s.base.testo(), suoniPrima = tutti(s), r = f(s);
  try { controlla(s, r, suoniPrima); } catch (e) { ok(nome, false, e.stack); }
  if (r.ok) { ok(`${nome}: misure piene`, piene(s), corto(s)); s.base.annulla(); ok(`${nome}: un solo annulla`, s.base.testo() === prima, corto(s)); } else ok(`${nome}: un errore non cambia nulla`, s.base.testo() === prima);
  chiudi(s);
}
const ins = (voce, misura, posizione, contenuto) => (s) => s.base.scorrimento.inserisci({ voce, misura, posizione }, contenuto);
const vieta = (nome, testo, f, che) => prova(nome, testo, f, (s, r) => ok(nome, !r.ok && r.errore.includes(che), JSON.stringify(r)));

prova('inserisce 1/4', T, ins(1, 1, '1/4', '[1/4 [8400 100]]'), (s, r, p) => {
  ok('1/4: ok', r.ok, r.errore); ok('1/4: punto', r.punto.misura === 1 && r.punto.posizione === '1/2' && r.punto.voce === 1, JSON.stringify(r.punto));
  ok('1/4: suoni', uguali(tutti(s)[0], [...sposta(p[0], [1, 4], [1, 4]), '1/4 1/2 8400 []'].sort()), tutti(s)[0].join(' | '));
  ok('1/4: voce 2 ferma', uguali(tutti(s)[1], p[1])); ok('1/4: metri pari', metri(s)[0] === '4/4 3/4 5/8 5/8' && metri(s)[1] === metri(s)[0], metri(s).join(' ; '));
});
prova('una misura intera: le altre restano scritte uguali', `score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [3/4 [6100 100]] ] [ [[4 4]] [[1/20 [6500 100]] [1/10 [6500 100]] [-1/10]] [3/4 [6000 100]] ] ]`, ins(1, 1, '0', '[1/1 [8400 100]]'), (s, r) => {
  const l = corto(s); ok('misura intera', r.ok && metri(s)[0] === '4/4 4/4 4/4' && /1\/20 \[ 6500/.test(l), l); ok('misura intera: punto', r.punto.misura === 2 && r.punto.posizione === '0');
});
for (const [n, d] of [[3, '1/12'], [5, '1/20'], [6, '1/24'], [7, '1/28'], [9, '1/36'], [3, '1/6'], [5, '1/10'], [6, '1/12'], [7, '1/14']]) {
  const g = Array.from({ length: n }, (_, i) => `[${d} [${6000 + i * 100} 100]]`).join(' '), lungo = raz([n * raz(d)[0], raz(d)[1]]);
  prova(`gruppo ${n} di ${d} in levare e a cavallo del quarto`, `score [ [ [[4 4] [[1/4 60]]] [${g}] ${lungo[0] === lungo[1] ? '' : `[${testoRaz(meno([1, 1], lungo))} [7000 100]]`} ] ]`, ins(1, 1, '0', '[1/8 [8400 100]]'), (s, r) => {
    const a = s.base.musica()[0][0].accordi; ok(`gruppo ${n} di ${d}: intero`, r.ok && a.slice(1, n + 1).every((x) => testoRaz(x.durata) === testoRaz(raz(d)) && !x.note[0].legata), corto(s));
    // e tornando in battere non resta diviso
    const q = s.base.scorrimento.togli([{ voce: 1, ...a[0] }]); ok(`gruppo ${n} di ${d}: tolto l'ottavo`, q.ok && testoRaz(s.base.musica()[0][0].accordi[0].durata) === testoRaz(raz(d)), q.errore + corto(s)); s.base.annulla();
  });
}
// scritto senza dire nulla, bach spezza la quintina sul quarto: qui torna intera
prova('quintina già spezzata da bach si ricuce', `score [ [ [[4 4] [[1/4 60]]] [-1/8] [${'[1/10 [6000 100]] '.repeat(5)}] [-3/8] ] ]`, ins(1, 1, '0', '[1/8 [8400 100]]'), (s, r) => ok('ricucita', r.ok && s.base.musica()[0][0].accordi.filter((a) => testoRaz(a.durata) === '1/10').length === 5, corto(s)));
prova('terzina dentro una quintina', `score [ [ [[4 4] [[1/4 60]]] [[leveltype 16] [1/10 [6000 100]] [1/10 [6100 100]] [[leveltype 16] [1/30 [6200 100]] [1/30 [6300 100]] [1/30 [6400 100]]] [1/10 [6500 100]] [1/10 [6600 100]]] [1/2 [7000 100]] ] ]`, ins(1, 1, '0', '[1/8 [8400 100]]'), (s, r) => ok('annidata intera', r.ok && s.base.musica()[0][0].accordi.filter((a) => testoRaz(a.durata) === '1/30').length === 3 && s.base.musica()[0][0].accordi.filter((a) => testoRaz(a.durata) === '1/10').length === 4, corto(s)));
prova('a metà di una nota: il resto diventa pausa', T, ins(2, 1, '1/4', '[1/8 [8400 100]]'), (s, r) => { const l = tutti(s)[1]; ok('metà nota', r.ok && l.includes('0/1 1/4 5000 []') && l.includes('1/4 3/8 8400 []') && !l.some((x) => x.startsWith('3/8')), l.join(' | ')); });
prova('subito dopo l’ultima misura', T, ins(1, 4, '0', '[1/4 [8400 100]]'), (s, r) => ok('in fondo', r.ok && metri(s)[1] === '4/4 3/4 5/8 5/8', r.errore + metri(s)));
prova('stanghetta finale', 'score [ [ [[4 4] [[1/4 60]] [barline f]] [1/1 [6000 100]] ] ]', ins(1, 1, '0', '[1/4 [8400 100]]'), (s) => { const b = s.base.musica()[0].map((m) => JSON.stringify(m.info).includes('barline')); ok('finale in fondo', !b[0] && b[1], b.join()); });
prova('acciaccatura dentro il contenuto e prima del punto', T, ins(1, 2, '1/4', '[g [1/8 [8000 100]]] [1/8 [8400 100]]'), (s, r) => { const l = tutti(s)[0]; ok('acciaccature', r.ok && l.includes('g 5/4 8000') && l.includes('g 11/8 7400'), l.join(' | ')); });
vieta('dentro una terzina', T, ins(1, 2, '1/12', '[1/4 [8400 100]]'), 'inside a tuplet');
vieta('una nota di terzina da sola', T, ins(1, 1, '1/4', '[1/12 [8400 100]]'), 'tuplet');
vieta('terzina sulla stanghetta', T, ins(1, 1, '0', '[1/8 [8400 100]] [1/2 [8400 100]]'), 'split a tuplet');
vieta('misura che non c’è', T, ins(1, 9, '0', '[1/4 [8400 100]]'), 'no measure');
vieta('contenuto rotto', T, ins(1, 1, '0', '[1/4 [8400 100]'), 'bracket');
prova('durata più lunga di una nota legata oltre la stanghetta', T, (s) => s.base.scorrimento.durata({ voce: 1, misura: 3, posizione: '0' }, '1/2'), (s, r, p) => ok('durata', r.ok && tutti(s)[0].some((x) => x.startsWith('3/2 2/1 7000')), r.errore + tutti(s)[0].join(' | ')));
prova('toglie due note non vicine', T, (s) => { const m = s.base.musica(); return s.base.scorrimento.togli([m[0][0].accordi[1], m[0][2].accordi[2]].map((a) => ({ ...a }))); }, (s, r) => ok('tolte', r.ok && !tutti(s)[0].some((x) => / (6200|7200) /.test(x)) && tutti(s)[0].includes('1/4 3/4 6300 []'), r.errore + tutti(s)[0].join(' | ')));
vieta('toglie una nota sola di terzina', T, (s) => s.base.scorrimento.togli([s.base.musica()[0][1].accordi[1]]), 'whole tuplet');
prova('toglie la terzina intera', T, (s) => s.base.scorrimento.togli(s.base.musica()[0][1].accordi.slice(0, 3)), (s, r) => ok('terzina tolta', r.ok && tutti(s)[0].includes('g 1/1 7400'), r.errore));

// Glissandi: la spezzata deve suonare come prima. Altezza a metà di ogni ottavo.
const curva = (v) => { const p = []; let t = [0, 1]; for (const m of v) for (const a of m.accordi) { const da = t, n = a.note[0]; t = piu(t, a.durata); if (!n) continue; const b = (n.llll.find((x) => Array.isArray(x) && x[0] === 'breakpoints') ?? [0, ['0', '0'], ['1', '0']]).slice(1).map((x) => x.map(Number)); p.push({ da: da[0] / da[1], a: t[0] / t[1], b, c: n.cents }); } return (x) => { const q = p.find((y) => x >= y.da && x < y.a); if (!q) return null; const f = (x - q.da) / (q.a - q.da), i = Math.max(1, q.b.findIndex((y) => y[0] >= f)), [x0, y0] = q.b[i - 1], [x1, y1] = q.b[i]; return q.c + y0 + (y1 - y0) * (f - x0) / (x1 - x0); }; };
const G = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [3/4 [6000 100 0 [breakpoints [0 0 0] [0.5 600 0] [1 -300 0]] [slots [22 acc]]]] ] ]', campioni = Array.from({ length: 23 }, (_, i) => .26 + i / 32);
prova('glissando spostato oltre la stanghetta', G, ins(1, 1, '0', '[1/8 [8400 100]]'), (s, r) => {
  const rif = apri(G), f = curva(rif.base.musica()[0]), g = curva(s.base.musica()[0]); chiudi(rif);
  const d = campioni.map((x) => Math.abs(f(x) - g(x + 1 / 8))); ok('glissando uguale', r.ok && Math.max(...d) < .01, `${Math.max(...d)} ${corto(s)}`);
});
prova('glissando con un altro metro', G, (s) => s.base.cambiaMetro(1, '5/16'), (s, r) => { const rif = apri(G), f = curva(rif.base.musica()[0]), g = curva(s.base.musica()[0]); chiudi(rif); const d = campioni.map((x) => Math.abs(f(x) - g(x))); ok('glissando e metro', r.ok && Math.max(...d) < .01, `${Math.max(...d)} ${corto(s)}`); });

// ---- Chiavi a metà brano: marker «clef-…». [istante, nome] per voce, e quelli che non sono chiavi in fondo.
const marker = (s) => {
  const m = s.base.musica(), fuori = [m.map(() => []), []];
  for (const [, v, k, q, nome] of (/\[ markers .*?\] \](?= \[ \[|$| \[ loop)/s.exec(s.base.testo())?.[0] ?? s.base.testo()).matchAll(/\[ \[ (\d+) (\d+) (\d+(?:\/\d+)?) \] (\S+) /g)) {
    const t = m[v - 1].slice(0, k - 1).reduce((x, y) => piu(x, y.durata), raz(q)); (nome.startsWith('clef-') ? fuori[0][v - 1] : fuori[1]).push(`${testoRaz(t)} ${nome}`);
  }
  return [...fuori[0], fuori[1]].map((l) => l.sort());
};
const K = (...l) => `score [markers ${l.map(([d, n]) => `[[${d}] ${n} none]`).join(' ')}]${T.slice(5)}`, chi = (s, ...l) => uguali(marker(s), l), dice = (s) => JSON.stringify(marker(s));
const QUATTRO = K(['1 1 1/2', 'clef-F'], ['1 2 1/4', 'clef-Alto'], ['2 2 0', 'clef-Tenor'], ['1 2 0', 'Lento']);
// Come in Dorico: la musica scorre, le chiavi restano ferme nel tempo in tutte le voci, e così gli altri marker.
const ferme = (nome, testo, f, altro = () => true) => prova(`chiavi: ${nome}`, testo, (s) => { s.k0 = marker(s); return f(s); }, (s, r) => ok(`chiavi: ${nome}`, r.ok && s.k0[0].length > 0 && uguali(marker(s), s.k0) && altro(s), r.errore + dice(s)));
ferme('inserire prima', QUATTRO, ins(1, 1, '1/4', '[1/4 [8400 100]]'));
ferme('una misura intera prima', QUATTRO, ins(1, 1, '0', '[1/1 [8400 100]]'));
ferme('inserire dopo', QUATTRO, ins(1, 2, '1/2', '[1/4 [8400 100]]'));
ferme('inserire proprio lì', QUATTRO, ins(1, 1, '1/2', '[1/4 [8400 100]]'));
ferme('togliere prima', QUATTRO, (s) => s.base.scorrimento.togli([{ voce: 1, misura: 1, posizione: '0' }]));
ferme('togliere la nota sotto la chiave', QUATTRO, (s) => s.base.scorrimento.togli([{ voce: 1, misura: 1, posizione: '1/2' }]));
ferme('durata', QUATTRO, (s) => s.base.scorrimento.durata({ voce: 1, misura: 1, posizione: '1/2' }, '1/4'));
ferme('in mezzo a una nota tenuta', QUATTRO, ins(1, 1, '1/2', '[1/8 [8400 100]]'), (s) => tutti(s)[0].includes('5/8 9/8 6300 []'));
ferme('dentro un gruppo irregolare', K(['1 2 1/4', 'clef-F']), ins(1, 1, '0', '[1/8 [8400 100]]'), (s) => ['9/8 29/24', '29/24 31/24', '31/24 11/8'].every((t) => tutti(s)[0].some((x) => x.startsWith(`${t} `))));

// ---- Metri
const M = `score [markers [[1 2 1/4] Lento none] [[1 4 1/4] dopo none]] [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100 0 [slots [22 acc]]]] ] [ [[4 4] [[1/4 90 1/2]] [barline t]] [1/2 [6200 100]] [1/2 [6400 100]] ] [ [[3 4] []] [3/4 [6500 100]] ] [ [[3 4] []] [3/4 [6600 100]] ] ]
 [ [ [[4 4] [[1/4 60]]] [[1/12 [6000 100]] [1/12 [6000 100]] [1/12 [6000 100]]] [3/4 [5000 100]] ] [ [[4 4]] [1/1 [5500 100]] ] [ [[3 4] []] [3/4 [5500 100]] ] [ [[3 4] []] [3/4 [5600 100]] ] ]`;
prova('4/4 → 5/8 fino al 3/4', M, (s) => s.base.cambiaMetro(1, '5/8'), (s, r, p) => {
  ok('5/8: ok', r.ok, r.errore); ok('5/8: metri', metri(s).every((x) => x === '5/8 5/8 5/8 5/8 3/4 3/4'), metri(s).join(' ; '));
  ok('5/8: suoni', tutti(s).every((l, i) => uguali(l, sposta(p[i], [2, 1], [1, 2]))), tutti(s)[0].join(' | '));
  const t = s.base.testo(); ok('5/8: marker', /\[ 1 3 0(\/1)? \] Lento/.test(t), t.match(/\[ markers.*?none \] \]/)?.[0]);
  ok('5/8: marker dopo', /\[ 1 6 1\/4 \] dopo/.test(t), t.match(/\[ markers.*?none \] \]/)?.[0]);
  ok('5/8: tempo a metà', JSON.stringify(s.base.musica()[0][2].info[1]) === '[["1/4","90","1/4"]]', JSON.stringify(s.base.musica()[0].map((m) => m.info[1])));
  ok('5/8: stanghetta doppia', JSON.stringify(s.base.musica()[0][3].info).includes('"barline","t"'));
});
prova('misure corte, come in Dorico', M, (s) => s.base.cambiaMetro(1, '5/8', { corte: true }), (s, r, p) => {
  ok('fermo: metri', r.ok && metri(s).every((x) => x === '5/8 5/8 5/8 1/8 3/4 3/4'), r.errore + metri(s).join(' ; ')); ok('fermo: suoni', uguali(tutti(s), p), tutti(s)[0].join(' | '));
  ok('fermo: avviso', /Measure 4 is shorter \(1\/8\)/.test(r.avvisi.join()), r.avvisi.join()); ok('fermo: marker dopo', /\[ 1 6 1\/4 \] dopo/.test(s.base.testo()));
  ok('fermo: stanghetta doppia', JSON.stringify(s.base.musica()[0][3].info).includes('"barline","t"'));
  const q = s.base.cambiaMetro(1, '5/4', { corte: true }); ok('fermo: la misura corta si riprende', q.ok && metri(s)[0] === '5/4 3/4 3/4 3/4' && uguali(tutti(s), p), q.errore + metri(s)[0]); s.base.annulla();
  const t = s.base.cambiaMetro(1, '4/4'); ok('fermo: ritorno', t.ok && metri(s)[0] === '4/4 4/4 3/4 3/4' && uguali(tutti(s), p) && !/barline n/.test(s.base.testo()), metri(s)[0]); s.base.annulla();
});
// Lo stesso metro è un cambio vero, tenuto da un marker.
const rip = (s) => [...s.base.testo().matchAll(/\[ 1 (\d+) 0(?:\/1)? \] timesig-again/g)].map((x) => Number(x[1])).sort((x, y) => x - y).join();
const L8 = `score [ ${Array.from({ length: 6 }, (_, i) => `[ [[4 4]] [1/1 [${6000 + 100 * i} 100]] ]`).join(' ')} ]`;
prova('3/4 su 4/4: misure intere', L8.replace('[ [[4 4]] [1/1 [6100', '[ [[2 4]] [1/2 [6100'), (s) => s.base.cambiaMetro(1, '3/4'), (s, r, p) => ok('misure intere', r.ok && metri(s)[0] === '3/4 3/4 2/4 4/4 4/4 4/4 4/4' && uguali(tutti(s)[0], sposta(p[0], [1, 1], [1, 2])), r.errore + metri(s)));
prova('4/4 su 4/4', L8, (s) => s.base.cambiaMetro(3, '4/4'), (s, r, p) => {
  ok('uguale: resta', r.ok && r.cambiato && rip(s) === '3' && uguali(tutti(s), p), r.errore + rip(s)); const passo = (che, f, atteso, m) => { const q = f(); ok(`uguale: ${che}`, q.ok && rip(s) === atteso && (!m || metri(s)[0] === m), `${q.errore} ${rip(s)} ${metri(s)[0]}`); s.base.annulla(); ok(`uguale: ${che}, annulla`, rip(s) === '3', rip(s)); };
  passo('ferma il cambio prima', () => s.base.cambiaMetro(1, '2/4'), '', '2/4 2/4 2/4 2/4 4/4 4/4 4/4 4/4');
  passo('un altro metro lì', () => s.base.cambiaMetro(3, '3/4'), '', '4/4 4/4 3/4 3/4 3/4 3/4 3/4 3/4');
  passo('aggiungere prima', () => s.base.scorrimento.aggiungiMisure(1, 2), '5'); passo('aggiungere lì davanti', () => s.base.scorrimento.aggiungiMisure(2, 1), '4'); passo('togliere prima', () => s.base.scorrimento.togliMisure(1), '2'); passo('togliere la sua misura', () => s.base.scorrimento.togliMisure(3), '');
  passo('toglierlo', () => s.base.scorrimento.togliMetro(3), '', '4/4 4/4 4/4 4/4 4/4 4/4'); passo('un secondo', () => s.base.cambiaMetro(5, '4/4'), '3,5');
}, true);
prova('tornare al metro accanto', L8.replace(/(6[45]00 100\]\] \])/g, '$1').replace('[ [[4 4]] [1/1 [6200', '[ [[2 4]] [1/2 [6200'), (s) => s.base.cambiaMetro(3, '4/4'), (s, r) => ok('accanto: due cambi scritti', r.ok && metri(s)[0] === '4/4 4/4 4/4 4/4 4/4 4/4' && rip(s) === '3,4', r.errore + rip(s) + metri(s)));
prova('togliere un cambio diverso', L8.replace('[ [[4 4]] [1/1 [6200', '[ [[2 4]] [1/2 [6200'), (s) => s.base.scorrimento.togliMetro(3), (s, r) => ok('tolto: il metro di prima', r.ok && metri(s)[0] === '4/4 4/4 4/4 4/4 4/4 4/4' && rip(s) === '4', r.errore + rip(s) + metri(s)));
vieta('togliere dove non c’è', L8, (s) => s.base.scorrimento.togliMetro(3), 'no time signature change'); vieta('togliere il primo', L8, (s) => s.base.scorrimento.togliMetro(1), 'first time signature');

// ---- Misure
const Q = `score [markers [[1 2 1/4] Lento none] [[1 4 1/4] dopo none]] [loop [1 2 0] [1 3 0]] [ [ [[4 4] [[1/4 72]]] [1/1 [6000 100 1]] ] [ [[4 4]] [1/2 [6000 100 1]] [1/2 [6000 100 1]] ] [ [[3 4]] [3/4 [6000 100]] ] [ [[3 4] [] [barline f]] [3/4 [6600 100]] ] ]
 [ [ [[4 4]] [1/1 [5000 100]] ] [ [[4 4]] [1/1 [5500 100]] ] [ [[3 4]] [3/4 [5500 100]] ] [ [[3 4] [] [barline f]] [3/4 [5600 100]] ] ]`;
const agg = (...a) => (s) => s.base.scorrimento.aggiungiMisure(...a), tog = (...a) => (s) => s.base.scorrimento.togliMisure(...a);
prova('aggiunge due misure', Q, agg(2, 2), (s, r, p) => { ok('aggiunge: metri', r.ok && metri(s).every((x) => x === '4/4 4/4 4/4 4/4 3/4 3/4'), r.errore + metri(s)); ok('aggiunge: suoni', uguali(tutti(s)[1], sposta(p[1], [2, 1], [2, 1])), tutti(s)[1].join(' | ')); ok('aggiunge: la legata si ferma', tutti(s)[0].join('|') === '0/1 2/1 6000 []|19/4 11/2 6600 []|4/1 19/4 6000 []', tutti(s)[0].join('|')); ok('aggiunge: marker', /\[ 1 2 1\/4 \] Lento/.test(s.base.testo()) && /\[ 1 6 1\/4 \] dopo/.test(s.base.testo())); });
prova('aggiunge in fondo', Q, agg(4, 1), (s, r) => { const m = s.base.musica()[0]; ok('in fondo', r.ok && m.length === 5 && JSON.stringify(m[4].info).includes('"f"') && !JSON.stringify(m[3].info).includes('"f"'), r.errore + JSON.stringify(m.map((x) => x.info))); });
prova('aggiunge all’inizio', Q, agg(0, 1), (s, r, p) => ok('inizio', r.ok && uguali(tutti(s)[1], sposta(p[1], [0, 1], [1, 1])) && JSON.stringify(s.base.musica()[0][0].info[1]).includes('72'), r.errore + JSON.stringify(s.base.musica()[0].map((x) => x.info))));
prova('toglie la seconda', Q, tog(2), (s, r) => { ok('toglie: metri', r.ok && metri(s).every((x) => x === '4/4 3/4 3/4'), r.errore + metri(s)); ok('toglie: suoni', tutti(s)[1].join('|') === '0/1 1/1 5000 []|1/1 7/4 5500 []|7/4 5/2 5600 []' && tutti(s)[0][0] === '0/1 7/4 6000 []', tutti(s).join('||')); ok('toglie: marker', !/Lento/.test(s.base.testo()) && /\[ 1 3 1\/4 \] dopo/.test(s.base.testo())); });
prova('toglie la prima: il tempo resta', Q, tog(1), (s, r) => ok('prima', r.ok && metri(s)[0] === '4/4 3/4 3/4' && JSON.stringify(s.base.musica()[0][0].info[1]).includes('72'), JSON.stringify(s.base.musica()[0].map((x) => x.info))));
prova('toglie le ultime: la stanghetta finale resta', Q, tog(3, 4), (s, r) => ok('ultime', r.ok && metri(s)[0] === '4/4 4/4' && JSON.stringify(s.base.musica()[0][1].info).includes('"f"') && tutti(s)[0].join() === '0/1 2/1 6000 []', JSON.stringify(s.base.musica()[0].map((x) => x.info)) + tutti(s)[0]));
vieta('toglie tutto', Q, tog(1, 4), 'at least one bar'); vieta('misure che non ci sono', Q, tog(4, 9), 'no measures');
prova('chiavi: togliere una misura prima', QUATTRO, tog(1), (s, r) => ok('chiavi e misure tolte', r.ok && uguali(marker(s)[0], ['1/4 clef-Alto']) && uguali(marker(s)[1], ['0/1 clef-Tenor']), r.errore + dice(s)));
prova('chiavi: aggiungere una misura', QUATTRO, agg(1), (s, r) => ok('chiavi e misure aggiunte', r.ok && uguali(marker(s)[0], ['1/2 clef-F', '9/4 clef-Alto']) && uguali(marker(s)[1], ['2/1 clef-Tenor']), r.errore + dice(s)));

{ const s = apri(M), p = tutti(s); s.base.cambiaMetro(1, '3/8'); const r = s.base.cambiaMetro(1, '4/4'); ok('andata e ritorno', r.ok && uguali(tutti(s), p) && metri(s)[0] === '4/4 4/4 3/4 3/4', r.errore + metri(s)); chiudi(s); }
prova('2+2+3/8 e misura intera', M, (s) => s.base.cambiaMetro(3, '2+2+3/8'), (s, r) => ok('7/8', r.ok && metri(s)[1] === '4/4 4/4 2+2+3/8 2+2+3/8', r.errore + metri(s)[1]));
vieta('metro 7/9', M, (s) => s.base.cambiaMetro(1, '7/9'), 'time signature');
vieta('metro che taglia la terzina', M, (s) => s.base.cambiaMetro(1, '1/8'), 'split a tuplet');
vieta('voci con metri diversi', 'score [ [ [[4 4]] [1/1 [6000 100]] ] ] [ [ [[3 4]] [3/4 [6000 100]] ] ]', (s) => s.base.cambiaMetro(1, '5/8'), 'different time signatures');

// ---- Casi a caso
let seme = Number(process.argv[3] ?? 7); const caso = (n) => { seme = (seme * 1103515245 + 12345) % 2147483648; return Math.floor(seme / 2147483648 * n); }, uno = (l) => l[caso(l.length)];
const SLOT = ['', '', '', ' [slots [22 stacc]]', ' [slots [7 pizz]]', ' [slots [20 [auto p <]] [22 acc]]'];
const nota = () => `[${uno([6000, 6100, 6400, 6700, 7200, 'Eb5', 'F#4'])} 100 0${uno(SLOT)}]`;
const FIG = [[1, 16], [1, 8], [3, 16], [1, 4], [3, 8], [1, 2], [3, 4], [1, 1]], GRUPPI = [[3, '1/24', [1, 8]], [3, '1/12', [1, 4]], [5, '1/20', [1, 4]], [6, '1/24', [1, 4]], [7, '1/28', [1, 4]], [5, '1/10', [1, 2]], [3, '1/6', [1, 2]]];
function misuraACaso(metro) {
  let resto = raz(metro); const l = [];
  while (resto[0] > 0) {
    const g = GRUPPI.filter((x) => confronta(x[2], resto) <= 0), f = FIG.filter((x) => confronta(x, resto) <= 0);
    if (!caso(4) && g.length) { const [n, d, lungo] = uno(g); l.push(`[[leveltype 16] ${Array.from({ length: n }, () => (caso(5) ? `[${d} ${nota()}]` : `[-${d}]`)).join(' ')}]`); resto = meno(resto, lungo); continue; }
    const d = uno(f); if (!caso(8)) l.push(`[g [1/8 [${6000 + 100 * caso(12)} 100]]]`), l.push(`[${testoRaz(d)} ${nota()}]`); else l.push(caso(6) ? `[${testoRaz(d)} ${nota()}]` : `[-${testoRaz(d)}]`); resto = meno(resto, d);
  }
  return `[ [[${metro.replace('/', ' ')}] [[1/4 60]]] ${l.join(' ')} ]`;
}
const N = Number(process.argv[2] ?? 150); let riusciti = 0, no = 0;
for (let k = 0; k < N; k++) {
  const ms = Array.from({ length: 1 + caso(4) }, () => uno(['4/4', '4/4', '3/4', '5/8', '7/8', '2/4'])), chiavi = [['1', 'clef-F'], ['1', 'clef-Alto'], ['2', 'clef-Tenor'], ['2', 'clef-F'], ['1', 'Lento']].map(([v, n]) => { const m = caso(ms.length), [a, b] = raz(ms[m]); return `[[${v} ${m + 1} ${testoRaz(raz([caso(a * 16 / b), 16]))}] ${n} none]`; }), testo = `score [markers ${chiavi.join(' ')}] ${[0, 1].map(() => `[ ${ms.map(misuraACaso).join(' ')} ]`).join(' ')}`;
  const s = apri(testo), p = tutti(s), k0 = marker(s), metriPrima = metri(s), nome = `caso ${k}: ${testo}`;
  let r, atteso, scorre = false;
  const tipo = caso(4);
  if (tipo === 3) {
    const da = 1 + caso(ms.length), a = da + caso(ms.length - da + 1), togliamo = caso(2) && a - da + 1 < ms.length, dove = (n) => ms.slice(0, n).reduce((x, y) => piu(x, raz(y)), [0, 1]);
    r = togliamo ? s.base.scorrimento.togliMisure(da, a) : s.base.scorrimento.aggiungiMisure(a, 2);
    const A = dove(da - 1), B = dove(a), lungo = togliamo ? meno([0, 1], meno(B, A)) : per([2, 1], raz(ms[a - 1])), taglio = togliamo ? A : B;
    // Suono per suono, in istanti di 1/6720: chi suona prima del taglio resta, il seguito si sposta tutto insieme.
    const istanti = (l) => l.filter((x) => !x.startsWith('g')).map((x) => x.split(' ')).map(([x, y, c]) => [raz(x), raz(y), c]);
    const colma = (l) => { const o = new Map(); for (const [x, y, c] of l.sort((q, w) => confronta(q[0], w[0]))) { const u = o.get(c)?.at(-1); if (u && confronta(u[1], x) === 0) u[1] = y; else o.set(c, [...o.get(c) ?? [], [x, y]]); } return JSON.stringify([...o].map(([c, z]) => [c, z.map((i) => i.map(testoRaz))]).sort()); };
    const pezzi = (l) => istanti(l).flatMap(([x, y, c]) => { const f = []; if (confronta(x, taglio) < 0) f.push([x, confronta(y, taglio) < 0 ? y : taglio, c]); const da2 = confronta(x, B) < 0 ? B : x; if (confronta(y, da2) > 0) f.push([piu(da2, lungo), piu(y, lungo), c]); return f; });
    const buono = r.ok && tutti(s).every((l, i) => colma(istanti(l)) === colma(pezzi(p[i]))) && piene(s) && metri(s)[0] === metri(s)[1];
    ok(`${nome} misure ${togliamo ? 'tolte' : 'aggiunte'} ${da}-${a}`, buono, `${r.errore}\n prima ${JSON.stringify(p)}\n avuto ${JSON.stringify(tutti(s))}`); if (r.ok) riusciti++; if (r.cambiato) s.base.annulla();
    ok(`${nome} annulla misure`, uguali(tutti(s), p) && uguali(metri(s), metriPrima) && uguali(marker(s), k0), corto(s)); chiudi(s); if (fallite > 5) break; continue;
  }
  if (tipo === 2) {
    const voce = 1 + caso(2), misura = 1 + caso(ms.length), acc = s.base.musica()[voce - 1][misura - 1].accordi.filter((a) => !a.grazia && !a.pausa && !a.note[0].legata && Number.isInteger(Math.log2(a.durata[1]))); if (!acc.length) { chiudi(s); continue; }
    const a = uno(acc); let q = a.posizione; for (let i = 0; i < misura - 1; i++) q = piu(q, raz(ms[i]));
    // La nota può venire da un accordo legato che comincia prima: si prende il suono intero.
    const x = p[voce - 1].find((y) => { const z = y.split(' '); return z[0] !== 'g' && confronta(raz(z[1]), piu(q, a.durata)) === 0; }).split(' '), da = raz(x[0]), lungo = meno(raz(x[1]), da), nuova = caso(2) ? uno(['1/8', '3/8', '1/2']) : null;
    r = nuova ? s.base.scorrimento.durata(a, nuova) : s.base.scorrimento.togli([a]);
    scorre = true;
    const resto = p[voce - 1].filter((y) => y !== x.join(' ') && !(y.startsWith(`g ${x[0]} `) && !nuova)), quanto = meno(nuova ? raz(nuova) : [0, 1], lungo);
    atteso = p.map((l, i) => (i !== voce - 1 ? l : [...sposta(resto, piu(da, [1, 4096]), quanto), ...(nuova ? [[x[0], testoRaz(piu(da, raz(nuova))), ...x.slice(2)].join(' ')] : [])].sort()));
  } else if (tipo) {
    const voce = 1 + caso(2), misura = 1 + caso(ms.length), acc = s.base.musica()[voce - 1][misura - 1].accordi.filter((a) => !a.grazia), a = uno(acc), d = uno(['1/8', '1/4', '3/8', '1/2', '1/1']);
    r = s.base.scorrimento.inserisci({ voce, misura, posizione: a.posizione }, `[${d} [9000 100]]`);
    let q = a.posizione; for (let i = 0; i < misura - 1; i++) q = piu(q, raz(ms[i]));
    scorre = true;
    // Una nota tenuta attraverso il punto si accorcia, e il suo resto è pausa.
    atteso = p.map((l, i) => (i !== voce - 1 ? l : [...sposta(l.map((x) => { const y = x.split(' '); if (y[0] !== 'g' && confronta(raz(y[0]), q) < 0 && confronta(raz(y[1]), q) > 0) y[1] = testoRaz(q); return y.join(' '); }).map((x) => x), q, raz(d)).map((x) => x), `${testoRaz(q)} ${testoRaz(piu(q, raz(d)))} 9000 []`].sort()));
    // «sposta» muove anche le fini uguali al punto solo se l'inizio è dopo: qui basta.
  } else {
    const m = 1 + caso(ms.length), nuovo = uno(['4/4', '3/4', '5/8', '6/8', '2+2+3/8', '9/8']); let f = m; while (f < ms.length && ms[f] === ms[m - 1]) f++;
    const aggiungi = caso(2); r = s.base.cambiaMetro(m, nuovo, { corte: !aggiungi });
    if (r.ok) { const L = raz([nuovo.split('/')[0].split('+').reduce((a, x) => a + Number(x), 0), Number(nuovo.split('/')[1])]); const v = s.base.musica()[0]; let q = [0, 1], z = [0, 1]; for (let i = 0; i < f; i++) q = piu(q, raz(ms[i])); for (let i = 0; i < v.length - (ms.length - f); i++) z = piu(z, v[i].durata); const slittamento = meno(z, q); atteso = p.map((l) => sposta(l, q, slittamento)); const lunga = ms.slice(m - 1, f).reduce((x, y) => piu(x, raz(y)), [0, 1]); if (f < ms.length) ok(`${nome} slittamento`, (aggiungi || confronta(lunga, L) < 0 || !slittamento[0]), testoRaz(slittamento)); ok(`${nome} metro`, v.slice(m - 1, v.length - (ms.length - f)).every((x, i, l) => confronta(x.durata, L) === 0 || (!aggiungi && i && i === l.length - 1 && confronta(x.durata, L) < 0)), metri(s)[0]); }
  }
  if (r.ok && scorre) ok(`${nome} chiavi ferme`, uguali(marker(s), k0), `prima ${JSON.stringify(k0)} dopo ${dice(s)}`);
  if (r.ok) { riusciti++; ok(nome, uguali(tutti(s), atteso) && piene(s) && metri(s)[0] === metri(s)[1], `\n atteso ${JSON.stringify(atteso)}\n avuto  ${JSON.stringify(tutti(s))}\n ${corto(s)}`); if (r.cambiato) s.base.annulla(); }
  else { no++; ok(`${nome} rifiuto`, /tuplet/.test(r.errore), r.errore); }
// Annullando bach può aggiungere livelli di travatura dentro una terzina con pause: conta la musica.
  ok(`${nome} annulla`, uguali(tutti(s), p) && uguali(metri(s), metriPrima) && uguali(marker(s), k0), corto(s)); chiudi(s); if (fallite > 5) break;
}
console.log(`${fatte} controlli, ${fallite} falliti; a caso: ${riusciti} riusciti, ${no} non permessi`); process.exit(fallite ? 1 : 0);
