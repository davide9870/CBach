// analisi.mjs — misure sul suono registrato.
// Segue una sinusoide che può muoversi: la riporta a frequenza zero con l'altezza attesa
// e la filtra. Ciò che resta dà l'ampiezza e lo scarto d'altezza nel tempo.
const hz = (c) => 440 * 2 ** ((c - 6900) / 1200);

// cents(t): altezza attesa al secondo t della registrazione. Dà un valore ogni passo (s).
export function segui(y, sr, cents, da, a, { finestra = .012, passo = .001 } = {}) {
  const i0 = Math.max(0, Math.round(da * sr)), i1 = Math.min(y.length, Math.round(a * sr)), n = i1 - i0, re = new Float64Array(n + 1), im = new Float64Array(n + 1); let f = 0;
  for (let i = 0; i < n; i++) { re[i + 1] = re[i] + y[i0 + i] * Math.cos(f); im[i + 1] = im[i] - y[i0 + i] * Math.sin(f); f += 2 * Math.PI * hz(cents((i0 + i) / sr)) / sr; }
  // Due medie mobili di fila: lasciano fuori le altre voci meglio di una sola.
  const h = Math.round(finestra * sr / 2), r = [], due = (v) => { const m = new Float64Array(n + 1); for (let i = 0; i < n; i++) m[i + 1] = m[i] + (v[Math.min(n, i + h)] - v[Math.max(0, i - h)]) / h; return m; };
  const R = due(re), I = due(im);
  for (let c = h; c < n - h; c += Math.round(passo * sr)) { const x = (R[c + h] - R[c - h]) / 2 / h, z = (I[c + h] - I[c - h]) / 2 / h; r.push({ t: (i0 + c) / sr, amp: Math.hypot(x, z), fase: Math.atan2(z, x) }); }
  // Lo scarto d'altezza è quanto gira la fase, su 20 ms.
  const k = Math.round(.02 / passo);
  for (let i = 0; i < r.length; i++) { const p = r[i - k / 2], q = r[i + k / 2]; if (!p || !q) continue; let d = q.fase - p.fase; d -= 2 * Math.PI * Math.round(d / 2 / Math.PI); r[i].scarto = 1200 * Math.log2(1 + d / 2 / Math.PI / (q.t - p.t) / hz(cents(r[i].t))); }
  return r;
}
// Istante in cui l'ampiezza passa per la soglia, salendo o scendendo.
export function passa(r, soglia, scende = false) {
  for (let j = 1; j < r.length; j++) { const i = scende ? r.length - j : j, p = r[i - 1], q = r[i]; if (scende ? p.amp >= soglia && q.amp < soglia : p.amp < soglia && q.amp >= soglia) return p.t + (q.t - p.t) * (soglia - p.amp) / (q.amp - p.amp); }
  return NaN;
}
export const mediana = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
