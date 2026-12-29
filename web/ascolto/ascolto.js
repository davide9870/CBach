// ascolto.js — bach → uscita → modificatori → player.
//
// È bach a suonare: decide che cosa esce e quando, compresi loop, solo, mute,
// selezione e modifiche fatte durante l'ascolto. Qui si fa solo in modo che il suo
// orologio segua quello dell'audio, un po' in anticipo, e ogni nota uscita si
// prenota all'istante esatto in cui bach l'ha mandata.
//
//   const ascolto = new Ascolto({ ponte: motore, suoni: new Suoni() });
//   ascolto.aggiungi(oggetto, "roll");
//   ascolto.avvia();          da qui in poi solo l'ascolto chiama motore.avanza
//
// "ponte" è l'oggetto dato da web/motore.js.
import { completa, insieme, leggiLlll, leggiNote, slotAmpiezza, suono, valore, raddrizza } from "./note.js";

const ANTICIPO = .1;          // di quanto bach precede il suono, in secondi
const ANTICIPO_NASCOSTA = 1.6; // a pagina nascosta il browser rallenta i timer fino a uno al secondo
const PRIMO = .3;             // al primo Play, mentre la pagina finisce di caricare, serve più margine
const PRONTO = .015;          // note singole, a riposo: il minimo per arrivare in tempo

export class Ascolto {
  constructor({ ponte, suoni, avvisa = console.warn }) {
    Object.assign(this, { ponte, suoni, avvisa, oggetti: new Map(), base: 0, audio: false, fermo: false, anticipo: PRONTO, conta: { note: 0, tardi: 0, peggio: 0 } });
    // Ogni modificatore riceve l'elenco completo delle note, prima dell'avvio, e lo restituisce
    // con le stesse note nello stesso ordine: function (note, oggetto) → note.
    // Può cambiare onset, durata, prolunga, cents, vel, breakpoints e slots. Il roll e lo score non cambiano.
    // Può anche dividere una nota in colpi: nota.colpi = [{ inizio, durata, cents, vel }, …], in ms dal suo inizio.
    this.modificatori = [];
    // Le soste (corone): ogni funzione (oggetto) → [{ t, d }], ms della partitura in cui ci si ferma e per quanto.
    // Il tempo di bach aspetta lì: cursore, note che vengono dopo e note ancora tenute si spostano di conseguenza.
    this.soste = []; this.ferme = [];   // «ferme»: le soste dell'ascolto in corso, nell'orologio di bach
    this.#riparti();
  }
  aggiungi(o, tipo) { this.oggetti.set(o, { soste: [], o, tipo, uscita: tipo === "roll" ? 6 : 7, suona: false, suono: "sine", sporca: 1, note: new Map(), elenco: [], volume: .5, pausa: 0, cursore: 0, poi: [] }); }
  togli(o) { const s = this.oggetti.get(o); if (s) this.#zitto(s); this.oggetti.delete(o); }
  avvia() {
    const gesto = () => this.suoni.prepara();
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, gesto, { once: true, capture: true });
    // Bach comincia a suonare anche da tastiera e da messaggio: l'elenco si prepara appena prima.
    const { tasto, invia } = this.ponte, pronto = (o) => { const s = this.oggetti.get(o); if (s && s.sporca && !s.suona && !globalThis.INTERA) this.#elenco(s); };
    this.ponte.tasto = (o, c, m, k) => { if (c === 32 || k === 32 || /[vp]/i.test(String.fromCharCode(k || c))) pronto(o); return tasto(o, c, m, k); };
    this.ponte.invia = (o, i, m) => { if (/^\s*play\b/.test(m)) pronto(o); return invia(o, i, m); };
    document.addEventListener("visibilitychange", () => this.passo());
    this.ponte.su("uscita", (...a) => this.uscita(...a)); this.ponte.su("cambio", (...a) => this.cambio(...a));
    this.timer = setInterval(() => this.passo(), 10);
  }
  spegni() { clearInterval(this.timer); }

  // ---- Comandi. Fanno le stesse cose dei tasti di bach, che continuano a valere.
  suona(o, selezione = false) { this.suoni.prepara(this.oggetti.get(o).suono);
    this.ponte.avanza(0);   // finisce i lavori che bach ha rimandato, poi prepara l'elenco
    this.oggetti.get(o).sporca ||= 1; this.#elenco(this.oggetti.get(o)); return this.ponte.invia(o, 0, selezione ? "play selection" : "play"); }
  pausa(o) { return this.ponte.invia(o, 0, "pause"); }
  ferma(o) { return this.ponte.invia(o, 0, "stop"); }
  loop(o, acceso) { this.ponte.invia(o, 0, `useloop ${acceso ? 1 : 0}`); if (acceso) this.ponte.invia(o, 0, "showloop 1"); }
  // "sine" o "piano"; vale dalla nota successiva.
  async scegliSuono(o, nome) { if (this.suoni.contesto) await this.suoni.prepara(nome); this.oggetti.get(o).suono = nome; }
  staSuonando(o) { return !!this.oggetti.get(o)?.suona; }

  // ---- Tempo

  #ora() { return this.audio ? this.suoni.ora : performance.now() / 1000; }
  // L'istante di bach T (ms) si sente a base + T/1000. Cambiare base non fa saltare bach.
  #riparti() { this.base = this.#ora() + this.anticipo - this.#udito(this.ponte.adesso()) / 1000; }
  // L'istante di bach g si sente a base + udito(g); «orologio» è l'inverso e resta fermo durante una sosta.
  #udito(g) { return this.ferme.reduce((x, f) => (f.g <= g + 2 ? x + f.d : x), g); }
  #orologio(x) {
    let fatto = 0;
    for (const f of this.ferme) { if (x < f.g + fatto) break; if (x < f.g + fatto + f.d) return f.g - .5; fatto += f.d; }
    return x - fatto;
  }
  #qualcunoSuona() { for (const s of this.oggetti.values()) if (s.suona) return true; return false; }

  passo() {
    if (this.fermo) return;
    const suona = this.#qualcunoSuona(), audio = this.suoni.pronto && (suona ? this.audio || this.suoni.contesto.state === "running" : this.suoni.contesto.state === "running");
    if (audio !== this.audio) { this.audio = audio; this.#riparti(); }
    if (suona) this.anticipo = document.hidden ? ANTICIPO_NASCOSTA : ANTICIPO;
    let manca = this.#orologio((this.#ora() + this.anticipo - this.base) * 1000) - this.ponte.adesso();
    // A riposo, dopo una lunga assenza della pagina, il tempo perso non si recupera.
    if (!suona && manca > 1000) { this.#riparti(); manca = 0; }
    this.ponte.ritardoCursore(suona ? (this.ferme.length ? this.#indietro() : (this.anticipo + this.suoni.latenza) * 1000) : 0);
    this.ponte.avanza(Math.max(0, manca));
    for (const s of this.oggetti.values()) {
      for (const f of s.poi.splice(0)) f();
      if (s.suona) { const q = this.cursore(s.o); if (!Number.isNaN(q)) s.cursore = q; }
      else if (globalThis.INTERA && s.sporca && performance.now() - s.sporca > s.pausa) this.#elenco(s);   // Altrimenti solo al Play
    }
  }
  // Dove si trova ciò che si sta sentendo, in ms; NaN da fermo.
  cursore(o) {
    const s = this.oggetti.get(o); if (!s?.suona) return NaN;
    return this.ponte.cursore(o, this.#indietro());
  }

  // Di quanti ms ciò che si sente è indietro rispetto a bach.
  #indietro() { return this.ponte.adesso() - this.#orologio((this.#ora() - this.suoni.latenza - this.base) * 1000); }

  // ---- Avvisi del ponte

  // Vale anche un semplice ridisegno: per un contenuto nuovo arrivato da messaggio bach non avvisa in altro modo.
  // Se dall'ultimo elenco il brano è lo stesso (scorrere, disegnare) l'elenco vale ancora.
  cambio(o, cosa) { const s = this.oggetti.get(o); if (s && !(cosa === 0 && s.brano !== undefined && s.brano === this.ponte.brano?.(o))) s.sporca = performance.now(); }
  uscita(o, numero, testo) {
    const s = this.oggetti.get(o); if (!s || numero !== s.uscita) return;
    const parola = testo.split(" ", 1)[0];
    if (parola === "note" || parola === "chord") this.#nota(s, testo, this.ponte.adesso());
    else if (parola === "cursor") s.partenza = Number(testo.slice(7));
    else if (parola === "play") this.#parte(s);
    else if (parola === "stop" || parola === "pause") {
      if (!s.suona) return;
      // bach è più avanti di ciò che si sente: la pausa deve restare dove si è sentita.
      if (parola === "pause") { const q = s.cursore; s.poi.push(() => { if (!s.suona) this.ponte.invia(o, 0, `setcursor ${q}`); }); }
      this.#zitto(s); this.#finisce(s);
    } else if (parola === "end") this.#finisce(s);   // le ultime note arrivano in fondo
  }
  #parte(s) {
    if (s.suona) this.#zitto(s);
    const soli = !this.#qualcunoSuona();
    s.suona = true; s.cursore = s.partenza ?? 0;
    if (soli) { const ora = this.ponte.adesso(), da = s.partenza ?? 0; this.ferme = s.soste.filter((f) => f.t > da + 2).map((f) => ({ g: ora + f.t - da, d: f.d })).sort((a, b) => a.g - b.g); }
    if (!this.suoni.prontoPer(s.suono)) {   // SuperCollider si sta caricando: bach aspetta sulla prima nota
      if (!this.fermo) { this.fermo = true; this.suoni.prepara(s.suono).then(() => { this.fermo = false; this.#avanti(PRIMO); }); }
    } else if (soli) this.#avanti();
  }
  #avanti(anticipo = ANTICIPO) { this.audio = true; this.anticipo = anticipo; this.#riparti(); this.attesa?.splice(0).forEach((f) => f()); }
  #finisce(s) { s.suona = false; if (!this.#qualcunoSuona()) { this.ferme = []; this.anticipo = PRONTO; this.#riparti(); } }
  #zitto(s) { if (s.canale) this.suoni.zittisci(s.canale); s.canale = null; if (this.attesa) this.attesa = this.attesa.filter((f) => f.di !== s); }

  // ---- Modificatori e player

  // L'elenco completo, passato dai modificatori. Chiave: il testo con cui la nota esce da bach.
  #elenco(s) {
    if (s.suona || !s.sporca) return;
    const inizio = performance.now(); s.note.clear();
    try {
      const testi = this.ponte.note(s.o); if (!testi) throw Error(this.ponte.errore());
      let note = completa(testi.filter(([n, t]) => n === s.uscita && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
      s.slot = slotAmpiezza(leggiLlll(this.ponte.chiedi(s.o, "dump slotinfo")?.[0]?.[1] ?? "").flat().slice(1).filter((e) => e[0] !== "slotinfo"));
      s.max = Number(this.ponte.leggi(s.o, "slopemapping")) === 1;
      const prima = note.map((n) => ({ ...n }));
      for (const m of this.modificatori) note = m(note, s.o);
      if (note.length !== prima.length) throw Error("a playback modifier changed the number of notes");
      prima.forEach((p, i) => { const v = s.note.get(p.testo); if (v) v.push([p, note[i]]); else s.note.set(p.testo, [[p, note[i]]]); });
      s.soste = this.soste.flatMap((f) => f(s.o));
      s.volume = .5 / Math.sqrt(Math.max(1, insieme(note)));
      // Mentre si modifica un pezzo lungo, l'elenco non si rifà a ogni ritocco.
      s.pausa = Math.min(2000, 10 * (performance.now() - inizio));
    } catch (e) { this.avvisa(`Playback: ${e.message}`); }
    s.brano = this.ponte.brano?.(s.o); s.sporca = 0;   // alla fine: leggere le note fa chiedere a bach un ridisegno, che non è un cambiamento
  }
  // Coppie [nota uscita da bach, nota da suonare]. Un accordo ne ha più d'una con lo stesso testo.
  #cerca(s, testo) {
    const trovate = s.note.get(testo);
    if (trovate) { const quante = testo.startsWith("chord") ? trovate.length : 1; return trovate.slice(0, quante).map(([p, n]) => [p, n, 0]); }
    return leggiNote(testo).map((n) => {
      const da = s.partenza ?? 0; if (!(n.onset < da) && !n.parziale) return [n, completa([n])[0], 0];
      // Nota già iniziata al punto di partenza: bach manda solo ciò che resta. Si ritrova l'originale e si taglia lì.
      for (const v of s.note.values()) for (const [p, m] of v) {
        if (p.voce !== n.voce || Math.abs(p.onset - n.onset) > .01 || Math.abs(p.onset + p.durata - da - n.durata) > .01) continue;
        const altezza = p.breakpoints.length > 1 ? valore(raddrizza(p.breakpoints.map(([x, y, q]) => [x * p.durata, p.cents + y, q]), .1, s.max), da - p.onset) : p.cents;
        if (Math.abs(altezza - n.cents) < 1) return [p, m, da - p.onset];
      }
      return [n, n, 0];
    });
  }
  #nota(s, testo, quando) {
    const suona = () => {
      let coppie; try { coppie = this.#cerca(s, testo); } catch (e) { this.avvisa(`Playback: ${e.message}`); return; }
      const ora = this.#ora(), voci = this.suoni;
      s.canale ??= voci.canale();
      for (const [p, n, da] of coppie) {
        const g = quando + (da ? 0 : n.onset - p.onset), t = this.base + this.#udito(g) / 1000, ritardo = ora + .004 - t;
        this.conta.note++; if (ritardo > 0) { this.conta.tardi++; this.conta.peggio = Math.max(this.conta.peggio, ritardo); }
        // Chi sta suonando quando arriva una sosta si tiene più a lungo (i colpi di tremoli e linee ondulate no).
        const tenuta = this.#udito(g + n.durata - da) - this.#udito(g) - (n.durata - da);
        const intera = suono(tenuta > 0 && !n.colpi ? Object.create(Object.getPrototypeOf(n), { ...Object.getOwnPropertyDescriptors(n), durata: { value: n.durata + tenuta, enumerable: true } }) : n, s.slot, { max: s.max, da });
        if (!n.colpi) { voci.suona(s.suono, s.canale, intera, Math.max(t, ora + .004), s.volume); continue; }
        // Una nota divisa in colpi (i tremoli dell'editor): ognuno è una nota breve, con la forza che l'inviluppo ha lì.
        for (const k of n.colpi) {
          const inizio = k.inizio - da; if (inizio < -1) continue;
          const vel = k.vel * Math.sqrt(valore(intera.a, Math.max(.012, (inizio + k.durata / 2) / 1000)));
          voci.suona(s.suono, s.canale, suono({ breakpoints: [], slots: {}, ...k, vel }, null), Math.max(t + inizio / 1000, ora + .004), s.volume);
        }
      }
    };
    if (this.suoni.prontoPer(s.suono) && !this.fermo && this.audio) return suona();
    suona.di = s; (this.attesa ??= []).push(suona);
    // Una nota sola, a riposo, con l'audio non ancora pronto: parte appena può.
    if (!s.suona) this.suoni.prepara(s.suono).then(() => { if (!this.#qualcunoSuona()) this.#aRiposo(); });
  }
  #aRiposo() { this.audio = true; this.anticipo = PRONTO; this.#riparti(); for (const f of this.attesa?.splice(0) ?? []) f(); }
}
