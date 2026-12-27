// posizioni.mjs — da ritmo a pixel, selezione, inserimento lineare di bach.
import { corto, motore, score } from './banco.mjs';

{
const T = 'score [clefs G F] [ [ [[4 4] [[1/4 60] [1/4 120 1/2]]] [1/4 [6000 100]] [1/8 [6200 100]] [1/8 [6200 100]] [1/2 [6400 100]] ] [ [[5 8] [[1/4 90]]] [[1/12 [6700 100]] [1/12 [6700 100]] [1/12 [6700 100]]] [3/8 [6100 100]] ] ] [ [ [[4 4] [[1/4 60] [1/4 120 1/2]]] [1/1 [4800 100]] ] [ [[5 8] [[1/4 90]]] [5/8 [4800 100]] ] ]';
const p=score(T);
const q=(x)=>p.m(x).uscite.concat(p.m(x).avvisi).slice(0,1);
for (const x of ['timetopixel [1 1 0]','timetopixel [1 1 1/8]','timetopixel [1 1 1/4]','timetopixel [1 1 5/16]','timetopixel [1 1 3/8]','timetopixel [1 1 1/2]','timetopixel [1 1 3/4]','timetopixel [1 1 1/1]','timetopixel [1 2 0]','timetopixel [1 2 1/12]','timetopixel [1 2 1/8]','timetopixel [1 2 1/4]','timetopixel [2 1 1/4]','timepoint [1 2 3/8]','timepoint 1000','timepoint [2 2 1/12]']) console.log(x.padEnd(26), q(x));
console.log(q('dumpnotepixelpos')[0].slice(0,900)); console.log(q('dumpmeasurepixelpos')[0]); console.log(q('getdomain'),q('getdomainpixels'));
console.log('andata e ritorno: errore massimo');
const num=(t)=>Number(/(-?[\d.]+)\s*$/.exec(t[0])?.[1]);
let peggio=0; for (let i=0;i<32;i++){ const px=num(q(`timetopixel [1 1 ${i}/32]`)); const t=q(`pixeltotime ${px}`)[0]; if(i<6||i===20) console.log(`${i}/32 -> ${px} -> ${t}`); }
for (const z of ['zoom 50','zoom 200','inscreenmeas 2','vzoom 150','zoom 100']) { p.m(z); console.log(z, q('timetopixel [1 1 1/4]'), q('dumpnotepixelpos')[0].slice(0,60)); }
}
{
const T = 'score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100 0 [slots [22 acc]]]] ] ] [ [ [[4 4] [[1/4 60]]] [1/1 [5000 100]] ] [ [[4 4] []] [1/1 [5200 100]] ] ]';
const m=(p)=>corto(p.corpo());
let p=score(T);
console.log('dumpselection:', p.m('sel chord 1 1 3','dumpselection').uscite.join(' | ').slice(0,500));
console.log('getcurrentchord:', p.m('getcurrentchord').uscite.join('|').slice(0,300));
p.m('unsel all'); console.log('goto timepoint [1 2 1/2]:', p.m('goto timepoint [1 2 1/2]','dumpselection').uscite.join(' | ').slice(0,400));
p.m('unsel all'); console.log('sel chord if:', p.m('sel chord if voice == 1 && measure == 1 && symonset == 1/4','dumpselection').uscite.join('|').slice(0,300));
// inserimento lineare nativo: Ctrl clic (4) sul rigo
function linea(voce, x, y) { motore.mouse(p.o,3,x,y,1,4); motore.mouse(p.o,5,x,y,1,4); motore.avanza(300); motore.disegna(p.o); }
p=score('score [ [ [[4 4] [[1/4 60]]] -1/1 ] [ [[4 4] []] -1/1 ] ]'); const mp=p.m('dumpmeasurepixelpos').uscite; console.log(mp);
linea(1, 80, 60);
const seq=[['5'],['c'],['d'],['4'],['e'],['f'],['.'],['r'],['g']];
for(const [k] of seq){ const u=p.tasto(k); console.log(k,u,m(p)); }
}
{
const m=(p)=>corto(p.corpo()); let p;
function linea(x, y) { motore.mouse(p.o,1,x,y,0,4); motore.mouse(p.o,3,x,y,1,4); motore.mouse(p.o,5,x,y,1,4); motore.avanza(300); motore.disegna(p.o); }
p=score('score [ [ [[4 4] [[1/4 60]]] -1/1 ] [ [[4 4] []] -1/1 ] ]'); linea(220,190);
for(const k of ['5','c','d','4','e','f','.','g','g','a']){ const u=p.tasto(k); console.log('vuoto',k,u,m(p)); }
const F={left:0x110002,right:0x110003};
p=score('score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100]] [1/4 [6200 100]] [1/4 [6400 100]] [1/4 [6500 100]] ] [ [[4 4] []] [1/1 [6700 100]] ] ]'); 
const q=p.m('dumpnotepixelpos').uscite[0]; const x=Number(/notepixelpos \[ \[ \[ [\d.]+ .*?\] \] \[ ([\d.]+)/.exec(q)[1]); linea(x,190); 
for (const [k,mod] of [['5',4],['4',4],['d',0],['3',0],['x',0],['3',8],['4',0],['4',0],['4',0]]){ const u=p.tasto(k,mod); console.log('su Re',mod?`mod${mod}+`:'',k,u,m(p)); }
}
