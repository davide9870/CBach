// Uso: node prove/dorico/confronto.mjs brano.dorico brano.musicxml     (APP come in prove/editor/banco.mjs)
// Il .dorico importato in bach.score, riletto da bach, contro il MusicXML esportato da Dorico dallo stesso brano:
// metri, tempi, chiavi, note (altezza, nome, inizio, durata totale, figure scritte), acciaccature, gruppi, segni.
import { readFileSync } from 'node:fs';
import { modulo, motore, score } from '../editor/banco.mjs';
const [, , dorico, xml] = process.argv, { importa } = await modulo('dorico/importa.js'), { spezza } = await modulo('editor/mostrato.js');
const s = score(), esito = await importa(s.base, new Uint8Array(readFileSync(dorico))); console.log(esito.avviso);

// ---- MusicXML: basta un lettore minimo, il file lo scrive Dorico.
function leggiXml(t) {
  const radice = { n: '', a: {}, f: [], t: '' }, pila = [radice];
  for (const m of t.replace(/<!--[^]*?-->|<\?[^]*?\?>|<!DOCTYPE[^>]*>/g, '').matchAll(/<(\/?)([\w-]+)([^>]*?)(\/?)>|([^<]+)/g)) {
    if (m[5]) { pila.at(-1).t += m[5]; continue; } if (m[1]) { pila.pop(); continue; }
    const x = { n: m[2], a: Object.fromEntries([...m[3].matchAll(/([\w:-]+)="([^"]*)"/g)].map((q) => [q[1], q[2]])), f: [], t: '' }; pila.at(-1).f.push(x); if (!m[4]) pila.push(x);
  }
  return radice;
}
const f = (x, ...k) => { for (const n of k) x = x?.f.find((y) => y.n === n); return x; }, tt = (x, n) => x?.f.filter((y) => y.n === n) ?? [], tx = (x, ...k) => f(x, ...k)?.t.trim() ?? '';
const parti = tt(f(leggiXml(readFileSync(xml, 'utf8')), 'score-partwise'), 'part'), fr = (n) => Math.round(n * 1e6) / 1e6;
const att = { metri: [], tempi: [], chiavi: [], note: [], grazie: [], segni: [] }; let rigo0 = 0;
for (const [ip, p] of parti.entries()) {
  let inizio = 0, div = 1, righi = 1; const legate = new Map();
  tt(p, 'measure').forEach((m, im) => {
    let t = 0, prima = 0, lunga = 0;
    for (const e of m.f) {
      if (e.n === 'attributes') {
        div = Number(tx(e, 'divisions')) || div; righi = Number(tx(e, 'staves')) || righi; const g = f(e, 'time'); if (g && !ip) att.metri.push(`${im + 1} ${tt(g, 'beats').map((x) => x.t).join('+')}/${tx(g, 'beat-type')}`);
        for (const c of tt(e, 'clef')) att.chiavi.push(`${rigo0 + Number(c.a.number ?? 1)} ${fr(inizio + t)} ${tx(c, 'sign')}`);
      } else if (e.n === 'backup') t -= Number(tx(e, 'duration')) / div; else if (e.n === 'forward') t += Number(tx(e, 'duration')) / div;
      else if (e.n === 'direction') {
        const qui = fr(inizio + t + Number(tx(e, 'offset') || 0) / div), v = tx(e, 'voice');
        for (const d of tt(e, 'direction-type')) for (const x of d.f) {
          if (x.n === 'metronome') att.tempi.push(`${qui} ${tx(x, 'beat-unit')}=${tx(x, 'per-minute')}`);
          if (x.n === 'dynamics') att.segni.push(`${qui} ${x.f[0].n}`); if (x.n === 'wedge' && x.a.type !== 'stop') att.segni.push(`${qui} ${x.a.type === 'crescendo' ? '<' : '>'}`);
          if (x.n === 'words') att.segni.push(`${qui} ${x.t.trim()}`); if (x.n === 'octave-shift' && x.a.type !== 'stop') att.segni.push(`${qui} 8va`);
        }
      } else if (e.n === 'note') {
        const accordo = !!f(e, 'chord'), dur = Number(tx(e, 'duration') || 0) / div; if (!accordo) prima = t; const qui = accordo ? prima : t; if (!accordo) t += dur;
        const h = f(e, 'pitch'); if (h) {
          const cents = (Number(tx(h, 'octave')) + 1) * 1200 + { C: 0, D: 200, E: 400, F: 500, G: 700, A: 900, B: 1100 }[tx(h, 'step')] + 100 * Number(tx(h, 'alter') || 0), chi = `${tx(h, 'step')} ${cents}`;
          const pos = fr(inizio + qui), voce = `${ip} ${tx(e, 'voice')} ${chi}`, figura = `${tx(e, 'type')}${'.'.repeat(tt(e, 'dot').length)}`;
          if (f(e, 'grace')) att.grazie.push(`${pos} ${chi} ${figura}${f(e, 'grace').a.slash === 'yes' ? '/' : ''}`);
          else {
            const lega = tt(e, 'tie').map((x) => x.a.type), aperta = lega.includes('stop') && legate.get(voce);
            if (aperta) { aperta.dur += dur; aperta.figure.push(figura); } const n = aperta || { pos, chi, dur, figure: [figura] }; if (!aperta) att.note.push(n);
            if (lega.includes('start')) legate.set(voce, n); else legate.delete(voce);
          }
          for (const z of tt(e, 'notations')) { for (const g of f(z, 'articulations')?.f ?? []) att.segni.push(`${pos} ${g.n}`); for (const g of f(z, 'ornaments')?.f ?? []) if (g.n === 'tremolo') att.segni.push(`${pos} trem${g.t}`); for (const q of z.f) if ((q.n === 'slur' || q.n === 'glissando' || q.n === 'slide') && q.a.type) att.segni.push(`${pos} ${q.n === 'slur' ? 'slur' : 'gliss'} ${q.a.type}`); }
        }
      }
      lunga = Math.max(lunga, t);
    }
    inizio += lunga;
  });
  rigo0 += righi;
}
// ---- bach, riletto dal motore
const mio = { metri: [], tempi: [], chiavi: [], note: [], grazie: [], segni: [] }, musica = s.base.musica(), TIPO = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd' };
const figura = ([n, d]) => { let k = d; while (k % 2 === 0) k /= 2; const q = n / d * k / 2 ** Math.floor(Math.log2(k)), b = 2 ** Math.floor(Math.log2(q) + 1e-9); return `${TIPO[1 / b]}${q / b > 1.4 ? '.' : ''}`; };
const inizi = [0]; for (const m of musica[0]) inizi.push(inizi.at(-1) + 4 * m.durata[0] / m.durata[1]);
const testo = s.base.testo(), dove = (m, p) => fr(inizi[m - 1] + 4 * (([a, b = 1]) => a / b)(String(p).split('/').map(Number)));
musica[0].forEach((m, i) => { const x = `${[m.metro[0]].flat().join('+')}/${m.metro[1]}`; if (!i || x !== `${[musica[0][i - 1].metro[0]].flat().join('+')}/${musica[0][i - 1].metro[1]}`) mio.metri.push(`${i + 1} ${x}`); for (const [u, b, p = '0'] of m.info[1] ?? []) mio.tempi.push(`${dove(i + 1, p)} ${figura(u.split('/').map(Number))}=${Number(b)}`); });
const righi = motore.leggi(s.oggetto, 'numparts').split(' ').map(Number), chiaveDi = motore.leggi(s.oggetto, 'clefs').split(' '), rigoDi = righi.flatMap((n, i) => Array(n).fill(i + 1));
righi.forEach((n, i) => mio.chiavi.push(`${i + 1} 0 ${chiaveDi[rigoDi.indexOf(i + 1)][0]}`));
for (const [, v, m, p, c] of testo.matchAll(/\[ (\d+) (\d+) ([\d/]+) \] clef-(\w+)/g)) { if (/^[GF]$/.test(c)) mio.chiavi.push(`${rigoDi[v - 1]} ${dove(m, p)} ${c}`); else if (c === '8va' && rigoDi.indexOf(rigoDi[v - 1]) === v - 1) mio.segni.push(`${dove(m, p)} 8va`); }
for (const [, m, p, x] of testo.matchAll(/\[ 1 (\d+) ([\d/]+) \] \[ tempotext ("[^"]*"|\S+)/g)) mio.segni.push(`${dove(m, p)} ${x.replace(/"/g, '')}`);
const ART = { stacc: 'staccato', acc: 'accent', port: 'tenuto', mart: 'strong-accent' };
for (const v of musica) {
  const aperte = new Map();
  for (const m of v) for (const a of m.accordi) {
    const pos = fr(inizi[m.misura - 1] + 4 * a.posizione[0] / a.posizione[1]);
    for (const n of a.note) {
      const g = spezza(n.nome).grado, chi = `${'CDEFGAB'[((g % 7) + 7) % 7]} ${n.cents}`; if (a.grazia) { mio.grazie.push(`${pos} ${chi} ${figura(a.durata)}/`); continue; }
      const x = aperte.get(chi) ?? { pos, chi, dur: 0, figure: [] }; if (!aperte.has(chi)) mio.note.push(x); x.dur += 4 * a.durata[0] / a.durata[1]; x.figure.push(figura(a.durata)); if (n.legata) aperte.set(chi, x); else aperte.delete(chi);
      for (const [k, c] of n.slot) {
        const l = c.flat(9).map((q) => q.replace(/"/g, ''));
        if (k === 22) for (const q of l) mio.segni.push(`${pos} ${ART[q] ?? q}`);
        if (k === 24) mio.segni.push(`${pos} ${l.join(' ')}`);
        if (k === 20) for (const q of c) for (const z of q.slice(1)) if (!'=|'.includes(z)) mio.segni.push(`${pos} ${z === '<<' ? '<' : z}`);
        for (const q of c) if (Array.isArray(q)) { if (q[0] === 'inizio') mio.segni.push(`${pos} slur start`); if (q[0] === 'fine') mio.segni.push(`${pos} slur stop`); if (q[0] === 'gliss') { mio.segni.push(`${pos} gliss start`); mio.segni.push(`${fr(pos + 4 * a.durata[0] / a.durata[1])} gliss stop`); } }
      }
    }
  }
}
let male = 0; const riga = (n) => (typeof n === 'string' ? n : `${n.pos} ${n.chi} ${fr(n.dur)} ${n.figure.join('+')}`);
for (const k of Object.keys(att)) {
  const a = att[k].map(riga).sort(), b = mio[k].map(riga).sort(), resto = [...b], persi = a.filter((x) => { const i = resto.indexOf(x); if (i >= 0) resto.splice(i, 1); return i < 0; });
  console.log(`${persi.length || resto.length ? 'NO ' : 'ok '} ${k}: ${a.length - persi.length} di ${a.length} uguali`); if (persi.length) console.log('   solo in Dorico:', persi.join(' | ')); if (resto.length) console.log('   solo in bach:  ', resto.join(' | ')); male += persi.length + resto.length;
}
process.exit(male ? 1 : 0);
