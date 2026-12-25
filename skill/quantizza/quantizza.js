// QUANTIZZATORE generale: lavora su onset e durate di qualsiasi materiale.
// Una posizione nello score e un intero: UN = 840 unita per quarto, divisibile per 1..8.
const Quantizza = (() => {
  const UN = 840;
  const CX = { 1: 0, 2: .08, 4: .3, 3: .45, 6: .9, 8: 1, 5: 1.25, 7: 1.6 }; // difficolta di lettura di ogni divisione del quarto
  const DEF = { bpm0: 48, bpm1: 108, div: [1, 2, 3, 4], tol: 45, peso: 1, sez: 3, ts: 4, accordo: 25, pause: 1, inizio: 0 };
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[s.length >> 1] + s[(s.length - 1) >> 1]) / 2 : 0; };

  function eventi(note, o) { // onset per voce, raggruppati se piu vicini di "accordo" ms; peso = velocity
    const E = []; const voci = [...new Set(note.map((n) => n.v))];
    for (const v of voci) { let g = null; for (const n of note.filter((n) => n.v === v).sort((a, b) => a.on - b.on)) { if (g && n.on - g.t0 <= o.accordo) { g.n.push(n); g.w = Math.max(g.w, n.vel); g.t = g.n.reduce((a, x) => a + x.on, 0) / g.n.length; } else { g = { v, t0: n.on, t: n.on, w: n.vel, n: [n] }; E.push(g); } } }
    for (const e of E) e.w = .4 + .6 * e.w / 127; return E.sort((a, b) => a.t - b.t);
  }
  // miglior divisione di un quarto [t, t+d) per gli onset di una voce
  function quarto(L, t, d, o) {
    let best = null; for (const n of o.div) {
      let e = 0; const pos = []; for (const x of L) { const k = Math.round((x.t - t) / d * n), er = Math.abs(t + k * d / n - x.t); e += x.w * Math.min(9, (er / o.tol) ** 2); pos.push(k); }
      let coll = 0; for (let i = 1; i < pos.length; i++) if (pos[i] === pos[i - 1]) coll++; // due onset distinti sullo stesso punto
      const c = e + coll * 3 + CX[n] * o.peso * Math.min(1.5, .5 + L.length / 3); if (!best || c < best.c - 1e-9) best = { c, n, pos };
    } return best;
  }
  // valuta una mappa di quarti [{t,d,bpm}] su tutti gli eventi
  function valuta(E, B, o, scrivi) {
    let c = 0, i = 0; const er = [], P = scrivi ? new Map() : null, dv = scrivi ? {} : null; let irr = 0, tot = 0;
    for (let b = 0; b < B.length; b++) { const { t, d } = B[b], fine = b === B.length - 1 ? Infinity : t + d, inn = []; while (i < E.length && E[i].t < fine - 1e-6) inn.push(E[i++]); if (!inn.length) continue;
      const pv = {}; for (const e of inn) (pv[e.v] = pv[e.v] || []).push(e);
      for (const v in pv) { const q = quarto(pv[v], t, d, o); c += q.c; tot++; if ([3, 5, 6, 7].includes(q.n)) irr++; if (scrivi) { dv[v + "_" + b] = q.n; pv[v].forEach((e, j) => { P.set(e, b * UN + q.pos[j] * UN / q.n); er.push([Math.abs(t + q.pos[j] * d / q.n - e.t), e.w]); }); } } }
    return { c: c / (E.reduce((a, e) => a + e.w, 0) || 1), P, dv, er, irr, tot };
  }
  const costoTempo = (bpm) => .12 * Math.abs(Math.log2(bpm / 72)); // a parita, un tempo comodo da battere
  const quarti = (t0, fine, f) => { const B = []; let t = t0, k = 0; while (t < fine - 1e-6 || !B.length) { const bpm = f(k, t), d = 60000 / bpm; B.push({ t, d, bpm }); t += d; k++; if (k > 20000) break; } return B; };
  const distinti = (L, q, k) => { const o = []; for (const x of L.sort((a, b) => a.c - b.c)) { if (o.every((y) => y.k.length !== x.k.length || y.k.some((v, i) => Math.abs(v / x.k[i] - 1) > q))) o.push(x); if (o.length >= k) break; } return o; };

  function cerca(note, opt = {}) { // tempo libero: propone le soluzioni migliori
    const o = { ...DEF, ...opt }, E = eventi(note, o); if (!E.length) return [];
    const t0 = o.inizio === "prima" ? E[0].t : +o.inizio || 0, fine = Math.max(...note.map((n) => n.on + n.d)), T = []; for (let b = o.bpm0; b <= o.bpm1; b++) T.push(b);
    const K = [], U = T.map((b) => ({ k: [b], c: valuta(E, quarti(t0, fine, () => b), o).c + costoTempo(b) }));
    for (const x of distinti([...U], .045, 4)) K.push({ modo: "unico", B: quarti(t0, fine, () => x.k[0]), c: x.c });
    const lung = fine - t0;
    if (E.length >= 6) { // accelerando o rallentando continuo
      const G = T.filter((_, i) => i % 3 === 0), L = []; for (const a of G) for (const z of G) { if (Math.abs(z / a - 1) < .1) continue; const B = quarti(t0, fine, (k, t) => a + (z - a) * Math.min(1, (t - t0) / lung)); L.push({ k: [a, z], c: valuta(E, B, o).c + costoTempo((a + z) / 2) + .35 * o.peso, B }); }
      for (const x of distinti(L, .06, 1)) K.push({ modo: "curva", B: x.B.map((b) => ({ ...b, bpm: Math.round(b.bpm * 2) / 2 })), c: x.c, da: x.k[0], a: x.k[1] });
    }
    if (E.length >= 8 && o.sez > 1) { // sezioni a tempo costante: taglio sempre su un quarto, almeno 3 quarti per sezione
      const G = T.filter((_, i) => i % 2 === 0); let F = [{ B: [], t: t0, c: 0, k: [] }], best = [];
      const mig = (t, z, no) => { let m = null; const e = E.filter((x) => x.t >= t - 1e-6 && x.t < z - 1e-6); for (const b of G) { if (no && Math.abs(b / no - 1) < .06) continue; const q = quarti(t, z, () => b), v = valuta(e, q, o), c = v.c * e.reduce((a, x) => a + x.w, 0) + costoTempo(b) * e.length * .5; if (!m || c < m.c) m = { c, b }; } return m; };
      const W = E.reduce((a, x) => a + x.w, 0);
      for (let s = 2; s <= o.sez; s++) { const N = []; for (const f of F) { const tag = E.filter((x) => x.t > f.t + 2000 && x.t < fine - 1500).map((x) => x.t), step = Math.max(1, Math.ceil(tag.length / 24)); for (let i = 0; i < tag.length; i += step) for (const b of G) { if (f.k.length && Math.abs(b / f.k[f.k.length - 1] - 1) < .06) continue; const d = 60000 / b, n = Math.round((tag[i] - f.t) / d); if (n < 3) continue; const z = f.t + n * d; if (Math.abs(z - tag[i]) > o.tol * 1.5) continue; const e = E.filter((x) => x.t >= f.t - o.tol * 1.5 * (f.k.length ? 1 : 0) && x.t < z - o.tol * 1.5), B1 = quarti(f.t, z - 1, () => b); const c1 = f.c + valuta(e, B1, o).c * e.reduce((a, x) => a + x.w, 0); if (best.length && c1 / W > best[0].c + .3) continue; N.push({ B: [...f.B, ...B1.map((q) => ({ ...q }))], t: z, c: c1, k: [...f.k, b] }); } }
        N.sort((a, b) => a.c / a.t - b.c / b.t); F = N.slice(0, 40); for (const f of F.slice(0, 24)) { const m = mig(f.t, fine, f.k[f.k.length - 1]); if (m) best.push({ k: [...f.k, m.b], c: (f.c + m.c) / W + .3 * (f.k.length) * o.peso, B: [...f.B, ...quarti(f.t, fine, () => m.b)] }); } best.sort((a, b) => a.c - b.c); best = best.slice(0, 12); }
      for (const x of distinti(best, .06, 1)) K.push({ modo: "sezioni", B: x.B, c: x.c });
    }
    const R = K.map((k) => scrivi(note, E, k, o)).sort((a, b) => a.punti - b.punti); return R;
  }
  function data(note, m, opt = {}) { // tempo e battute gia decisi, nello spirito di bach.quantize
    const o = { ...DEF, ...opt }, E = eventi(note, o); if (!E.length) return []; const fine = Math.max(...note.map((n) => n.on + n.d));
    return [scrivi(note, E, { modo: "dato", B: quarti(+o.inizio || 0, fine, () => m.bpm), ts: m.ts }, o)];
  }
  function scrivi(note, E, k, o) { // posizioni definitive di onset e finali
    const r = valuta(E, k.B, o, true), B = k.B, N = [], ult = B.length - 1;
    const grid = (v, b) => { const n = r.dv[v + "_" + b]; if (n) return n; return null; };
    // nei quarti senza onset la divisione si sceglie una volta sola, guardando tutti i finali che vi cadono
    const dove = (t) => { let b = 0; while (b < ult && t >= B[b].t + B[b].d) b++; return b; }, fin = {};
    for (const n of note) { const b = dove(n.on + n.d), k = n.v + "_" + b; if (!r.dv[k]) (fin[k] = fin[k] || []).push({ t: n.on + n.d, w: .5 }); }
    for (const k in fin) { const b = +k.split("_")[1]; r.dv[k] = quarto(fin[k].sort((x, y) => x.t - y.t), B[b].t, B[b].d, { ...o, div: [1, 2, 4], peso: o.peso * 4, tol: o.tol * 2 }).n; }
    const pos = (t, v) => { const b = dove(t), q = grid(v, b) || 1; return b * UN + Math.round(Math.round((t - B[b].t) / B[b].d * q) / q * UN); };
    const minimo = (v, p) => { const b = Math.floor(p / UN), n = grid(v, b) || 2; return p + UN / n; };
    const perV = {}; for (const e of E) (perV[e.v] = perV[e.v] || []).push(r.P.get(e)); for (const v in perV) perV[v].sort((a, b) => a - b);
    for (const e of E) { const p0 = r.P.get(e); for (const n of e.n) { let p1 = Math.max(pos(n.on + n.d, n.v), minimo(n.v, p0)); const nx = perV[n.v].find((p) => p > p0); if (o.pause && nx && p1 < nx && nx - p1 <= UN / 4) p1 = nx; N.push({ ...n, p0, p1, on0: n.on, d0: n.d }); } }
    const S = componi(N, B, k.ts || o.ts, k.modo === "curva"); const e = r.er.map((x) => x[0]);
    const cambi = B.reduce((a, b, i) => a + (i && Math.abs(b.bpm - B[i - 1].bpm) > .01 && k.modo !== "curva" ? 1 : 0), 0);
    return { modo: k.modo, score: S, mediano: med(e), massimo: Math.max(0, ...e), irregolari: r.irr, quarti: r.tot, cambi, punti: r.c + (k.modo === "curva" ? .35 : .3 * cambi) * o.peso + costoTempo(med(B.map((b) => b.bpm))), bpm: [...new Set(k.modo === "curva" ? [B[0].bpm, B[ult].bpm] : B.map((b) => b.bpm))] };
  }
  function componi(N, B, ts = 4, curva = false) { // divide i quarti in battute; un cambio di tempo apre sempre una battuta
    const last = Math.max(...N.map((n) => n.p1), UN), nb = Math.ceil(last / UN); B = [...B]; while (B.length < nb) { const z = B[B.length - 1]; B.push({ t: z.t + z.d, d: z.d, bpm: z.bpm }); } B = B.slice(0, nb);
    const M = []; let i = 0; while (i < nb) { let z = i + 1; while (z < nb && z - i < ts && (curva || Math.abs(B[z].bpm - B[i].bpm) < .01)) z++; let len = z - i; if (z >= nb && len < ts) len = ts; M.push({ b: i, n: len, nome: "", barra: "a", numero: null, mostraNumero: 1, lock: 0, mute: 0, solo: 0, boxes: "" }); i += len; }
    const tot = M[M.length - 1].b + M[M.length - 1].n; while (B.length < tot) { const z = B[B.length - 1]; B.push({ t: z.t + z.d, d: z.d, bpm: z.bpm }); }
    return { quarti: B, battute: M, note: N, curva };
  }
  const tempo = (S, p) => { const b = Math.max(0, Math.min(S.quarti.length - 1, Math.floor(p / UN))), q = S.quarti[b]; return q.t + (p / UN - b) * q.d; };
  return { UN, CX, DEF, cerca, data, componi, tempo, eventi };
})();
if (typeof module !== "undefined") module.exports = Quantizza;
