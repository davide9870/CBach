// altrorigo.js — come in Dorico: una nota (anche una sola di un accordo) si mostra sul rigo della voce di sopra o di
// sotto e resta della sua voce. Sullo score mostrato l'altezza è spostata di gradi interi; musica, ascolto ed
// esportazione usano quella vera (come per le chiavi a metà brano, chiavi.js).
//
// Il dato è uno slot di bach, «altrorigo», di tipo int: di quanti gradi la nota si mostra spostata (più: in su).
// Nello score mostrato il numero ha 1000 in più, per sapere che lo spostamento è già stato fatto.
//
//   base.altroRigo.sposta(-1 | 1)   sopra o sotto le note scelte; sulle note già spostate le riporta a casa
import { leggi, scrivi } from '../script/llll.js';
import { proteggi } from '../condividi.js';
import { accordi, sposta as spostaNota, spostaNome } from './mostrato.js';
import { barraDi, pulsante } from './segni.js';

const NOME = 'altrorigo', ULTIMO = 30, GIA = 1000;
// Il grado della riga più bassa di ogni chiave (Do centrale di bach = 35).
const FONDO = { G: 37, F: 25, Alto: 31, Tenor: 29, Soprano: 35, Mezzo: 33 };

export function attacca(base) {
  const { motore, oggetto: o } = base, via = [];
  function slot(score) {
    const info = (score.find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
    const mio = info.find((s) => s.name === NOME && s.type === 'int')?.n ?? 0, tipi = new Map(info.map((s) => [s.n, s.type]));
    let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipi.get(n) ?? 'none') === 'none') libero = n;
    return { mio, libero };
  }
  const voceSlot = (nota, s) => nota.find((x) => Array.isArray(x) && x[0] === 'slots')?.find((x) => Array.isArray(x) && Number(x[0]) === s);
  const gradi = (nota, s) => Number(voceSlot(nota, s)?.[1] ?? 0) || 0;

  // ---- Da vero a mostrato e ritorno
  function converti(testo, verso) {
    if (!testo.includes(NOME)) return testo;
    const score = leggi(testo), { mio } = slot(score); if (!mio) return testo;
    let cambiato = false;
    for (const x of accordi(score)) for (const n of x.note) {
      const v = gradi(n, mio), fatto = Math.abs(v) >= GIA; if (!v || fatto === (verso > 0)) continue;
      const d = fatto ? v - Math.sign(v) * GIA : v; spostaNota(n, verso * d); voceSlot(n, mio)[1] = String(verso > 0 ? d + Math.sign(d) * GIA : d); cambiato = true;
    }
    return cambiato ? scrivi(score) : testo;
  }
  via.push(base.traduci({ vera: (t) => converti(t, -1), mostrata: (t) => converti(t, 1) }));

  // Uno score appena arrivato con le altezze vere (un file riaperto) si mostra come si deve.
  let attesa = 0, letto = '';
  // Le chiavi con cui sono stati calcolati gli spostamenti: se cambiano, le note sull'altro rigo si rimettono al loro posto.
  let viste = null;
  const chiavi = () => `${motore.leggi(o, 'clefs') ?? ''} ${(base.chiavi?.cambi?.() ?? []).map((q) => `${q.v},${q.m},${q.p},${q.chiave}`).join(';')}`;
  function secondoChiavi(testo) {
    const score = leggi(testo), { mio } = slot(score); if (!mio) return testo;
    const distanze = new Map(); let cambiato = false;
    for (const x of accordi(score)) for (const n of x.note) {
      const v = gradi(n, mio); if (Math.abs(v) < GIA) continue;
      const d = v - Math.sign(v) * GIA, verso = d > 0 ? -1 : 1, altra = x.v + verso, su = Math.min(x.v, altra);
      if (!distanze.has(su)) distanze.set(su, allinea(su, Math.max(x.v, altra)));
      const mia = FONDO[chiave(x.v, x.m, [x.t, 1])], sua = FONDO[chiave(altra, x.m, [x.t, 1])], dist = distanze.get(su);
      if (dist === null || mia === undefined || sua === undefined) continue;
      const nuovo = mia - sua - verso * dist; if (nuovo === d) continue;
      spostaNota(n, nuovo - d); voceSlot(n, mio)[1] = String(nuovo + Math.sign(nuovo) * GIA); cambiato = true;
    }
    return cambiato ? scrivi(score) : testo;
  }
  function rimetti() {
    attesa = 0; if (motore.occupato(o) || base.ascolto?.staSuonando?.(o)) return;
    const t = base.testo({ mostrato: true }), ora = chiavi();
    let nuovo = converti(t, 1); if (ora !== viste && nuovo.includes(NOME)) nuovo = secondoChiavi(nuovo);
    viste = ora; if (nuovo === t) return;
    motore.invia(o, 0, 'inhibitundo 1');
    try { motore.invia(o, 0, proteggi(nuovo)); motore.avanza(0); } finally { motore.invia(o, 0, 'inhibitundo 0'); }
    base.ridisegna(); base.riquadro?.chiedi();
  }
  via.push(motore.su('cambio', (x) => { if (x === o) attesa ||= setTimeout(rimetti, 60); }), () => clearTimeout(attesa));

  // C'è almeno una nota sull'altro rigo? Allora ascolto, tasti di bach ed esportazione passano dalle altezze vere.
  let ultimo = '', si = false;
  function attive() {
    const t = motore.chiedi(o, 'dump body')?.map(([, x]) => x).join(' ') ?? '';
    if (t !== ultimo) { ultimo = t; const { mio } = slot(leggi(motore.chiedi(o, 'dump header')?.[0]?.[1] ?? '').flatMap((e) => (Array.isArray(e?.[0]) ? e : [e]))); si = !!mio && new RegExp(`\\[ ${mio} -?1\\d{3} \\]`).test(t); }
    return si;
  }
  if (base.chiavi) {
    base.chiavi.attivi.push(attive);
    base.chiavi.perTesta.push((nome, nota) => { const { mio } = slot(leggi(base.testo({ mostrato: true }))), v = mio && nota ? gradi(nota, mio) : 0; return v ? spostaNome(nome, Math.abs(v) >= GIA ? v - Math.sign(v) * GIA : v) : nome; });
    via.push(() => { const i = base.chiavi?.attivi.indexOf(attive) ?? -1; if (i >= 0) base.chiavi.attivi.splice(i, 1); });
  }

  // ---- Il comando
  const no = (errore) => { base.avvisa(errore); return { ok: false, errore }; };
  const righe = () => leggi(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).map((v) => v.map((m) => m.map((l) => l.map(Number))));
  const chiave = (v, m, posizione) => base.chiavi?.alPunto(v, m, posizione[0] / posizione[1]) ?? (motore.leggi(o, 'clefs') ?? '').split(' ')[v - 1];
  // Fra i due righi ci deve stare un numero intero di spazi: così le righe dei tagli dei due righi coincidono.
  function allinea(su, giu) {
    const r = righe(), a = r[su - 1]?.[0]?.[1], b = r[giu - 1]?.[0]?.[1]; if (!a || !b) return null;
    const mezzo = (a[1] - a[0]) / 8, q = (b[1] - a[1]) / (2 * mezzo);
    if (Math.abs(q - Math.round(q)) > .05) {
      // bach arrotonda ai pixel: si allarga a mezzo punto per volta finché torna.
      const spazi = (motore.leggi(o, 'voicespacing') ?? '').split(/\s+/).map(Number);
      while (spazi.length <= giu) spazi.push(spazi.at(-1) ?? 26);
      const da = spazi[giu - 1];
      for (let k = 1; k <= 24; k++) {
        spazi[giu - 1] = da + k / 2; motore.cambia(o, 'voicespacing', spazi.join(' ')); motore.disegna(o);
        const n = righe(), ora = (n[giu - 1][0][1][1] - n[su - 1][0][1][1]) / (2 * mezzo); if (Math.abs(ora - Math.round(ora)) <= .05) break;
      }
      base.riquadro?.chiedi();
    }
    const n = righe(); return Math.round((n[giu - 1][0][1][1] - n[su - 1][0][1][1]) / mezzo);   // in gradi
  }
  function comando(verso) {   // verso: -1 il rigo di sopra, 1 quello di sotto
    const scelti = base.scelta().filter((a) => !a.pausa); if (!scelti.length) return no('Select at least one note');
    const testa = leggi(base.testo()), { mio, libero } = slot(testa), s = mio || libero; if (!s) return no('No free slot: free one of the 30 slots');
    const note = scelti.flatMap((a) => (a.note.length ? a.note : a.accordo.note.map((_, i) => i + 1)).map((n) => ({ a, n })));
    const ce = ({ a, n }) => (a.accordo.note[n - 1]?.slot.get(s) ?? []).length > 0;
    const m = mio ? [] : [`score [slotinfo [${s} [name ${NOME}] [type int] [range -2000 2000]]]`], distanze = new Map(), voci = base.musica().length;
    for (const x of note) {
      const { a, n } = x, indirizzo = `sel note ${a.voce} ${a.misura} ${a.indice} ${n}`;
      if (ce(x)) { m.push('unsel all', indirizzo, `eraseslot ${s}`); continue; }
      const altra = a.voce + verso; if (altra < 1 || altra > voci) return no(verso < 0 ? 'There is no staff above' : 'There is no staff below');
      const su = Math.min(a.voce, altra), giu = Math.max(a.voce, altra);
      if (!distanze.has(su)) distanze.set(su, allinea(su, giu));
      const d = distanze.get(su), mia = FONDO[chiave(a.voce, a.misura, a.posizione)], sua = FONDO[chiave(altra, a.misura, a.posizione)];
      if (d === null || mia === undefined || sua === undefined) return no('Cross-staff notes need G, F or C clefs on both staves');
      // La riga più bassa dell'altro rigo sta d mezzi spazi sotto (o sopra) la nostra.
      m.push('unsel all', indirizzo, `setslot [${s} ${mia - sua - verso * d}]`);
    }
    if (m.length === (mio ? 0 : 1)) return { ok: true, errore: '' };
    const r = base.azione(m); if (r.ok) { base.scegli(scelti); base.ridisegna(); } return r;
  }
  base.altroRigo = { sposta: comando, attive };

  // ---- Disegno: bach tira i tagli addizionali dal rigo di casa fin sulla nota; fra i due righi si coprono.
  const fondo = () => { const v = (motore.leggi(o, 'bgcolor') ?? '').split(/\s+/).map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgb(${v.slice(0, 3).map((x) => Math.round(x * 255))})` : '#fff'; };
  // Le colonne scure sia sopra sia sotto la riga: lì passa un gambo. [ x, larghezza ]
  const lente = globalThis.document?.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function gambiIn(da, a, q) {
    const { tela } = base.riquadro, k = tela.width / tela.clientWidth, n = Math.max(1, Math.round((a - da) * k));
    lente.canvas.width = n; lente.canvas.height = 1;
    const riga = (y) => { lente.clearRect(0, 0, n, 1); lente.drawImage(tela, Math.round(da * k), Math.round(y * k), n, 1, 0, 0, n, 1); return lente.getImageData(0, 0, n, 1).data; };
    const sopra = riga(q - 2), sotto = riga(q + 2), scuro = (p, i) => p[i * 4 + 3] > 80 && p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2] < 450, out = [];
    for (let i = 0, n = sopra.length / 4; i < n; i++) if (scuro(sopra, i) && scuro(sotto, i)) { let j = i; while (j + 1 < n && scuro(sopra, j + 1) && scuro(sotto, j + 1)) j++; out.push([da + i / k, (j - i + 1) / k]); i = j; }
    return out;
  }
  function disegna(c) {
    if (!attive()) return;
    if (chiavi() !== viste) attesa ||= setTimeout(rimetti, 60);
    const { mio } = slot(leggi(base.testo({ mostrato: true }))), r = righe(), ids = motore.accordi(o, mio);
    const musica = base.musica(); let i = 0;
    const perVoce = Map.groupBy(ids, (a) => a.voce);
    musica.forEach((voce, v) => { i = 0; const suoi = perVoce.get(v + 1) ?? []; voce.forEach((mis, b) => mis.accordi.forEach((a) => {
      if (a.pausa) return; const id = suoi[i++]?.id;
      const spostate = a.note.map((q, k) => [k, Number((q.slot.get(mio) ?? [])[0]) || 0]).filter(([, d]) => d); if (!spostate.length || !id) return;
      const p = motore.posizioni(o, id, id).accordi.find((q) => q.id === id), casa = r[v]?.[b]?.[1]; if (!p || !casa) return;
      const sp = (casa[1] - casa[0]) / 4;
      for (const [k, d] of spostate) {
        const altro = r[v + (d > 0 ? -1 : 1)]?.[b]?.[1], nota = p.note[k]; if (!altro || !nota) continue;
        const [x, y, largo] = nota, w = largo || sp * 1.2, giu = altro[0] > casa[0];
        c.fillStyle = fondo();
        let gambo = null;   // il gambo della nota: [x, larghezza] come lo si legge dalla tela
        // Le righe che bach tira fuori dal nostro rigo fino alla nota si coprono.
        for (let q = giu ? casa[1] + sp : casa[0] - sp; giu ? q < y + .3 * sp : q > y - .3 * sp; q += giu ? sp : -sp) {
          if (q > altro[0] - sp / 2 && q < altro[1] + sp / 2) continue;                     // righe dell'altro rigo
          if ((y < altro[0] && q >= y - .3 * sp && q < altro[0]) || (y > altro[1] && q <= y + .3 * sp && q > altro[1])) continue;   // tagli suoi: si ridisegnano sotto
          // Il taglio si copre per intero; il gambo, se passa di lì, si ridisegna.
          const da = x - w / 2 - sp, a1 = x + w / 2 + sp, gambi = gambiIn(da, a1, q);
          // Su pixel interi dello schermo, e un po' più alto della riga: altrimenti ne resta un'ombra (schermi Retina).
          const k = base.riquadro.tela.width / base.riquadro.tela.clientWidth, alta = Math.abs(q - y) < .4 * sp ? .9 : 1.8, q0 = Math.floor((q - alta) * k) / k;
          c.fillStyle = fondo(); c.fillRect(da, q0, a1 - da, Math.ceil((q + alta) * k) / k - q0);
          c.fillStyle = '#000'; for (const [gx, spesso] of gambi) if (p.gambo && Math.abs(gx + spesso / 2 - p.x) < 2.5) gambo ??= [gx, spesso]; else c.fillRect(gx, q0 - .5, spesso, 2 * (q - q0) + 1);
        }
        // Il gambo della nota stessa si ridisegna intero: quello sottile delle acciaccature, letto dalla tela, restava a tratti.
        if (p.gambo && Number.isFinite(p.punta)) {   // con la sua sfumatura ai lati: ridisegnato stretto restava a trattini
          const k = base.riquadro.tela.width / base.riquadro.tela.clientWidth, [gx, spesso] = gambo ?? [p.x - .5, 1], g0 = Math.floor(gx * k) / k;
          c.fillStyle = '#000'; c.fillRect(g0, Math.min(y, p.punta), Math.ceil((gx + spesso) * k + (k > 1 ? 1 : 0)) / k - g0, Math.abs(p.punta - y));
        }
        // I tagli del rigo d'arrivo, che bach non conosce.
        const [da, a1] = [x - w / 2 - .4 * sp, x + w / 2 + .4 * sp]; c.fillStyle = '#000';
        for (let q = altro[0] - sp; q >= y - .3 * sp; q -= sp) c.fillRect(da, q - .5, a1 - da, 1);
        for (let q = altro[1] + sp; q <= y + .3 * sp; q += sp) c.fillRect(da, q - .5, a1 - da, 1);
      }
    })); });
  }
  if (base.riquadro) via.push(base.riquadro.livello.aggiungi({ disegna }));
  const b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    gruppo.append(pulsante('Staff ↑', 'Show the selected notes on the staff above (again to bring them back)', () => comando(-1)), pulsante('Staff ↓', 'Show the selected notes on the staff below (again to bring them back)', () => comando(1)));
    b.append(gruppo); via.push(() => gruppo.remove());
  }
  rimetti();
  return () => { via.forEach((f) => f()); delete base.altroRigo; };
}
