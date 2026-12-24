// Prova il modificatore delle durate: prima il calcolo, poi il suono registrato nel browser.
// Uso: node prove/legature/suono.mjs   (dopo compila/web.sh; con altri browser al lavoro le note possono arrivare tardi)
import { apri } from "../ascolto/banco.mjs";
import { segui, mediana } from "../ascolto/analisi.mjs";
let ok = 0, ko = 0; const controlla = (cosa, si, d = "") => { si ? ok++ : ko++; console.log(`${si ? "ok     " : "FALLITA"} ${cosa}${d === "" ? "" : ": " + d}`); };
const radice = new URL("../../uscita/web", import.meta.url).pathname, { legato } = await import(`${radice}/script/durate.js`);

// ---- Calcolo
const n = (onset, durata, voce = 1) => ({ onset, durata, voce, cents: 6000, vel: 100 }), arco = (inizio, fine, voce = 1) => ({ voce, inizio, fine });
const p = (note, archi, regole, score) => legato(note, archi, regole, score).map((x) => x.prolunga ?? 0).join(" ");
const uguale = (cosa, avuto, atteso) => controlla(cosa, avuto === atteso, avuto === atteso ? "" : `${avuto} invece di ${atteso}`);
uguale("note attaccate: 20 ms in più, tranne l'ultima", p([n(0, 500), n(500, 500), n(1000, 500)], [arco(0, 1000)]), "20 20 0");
uguale("vuoto di 60 ms: si riempie", p([n(0, 440), n(500, 500)], [arco(0, 500)]), "80 0");
uguale("vuoto di 100 ms: si riempie; di 101 no", p([n(0, 400), n(500, 399), n(1000, 100)], [arco(0, 1000)]), "120 0 0");
uguale("vuoto di 300 ms: resta", p([n(0, 200), n(500, 500)], [arco(0, 500)]), "0 0");
uguale("sovrapposizione scritta di 50 ms: non cambia", p([n(0, 550), n(500, 500)], [arco(0, 500)]), "0 0");
uguale("sovrapposizione scritta di 5 ms: arriva a 20", p([n(0, 505), n(500, 500)], [arco(0, 500)]), "15 0");
uguale("accordo: vale per tutte le sue note, fino all'onset distinto dopo", p([n(0, 500), n(0, 450), n(500, 500), n(500, 500)], [arco(0, 500)]), "20 70 0 0");
uguale("nota comune: due frasi", p([n(0, 500), n(500, 500), n(1000, 500), n(1500, 500)], [arco(0, 500), arco(500, 1000)]), "20 20 0 0");
uguale("due frasi separate: fra l'una e l'altra nulla", p([n(0, 500), n(500, 500), n(1000, 500), n(1500, 500)], [arco(0, 500), arco(1000, 1500)]), "20 0 20 0");
uguale("solo la voce dell'arco", p([n(0, 500), n(0, 500, 2), n(500, 500), n(500, 500, 2)], [arco(0, 500, 2)]), "0 20 0 0");
uguale("score: una pausa scritta resta, anche breve", p([n(0, 440), n(500, 500), n(1000, 500)], [arco(0, 1000)], undefined, true), "0 20 0");
uguale("regole cambiate", p([n(0, 200), n(500, 500), n(1000, 1)], [arco(0, 1000)], { sovrapposizione: 50, vuoto: 300 }), "350 50 0");
const intatte = [n(0, 500), n(500, 500)], copia = JSON.stringify(intatte); legato(intatte, [arco(0, 500)]); uguale("le note ricevute non cambiano", JSON.stringify(intatte), copia);

// ---- Suono
const b = await apri(radice);
await b.p.evaluate(async () => {
  const { creaLegature } = await import("./script/legature.js"), { creaDurate } = await import("./script/durate.js"); window.legature = new Map();
  for (const t of ["roll", "score"]) legature.set(riquadri[t].oggetto, creaLegature(motore, riquadri[t].oggetto, t));
  ascolto.modificatori.push(creaDurate((o) => legature.get(o)));
  window.prepara = (o, testo, archi) => { motore.invia(o, 0, testo); motore.avanza(0); for (const a of archi) { motore.invia(o, 0, "clearselection"); for (const c of a) motore.invia(o, 0, "sel chord " + c); legature.get(o).comanda(); } motore.invia(o, 0, "clearselection"); motore.invia(o, 0, "setcursor 0"); motore.avanza(0); };
  window.dati = (o) => motore.chiedi(o, "dump").map((x) => x[1]).join(" ");
});
const NOTA = (t, c, d, altro = "") => `[ ${t}. [ ${c}. ${d}. 100 ${altro} ] ]`;
const suona = (note, archi, ms, tipo = "roll", poi = "") => b.registra(tipo, ms, [[0, `(o, a) => { prepara(o, ${JSON.stringify(tipo === "roll" ? `roll [ ${note} ]` : note)}, ${JSON.stringify(archi)}); ${poi} window.prima = dati(o); a.suona(o); }`]]);
const inizio = (r) => r.y.findIndex((v) => Math.abs(v) > 1e-4) / r.sr;
// Livello, in dB rispetto al suono fermo, a passi di 1 ms fra da e a (s): potenza media su 12 ms.
function livello(r, da, a) {
  const T0 = inizio(r), h = Math.round(.006 * r.sr), q = new Float64Array(r.y.length + 1); r.y.forEach((v, i) => { q[i + 1] = q[i] + v * v; });
  const pot = (t) => { const i = Math.round((T0 + t) * r.sr); return (q[Math.min(r.y.length, i + h)] - q[Math.max(0, i - h)]) / 2 / h; }, fermo = mediana(Array.from({ length: 200 }, (_, i) => pot(.1 + i * .001)));
  return Array.from({ length: Math.round((a - da) * 1000) }, (_, i) => 10 * Math.log10(pot(da + i * .001) / fermo + 1e-9));
}
// Click: quanto cambia di colpo la pendenza dell'onda, in rapporto al suono fermo.
function scatto(r, t) { const T0 = inizio(r), d = (a, z) => { let m = 0; for (let i = Math.round((T0 + a) * r.sr); i < (T0 + z) * r.sr; i++) m = Math.max(m, Math.abs(r.y[i + 1] - 2 * r.y[i] + r.y[i - 1])); return m; }; return d(t - .03, t + .05) / Math.max(d(.1, .4), d(.6, .9)); }
const min = (v) => Math.min(...v), db = (v) => `${v.toFixed(1)} dB`;
{
  const N = NOTA(0, 6000, 500) + NOTA(500, 6700, 500);
  const senza = await suona(N, [], 1500), con = await suona(N, [["1 1", "1 2"]], 1500);
  const a = min(livello(senza, .45, .56)), z = livello(con, .45, .56);
  controlla("due note attaccate: senza arco si sente il taglio, con l'arco no", a < -8 && min(z) > -2 && Math.max(...z) < 2.5, `cala di ${db(a)} senza, fra ${db(min(z))} e ${db(Math.max(...z))} con`);
  controlla("nessun click", scatto(con, .5) < 2, `scatto ${scatto(con, .5).toFixed(2)} volte quello del suono fermo`);
  controlla("il volume del resto non cambia", Math.abs(20 * Math.log10(massimo(con) / massimo(senza))) < .5);
  controlla("nessuna nota in ritardo", con.conta.tardi === 0);
  controlla("dopo l'ascolto il roll è identico", await b.p.evaluate(() => window.prima === dati(riquadri.roll.oggetto)));
}
function massimo(r) { const T0 = inizio(r); let m = 0; for (let i = Math.round((T0 + .1) * r.sr); i < (T0 + .4) * r.sr; i++) m = Math.max(m, Math.abs(r.y[i])); return m; }
{ const r = await suona(NOTA(0, 6000, 440) + NOTA(500, 6700, 500), [["1 1", "1 2"]], 1500); controlla("vuoto di 60 ms riempito", min(livello(r, .4, .56)) > -2, db(min(livello(r, .4, .56)))); }
{ const r = await suona(NOTA(0, 6000, 400) + NOTA(700, 6700, 500), [["1 1", "1 2"]], 1700); const v = livello(r, .42, .68); controlla("vuoto di 300 ms rimasto", Math.max(...v) < -40, db(Math.max(...v))); }
{
  // Inviluppo da pieno a metà, con glissando: nella durata scritta è quello scritto, poi tiene l'ultimo valore.
  const env = (y) => `[ breakpoints [ 0. 0. 0. ] [ 1. 200. 0. ] ] [ slots [ 1 [ 0. 1. 0. ] [ 1. ${y} 0. ] ] ]`;
  for (const fine of [.5, 0]) {
    const r = await suona(`${NOTA(0, 6000, 450, env(fine))}${NOTA(500, 8400, 500)}`, [["1 1", "1 2"]], 1500), T0 = inizio(r);
    const s = segui(r.y, r.sr, (t) => 6000 + 200 * Math.min(1, Math.max(0, (t - T0) / .45)), T0, T0 + .56, { finestra: .01 }), qui = (t) => s.reduce((x, q) => (Math.abs(q.t - T0 - t) < Math.abs(x.t - T0 - t) ? q : x)).amp;
    const pieno = qui(.225) / (1 + (fine - 1) * .5), scarti = [.1, .2, .3, .4].map((t) => qui(t) / pieno - (1 + (fine - 1) * t / .45));
    controlla(`inviluppo che finisce a ${fine}: non si stira`, Math.max(...scarti.map(Math.abs)) < .04, `scarto massimo ${(100 * Math.max(...scarti.map(Math.abs))).toFixed(1)}%`);
    controlla("  nella parte aggiunta tiene l'ultimo valore", Math.abs(qui(.485) / pieno - fine) < .04, `${(qui(.485) / pieno).toFixed(3)}`);
  }
}
{
  const r = await suona("score [ [ [ [ 4 4 ] [ [ 1/4 120 ] ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 6700. 100 ] ] [ -1/32 ] [ 15/32 [ 6000. 100 ] ] ] ]", [["1 1 1", "1 1 4"]], 2500, "score");
  controlla("score: note attaccate legate", min(livello(r, .45, .56)) > -2, db(min(livello(r, .45, .56)))); const v = livello(r, 1.015, 1.05);
  controlla("score: la pausa di 62 ms resta pausa", min(v) < -30, db(min(v)));
}
{
  const r = await suona(NOTA(0, 6000, 500) + NOTA(500, 6700, 500) + NOTA(1000, 6000, 500), [["1 1", "1 3"]], 1500, "roll", 'motore.invia(o, 0, "setcursor 700");');
  controlla("partendo da metà frase le note restano legate", min(livello(r, .1, .36)) > -2, db(min(livello(r, .1, .36))));
}
{
  const v = await b.p.evaluate(async () => { const o = riquadri.roll.oggetto, r = [], s = ascolto.suoni, f = s.suona; await ascolto.scegliSuono(o, "piano"); s.suona = function (q, c, x, ...a) { r.push([q, x.durata]); return f.call(this, q, c, x, ...a); };
    prepara(o, "roll [ [ 0. [ 6000. 440. 100 ] ] [ 500. [ 6400. 500. 100 ] ] ]", [["1 1", "1 2"]]); ascolto.suona(o); await dorme(1200); s.suona = f; return r; });
  controlla("pianoforte: la prima nota arriva 20 ms oltre la seconda", v.length === 2 && v[0][0] === "piano" && Math.abs(v[0][1] - .52) < 1e-6 && Math.abs(v[1][1] - .5) < 1e-6, JSON.stringify(v));
}
const errori = b.console.filter((t) => !/initializing bell|maxNodes/.test(t)); controlla("nessun errore nella pagina", !errori.length, errori.join(" / "));
await b.chiudi(); console.log(`${ok} riuscite, ${ko} fallite`); process.exit(ko ? 1 : 0);
