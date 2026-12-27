// musicxml.mjs — che cosa finisce nel file MusicXML e che cosa resta riaprendo.
import { corto, motore, score } from './banco.mjs';
import { writeFileSync } from 'node:fs';

const CBACH = process.env.CBACH ?? '/tmp/alpha/cbach';
const USCITA = process.env.USCITA ?? '/tmp';
{
const P=await import(CBACH + '/app/esporta.js');
const custom='[articulationinfo [ [fullname stress] [shortname stress] [font Bravura] [basept 24] [position abovenote] [mainchar 58550] [xmlarticulations stress] ] [ [fullname respiro] [shortname respiro] [font Bravura] [basept 24] [position abovenote] [mainchar 58574] [xmlarticulations breath-mark] ] ]';
const s=(x)=>`[slots ${x}]`;
const T=`score [clefs G F] [keys D D] ${custom} [ [ [[4 4] [[1/4 72]] [barline t]] [1/4 [6000 100 0 ${s('[22 acc] [20 [auto p <]]')}]] [1/4 [Eb5 100 0 ${s('[22 stacc ferm] [24 "sul pont."]')}]] [1/4 [6400 100 0 ${s('[20 [auto f =]] [22 stress] [21 la]')}]] [1/4 [6500 100 0 ${s('[22 tr respiro] [7 pizz]')}]] ] [ [[[2 2 3] 8] [[1/4 60 0 1]] [barline d]] [2/8 [6700 100]] [2/8 [6700 100 0 ${s('[22 umord]')}]] [3/8 [6700 100]] ] [ [[4 4] [[1/4 120]] [barline f]] [[1/12 [7200 100]] [1/12 [7200 100]] [1/12 [7200 100]]] [g [1/8 [7100 100]]] [1/4 [Cb5 100 0 ${s('[22 mart port]')}]] [1/2 [7900 100 0 ${s('[22 grupp]')}]] ] ] [ [ [[4 4] [[1/4 72]]] [1/1 [4800 100]] ] [ [[[2 2 3] 8] [[1/4 60 0 1]]] [7/8 [4800 100]] ] [ [[4 4] [[1/4 120]]] [1/1 [4800 100]] ] ]`;
const p=score(T); console.log(p.inizio.avvisi,p.inizio.errori); p.m('addmarker [1 2 0] Lento','addmarker [1 3 1/2] rit.');
writeFileSync(`${USCITA}/prova.musicxml`,P.esporta(motore,p.o,'musicxml',''));
}
{
const P=await import(CBACH + '/app/esporta.js'); const d=new TextDecoder();
let p=score('score [numparts 2] [ [ [[4 4] [[1/4 60]]] [1/2 [6900 100]] [1/2 [7600 100]] ] [ [[4 2] []] [2/1 [6900 100]] ] ] [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100]] ] [ [[4 2] []] [1/128 [6000 100]] [1/128 [6000 100]] [-1/64] [-1/32] [-15/16] [-1/1] ] ]');
p.m('sel chord 1 1 1','glissando','unsel all','addmarker [1 2 0] Lento'); const x=d.decode(P.esporta(motore,p.o,'musicxml',''));
for (const t of ['part id','voice','staff','slide','glissando','words','breve','128th','rehearsal']) console.log(t,(x.match(new RegExp(t,'g'))||[]).length); console.log(x.match(/<slide[^>]*>/g));
// salvataggio: che cosa resta nella llll riaperta con attributi di partenza
p=score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100 0 [slots [24 "sul pont."] [22 stress]]]] ] ]',{thinannotations:2}); p.m('[articulationinfo [ [fullname stress] [shortname stress] [font Bravura] [mainchar 58550] ]]','clefs F','keys D','addmarker [1 1 0] Lento','setmeasureparameters 1 [barline t]','numparts 1');
const t=p.tutto(); console.log('articulationinfo nel file:',/articulationinfo[^\n]{0,120}/.exec(t)?.[0]); const q=score(t); console.log('riaperto:',q.leggi('clefs'),q.leggi('keys'),'thinannotations',q.leggi('thinannotations'),'| marker',/markers.{0,90}/.exec(q.tutto())?.[0],'|',/articulationinfo/.test(q.tutto())); console.log(q.corpo());
}
{
const P=await import(CBACH + '/app/esporta.js'); const d=new TextDecoder();
for (const op of ['','@glissandi 1','@directionslots 7']) { const p=score('score [ [ [[4 4] [[1/4 60]]] [1/2 [6900 100 0 [slots [7 pizz]]]] [1/2 [7600 100]] ] ]'); p.m('sel chord 1 1 1','glissando'); if(!op) console.log(p.corpo()); const x=d.decode(P.esporta(motore,p.o,'musicxml',op)); console.log(op, 'slide', /<slide/.test(x),'gliss',/gliss/.test(x),'words',/<words>.*?<\/words>/.exec(x)?.[0]); }
// azione fallita a metà: un undo riporta indietro e il passo vecchio resta
const T='score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [3/4 [6200 100]] ] ]'; const p=score(T); const s0=corto(p.corpo()); p.m('overtype [[1 1 0]] [ [ [1/4 [5000 100]] ] ]'); const s1=corto(p.corpo());
p.m('slice [1 1 1/2]'); p.m('overtype [[1 9 0]] [ [ [1/4 [5000 100]] ] ]'); p.m('undo'); console.log('ritorno dopo errore a metà:', corto(p.corpo())===s1); p.m('undo'); console.log('passo vecchio ancora annullabile:', corto(p.corpo())===s0);
// nota divisa dalla stanghetta: cambiare altezza a tutta la catena
const q=score('score [ [ [[4 4] [[1/4 60]]] [3/4 [6000 100]] [1/4 [6200 100 1]] ] [ [[4 4] []] [1/4 [6200 100]] [3/4 [6000 100]] ] ]'); q.m('sel chord 1 1 2','cents = cents + 200'); console.log('altezza a un solo pezzo:',corto(q.corpo())); q.m('undo','sel chord 1 1 2','sel chord 1 2 1','cents = cents + 200'); console.log('a tutta la catena:',corto(q.corpo()));
// salto: anche la misura bloccata accetta scorrimento? tempi e marker
const z=score('score [ [ [[4 4] [[1/4 60]]] [1/8 [6000 100]] [3/8 [6100 100]] [1/2 [6200 100]] 8 ] [ [[4 4] []] [1/1 [6700 100]] ] ]'); z.m('overtype [[1 1 0]] [ [ [1/8 [7200 100]] [1/8 [6000 100]] [3/8 [6100 100]] [1/2 [6200 100]] ] ]'); console.log('misura bloccata riscritta:',corto(z.corpo()),'|',/ 8\] \[\[\[4 4\]/.test(z.corpo())?'blocco rimasto':'blocco?');
// articolazione che non cade due volte con slice
const w=score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100 0 [slots [22 acc] [20 [auto p <]] [24 dolce]]]] ] ]'); w.m('slice [1 1 1/2]'); console.log('forbici:',corto(w.corpo()));
}
