// ascolto.js — bach → uscita → modificatori → player.
//
// È bach a suonare: decide che cosa esce e quando, compresi loop, solo, mute,
// selezione e modifiche fatte durante l'ascolto. Qui si fa solo in modo che il suo
// orologio segua quello dell'audio, un po' in anticipo, e ogni nota uscita si
// prenota all'istante esatto in cui bach l'ha mandata.
//
//   const ascolto = new Ascolto({ ponte, suoni });
//   ascolto.aggiungi(oggetto, "roll");
//   ponte_ricevi  → ascolto.uscita(oggetto, numero, testo)
//   ponte_avvisa  → ascolto.cambio(oggetto, cosa)
//   ascolto.avvia();          da qui in poi solo l'ascolto chiama ponte_avanza
//
// "ponte" ha i comandi di ponte.h e ascolto.h: avanza, adesso, invia, chiedi, note,
// cursore, ritardoCursore, leggi.
import { completa, insieme, leggiLlll, leggiNote, slotAmpiezza, suono, valore, raddrizza } from "./note.js";

const ANTICIPO = .1;          // di quanto bach precede il suono, in secondi
const ANTICIPO_NASCOSTA = 1.6; // a pagina nascosta il browser rallenta i timer fino a uno al secondo
const PRONTO = .015;          // note singole, a riposo: il minimo per arrivare in tempo
const CAMBIA_DISEGNO = 0;     // ponte_cambiamento, in ponte.h

export class Ascolto {
  constructor({ ponte, suoni, avvisa = console.warn }) {
    Object.assign(this, { ponte, suoni, avvisa, oggetti: new Map(), base: 0, audio: false, fermo: false, anticipo: PRONTO, conta: { note: 0, tardi: 0, peggio: 0 } });
    // Ogni modificatore riceve l'elenco completo delle note, prima dell'avvio, e lo restituisce
    // con le stesse note nello stesso ordine: function (note, oggetto) → note.
    // Può cambiare onset, durata, prolunga, cents, vel, breakpoints e slots. Il roll e lo score non cambiano.
    this.modificatori = [];
    this.#riparti();
  }
  aggiungi(o, tipo) { this.oggetti.set(o, { o, tipo, uscita: tipo === "roll" ? 6 : 7, suona: false, sporca: 1, note: new Map(), elenco: [], volume: .5, inizio: 0, cursore: 0, poi: [] }); }
  togli(o) { const s = this.oggetti.get(o); if (s) this.#zitto(s); this.oggetti.delete(o); }
  avvia() {
    const gesto = () => this.suoni.prepara();
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, gesto, { once: true, capture: true });
    document.addEventListener("visibilitychange", () => { this.passo(); });
    this.timer = setInterval(() => this.passo(), 10);
  }
  spegni() { clearInterval(this.timer); }

  // ---- Comandi. Fanno le stesse cose dei tasti di bach, che continuano a valere.
  suona(o, selezione = false) { this.suoni.prepara(); this.#elenco(this.oggetti.get(o)); return this.ponte.invia(o, selezione ? "play selection" : "play"); }
  pausa(o) { return this.ponte.invia(o, "pause"); }
  ferma(o) { return this.ponte.invia(o, "stop"); }
  loop(o, acceso) { this.ponte.invia(o, `useloop ${acceso ? 1 : 0}`); if (acceso) this.ponte.invia(o, "showloop 1"); }
  scegliSuono(nome) { return this.suoni.scegli(nome); }   // "sine" o "piano"; vale dalla nota successiva
  staSuonando(o) { return !!this.oggetti.get(o)?.suona; }

  // ---- Tempo

  #ora() { return this.audio ? this.suoni.contesto.currentTime : performance.now() / 1000; }
  // L'istante di bach T (ms) si sente a base + T/1000. Cambiare base non fa saltare bach.
  #riparti() { this.base = this.#ora() + this.anticipo - this.ponte.adesso() / 1000; }
  #qualcunoSuona() { for (const s of this.oggetti.values()) if (s.suona) return true; return false; }

  passo() {
    if (this.fermo) return;
    const suona = this.#qualcunoSuona(), audio = this.suoni.pronto && (suona ? this.audio || this.suoni.contesto.state === "running" : this.suoni.contesto.state === "running");
    if (audio !== this.audio) { this.audio = audio; this.#riparti(); }
    if (suona) this.anticipo = document.hidden ? ANTICIPO_NASCOSTA : ANTICIPO;
    let manca = (this.#ora() + this.anticipo - this.base) * 1000 - this.ponte.adesso();
    // A riposo, dopo una lunga assenza della pagina, il tempo perso non si recupera.
    if (!suona && manca > 1000) { this.#riparti(); manca = 0; }
    this.ponte.ritardoCursore(suona ? (this.anticipo + this.suoni.latenza) * 1000 : 0);
    this.ponte.avanza(Math.max(0, manca));
    for (const s of this.oggetti.values()) {
      for (const f of s.poi.splice(0)) f();
      if (s.suona) { const q = this.cursore(s.o); if (!Number.isNaN(q)) s.cursore = q; }
      else if (s.sporca && performance.now() - s.sporca > 250) this.#elenco(s);
    }
  }
  // Dove si trova ciò che si sta sentendo, in ms; NaN da fermo.
  cursore(o) {
    const s = this.oggetti.get(o); if (!s?.suona) return NaN;
    return this.ponte.cursore(o, this.ponte.adesso() - (this.#ora() - this.suoni.latenza - this.base) * 1000);
  }

  // ---- Avvisi del ponte

  cambio(o, cosa) { const s = this.oggetti.get(o); if (s && cosa !== CAMBIA_DISEGNO) s.sporca = performance.now(); }
  uscita(o, numero, testo) {
    const s = this.oggetti.get(o); if (!s || numero !== s.uscita) return;
    const parola = testo.split(" ", 1)[0];
    if (parola === "note" || parola === "chord") this.#nota(s, testo, this.ponte.adesso());
    else if (parola === "cursor") s.partenza = Number(testo.slice(7));
    else if (parola === "play") this.#parte(s);
    else if (parola === "stop" || parola === "pause") {
      if (!s.suona) return;
      // bach è più avanti di ciò che si sente: la pausa deve restare dove si è sentita.
      if (parola === "pause") { const q = s.cursore; s.poi.push(() => { if (!s.suona) this.ponte.invia(o, `setcursor ${q}`); }); }
      this.#zitto(s); this.#finisce(s);
    } else if (parola === "end") this.#finisce(s);   // le ultime note arrivano in fondo
  }
  #parte(s) {
    if (s.suona) this.#zitto(s);
    const soli = !this.#qualcunoSuona();
    s.suona = true; s.inizio = s.cursore = s.partenza ?? 0;
    if (!this.suoni.pronto) {   // SuperCollider si sta caricando: bach aspetta sulla prima nota
      if (!this.fermo) { this.fermo = true; this.suoni.prepara().then(() => { this.fermo = false; this.#avanti(); }); }
    } else if (soli) this.#avanti();
  }
  #avanti() { this.audio = true; this.anticipo = ANTICIPO; this.#riparti(); this.attesa?.splice(0).forEach((f) => f()); }
  #finisce(s) { s.suona = false; if (!this.#qualcunoSuona()) { this.anticipo = PRONTO; this.#riparti(); } }
  #zitto(s) { if (s.canale) this.suoni.zittisci(s.canale); s.canale = null; if (this.attesa) this.attesa = this.attesa.filter((f) => f.di !== s); }

  // ---- Modificatori e player

  // L'elenco completo, passato dai modificatori. Chiave: il testo con cui la nota esce da bach.
  #elenco(s) {
    if (s.suona || !s.sporca) return;
    s.sporca = 0; s.note.clear();
    try {
      const testi = this.ponte.note(s.o); if (!testi) return;
      let note = completa(testi.filter(([n, t]) => n === s.uscita && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
      s.slot = slotAmpiezza(leggiLlll(this.ponte.chiedi(s.o, "dump slotinfo")?.[0]?.[1] ?? "").flat().slice(1).filter((e) => e[0] !== "slotinfo"));
      s.max = Number(this.ponte.leggi(s.o, "slopemapping")) === 1;
      const prima = note.map((n) => ({ ...n }));
      for (const m of this.modificatori) note = m(note, s.o);
      if (note.length !== prima.length) throw Error("a playback modifier changed the number of notes");
      prima.forEach((p, i) => { const v = s.note.get(p.testo); if (v) v.push([p, note[i]]); else s.note.set(p.testo, [[p, note[i]]]); });
      s.volume = .5 / Math.sqrt(Math.max(1, insieme(note)));
    } catch (e) { this.avvisa(`Playback: ${e.message}`); }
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
        const t = this.base + (quando + (da ? 0 : n.onset - p.onset)) / 1000, ritardo = ora + .004 - t;
        this.conta.note++; if (ritardo > 0) { this.conta.tardi++; this.conta.peggio = Math.max(this.conta.peggio, ritardo); }
        voci.suona(s.canale, suono(n, s.slot, { max: s.max, da }), Math.max(t, ora + .004), s.volume);
      }
    };
    if (this.suoni.pronto && !this.fermo && this.audio) return suona();
    suona.di = s; (this.attesa ??= []).push(suona);
    // Una nota sola, a riposo, con l'audio non ancora pronto: parte appena può.
    if (!s.suona) this.suoni.prepara().then(() => { if (!this.#qualcunoSuona()) this.#aRiposo(); });
  }
  #aRiposo() { this.audio = true; this.anticipo = PRONTO; this.#riparti(); for (const f of this.attesa?.splice(0) ?? []) f(); }
}
