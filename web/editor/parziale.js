// parziale.js — lavorare solo sulle misure cambiate di un testo «score …».
import { leggi } from '../script/llll.js';
const blocchi = (t, da, a) => {
  const l = []; let p = 0, i0 = 0;
  for (let i = da; i < a; i++) { const c = t.charCodeAt(i);
    if (c === 92) i++; else if (c === 34 && (t[i - 1] === ' ' || t[i - 1] === '[')) { for (i++; i < a && t[i] !== '"'; i++) if (t[i] === '\\') i++; }
    else if (c === 91) { if (!p++) i0 = i; } else if (c === 93 && !--p) l.push([i0, i + 1]); }
  return l;
};
const recenti = new Map();
// { testa, voci: [{ testo, misure: [testo, …], chiude }] }: ciò che viene prima della prima voce, e le voci.
export function dividi(t) {
  let d = recenti.get(t); if (d) return d;
  const l = blocchi(t, 0, t.length); let k = 0; while (k < l.length && /^\[\s*[a-z]/i.test(t.slice(l[k][0], l[k][0] + 20))) k++;
  d = { testa: t.slice(0, l[k]?.[0] ?? t.length), voci: l.slice(k).map(([a, b]) => { const m = blocchi(t, a + 1, b - 1); return { testo: t.slice(a, b), misure: m.map(([x, y]) => t.slice(x, y)), chiude: t.slice(m.length ? m.at(-1)[1] : a + 1, b).trim() }; }) };
  if (recenti.size > 11) recenti.delete(recenti.keys().next().value); recenti.set(t, d); return d;
}
export const unisciVoci = (d) => d.testa + d.voci.map((v) => `[ ${v.misure.join(' ')} ${v.chiude}`).join(' ');
// Gli indirizzi [voce, misura] da 0 delle misure diverse, o null se è cambiato altro o sono troppe.
export function diverse(a, b, massimo = 24) {
  if (a.testa !== b.testa || a.voci.length !== b.voci.length) return null; const l = [];
  for (let v = 0; v < a.voci.length; v++) {
    const p = a.voci[v], q = b.voci[v]; if (p.testo === q.testo) continue; if (p.misure.length !== q.misure.length || p.chiude !== q.chiude) return null;
    for (let m = 0; m < p.misure.length; m++) if (p.misure[m] !== q.misure[m]) { if (info(p.misure[m]) !== info(q.misure[m])) return null; l.push([v, m]); if (l.length > massimo) return null; }
  }
  return l;
}
const info = (m) => { const [a, b] = blocchi(m, 1, m.length - 1)[0]; return m.slice(a, b); };
// Lo stesso brano con le sole misure scelte: le altre restano senza note, con il loro metro; le voci lontane senza misure.
export function ridotto(d, scelte) {
  const tieni = new Set(scelte.map(([v, m]) => `${v} ${m}`)), voci = new Set(scelte.map(([v]) => v));
  return d.testa + d.voci.map((v, i) => (!voci.has(i) ? '[ 0 ]' : `[ ${v.misure.map((m, j) => (tieni.has(`${i} ${j}`) ? m : `[ ${info(m)} 0 ]`)).join(' ')} ${v.chiude}`)).join(' ');
}
// f(testo) → testo, misura per misura: si ripete solo intorno a ciò che è cambiato dall'ultima volta. prepara(ridurre): per chi tiene tabelle sul testo.
export function aPezzi(f, prepara = () => {}) {
  let prima = null;
  const g = (t) => {
    if (globalThis.INTERA) return f(t);
    if (prima?.t === t) return prima.r;
    const d = dividi(t), l = prima && diverse(prima.d, d); let r = null;
    if (l) {
      const nd = prima.dr, intorno = new Map(); for (const [v, m] of l) for (let k = -1; k <= 2; k++) if (d.voci[v].misure[m + k] !== undefined) intorno.set(`${v} ${m + k}`, [v, m + k]);
      const scelte = [...intorno.values()], piccolo = ridotto(d, scelte); prepara(t, scelte, piccolo);
      const fatto = l.length ? dividi(f(piccolo)) : null;
      if (!l.length || (fatto.voci.length === nd.voci.length && l.every(([v]) => fatto.voci[v].misure.length === nd.voci[v].misure.length))) {
        const voci = nd.voci.map((v) => v), toccate = new Map();
        for (const [v, m] of l) { if (!toccate.has(v)) { const c = { ...voci[v], misure: [...voci[v].misure] }; toccate.set(v, c); voci[v] = c; } for (const k of [0, 1]) if (fatto.voci[v].misure[m + k] !== undefined && d.voci[v].misure[m + k] !== undefined) voci[v].misure[m + k] = fatto.voci[v].misure[m + k]; }
        for (const v of toccate.values()) v.testo = `[ ${v.misure.join(' ')} ${v.chiude}`;
        r = nd.testa + voci.map((v) => v.testo).join(' ');
      }
    }
    r ??= f(t); prima = { t, d, r, dr: dividi(r) }; return r;
  };
  g.scorda = () => { prima = null; }; return g;
}
// leggiMusica con un ricordo per «serie»: le misure uguali a prima sono gli stessi oggetti.
const serie = new Map();
export function musicaAPezzi(leggiMusica, t, nome) {
  if (globalThis.INTERA) return leggiMusica(t);
  const d = dividi(t), p = serie.get(nome);
  const m = d.voci.map((v, i) => v.misure.map((x, j) => { if (p?.d.voci[i]?.misure[j] === x) return p.m[i][j]; const q = leggiMusica(['score', leggi(`[ ${x} ]`)[0]])[0][0]; q.voce = i + 1; q.misura = j + 1; for (const a of q.accordi) { a.voce = i + 1; a.misura = j + 1; } return q; }));
  serie.set(nome, { d, m }); return m;
}
