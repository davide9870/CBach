// note.mjs — inserimento, forbici, figure, durate forzate, alterazioni.
import { S, corto, parse, prova, score } from './banco.mjs';

{
const B='score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100]] ] [ [[4 4] []] [1/2 [6900 100]] [1/2 [7100 100]] ] ]';
prova('overtype su vuoto con altezza a nome', 'score [ [ [[4 4] [[1/4 60]]] [-1/1] ] ]', ['overtype [[1 1 1/8]] [ [ [1/4 [Eb5 100]] ] ]'],{undo:true});
prova('overtype a meta di nota lunga', B, ['overtype [[1 2 1/4]] [ [ [1/4 [7200 100]] ] ]'],{undo:true});
prova('overtype oltre stanghetta', B, ['overtype [[1 1 3/4]] [ [ [1/2 [7200 100]] ] ]'],{undo:true});
prova('overtype terzina', B, ['overtype [[1 1 1/4]] [ [ [[1/12 [7200 100]] [1/12 [7300 100]] [1/12 [7400 100]]] ] ]'],{undo:true});
prova('overtype pausa', B, ['overtype [[1 1 1/4]] [ [ [-1/4] ] ]'],{undo:true});
prova('overtype accordo', B, ['overtype [[1 1 1/4]] [ [ [1/4 [6000 100] [6400 100] [6700 100]] ] ]'],{undo:true});
prova('slice', B, ['slice [1 2 3/8]'],{undo:true});
prova('slice in posizione terzina', B, ['slice [1 2 1/12]'],{undo:true});
prova('slice con slot e articolazione e legato', 'score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100 0 [slots [1 [0. 0. 0.] [0.5 127. 0.] [1. 0. 0.]] [7 testo] [20 [mf]] [22 acc]]]] ] ]', ['slice [1 1 3/8]'],{undo:true});
}
{
const B='score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100 0 [slots [22 acc]]]] ] [ [[4 4] []] [1/2 [6900 100]] [1/2 [7100 100]] ] ]';
prova('resto cancellato con pause esplicite', B, ['overtype [[1 2 1/4]] [ [ [1/4 [7200 100]] [-1/2] ] ]'],{undo:true});
prova('region con fine esplicita: contenuto piu corto', B, ['overtype [[1 2 1/4] [1 3 0]] [ [ [1/4 [7200 100]] ] ]'],{undo:true});
prova('resto legato alla nuova? tie prima', B, ['overtype [[1 2 1/4]] [ [ [1/4 [6700 100 1]] ] ]'],{undo:true});
prova('oltre ultima misura', B, ['overtype [[1 3 3/4]] [ [ [1/1 [7200 100]] ] ]'],{undo:true});
prova('contenuto con slot, spezzato da stanghetta', B, ['overtype [[1 1 1/2]] [ [ [1/1 [7200 100 0 [slots [7 pizz] [22 stacc] [20 [auto p <]]]]] ] ]'],{undo:true});
const V='score [numparts 2] [ [ [[4 4] [[1/4 60]]] [1/2 [7200 100]] [1/2 [7400 100]] ] [ [[4 4] []] [1/1 [7600 100]] ] ] [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] [ [[4 4] []] [1/1 [6200 100]] ] ]';
const r=prova('due voci sullo stesso rigo', V, ['overtype [[2 1 1/2]] [ [ [1/4 [6400 100]] ] ]','overtype [[2 1 3/4]] [ [ [1/2 [6500 100]] ] ]'],{undo:true});
console.log(r.testoFinale.slice(0,300));
prova('due voci in un messaggio', V, ['overtype [[1 1 1/4]] [ [ [1/4 [7900 100]] ] [ [1/4 [5500 100]] ] ]'],{undo:true});
prova('misura che non esiste', B, ['overtype [[1 9 0]] [ [ [1/4 [7200 100]] ] ]']);
const F='score [ [ [[8 4] [[1/4 60]]] [2/1 [6000 100]] ] [ [[4 4] []] [1/1 [6700 100]] ] [ [[4 4] []] [-1/1] ] ]';
prova('breve in 8/4', F, []);
prova('breve oltre stanghetta (2 misure 4/4)', F, ['overtype [[1 2 0]] [ [ [2/1 [7200 100]] ] ]']);
for (const d of ['1/64','1/128','3/16','7/16','5/16','1/20','1/28','1/24','3/32'])
 prova('figura '+d, 'score [ [ [[4 4] [[1/4 60]]] [-1/1] ] ]', [`overtype [[1 1 1/4]] [ [ [${d} [7200 100]] ] ]`]);
prova('acciaccatura con overtype', B, ['overtype [[1 1 1/4]] [ [ [g [1/8 [7200 100]]] [1/4 [7400 100]] ] ]'],{undo:true});
prova('punto', B, ['sel chord 1 1 1','symduration = symduration * 3/2'],{undo:true});
prova('tie', B, ['sel note 1 2 1 1','tie 1'],{undo:true});
}
{
const T='score [ [ [[4 4] [[1/4 60]]] -1/1 ] ]';
const w=(m,ts='[4 4]')=>`score [ [ [${ts} [[1/4 60]]] ${m} ] ]`;
prova('tie su stessa altezza', w('[1/4 [6000 100]] [1/4 [6000 100]] [1/2 [6200 100]]'), ['sel chord 1 1 1','tie 1'],{undo:true});
prova('breve 2/1 in 2/1', w('[2/1 [6000 100]]','[2 1]'), []);
prova('breve 4/2', w('[2/1 [6000 100]]','[4 2]'), []);
prova('breve con boxes 2/1', `score [ [ [[8 4] [[1/4 60]] [boxes 2/1]] [2/1 [6000 100]] ] ]`, []);
prova('breve autoparserhythm 0 treehandling 0', w('[2/1 [6000 100]]','[8 4]'), [], {attributi:{autoparserhythm:0,treehandling:0,maketreecompatiblewithts:0}});
prova('longa 4/1', w('[4/1 [6000 100]]','[4 1]'), []);
// durata forzata: sincope 1/8 1/2 1/8.., 3/8 in posizione debole
const F='[1/8 [6000 100]] [3/8 [6200 100]] [1/2 [6400 100]]', G='[1/4 [6000 100]] [1/2 [6200 100]] [1/4 [6400 100]]', H='[1/16 [6000 100]] [1/4 [6200 100]] [3/16 [6300 100]] [1/2 [6400 100]]', I='[1/8 [6000 100]] [1/1 [6200 100]] [-1/8]';
for (const [n,x,t] of [['3/8 debole',F],['sincope 1/2',G],['1/4 dopo 1/16',H],['1/2 e 1/4 legate scritte apposta','[1/4 [6000 100 1]] [1/4 [6000 100]] [1/2 [6200 100]]'],['semiminima puntata a cavallo 5/8','[1/4 [6000 100]] [3/8 [6200 100]]','[5 8]'],['semicroma+semibreve 9/8',I,'[5 4]']]) {
  prova(n+' predefinito', w(x,t), []);
  prova(n+' treehandling 0, compat 0, autoparse 0', w(x,t), [], {attributi:{autoparserhythm:0,treehandling:0,maketreecompatiblewithts:0}});
}
// dopo un comando che riscrive (con attributi forzati) resta?
prova('forzata poi overtype in altra posizione', w('[1/4 [6000 100 1]] [1/4 [6000 100]] [1/2 [6200 100]]'), ['autoparserhythm 0','treehandling 0','overtype [[1 1 1/2]] [ [ [1/4 [7200 100]] ] ]']);
const q=score(); for (const a of ['autoparserhythm','treehandling','maketreecompatiblewithts','syncopationasymratio','syncopationmaxdots','syncopationposdurratio','linearedit','tieassignspitch']) console.log(a,q.leggi(a));
}
{
const T='score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6100 100]] [1/4 [6200 100]] [1/4 [6300 100]] ] [ [[4 4] []] [1/2 [7000 100]] [1/2 [7100 100]] ] ]';
const c=p=>console.log('   ',corto(p.corpo()));
let p=score(T);
const off=['autoparserhythm 0','treehandling 0','maketreecompatiblewithts 0'], on=['autoparserhythm 1','treehandling 3','maketreecompatiblewithts 1'];
console.log('forza 3/8 a 1/8 con attributi spenti'); p.m(...off,'overtype [[1 1 1/8]] [ [ [3/8 [7200 100]] ] ]'); c(p);
console.log('riaccesi'); p.m(...on); c(p); console.log(p.corpo());
console.log('modifica altezza'); p.m('sel chord 1 1 2','cents = cents + 100','unsel all'); c(p);
console.log('overtype nella misura 2'); p.m('overtype [[1 2 1/4]] [ [ [1/4 [7200 100]] ] ]'); c(p);
console.log('undo x3'); p.m('undo','undo','undo'); c(p);
// flag 8
p=score(T); p.m(...off,'overtype [[1 1 1/8]] [ [ [3/8 [7200 100]] ] ]','sel measure 1 1');
console.log('Cmd Shift T', p.tasto('t',3)); p.m('unsel all',...on); console.log(p.corpo()); c(p);
p.m('sel chord 1 1 2','cents = cents + 100','unsel all'); c(p);
p.m('overtype [[1 2 1/4]] [ [ [1/4 [7200 100]] ] ]'); c(p);
const t=p.tutto(); const q=score(t); console.log('riaperto con attributi di partenza'); c(q); console.log(q.corpo());
// solo flag 8 senza cambiare attributi
const L=t2=>score(t2);
console.log('blocco scritto nella llll'); let z=L('score [ [ [[4 4] [[1/4 60]]] [1/8 [6000 100]] [3/8 [7200 100]] [1/4 [6200 100]] [1/4 [6300 100]] 8 ] ]'); c(z); console.log(z.corpo());
console.log('livello scritto a mano'); z=L('score [ [ [[4 4] [[1/4 60]]] [[1/8 [6000 100]] [3/8 [7200 100]]] [1/4 [6200 100]] [1/4 [6300 100]] ] ]'); c(z);
z=L('score [ [ [[4 4] [[1/4 60]]] [[leveltype 1] [1/8 [6000 100]] [3/8 [7200 100]]] [1/4 [6200 100]] [1/4 [6300 100]] ] ]'); c(z);
z.m('overtype [[1 1 3/4]] [ [ [1/4 [7200 100]] ] ]'); c(z);
z=L('score [ [ [[4 4] [[1/4 60]]] [1/8 [6000 100]] [3/8 [7200 100]] [1/4 [6200 100]] [1/4 [6300 100]] 8 ] ]'); z.m('overtype [[1 1 3/4]] [ [ [1/4 [7200 100]] ] ]'); c(z);
}
{
const w=(m,ts='[4 4]')=>`score [ [ [${ts} [[1/4 60]]] ${m} ] ]`;
const M='[1/4 [6100 100]] [1/4 [6300 100]] [1/4 [6600 100]] [1/4 [7000 100]]';
for (const a of ['respell','sel note 1 1 1 1 ; name']) 0;
prova('alterazioni: nomi scritti nella llll', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/4 [Fb5 100]] [1/4 [Cn5 100]]'), []);
prova('pitch Db5 su selezione', w(M), ['sel chord 1 1 1','pitch = Db5'],{undo:true});
prova('pitch Db5 senza =', w(M), ['sel chord 1 1 1','pitch Db5'],{undo:true});
prova('C# forzato poi trasposto', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/2 [Eb5 100]]'), ['sel all','cents = cents + 200']);
prova('trasposto con pitch', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/2 [Eb5 100]]'), ['sel all','pitch = pitch + D0']);
prova('nome scelto e poi keys', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/4 [Eb5 100]] [1/4 [6100 100]]'), ['keys D']);
prova('nome scelto e accidentalspreferences 2', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/4 [Eb5 100]] [1/4 [6100 100]]'), ['accidentalspreferences 2']);
prova('overtype vicino non tocca il nome', w('[1/4 [Db5 100]] [1/4 [C#5 100]] [1/4 [Eb5 100]] [1/4 [6100 100]]'), ['overtype [[1 1 3/4]] [ [ [1/4 [Gb5 100]] ] ]','respell']);
prova('forcellate rare', w('[1/4 [Cb5 100]] [1/4 [B#4 100]] [1/4 [Fx5 100]] [1/4 [Bbb4 100]]'), []);
prova('quarti di tono', w('[1/4 [Cq5 100]] [1/4 [C+5 100]] [1/4 [D-5 100]] [1/4 [6050 100]]'), [],{attributi:{tonedivision:4}});
}
