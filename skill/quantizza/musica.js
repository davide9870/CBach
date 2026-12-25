// MUSICA: altezze, llll di bach, documento del roll, warp. Nessuna dipendenza dal browser.
const Musica = (() => {
  const NAT = [0, 200, 400, 500, 700, 900, 1100, 1200], LET = "CDEFGAB";
  // scarto dalla nota naturale (cents) -> glifo Bravura, nome bach, MusicXML
  const ALT = {
    "-25": ["\uE273", "v", "natural-down"], 0: ["", "", "natural"], 25: ["\uE272", "^", "natural-up"], 50: ["\uE282", "q", "quarter-sharp"],
    75: ["\uE275", "#v", "sharp-down"], 100: ["\uE262", "#", "sharp"], 125: ["\uE274", "#^", "sharp-up"], 150: ["\uE283", "#q", "three-quarters-sharp"],
  };
  // Nomi mostrati: C4 = 6000 (Do centrale). Negli llll di bach lo stesso Do si chiama C5. div: 2 = semitoni, 4 = quarti di tono, 8 = ottavi di tono
  function altezza(c, div = 4) {
    const r = 200 / div, rc = Math.round(c / r) * r, o = Math.floor(rc / 1200), m = rc - o * 1200;
    let d = 0; while (NAT[d + 1] <= m) d++;
    let off = m - NAT[d], dn = o * 7 + d;
    if (off > 0 && NAT[d + 1] - m === 25) { off = -25; dn++; }
    const a = ALT[off], l = ((dn % 7) + 7) % 7, ot = Math.floor(dn / 7) - 1;
    return { dn, off, glifo: a[0], xml: a[2], lettera: LET[l], ottava: ot, nome: LET[l] + a[1] + ot, cents: rc, scarto: Math.round((c - rc) * 10) / 10 };
  }
  function daNome(s) { // "C#4", "Eb3", "Gq5", "A#v2", "C4+13c"
    const m = /^\s*([A-Ga-g])([#bxqd^v]*)(-?\d+)\s*(?:([+-]\s*[\d.]+)\s*c)?\s*$/.exec(s); if (!m) return null;
    const v = { "#": 100, b: -100, x: 200, q: 50, d: -50, "^": 25, v: -25 };
    return (+m[3] + 1) * 1200 + NAT[LET.indexOf(m[1].toUpperCase())] + [...m[2]].reduce((a, k) => a + v[k], 0) + (m[4] ? parseFloat(m[4].replace(/\s/g, "")) : 0);
  }
  // CHIAVI: rigo = grado diatonico della prima linea in basso. Le chiavi doppie sono piu righi sullo stesso asse.
  const RIGHI = {
    G: [[37, "\uE050", 2]], F: [[25, "\uE062", 6]], FG: [[37, "\uE050", 2], [25, "\uE062", 6]], GG: [[51, "\uE054", 2], [37, "\uE050", 2]], FF: [[25, "\uE062", 6], [11, "\uE063", 6]],
    FGG: [[51, "\uE054", 2], [37, "\uE050", 2], [25, "\uE062", 6]], FFG: [[37, "\uE050", 2], [25, "\uE062", 6], [11, "\uE063", 6]], FFGG: [[51, "\uE054", 2], [37, "\uE050", 2], [25, "\uE062", 6], [11, "\uE063", 6]],
    G8va: [[44, "\uE053", 2]], G8vb: [[30, "\uE052", 2]], G15ma: [[51, "\uE054", 2]], G15mb: [[23, "\uE051", 2]], F8va: [[32, "\uE065", 6]], F8vb: [[18, "\uE064", 6]], F15ma: [[39, "\uE066", 6]], F15mb: [[11, "\uE063", 6]],
    alto: [[31, "\uE05C", 4]], tenor: [[29, "\uE05C", 6]], percussion: [[37, "\uE069", 4]], none: [[37, "", 0]],
  };
  const chiavePer = (cc) => { if (!cc.length) return "G"; const s = [...cc].sort((a, b) => a - b), lo = s[Math.floor(s.length * .05)], hi = s[Math.floor(s.length * .95)]; return lo < 5700 ? (hi > 8900 ? "FGG" : hi > 6500 ? "FG" : lo < 3400 ? (hi > 5000 ? "FF" : "F8vb") : "F") : hi > 8900 ? (lo > 8000 ? "G15ma" : "GG") : "G"; };

  // ---------- llll
  class Raz { constructor(n, d) { const g = (a, b) => (b ? g(b, a % b) : Math.abs(a)), k = g(n, d) || 1; this.n = (d < 0 ? -n : n) / k; this.d = Math.abs(d) / k; } valueOf() { return this.n / this.d; } toString() { return this.d === 1 ? "" + this.n : this.n + "/" + this.d; } }
  function leggi(testo) {
    const re = /"((?:[^"\\]|\\.)*)"|([[\](){}])|([^\s[\](){}"]+)/g, st = [[]]; let m;
    while ((m = re.exec(testo))) {
      if (m[1] != null) st[st.length - 1].push(m[1].replace(/\\(.)/g, "$1"));
      else if (m[2]) { if ("[({".includes(m[2])) { const n = []; st[st.length - 1].push(n); st.push(n); } else { if (st.length < 2) throw Error("llll: c'è una parentesi chiusa di troppo"); st.pop(); } }
      else { const t = m[3], q = /^(-?\d+)\/(\d+)$/.exec(t); st[st.length - 1].push(q && +q[2] ? new Raz(+q[1], +q[2]) : /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t) ? +t : t); }
    }
    if (st.length > 1) throw Error("llll: manca " + (st.length - 1) + (st.length === 2 ? " parentesi chiusa" : " parentesi chiuse"));
    return st[0];
  }
  const num = (v, dec = 3) => { const r = +(+v).toFixed(dec); return Number.isInteger(r) ? r + "." : "" + r; };
  const sim = (s) => (/^[A-Za-z_À-ÿ][\wÀ-ÿ.\-']*$/.test(s) && s !== "nil" ? s : '"' + String(s).replace(/["\\]/g, "\\$&") + '"');
  const scrivi = (x) => (Array.isArray(x) ? "[" + x.map(scrivi).join(" ") + "]" : x instanceof Raz ? x.toString() : typeof x === "number" ? (Number.isInteger(x) ? "" + x : num(x, 5)) : sim(x));

  // ---------- documento
  const SLOT0 = (n, o = {}) => ({ name: "slot " + n, type: "function", key: "", color: "#d9bd82", access: "readandwrite", temporalmode: "none", extend: 0, domain: [0, 1], domainslope: 0, range: [0, 1], slope: 0, zrange: [0, 1], zslope: 0, ysnap: "", zsnap: "", default: 0, representation: "", grid: "", singleslotfortiednotes: 1, copywhensplit: 1, follownotehead: 0, width: "auto", height: "auto", background: 0, popup: 1, linkto: "none", rightclick: 0, warp: "elastico", ...o });
  const COLSLOT = ["#eb0000", "#0000de", "#00851a", "#8a6a00", "#c65a00", "#c000a0", "#007fb0", "#5b8c00", "#8000ff", "#0b8f5c"];
  let seme = 1; const id = () => "n" + (seme++).toString(36);
  function nuovo(o = {}) {
    const d = { titolo: "Senza titolo", voci: [], slotinfo: {}, note: [], marker: [], warp: { mostra: false, m: [], modo: 0, q: 100 }, griglia: { on: true, bpm: 60, fig: "1/8", inizio: 0 }, loop: { on: false, mostra: false, a: 0, z: 1000 }, ...o };
    if (!d.voci.length) d.voci = [{ nome: "Voce 1", chiave: "G" }];
    d.voci = d.voci.map((v, i) => ({ nome: "Voce " + (i + 1), chiave: "G", midi: i + 1, tono: "CM", linee: "1 2 3 4 5", lock: 0, mute: 0, solo: 0, ...v }));
    for (const k in d.slotinfo) d.slotinfo[k] = SLOT0(k, { color: COLSLOT[(k - 1) % 10], ...d.slotinfo[k] });
    const usati = new Set(); d.note = d.note.map((n) => { let i = n.id; if (!i || usati.has(i)) i = id(); usati.add(i); for (const j of [i, n.lg]) { const m = /^n([0-9a-z]+)$/.exec(j || ""); if (m) seme = Math.max(seme, parseInt(m[1], 36) + 1 || 1); } return { nome: "", lock: 0, mute: 0, solo: 0, bp: [], sl: {}, v: 0, vel: 80, d: 500, ...n, id: i }; });
    const vis = new Set(); for (const n of d.note) { while (vis.has(n.id)) n.id = id(); vis.add(n.id); }
    { const w = d.warp || {}; d.warp = { mostra: w.mostra ?? !!w.attivo, m: w.attivo === false ? [] : w.m || [], modo: w.modo || 0, q: w.q ?? 100 }; }
    d.griglia = { on: true, bpm: 60, fig: "1/8", inizio: 0, ...d.griglia }; if (!FIGURE[d.griglia.fig]) d.griglia.fig = "1/8"; d.loop = { on: false, mostra: false, a: 0, z: 1000, ...d.loop }; d.marker = d.marker.map((m) => ({ nome: "", ruolo: "none", valore: "", ...m }));
    return d;
  }
  const fine = (note) => note.reduce((a, n) => Math.max(a, n.on + n.d), 0);
  const TEMP = new Set(["function", "3dfunction", "spat", "dynfilter"]);

  // ---------- bach.roll
  const daBach = (s) => { const c = daNome(s); return c == null ? null : c - 1200; };
  const altC = (x) => (typeof x === "number" || x instanceof Raz ? +x : daBach(String(x)));
  function daRoll(testo) {
    const L = leggi(testo.trim()); if (L[0] === "roll") L.shift(); else if (Array.isArray(L[0]) && L.length === 1 && L[0][0] === "roll") return daRoll(scrivi(L[0]).slice(1, -1));
    if (L[0] === "score") throw Error("È uno score: usa l'importazione dello score");
    const d = { voci: [], slotinfo: {}, note: [], marker: [] }, T = {}; let v = -1; const avvisi = [];
    const isTesta = (x) => Array.isArray(x) && typeof x[0] === "string";
    for (const x of L) {
      if (!Array.isArray(x)) continue;
      if (isTesta(x)) { T[x[0]] = x.slice(1); continue; }
      v++; const voce = { nome: "Voce " + (v + 1) }; d.voci.push(voce);
      if (typeof x[x.length - 1] === "number") { const f = x[x.length - 1]; voce.lock = f & 1 ? 1 : 0; voce.mute = f & 2 ? 1 : 0; voce.solo = f & 4 ? 1 : 0; }
      for (const ch of x) {
        if (!Array.isArray(ch) || typeof ch[0] === "string") continue; const on = +ch[0], cf = typeof ch[ch.length - 1] === "number" && ch.length > 1 ? ch[ch.length - 1] : 0;
        for (const q of ch.slice(1)) { if (!Array.isArray(q) || (typeof q[0] === "string" && daNome(q[0]) == null)) continue; const n = notaDa(q, avvisi); if (!n) continue; n.v = v; n.on = on; n.lock |= cf & 1; n.mute |= cf & 2 ? 1 : 0; n.solo |= cf & 4 ? 1 : 0; d.note.push(n); }
      }
    }
    if (v < 0) throw Error("llll: non trovo nessuna voce");
    const at = (k, f) => (T[k] || []).forEach((x, i) => d.voci[i] && f(d.voci[i], x));
    at("clefs", (o, x) => { if (RIGHI[x]) o.chiave = x; }); at("voicenames", (o, x) => (o.nome = Array.isArray(x) ? x.join(" ") : "" + x)); at("midichannels", (o, x) => (o.midi = +x)); at("keys", (o, x) => (o.tono = "" + x));
    if (!T.clefs) d.voci.forEach((o, i) => (o.chiave = chiavePer(d.note.filter((n) => n.v === i).map((n) => n.c))));
    for (const m of T.markers || []) if (Array.isArray(m)) d.marker.push({ ms: +(Array.isArray(m[0]) ? 0 : m[0]), nome: "" + (Array.isArray(m[1]) ? m[1].join(" ") : m[1] ?? ""), ruolo: typeof m[2] === "string" ? m[2] : "none", valore: m.length > 3 ? m.slice(3).map(scrivi).join(" ") : "" });
    if (T.loop) d.loop = { a: +T.loop[0], z: +T.loop[1], mostra: true, on: false };
    slotDa(T.slotinfo, d); if (avvisi.length) d.avvisi = [...new Set(avvisi)];
    return nuovo(d);
  }
  function slotDa(S, d) {
    for (const s of S || []) { if (!Array.isArray(s)) continue; const o = {}; for (const p of s.slice(1)) if (Array.isArray(p)) { const k = p[0], r = p.slice(1); o[k] = k === "domain" || k === "range" || k === "zrange" ? r.slice(0, 2).map(Number) : k === "color" ? "#" + r.slice(0, 3).map((c) => Math.round(+c * 255).toString(16).padStart(2, "0")).join("") : ["ysnap", "zsnap", "grid", "representation"].includes(k) ? r.map((q) => (typeof q === "string" ? q : scrivi(q))).join(" ") : r.length > 1 ? r.map(scrivi).join(" ") : r[0] instanceof Raz ? +r[0] : r[0] ?? ""; if (["range", "domain", "zrange"].includes(k) && r.length > 2) o[{ range: "slope", domain: "domainslope", zrange: "zslope" }[k]] = +r[2]; } if (typeof s[0] === "number") d.slotinfo[s[0]] = o; }
    for (const n of d.note) for (const k in n.sl) d.slotinfo[k] = d.slotinfo[k] || {};
  }
  function notaDa(q, avvisi, score) { // [cents durata velocity ...] nel roll, [cents velocity legatura ...] nello score
    const c = altC(q[0]); if (c == null || Number.isNaN(c)) { avvisi.push("altezza non riconosciuta: " + q[0]); return null; }
    const n = { c, bp: [], sl: {} }, nums = q.slice(1).filter((x) => typeof x === "number" || x instanceof Raz);
    if (score) { n.vel = nums[0] ?? 80; n.leg = nums[1] ? 1 : 0; } else { n.d = +(nums[0] ?? 500); n.vel = +(nums[1] ?? 80); }
    const f = nums.length > 2 ? +nums[2] : 0; n.lock = f & 1; n.mute = f & 2 ? 1 : 0; n.solo = f & 4 ? 1 : 0;
    for (const s of q.slice(1)) { if (!Array.isArray(s)) continue;
      if (s[0] === "breakpoints") n.bp = s.slice(1).filter(Array.isArray).map((b) => [+b[0], +b[1], +(b[2] ?? 0)]);
      else if (s[0] === "slots") for (const k of s.slice(1)) { if (Array.isArray(k) && typeof k[0] === "number") n.sl[k[0]] = k.slice(1).map((p) => (Array.isArray(p) ? semplice(p) : p instanceof Raz ? +p : p)); }
      else if (s[0] === "name") n.nome = s.slice(1).map((t) => (Array.isArray(t) ? scrivi(t) : t)).join(" "); }
    if (n.bp.length && n.bp[0][0] > 0) n.bp.unshift([0, 0, 0]);
    if (n.bp.length < 2 || n.bp.every((b) => Math.abs(b[1]) < .01)) n.bp = [];
    return n;
  }
  const semplice = (p) => p.map((x) => (Array.isArray(x) ? semplice(x) : x instanceof Raz ? +x : x));
  const flag = (o) => (o.lock ? 1 : 0) + (o.mute ? 2 : 0) + (o.solo ? 4 : 0);
  const coda = (n) => (n.bp.length ? ` [breakpoints ${n.bp.map((b) => `[${num(b[0], 5)} ${num(b[1])} ${num(b[2])}]`).join(" ")}]` : "") + (Object.keys(n.sl).some((k) => n.sl[k]?.length) ? ` [slots ${Object.keys(n.sl).filter((k) => n.sl[k]?.length).map((k) => `[${k} ${n.sl[k].map((p) => (Array.isArray(p) ? "[" + p.map((x) => (typeof x === "number" ? num(x, 5) : scrivi(x))).join(" ") + "]" : scrivi(p))).join(" ")}]`).join(" ")}]` : "") + (n.nome ? ` [name ${sim(n.nome)}]` : "");
  function testata(d, conMs = true) {
    const hex = (h) => [1, 3, 5].map((i) => num(parseInt(h.slice(i, i + 2), 16) / 255)).join(" "), S = Object.entries(d.slotinfo);
    const val = (k, v) => (k === "color" ? hex(v) : Array.isArray(v) ? v.map((x) => num(x)).join(" ") : typeof v === "number" ? "" + v : ["ysnap", "zsnap", "grid", "representation"].includes(k) ? (k === "representation" ? sim(v) : v) : sim(v));
    return (S.length ? ` [slotinfo ${S.map(([k, s]) => `[${k} ${["name", "type", "key", "color", "access", "temporalmode", "extend", "domain", "domainslope", "range", "slope", "representation", "grid", "ysnap", "default", "width", "height", "linkto", "background"].filter((p) => s[p] !== "" && s[p] != null && s[p] !== "auto" && !(p === "linkto" && s[p] === "none")).map((p) => `[${p} ${val(p, s[p])}]`).join(" ")}]`).join(" ")}]` : "") +
      ` [clefs ${d.voci.map((v) => v.chiave).join(" ")}] [keys ${d.voci.map((v) => v.tono).join(" ")}] [voicenames ${d.voci.map((v) => sim(v.nome)).join(" ")}] [midichannels ${d.voci.map((v) => v.midi).join(" ")}]` +
      (conMs && d.marker.length ? ` [markers ${d.marker.map((m) => `[${num(m.ms)} ${sim(m.nome)} ${m.ruolo}${m.valore ? " " + m.valore : ""}]`).join(" ")}]` : "") + (conMs && d.loop.mostra ? ` [loop ${num(d.loop.a)} ${num(d.loop.z)}]` : "");
  }
  function aRoll(d, note = d.note, testa = true) {
    return (testa ? "roll" + testata(d) : "roll") + "\n" + d.voci.map((vo, v) => {
      const G = new Map(); for (const n of note.filter((n) => n.v === v).sort((a, b) => a.on - b.on || a.c - b.c)) { const k = Math.round(n.on * 10); (G.get(k) || G.set(k, []).get(k)).push(n); }
      return "[" + [...G.values()].map((g) => `[${num(g[0].on)} ${g.map((n) => `[${num(n.c)} ${num(n.d)} ${Math.round(n.vel)}${coda(n)} ${flag(n)}]`).join(" ")} 0]`).join(" ") + ` ${flag(vo)}]`;
    }).join("\n") + "\n";
  }

  // posizione continua sul rigo (in gradi) di un'altezza in cents, e inversa: serve a trascinare le note
  const grado = (c) => { const o = Math.floor(c / 1200), m = c - o * 1200; let d = 0; while (NAT[d + 1] <= m) d++; return o * 7 + d + (m - NAT[d]) / (NAT[d + 1] - NAT[d]); };
  const daGrado = (g) => { const o = Math.floor(g / 7), r = g - o * 7, d = Math.floor(r); return o * 1200 + NAT[d] + (r - d) * (NAT[d + 1] - NAT[d]); };

  // ---------- curve: la pendenza (da -1 a 1) sta nel punto finale del segmento, con la stessa formula di bach
  const piega1 = (t, s) => (!s ? t : s > 0 ? Math.pow(t, (1 + s) / (1 - Math.min(s, .99))) : 1 - Math.pow(1 - t, (1 - s) / (1 + Math.max(s, -.99))));
  // posizioni lungo una curva, piu fitte dove e ripida: passi uguali di (tempo + valore)
  function passi(s, N) { const o = []; for (let j = 1; j < N; j++) { let a = 0, b = 1; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; m + piega1(m, s) < 2 * j / N ? (a = m) : (b = m); } o.push((a + b) / 2); } return o; }
  const tipo2 = (t) => t === "spat" || t === "3dfunction";
  const pend = (p, tipo) => (tipo === "spat" || tipo === "3dfunction" ? 0 : typeof p[2] === "number" ? p[2] : 0);
  function interp(P, x, tipo) { if (x <= P[0][0]) return P[0]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const f = piega1((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1), pend(P[i], tipo)); return P[i].map((v, k) => (k === 0 ? x : k === 2 && !tipo2(tipo) ? 0 : typeof v === "number" ? P[i - 1][k] + (v - P[i - 1][k]) * f : v)); } return P[P.length - 1]; }
  // sostituisce i segmenti curvi con punti ravvicinati (tutti, oltre a quelli attraversati da un taglio)
  function spezza(P, solo) { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const s = pend(P[i]); if (s && P[i][1] !== P[i - 1][1] && (!solo || solo.some((q) => q > P[i - 1][0] && q < P[i][0]))) { for (const t of passi(s, 10)) { const x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t; o.push([x, interp(P, x)[1], 0]); } o.push([P[i][0], P[i][1], 0]); } else o.push(P[i]); } return o; }

  // ---------- griglia del roll: tempo + figura. ms(figura) con figura = frazione di semibreve
  const FIGURE = { "1/1": 1, "1/2": .5, "1/4": .25, "1/8": .125, "1/16": .0625, "1/32": .03125, "1/4.": .375, "1/8.": .1875, "1/2 terzina": 1 / 3, "1/4 terzina": 1 / 6, "1/8 terzina": 1 / 12, "1/16 sestina": 1 / 24, "1/16 quintina": 1 / 20, "1/16 settimina": 1 / 28 };
  const passo = (g) => FIGURE[g.fig] * 240000 / g.bpm;
  const aggancia = (g, t) => { const p = passo(g); return g.inizio + Math.round((t - g.inizio) / p) * p; };

  // ---------- warp: marker [origine, destinazione] in ms, messi a mano e sempre attivi.
  // L'inizio del roll (0) resta fermo; dopo l'ultimo marker il contenuto trasla.
  const attivo = (w) => w.m.some(([a, b]) => Math.abs(a - b) > .001);
  const marcatori = (w) => [...w.m].sort((a, b) => a[0] - b[0]).map(([a, b]) => [a, a + (b - a) * w.q / 100]);
  function mappa(W) { const Z = W.length && W[0][0] > 0 && W[0][1] > 0 ? [[0, 0], ...W] : W; return (t) => { if (!Z.length) return t; if (t <= Z[0][0]) return t + Z[0][1] - Z[0][0]; for (let i = 1; i < Z.length; i++) if (t <= Z[i][0]) return Z[i - 1][1] + (t - Z[i - 1][0]) * (Z[i][1] - Z[i - 1][1]) / (Z[i][0] - Z[i - 1][0]); const z = Z[Z.length - 1]; return t + z[1] - z[0]; }; }
  const inversa = (W) => mappa(W.map(([a, b]) => [b, a]));
  function effettive(d, puliti) { // le note come si vedono e si sentono: con il warp applicato. puliti = solo i punti originali, spostati, senza quelli aggiunti ai marker
    const w = d.warp; if (!attivo(w)) return d.note;
    const W = marcatori(w), f = mappa(W);
    return d.note.map((n) => {
      const on = f(n.on), dur = Math.max(1, w.modo ? n.d : f(n.on + n.d) - on), r = dur / n.d, dentro = w.modo || puliti ? [] : W.map((m) => (m[0] - n.on) / n.d).filter((q) => q > 0 && q < 1);
      const piega = (P) => { if (w.modo || P.length < 2) return P; const X = [...(dentro.length ? spezza(P, dentro) : P)]; for (const q of dentro) if (!X.some((p) => Math.abs(p[0] - q) < 1e-4) && q > P[0][0] && q < P[P.length - 1][0]) X.push([...interp(P, q)]); return X.sort((a, b) => a[0] - b[0]).map((p) => [(f(n.on + n.d * p[0]) - on) / dur, ...p.slice(1)]); };
      const sl = {}; for (const k in n.sl) { const s = d.slotinfo[k], P = n.sl[k]; if (!s || !TEMP.has(s.type) || !Array.isArray(P[0])) sl[k] = P; else if (s.warp === "fisso") sl[k] = fissa(P, r); else sl[k] = s.type === "function" ? piega(P) : P; }
      return { ...n, on, d: dur, bp: n.bp.length ? piega(n.bp) : n.bp, sl };
    });
  }
  function fissa(P, r) { // curva che conserva la velocita: tagliata se la nota si accorcia, ultimo valore tenuto se si allunga
    let E = P.map((p) => [p[0] / r, ...p.slice(1)]); if (E.some((p) => p[0] > 1)) E = spezza(E, [1]); const k = E.findIndex((p) => p[0] > 1 + 1e-9);
    if (k > 0) return [...E.slice(0, k), [1, ...interp(E, 1).slice(1)]]; if (E[E.length - 1][0] < 1 - 1e-9) E.push([1, ...E[E.length - 1].slice(1)]); return E;
  }
  function taglia(P, a, z, tipo) { // parte di una curva fra le posizioni relative a e z, riportata a 0-1
    if (!P.length || !Array.isArray(P[0])) return P; if (!tipo2(tipo)) P = spezza(P, [a, z]); const L = z - a || 1, A = [...interp(P, a, tipo)], Z = [...interp(P, z, tipo)]; A[0] = a; Z[0] = z;
    return [A, ...P.filter((p) => p[0] > a + 1e-6 && p[0] < z - 1e-6), Z].map((p) => [(p[0] - a) / L, ...p.slice(1)]);
  }
  return { altezza, daNome, RIGHI, chiavePer, Raz, leggi, scrivi, num, sim, nuovo, SLOT0, COLSLOT, id, fine, TEMP, daRoll, aRoll, testata, notaDa, slotDa, coda, flag, grado, daGrado, piega1, passi, spezza, FIGURE, passo, aggancia, attivo, marcatori, mappa, inversa, interp, effettive, fissa, taglia };
})();
if (typeof module !== "undefined") module.exports = Musica;
