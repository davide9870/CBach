// suoni.js — chi produce il suono: SuperCollider nel browser per le sinusoidi,
// campioni per il pianoforte. Non sa nulla di bach.
//
// Tutti i tempi sono in secondi sull'orologio di "contesto" (AudioContext).
// Un "canale" raccoglie i suoni di un oggetto: si può zittire senza toccare gli altri.
import { sfoltisci } from "./note.js";
import { SINUSOIDE } from "./sinusoide.js";
import { CAMPIONI } from "./campioni.js";

const TRATTI = 64;   // come in strumenti/sinusoide.py
const hz = (cents) => 440 * 2 ** ((cents - 6900) / 1200);

export class Suoni {
  // sc e piano: indirizzi delle cartelle di compila/suoni.sh. avvisa(testo): messaggi per la persona, in inglese.
  constructor({ sc = "sc/", piano = "piano/", avvisa = console.warn } = {}) {
    Object.assign(this, { dove: { sc: new URL(sc, document.baseURI).href, piano: new URL(piano, document.baseURI).href }, avvisa, motore: null, pronto: false, gruppo: 1000 });
  }
  // Da chiamare dopo un gesto della persona: prima il browser non lascia partire l'audio.
  // "piano" carica anche i campioni.
  prepara(quale = "sine") {
    this.contesto ??= new AudioContext({ latencyHint: "interactive" });
    if (this.contesto.state === "suspended") this.contesto.resume();
    this.preparato ??= this.#avvia();
    return quale === "piano" ? this.preparato.then(() => this.#campioni()) : this.preparato;
  }
  prontoPer(quale) { return this.pronto && (quale !== "piano" || !!this.campioni || this.senzaPiano); }
  async #avvia() {
    const c = this.contesto;
    // Un limitatore, perché molte note insieme non distorcano.
    const l = c.createDynamicsCompressor(); l.threshold.value = -6; l.ratio.value = 12; l.attack.value = .003; l.connect(c.destination);
    this.uscita = c.createGain(); this.uscita.connect(l);
    let attesa;
    try {
      const { SuperSonic } = await import(this.dove.sc + "supersonic.js");
      const s = new SuperSonic({ baseURL: this.dove.sc, coreBaseURL: this.dove.sc, mode: "postMessage", audioContext: c, autoConnect: false, scsynthOptions: { maxNodes: 4096 } });
      await Promise.race([(async () => { await s.init(); s.send("/d_recv", Uint8Array.from(atob(SINUSOIDE), (x) => x.charCodeAt(0))); await s.sync(); await s.clock.settled(); })(), new Promise((_, no) => { attesa = setTimeout(() => no(Error("no answer")), 12000); })]);
      s.node.connect(this.uscita); this.s = s; await this.#accorda(); c.addEventListener("statechange", () => { if (c.state === "running") this.#accorda(); });
       this.osc = SuperSonic.osc; this.motore = "SuperCollider";
    } catch (e) { this.motore = "browser"; this.avvisa(`SuperCollider did not start (${e.message}): the browser's own oscillators are used instead`); }
    clearTimeout(attesa);
    this.pronto = true;
  }
  #campioni() {
    return this.caricati ??= Promise.all(CAMPIONI.map(async ([cents, file, scarto, inizio]) => {
      const r = await fetch(this.dove.piano + file); if (!r.ok) throw Error(`${file}: ${r.status}`);
      return { cents: cents + scarto, inizio, dati: await this.contesto.decodeAudioData(await r.arrayBuffer()) };
    })).then((c) => { this.campioni = c; }, (e) => { this.senzaPiano = true; this.avvisa(`The piano could not be loaded (${e.message}): sine is used instead`); });
  }
  // L'istante presente, in secondi di "contesto". currentTime da solo avanza a scatti di
  // qualche millesimo; l'orologio di SuperCollider è continuo, ma conta dal 1900.
  get ora() { return this.s ? this.s.clock.now() - this.dal1900 : this.contesto.currentTime; }
  async #accorda() {
    const d = []; for (let i = 0; i < 40; i++) { d.push(this.s.clock.now() - this.contesto.currentTime); await new Promise((f) => setTimeout(f, 7)); }
    this.dal1900 = d.sort((a, b) => a - b)[d.length >> 1];
  }
  // Ritardo fra l'orologio di "contesto" e ciò che esce davvero dagli altoparlanti.
  get latenza() { return this.contesto ? (this.contesto.outputLatency || this.contesto.baseLatency || 0) : 0; }

  canale() {
    const g = this.contesto.createGain(); g.connect(this.uscita);
    const c = { guadagno: g, vivi: new Set(), gruppo: ++this.gruppo };
    if (this.s) this.s.send("/g_new", c.gruppo, 1, 0);
    return c;
  }
  // Zittisce in pochi millesimi, senza click, e dimentica ciò che era in arrivo.
  zittisci(c) {
    const t = this.ora;
    c.guadagno.gain.setValueAtTime(1, t); c.guadagno.gain.linearRampToValueAtTime(0, t + .015);
    for (const v of c.vivi) try { v.stop(t + .02); } catch { /* già finito */ }
    if (this.s) { this.s.send("/n_set", c.gruppo, "viva", 0); this.#manda(t + .06, ["/n_free", c.gruppo]); }
  }
  // nota: ciò che dà suono() di note.js.
  suona(quale, c, nota, quando, volume, pan = 0) {
    if (quale === "piano" && this.campioni) this.#piano(c, nota, quando, volume, pan);
    else if (this.s) this.#sinusoide(c, nota, quando, volume, pan);
    else this.#oscillatore(c, nota, quando, volume, pan);
  }
  #manda(quando, messaggio) { this.s.sendOSC(this.osc.encodeBundle(quando + this.dal1900, [messaggio])); }
  #curva(p, soglia, cosa) {
    const { punti, errore } = sfoltisci(p, TRATTI + 1);
    if (errore > soglia) this.avvisa(`A note has too many ${cosa} points (${p.length}): it is played with ${TRATTI + 1}`);
    return punti;
  }
  #sinusoide(c, n, quando, volume, pan) {
    const m = [], scrivi = (p, punti) => {
      m.push(p + "0", punti[0][1], p + "n", punti.length - 1);
      for (let i = 1; i < punti.length; i++) m.push(`${p}l${i - 1}`, punti[i][1], `${p}t${i - 1}`, punti[i][0] - punti[i - 1][0]);
    };
    scrivi("a", this.#curva(n.a, .02, "envelope")); scrivi("f", this.#curva(n.c, 3, "glissando").map(([t, k]) => [t, hz(k)]));
    this.#manda(quando, ["/s_new", "sinusoide", -1, 1, c.gruppo, "amp", n.amp * volume, "pan", pan, ...m]);
  }
  #uscita(c, pan) { const p = this.contesto.createStereoPanner(); p.pan.value = pan; p.connect(c.guadagno); return p; }
  #tieni(c, fonte) { c.vivi.add(fonte); fonte.onended = () => c.vivi.delete(fonte); }
  #oscillatore(c, n, quando, volume, pan) {
    const o = this.contesto.createOscillator(), g = this.contesto.createGain();
    o.frequency.setValueAtTime(hz(n.c[0][1]), quando); for (const [t, k] of n.c.slice(1)) o.frequency.exponentialRampToValueAtTime(hz(k), quando + t);
    g.gain.setValueAtTime(0, quando); for (const [t, a] of n.a.slice(1)) g.gain.linearRampToValueAtTime(a * n.amp * volume, quando + t);
    o.connect(g).connect(this.#uscita(c, pan)); o.start(quando); o.stop(quando + n.durata + .01); this.#tieni(c, o);
  }
  // Il pianoforte tiene l'altezza iniziale e il suo decadimento: niente glissandi né inviluppi.
  #piano(c, n, quando, volume, pan) {
    const cents = n.c[0][1], k = this.campioni.reduce((a, b) => (Math.abs(b.cents - cents) < Math.abs(a.cents - cents) ? b : a));
    const f = this.contesto.createBufferSource(), g = this.contesto.createGain(), r = 2 ** ((cents - k.cents) / 1200), v = n.amp * volume * 3, fine = quando + n.durata;
    f.buffer = k.dati; f.playbackRate.value = r;
    g.gain.setValueAtTime(n.da ? 0 : v, quando); if (n.da) g.gain.linearRampToValueAtTime(v, quando + .01);
    g.gain.setValueAtTime(v, fine); g.gain.exponentialRampToValueAtTime(v * .0003, fine + .35);
    f.connect(g).connect(this.#uscita(c, pan)); f.start(quando, k.inizio + n.da * r); f.stop(fine + .36); this.#tieni(c, f);
  }
}
