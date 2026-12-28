// spazio.js — le note molto alte o molto basse si fanno posto da sole: sopra il primo rigo, fra un rigo e l'altro
// e sotto l'ultimo. Conta il punto più stretto: una nota bassa sopra e una alta sotto si danno fastidio solo se sono vicine.
// Il dato è l'attributo «voicespacing» di bach; il riquadro cresce con lui (altezza.js). Il valore che c'era prima
// resta il minimo, e ci si torna quando le note rientrano.
// Con note mostrate sull'altro rigo (altrorigo.js) lo spazio fra i righi non cambia: il loro posto dipende da quello.
//   base.spazio.ingombri      Set di funzioni () => [{ voce, x0, x1, y0, y1 }]: altri segni da contare, in pixel
//   base.spazio.adatta()      subito, senza aspettare
import { leggi } from '../script/llll.js';

const RIGO = 24;         // l'altezza di un rigo di cinque righe, nell'unità di «voicespacing»
const MARGINE = .5;      // spazio libero minimo, in righi
const COLONNA = 1.5;     // larghezza delle colonne in cui si cercano gli incontri, in righi
const ATTESA = 80;       // ms

export function attacca(base) {
  const { motore, oggetto: o } = base, ingombri = new Set(), via = []; let minimi = null, scritto = '', firma = '', attesa = 0;
  const numeri = () => (motore.leggi(o, 'voicespacing') ?? '').trim().split(/\s+/).map(Number);
  const testo = (l) => l.map((v) => String(Math.round(v * 100) / 100)).join(' ');
  const righi = () => leggi(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).map((v) => v?.[0]?.[1]?.map(Number)).filter((r) => r?.[1] > r?.[0]);

  function scatole() {
    const l = [];
    for (const [voce, suoi] of Map.groupBy(motore.accordi(o, 0), (a) => a.voce))
      for (const a of motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi) {
        const y = a.note.map((n) => n[1]), r = Math.max(4, ...a.note.map((n) => n[2])) / 2; if (!y.length) continue;
        const cime = Number.isFinite(a.punta) ? [...y, a.punta] : y;
        l.push({ voce, x0: a.x - r, x1: a.x + r, y0: Math.min(...cime) - r * .8, y1: Math.max(...cime) + r * .8 });
      }
    for (const f of ingombri) l.push(...f());
    return l;
  }
  // Quanto manca (o avanza) in ogni posto, nell'unità di bach.
  function serve(ora) {
    const r = righi(), h = base.riquadro ? motore.altezza(o) : 0; if (!r.length) return null;
    const s = scatole(), alto = r[0][1] - r[0][0], u = RIGO / alto, m = MARGINE * alto, largo = COLONNA * alto, nuovi = [...ora];
    while (nuovi.length <= r.length) nuovi.push(26);
    nuovi[0] += (m - Math.min(r[0][0] - m, ...s.map((b) => b.y0))) * u;
    if (!base.altroRigo?.attive()) for (let v = 1; v < r.length; v++) {
      const giu = new Map(), su = new Map(), stretto = [0];
      for (const b of s) for (let c = Math.floor(b.x0 / largo); c <= Math.floor(b.x1 / largo); c++) {
        if (b.voce === v) giu.set(c, Math.max(giu.get(c) ?? 0, b.y1 - r[v - 1][1]));
        if (b.voce === v + 1) su.set(c, Math.max(su.get(c) ?? 0, r[v][0] - b.y0));
      }
      for (const c of new Set([...giu.keys(), ...su.keys()])) stretto.push((giu.get(c) ?? 0) + (su.get(c) ?? 0));
      nuovi[v] += (Math.max(...stretto) + m - (r[v][0] - r[v - 1][1])) * u;
    }
    if (h) nuovi[r.length] += (Math.max(r.at(-1)[1], ...s.map((b) => b.y1)) + m - h) * u;
    return nuovi;
  }
  function adatta() {
    clearTimeout(attesa); attesa = 0; if (!base.acceso) return;
    if (motore.occupato(o) || base.ascolto?.staSuonando?.(o)) { chiedi(400); return; }
    const ora = numeri(); if (testo(ora) !== scritto) minimi = [...ora];
    // Con la grandezza su «Auto» il riquadro e i righi cambiano insieme: si ricontrolla finché torna.
    for (let giro = 0; giro < 4; giro++) {
      const adesso = numeri(), vuole = serve(adesso)?.map((v, i) => Math.max(minimi[i] ?? 26, v)); if (!vuole) return;
      if (vuole.every((v, i) => Math.abs(v - (adesso[i] ?? 26)) < 1.5)) break;
      motore.cambia(o, 'voicespacing', testo(vuole)); scritto = testo(numeri());
      motore.avanza(0); motore.disegna(o);
    }
    firma = impronta(); base.riquadro?.chiedi(); base.ridisegna();
  }
  const impronta = () => `${motore.leggi(o, 'voicespacing')} ${motore.leggi(o, 'clefs')} ${motore.leggi(o, 'vzoom')} ${(motore.chiedi(o, 'dump body') ?? []).map(([, t]) => t).join(' ')}`;
  const chiedi = (ms = ATTESA) => { attesa ||= setTimeout(() => { attesa = 0; if (base.acceso && impronta() !== firma) adatta(); }, ms); };
  via.push(motore.su('cambio', (x) => { if (x === o) chiedi(); }), base.su('acceso', (si) => { if (si) { firma = ''; chiedi(); } }), base.su('azione', () => chiedi()));
  base.spazio = { ingombri, adatta, chiedi() { firma = ''; chiedi(); } };
  chiedi();
  return () => { clearTimeout(attesa); via.forEach((f) => f()); delete base.spazio; };
}
