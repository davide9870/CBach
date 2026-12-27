// banco.mjs — banco di prova per l'indagine sull'editor in stile Dorico.
// Usa il motore già compilato della skill cbach, senza modificarlo:
//   CBACH=/percorso/cbach node passo.mjs
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const CBACH = process.env.CBACH ?? '/tmp/alpha/cbach';
const { avviaNode } = await import(pathToFileURL(join(CBACH, 'strumenti/motore-node.mjs')).href);
const zitto = console.error; console.error = () => {};
export const motore = await avviaNode(join(CBACH, 'app')); console.error = zitto;
const { leggiBrano, unisci } = await import(pathToFileURL(join(CBACH, 'app/condividi.js')).href);

let avvisi = [], uscite = [];
motore.su('console', (o, livello, testo) => { if (livello) avvisi.push(testo); });
motore.su('uscita', (o, n, testo) => uscite.push(testo));

// Toglie dai livelli ritmici ciò che non cambia la musica.
export const pulisci = (t) => t.replace(/\[ ?leveltype \d+ ?\] ?/g, '').replace(/(\d)\.(?=[ \]])/g, '$1').replace(/\s+/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']').trim();

// Lettura breve di uno score: V1: [4 4] 1/4:6000~ (…) | … ; ~ è la legatura di valore, () un livello ritmico, g() acciaccature.
export function parse(t){const toks=t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s\[\]]+/g)||[];let i=0;const f=()=>{const a=[];while(i<toks.length){const x=toks[i++];if(x==='[')a.push(f());else if(x===']')return a;else a.push(x);}return a;};return f();}
export const S=a=>Array.isArray(a)?'['+a.map(S).join(' ')+']':a;
const chord=c=>{const d=c[0];if(!Array.isArray(c[1]))return d; const ns=c.slice(1).filter(Array.isArray).map(n=>typeof n[0]==='string'&&/^(slots|name|graphic|breakpoints)$/.test(n[0])?'<'+S(n)+'>':n[0]+(n[2]==='1'?'~':'')+n.slice(3).filter(Array.isArray).map(x=>'{'+S(x).slice(1,-1)+'}').join(''));return d+':'+ns.join('+');};
const item=e=>{if(!Array.isArray(e))return ''; if(typeof e[0]==='string'&&e[0]==='g')return 'g('+e.slice(1).map(item).filter(Boolean).join(' ')+')'; if(typeof e[0]==='string')return chord(e); return '('+e.map(item).filter(Boolean).join(' ')+')';};
const meas=m=>{const [ts,tempi,...sp]=m[0]||[];return S(ts||[])+(tempi&&tempi.length?S(tempi):'')+sp.map(S).join('')+' '+m.slice(1).map(item).filter(Boolean).join(' ');};
export const corto=t=>{const a=parse(t).slice(1);return a.filter(Array.isArray).map((v,k)=>`V${k+1}: `+v.filter(Array.isArray).map(meas).join(' | ')).join('\n         ');};

export function score(testo, attributi = {}, tipo = 'score') {
  const o = motore.crea(tipo); motore.misura(o, 1400, 400);
  for (const [n, v] of Object.entries(attributi)) motore.cambia(o, n, String(v));
  const p = {
    o,
    m(...messaggi) {
      const tutti = { errori: [], avvisi: [], uscite: [] };
      for (const x of messaggi) {
        avvisi = []; uscite = [];
        const r = motore.invia(o, 0, x); motore.avanza(600); motore.disegna(o);
        if (r.esito) tutti.errori.push(`${x}: ${r.errore}`);
        tutti.avvisi.push(...avvisi); tutti.uscite.push(...uscite);
      }
      return tutti;
    },
    corpo: () => pulisci(leggiBrano(motore, o).corpo),
    tutto: () => unisci(leggiBrano(motore, o)),
    leggi: (a) => motore.leggi(o, a), cambia: (a, v) => motore.cambia(o, a, String(v)),
    tasto: (c, mod = 0) => { const codice = typeof c === 'number' ? c : c.charCodeAt(0); const r = motore.tasto(o, codice, mod, codice); motore.avanza(600); motore.disegna(o); return r; },
    fine: () => motore.distruggi(o),
  };
  if (testo) { const r = p.m(testo); p.inizio = r; }
  return p;
}

// Una prova stampata: titolo, messaggi, prima, dopo, avvisi, e un undo alla fine.
export function prova(titolo, testo, messaggi, { attributi, undo = false } = {}) {
  const p = score(testo, attributi), prima = p.corpo(), c = (t) => corto(t);
  const r = p.m(...messaggi), dopo = p.corpo();
  console.log(`\n### ${titolo}\n  messaggi: ${messaggi.join(' ; ')}\n  prima: ${c(prima)}\n  dopo:  ${c(dopo)}${dopo === prima ? '   (NON CAMBIA)' : ''}`);
  if (r.errori.length) console.log('  errori:', r.errori.join(' | '));
  if (r.avvisi.length) console.log('  avvisi:', [...new Set(r.avvisi)].join(' | '));
  if (r.uscite.length) console.log('  uscite:', r.uscite.join(' | ').slice(0, 600));
  if (undo) { p.m('undo'); console.log(`  dopo un undo: ${p.corpo() === prima ? 'come prima' : c(p.corpo())}`); }
  const testoFinale = p.tutto(); p.fine(); return { prima, dopo, testoFinale, ...r };
}

// ---- Riscrittura lineare: la musica di una voce come elenco di eventi, per farla scorrere.
export const raz = (s) => { const [a, b = 1] = String(s).split('/').map(Number); return [a, b]; };
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
export const piu = ([a, b], [c, d]) => { const n = a * d + c * b, m = b * d, g = mcd(n, m) || 1; return [n / g, m / g]; };
export const meno = (x, [c, d]) => piu(x, [-c, d]);
export const segno = ([a]) => Math.sign(a);
export const testoRaz = ([a, b]) => (b === 1 ? `${a}/1` : `${a}/${b}`);
export function misure(p, voce = 1) {
  return parse(p.corpo()).slice(1).filter(Array.isArray)[voce - 1].filter(Array.isArray).map((m) => {
    const [num, den] = m[0][0], n = Array.isArray(num) ? num.reduce((a, x) => a + Number(x), 0) : Number(num);
    const eventi = [];
    // Un gruppo di acciaccature sta attaccato all'accordo che segue.
    const scendi = (l) => { for (const e of l) if (Array.isArray(e)) {
      if (e[0] === 'g') eventi.push({ g: true, dur: [0, 1], testo: S(e) });
      else if (typeof e[0] === 'string') eventi.push({ dur: raz(e[0].replace('-', '')), pausa: e[0][0] === '-', testo: S(e) });
      else scendi(e);
    } };
    scendi(m.slice(1)); return { durata: piu([0, 1], [n, Number(den)]), info: S(m[0]), eventi };
  });
}
