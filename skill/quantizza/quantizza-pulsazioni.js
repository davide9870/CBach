// QUANTIZZATORE. Ingresso: parziali {f: Hz, re, im: curva complessa ogni 20 ms} e durata in secondi.
// Uscita: combinazioni di tempo e suddivisioni, dalla migliore alla peggiore.
const Q = (() => {
  const ST = .02, DT = .5;                        // passo delle curve, passo dell'analisi (s)
  const DEF = { bpm0: 48, bpm1: 100, maxNps: 5.25, div: [1, 2, 3, 4, 5, 6, 7, 8], sez: 3, peso: 1 };
  const CX = { 1: 0, 2: 0, 4: 0, 8: .2, 6: .3, 3: .4, 5: .6, 7: 1 };       // difficolta: impulsi in 2 quarti
  const LIBERA = 4, TOL = .05, MAXE = .1, RAP = [2, 3 / 2, 4 / 3, 5 / 4, 6 / 5, 5 / 3];
  const db = (a) => 20 * Math.log10(a + 1e-5), med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

  // 1. PULSAZIONI: massimi e minimi della curva d'ampiezza che si alternano di almeno 5 dB
  function estremi(e, soglia = 5) {
    const mx = Math.max(...e), d = Array.from(e, (v) => Math.max(db(v), db(mx) - 32)), M = [], m = []; let dir = 0, hi = 0, lo = 0;
    const fine = (i) => { if (i < 1 || i > d.length - 2) return i; const c = d[i - 1] - 2 * d[i] + d[i + 1]; return i + (Math.abs(c) > 1e-6 ? Math.max(-.5, Math.min(.5, .5 * (d[i - 1] - d[i + 1]) / c)) : 0); };
    for (let i = 1; i < d.length; i++) {
      if (d[i] > d[hi]) hi = i; if (d[i] < d[lo]) lo = i;
      if (dir >= 0 && d[hi] - d[i] > soglia) { if (dir > 0 || hi > 0) M.push(fine(hi) * ST); dir = -1; lo = i; }
      else if (dir <= 0 && d[i] - d[lo] > soglia) { if (dir < 0) m.push(fine(lo) * ST); dir = 1; hi = i; }
    }
    return { M, m };
  }
  const lisc = (e, h) => { const c = [0]; for (const v of e) c.push(c[c.length - 1] + v * v); return Float32Array.from(e, (_, i) => { const a = Math.max(0, i - h), b = Math.min(e.length, i + h); return Math.sqrt((c[b] - c[a]) / (b - a)); }); };
  // velocita locale (impulsi al secondo) nel tempo, e regolarita
  function analizza(P, end) {
    const n = Math.floor(end / DT);
    for (const p of P) {
      p.e = Float32Array.from(p.re, (v, i) => Math.hypot(v, p.im[i])); p.w = Math.sqrt(p.e.reduce((a, v) => a + v * v, 0)); Object.assign(p, estremi(p.e));
      const ioi = []; for (const T of [p.M, p.m]) for (let i = 1; i < T.length; i++) ioi.push([(T[i] + T[i - 1]) / 2, T[i] - T[i - 1]]);
      ioi.sort((a, b) => a[0] - b[0]); p.r = new Float32Array(n).fill(NaN); let jit = [];
      for (let k = 0; k < n; k++) {
        const t = (k + .5) * DT; let w = []; for (const h of [1.5, 3]) { w = ioi.filter((x) => Math.abs(x[0] - t) < h); if (w.length >= 4) break; }
        if (w.length < 3) continue; const v = med(w.map((x) => x[1])), s = med(w.map((x) => Math.abs(x[1] / v - 1)));
        p.r[k] = 1 / v; jit.push(s);
      }
      p.jit = jit.length ? med(jit) : 1; p.puls = jit.length > n * .25;
      if (p.puls && p.jit > .1) { // picchi secondari: si verifica con l'autocorrelazione se sotto c'e un periodo stabile
        const s = lisc(p.e, 75), d = p.e.map((v, i) => (s[i] > .02 ? v / s[i] - 1 : 0)), rr = new Float32Array(n).fill(NaN), W = 250; let q = [];
        for (let k = 0; k < n; k++) { const c = Math.max(W, Math.min(d.length - W, Math.round((k + .5) * DT / ST))), a = d.slice(c - W, c + W), F = []; for (let g = 0; g < 190; g++) { let x = 0; for (let i = 0; i + g < a.length; i++) x += a[i] * a[i + g]; F.push(x / (a.length - g)); }
          let pk = []; for (let g = 6; g < 189; g++) if (F[g] > F[g - 1] && F[g] >= F[g + 1] && F[g] > .3 * F[0]) pk.push(g); if (!pk.length) continue; const m = Math.max(...pk.map((g) => F[g])), g = pk.find((g) => F[g] > .75 * m); rr[k] = 1 / (g * ST); q.push([F[g] / F[0], rr[k]]); }
        const rm = med(q.map((x) => x[1])), reg = med(q.map((x) => x[0])), sc = med(q.map((x) => Math.abs(x[1] / rm - 1))); p.reg = [reg, sc, rm, q.length / n];
        if (q.length > n * .6 && reg > .65 && sc < .05) { p.r = rr.map((v) => (Math.abs(v / rm - 1) < .12 ? v : rm)); p.jit = sc; }
      }
      const mx = Math.max(...p.e); let q = 0; for (; q < p.e.length && p.e[q] < mx * .1; q++); p.on = q * ST;
    }
    return P;
  }
  // 2. VOCI: insieme le parziali che pulsano alla stessa velocita per tutto il suono
  function voci(P, end) {
    const V = []; for (const p of P.filter((p) => p.puls).sort((a, b) => b.w - a.w)) {
      const d = (v) => { const x = []; for (let k = 0; k < p.r.length; k++) if (p.r[k] && v.r[k]) x.push(Math.abs(Math.log(p.r[k] / v.r[k]))); return x.length > 4 ? med(x) : 9; };
      let b = V.map((v) => [d(v), v]).sort((x, y) => x[0] - y[0])[0];
      if (b && b[0] < .06) { b[1].P.push(p); b[1].w += p.w; for (let k = 0; k < p.r.length; k++) if (!b[1].r[k]) b[1].r[k] = p.r[k]; }
      else V.push({ P: [p], w: p.w, r: Float32Array.from(p.r), jit: p.jit });
    }
    for (const v of V) { v.jit = v.P.reduce((a, p) => a + p.jit * p.w, 0) / v.w; v.rate = med([...v.r].filter((x) => x > 0)); }
    return V.sort((a, b) => a.rate - b.rate);
  }
  // costo di una velocita r con il tempo b: errore sulla griglia piu difficolta della suddivisione
  function suddivisione(r, b, o) {
    if (!(r > 0)) return null; if (r > o.maxNps * 1.03) return { n: 0, fid: 0, dif: .5, tipo: "tremolo", e: 0 };
    let best = { n: 0, fid: LIBERA, dif: 0, tipo: "libera", e: 0 };
    if (r * 120 / b < .9) best = { n: 0, fid: 0, dif: .5, tipo: "lenta", e: 0 };
    for (const n of o.div) { const s = n * b / 120, e = s / r - 1; if (s > o.maxNps || Math.abs(e) > MAXE) continue; const fid = (e / TOL) ** 2; if (fid + CX[n] * o.peso < best.fid + best.dif * o.peso) best = { n, fid, dif: CX[n], tipo: "griglia", e }; }
    return best;
  }
  const ritmico = (V, o) => V.map((v) => (v.jit > .16 ? 1 : 0)); // 1 = voce troppo irregolare per una griglia
  function tabella(V, B, n, o) { // C[b][t] = costo pesato
    const irr = ritmico(V, o), W = V.reduce((a, v) => a + v.w, 0) || 1;
    return B.map((b) => { const c = new Float32Array(n); for (const [i, v] of V.entries()) for (let k = 0; k < n; k++) { if (!(v.r[k] > 0)) continue; if (irr[i]) { c[k] += LIBERA * v.w / W; continue; } const s = suddivisione(v.r[k], b, o); c[k] += (s.fid + s.dif * o.peso) * v.w / W; } return c; });
  }
  const rapporto = (a, b) => { const x = Math.max(a, b) / Math.min(a, b); return RAP.find((r) => Math.abs(x / r - 1) < .008); };
  const picchi = (L, dist, k) => { const out = []; for (const x of L.sort((a, b) => a.c - b.c)) { if (out.every((y) => y.b.length !== x.b.length || y.b.some((v, i) => Math.abs(v / x.b[i] - 1) > dist))) out.push(x); if (out.length >= k) break; } return out; };

  // 3. RICERCHE, una per modalita. Ognuna propone candidati; il giudizio e poi unico per tutti
  function cerca(V, end, o) {
    const n = Math.floor(end / DT), B = []; for (let b = o.bpm0; b <= o.bpm1 + .01; b += 1) B.push(b);
    const C = tabella(V, B, n, o), sum = C.map((c) => { const s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + c[i]; return s; }), K = [];
    // un solo tempo
    for (const x of picchi(B.map((b, i) => ({ b: [b], c: sum[i][n] / n })), .04, 4)) K.push({ modo: "unico", sez: [{ a: 0, z: end, b0: x.b[0], b1: x.b[0] }] });
    // accelerando o rallentando continuo
    const L = []; for (let i = 0; i < B.length; i++) for (let j = 0; j < B.length; j++) { if (Math.abs(B[j] / B[i] - 1) < .06) continue; let c = 0; for (let k = 0; k < n; k++) c += C[Math.round(i + (j - i) * (k + .5) / n)][k]; L.push({ b: [B[i], B[j]], c: c / n }); }
    for (const x of picchi(L, .06, 2)) K.push({ modo: "curva", sez: [{ a: 0, z: end, b0: x.b[0], b1: x.b[1] }] });
    // sezioni: programmazione dinamica su dove tagliare e quale tempo usare
    const MIN = Math.round(4 / DT); let F = B.map((_, i) => Array.from({ length: n + 1 }, (_, t) => (t >= MIN ? { c: sum[i][t], p: null, i, t } : null)));
    for (let s = 2; s <= o.sez; s++) {
      const G = B.map(() => Array(n + 1).fill(null));
      for (let t = 2 * MIN; t <= n; t++) for (let u = MIN; u <= t - MIN; u++) for (let i = 0; i < B.length; i++) { const f = F[i][u]; if (!f) continue; f.x = f.x || 0;
        for (let j = 0; j < B.length; j += 1) { if (Math.abs(B[j] / B[i] - 1) < .05) continue; const c = f.c + sum[j][t] - sum[j][u] + (rapporto(B[i], B[j]) ? .18 : .35) * n * o.peso; if (!G[j][t] || c < G[j][t].c) G[j][t] = { c, p: f, i: j, t }; } }
      F = G; const E = F.map((g, i) => g[n] && { c: g[n].c, b: [], g: g[n] }).filter(Boolean).map((x) => { const q = []; for (let g = x.g; g; g = g.p) q.unshift(g); return { c: x.c, b: q.map((g) => B[g.i]), q }; });
      for (const x of picchi(E, .06, 2)) K.push({ modo: "sezioni", sez: x.q.map((g, i) => ({ a: i ? x.q[i - 1].t * DT : 0, z: i === x.q.length - 1 ? end : g.t * DT, b0: B[g.i], b1: B[g.i] })) });
    }
    // tempo sulla voce dominante: la voce piu forte cade esattamente su una suddivisione semplice
    const irr = ritmico(V), dom = V.map((v, i) => [v, i]).filter(([v, i]) => !irr[i] && v.rate <= o.maxNps).sort((a, b) => b[0].w - a[0].w)[0];
    if (dom) { const v = dom[0], D = []; for (const m of [1, 2, 4]) { const b = v.rate * 120 / m; if (b < o.bpm0 || b > o.bpm1) continue; const r = Math.round(b * 2) / 2; D.push({ b: r, m }); } for (const x of D) K.push({ modo: "dominante", dom: V.indexOf(v), sez: [{ a: 0, z: end, b0: x.b, b1: x.b }] }); }
    // un tempo per voce
    if (V.length > 1) {
      const T = V.map((v, i) => { if (irr[i]) return null; let m = null; const c1 = tabella([v], B, n, o); c1.forEach((c, k) => { const s = c.reduce((a, x) => a + x, 0) / n; if (!m || s < m.s) m = { s, b: B[k] }; }); return { ...m, all: c1.map((c) => c.reduce((a, x) => a + x, 0) / n) }; });
      const base = []; V.map((v, i) => i).filter((i) => T[i]).sort((a, b) => V[b].w - V[a].w).forEach((i) => { const g = base.find((b) => T[i].all[B.indexOf(b)] < T[i].s + .35); if (g) T[i].b = g; else base.push(T[i].b); });
      if (base.length > 1) K.push({ modo: "voci", base, tv: T.map((t) => (t ? t.b : base[0])), sez: [{ a: 0, z: end, b0: base[0], b1: base[0] }] });
    }
    K.push({ modo: "secondi", sez: [] });
    return K;
  }

  // unita di 2 quarti con inizio e durata in secondi, da una lista di sezioni
  function griglia(sez, end) {
    const U = []; let t = 0; sez.forEach((s, si) => {
      const ultimo = si === sez.length - 1, L = s.z - s.a; if (s.b0 === s.b1) { const d = 120 / s.b0, n = Math.max(1, ultimo ? Math.ceil((end - t) / d - .3) : Math.round((s.z - t) / d)); for (let i = 0; i < n; i++) { U.push({ t, d, b: s.b0, s: si }); t += d; } }
      else while (t < end - .6) { const b = Math.round((s.b0 + (s.b1 - s.b0) * Math.min(1, (t + 1 - s.a) / L)) * 2) / 2, d = 120 / b; U.push({ t, d, b, s: si }); t += d; }
    }); return U;
  }
  const interp = (p, t, i = t / ST) => { i = Math.max(0, Math.min(p.re.length - 1.001, i)); const j = Math.floor(i), f = i - j; return [p.re[j] * (1 - f) + p.re[j + 1] * f, p.im[j] * (1 - f) + p.im[j + 1] * f]; };
  const liv = (p, a, z) => { let s = 0, n = 0, m = 0; for (let i = Math.round(a / ST); i < z / ST && i < p.e.length; i++) { s += p.e[i] ** 2; m = Math.max(m, p.e[i]); n++; } return [Math.sqrt(s / (n || 1)), m]; };
  const SIL = 10 ** (-34 / 20);

  // 4. SCRITTURA di un candidato: note in griglia, curve spostate, errori veri
  function scrivi(K, P, V, end, o) {
    const irr = ritmico(V, o), N = [], vv = [], ticks = [], err = [], sp = []; let dif = 0, wt = 0, libere = 0, totP = 0;
    const fisse = P.filter((p) => !p.puls), sec = K.modo === "secondi";
    const mc = (f) => 6900 + 1200 * Math.log2(f / 440), clef = (fs, due) => { const a = Math.min(...fs.map((p) => mc(p.f))), z = Math.max(...fs.map((p) => mc(p.f))); return a < 5900 ? (z > 8800 ? "FGG" : z > 6400 ? "FG" : "F") : a >= 8700 ? "G15ma" : z > 8800 ? "GG" : "G"; };
    const segm = []; // per parziale: tratti {a,c,s0,s1}
    const G0 = sec ? null : griglia(K.sez, end);
    V.forEach((v, vi) => {
      const U = sec ? null : K.modo === "voci" ? griglia([{ a: 0, z: end, b0: K.tv[vi], b1: K.tv[vi] }], end) : G0, un = [];
      if (!sec) for (const u of U) { const ks = []; for (let k = Math.floor(u.t / DT); k < (u.t + u.d) / DT; k++) if (v.r[k] > 0) ks.push(v.r[k]); const s = ks.length ? suddivisione(med(ks), u.b, o) : null; un.push(!s ? { n: 0, tipo: "tenuta" } : irr[vi] ? { n: 0, tipo: "libera", fid: LIBERA, dif: 0 } : { ...s, r: med(ks) }); }
      for (let i = 1; i + 1 < un.length; i++) if (un[i - 1].n && un[i - 1].n === un[i + 1].n && un[i].n !== un[i - 1].n && un[i].tipo !== "tenuta" && U[i].s === U[i - 1].s && U[i].s === U[i + 1].s) un[i] = { ...un[i - 1] };
      vv.push({ v, U, un, P: v.P });
      for (const p of v.P) {
        const S = []; let run = null; const chiudi = () => { if (run) S.push(run); run = null; };
        if (sec) { // notazione in secondi: una nota per ogni pulsazione reale, arrotondata a 50 ms
          const T = [...new Set(p.M.map((t) => Math.round(t * 20) / 20))]; if (T[0] > .3) T.unshift(0); T.push(end); for (let i = 0; i + 1 < T.length; i++) { const l = liv(p, T[i], T[i + 1]); if (l[1] > SIL) S.push({ a: T[i], c: T[i + 1], s0: T[i], s1: T[i + 1], q: 0 }); }
        } else U.forEach((u, ui) => {
          const x = un[ui], l = liv(p, u.t, u.t + u.d); if (l[0] < SIL || u.t > end - .1) return chiudi();
          if (!x.n) { if (run && Math.abs(run.c - u.t) < 1e-6 && run.tipo === x.tipo) run.c = Math.min(end, u.t + u.d); else { chiudi(); run = { a: u.t, c: Math.min(end, u.t + u.d), tipo: x.tipo }; } run.s0 = run.a; run.s1 = run.c; return; }
          chiudi(); const per = 1 / (x.r || x.n * u.b / 120), vic = (T, t, h) => { let b = null; for (const y of T) if (Math.abs(y - t) <= h && (b == null || Math.abs(y - t) < Math.abs(b - t))) b = y; return b; };
          for (let i = 0; i < x.n; i++) {
            const a = u.t + u.d * i / x.n, c = u.t + u.d * (i + 1) / x.n; if (a > end - .1) break; const A = vic(p.M, a, per * .6), B = vic(p.m, a, per * .6); let s0 = a, s1 = c, T = null;
            if (A != null && (B == null || Math.abs(A - a) <= Math.abs(B - a))) { s0 = A; T = p.M; } else if (B != null) { s0 = B; T = p.m; }
            if (T) { const nx = vic(T, s0 + per, per * .35); s1 = nx == null ? s0 + per : nx; ticks.push([p.i, s0]); sp.push([Math.abs(s0 - a) * 1000, p.w]); }
            S.push({ a, c, s0, s1, q: x.n, d: T ? Math.round((s0 - a) * 1000) : null });
          }
        });
        chiudi(); segm.push([p, S, vi]);
      }
      const w = v.w; (sec ? [] : U).forEach((u, i) => { const x = un[i]; if (x.tipo === "tenuta" || u.t > end - .1) return; totP += w * u.d; if (x.tipo === "griglia") err.push([Math.abs(x.e), w * u.d, x.e]); if (x.tipo === "libera") libere += w * u.d; dif += (CX[x.n] || (x.tipo === "griglia" ? 0 : x.tipo === "libera" ? 0 : .5)) * w * u.d; });
    });
    // note tenute: un rigo grave e uno acuto se serve, attacchi alla croma piu vicina
    const gr = [fisse.filter((p) => mc(p.f) < 7200), fisse.filter((p) => mc(p.f) >= 7200)].filter((x) => x.length);
    gr.forEach((fs, g) => { const vi = V.length + g; vv.push({ U: G0, un: G0 && G0.map(() => ({ n: 0, tipo: "tenuta" })), P: fs, held: true }); for (const p of fs) { let a = Math.round(p.on * 20) / 20; if (G0) { let b = 0; for (const u of G0) for (let i = 0; i < 4; i++) if (Math.abs(u.t + u.d * i / 4 - p.on) < Math.abs(b - p.on)) b = u.t + u.d * i / 4; a = b; } let z = end; for (; z > a + 1 && liv(p, z - 1, z)[1] < SIL; z -= .5); segm.push([p, [{ a, c: z, s0: a, s1: z, q: 0, tipo: "tenuta" }], vi]); } });
    // curva quantizzata; la fase resta agganciata a quella originale in quel momento
    const KN = Math.floor(end / ST), Z = P.map(() => [new Float32Array(KN), new Float32Array(KN)]);
    for (const [p, S, vi] of segm) {
      const [re, im] = Z[p.i], xr = new Float32Array(KN), xi = new Float32Array(KN);
      for (const s of S) { let mx = 0; for (let k = Math.ceil(s.a / ST - 1e-6); k < Math.min(KN, s.c / ST - 1e-6); k++) { const q = interp(p, s.s0 + (k * ST - s.a) / (s.c - s.a) * (s.s1 - s.s0)); re[k] = q[0]; im[k] = q[1]; mx = Math.max(mx, Math.hypot(...q)); } N.push({ p: p.i, v: vi, on: s.a, du: s.c - s.a, a: mx, q: s.q, d: s.d, tipo: s.tipo }); }
      for (let k = 0; k < KN; k++) { const a = p.re[k] || 0, b = p.im[k] || 0; xr[k] = a * re[k] + b * im[k]; xi[k] = b * re[k] - a * im[k]; }
      // finestra gaussiana, 40 ms
      const KER = [.028, .066, .121, .176, .2, .176, .121, .066, .028].map((v) => v / .982);
      const cr = new Float32Array(KN), ci = new Float32Array(KN); for (let k = 0; k < KN; k++) { let a = 0, b = 0; KER.forEach((w, j) => { const i = Math.max(0, Math.min(KN - 1, k + j - 4)); a += w * xr[i]; b += w * xi[i]; }); const m = Math.hypot(a, b); if (m > 1e-9) { cr[k] = a / m; ci[k] = b / m; } else cr[k] = 1; }
      for (let k = 0; k < KN; k++) { const a = re[k], b = im[k]; re[k] = a * cr[k] - b * ci[k]; im[k] = a * ci[k] + b * cr[k]; }
    }
    vv.forEach((v, i) => { v.clef = clef(v.P); const c = {}; (v.un || []).forEach((u) => { const k = u.n ? u.n + " in 2♩" : { libera: "libera", tremolo: "tremolo", lenta: "lenta" }[u.tipo]; if (k) c[k] = (c[k] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1]), T = e.reduce((a, x) => a + x[1], 0); v.nome = v.held ? "tenute" : !e.length ? "voce " + (i + 1) : e[0][1] > T * .7 ? e[0][0] : "voce " + (i + 1); });
    // giudizio unico
    const wavg = (L) => { const s = L.reduce((a, x) => a + x[1], 0); return s ? L.reduce((a, x) => a + x[0] * x[1], 0) / s : 0; }, wmed = (L) => { L = [...L].sort((a, b) => a[0] - b[0]); const s = L.reduce((a, x) => a + x[1], 0) / 2; let c = 0; for (const x of L) { c += x[1]; if (c >= s) return x[0]; } return 0; };
    let fid = totP ? (err.reduce((a, x) => a + (x[0] / TOL) ** 2 * x[1], 0) + libere * LIBERA) / totP : 0, les = totP ? dif / totP : 0; const note = [];
    const cambi = K.sez.length - 1; for (let i = 0; i < cambi; i++) les += rapporto(K.sez[i].b0, K.sez[i + 1].b0) ? .18 : .35;
    if (K.modo === "curva") les += .35; if (K.modo === "voci") les += 1 * (K.base.length - 1); if (sec) les = V.length ? 2.4 : 0;
    return { ...K, N, Z, voci: vv, ticks, U: G0, err: wavg(err), errMax: err.length ? Math.max(...err.filter((x) => x[1] > 0).map((x) => x[0])) : 0, ms: wmed(sp), libere: totP ? libere / totP : 0, fid, les, tot: fid + o.peso * les };
  }
  function quantizza(P, end, opt = {}) {
    const o = { ...DEF, ...opt }; P.forEach((p, i) => p.i = i); analizza(P, end); const V = voci(P, end), W = V.reduce((a, v) => a + v.w, 0);
    let R = cerca(V, end, o).map((k) => scrivi(k, P, V, end, o)).sort((a, b) => a.tot - b.tot);
    const u = R.findIndex((x) => x.modo === "unico"); if (u > 0 && R[u].tot - R[0].tot < .1) R.unshift(...R.splice(u, 1)); // a parita, prima il tempo unico
    const seen = new Set(); R = R.filter((r) => { const k = r.sez.map((s) => Math.round(s.b0) + "-" + Math.round(s.b1)).join() + (r.modo === "voci" ? r.tv : "") + (r.modo === "secondi"); if (seen.has(k)) return false; seen.add(k); return true; });
    // le proposte da mostrare: le migliori, senza riempire la lista di varianti della stessa idea
    const MAXM = { unico: 3, sezioni: 2, curva: 1, dominante: 1, voci: 1, secondi: 1 }, c = {};
    return { R: R.filter((x) => (c[x.modo] = (c[x.modo] || 0) + 1) <= MAXM[x.modo]), V, P, o, end };
  }
  return { quantizza, rapporto, DEF, ST, CX };
})();
if (typeof module !== "undefined") module.exports = Q;
