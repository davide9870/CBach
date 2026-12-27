// scorrimento.mjs — modo inserimento e cambio di metro con la musica che scorre.
import { corto, meno, misure, piu, raz, score, segno, testoRaz } from './banco.mjs';

{
const c=p=>console.log('   ',corto(p.corpo()));
// Modo inserimento: nuovo contenuto in [v m pim], tutto cio' che segue si sposta di "quanto"
function dopo(p,v,m,pim){ const ms=misure(p,v), out=[]; let taglia=null;
  ms.forEach((x,i)=>{ if(i<m-1) return; let t=[0,1]; for(const e of x.eventi){ const fine=piu(t,e.dur);
     if(i===m-1 && segno(meno(pim,t))>0){ if(segno(meno(fine,pim))>0) taglia={e,resto:meno(fine,pim)}; } else out.push(e.testo.replace(/^\[-?[\d/]+/, s=>s)); t=fine; } });
  return {ms,out,taglia}; }
function inserisci(p,v,m,pim,contenuto,quanto){
  const P=raz(pim); const pre=dopo(p,v,m,P); if(pre.taglia) p.m(`slice [${v} ${m} ${pim}]`);
  const {ms,out}=dopo(p,v,m,P);
  // coda di sole pause: si toglie, poi si vede se serve una misura
  while(out.length&&/^\[-/.test(out.at(-1))) out.pop();
  let len=raz(quanto); for(const t of out) len=piu(len,/^\[g/.test(t)?[0,1]:raz(/^\[(-?[\d/]+)/.exec(t)[1].replace('-','')));
  let posto=[0,1]; ms.forEach((x,i)=>{ if(i>=m-1) posto=piu(posto,x.durata); }); posto=meno(posto,P);
  const msg=[]; let ultima=ms.at(-1); while(segno(meno(len,posto))>0){ msg.push(`appendmeasure ${v} [${ultima.info}]`); posto=piu(posto,ultima.durata); }
  msg.push(`overtype [[${v} ${m} ${pim}]] [ [ ${contenuto} ${out.join(' ')} ] ]`);
  return {msg, r:p.m(...msg)};
}
const T=`score [ [ [[4 4] [[1/4 60]]] [1/4 [6000 100 0 [slots [22 acc] [20 [auto p <]]]]] [1/4 [6200 100 0 [slots [7 pizz]]]] [1/2 [6400 100]] ]
 [ [[3 4] []] [[1/12 [6500 100]] [1/12 [6600 100]] [1/12 [6700 100 0 [slots [22 stacc]]]]] [g [1/8 [7400 100]]] [1/4 [6900 100]] [1/4 [7000 100 1]] ] [ [[5 8] []] [1/8 [7000 100]] [1/4 [7100 100 0 [slots [20 [auto f =]]]]] [1/4 [7200 100]] ] ]`;
let p=score(T); c(p);
let r=inserisci(p,1,1,'1/4','[1/4 [8400 100]]','1/4'); console.log(r.msg.join('\n'),r.r.errori,r.r.avvisi); c(p);
p=score(T); r=inserisci(p,1,1,'1/8','[1/8 [8400 100]]','1/8'); console.log(r.r.errori,r.r.avvisi); c(p);
p=score(T); r=inserisci(p,1,1,'1/4','[1/12 [8400 100]]','1/12'); console.log('\ninserisco 1/12: terzine sfasate',r.r.errori,r.r.avvisi); c(p);
// cambio metro 4/4 -> 5/8 con musica che scorre
function metro(p,v,m,ts){ const {ms,out}=dopo(p,v,m,[0,1]); p.m(`sel measure ${v} ${m}`,`measureinfo ${ts}`,'unsel all'); let posto=[0,1]; const ms2=misure(p,v); ms2.slice(m-1).forEach(x=>posto=piu(posto,x.durata));
 let len=[0,1]; for(const t of out) len=piu(len,/^\[g/.test(t)?[0,1]:raz(/^\[(-?[\d/]+)/.exec(t)[1].replace('-',''))); let n=0; while(segno(meno(len,posto))>0){ p.m(`appendmeasure ${v} [[${ts}]]`); posto=piu(posto,misure(p,v).at(-1).durata); n++; }
 const r=p.m(`overtype [[${v} ${m} 0]] [ [ ${out.join(' ')} ] ]`); return {n,...r}; }
p=score('score [ [ [[4 4] [[1/4 60]]] [1/1 [6000 100 0 [slots [22 acc]]]] ] [ [[4 4] []] [1/2 [6200 100]] [1/2 [6400 100]] ] ]');
console.log('\nmetro solo measureinfo'); p.m('sel measure 1 1','measureinfo [5 8]'); c(p); p.m('undo'); c(p);
console.log('metro con scorrimento',metro(p,1,1,'[5 8]')); c(p);
}
