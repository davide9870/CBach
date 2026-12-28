// forza.mjs — durata forzata, in Node: casi scritti a mano e casi a caso.
//   APP=/percorso/app node prove/editor/forza.mjs [quanti casi a caso] [seme]
import { motore, score, modulo } from './banco.mjs';
const { raz, piu, meno, confronta, testoRaz } = await modulo('editor/base.js');
const scorre = await modulo('editor/scorrimento.js'), forza = await modulo('editor/forza.js');
let fatte = 0, fallite = 0;
const ok = (che, si, altro = '') => { fatte++; if (!si) { fallite++; console.log('NO ', che, altro); } };
const apri = (testo) => { const s = score(testo); s.base.accendi(true); s.via = [scorre.attacca(s.base), forza.attacca(s.base)]; return s; };
const chiudi = (s) => { s.via.forEach((f) => f()); s.base.chiudi(); motore.distruggi(s.oggetto); };   // senza, dopo un centinaio di casi la memoria finisce
// Le figure come sono scritte: «1/8 C4~» … Le pause con r, le travature fra parentesi non si guardano.
const N = (a) => `${a.durata.join('/')}${a.pausa ? 'r' : ` ${a.note.map((n) => n.cents + (n.legata ? '~' : '')).join('+')}`}`;
const figure = (s, v = 1) => s.base.musica()[v - 1].map((m) => m.accordi.map(N).join(', ')).join(' | ');
const bloccate = (s) => { const t = s.base.testo(); return (t.match(/ 8 \](?= \[ \[ \[ 4 4| 0 \])/g) ?? []).length; };
const suoni = (v) => { const l = []; let t = [0, 1], u = null; for (const m of v) { for (const a of m.accordi) { if (a.grazia) { l.push(['g', testoRaz(piu(t, a.posizione)), a.note.map((n) => n.cents)].join(' ')); continue; } const da = piu(t, a.posizione), c = a.note.map((n) => n.cents).join('+'); if (!a.pausa && u?.lega && u.c === c && testoRaz(u.a) === testoRaz(da)) { u.a = piu(da, a.durata); u.lega = a.note[0].legata; } else { u = a.pausa ? null : { da, a: piu(da, a.durata), c, lega: a.note[0].legata, art: JSON.stringify(a.slot.get(22) ?? '') }; if (u) l.push(u); } } t = piu(t, m.durata); } return l.map((x) => (typeof x === 'string' ? x : [testoRaz(x.da), testoRaz(x.a), x.c, x.art].join(' '))); };
const tutti = (s) => JSON.stringify(s.base.musica().map(suoni)), piene = (s) => s.base.musica().every((v) => v.every((m) => confronta(m.accordi.filter((a) => !a.grazia).reduce((t, a) => piu(t, a.durata), [0, 1]), m.durata) === 0));
const n = (d, p = 6000, altro = '') => `[${d} [${p} 100 0${altro}]]`, B = (m, ...altre) => `score [ [ [[4 4] [[1/4 60]]] ${m} ] ${altre.map((x) => `[ [[4 4] []] ${x} ]`).join(' ')} ]`;
const a = (voce, misura, posizione) => ({ voce, misura, posizione });
function prova(nome, testo, f, attese, { suona = true, voce = 1 } = {}) {
  const s = apri(testo), t0 = s.base.testo(), s0 = tutti(s), f0 = figure(s, voce);
  try {
    const r = f(s); ok(`${nome}: riesce`, r.ok, r.errore); ok(nome, figure(s, voce) === attese, `\n  prima  ${f0}\n  avute  ${figure(s, voce)}\n  attese ${attese}`);
    ok(`${nome}: misure piene`, piene(s)); if (suona) ok(`${nome}: la musica non cambia`, tutti(s) === s0, `${s0}\n${tutti(s)}`);
    const t1 = s.base.testo(), q = score(t1); ok(`${nome}: riaperto uguale`, q.base.testo() === t1, `\n${t1.slice(-600)}\n${q.base.testo().slice(-600)}`); q.base.chiudi();
    s.base.annulla(); ok(`${nome}: un solo annulla`, s.base.testo() === t0, figure(s, voce)); s.base.annulla(true); ok(`${nome}: ripeti`, s.base.testo() === t1);
  } catch (e) { ok(nome, false, e.stack); }
  chiudi(s);
}
const forzaQui = (...p) => (s) => s.base.forza.cambia(p.map((q) => s.base.musica()[q.voce - 1][q.misura - 1].accordi.find((x) => !x.grazia && testoRaz(x.posizione) === testoRaz(raz(q.posizione)))));
const overtype = (dove, che) => (s) => s.base.azione(`overtype [[${dove}]] [ [ ${che} ] ]`);

const SINC = B(`[-3/8] ${n('1/4', 6000, ' [slots [22 stacc]]')} ${n('1/8', 6200)} ${n('1/8', 6400)} ${n('1/8', 6500)}`, n('1/1', 7000));
prova('1/4 in levare intero', SINC, forzaQui(a(1, 1, '3/8')), '3/8r, 1/4 6000, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
prova('scegliendo il secondo pezzo', SINC, forzaQui(a(1, 1, '1/2')), '3/8r, 1/4 6000, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
prova('una pausa di 1/4 in levare', B(`${n('1/8')} [-1/4] ${n('1/8', 6200)} ${n('1/2', 6400)}`), forzaQui(a(1, 1, '1/8')), '1/8 6000, 1/4r, 1/8 6200, 1/2 6400');
prova('una nota che non ha una figura sola', B(`[-1/8] ${n('5/8')} ${n('1/4', 6200)}`), forzaQui(a(1, 1, '1/8')), '1/8r, 1/2 6000~, 1/8 6000, 1/4 6200');
prova('due note', B(`${n('1/16')} ${n('1/8', 6100)} ${n('1/8', 6200)} ${n('1/8', 6300)} ${n('1/16', 6400)} ${n('1/2', 6500)}`), forzaQui(a(1, 1, '1/16'), a(1, 1, '3/16')), '1/16 6000, 1/8 6100, 1/8 6200, 1/8 6300, 1/16 6400, 1/2 6500');
{ const s = apri(SINC), f0 = figure(s), t0 = s.base.testo(); const F = forzaQui(a(1, 1, '3/8')); F(s); ok('forzata: la misura è bloccata', bloccate(s) === 1, s.base.testo().slice(-500)); const r = F(s); ok('di nuovo: libera', r.ok && !r.forzata && figure(s) === f0 && !bloccate(s), figure(s)); chiudi(s); }
{ const s = apri(B(`[[1/12 [6000 100]] [1/12 [6000 100]] [1/12 [6000 100]]] ${n('3/4')}`)), t0 = s.base.testo(), r = forzaQui(a(1, 1, '1/12'))(s); ok('dentro una terzina: rifiutata', !r.ok && /tuplet/.test(r.errore) && s.base.testo() === t0, r.errore); chiudi(s); }

// Dopo, le altre azioni: la nota forzata resta, il resto lo dispone bach.
const conForzata = (testo, dove, poi) => (s) => { forzaQui(dove)(s); return poi(s); };
function dopo(nome, testo, dove, poi, attese, voce = 1) {
  const s = apri(testo); forzaQui(...[dove].flat())(s); const t0 = s.base.testo(), r = poi(s);
  ok(`${nome}: riesce`, r.ok, r.errore); ok(nome, figure(s, voce) === attese, `\n  avute  ${figure(s, voce)}\n  attese ${attese}`); ok(`${nome}: piene`, piene(s)); s.base.annulla(); ok(`${nome}: un solo annulla`, s.base.testo() === t0); chiudi(s);
}
dopo('poi una nota altrove nella misura', SINC, a(1, 1, '3/8'), overtype('1 1 0', n('1/4', 7000)), '1/4 7000, 1/8r, 1/4 6000, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
dopo('poi una nota non forzata in levare', SINC, a(1, 1, '3/8'), overtype('1 1 5/8', n('1/4', 7100)), '3/8r, 1/4 6000, 1/4 7100, 1/8 6500 | 1/1 7000');
dopo('poi una nota sopra la forzata', SINC, a(1, 1, '3/8'), overtype('1 1 3/8', n('1/4', 7100)), '3/8r, 1/8 7100~, 1/8 7100, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
dopo('poi una nota sulla metà della forzata', SINC, a(1, 1, '3/8'), overtype('1 1 1/2', n('1/8', 7100)), '3/8r, 1/8 6000, 1/8 7100, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
dopo('poi una terzina', SINC, a(1, 1, '3/8'), overtype('1 1 3/4', '[[leveltype 16] [1/12 [7100 100]] [1/12 [7200 100]] [1/12 [7300 100]]]'), '3/8r, 1/4 6000, 1/8 6200, 1/12 7100, 1/12 7200, 1/12 7300 | 1/1 7000');
dopo('poi un’altra misura', SINC, a(1, 1, '3/8'), overtype('1 2 1/8', n('1/4', 7100)), '3/8r, 1/4 6000, 1/8 6200, 1/8 6400, 1/8 6500 | 1/8 7000, 1/4 7100, 1/8 7000~, 1/2 7000');
dopo('poi un’articolazione', SINC, a(1, 1, '3/8'), (s) => s.base.azione(['sel chord 1 1 2', 'setslot [22 acc]']), '3/8r, 1/4 6000, 1/8 6200, 1/8 6400, 1/8 6500 | 1/1 7000');
dopo('musica che scorre: di un quarto', SINC, a(1, 1, '3/8'), (s) => s.base.scorrimento.inserisci(a(1, 1, '0'), n('1/4', 7100)), '1/4 7100, 3/8r, 1/4 6000, 1/8 6200 | 1/8 6400, 1/8 6500, 3/4 7000~ | 1/4 7000, 3/4r');
dopo('musica che scorre: la forzata passa la stanghetta', SINC, a(1, 1, '3/8'), (s) => s.base.scorrimento.inserisci(a(1, 1, '0'), n('1/2', 7100)), '1/2 7100, 3/8r, 1/8 6000~ | 1/8 6000, 1/8 6200, 1/8 6400, 1/8 6500, 1/2 7000~ | 1/2 7000, 1/2r');
dopo('metro 3/4', SINC, a(1, 1, '3/8'), (s) => s.base.cambiaMetro(1, '3/4'), '3/8r, 1/4 6000, 1/8 6200 | 1/8 6400, 1/8 6500, 1/2 7000~ | 1/2 7000, 1/4r');

// Il modo: ciò che si scrive nel punto prende una figura sola.
function scrive(nome, testo, che, attese, poi = null) {
  const s = apri(testo), t0 = s.base.testo(); s.base.forza.accendi(true); let r;
  for (const [dove, nota, scorri, tutto] of che) { s.base.mettiPunto(dove); r = tutto ? s.base.azione(`overtype ${tutto}`) : scorri ? s.base.scorrimento.inserisci(dove, nota) : overtype(`${dove.voce} ${dove.misura} ${dove.posizione}`, nota)(s); }
  if (scorriPrima(che)) s.base.scorrimento.accendi(false);
  ok(`${nome}: riesce`, r.ok, r.errore); ok(nome, figure(s) === attese, `\n  avute  ${figure(s)}\n  attese ${attese}`); for (const _ of che) s.base.annulla(); ok(`${nome}: un annulla per nota`, s.base.testo() === t0); chiudi(s);
}
const scorriPrima = (che) => che.some((x) => x[2]), VUOTO = B('[-1/1]', '[-1/1]');
scrive('modo: 1/4 in levare', VUOTO, [[a(1, 1, '1/8'), n('1/4')]], '1/8r, 1/4 6000, 1/8r, 1/2r | 1/1r');
scrive('modo: tre ottavi di seguito', VUOTO, [[a(1, 1, '0'), n('1/8')], [a(1, 1, '1/8'), n('1/8')], [a(1, 1, '1/4'), n('1/8', 6100)]], '1/8 6000, 1/8 6000, 1/8 6100, 1/8r, 1/2r | 1/1r');
scrive('modo: ottavi legati restano divisi', VUOTO, [[a(1, 1, '0'), n('1/8')], [a(1, 1, '1/8'), '[1/8 [6000 100]]', false, '[[1 1 0]] [ [ [1/8 [6000 100 1 [slots [30 1/8]]]] [1/8 [6000 100]] ] ]'], [a(1, 1, '1/4'), '', false, '[[1 1 0]] [ [ [1/8 [6000 100 1 [slots [30 1/8]]]] [1/8 [6000 100 1 [slots [30 1/8]]]] [1/8 [6000 100]] ] ]']], '1/8 6000~, 1/8 6000~, 1/8 6000, 1/8r, 1/2r | 1/1r');
scrive('modo: pausa di 1/4 in levare', B(n('1/1')), [[a(1, 1, '1/8'), '[-1/4]']], '1/8 6000, 1/4r, 1/8 6000~, 1/2 6000');
scrive('modo: oltre la stanghetta', VUOTO, [[a(1, 1, '5/8'), n('3/4')]], '1/2r, 1/8r, 3/8 6000~ | 3/8 6000, 1/8r, 1/2r');
{ const s = apri(VUOTO); s.base.forza.accendi(true); s.base.scorrimento.accendi(true); s.base.mettiPunto(a(1, 1, '1/8')); const r = s.base.scorrimento.inserisci(a(1, 1, '1/8'), n('1/4')); ok('modo, con il modo inserimento', r.ok && figure(s).startsWith('1/8r, 1/4 6000,'), figure(s) + r.errore); chiudi(s); }

// ---- A caso: si forza una nota qualunque, poi si fanno altre azioni. La musica è quella attesa e le forzate restano intere.
let seme = Number(process.argv[3] ?? 7); const caso = (k) => { seme = (seme * 1103515245 + 12345) % 2147483648; return Math.floor(seme / 2147483648 * k); }, uno = (l) => l[caso(l.length)];
const FIG = [[1, 16], [1, 8], [3, 16], [1, 4], [3, 8], [1, 2], [5, 8], [7, 16]];
const misura = () => { let r = [1, 1], p = 6000 + 100 * caso(5); const l = []; while (r[0] > 0) { if (!caso(6) && confronta([1, 4], r) <= 0) { l.push(`[[leveltype 16] ${[0, 1, 2].map(() => (caso(4) ? n('1/12', p += 100) : '[-1/12]')).join(' ')}]`); r = meno(r, [1, 4]); continue; } const d = uno(FIG.filter((x) => confronta(x, r) <= 0)); if (!caso(9)) l.push(`[g [1/8 [${p += 100} 100]]]`); l.push(caso(5) ? n(testoRaz(d), p += 100, caso(3) ? '' : ' [slots [22 acc]]') : `[-${testoRaz(d)}]`); r = meno(r, d); } return l.join(' '); };
const Q = Number(process.argv[2] ?? 100); let no = 0;
for (let k = 0; k < Q && fallite < 6; k++) {
  const testo = B(misura(), misura()), s = apri(testo), nome = `caso ${k}: ${testo}`; const passi = [];
  for (let j = 0; j < 4; j++) {
    const t0 = s.base.testo(), s0 = tutti(s), m = 1 + caso(2), acc = s.base.musica()[0][m - 1].accordi.filter((x) => !x.grazia), x = uno(acc); let r, stessa = true;
    if (caso(2)) { r = s.base.forza.cambia([x]); passi.push(`forza ${m} ${testoRaz(x.posizione)}`); if (!r.ok) no++; }
    else { const d = uno(FIG);
      // «overtype» di bach da solo spezza un gruppo irregolare: nell'editor lo impedisce inserimento.js, qui si salta.
      const da = piu([m - 1, 1], x.posizione), a = piu(da, d); if (s.base.musica()[0].some((y, i) => y.accordi.some((z) => !Number.isInteger(Math.log2(z.durata[1])) && confronta(piu([i, 1], z.posizione), a) < 0 && confronta(piu(piu([i, 1], z.posizione), z.durata), da) > 0))) continue;
      passi.push(`scrive ${m} ${testoRaz(x.posizione)} ${testoRaz(d)}`); stessa = false; const pari = apri(testo); pari.via.forEach((f) => f()); pari.manda(t0); pari.base.azione(`overtype [[1 ${m} ${testoRaz(x.posizione)}]] [ [ ${n(testoRaz(d), 8000)} ] ]`); r = overtype(`1 ${m} ${testoRaz(x.posizione)}`, n(testoRaz(d), 8000))(s); ok(`${nome} ${passi}: suoni`, tutti(s) === tutti(pari), `\n${tutti(s)}\n${tutti(pari)}`); pari.base.chiudi(); motore.distruggi(pari.oggetto); }
    if (r.ok && r.cambiato) { if (stessa) ok(`${nome} ${passi}: musica`, tutti(s) === s0, `\n${s0}\n${tutti(s)}`); ok(`${nome} ${passi}: piene`, piene(s), figure(s)); ok(`${nome} ${passi}: le forzate sono intere`, s.base.musica().flat().every((y) => y.accordi.every((z) => !z.slot.get(30) || testoRaz(raz(z.slot.get(30)[0])) === testoRaz(z.durata))), figure(s)); const t1 = s.base.testo(); s.base.annulla(); ok(`${nome} ${passi}: annulla`, tutti(s) === s0 && (s.base.testo() === t0 || /1\/12/.test(t0)), `\n${t0.slice(-900)}\n${s.base.testo().slice(-900)}`); s.base.annulla(true); }
    else if (!r.ok) ok(`${nome} ${passi}: rifiuto`, /tuplet/.test(r.errore) && s.base.testo() === t0, r.errore);
  }
  chiudi(s);
}
console.log(`${fatte} controlli, ${fallite} falliti; ${no} rifiuti`); process.exit(fallite ? 1 : 0);
