// note.js — dalle uscite di bach a note pronte da suonare. Nessun suono, solo dati:
// gira anche fuori dal browser.
//
// Una nota: { testo, voce, onset, durata, cents, vel, breakpoints, slots, parziale }
//   onset e durata in ms; breakpoints [[x 0-1, cents, pendenza, vel?], ...]; slots { "1": [...] }
//   Facoltativi, in ms, per i modificatori: prolunga, quanto dura in più dopo la fine, tenendo l'ultimo valore;
//   sale e scende, dissolvenza all'inizio e alla fine al posto di quelle brevi contro i click.

// ---- llll scritti come testo

export function leggiLlll(testo) {
  const pila = [[]]; let i = 0;
  while (i < testo.length) {
    const c = testo[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "[") { pila.push([]); i++; continue; }
    if (c === "]") { if (pila.length < 2) throw Error("unbalanced brackets"); const l = pila.pop(); pila.at(-1).push(l); i++; continue; }
    let p = "", simbolo = false;
    if (c === '"') { simbolo = true; for (i++; i < testo.length && testo[i] !== '"'; i++) p += testo[i] === "\\" ? testo[++i] : testo[i]; i++; }
    else {
      if (c === "`") { simbolo = true; i++; }
      for (; i < testo.length && !/[\s[\]]/.test(testo[i]); i++) p += testo[i] === "\\" ? testo[++i] : testo[i];
    }
    pila.at(-1).push(!simbolo && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(p) ? Number(p) : p);
  }
  if (pila.length > 1) throw Error("unbalanced brackets");
  return pila[0];
}

// "note 1 1 [...]" oppure "chord 1 1 [...]", di roll e di score, in una lista di note.
export function leggiNote(testo) {
  const [tipo, voce, , corpo] = leggiLlll(testo);
  if (tipo !== "note" && tipo !== "chord") return [];
  // Score: durata in figure, durata in ms, onset nella misura, onset in ms, note. Roll: onset, note.
  const score = !Array.isArray(corpo[1]), primo = corpo[score ? 3 : 0], onset = Array.isArray(primo) ? primo[1] : primo;
  return corpo.slice(score ? 4 : 1).filter(Array.isArray).map((n) => {
    if (typeof n[0] !== "number") throw Error(`pitch "${n[0]}" cannot be played: set outputpitchesplayout to 0`);
    const dato = (nome) => n.find((e) => Array.isArray(e) && e[0] === nome)?.slice(1) ?? [];
    return { testo, voce, onset, durata: score ? corpo[1] : n[1], cents: n[0], vel: score ? n[1] : n[2], breakpoints: dato("breakpoints"),
      slots: Object.fromEntries(dato("slots").map((s) => [s[0], s.slice(1)])), parziale: Array.isArray(primo) };
  });
}

// Le acciaccature dello score escono da bach con durata zero: qui durano fino alla nota
// seguente della stessa voce, cioè per lo spazio che bach ha già tolto alla nota di prima.
export function completa(lista) {
  const onset = {};
  for (const n of lista) (onset[n.voce] ??= new Set()).add(n.onset);
  for (const v in onset) onset[v] = [...onset[v]].sort((a, b) => a - b);
  for (const n of lista) if (!(n.durata > 0)) n.durata = (onset[n.voce].find((t) => t > n.onset) ?? n.onset + 60) - n.onset;
  return lista;
}

// ---- Curve di bach

// Le due formule di bach (attributo slopemapping: 0 bach, 1 Max). x e risultato fra 0 e 1.
export function pendenza(x, s, max = false) {
  if (s >= 1) return 0; if (s <= -1) return 1;
  if (max) { const r = 1 / .23, k = (s >= 0 ? 1 : -1) / Math.max(.005, 5 * Math.expm1((1 - Math.abs(s)) * r) / Math.expm1(r)); return Math.expm1(x * k) / Math.expm1(k); }
  if (!s) return x;
  return s > 0 ? Math.pow(x, (1 + s) / (1 - s)) : 1 - Math.pow(1 - x, (1 - s) / (1 + s));
}
// Punti [x, y, pendenza del tratto che arriva qui] in tratti dritti, con un errore massimo su y.
export function raddrizza(punti, errore, max = false) {
  const p = [...punti].sort((a, b) => a[0] - b[0]); if (!p.length) return [];
  const r = [[p[0][0], p[0][1]]];
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1, s = 0] = p[i], y = (t) => y0 + (y1 - y0) * pendenza(t, s, max);
    const dividi = (a, b, n) => {
      const storto = [.25, .5, .75].some((q) => Math.abs(y(a + (b - a) * q) - (y(a) + (y(b) - y(a)) * q)) > errore);
      if (n && storto) { const m = (a + b) / 2; dividi(a, m, n - 1); dividi(m, b, n - 1); } else r.push([x0 + (x1 - x0) * b, b === 1 ? y1 : y(b)]);
    };
    dividi(0, 1, s || max ? 9 : 0);
  }
  return r;
}
export function valore(p, x) {
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i][0] === p[i - 1][0] ? p[i][1] : p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
  return p.at(-1)[1];
}
// Tiene al massimo "quanti" punti, togliendo ogni volta quello che cambia meno la curva.
// Restituisce anche l'errore più grande commesso.
export function sfoltisci(p, quanti) {
  const r = [...p]; let errore = 0;
  while (r.length > quanti) {
    let quale = 1, meno = Infinity;
    for (let i = 1; i < r.length - 1; i++) { const e = Math.abs(valore([r[i - 1], r[i + 1]], r[i][0]) - r[i][1]); if (e < meno) { meno = e; quale = i; } }
    errore = Math.max(errore, meno); r.splice(quale, 1);
  }
  return { punti: r, errore };
}

// ---- Dalla nota al suono

// Lo slot che fa da inviluppo di ampiezza: il primo di tipo "function" con un nome che lo dice.
export function slotAmpiezza(slotinfo) {
  for (const [n, ...campi] of slotinfo) {
    const c = Object.fromEntries(campi.map(([nome, ...v]) => [nome, v]));
    if (c.type?.[0] === "function" && /amp|env|invil|dyn|veloc/i.test(c.name?.join(" ") ?? "")) return { numero: n, nome: c.name.join(" "), range: c.range, dominio: c.domain, tempo: c.temporalmode?.[0] ?? "relative" };
  }
  return null;
}
const forza = (v) => (v / 127) ** 2;

// Punti in secondi: a = ampiezza [t, 0-1], c = altezza [t, cents]. "da" (ms) salta l'inizio della nota.
export function suono(n, slot, { max = false, da = 0 } = {}) {
  const D = n.durata / 1000, fine = D + (n.prolunga ?? 0) / 1000, amp = forza(n.vel);
  let a = [[0, 1], [D, 1]], c = [[0, n.cents], [D, n.cents]], inviluppo = false;
  const s = slot && (n.slots[slot.numero] ?? n.slots[slot.nome]);
  if (s?.length) {
    const [y0, y1] = slot.range, [x0, x1] = slot.dominio, ms = slot.tempo === "milliseconds"; inviluppo = true;
    a = raddrizza(s.map(([x, y, p]) => [ms ? x / 1000 : D * (x - x0) / (x1 - x0), Math.max(0, (y - y0) / (y1 - y0)), p]), .003, max);
  }
  if (n.breakpoints.length > 1) {
    c = raddrizza(n.breakpoints.map(([x, y, p]) => [x * D, n.cents + y, p]), .5, max);
    if (n.breakpoints[0].length > 3 && amp) {   // attributo breakpointshavevelocity
      const v = n.breakpoints.map((b) => [b[0] * D, b[3]]);
      const x = new Set([...a, ...v].map((p) => p[0])); for (let i = 0; i < 48; i++) x.add(i * D / 48);
      a = [...x].sort((p, q) => p - q).map((t) => [t, valore(a, t) * forza(valore(v, t)) / amp]); inviluppo = true;
    }
  }
  const taglia = (p) => [[0, valore(p, da / 1000)], ...p.filter((q) => q[0] > da / 1000 + 1e-6 && q[0] < fine - 1e-6).map((q) => [q[0] - da / 1000, q[1]]), [fine - da / 1000, valore(p, fine)]];
  return { a: bordi(taglia(a), inviluppo, da ? 0 : n.sale / 1000, n.scende / 1000), c: taglia(c), amp, durata: fine - da / 1000, da: da / 1000 };
}
// Salita e discesa brevi, dentro la durata della nota, perché non si sentano click.
// Con sale o scende la dissolvenza incrocia un'altra nota: è a potenza costante, così insieme non calano.
function bordi(a, inviluppo, sale, scende) {
  const D = a.at(-1)[0], su = Math.min(sale || .012, D / (sale ? 2 : 4)), giu = Math.min(scende || (inviluppo ? .012 : .04), D / (scende ? 2 : 4));
  const curva = (quanti, f) => Array.from({ length: quanti - 1 }, (_, i) => f((i + 1) / quanti)), sin = (q) => Math.sin(q * Math.PI / 2);
  return [[0, 0], ...(sale ? curva(5, (q) => [su * q, valore(a, su * q) * sin(q)]) : []), [su, valore(a, su)],
    ...a.filter((p) => p[0] > su + 1e-4 && p[0] < D - giu - 1e-4), [D - giu, valore(a, D - giu)],
    ...(scende ? curva(5, (q) => [D - giu * (1 - q), valore(a, D - giu * (1 - q)) * sin(1 - q)]) : []), [D, 0]];
}

// Quante note suonano insieme al massimo: serve a scegliere il volume. Due note che si incrociano
// in dissolvenza valgono una, altrimenti una legatura abbasserebbe tutto il pezzo.
export function insieme(lista) {
  const p = lista.flatMap((n) => [[n.onset, 1], [n.onset + n.durata + (n.prolunga ?? 0) - (n.scende ?? 0), -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let q = 0, m = 0;
  for (const e of p) m = Math.max(m, q += e[1]);
  return m;
}
