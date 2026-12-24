// Prova dell'ascolto: suona nel browser, registra e misura.
//   bash compila/web.sh && node prove/ascolto/prova.mjs [nome della prova...]
// I valori attesi si calcolano qui dagli llll, non dal codice di web/ascolto.
import { readFileSync } from "node:fs";
import { apri } from "./banco.mjs";
import { mediana, passa, segui } from "./analisi.mjs";

const radice = new URL("../../", import.meta.url).pathname, kit = (n) => readFileSync(`${radice}kit-max/esempi/${n}.txt`, "utf8").replace(/\s+/g, " ");
const scelte = process.argv.slice(2), prove = []; let ko = 0, ok = 0;
const prova = (nome, f) => { if (!scelte.length || scelte.some((s) => nome.includes(s))) prove.push([nome, f]); };
const controlla = (cosa, si, valore = "") => { si ? ok++ : ko++; console.log(`${si ? "ok     " : "FALLITA"} ${cosa}${valore === "" ? "" : ": " + valore}`); };
const ms = (v) => `${v.toFixed(1)} ms`, peggio = (v) => Math.max(...v.map(Math.abs));
const manda = (testo, poi = "") => `(o, a, m) => { m.invia(o, 0, ${JSON.stringify(testo)}); m.invia(o, 0, "setcursor 0"); ${poi} a.suona(o); }`;
const curva = (x, s) => (s > 0 ? x ** ((1 + s) / (1 - s)) : 1 - (1 - x) ** ((1 - s) / (1 + s)));
const spezzata = (p) => (x) => { let i = 1; while (i < p.length - 1 && p[i][0] < x) i++; const [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * curva(Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))), b[2] ?? 0); };

// Misura ogni nota attesa: { t, d in secondi, c in cents, a: inviluppo 0-1, g: glissando in cents }.
// zero: istante della registrazione che vale onset 0; se manca si ricava dalla prima nota.
function misura(r, note, zero) {
  const T0 = zero ?? (() => { const e = r.y.findIndex((v) => Math.abs(v) > 1e-4); return e / r.sr - note[0].t; })();
  const righe = note.map((n) => {
    const c = (t) => n.c + (n.g ? n.g(Math.min(1, Math.max(0, (t - T0 - n.t) / n.d))) : 0), s = segui(r.y, r.sr, c, T0 + n.t - .06, T0 + n.t + n.d + .06, { finestra: .01 });
    const dentro = s.filter((p) => p.t > T0 + n.t + .045 && p.t < T0 + n.t + n.d - .07), m = n.a ? 0 : mediana(dentro.map((p) => p.amp));
    return { n, s, dentro, m, T0, su: (passa(s, m / 2) - T0 - n.t) * 1000 - 6, giu: (passa(s, m / 2, true) - T0 - n.t - n.d) * 1000 + 20, altezza: peggio(dentro.filter((p) => p.scarto !== undefined && p.amp > .02).map((p) => p.scarto)) };
  });
  return { righe, T0 };
}
function dritte(nome, r, note, zero) {
  const { righe, T0 } = misura(r, note, zero);
  if (process.env.V) righe.forEach((q) => console.log(q.n.t.toFixed(3), q.n.c, q.n.d.toFixed(3), "su", q.su.toFixed(1), "giu", q.giu.toFixed(1), "m", q.m.toFixed(3), "alt", q.altezza.toFixed(1)));
  controlla(`${nome}: ${note.length} onset al loro posto`, peggio(righe.map((q) => q.su)) < 3, `errore massimo ${ms(peggio(righe.map((q) => q.su)))}`);
  controlla(`${nome}: durate`, peggio(righe.map((q) => q.giu)) < 4, `errore massimo ${ms(peggio(righe.map((q) => q.giu)))}`);
  controlla(`${nome}: altezze`, peggio(righe.map((q) => q.altezza)) < 6, `scarto massimo ${peggio(righe.map((q) => q.altezza)).toFixed(1)} cents`);
  controlla(`${nome}: nessuna nota in ritardo`, r.conta.tardi === 0, `${r.conta.note} note, ${r.conta.tardi} tardi`);
  return { righe, T0 };
}
function cursore(nome, r, T0, giro) {
  const zero = T0 + r.primo / r.sr, d = r.cursore.filter(([, q]) => Number.isFinite(q) && q > 30).map(([t, q]) => { let x = (t - zero) * 1000; if (giro) while (x >= giro[1]) x -= giro[1] - giro[0]; return q - x; }).filter((x) => !giro || Math.abs(x) < 100);
  controlla(`${nome}: cursore a tempo con ciò che si sente`, Math.abs(mediana(d)) < 8 && d.length > 20, `scarto mediano ${ms(mediana(d))}, massimo ${ms(peggio(d))}, ${d.length} fotogrammi`);
}

prova("roll, note e accordi", async (b) => {
  const N = [[0, 6000, 400], [250, 7200, 200], [500, 6400, 900], [500, 7100, 900], [1100, 5500, 250], [1500, 6050, 400], [1500, 8425, 400]];
  const r = await b.registra("roll", 2700, [[0, manda(`roll [ ${N.map(([t, c, d]) => `[ ${t}. [ ${c}. ${d}. 100 ] ]`).join(" ")} ]`)]]);
  const { T0 } = dritte("roll", r, N.map(([t, c, d]) => ({ t: t / 1000, c, d: d / 1000 }))); cursore("roll", r, T0);
});
prova("glissandi, inviluppi e curve (kit roll-3)", async (b) => {
  // Le due note dell'accordo a 5000 ms si incrociano: si suonano una alla volta, spostate, per poterle misurare.
  const tutto = kit("roll-3-slot-glissandi-curve"), due = "[6700. 1900. 90 [breakpoints [0. 0. 0.] [1. -1200. -0.4]]]"; if (!tutto.includes(due)) throw Error("esempio cambiato");
  const r = await b.registra("roll", 9600, [[0, manda(tutto.replace(due, "").replace(/\]\s*$/, `[7000. ${due}]]`))]]), v = (x) => (x / 127) ** 2;
  const note = [{ t: 0, d: 1.4, c: 6000, amp: v(100), g: spezzata([[0, 0], [1, 700]]), a: spezzata([[0, 0], [.25, 1], [1, 0]]) },
    { t: 1.5, d: 1.4, c: 7200, amp: v(100), g: spezzata([[0, 0], [.5, -500, .6], [1, 200, -.6]]), a: spezzata([[0, 100 / 127], [.5, 20 / 127, -.5], [1, 110 / 127, .5]]) },
    { t: 5, d: 1.9, c: 6000, amp: v(90), g: spezzata([[0, 0], [.3, 0], [.7, 400], [1, 400]]), a: () => 1 }, { t: 7, d: 1.9, c: 6700, amp: v(90), g: spezzata([[0, 0], [1, -1200, -.4]]), a: () => 1 }];
  const { righe } = misura(r, note), volume = .5 * Math.SQRT1_2;
  righe.forEach((q, i) => {
    const amp = q.dentro.map((p) => p.amp / volume / q.n.amp - q.n.a((p.t - q.T0 - q.n.t) / q.n.d));
    controlla(`nota ${i + 1}: glissando`, q.altezza < 12, `scarto massimo ${q.altezza.toFixed(1)} cents`);
    controlla(`nota ${i + 1}: ampiezza`, peggio(amp) < .06, `scarto massimo ${(peggio(amp) * 100).toFixed(1)}%`);
  });
  controlla("glissandi: nessuna nota in ritardo", r.conta.tardi === 0, `${r.conta.note} note, ${r.conta.tardi} tardi`);
});
prova("score, tempi diversi per voce (kit score-3)", async (b) => {
  const N = [], voce = (l) => { let t = 0; for (const [c, d] of l) { N.push({ t, d, c }); t += d; } }, q = 60 / 90;
  voce([[6700, 1], [6900, 1], [7100, 1], [7200, 1], [7400, 2], [7600, 2], [7700, 4]]);
  // Terza misura della seconda voce: da 90 a 120 in tre quarti. In bach cresce in modo lineare
  // la durata del quarto, non il numero del metronomo.
  const s = (x) => q * x + (.5 - q) * x * x / 6, acc = [[5500, 0, .5], [5300, .5, 1], [5200, 1, 1.5], [5000, 1.5, 2], [4800, 2, 3]].map(([c, a, z]) => [c, s(z) - s(a)]);
  voce([[4800, q], [5000, q], [5200, q], [5300, 3 * q], ...acc, [4700, 1], [4500, .5], [4300, 1.5]]);
  const r = await b.registra("score", 13500, [[0, manda(kit("score-3-tempi-diversi"))]]); const { T0 } = dritte("score", r, N); cursore("score", r, T0);
});
prova("loop", async (b) => {
  const r = await b.registra("roll", 4000, [[0, manda("roll [ [ 0. [ 6000. 150. 100 ] ] [ 300. [ 6400. 200. 100 ] ] [ 700. [ 6900. 200. 100 ] ] [ 1200. [ 7400. 100. 100 ] ] ]", "m.invia(o, 0, 'loop 300 1000'); a.loop(o, true);")], [3600, "(o, a) => { a.ferma(o); a.loop(o, false); }"]]);
  const N = [{ t: 0, c: 6000, d: .15 }]; for (let g = 0; g < 4; g++) N.push({ t: .3 + .7 * g, c: 6400, d: .2 }, { t: .7 + .7 * g, c: 6900, d: .2 });
  const { T0 } = dritte("loop, 4 giri", r, N); cursore("loop", r, T0, [300, 1000]);
  controlla("la nota fuori dal loop non suona", !r.uscite.some(([, t]) => t.includes("7400.")));
});
prova("solo, mute e selezione", async (b) => {
  const L = "roll [ [ 0. [ 6000. 200. 100 0 ] ] [ 300. [ 6400. 200. 100 2 ] ] [ 600. [ 6900. 200. 100 4 ] ] ]", escono = (r) => r.uscite.filter(([, t]) => t.startsWith("note")).map(([, t]) => t.match(/\[ \[?.*?\[ (\d+)/)[1]).join(" ");
  let r = await b.registra("roll", 1300, [[0, manda(L.replace("100 4", "100 0"))]]); controlla("mute", escono(r) === "6000 6900", escono(r));
  r = await b.registra("roll", 1300, [[0, manda(L)]]); controlla("solo", escono(r) === "6900", escono(r)); const e = r.y.reduce((s, v) => Math.max(s, Math.abs(v)), 0); controlla("la nota in solo si sente", e > .1);
  r = await b.registra("roll", 1300, [[0, `(o, a, m) => { m.invia(o, 0, ${JSON.stringify(L.replace(/100 [24]/g, "100 0"))}); m.invia(o, 0, "sel chord 2"); m.invia(o, 0, "setcursor 0"); a.suona(o, true); }`]]); controlla("selezione", escono(r) === "6400", escono(r));
});
prova("pausa e ripresa a metà nota", async (b) => {
  const r = await b.registra("roll", 2900, [[0, manda("roll [ [ 0. [ 6900. 1500. 100 [ breakpoints [ 0. 0. 0. ] [ 1. 1200. 0. ] ] ] ] ]")], [700, "(o, a) => { window.q = a.oggetti.get(o).cursore; a.pausa(o); }"], [1200, "(o, a, m) => { window.p = m.chiedi(o, 'getcursor')[0][1]; a.suona(o); }"]]);
  const [prima, dopo, latenza] = await b.p.evaluate(() => [window.q, Number(window.p.split(" ")[1]), ascolto.suoni.latenza * 1000]), i = r.y.findIndex((v) => Math.abs(v) > 1e-4) / r.sr;
  controlla("il cursore resta dove si è sentita la pausa", Math.abs(prima - dopo) < 12, `${ms(prima)} e ${ms(dopo)}`);
  const z = r.y.findIndex((v, k) => k / r.sr > i + .3 && !r.y.subarray(k, k + 4000).some((x) => Math.abs(x) > 1e-4)) / r.sr, k = r.y.findIndex((v, k) => k / r.sr > z + .05 && Math.abs(v) > 1e-4) / r.sr;
  const s = segui(r.y, r.sr, (t) => 6900 + 1200 * (t - k + dopo / 1000) / 1.5, k, k + 1.4 - dopo / 1000).filter((p) => p.t > k + .05 && p.scarto !== undefined);
  controlla("la ripresa prende il glissando dal punto giusto", peggio(s.map((p) => p.scarto)) < 8, `scarto massimo ${peggio(s.map((p) => p.scarto)).toFixed(1)} cents`);
  controlla("ciò che si è sentito prima della pausa coincide con il cursore", Math.abs((z - i) * 1000 - 15 - latenza - dopo) < 12, `${ms((z - i) * 1000 - 15 - latenza)} usciti dagli altoparlanti, cursore a ${ms(dopo)}`);
});
prova("stop senza click", async (b) => {
  const r = await b.registra("roll", 1300, [[0, manda("roll [ [ 0. [ 4800. 3000. 127 ] ] [ 750. [ 6900. 300. 127 ] ] ]")], [700, "(o, a) => { window.t = a.suoni.ora; a.ferma(o); }"]]), t = await b.p.evaluate(() => window.t) - r.primo / r.sr;
  const fine = r.y.findLastIndex((v) => Math.abs(v) > 1e-4) / r.sr; controlla("silenzio dopo lo stop", (fine - t) * 1000 < 80, `dopo ${ms((fine - t) * 1000)}; la nota già prenotata non parte`);
  let salto = 0; for (let i = Math.round((t - .02) * r.sr); i < r.y.length - 1; i++) salto = Math.max(salto, Math.abs(r.y[i + 1] - r.y[i])); controlla("nessun click", salto < .02, `salto massimo fra due campioni ${salto.toFixed(4)}`);
});
prova("modifiche durante l'ascolto", async (b) => {
  const r = await b.registra("roll", 2200, [[0, manda("roll [ [ 0. [ 6000. 200. 100 ] ] [ 1000. [ 6400. 200. 100 ] ] ]")], [400, "(o, a, m) => { m.invia(o, 0, 'addchord [ 700. [ 7600. 200. 100 ] ]'); m.invia(o, 0, 'sel chord 3, cents = 6900'); }"]]);
  dritte("nota aggiunta e nota cambiata mentre suona", r, [{ t: 0, c: 6000, d: .2 }, { t: .7, c: 7600, d: .2 }, { t: 1, c: 6900, d: .2 }]);
});
prova("modificatori", async (b) => {
  const L = "roll [ [ 0. [ 6000. 300. 127 [ slots [ 1 [ 0. 127. 0. ] [ 1. 64. 0. ] ] ] ] ] [ 360. [ 6700. 300. 127 ] ] ]";
  const r = await b.registra("roll", 1500, [[0, `(o, a, m) => { a.modificatori = [(note) => { window.viste = note.length; note[0].prolunga = 200; return note; }]; m.invia(o, 0, ${JSON.stringify(L)}); m.invia(o, 0, "setcursor 0"); window.uno = JSON.stringify(m.chiedi(o, "dump body")); a.suona(o); }`], [1400, "(o, a, m) => { window.due = JSON.stringify(m.chiedi(o, 'dump body')); a.modificatori = []; a.cambio(o, 1); }"]]);
  const [viste, uguali] = await b.p.evaluate(() => [window.viste, window.uno === window.due]); controlla("il modificatore riceve tutte le note prima dell'avvio", viste === 2); controlla("il roll non cambia", uguali);
  const T0 = r.y.findIndex((v) => Math.abs(v) > 1e-4) / r.sr, s = segui(r.y, r.sr, () => 6000, T0, T0 + .7), in_ = (t) => mediana(s.filter((p) => Math.abs(p.t - T0 - t) < .025).map((p) => p.amp));
  controlla("la nota prolungata tiene l'ultimo valore e finisce 200 ms dopo", Math.abs(in_(.42) / (in_(.1) / (1 - 63 / 127 / 3) * 64 / 127) - 1) < .03 && Math.abs((passa(s, in_(.45) / 2, true) - T0) * 1000 - 494) < 6, `fine a ${ms((passa(s, in_(.45) / 2, true) - T0) * 1000 + 6)}, livello ${in_(.42).toFixed(3)}`);
});
prova("acciaccature", async (b) => {
  const r = await b.registra("score", 2600, [[0, manda("score [ [ [ [ 2 4 ] [ [ 1/4 60 ] ] ] [ 1/4 [ 6000. 100 ] ] [ g [ 1/8 [ 5500. 100 ] ] ] [ 1/4 [ 7200. 100 ] ] ] ]")]]);
  const { righe } = misura(r, [{ t: 0, c: 6000, d: .9375 }, { t: .9375, c: 5500, d: .0625 }, { t: 1, c: 7200, d: 1 }]);
  controlla("l'acciaccatura si sente prima della nota", righe[1].s.some((p) => p.amp > .1) && Math.abs(righe[2].su) < 3, `nota principale a ${ms(1000 + righe[2].su)}`);
});
prova("cursore disegnato", async (b) => {
  // Si cerca nei pixel la linea del cursore: prima ferma in due punti noti, poi mentre suona.
  for (const [tipo, testo] of [["roll", "roll [ [ 0. [ 6900. 2500. 100 ] ] ]"], ["score", "score [ [ [ [ 4 4 ] [ [ 1/4 80 ] ] ] [ 1/4 [ 6900. 100 1 ] ] [ 1/4 [ 6900. 100 1 ] ] [ 1/4 [ 6900. 100 1 ] ] [ 1/4 [ 6900. 100 ] ] ] ]"]]) {
    const r = await b.p.evaluate(async ([tipo, testo]) => {
      const { oggetto: o, tela, disegna } = riquadri[tipo], d = devicePixelRatio, trova = () => {
        const c = tela.getContext("2d"), y = Math.round(tela.height * .12), p = c.getImageData(0, y, tela.width, 40).data, w = tela.width; const verde = Array.from({ length: w }, (_, x) => { let q = 0; for (let j = 0; j < 40; j++) { const i = (j * w + x) * 4; q += Math.max(0, p[i + 1] - (p[i] + p[i + 2]) / 2); } return q; });
        // Il centro della linea, che di solito cade fra due pixel.
        const x = verde.indexOf(Math.max(...verde)), v = [-1, 0, 1].map((k) => verde[x + k] ?? 0), m = v[0] + v[1] + v[2]; return m > 1500 ? x + (v[2] - v[0]) / m : NaN; };
      motore.invia(o, 0, testo); motore.invia(o, 0, "showloop 0"); motore.invia(o, 0, "playcolor 0. 0.7 0. 1."); motore.invia(o, 0, "playheadwidth 1"); await dorme(100);
      const fisso = []; for (let q = 200; q <= 2400; q += 200) { motore.invia(o, 0, `setcursor ${q}`); motore.invia(o, 0, "showplayhead 1"); disegna(); fisso.push([q, trova()]); }
      motore.invia(o, 0, "setcursor 0"); ascolto.suona(o); await dorme(150); const mossi = [], f = performance.now() + 2100;
      while (performance.now() < f) { await new Promise(requestAnimationFrame); disegna(); mossi.push([ascolto.cursore(o), trova()]); }
      ascolto.ferma(o); return { fisso, mossi };
    }, [tipo, testo]);
    const px = (q) => { const f = r.fisso; let i = 1; while (i < f.length - 1 && f[i][0] < q) i++; return f[i - 1][1] + (f[i][1] - f[i - 1][1]) * (q - f[i - 1][0]) / 200; };
    const e = r.mossi.filter(([q, x]) => q > 220 && q < 2380 && Number.isFinite(x)).map(([q, x]) => x - px(q)), scala = (r.fisso.at(-1)[1] - r.fisso[0][1]) / 2200;
    if (process.env.V) console.log(JSON.stringify(r).slice(0, 900));
    controlla(`${tipo}: la linea disegnata sta dove si sente`, e.length > 40 && peggio(e) <= 3, `${e.length} fotogrammi, scarto massimo ${peggio(e)?.toFixed(1)} pixel (100 ms sono ${(scala * 100).toFixed(0)} pixel)`);
  }
});
prova("pianoforte", async (b) => {
  const r = await b.registra("roll", 9000, [[0, `async (o, a, m) => { m.invia(o, 0, "roll [ ${[0, 1, 2, 3, 4].map((i) => `[ ${i * 700}. [ ${5700 + i * 325}. 500. 110 ] ]`).join(" ")} ]"); m.invia(o, 0, "setcursor 0"); await a.scegliSuono(o, "piano"); a.suona(o); }`], [8500, "(o, a) => a.scegliSuono(o, 'sine')"]]);
  const i0 = r.y.findIndex((v) => Math.abs(v) > .004) / r.sr, su = [0, 1, 2, 3, 4].map((i) => { const da = Math.round((i0 + i * .7 - .05) * r.sr); let base = 0; for (let k = da; k < da + .03 * r.sr; k++) base = Math.max(base, Math.abs(r.y[k])); for (let k = da + Math.round(.03 * r.sr); k < r.y.length; k++) if (Math.abs(r.y[k]) > base * 1.5 + .006) return (k / r.sr - i0 - i * .7) * 1000; });
  controlla("pianoforte: onset", peggio(su) < 12, su.map(ms).join(", "));
  const alt = [0, 1, 2, 3, 4].map((i) => mediana(segui(r.y, r.sr, () => 5700 + i * 325, i0 + i * .7 + .1, i0 + i * .7 + .45, { finestra: .03 }).map((p) => p.scarto).filter((x) => x !== undefined))); controlla("pianoforte: altezze, anche fra i tasti", peggio(alt) < 5, alt.map((x) => x.toFixed(1)).join(", ") + " cents");
});

prova("pagina nascosta", async (b) => {
  // Finta: la pagina si dichiara nascosta e il passo arriva una volta al secondo, come fa il browser.
  const N = Array.from({ length: 8 }, (_, i) => ({ t: i * .4, c: 6000 + i * 100, d: .2 }));
  const r = await b.registra("roll", 4300, [[0, manda(`roll [ ${N.map((n) => `[ ${Math.round(n.t * 1000)}. [ ${n.c}. 200. 100 ] ]`).join(" ")} ]`)],
    [300, "(o, a) => { a.spegni(); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); a.passo(); window.lento = setInterval(() => a.passo(), 1000); }"],
    [2900, "(o, a) => { clearInterval(window.lento); delete document.hidden; a.timer = setInterval(() => a.passo(), 10); }"]]);
  dritte("pagina nascosta e poi di nuovo visibile", r, N);
});
prova("senza SuperCollider", async () => {
  const b = await apri(`${radice}uscita/web`, { senza: "**/sc/supersonic.js" });
  try {
    controlla("lo dice", b.console.some((t) => t.includes("SuperCollider did not start")) && await b.p.evaluate(() => ascolto.suoni.motore) === "browser");
    const r = await b.registra("roll", 1500, [[0, manda("roll [ [ 0. [ 6000. 400. 100 [ breakpoints [ 0. 0. 0. ] [ 1. 700. 0. ] ] ] ] [ 500. [ 7200. 400. 100 ] ] ]")]]);
    dritte("oscillatori del browser", r, [{ t: 0, c: 6000, d: .4, g: (x) => 700 * x }, { t: .5, c: 7200, d: .4 }]);
  } finally { await b.chiudi(); }
});

const b = await apri(`${radice}uscita/web`);
{ const a = await b.p.evaluate(() => window.adAudioSpento); controlla("Play con l'audio ancora spento: la prima nota aspetta", a.anticipi.length === 2 && a.tardi === 0, `${ms(a.attesa)} per caricare, ${a.anticipi.length} note, ${a.tardi} tardi`); }
controlla("SuperCollider parte", await b.p.evaluate(() => ascolto.suoni.motore) === "SuperCollider");
for (const [nome, f] of prove) { console.log(`\n— ${nome}`); try { await f(b); } catch (e) { controlla(nome, false, e.stack); } await b.p.waitForTimeout(300); }
const avvisi = b.console.filter((t) => !/initializing bell|maxNodes|finto Max|willReadFrequently/.test(t)); console.log(""); controlla("nessun avviso inatteso", !avvisi.length, avvisi.join(" | "));
await b.chiudi(); console.log(`\n${ok} prove riuscite, ${ko} fallite`); process.exit(ko ? 1 : 0);
