// Prova i dati delle legature: tasto S, modifiche alle note, copia, undo, file.
// Uso: node prove/legature/dati.mjs   (dopo compila/web.sh)
import { apri } from "./banco.mjs";
const b = await apri(new URL("../../uscita/web", import.meta.url).pathname);
const righe = await b.p.evaluate(() => {
  const esiti = []; let x;
  const uguale = (nome, avuto, atteso) => { const e = errori.splice(0); esiti.push([nome, avuto === atteso && !e.length, `${avuto} invece di ${atteso}${e.length ? "; errori: " + e.join(" / ") : ""}`]); };
  const vero = (nome, si, d = "") => { const e = errori.splice(0); esiti.push([nome, !!si && !e.length, d + (e.length ? "; errori: " + e.join(" / ") : "")]); };
  const scegli = (...n) => { x.manda("clearselection"); for (const q of n) x.manda("sel chord " + q); };
  const arco = (...n) => { scegli(...n); return x.S(); };
  const nota = (t, c, d = 400) => `[ ${t}. [ ${c}. ${d}. 100 ] ]`;
  const ROLL = `roll [ [ 0. [ 6000. 400. 100 ] [ 6400. 400. 100 ] ] ${nota(500, 6200)} ${nota(1000, 6500)} ${nota(1500, 6700)} ${nota(2000, 6900)} ]`;
  const SCORE = "score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 6200. 100 ] ] [ 1/4 [ 6400. 100 ] ] [ 1/4 [ 6500. 100 ] ] ] [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 ] ] [ 1/4 [ 7200. 100 ] ] [ -1/4 ] [ 1/4 [ 6500. 100 ] ] ] ]";
  const BACKSPACE = 0x110007, CMD = 2, ALT = 8;

  // ---- Tasto S, nel roll
  x = crea("roll", ROLL); const prima = x.tutto();
  uguale("roll: senza selezione S non fa nulla", x.S(), false); uguale("  e non tocca i dati", x.tutto(), prima);
  arco(1, 3); uguale("S su due note: arco dalla prima all'ultima", x.archi(), "v1:1-3");
  uguale("lo slot è il 30, su tutte le note degli accordi estremi", x.slot(), "[ inizio 1 ]|[ inizio 1 ] , - , [ fine 1 ] , - , -");
  x.manda("undo"); uguale("un solo undo toglie arco e slot", x.archi() + x.tutto(), prima);
  x.manda("redo"); uguale("redo lo rimette", x.archi(), "v1:1-3");
  arco(3, 5); uguale("una nota in comune: due archi", x.archi(), "v1:1-3 v1:3-5"); uguale("  la nota comune ha fine e inizio", x.l.accordi[2].slot[0].trim(), "[ fine 1 ] [ inizio 2 ]");
  x.manda("undo"); arco(4); uguale("S su una nota sola: fino alla seguente", x.archi(), "v1:1-3 v1:4-5");
  uguale("S sull'ultima nota non fa nulla", arco(5), false);
  arco(1, 2, 3); uguale("stessi estremi: l'arco si toglie", x.archi(), "v1:4-5"); x.manda("undo"); uguale("  e undo lo rimette", x.archi(), "v1:1-3 v1:4-5");
  arco(2, 4); uguale("un arco che incrocia si aggiunge", x.archi(), "v1:1-3 v1:2-4 v1:4-5");
  x.manda("undo"); uguale("  un solo undo riporta quello di prima", x.archi(), "v1:1-3 v1:4-5");
  x.manda("sel all"); x.S(); uguale("arco su tutto: gli altri restano", x.archi(), "v1:1-3 v1:1-5 v1:4-5");
  const grande = () => x.l.archi.find((q) => q.fine.posto === 4 && q.inizio.posto === 0);
  x.l.lato(grande().id, "below"); uguale("lato scelto a mano", grande().lato, "below"); x.manda("undo"); uguale("  con il suo undo", grande().lato, null);
  x.l.togli(grande().id); uguale("arco tolto", x.archi(), "v1:1-3 v1:4-5"); x.manda("undo"); uguale("  e rimesso", x.archi(), "v1:1-3 v1:1-5 v1:4-5");
  x = crea("roll", ROLL); arco(2, 4); arco(1, 5); uguale("uno dentro l'altro", x.archi(), "v1:1-5 v1:2-4"); arco(2, 4); uguale("  S sulle stesse note toglie solo quello", x.archi(), "v1:1-5");

  // ---- Modifiche alle note
  x = crea("roll", ROLL); arco(1, 3);
  scegli(3); x.manda("cents = cents + 200");
  uguale("nota trasposta: l'arco la segue", x.archi(), "v1:1-3"); x.manda("onset = 1700"); uguale("nota spostata in avanti", x.archi(), "v1:1-4"); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  scegli(1); x.manda("onset = 1200"); uguale("estremi scambiati: l'arco resta", x.archi(), "v1:2-3"); uguale("  e i ruoli si scambiano", x.slot(), "- , [ inizio 1 ] , [ fine 1 ]|[ fine 1 ] , - , -");
  x.manda("undo"); uguale("  undo", x.archi() + x.slot(), "v1:1-3[ inizio 1 ]|[ inizio 1 ] , - , [ fine 1 ] , - , -");
  x.manda(`addchord 1 ${nota(700, 6300)}`); uguale("nota aggiunta fra gli estremi: entra", x.archi(), "v1:1-4");
  scegli(2); x.tasto(BACKSPACE); uguale("nota interna eliminata: l'arco resta", x.archi(), "v1:1-3");
  scegli(3); x.tasto(BACKSPACE); uguale("estremo eliminato: l'arco sparisce", x.archi(), ""); x.manda("undo"); uguale("  undo lo riporta", x.archi(), "v1:1-3");
  scegli(1); x.tasto(BACKSPACE); uguale("primo estremo eliminato", x.archi(), ""); x.manda("undo"); uguale("  undo lo riporta", x.archi(), "v1:1-3");
  scegli(); x.manda("sel note 1 1 1"); x.tasto(BACKSPACE); uguale("una nota tolta dall'accordo estremo: l'arco resta", x.archi(), "v1:1-3"); x.manda("undo");

  // ---- Copia
  const incolla = (ms) => { x.manda("copy"); x.manda(`paste ${ms}`); };
  scegli(1, 2, 3); incolla(5000); uguale("copia di tutti e due gli estremi: nuovo arco", x.archi(), "v1:1-3 v1:6-8");
  vero("  con un numero nuovo", x.l.archi[0].id !== x.l.archi[1].id); x.manda("undo"); uguale("  undo toglie la copia", x.archi(), "v1:1-3"); x.manda("redo"); uguale("  redo la rimette", x.archi(), "v1:1-3 v1:6-8"); x.manda("undo");
  scegli(3); incolla(5000); uguale("copia di un estremo solo: nessun arco nuovo", x.archi() + " / " + x.l.accordi.length, "v1:1-3 / 6"); uguale("  e la copia non porta segni", x.l.accordi[5].slot?.join("").trim() || "-", "-"); x.manda("undo");
  scegli(1, 2, 3); x.manda("cut"); uguale("taglia", x.archi(), ""); x.manda("paste 5000"); uguale("taglia e incolla: l'arco si sposta", x.archi(), "v1:3-5");
  x = crea("roll", ROLL); arco(1, 3); scegli(3); x.manda("cut"); x.manda("paste 5000"); uguale("taglia e incolla un estremo solo: nessun arco", x.archi(), "");

  // ---- Più voci
  const DUE = `roll [ ${nota(0, 6000)} ${nota(500, 6200)} ${nota(1000, 6400)} ] [ ${nota(0, 5000)} ${nota(500, 5200)} ${nota(1000, 5400)} ]`;
  x = crea("roll"); x.manda("numvoices 2"); x.manda(DUE); x.manda("sel all"); x.S(); uguale("più voci: un arco per voce", x.archi(), "v1:1-3 v2:1-3"); x.manda("undo"); uguale("  in un solo undo", x.archi(), "");
  scegli("1 1", "1 3"); x.S(); scegli("1 3"); x.manda("voice = 2"); uguale("estremo passato a un'altra voce: l'arco sparisce", x.archi() + " / " + x.l.accordi.filter((a) => a.voce === 2).length, " / 4"); x.manda("undo"); uguale("  undo lo riporta", x.archi(), "v1:1-3");

  // ---- Dentro e fuori dal motore
  x = crea("roll", ROLL); arco(1, 3); arco(3, 5); x.l.lato(x.l.archi[0].id, "below"); const testo = x.tutto(), completo = motore.chiedi(x.o, "dump").length;
  for (const formato of ["txt", "llll"]) {
    x.manda(formato === "txt" ? "writetxt /prova.txt" : "write /prova.llll"); const y = crea("roll"); y.manda(`read /prova.${formato}`);
    uguale(`salvato in .${formato} e riaperto`, y.archi() + " " + y.l.archi[0]?.lato, "v1:1-3 v1:3-5 below"); uguale("  corpo identico", y.corpo(), x.corpo());
  }
  // Un contenuto copiato altrove senza di noi: due archi con lo stesso numero.
  const y = crea("roll"); y.manda(`roll [ slotinfo [ 30 [ name legato ] [ type llll ] ] ] [ ${[["inizio 4", 0], ["fine 4", 500], ["inizio 4", 1000], ["fine 4", 1500]].map(([s, t]) => `[ ${t}. [ 6000. 400. 100 [ slots [ 30 [ ${s} ] ] ] ] ]`).join(" ")} ]`);
  uguale("numeri ripetuti in un file: archi distinti", y.archi() + " " + new Set(y.l.archi.map((a) => a.id)).size, "v1:1-2 v1:3-4 2");
  const z = crea("roll"); z.manda(`roll [ slotinfo [ 30 [ name altro ] [ type text ] ] ] [ ${nota(0, 6000)} ${nota(500, 6200)} ]`); z.manda("sel all"); z.S(); uguale("slot 30 occupato: si usa il 29", z.archi() + " " + z.l.slot, "v1:1-2 29");

  // ---- Score
  x = crea("score", SCORE); const p = x.tutto(); arco("1 1 1", "1 1 3"); uguale("score: arco", x.archi(), "v1:1-3"); x.manda("undo"); uguale("  undo", x.archi() + x.corpo().replace(/leveltype \d+/g, ""), motore.chiedi(crea("score", SCORE).o, "dump body")[0][1].replace(/leveltype \d+/g, "")); x.manda("redo"); uguale("  redo", x.archi(), "v1:1-3");
  arco("1 1 4", "1 2 1"); uguale("arco attraverso la stanghetta", x.archi(), "v1:1-3 v1:4-5"); arco("1 2 2"); uguale("una nota sola: salta la pausa", x.archi(), "v1:1-3 v1:4-5 v1:6-7"); x.manda("undo"); x.manda("undo");
  for (const [n, k] of [["1 1 3", "ultimo"], ["1 1 1", "primo"]]) for (const parti of ["2", "3"]) {
    scegli(n); x.tasto(parti, CMD); uguale(`${k} accordo diviso in ${parti}: l'arco copre tutte le parti`, x.archi(), `v1:1-${2 + +parti}`);
    x.manda("undo"); uguale("  undo", x.archi() + x.slot(), "v1:1-3[ inizio 1 ] , - , [ fine 1 ] , - , - , - , -");
  }
  scegli("1 1 2"); x.tasto("2", CMD); uguale("accordo interno diviso", x.archi(), "v1:1-4"); x.manda("undo");
  scegli("1 1 2", "1 1 3"); x.tasto("y", CMD | 1); uguale("accordi uniti, uno era l'ultimo: l'arco segue", x.l.accordi.length + " " + x.archi(), "6 v1:1-2"); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  scegli("1 1 1", "1 1 2"); x.tasto("y", CMD | 1); uguale("accordi uniti, uno era il primo", x.l.accordi.length + " " + x.archi(), "6 v1:1-2"); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  scegli("1 1 1", "1 1 2", "1 1 3"); x.tasto("y", CMD | 1); uguale("tutti uniti: nessun arco", x.l.accordi.length + " " + x.archi(), "5 "); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  scegli("1 1 3"); x.tasto(BACKSPACE); uguale("ultimo accordo eliminato", x.archi(), ""); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  x.manda("clearselection"); x.manda("sel measure 1"); x.tasto("d", CMD); uguale("misura duplicata: nuovo arco", x.archi(), "v1:1-3 v1:5-7"); x.manda("undo"); uguale("  undo", x.archi(), "v1:1-3");
  const LEGATI = "score [ [ [ [ 4 4 ] ] [ 1/4 [ 6000. 100 1 ] ] [ 1/16 [ 6000. 100 0 ] ] [ -3/16 ] [ 1/2 [ 6400. 100 1 ] ] ] [ [ [ 4 4 ] ] [ 1/4 [ 6400. 100 0 ] ] [ -3/4 ] ] ]";
  x = crea("score", LEGATI); arco("1 1 2", "1 1 4"); uguale("catene di legature di valore: dal primo accordo all'ultimo", x.archi() + x.slot(), "v1:1-4[ inizio 1 ] , - , - , [ fine 1 ]"); 
  x = crea("score", LEGATI); arco("1 1 1"); uguale("una catena sola: fino alla nota seguente", x.archi(), "v1:1-4"); arco("1 1 1", "1 1 4"); uguale("  e la stessa scelta la toglie", x.archi(), "");
  x = crea("score", SCORE); arco("1 1 1", "1 1 3"); x.manda("writetxt /s.txt"); const w = crea("score"); w.manda("read /s.txt"); uguale("score salvato e riaperto", w.archi() + w.corpo(), x.archi() + x.corpo());
  return esiti;
});
await b.chiudi();
let male = 0; for (const [n, si, d] of righe) { if (!si) male++; if (!si || process.argv.includes("-v")) console.log(`${si ? "ok     " : "FALLITA"} ${n}${si ? "" : ": " + d}`); }
console.log(`${righe.length} prove sui dati, ${male} fallite`); process.exit(male ? 1 : 0);
