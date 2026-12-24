// Uso: node prove/legature/xml.mjs     (dopo compila/web.sh)
// Legature nel MusicXML esportato da bach.score.
import { join, resolve } from "node:path"; import { writeFile, mkdir } from "node:fs/promises"; import { apri } from "./banco.mjs";
const radice = resolve(import.meta.dirname, "../.."), { p, chiudi } = await apri(join(radice, "uscita/web"));
let fatte = 0, guaste = 0; const vero = (v, nome, x = "") => { fatte++; if (!v) guaste++; console.log(v ? "ok    " : "ERRORE", nome, v ? "" : x); };
const esito = await p.evaluate(async () => {
  const { conLegature } = await import("./script/musicxml.js"), fuori = {};
  const esporta = (x) => { x.manda("exportxml /x.xml"); motore.avanza(0); const prima = motore.file.readFile("/x.xml", { encoding: "utf8" }), dopo = conLegature(prima, x.l); return { prima, dopo }; };
  const arco = (x, ...n) => { x.manda("clearselection"); for (const q of n) x.manda("sel chord " + q); x.S(); };
  // Accordi, pause, note legate fra misure, un arco che ne incontra un altro, tre voci di cui due nella stessa parte.
  const m = (s) => `[ [ [ 4 4 ] ] ${s} ]`, q = (c, t = "") => `[ 1/4 [ ${c}. 100 ${t} ] ]`;
  const x = crea("score", `score [ ${m(`${q(6000)} [ -1/4 ] [ 1/4 [ 6400. 100 ] [ 6700. 100 ] ] ${q(7200, "1")}`)} ${m(`${q(7200)} ${q(6900)} ${q(6500)} ${q(6400)}`)} ] [ ${m(`[ 1/2 [ 5500. 100 ] ] [ 1/2 [ 5700. 100 ] ]`)} ${m(`[ 1/1 [ 5200. 100 ] ]`)} ] [ ${m(`[ -1/1 ]`)} ${m(`[ 1/2 [ 4800. 100 ] ] [ 1/2 [ 4500. 100 ] ]`)} ]`);
  x.manda("numparts 2 1"); fuori.senza = esporta(x);
  arco(x, "1 1 1", "1 1 4"); arco(x, "1 2 2", "1 2 4"); x.l.lato(x.l.archi[1].id, "below"); arco(x, "2 1 1", "2 2 1"); arco(x, "3 2 1", "3 2 2");
  fuori.archi = x.archi(); fuori.con = esporta(x); fuori.errori = errori.splice(0); return fuori;
});
vero(esito.senza.prima === esito.senza.dopo, "senza archi il file di bach resta identico");
const segni = (t) => p.evaluate((t) => { const d = new DOMParser().parseFromString(t, "text/xml"); if (d.querySelector("parsererror")) return "XML guasto";
  return [...d.querySelectorAll("part")].map((q) => [...q.querySelectorAll("slur")].map((s) => { const n = s.closest("note"); return `${s.closest("measure").getAttribute("number")}${n.querySelector("step").textContent}${n.querySelector("octave").textContent}:${s.getAttribute("type")}${s.getAttribute("number")}${s.getAttribute("placement") ?? ""}`; }).join(" ")).join(" / "); }, t);
const giusti = "1C4:start1 1G3:start3 2C5:stop1 2A4:start2below 2E4:stop2 2E3:stop3 / 2C3:start1 2A2:stop1", trovati = await segni(esito.con.dopo);
vero(trovati === giusti, "segni sulle note giuste, dopo la nota legata, con numeri diversi per voce", trovati);
vero(esito.con.dopo.replace(/<slur[^>]*>/g, "").replace(/<notations>\s*<\/notations>/g, "<notations/>") === esito.con.prima.replace(/<notations\s*\/>/g, "<notations/>"), "tolti i segni resta il file di bach");
vero(!esito.errori.length, "nessun errore", esito.errori.join());
await mkdir(join(radice, "uscita/legature-xml"), { recursive: true }); await writeFile(join(radice, "uscita/legature-xml/legature.musicxml"), esito.con.dopo);
console.log(`${fatte} prove, ${guaste} fallite`); await chiudi(); process.exit(guaste ? 1 : 0);
