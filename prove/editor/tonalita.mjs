// tonalita.mjs — armature a metà brano, la parte senza pagina: nomi contro bach, andata e ritorno, segni dove li mette bach.
//   APP=… node prove/editor/tonalita.mjs
import { motore, modulo, score } from './banco.mjs';
const T = await modulo('editor/tonalita.js'), { leggi } = await modulo('editor/mostrato.js'), { leggiMusica } = await modulo('editor/base.js');
let male = 0; const prova = (nome, si, altro = '') => { console.log(`${si ? 'ok  ' : 'NO  '} ${nome}${si ? '' : `  ${altro}`}`); if (!si) male++; };
const nota = (n, d = '1/8') => `[${d} [${n} 100]]`, mis = (l, d) => `[ [[4 4]] ${l.split(' ').map((n) => nota(n, d)).join(' ')} ]`;
const nomi = (s) => s.base.musica().map((v) => v.map((m) => m.accordi.map((a) => a.note.map((n) => n.nome).join('+')).join(' ')));
const segni = (s) => { const a = motore.accordi(s.oggetto, 0), out = []; for (const v of new Set(a.map((x) => x.voce))) { const q = a.filter((x) => x.voce === v); out.push(motore.posizioni(s.oggetto, q[0].id, q.at(-1).id).accordi.map((x) => x.alterazioni.length).join('')); } return out.join('|'); };

{ // I nomi delle dodici altezze sono quelli di bach in ogni armatura
  const tutte = ['GbM', 'DbM', 'AbM', 'EbM', 'BbM', 'FM', 'CM', 'GM', 'DM', 'AM', 'EM', 'BM', 'F#M', 'C#M', 'Ebm', 'Bbm', 'Fm', 'Cm', 'Gm', 'Dm', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m'], diversi = [];
  for (const k of tutte) { const s = score(`score [keys ${k}] [ [ [[12 8]] ${Array.from({ length: 12 }, (_, i) => nota(6000 + 100 * i)).join(' ')} ] ]`), b = nomi(s)[0][0], q = Array.from({ length: 12 }, (_, i) => T.nomeDi(6000 + 100 * i, T.armatura(k))).join(' '); if (b !== q) diversi.push(`${k}: bach ${b} / noi ${q}`); }
  prova('nomi uguali a bach in 26 armature', !diversi.length, diversi.join('\n'));
}
{ // Lo stesso brano scritto con l'armatura di bach e nel modo mostrato: gli stessi segni, sulle stesse note
  const musiche = ['F#5 F5 F#5 C#5 C5 C5 G#5 G5', 'Bb4 B4 Bb4 Bbb4 Bb4 Eb5 E5 Eb5', 'F5 Fx5 F#5 Fb5 C5 Cx5 C#5 Cb5', 'D5 D#5 D5 Db5 A4 A#4 Ab4 A4'], diversi = [];
  for (const k of ['CbM', 'AbM', 'FM', 'GM', 'DM', 'EM', 'C#M']) for (const m of musiche) {
    const a = score(`score [keys ${k}] [ ${mis(m)} ${mis(m)} ]`), b = score(T.mostrata(`score [keys ${k}] [markers [[1 2 0] key-${k} none]] [ ${mis(m)} ${mis(m)} ]`));
    if (segni(a) !== segni(b)) diversi.push(`${k} ${m}: ${segni(a)} / ${segni(b)}`);
  }
  prova('segni negli stessi punti di bach: 7 armature, 4 frasi, 2 misure', !diversi.length, diversi.join('\n'));
}
{ // Andata e ritorno passando da bach, con voci, accordi, legature, slot, acciaccature e resti in cents
  const vero = `score [clefs G F] [keys DM Bbm] [markers [[1 2 0] key-EbM none] [[1 3 0] key-F#m none] [[2 3 0] key-CM none]] [ ${mis('F#5 C#5 G5 F5 E5 D5 C5 A4')} [ [[4 4]] [ [1/12 [Eb5 100]] [1/12 [6112 100]] [1/12 [Bb4 100 0 [slots [22 stacc]]]] ] [g [1/8 [E5 100]]] [1/4 [Ab4 100] [C5 100]] [1/2 [Eb5 100 1]] ] ${mis('Eb5 G#4 A4 B#4', '1/4')} ] [ ${mis('Bb3 Db4 C4 Gb3', '1/4')} ${mis('Fb4 Eb4 D4 Db4', '1/4')} ${mis('C4 Bb3 B3 Cb4', '1/4')} ]`;
  const s = score(T.mostrata(vero)), giro = () => T.vera(s.base.testo({ mostrato: true })), uno = giro(), n = leggiMusica(uno.slice(uno.lastIndexOf('score'))), due = T.vera(T.mostrata(uno));
  const corpo = (t) => { const l = leggi(t), i = l.findLastIndex((e) => Array.isArray(e) && typeof e[0] === 'string'); return leggiMusica('score ' + l.slice(i + 1).map(function f(e) { return Array.isArray(e) ? `[ ${e.map(f).join(' ')} ]` : e; }).join(' ')); };
  const cents = (t) => JSON.stringify(corpo(t).map((v) => v.map((m) => m.accordi.map((a) => a.note.map((x) => T.centsDi(x.nome) || Number(x.nome))))));
  prova('altezze vere identiche dopo il passaggio da bach', cents(uno) === cents(vero), `${cents(vero)}\n${cents(uno)}`);
  prova('un secondo giro non cambia nulla', due === uno); prova('keys di partenza ritrovate', /keys DM Bbm/.test(uno), /keys[^\]]*/.exec(uno)?.[0]);
  prova('cambi ritrovati', JSON.stringify(T.cambi(uno)) === JSON.stringify(T.cambi(vero)), JSON.stringify(T.cambi(uno))); void n;
}
prova('testi strani', ['D', 'DM', 'bb minor', 'F# minor', 'c', 'B flat major', 'G#', 'H', '', 'Dbm', 'pippo'].map((x) => T.armatura(x)?.nome ?? '-').join(' ') === 'DM DM Bbm F#m CM BbM - - - - -', ['D', 'DM', 'bb minor', 'F# minor', 'c', 'B flat major', 'G#', 'H', '', 'Dbm', 'pippo'].map((x) => T.armatura(x)?.nome ?? '-').join(' '));
prova('senza cambi il testo non si tocca', T.mostrata('score [keys DM] [ x ]') === 'score [keys DM] [ x ]');
prova('da Mi bemolle a Re: tre bequadri e due diesis', JSON.stringify(T.disegno('G', T.armatura('Eb'), T.armatura('D'))) === '[{"segno":0,"passo":4},{"segno":0,"passo":7},{"segno":0,"passo":3},{"segno":4,"passo":8},{"segno":4,"passo":5}]');
console.log(male ? `${male} fallite` : 'tutte passate'); process.exit(male ? 1 : 0);
