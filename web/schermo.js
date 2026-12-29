// schermo.js — la superficie di disegno del browser. Esegue i segni raccolti da
// adattatore.cpp su dei canvas: quelli della pagina e quelli nascosti dei livelli.
const FAMIGLIE = {
  'arial': '"Arial", "Liberation Sans", "Arimo", "Helvetica", sans-serif',
  'times new roman': '"Times New Roman", "Liberation Serif", "Tinos", "Times", serif',
};
const leggi = new TextDecoder();
const colore = (n, i) => `rgba(${Math.round(n[i] * 255)},${Math.round(n[i + 1] * 255)},${Math.round(n[i + 2] * 255)},${n[i + 3]})`;

export class Schermo {
  constructor(risorse) {
    this.tele = new Map();       // numero -> { tela, g, densita }
    this.risorse = risorse;      // nome -> immagine già caricata
    this.perRisorsa = new Map();
    this.ultima = 1e6;           // i numeri più bassi li dà adattatore.cpp
    // bach crea e butta i suoi livelli a ogni disegno: i canvas si tengono da parte e si riusano, perché crearne
    // di nuovi grandi quanto il riquadro rallenta lo scorrimento (con dieci righi è la parte più grossa).
    this.libere = [];
    // Le stanghette da spezzare fra un gruppo di righi e l'altro (editor/righi.js): { da, a, tratti: [[y0, y1]] }, in punti.
    // Vale solo per le linee verticali che vanno dal primo rigo all'ultimo, cioè le stanghette.
    this.stanghette = null;
    // Uno score alto (molti strumenti) si disegna solo nella fascia che si vede: { h, su, alta }, l'altezza della scatola e, in
    // pixel, dove la fascia comincia e quanto è alta. Vale per la tela e per i livelli di bach alti come la scatola. Le
    // coordinate non cambiano: ogni tela porta con sé il proprio spostamento (tela.su, 0 se è intera).
    this.fascia = null;
    // I nomi da spostare (righi.js): [{ testo, x, y0, y1, dx, dy }]: vale per la scritta uguale, a sinistra di x e alta fra y0 e y1.
    this.nomi = null;
    // Le pause da non disegnare (editor/voci.js): una funzione (x del centro, y, codice) che risponde vero per saltarla.
    this.salta = null;
  }
  // Un canvas della pagina: restituisce il numero da dare a motore.disegna.
  registra(tela) { const id = ++this.ultima; this.#metti(id, tela, 1); return id; }
  dimentica(id) { this.tele.delete(id); }
  // Punti e densità del canvas; lo svuota.
  prepara(id, larghezza, altezza, densita) {
    const t = this.tele.get(id), w = Math.round(larghezza * densita), h = this.#alta(altezza, Math.round(altezza * densita)), su = this.#su(altezza);
    if (t.tela.width !== w) t.tela.width = w;
    if (t.tela.height !== h) t.tela.height = h;
    t.densita = densita; t.tela.su = su;
    t.g.setTransform(1, 0, 0, 1, 0, 0); t.g.clearRect(0, 0, w, h); this.#stato(t);
  }
  #alta(punti, pixel) { return this.fascia && Math.abs(this.fascia.h - punti) < .01 ? this.fascia.alta : pixel; }
  #su(punti) { return this.fascia && Math.abs(this.fascia.h - punti) < .01 ? this.fascia.su : 0; }
  #metti(id, tela, densita) { const t = { tela, g: tela.getContext('2d'), densita }; this.#stato(t); this.tele.set(id, t); }
  #stato({ tela, g, densita }) { g.setTransform(densita, 0, 0, densita, 0, -(tela.su ?? 0)); g.textBaseline = 'alphabetic'; g.textRendering = 'geometricPrecision'; }
  #percorso(g, n, i, fine) {
    g.beginPath();
    while (i < fine) switch (n[i]) {
      case 0: g.moveTo(n[i + 1], n[i + 2]); i += 3; break;
      case 1: g.lineTo(n[i + 1], n[i + 2]); i += 3; break;
      case 2: g.bezierCurveTo(n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5], n[i + 6]); i += 7; break;
      case 3: g.closePath(); i++; break;
      default: throw new Error(`unknown path element ${n[i]}`);
    }
  }
  font(famiglia, corsivo, grassetto, corpo) {
    return `${corsivo ? 'italic ' : ''}${grassetto ? 'bold ' : ''}${corpo}px ${FAMIGLIE[famiglia.toLowerCase()] ?? `"${famiglia.replace(/["\\]/g, '')}"`}`;
  }
  segni(n, byte) {
    const testo = (i, m) => leggi.decode(byte.slice(i, i + m));
    for (let i = 0; i < n.length;) {
      const cosa = n[i], id = n[i + 1], g = this.tele.get(id)?.g;
      switch (cosa) {
        case 1: {
          const d = n[i + 4], w = Math.max(1, Math.ceil(n[i + 2] * d)), h = this.#alta(n[i + 3], Math.max(1, Math.ceil(n[i + 3] * d)));
          const k = this.libere.findIndex((t) => t.width === w && t.height === h);
          const tela = k < 0 ? document.createElement('canvas') : this.libere.splice(k, 1)[0];
          if (k < 0) { tela.width = w; tela.height = h; } tela.su = this.#su(n[i + 3]);
          this.#metti(id, tela, d);
          if (k >= 0) { const g = this.tele.get(id).g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); this.#stato(this.tele.get(id)); }
          i += 5; break;
        }
        case 2: {
          const t = this.tele.get(id); this.tele.delete(id);
          if (t) { this.libere.push(t.tela); if (this.libere.length > 8) this.libere.shift(); }
          i += 2; break;
        }
        case 3: this.#percorso(g, n, i + 7, i + 7 + n[i + 6]); g.fillStyle = colore(n, i + 2); g.fill(); i += 7 + n[i + 6]; break;
        case 4: {
          const k = i + 8, s = this.stanghette;
          g.strokeStyle = colore(n, i + 2); g.lineWidth = n[i + 6];
          if (s && n[i + 7] === 6 && n[k] === 0 && n[k + 3] === 1 && Math.abs(n[k + 1] - n[k + 4]) < .5 &&
              Math.abs(Math.min(n[k + 2], n[k + 5]) - s.da) < 2 && Math.abs(Math.max(n[k + 2], n[k + 5]) - s.a) < 2) {
            g.beginPath(); for (const [y0, y1] of s.tratti) { g.moveTo(n[k + 1], y0); g.lineTo(n[k + 1], y1); }
          } else this.#percorso(g, n, k, k + n[i + 7]);
          g.stroke(); i += 8 + n[i + 7]; break;
        }
        case 5: {
          // Come fa Max su Mac, la linea di base cade sul primo pixel intero più in basso.
          // Bravura no: le sue correzioni sono frazioni di pixel (finto-max/disegno.cpp).
          const famiglia = testo(n[i + 11], n[i + 12]), d = this.tele.get(id).densita;
          const y = famiglia === 'Bravura' ? n[i + 10] : Math.ceil(n[i + 10] * d - 1e-6) / d;
          g.fillStyle = colore(n, i + 2); g.font = this.font(famiglia, n[i + 6], n[i + 7], n[i + 8]);
          const scritta = testo(n[i + 13], n[i + 14]), v = this.nomi?.find((v) => v.testo === scritta && n[i + 9] < v.x && y > v.y0 && y < v.y1);
          const segno = this.salta && scritta.length === 1 ? scritta.charCodeAt(0) : 0;
          if (segno >= 0xE4E1 && segno <= 0xE4F6 && this.salta(n[i + 9] + g.measureText(scritta).width / 2, y, segno)) { i += 15; break; }
          g.fillText(scritta, n[i + 9] + (v?.dx ?? 0), y + (v?.dy ?? 0)); i += 15; break;
        }
        case 6: {
          const o = this.tele.get(n[i + 2]), d = o.densita;
          g.globalAlpha = n[i + 11];
          g.drawImage(o.tela, n[i + 3] * d, n[i + 4] * d - (o.tela.su ?? 0), n[i + 5] * d, n[i + 6] * d, n[i + 7], n[i + 8], n[i + 9], n[i + 10]);
          g.globalAlpha = 1; i += 12; break;
        }
        default: throw new Error(`unknown drawing command ${cosa}`);
      }
    }
  }
  pixel(id, rgba, w, h) { this.tele.get(id).g.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), w, h), 0, -(this.tele.get(id).tela.su ?? 0)); }
  risorsa(nome) {
    const img = this.risorse.get(nome); if (!img) return null;
    if (!this.perRisorsa.has(nome)) {
      const tela = document.createElement('canvas'); tela.width = img.width; tela.height = img.height;
      const id = this.registra(tela); this.tele.get(id).g.drawImage(img, 0, 0); this.perRisorsa.set(nome, id);
    }
    return { id: this.perRisorsa.get(nome), larghezza: img.width, altezza: img.height };
  }
  misura(testo, famiglia, corsivo, grassetto, corpo) {
    const g = this.metro ??= document.createElement('canvas').getContext('2d');
    g.font = this.font(famiglia, corsivo, grassetto, corpo);
    const m = g.measureText(testo);
    return { larghezza: m.width, sopra: m.fontBoundingBoxAscent, sotto: m.fontBoundingBoxDescent };
  }
  immagine(id, formato) {
    const u = this.tele.get(id)?.tela.toDataURL(`image/${formato}`, .95); if (!u) return null;
    return Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0));
  }
}
