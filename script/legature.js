// legature.js — le legature di portamento di un roll o di uno score. bach non ne
// sa nulla: vede solo uno slot «legato» di tipo llll, e gli accordi estremi ce l'hanno così:
//   [inizio 3]          comincia qui l'arco 3; [inizio 3 below] se il lato è scelto a mano
//   [inizio 3 dashed]   o [inizio 3 below dashed]: tratteggiato
//   [fine 2] [inizio 3] finisce il 2 e comincia il 3
// Qui c'è tutto ciò che decide quali archi esistono. Il disegno è in web/legature.js,
// il suono in script/durate.js. Nessun riferimento al browser.
//
//   const legature = creaLegature(motore, oggetto, "roll");
//   legature.aggiorna()     rilegge se è cambiato qualcosa; vero se gli archi sono altri
//   legature.archi          [{ id, voce, inizio, fine, lato, tratteggiata }], inizio e fine sono accordi
//   legature.comanda()      ciò che fa il tasto S; vero se c'era qualcosa da fare
//   legature.togli(id)      legature.lato(id, "above" | "below" | "auto")
//   legature.mete(id, "inizio" | "fine")        gli accordi su cui quell'estremo si può portare
//   legature.sposta(id, "inizio" | "fine", a)   lo porta sull'accordo a, uno di quelli
import { leggiLlll } from "../ascolto/note.js";

const NOME = "legato", ULTIMO = 30, PARI = 1;   // PARI: ms
// Quanti accordi si scrivono con una chiamata: oltre 32000 caratteri bach in WebAssembly si guasta (un brano di 2000 archi).
const PEZZO = 200;
const campo = (campi, nome) => campi.find((c) => Array.isArray(c) && c[0] === nome)?.slice(1).join(" ");

export function creaLegature(motore, oggetto, tipo, avvisa = console.warn) {
  // Per ogni arco, gli accordi che sono suoi estremi o lo sono stati: undo può riportarli.
  // Un accordo con lo stesso numero d'arco, ma che non è fra questi, è una copia.
  const noti = new Map();
  let slot = 0, definito = "", firma = null, accordi = [], perId = new Map(), rifatto = false, archi = [], completi = new Map();

  // ---- Lettura

  // Lo slot c'è già, o è il primo libero andando indietro dal 30. Vuoto: nessun posto.
  function cercaSlot() {
    const testo = motore.chiedi(oggetto, "dump slotinfo")?.[0]?.[1] ?? "";
    if (testo === definito) return; definito = testo;
    const info = leggiLlll(testo).flat().slice(1).filter((e) => Array.isArray(e) && typeof e[0] === "number");
    slot = info.find(([, ...c]) => campo(c, "name") === NOME && campo(c, "type") === "llll")?.[0] ?? 0;
  }
  function libero() {
    const info = new Map(leggiLlll(definito).flat().slice(1).filter(Array.isArray).map(([n, ...c]) => [n, campo(c, "type")]));
    for (let n = ULTIMO; n > 0; n--) if ((info.get(n) ?? "none") === "none") return n;
    return 0;
  }
  // Ciò che c'è scritto nello slot di un accordo: { inizio: { id, lato }, fine: { id } }, in elenco.
  function segni(a) {
    const visti = new Map(); let guasto = false;
    for (const t of a.slot ?? []) {
      let l; try { l = leggiLlll(t); } catch { l = []; }
      // bach può dare il contenuto con una parentesi in più.
      while (l.length === 1 && Array.isArray(l[0]) && Array.isArray(l[0][0])) l = l[0];
      const suoi = l.filter((e) => Array.isArray(e) && (e[0] === "inizio" || e[0] === "fine") && Number.isInteger(e[1]));
      for (const [ruolo, id, ...come] of suoi) visti.set(id, { id, ruolo, lato: come.find((x) => x === "above" || x === "below") ?? null, tratteggiata: come.includes("dashed") });
      guasto ||= suoi.length !== l.length;
    }
    // Le note dello stesso accordo devono dire tutte la stessa cosa.
    if (a.slot && new Set(a.slot).size > 1) guasto = true;
    return { segni: [...visti.values()], guasto };
  }
  const scrivi = (lista) => lista.map((s) => ` [${s.ruolo} ${s.id}${s.lato && s.ruolo === "inizio" ? ` ${s.lato}` : ""}${s.tratteggiata && s.ruolo === "inizio" ? " dashed" : ""}]`).join("");
  const prossimo = () => Math.max(0, ...noti.keys()) + 1;
  // Lungo una catena di legature di valore: il primo o l'ultimo accordo.
  function capo(a, verso) { for (let q; (q = perId.get(a[verso])) && q.voce === a.voce;) a = q; return a; }

  function aggiorna() {
    let f = motore.firma(oggetto, slot);
    if (f === firma) return false;
    cercaSlot(); firma = f = motore.firma(oggetto, slot);
    const prima = perId; accordi = motore.accordi(oggetto, slot); perId = new Map(accordi.map((a) => [a.id, a]));
    accordi.forEach((a, i) => { a.posto = i; });
    // Tutto il brano riconsegnato (l'editor lo fa a ogni modifica): nessun accordo è quello di prima, quindi non ci sono
    // copie da distinguere e gli archi tengono il loro numero. Rinumerarli vorrebbe dire riscriverli tutti ogni volta.
    rifatto = prima.size > 0 && ![...prima.keys()].some((id) => perId.has(id));
    if (slot) ricomponi(); else { archi = []; completi = new Map(); }
    return true;
  }

  // Dai segni negli slot agli archi, e correzione di ciò che una modifica ha lasciato a metà.
  // La correzione non è un passo di undo: dopo un undo si rifà da sola.
  function ricomponi() {
    const lista = new Map(), porta = new Map();   // accordo -> i suoi segni; arco -> i suoi accordi, in ordine
    const guasti = new Set();
    for (const a of accordi) if (a.slot) {
      const { segni: s, guasto } = segni(a); lista.set(a, s); if (guasto) guasti.add(a);
      for (const e of s) { if (!porta.has(e.id)) porta.set(e.id, []); porta.get(e.id).push({ a, e }); }
    }
    for (const id of porta.keys()) if (!noti.has(id)) noti.set(id, null);   // riservati: i nuovi numeri partono da dopo
    const archiNuovi = [], togli = (x) => { const l = lista.get(x.a); l.splice(l.indexOf(x.e), 1); guasti.add(x.a); };
    const forma = (id, x, y) => { noti.set(id, new Set([...noti.get(id) ?? [], x.a.id, y.a.id])); archiNuovi.push({ id, x, y }); };
    for (const [id, voci] of porta) {
      const conosciuti = noti.get(id);
      let suoi = conosciuti ? voci.filter((x) => conosciuti.has(x.a.id)) : [], nuovi = voci.filter((x) => !suoi.includes(x));
      // Uno degli estremi è stato rifatto in questa stessa modifica (diviso, unito, inserito di nuovo).
      const prima = completi.get(id);
      if (nuovi.length && suoi.length === 1 && prima) {
        const resta = suoi[0], era = prima.inizio === resta.a.id ? "fine" : "inizio";
        const adatti = nuovi.filter((x) => x.a.voce === resta.a.voce && x.e.ruolo === era && (era === "fine" ? x.a.onset > resta.a.onset : x.a.onset < resta.a.onset));
        const scelto = era === "fine" ? adatti.at(-1) : adatti[0];
        if (scelto) { suoi.push(scelto); nuovi = nuovi.filter((x) => x !== scelto); }
      }
      // L'ultimo accordo diviso in più parti: l'arco le copre tutte. Le parti nuove stanno
      // dove prima arrivava lui, che si è accorciato: così non si confondono con una copia.
      if (suoi.length === 2 && nuovi.length && prima) {
        const u = suoi.find((x) => x.a.id === prima.fine), p = suoi.find((x) => x !== u);
        const parti = u && u.a.durata < prima.finisce - u.a.onset - PARI ? nuovi.filter((n) => n.a.voce === u.a.voce && n.a.onset >= u.a.onset + u.a.durata - PARI && n.a.onset < prima.finisce - PARI) : [];
        if (parti.length) { const v = parti.at(-1); suoi = [p, v]; nuovi = [u, ...nuovi.filter((x) => x !== v)]; }
      }
      // Dopo un undo possono tornarne più di due: valgono i più lontani nella stessa voce.
      if (suoi.length > 2) {
        const v = suoi.filter((x) => x.a.voce === suoi[0].a.voce).sort((x, y) => x.a.posto - y.a.posto);
        for (const x of v.slice(1, -1)) togli(x); suoi = v.length > 1 ? [v[0], v.at(-1)] : v;
      }
      if (suoi.length === 2) forma(id, ...suoi);
      // Copie, o un contenuto appena aperto: si accoppiano nell'ordine in cui stanno, voce per voce.
      const aperti = [], coppie = [];
      if (!conosciuti && nuovi.length === 2) { coppie.push(nuovi); nuovi = []; }   // i ruoli possono essere scambiati
      for (const x of nuovi) {
        const i = x.e.ruolo === "fine" ? aperti.findIndex((y) => y.a.voce === x.a.voce && y.e.ruolo === "inizio") : -1;
        if (i >= 0) coppie.push([aperti.splice(i, 1)[0], x]); else aperti.push(x);
      }
      // Un estremo rimasto solo in un contenuto appena aperto non si tocca: non disturba.
      if (conosciuti || coppie.length) for (const x of aperti) togli(x);
      for (const [i, [x, y]] of coppie.entries()) {
        if (i === 0 && !suoi.length && (rifatto || !(conosciuti && prima))) { forma(id, x, y); continue; }
        const n = prossimo(); x.e.id = y.e.id = n; guasti.add(x.a); guasti.add(y.a); forma(n, x, y);
      }
    }
    // Gli archi veri: stessa voce, istanti diversi. Gli estremi in ordine di tempo.
    archi = []; completi = new Map();
    for (let { id, x, y } of archiNuovi) {
      if (x.a.voce !== y.a.voce) continue;
      if (y.a.posto < x.a.posto) [x, y] = [y, x];
      if (y.a.onset <= x.a.onset) continue;
      if (x.e.ruolo !== "inizio" || y.e.ruolo !== "fine") {
        x.e.lato = x.e.lato ?? y.e.lato; x.e.tratteggiata ||= y.e.tratteggiata; x.e.ruolo = "inizio"; y.e.ruolo = "fine"; guasti.add(x.a); guasti.add(y.a);
      }
      const inizio = capo(x.a, "da"), fine = capo(y.a, "a");
      // Due archi sulle stesse note (da un file, o dopo che due note si sono unite): ne resta uno.
      if (archi.some((o) => o.inizio === inizio && o.fine === fine)) { togli(x); togli(y); continue; }
      archi.push({ id, voce: x.a.voce, inizio, fine, lato: x.e.lato, tratteggiata: x.e.tratteggiata });
      completi.set(id, { inizio: x.a.id, fine: y.a.id, finisce: y.a.onset + y.a.durata });
    }
    archi.sort((p, q) => p.inizio.posto - q.inizio.posto);
    correggi(guasti, lista);
  }
  let daCorreggere = null;
  function correggi(guasti, lista) {
    daCorreggere = guasti.size ? [...guasti].map((a) => `[${a.id}${scrivi(lista.get(a))}]`) : null;
    for (const a of guasti) a.slot = [scrivi(lista.get(a))];
    completa();
  }
  // Durante un gesto del mouse bach non si tocca: si riprova al giro dopo.
  function completa() {
    if (!daCorreggere || motore.occupato(oggetto)) return;
    const tutti = daCorreggere; daCorreggere = null; let fatto = true;
    for (let i = 0; i < tutti.length; i += PEZZO) fatto = motore.scriviSlot(oggetto, slot, null, tutti.slice(i, i + PEZZO).join(" "), false) && fatto;
    if (fatto) firma = motore.firma(oggetto, slot);
  }

  // ---- Modifiche: ognuna è un solo passo di undo

  function applica(via, nuovi) {   // via: archi da togliere; nuovi: [{ inizio, fine, lato }]
    const tocca = new Map(), di = (a) => { if (!tocca.has(a)) tocca.set(a, segni(a).segni); return tocca.get(a); };
    const vivi = new Set(archi.map((x) => x.id)), tolti = new Set(via.map((x) => x.id));
    for (const x of via) for (const a of accordi) if (a.slot && segni(a).segni.some((s) => s.id === x.id)) di(a);
    for (const x of nuovi) { di(x.inizio); di(x.fine); }
    // Sugli accordi toccati si tolgono anche i resti di archi che non ci sono più.
    for (const [a, l] of tocca) tocca.set(a, l.filter((s) => vivi.has(s.id) && !tolti.has(s.id)));
    let id = prossimo();
    for (const x of nuovi) {
      tocca.get(x.fine).unshift({ id, ruolo: "fine" }); tocca.get(x.inizio).push({ id, ruolo: "inizio", lato: x.lato, tratteggiata: x.tratteggiata });
      noti.set(id, new Set([x.inizio.id, x.fine.id])); id++;
    }
    if ([...tocca.keys()].some((a) => a.bloccato)) { avvisa("Slur: the first or last note is locked"); return false; }
    let info = null;
    if (!slot) {
      slot = libero(); if (!slot) { avvisa("Slur: no free slot is left"); return false; }
      info = `[${slot} [name ${NOME}] [type llll] [singleslotfortiednotes 0] [copywhensplit 1]]`;
    }
    if (tocca.size > 4 * PEZZO) { firma = null; avvisa("Slur: too many slurs at once, select fewer notes"); return false; }
    const fatto = motore.scriviSlot(oggetto, slot, info, [...tocca].map(([a, l]) => `[${a.id}${scrivi(l)}]`).join(" "), true);
    firma = null; aggiorna(); return fatto;
  }
  function comanda() {
    if (motore.occupato(oggetto)) return false;
    firma = null; aggiorna();   // la selezione non è nella firma
    const via = new Set(), nuovi = [];
    for (const voce of new Set(accordi.map((a) => a.voce))) {
      const qui = accordi.filter((a) => a.voce === voce), scelti = qui.filter((a) => a.scelto); if (!scelti.length) continue;
      // Una catena di legature di valore vale come una nota sola.
      const inizio = capo(scelti[0], "da"); let fine = capo(scelti.at(-1), "a");
      if (capo(inizio, "a") === fine) { const dopo = accordi[fine.posto + 1]; if (dopo?.voce !== voce) continue; fine = capo(dopo, "a"); }
      if (fine.onset <= inizio.onset) continue;
      const suoi = archi.filter((x) => x.voce === voce), uguale = suoi.find((x) => x.inizio === inizio && x.fine === fine);
      if (uguale) { via.add(uguale); continue; }
      nuovi.push({ inizio, fine, lato: null });
    }
    if (!via.size && !nuovi.length) return false;
    return applica([...via], nuovi);
  }

  // Gli archi possono stare uno dentro l'altro, incrociarsi e toccarsi: l'unica cosa
  // vietata è averne due sulle stesse note. Spostare un estremo resta quindi nella stessa
  // voce, senza scavalcare l'altro capo e senza finire sopra un arco uguale.
  function estremi(x, quale, a) {
    const i = quale === "inizio" ? capo(a, "da") : x.inizio, f = quale === "fine" ? capo(a, "a") : x.fine;
    return a.voce === x.voce && f.posto > i.posto && f.onset > i.onset ? { inizio: i, fine: f } : null;
  }
  function mete(id, quale) {
    aggiorna(); const x = archi.find((q) => q.id === id); if (!x) return [];
    return accordi.filter((a) => {
      const n = estremi(x, quale, a); if (!n) return false;
      if (n.inizio === x.inizio && n.fine === x.fine) return true;
      return !archi.some((o) => o !== x && o.voce === x.voce && o.inizio === n.inizio && o.fine === n.fine);
    });
  }
  // Restituisce il numero dell'arco dopo lo spostamento.
  function sposta(id, quale, a) {
    const meta = mete(id, quale).find((q) => q.id === a.id); if (!meta) return null;
    const x = archi.find((q) => q.id === id), n = estremi(x, quale, meta);
    if (n.inizio === x.inizio && n.fine === x.fine) return id;
    if (!applica([x], [{ ...n, lato: x.lato, tratteggiata: x.tratteggiata }])) return null;
    return archi.find((q) => q.voce === x.voce && q.inizio.id === n.inizio.id && q.fine.id === n.fine.id)?.id ?? null;
  }

  return {
    mete, sposta,
    aggiorna, completa, comanda, oggetto, tipo,
    get archi() { return archi; }, get accordi() { return accordi; }, get slot() { return slot; },
    togli(id) { aggiorna(); const x = archi.find((q) => q.id === id); return !!x && applica([x], []); },
    lato(id, dove) { aggiorna(); const x = archi.find((q) => q.id === id); return !!x && applica([x], [{ inizio: x.inizio, fine: x.fine, lato: dove === "auto" ? null : dove, tratteggiata: x.tratteggiata }]); },
  };
}
