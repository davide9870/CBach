// tremolo.mjs — i tremoli senza pagina: comando, tagli sulle note legate, coppie, teste, annulla, colpi dell'ascolto, MusicXML.
//   APP=/percorso/app node prove/editor/tremolo.mjs
import { motore, modulo, score } from './banco.mjs';
const { creaTremolo, conTremoli, figura } = await modulo('editor/tremolo.js'); let no = 0;
const ok = (che, si, altro = '') => { console.log(si ? 'ok ' : 'NO ', che, si ? '' : altro); if (!si) no++; };
const M = (metro, x) => `[ [[${metro}]] ${x} ]`, n = (d, p, l = 0) => `[${d} [${p} 100 ${l}]]`;
function apri(misure) { const s = score(`score [ ${misure.join(' ')} ]`); s.base.accendi(); s.t = creaTremolo(s.base); return s; }
const segni = (s) => s.base.musica()[0].map((m) => m.accordi.map((a) => (a.pausa ? '-' : [a.note.flatMap((x) => (x.slot.get(22) ?? []).flat(9)).join('+'), a.note[0].slot.get(23)?.[0]].filter(Boolean).join('/') || '.')).join(' ')).join(' | ');
const scegli = (s, ...l) => { const m = s.base.musica()[0]; s.base.scegli(l.map(([b, i]) => m[b - 1].accordi[i - 1])); };
const annulla = (s, che, prima) => { s.base.annulla(); ok(`${che}: un solo annulla`, s.base.testo() === prima || segni(s) === prima, segni(s)); };
// Ogni nota: [altezza, inizio, durata] di ogni colpo
const note = (s) => { const { oggetto } = s; return leggi(oggetto); };
const { completa, leggiNote } = await modulo('ascolto/note.js');
const leggi = (o) => completa(motore.note(o).filter(([u, t]) => u === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
const colpi = (s) => s.t.modifica(note(s), s.oggetto).map((x) => (x.colpi ? x.colpi.map((k) => `${k.cents / 100}@${Math.round(x.onset + k.inizio)}`) : [`${x.cents / 100}@${Math.round(x.onset)}`]));

ok('figure', JSON.stringify([[1, 4], [3, 8], [1, 6], [1, 12], [1, 20], [1, 1]].map((d) => [figura(d).base, figura(d).code])) === '[[0.25,0],[0.25,0],[0.25,0],[0.125,1],[0.0625,2],[1,0]]', JSON.stringify([[1, 4], [3, 8], [1, 6], [1, 12], [1, 20], [1, 1]].map(figura)));
let s = apri([M('4 4', `${n('1/4', 6000)} ${n('1/4', 6200)} [1/4 [6400 100] [6700 100 0 [slots [22 stacc]]]] [-1/4]`), M('4 4', `${n('1/8', 6000)} ${n('1/8', 6400)} ${n('1/4', 6500)} ${n('1/2', 6700)}`)]); const vuoto = segni(s);
scegli(s, [1, 1], [1, 3]); let r = s.t(3); ok('tre tagli, l’articolazione resta', r.ok && segni(s) === 'trem3 . stacc+trem3 - | . . . .', segni(s) + r.errore); annulla(s, 'tre tagli', vuoto);
scegli(s, [1, 1]); s.t(4); ok('quattro', segni(s).startsWith('trem4 .'), segni(s)); ok('otto o più colpi: 64esimi', colpi(s)[0].length === 16, String(colpi(s)[0].length));
s.t(1); ok('si cambiano', segni(s).startsWith('trem1 .')); ok('un taglio: crome', colpi(s)[0].join(' ') === '60@0 60@500', colpi(s)[0].join(' ')); s.t(0); ok('0 toglie', segni(s) === vuoto, segni(s));
scegli(s, [1, 1], [1, 2]); r = s.t(3, true); ok('fra due semiminime: teste di minima', r.ok && segni(s) === 'dtrem3/white white stacc - | . . . .', segni(s) + r.errore);
ok('le durate vere non cambiano', s.base.musica()[0][0].accordi[0].durata.join('/') === '1/4');
let k = colpi(s); ok('suonano alternate', k[0].length === 8 && k[1].length === 8 && k[0].filter((x) => x.startsWith('60')).length === 4 && [...k[0], ...k[1]].sort((a, b) => a.split('@')[1] - b.split('@')[1]).map((x) => x.slice(0, 2)).join('') === '6062'.repeat(8), JSON.stringify(k));
annulla(s, 'fra due note', vuoto); s.base.annulla(true); ok('ripeti', segni(s).startsWith('dtrem3/white white'), segni(s));
s.base.azione(['unsel all', 'sel chord 1 1 2', 'delete']); ok('tolta la seconda nota, il segno e la testa se ne vanno', !/dtrem|white/.test(segni(s)), segni(s)); s.base.annulla(); scegli(s, [1, 2]); s.t(0); ok('0 anche dalla seconda', segni(s) === vuoto, segni(s));
scegli(s, [2, 1]); s.t(2, true); ok('una nota sola: con la seguente', segni(s).endsWith('| dtrem2 . . .'), segni(s)); scegli(s, [2, 2]); r = s.t(2, true); ok('durate diverse: no', !r.ok && segni(s).endsWith('| dtrem2 . . .'), r.errore);
scegli(s, [1, 3]); r = s.t(2, true); ok('prima di una pausa: no', !r.ok, r.errore); scegli(s, [1, 1], [1, 3]); ok('note non vicine: no', !s.t(2, true).ok); scegli(s, [1, 4]); ok('una pausa: no', !s.t(2).ok);
// Legate, accordi, gruppi irregolari, punti
s = apri([M('4 4', `${n('1/2', 6000)} ${n('3/8', 6400)} ${n('1/8', 6700, 1)}`), M('4 4', `${n('1/4', 6700)} ${n('3/4', 6900)}`)]); scegli(s, [1, 3]); s.t(2); ok('legate: croma con 2, semiminima con 3', segni(s) === '. . trem2 | trem3 .', segni(s));
k = colpi(s)[2]; ok('legate: un suono diviso in trentaduesimi', k.length === 12 && k[4] === '67@4000', JSON.stringify(k)); scegli(s, [2, 1]); s.t(0); ok('legate: si tolgono da tutte', segni(s) === '. . . | . .', segni(s));
scegli(s, [2, 1]); ok('fra due note legate: no', !s.t(3, true).ok);
s = apri([M('4 4', `[ ${n('1/12', 6000)} ${n('1/12', 6200)} ${n('1/12', 6400)} ] ${n('1/4', 6500)} ${n('1/2', 6700)}`), M('4 4', `[1/2 [6000 100] [6400 100]] ${n('1/2', 6700)}`), M('6 8', `${n('3/8', 6000)} ${n('3/8', 6700)}`)]);
scegli(s, [1, 1]); s.t(2); ok('in una terzina', colpi(s)[0].length === 4, String(colpi(s)[0].length)); scegli(s, [2, 1]); s.t(3, true); ok('semibrevi', segni(s).includes('| dtrem3/whole whole |'), segni(s));
k = s.t.modifica(note(s), s.oggetto).filter((x) => Math.round(x.onset) === 4000); ok('accordo contro nota', k.length === 2 && k[0].colpi.length === 16 && k[1].colpi.length === 8, k.map((x) => x.colpi.length).join());
scegli(s, [3, 1]); s.t(2, true); ok('con il punto', segni(s).endsWith('| dtrem2/white white'), segni(s)); const l = s.t.modifica(note(s), s.oggetto); ok('numero e ordine delle note uguali', l.length === note(s).length);
s.base.accendi(false); ok('editor spento: suonano solo quelli fra due note', colpi(s)[0].length === 1 && l.length > 0 && colpi(s).some((x) => x.length > 1)); s.base.accendi();
const v0 = s.base.testo(); s.manda('score [ ' + M('4 4', n('1/1', 6000)) + ' ]'); s.manda(v0); ok('riaperto', segni(s).includes('dtrem3/whole whole'), segni(s)); ok('comando sbagliato', !s.t(7).ok);
// MusicXML
s.manda('exportxml /t.musicxml'); const xml = conTremoli(motore.file.readFile('/t.musicxml', { encoding: 'utf8' })), N = xml.match(/<note>[\s\S]*?<\/note>/g);
ok('XML: start e stop', (xml.match(/type="start">3</g) ?? []).length === 1 && (xml.match(/type="stop">3</g) ?? []).length === 1 && (xml.match(/type="start">2</g) ?? []).length === 1, xml.match(/<tremolo[^/]*/g)?.join(' '));
ok('XML: semibrevi 2:1', N.filter((x) => /<type>whole<\/type>[\s\S]*<actual-notes>2<\/actual-notes>\s*<normal-notes>1</.test(x)).length === 3, N.filter((x) => /whole/.test(x)).join('')); ok('XML: niente segni miei', !/dtremolo|tremolo4|<notehead|other-articulation/.test(xml), xml.match(/.*(dtremolo|tremolo4|<notehead|other-articulation).*/g)?.join(' '));
console.log(no ? `${no} errori` : 'tutto bene'); process.exit(no ? 1 : 0);
