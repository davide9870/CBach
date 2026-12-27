// pagina-prova.js — SOLO per l'indagine: il minimo per provare griglia, clic, Alt frecce e
// popover sopra uno score di cbach. Non è l'editor. Parla con bach soltanto a messaggi.
import { creaCbach } from '/cbach.js';
import { creaLivello } from '/livello.js';
import { leggiBrano } from '/condividi.js';

const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
export const R = (s) => { const [a, b = 1] = String(s).split('/').map(Number); return [a, b]; };
export const piu = ([a, b], [c, d]) => { const n = a * d + c * b, m = b * d, g = mcd(n, m) || 1; return [n / g, m / g]; };
export const per = ([a, b], k) => piu([a * k, b], [0, 1]);
export const meno = (x, y) => piu(x, per(y, -1));
const v = ([a, b]) => a / b, T = ([a, b]) => `${a}/${b}`;
export function parse(t) { const k = t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s\[\]]+/g) ?? []; let i = 0; const f = () => { const a = []; while (i < k.length) { const x = k[i++]; if (x === '[') a.push(f()); else if (x === ']') return a; else a.push(x); } return a; }; return f(); }
export const S = (a) => (Array.isArray(a) ? `[${a.map(S).join(' ')}]` : a);

export async function creaProva(testo) {
  const cbach = await creaCbach(), casa = document.createElement('div'); document.body.append(casa);
  const mod = cbach.crea('score', casa), { motore } = cbach, o = mod.oggetto;
  let uscite = [], avvisi = [];
  motore.su('uscita', (x, n, t) => { if (x === o) uscite.push(t); });
  motore.su('console', (x, l, t) => { if (l) avvisi.push(t); });
  const manda = (t) => { avvisi = []; const r = motore.invia(o, 0, t); motore.avanza(600); motore.disegna(o); return { ok: !r.esito, errore: r.errore, avvisi }; };
  const chiedi = (t) => { uscite = []; motore.invia(o, 0, t); motore.avanza(0); return uscite[0]; };
  // Una azione = un passo solo: se un messaggio fallisce, si torna com'era.
  function azione(...m) {
    let fatti = 0;
    for (const x of m) {
      const r = manda(x);
      if (!r.ok) { if (fatti) manda('undo'); return r; }
      if (/^((un)?sel|goto) /.test(x)) continue;   // non fanno passi: un droplastundo dopo di loro toglierebbe un passo della persona
      if (fatti++) manda('droplastundo');
    }
    return { ok: true };
  }
  manda(testo); motore.invia(o, 0, 'zoom 160');

  const voci = () => parse(leggiBrano(motore, o).corpo.replace(/\[ ?leveltype \d+ ?\]/g, '')).slice(1).filter(Array.isArray).map((x) => x.filter(Array.isArray).map((m) => {
    const [num, den] = m[0][0], durata = [Array.isArray(num) ? num.reduce((a, b) => a + +b, 0) : +num, +den]; let t = [0, 1]; const e = [];
    const giu = (l) => l.forEach((c) => { if (!Array.isArray(c)) return; if (c[0] === 'g') return e.push({ g: 1, t, dur: [0, 1], l: c }); if (typeof c[0] !== 'string') return giu(c); const dur = R(c[0].replace('-', '')); e.push({ t, dur, pausa: c[0][0] === '-', l: c }); t = piu(t, dur); });
    giu(m.slice(1)); return { durata, e };
  }));
  const px = (voce, m, p) => Number(/pixel (-?[\d.]+)/.exec(chiedi(`timetopixel [${voce} ${m} ${v(p) === 0 ? '1/100000' : T(p)}]`))[1]);
  const misurePx = () => parse(chiedi('dumpmeasurepixelpos')).slice(1);

  let unita = [1, 8], griglia = null;
  function calcola() {
    const ms = misurePx(), out = [];
    voci().forEach((voce, i) => voce.forEach((m, j) => { for (let k = 0, p = [0, 1]; v(p) < v(m.durata) - 1e-9; p = per(unita, ++k)) out.push({ voce: i + 1, m: j + 1, p, k, x: px(i + 1, j + 1, p), y0: +ms[i][j][1][0], y1: +ms[i][j][1][1] }); }));
    return out;
  }
  const livello = mod.riquadro.livello ??= creaLivello(mod.riquadro);
  let punto = null;
  livello.aggiungi({
    disegna(c) {
      griglia = calcola();
      for (const g of griglia) { const q = v(g.p) * 4, forte = Math.abs(q - Math.round(q)) < 1e-6; c.strokeStyle = forte ? '#2a78d6' : '#9cc3ee'; c.beginPath(); c.moveTo(g.x, g.y0 - (forte ? 16 : 11)); c.lineTo(g.x, g.y0 - 5); c.stroke(); if (forte) { c.fillStyle = '#2a78d6'; c.font = '9px sans-serif'; c.fillText(Math.round(q) + 1, g.x - 2, g.y0 - 18); } }
      if (punto) { c.strokeStyle = '#e07000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(punto.x, punto.y0 - 10); c.lineTo(punto.x, punto.y1 + 10); c.stroke(); }
    },
    giu(x, y, e) { if (!e.metaKey && !e.altKey && !attivo) return false; attivo = false; punto = aggancia(x, y); livello.chiedi(); if (e.altKey) return true; inserisci(punto, y); return true; },
    prima(e) {
      if (e.altKey && /^Arrow(Left|Right)$/.test(e.key)) { sposta(e.key === 'ArrowRight' ? 1 : -1); return true; }
      if (e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && POPOVER[e.code]) { apri(POPOVER[e.code]); return true; }
      return false;
    },
  });
  let attivo = false, ultimo = null, durata = '1/8';
  const aggancia = (x, y) => { const c = griglia.filter((g) => y > g.y0 - 25 && y < g.y1 + 25); return (c.length ? c : griglia).reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)); };
  // Chiave di violino: la riga in alto è F5 di bach (C5 = Do centrale), quindi 6 passi sopra… si conta dal basso (Mi).
  const NOMI = 'CDEFGAB';
  function altezza(g, y) { const passo = Math.round((g.y1 - y) / ((g.y1 - g.y0) / 8)), n = 5 * 7 + 2 + passo; return NOMI[n % 7] + Math.floor(n / 7); }
  function inserisci(g, y) { ultimo = { ...g, nota: altezza(g, y) }; return azione(`overtype [[${g.voce} ${g.m} ${T(g.p)}]] [ [ [${durata} [${ultimo.nota} 100]] ] ]`); }

  // Alt freccia: l'accordo scelto (tutta la catena di legature di valore) si sposta di una unità.
  function trova() {
    const s = parse(chiedi('dumpselection') ?? '')[0]; return s;
  }
  let scelto = null;   // { voce, m, p }: nella prova la posizione la dice chi prova
  function sposta(verso, quanto = unita) {
    const V = voci()[scelto.voce - 1], catena = [], piatto = V.flatMap((m, i) => m.e.map((e) => ({ ...e, m: i + 1 })));
    let i = piatto.findIndex((e) => !e.g && e.m === scelto.m && v(meno(e.t, scelto.p)) === 0); if (i < 0 || piatto[i].pausa) return { ok: false, errore: 'nessun accordo' };
    const primo = i; do catena.push(piatto[i]); while (piatto[i].l.slice(1).some((n) => Array.isArray(n) && n[2] === '1') && piatto[++i]);
    const tot = catena.reduce((a, e) => piu(a, e.dur), [0, 1]), grazie = []; for (let k = primo - 1; piatto[k]?.g; k--) grazie.unshift(S(piatto[k].l));
    const abs = (m, p) => piu(V.slice(0, m - 1).reduce((a, x) => piu(a, x.durata), [0, 1]), p);
    const dove = (q) => { let m = 1; while (V[m - 1] && v(meno(q, V[m - 1].durata)) >= 0) { q = meno(q, V[m - 1].durata); m++; } return { m, p: q }; };
    const da = abs(scelto.m, scelto.p), a = piu(da, per(quanto, verso)); if (v(a) < 0) return { ok: false, errore: 'inizio del brano' };
    const fine = piu(a, tot), lungo = V.reduce((x, y) => piu(x, y.durata), [0, 1]), prima = []; if (v(fine) > v(lungo) + 1e-9) prima.push(`appendmeasure ${scelto.voce} [[${S(parse(leggiBrano(motore, o).corpo.replace(/\[ ?leveltype \d+ ?\]/g, ''))[scelto.voce].filter(Array.isArray).at(-1)[0][0])}]]`);
    const testa = [T(tot), ...catena[0].l.slice(1).map((n) => (Array.isArray(n) && n[2] !== undefined && !Number.isNaN(+n[2]) ? [n[0], n[1], '0', ...n.slice(3)] : n))];
    const q = dove(a), x = scelto.p;
    const r = azione(...prima, `overtype [[${scelto.voce} ${scelto.m} ${T(x)}]] [ [ [-${T(tot)}] ] ]`, `overtype [[${scelto.voce} ${q.m} ${T(q.p)}]] [ [ ${grazie.join(' ')} ${S(testa)} ] ]`);
    if (r.ok) scelto = { ...scelto, ...q }; return r;
  }

  // Popover: campo sul punto; Invio conferma, Esc annulla, un errore si vede e non cambia nulla.
  const POPOVER = {
    KeyM: { nome: 'metro', fai: (t, g) => { const m = /^(\d+(?:\+\d+)*)\/(1|2|4|8|16|32)$/.exec(t.replaceAll(' ', '')); if (!m) return 'metro non valido'; const n = m[1].split('+'); return azione(`sel measure ${g.voce} ${g.m}`, `measureinfo [${n.length > 1 ? `[${n.join(' ')}]` : n[0]} ${m[2]}]`, 'unsel all'); } },
    KeyT: { nome: 'tempo', fai: (t, g) => { const m = /^([qhwes])(\.?)=(\d+(?:\.\d+)?)$/.exec(t.replaceAll(' ', '')); if (!m) return 'tempo non valido'; const f = { q: '1/4', h: '1/2', w: '1/1', e: '1/8', s: '1/16' }[m[1]], d = m[2] ? T(piu(R(f), per(R(f), .5).map(Math.round).join('') ? per(R(f), 1).map((x, i) => (i ? x * 2 : x)) : [0, 1])) : f; return azione(`addtempo ${g.m} [${d} ${m[3]} ${T(g.p)}]`); } },
    KeyP: { nome: 'tecnica', fai: (t, g) => (t.trim() ? azione('unsel all', `sel chord if voice == ${g.voce} && measure == ${g.m} && symonset <= ${T(g.p)} && symonset + symduration > ${T(g.p)}`, `setslot [24 ${JSON.stringify(t.trim())}]`, 'unsel all') : 'testo vuoto') },
  };
  let campo = null;
  function apri(tipo) {
    const g = punto ?? griglia[0], c = document.createElement('input'), nota = document.createElement('span'); campo?.chiudi();
    c.setAttribute('aria-label', tipo.nome); c.style.cssText = `position:absolute;left:${g.x}px;top:${Math.max(0, g.y0 - 42)}px;width:110px;font:13px sans-serif;z-index:5`;
    nota.style.cssText = `position:absolute;left:${g.x}px;top:${g.y0 - 60}px;color:#c00;font:11px sans-serif;z-index:5`; mod.riquadro.tela.after(c, nota); c.focus();
    campo = { chiudi() { c.remove(); nota.remove(); campo = null; mod.riquadro.tela.focus({ preventScroll: true }); } };
    c.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') campo.chiudi(); if (e.key === 'Enter') { const r = tipo.fai(c.value, g); if (typeof r === 'string' || !r.ok) nota.textContent = typeof r === 'string' ? r : r.errore; else campo.chiudi(); } });
  }
  return { cbach, mod, manda, chiedi, azione, calcola, voci, sposta, livello, attiva: () => { attivo = true; }, scegli: (x) => { scelto = x; }, durata: (d) => { durata = d; }, unita: (u) => { unita = R(u); livello.chiedi(); }, ultimo: () => ultimo, punto: () => punto, griglia: () => griglia, mettiPunto: (g) => { punto = g; livello.chiedi(); }, corpo: () => leggiBrano(motore, o).corpo };
}
