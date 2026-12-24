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
    Object.assign(this, { dove: { sc: new URL(sc, document.baseURI).href, piano: new URL(piano, document.baseURI).href }, avvisa, scelto: "sine", motore: null, pronto: false, gruppo: 1000 });
  }
  // Da chiamare dopo un gesto della persona: prima il browser non lascia partire l'audio.
  prepara() {
    this.contesto ??= new AudioContext({ latencyHint: "interactive" });
    if (this.contesto.state === "suspended") this.contesto.resume();
    return this.preparato ??= this.#avvia();
  }
  async #avvia() {
    const c = this.contesto;
    this.uscita = c.createDynamicsCompressor(); Object.assign(this.uscita.threshold, { value: -6 }); this.uscita.ratio.value = 12; this.uscita.attack.value = .003; this.uscita.connect(c.destination);
    let attesa;
    try {
      const { SuperSonic } = await import(this.dove.sc + "supersonic.js");
      const s = new SuperSonic({ baseURL: this.dove.sc, coreBaseURL: this.dove.sc, mode: "postMessage", audioContext: c, autoConnect: false, scsynthOptions: { maxNodes: 4096 } });
      await Promise.race([(async () => { await s.init(); s.send("/d_recv", Uint8Array.from(atob(SINUSOIDE), (x) => x.charCodeAt(0))); await s.sync(); await s.clock.settled(); })(), new Promise((_, no) => { attesa = setTimeout(() => no(Error("no answer")), 12000); })]);
      s.node.connect(this.uscita); this.s = s; this.osc = SuperSonic.osc; this.motore = "SuperCollider";
    } catch (e) { this.motore = "browser"; this.avvisa(`SuperCollider did not start (${e.message}): the browser's own oscillators are used instead`); }
    clearTimeout(attesa);
    if (this.scelto === "piano") await this.#campioni();
    this.pronto = true;
  }
  async scegli(nome) {
    if (nome === "piano" && this.contesto) await this.#campioni();
    this.scelto = nome;
  }
  #campioni() {
    return this.caricati ??= Promise.all(CAMPIONI.map(async ([cents, file, scarto, inizio]) => {
      const r = await fetch(this.dove.piano + file); if (!r.ok) throw Error(`${file}: ${r.status}`);
      return { cents: cents + scarto, inizio, dati: await this.contesto.decodeAudioData(await r.arrayBuffer()) };
    })).then((c) => { this.campioni = c; }, (e) => { this.caricati = null; this.scelto = "sine"; this.avvisa(`The piano could not be loaded (${e.message}): sine is used instead`); });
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
    const t = this.contesto.currentTime;
    c.guadagno.gain.setValueAtTime(1, t); c.guadagno.gain.linearRampToValueAtTime(0, t + .015);
    for (const v of c.vivi) try { v.stop(t + .02); } catch { /* già finito */ }
    if (this.s) { this.s.send("/n_set", c.gruppo, "viva", 0); this.#manda(t + .06, ["/n_free", c.gruppo]); }
  }
  // nota: ciò che dà suono() di note.js.
  suona(c, nota, quando, volume, pan = 0) {
    if (this.scelto === "piano" && this.campioni) this.#piano(c, nota, quando, volume, pan);
    else if (this.s) this.#sinusoide(c, nota, quando, volume, pan);
    else this.#oscillatore(c, nota, quando, volume, pan);
  }
  #manda(quando, messaggio) { this.s.sendOSC(this.osc.encodeBundle(quando + this.#ntp(), [messaggio])); }
  #ntp() { return this.s.clock.now() - this.contesto.currentTime; }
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
