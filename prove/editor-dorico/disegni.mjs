// disegni.mjs — i fogli PNG.
import { foglio } from './immagini.mjs';

const USCITA = process.env.USCITA ?? '/tmp';
{
const w=(m,ts='[4 4]',h='')=>`score ${h} [ [ [${ts} [[1/4 60]]] ${m} ] ]`;
const A=['acc','mart','stacc','port','staccmo','portstacc','accstacc','accport','martstacc','ferm','tr','grupp','umord','dmord','mmord','ubow','dbow','lhpiz'];
const n=(l)=>l.map((a,i)=>`[1/4 [6900 100 0 [slots [22 ${a}]]]]`);
const mis=(l)=>`score [ ${[0,1,2,3,4].map(k=>`[ [[4 4] ${k?'[]':'[[1/4 60]]'}] ${n([...l,'','',''].slice(k*4,k*4+4)).join(' ').replaceAll('[slots [22 ]]','')} ]`).join(' ')} ]`;
const custom=`[articulationinfo [ [fullname stress] [shortname stress] [font Bravura] [basept 24] [position abovenote] [mainchar 58550] [flippedchar 58551] [options outsidestaff centerovernote] [xmlarticulations stress] ]]`;
await foglio(`${USCITA}/i1.png`,[
 {titolo:'22 articolazioni native, due a due',messaggi:[mis(A)]},
 {titolo:'due nello stesso slot: acc + stacc ; port + stacc ; acc + port',messaggi:[w(`${['acc stacc','port stacc','acc port','ferm acc'].map(a=>`[1/4 [7200 100 0 [slots [22 ${a}]]]]`).join(' ')}`)]},
 {titolo:'nome inventato "pippo" e "stress" senza definizione',messaggi:[w(`[1/4 [7200 100 0 [slots [22 pippo]]]] [1/4 [7200 100 0 [slots [22 stress]]]] [1/2 [7200 100]]`)]},
 {titolo:'stress definito con articulationinfo (Bravura)',messaggi:[w(`[1/4 [7200 100 0 [slots [22 stress]]]] [1/4 [6400 100 0 [slots [22 stress acc]]]] [1/2 [7200 100]]`,'[4 4]',custom)]},
 {titolo:'durate forzate: albero bloccato (8), attributi di partenza; sotto con attributi normali',messaggi:[w(`[1/8 [6000 100]] [3/8 [7200 100]] [1/8 [6200 100]] [1/8 [6300 100]] [1/4 [6300 100]] 8`)]},
 {titolo:'  la stessa musica senza blocco',messaggi:[w(`[1/8 [6000 100]] [3/8 [7200 100]] [1/8 [6200 100]] [1/8 [6300 100]] [1/4 [6300 100]]`)]},
 {titolo:'breve in 4/2; breve 8/4 (divisa); 1/128',messaggi:[`score [ [ [[4 2] [[1/4 60]]] [2/1 [6900 100]] ] [ [[8 4] []] [2/1 [6900 100]] ] [ [[1 4] []] [1/128 [6900 100]] [1/128 [6900 100]] [1/64 [6900 100]] [1/32 [6900 100]] [3/16 [6900 100]] ] ]`]},
]);
}
{
const Q=(s='')=>`[1/4 [6900 100 0${s?` [slots ${s}]`:''}]]`;
const M=(...n)=>`[ [[4 4] []] ${n.join(' ')} ]`, M1=(...n)=>`[ [[4 4] [[1/4 60]]] ${n.join(' ')} ]`;
const sc=(h,...m)=>`score ${h} [ ${m.join(' ')} ]`;
const quattro=[Q(),Q(),Q(),Q()];
await foglio(`${USCITA}/i2.png`,[
 {titolo:'clefs: G, Alto, F8vb, Percussion (4 voci)',alta:260,messaggi:[`score [clefs G Alto F8vb Percussion] ${Array(4).fill(`[ ${M1(...quattro)} ]`).join(' ')}`]},
 {titolo:'keys D (voce 1) Bbm (voce 2), clefs G F',alta:180,messaggi:[`score [clefs G F] [keys D Bbm] [ ${M1(...quattro)} ] [ ${M1(...quattro)} ]`]},
 {titolo:'tempi: 72; 3/8=40 a metà; accelerando verso 120; metro 2+2+3/8 e 5/8',messaggi:[`score [ [ [[4 4] [[1/4 72] [3/8 40 1/2]]] ${quattro.join(' ')} ] [ [[[2 2 3] 8] [[1/4 60 0 1]]] [7/8 [6900 100]] ] [ [[5 8] [[1/4 120]]] [5/8 [6900 100]] ] ]`]},
 {titolo:'marker legati alla misura: Lento (mis. 1), rit. (mis. 2 dopo 1/2), con showmarkers',messaggi:[sc('',M1(...quattro),M(...quattro)),'addmarker [1 1 0] Lento','addmarker [1 2 1/2] rit.']},
 {titolo:'stanghette: a n d p t s f h k i',larga:1050,messaggi:[sc('',...['a','n','d','p','t','s','f','h','k','i'].map((b,i)=>`[ [[1 4] ${i?'[]':'[[1/4 60]]'} [barline ${b}]] ${Q()} ]`))]},
 {titolo:'dinamiche: [auto p <] poi [auto f =] ; [20 [0. mf =]]; > ; niente; "p<f" sulla stessa nota lunga',messaggi:[sc('',M1(Q('[20 [auto p <]]'),Q(),Q('[20 [auto f >]]'),Q('[20 [auto pp =]]')),`[ [[4 4] []] [1/1 [6900 100 0 [slots [20 [0. p <] [1. f =]]]]] ]`,M(Q('[20 [auto sfz =]]'),Q('[20 [auto mf <]]'),Q(),Q()),M(Q(),Q('[20 [auto ff =]]'),Q(),Q()))]},
 {titolo:'annotazione (slot 24) ripetuta su 4 note: thinannotations 0',messaggi:[sc('',M1(...Array(4).fill(Q('[24 "sul pont."]'))),M(...Array(4).fill(Q('[24 ord.]')),))]},
 ...[1,2,3].map(k=>({titolo:`  thinannotations ${k}`,attributi:{thinannotations:k},messaggi:[sc('',M1(...Array(4).fill(Q('[24 "sul pont."]'))),M(...Array(2).fill(Q('[24 "sul pont."]')),Q(),Q()))]})),
 {titolo:'slot 7 (testo): si vede? poi con bgslots 7',messaggi:[sc('',M1(Q('[7 pizz.]'),Q(),Q(),Q()),M(...quattro))]},
 {titolo:'  bgslots 7',attributi:{bgslots:7},messaggi:[sc('',M1(Q('[7 pizz.]'),Q(),Q(),Q()),M(...quattro))]},
 {titolo:'linkannotationtoslot 7',messaggi:[sc('',M1(Q('[7 pizz.]'),Q(),Q(),Q()),M(...quattro)),'linkannotationtoslot 7']},
 {titolo:'glissando, trillo su nota lunga (durata), lyrics',messaggi:[sc('',M1('[1/2 [6900 100]]','[1/2 [7600 100]]'),`[ [[4 4] []] [1/1 [7600 100 0 [slots [22 tr] [21 la]]]] ]`),'sel chord 1 1 1','glissando','unsel all']},
],{alta:130});
}
{
const Q=(n='6900',s='')=>`[1/4 [${n} 100 0${s?` [slots ${s}]`:''}]]`;
const M=(...n)=>`[ [[4 4] []] ${n.join(' ')} ]`, M1=(...n)=>`[ [[4 4] [[1/4 60]]] ${n.join(' ')} ]`, sc=(h,...v)=>`score ${h} ${v.map(m=>`[ ${m.join(' ')} ]`).join(' ')}`;
const art=(nome,cp,extra='')=>`[ [fullname ${nome}] [shortname ${nome}] [font Bravura] [basept 24] [mainchar ${cp}] [flippedchar ${cp}] ${extra} ]`;
const A=(p,o='')=>`[articulationinfo ${art('stress',58550,`[position ${p}] ${o}`)} ${art('respiro',58574,`[position ${p}] ${o}`)} ${art('cesura',58577,`[position ${p}] ${o}`)} ${art('coronabreve',58564,`[position ${p}] ${o}`)} ${art('coronalunga',58566,`[position ${p}] ${o}`)} ]`;
const mus=[M1(Q('7200','[22 stress]'),Q('6400','[22 stress]'),Q('7200','[22 respiro]'),Q('6400','[22 respiro]')),M(Q('7200','[22 cesura]'),Q('7200','[22 coronabreve]'),Q('6400','[22 coronalunga]'),Q('7200','[22 lhpiz]'))];
const casi=[];
for (const pos of ['abovenote','stemsidenearnotehead','noteside']) casi.push({titolo:`articolazioni definite da noi, position ${pos}: stress, respiro, cesura, corone; ultima nota: lhpiz nativo`,messaggi:[sc(A(pos),mus)]});
casi.push({titolo:'abovenote con mainyshift 0, mainheight 6, outsidestaff',messaggi:[sc(A('abovenote','[mainheight 6] [mainycenter 3] [flippedheight 6] [option outsidestaff]'),mus)]});
casi.push({titolo:'come sopra con November',attributi:{notationfont:'November for bach',articulationsfont:'November for bach'},messaggi:[sc('',[M1(Q('7200','[22 lhpiz]'),Q('7200','[22 acc]'),Q(),Q())])]});
casi.push({titolo:'glissando con showdurations 1',attributi:{showdurations:1},messaggi:[sc('',[M1('[1/2 [6900 100]]','[1/2 [7600 100]]'),M(Q(),Q(),Q(),Q())]),'sel chord 1 1 1','glissando','unsel all']});
casi.push({titolo:'due voci su un rigo (numparts 2), gambi, dopo overtype in voce 2; pause',messaggi:[sc('[numparts 2]',[M1(Q('7600'),Q('7700'),'[1/2 [7900 100]]')],[M1('[1/1 [6400 100]]')]),'overtype [[2 1 1/4]] [ [ [1/4 [6200 100]] ] ]']});
casi.push({titolo:'dinamica inventata xyz; stanghetta z; chiave pippo',messaggi:[sc('',[M1(Q('6900','[20 [auto xyz =]]'),Q(),Q(),Q()),M(Q(),Q(),Q(),Q())]),'setmeasureparameters 1 [barline z]']});
casi.push({titolo:'clefs FG: la stessa voce passa da un rigo all’altro secondo l’altezza',alta:190,messaggi:[sc('[clefs FG]',[M1(Q('7200'),Q('6700'),Q('5500'),Q('4800')),M(Q('4800'),Q('5500'),Q('6700'),Q('7200'))])]});
casi.push({titolo:'bequadro: C#5 C5 nella stessa misura e nella misura dopo; sotto cautionaryaccidentals 1',messaggi:[sc('',[M1(Q('C#5'),Q('C5'),Q('Db5'),Q('D5')),M(Q('C5'),Q('D5'),Q('C5'),Q('B4'))])]});
casi.push({titolo:'  cautionaryaccidentals 1',attributi:{cautionaryaccidentals:1},messaggi:[sc('',[M1(Q('C#5'),Q('C5'),Q('Db5'),Q('D5')),M(Q('C5'),Q('D5'),Q('C5'),Q('B4'))])]});
casi.push({titolo:'ritornelli come marker «|:» e «:|» legati alla misura',messaggi:[sc('',[M1(Q(),Q(),Q(),Q()),M(Q(),Q(),Q(),Q()),M(Q(),Q(),Q(),Q())]),'addmarker [1 2 0] "|:"','addmarker [1 3 0] ":|"','addmarker [1 3 0] "1."']});
await foglio(`${USCITA}/i3.png`,casi,{alta:125});
}
