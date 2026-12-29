// altrorigo.js — come in Dorico: una nota (anche una sola di un accordo) si mostra sul rigo della voce di sopra o di
// sotto e resta della sua voce. Sullo score mostrato l'altezza è spostata di gradi interi; musica, ascolto ed
// esportazione usano quella vera (come per le chiavi a metà brano, chiavi.js).
//
// Il dato è uno slot di bach, «altrorigo», di tipo int: di quanti gradi la nota si mostra spostata (più: in su).
// Nello score mostrato il numero ha 1000 in più, per sapere che lo spostamento è già stato fatto.
//
//   base.altroRigo.sposta(-1 | 1)   sopra o sotto le note scelte; sulle note già spostate le riporta a casa
import { leggi, leggiFermo, scrivi } from '../script/llll.js';
import { leggiMusica } from './base.js';
import { proteggi } from '../condividi.js';
import { accordi, sposta as spostaNota, spostaNome } from './mostrato.js';
import { barraDi, pulsante } from './segni.js';
import { figura } from './tremolo.js';

const NOME = 'altrorigo', ULTIMO = 30, GIA = 1000, ROSSO = '#d40000';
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
  // La voce del rigo vicino (verso: -1 sopra, 1 sotto). Su un rigo possono stare più voci (attributo numparts): sono da saltare.
  // Dà la prima del rigo di sotto o l'ultima di quello di sopra, 0 se non c'è.
  function vicina(voce, verso) {
    let a = 1; const n = (motore.leggi(o, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0);
    for (const q of n) { if (voce < a + q) return verso < 0 ? a - 1 : a + q; a += q; }
    return voce + verso;
  }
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
  const chiavi = () => `${motore.leggi(o, 'vzoom') ?? ''} ${motore.leggi(o, 'clefs') ?? ''} ${motore.leggi(o, 'voicespacing') ?? ''} ${(base.chiavi?.cambi?.() ?? []).map((q) => `${q.v},${q.m},${q.p},${q.chiave}`).join(';')}`;
  function secondoChiavi(testo) {
    const score = leggi(testo), { mio } = slot(score); if (!mio) return testo;
    const distanze = new Map(); let cambiato = false;
    for (const x of accordi(score)) for (const n of x.note) {
      const v = gradi(n, mio); if (Math.abs(v) < GIA) continue;
      const d = v - Math.sign(v) * GIA, verso = d > 0 ? -1 : 1, altra = vicina(x.v, verso), su = Math.min(x.v, altra);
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
  const righe = () => leggiFermo(motore.chiedi(o, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).map((v) => v.map((m) => m.map((l) => l.map(Number))));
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
      const altra = vicina(a.voce, verso); if (altra < 1 || altra > voci) return no(verso < 0 ? 'There is no staff above' : 'There is no staff below');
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
  base.altroRigo = { sposta: comando, attive, slot: () => (attive() ? slot(leggi(base.testo({ mostrato: true }))).mio : 0), disegnaPrima: (c) => { disegna(c); gia = true; } };

  // ---- Disegno: bach tira i tagli addizionali dal rigo di casa fin sulla nota; fra i due righi si coprono.
  const fondo = () => { const v = (motore.leggi(o, 'bgcolor') ?? '').split(/\s+/).map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgb(${v.slice(0, 3).map((x) => Math.round(x * 255))})` : '#fff'; };
  // Toglie una riga orizzontale sottile allungandoci sopra ciò che c'è appena sopra e appena sotto: così teste,
  // gambi e linee di glissando che la incrociano restano.
  function cancella(c, x, q, largo, lato = 0) {
    const { tela } = base.riquadro, k = c.getTransform().a, mezzo = Math.ceil(k), m = Math.round((q + .5) * k), s = Math.round(x * k), l = Math.round(largo * k);
    c.save(); c.imageSmoothingEnabled = false;
    for (const da of [m - mezzo - 1, m + mezzo]) if ((!lato || (da - m) * lato > 0) && da >= 0 && da < tela.height && l > 0) c.drawImage(tela, s, da, l, 1, s / k, (lato ? m - mezzo + (lato > 0 ? 1 : 0) : da < m ? m - mezzo : m) / k, l / k, (lato ? 2 * mezzo - 1 : mezzo) / k);
    c.restore();
  }
  // Il glissando la chiama prima di coprire i gambi e di tracciare le linee: così i tagli tolti non le intaccano.
  let gia = false;
  // Come cancella, per un tratto verticale: ci si allunga sopra la colonna accanto, così restano le righe.
  function taglia(c, x, y, alto) {
    const { tela } = base.riquadro, k = c.getTransform().a, mezzo = Math.ceil(1.6 * k), m = Math.round(x * k), s = Math.round(y * k), l = Math.round(alto * k);
    c.save(); c.imageSmoothingEnabled = false;
    if (l > 0) c.drawImage(tela, m - mezzo - 2, s, 1, l, (m - mezzo) / k, s / k, 2 * mezzo / k, l / k);
    c.restore();
  }
  // Una travatura tutta sull'altro rigo: bach la lascia verso il rigo di casa, con gambi lunghissimi. Si tolgono travatura
  // e gambi di troppo e si ridisegna accanto alle note, con il gambo normale (3 spazi e mezzo) e la stessa pendenza.
  function travatura(c, gruppo, sp, resti) {
    const g = gruppo[0].p.gambo, inizio = gruppo[0].p, fine = gruppo.at(-1).p, pende = (fine.punta - inizio.punta) / (fine.x - inizio.x || 1);
    const righe = Math.max(...gruppo.map((q) => q.code)), passo = .75 * sp;
    // Quanto avanza al gambo più corto: di altrettanto si avvicina tutta la travatura.
    const lunga = Math.min(...gruppo.map(({ p }) => {
      const ys = p.note.map((n) => n[1]), ideale = (g > 0 ? Math.min(...ys) : Math.max(...ys)) - g * (3.5 + .75 * Math.max(0, righe - 2)) * sp;
      return (ideale - p.punta) * g;
    }));
    if (lunga <= 2) return null;
    const nuova = (x) => inizio.punta + g * lunga + pende * (x - inizio.x), vecchia = (x) => inizio.punta + pende * (x - inizio.x);
    for (const { p } of gruppo) {
      const da = Math.min(vecchia(p.x), nuova(p.x)), fino = Math.max(vecchia(p.x), nuova(p.x));
      taglia(c, p.x, da - 1, fino - da + 1); resti.push([p.x, da, fino]);
    }
    // Poi la travatura vecchia: nel suo posto si allunga la colonna accanto, così le righe del rigo restano.
    const { tela } = base.riquadro, k = c.getTransform().a, a = inizio.x - 2.5, z = fine.x + 2.5, alto = (righe - 1) * passo + .5 * sp;
    const bordi = [vecchia(a) - g * 1.2, vecchia(z) - g * 1.2, vecchia(z) + g * (alto + 1.2), vecchia(a) + g * (alto + 1.2)];
    const su = Math.min(...bordi), giu = Math.max(...bordi);
    c.save(); c.beginPath(); c.moveTo(a, bordi[0]); c.lineTo(z, bordi[1]); c.lineTo(z, bordi[2]); c.lineTo(a, bordi[3]); c.closePath(); c.clip(); c.imageSmoothingEnabled = false;
    c.drawImage(tela, Math.round((a - 2) * k), Math.round(su * k), 1, Math.round((giu - su) * k), a, Math.round(su * k) / k, z - a, Math.round((giu - su) * k) / k); c.restore();
    // La nuova si disegna alla fine, o la pulizia dei tagli addizionali la intaccherebbe.
    return { punta: nuova, disegna: () => {
      c.fillStyle = '#000';
      const tratto = (x0, x1, n) => { const y = (x) => nuova(x) + g * n * passo; c.beginPath(); c.moveTo(x0, y(x0)); c.lineTo(x1, y(x1)); c.lineTo(x1, y(x1) + g * .5 * sp); c.lineTo(x0, y(x0) + g * .5 * sp); c.closePath(); c.fill(); };
      for (let n = 0; n < righe; n++) for (let i = 0; i < gruppo.length; i++) {
        if (gruppo[i].code <= n) continue;
        let j = i; while (gruppo[j + 1]?.code > n) j++;
        const x0 = gruppo[i].p.x - .5, x1 = gruppo[j].p.x + .5;
        if (j > i) tratto(x0, x1, n); else if (i) tratto(x0 - 1.2 * sp, x1, n); else tratto(x0, x1 + 1.2 * sp, n);
        i = j;
      }
    } };
  }
  // Una riga dell'altro rigo: il taglio di bach la ingrossa o le corre accanto di poco. Si toglie solo ciò che è
  // sottile in verticale e manca in una colonna pulita di fianco: teste, gambi, travature e la riga vera restano.
  function sfila(c, x0, x1, q, sp, pulita) {
    const { tela } = base.riquadro, k = c.getTransform().a, alto = Math.round(1.2 * sp * k), y0 = Math.round(q * k) - (alto >> 1), da = Math.max(0, Math.round(x0 * k)), n = Math.round(x1 * k) - da, fonte = Math.round(pulita * k);
    if (n < 1 || y0 < 0 || fonte < 0) return;
    const pennello = tela.getContext('2d'), img = pennello.getImageData(da, y0, n, alto).data, rif = pennello.getImageData(fonte, y0, 1, alto).data;
    const scuro = (d, i) => d[i + 3] > 8 && d[i] < 252;
    c.save(); c.fillStyle = fondo();
    for (let i = 0; i < n; i++) for (let r = 0; r < alto; r++) {
      if (!scuro(img, 4 * (r * n + i))) continue;
      let z = r; while (z + 1 < alto && scuro(img, 4 * ((z + 1) * n + i))) z++;
      if (r > 0 && z < alto - 1 && z - r + 1 <= Math.max(3, .28 * sp * k))
        for (let t = Math.max(0, r - 2); t <= Math.min(alto - 1, z + 2); t++) if (!scuro(rif, 4 * t)) c.fillRect((da + i) / k, (y0 + t) / k, 1 / k, 1 / k);
      r = z;
    }
    c.restore();
  }
  // Come in Behind Bars (p. 52-53): una nota arrivata sul rigo di un'altra voce, a distanza di seconda o all'unisono, le si
  // mette accanto. La parte di sotto (gambo in giù) va a destra, o a sinistra se è la più alta. All'unisono la testa resta
  // una sola solo con due gambi e figure che la permettono: due nere (di qualsiasi durata) o due minime.
  const PIENA = '\uE0A4', MINIMA = '\uE0A3', INTERA = '\uE0A2';
  const glifo = (d) => (d >= 1 ? INTERA : d >= .5 ? MINIMA : PIENA);
  // La colonna vicina a x, fra y0 e y1, dove ci sono solo le righe del rigo: è la più comune, cioè quella con
  // l'inchiostro che si ripete di più (né teste o gambi, né i buchi lasciati da altre pulizie).
  function colonna(c, x, y0, y1, largo) {
    const { tela } = base.riquadro, k = c.getTransform().a, da = Math.max(0, Math.round((x - largo) * k)), n = Math.min(tela.width, Math.round((x + largo) * k)) - da;
    const s = Math.max(0, Math.round(y0 * k)), alto = Math.min(tela.height - s, Math.round((y1 - y0) * k)), d = tela.getContext('2d').getImageData(da, s, n, alto).data;
    const inchiostro = Array.from({ length: n }, (_, i) => { let q = 0; for (let r = 0; r < alto; r++) { const j = 4 * (r * n + i); if (d[j + 3] > 8 && d[j] < 252) q += 256 - d[j]; } return q; });
    const volte = new Map(); inchiostro.forEach((q) => volte.set(q, (volte.get(q) ?? 0) + 1));
    const mezzo = [...volte].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    let meglio = da, poco = Infinity;
    inchiostro.forEach((q, i) => { const scarto = Math.abs(q - mezzo) + Math.abs(da + i - x * k) * .01; if (scarto < poco) { poco = scarto; meglio = da + i; } });
    return meglio;
  }
  function copri(c, fonte, forma, x, y, w, h) {
    const { tela } = base.riquadro, k = c.getTransform().a, s = Math.round(y * k), alto = Math.round(h * k);
    c.save(); c.beginPath(); forma(c); c.clip(); c.imageSmoothingEnabled = false;
    c.fillStyle = fondo(); c.fillRect(x, y, w, h);
    c.drawImage(tela, fonte, s, 1, alto, x, s / k, w, alto / k); c.restore();
  }
  function affianca(c, spostati, fermi, righi) {
    // Prima si cancella tutto, poi si ridisegna: una cancellatura non deve mangiare la testa appena spostata accanto.
    const usate = new Set(), righe = [], segni = [];
    for (const s of spostati) {
      const { p, sp } = s; if (p.note.length !== 1) continue;
      const [nx, ny] = p.note[0];
      for (const f of fermi) {
        if (f.p.id === p.id || usate.has(f.p.id) || Math.abs(f.p.note[0][0] - nx) >= sp) continue;
        const v = f.p.note.reduce((q, n) => (Math.abs(n[1] - ny) < Math.abs(q[1] - ny) ? n : q)), dy = ny - v[1];
        // Anche le parti incrociate (p. 57): se i gambi si attraversano, la testa con il gambo in giù va a sinistra.
        const incrocio = p.gambo * f.p.gambo < 0 && s.durata < 1 && f.durata < 1 && dy * p.gambo > .25 * sp && Math.abs(dy) < 3.5 * sp;
        if (Math.abs(dy) >= .75 * sp && !incrocio) continue;
        if (Math.abs(dy) < .25 * sp && glifo(s.durata) === glifo(f.durata) && s.durata < 1 && p.gambo * f.p.gambo < 0) continue;
        usate.add(f.p.id);
        // Da che parte va la nota con il gambo in giù rispetto a quella con il gambo in su.
        const giu = p.gambo < 0, sotto = giu ? ny : v[1], sopra = giu ? v[1] : ny, lato = sotto < sopra - .25 * sp ? -1 : 1, passo = (giu ? lato : -lato) * 1.35 * sp;
        const gambo = s.durata < 1, punta = s.punta, px = p.x;   // px: il posto del gambo prima di spostarlo
        righe.push(() => {
        // La testa e il gambo si coprono con una colonna dove ci sono solo le righe del rigo: restano quelle vere di bach.
        const vuota = colonna(c, nx, Math.min(ny, punta) - sp, Math.max(ny, punta) + sp, 14 * sp);
        copri(c, vuota, (q) => q.ellipse(nx, ny, .84 * sp, .68 * sp, -.35, 0, 2 * Math.PI), nx - sp, ny - sp, 2 * sp, 2 * sp);
        if (gambo) { const y = Math.min(ny, punta) - 3, h = Math.abs(punta - ny) + 6; copri(c, vuota, (q) => q.rect(px - 2.5, y, 5, h), px - 2.5, y, 5, h); }
        c.save(); c.fillStyle = '#000';
        const [alto, basso] = righi.find(([a, z]) => ny > a - 4 * sp && ny < z + 4 * sp) ?? righi[0];
        // I tagli addizionali: al posto vecchio per l'altra nota, a quello nuovo per la nostra.
        const tagli = (x, y) => { for (let q = alto - sp; q >= y - .3 * sp; q -= sp) c.fillRect(x - sp, q - .5, 2 * sp, 1); for (let q = basso + sp; q <= y + .3 * sp; q += sp) c.fillRect(x - sp, q - .5, 2 * sp, 1); };
        tagli(v[0], v[1]); tagli(nx + passo, ny);
        c.restore();
        });
        segni.push(() => {
        c.save(); c.fillStyle = '#000';
        c.font = `${4 * sp}px Bravura`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillText(glifo(f.durata), v[0], v[1]);
        if (f.durata < 1) c.fillRect(f.p.x - .6, Math.min(v[1], f.p.punta), 1.2, Math.abs(f.p.punta - v[1]));
        if (gambo) c.fillRect(px + passo - .6, Math.min(ny, punta), 1.2, Math.abs(punta - ny));
        c.fillStyle = ROSSO; c.fillText(glifo(s.durata), nx + passo, ny);
        c.restore();
        });
        s.sposta(passo);
        break;
      }
    }
    righe.forEach((f) => f()); segni.forEach((f) => f());
  }
  // A sinistra dell'inizio del rigo bach non mostra più le note: neanche qui.
  function disegna(c) {
    if (!attive()) return;
    const da = Number(leggi((motore.chiedi(o, 'getdomainpixels') ?? [])[0]?.[1] ?? '')[1]);
    c.save(); if (Number.isFinite(da)) { c.beginPath(); c.rect(da - 2, -1e4, 1e5, 2e4); c.clip(); }
    try { sposta(c); } finally { c.restore(); }
  }
  function sposta(c) {
    if (chiavi() !== viste) attesa ||= setTimeout(rimetti, 60);
    const { mio } = slot(leggi(base.testo({ mostrato: true }))), r = righe(), ids = motore.accordi(o, mio);
    // Il brano si legge dal corpo, non con base.musica(): quella dà un avviso «cambio» che fa ridisegnare, e da
    // chiamata dentro il disegno la pagina ridisegnava senza fine (le linee lampeggiavano).
    const musica = leggiMusica((motore.chiedi(o, 'dump body') ?? []).map(([, t]) => t).join(' ')), resti = []; let i = 0;
    const perVoce = Map.groupBy(ids, (a) => a.voce), dopo = [], spostati = [], battute = new Set();
    const tutte = (a) => { const d = a.note.map((q) => Number((q.slot.get(mio) ?? [])[0]) || 0); return d.every((x) => x && x * d[0] > 0) ? Math.sign(d[0]) : 0; };
    musica.forEach((voce, v) => { i = 0; const suoi = perVoce.get(v + 1) ?? []; voce.forEach((mis, b) => {
      const fatte = new Set(), mie = mis.accordi.map((a) => (a.pausa ? null : suoi[i++]?.id));
      // Le travature interamente spostate, tutte dalla stessa parte.
      mis.accordi.forEach((a, n) => {
        if (a.pausa || a.grazia || fatte.has(n) || !tutte(a) || !figura(a.durata).code) return;
        const [, ...indici] = motore.compagni(o, v + 1, b + 1, n + 1).split(' ').map(Number);
        const posti = mis.accordi.map((q, j) => j).filter((j) => indici.includes(mis.accordi[j].indice) && !mis.accordi[j].pausa && !mis.accordi[j].grazia);
        posti.forEach((j) => fatte.add(j));
        if (posti.length < 2 || posti.some((j) => tutte(mis.accordi[j]) !== tutte(a))) return;
        const gruppo = posti.map((j) => ({ p: mie[j] && motore.posizioni(o, mie[j], mie[j]).accordi.find((q) => q.id === mie[j]), code: figura(mis.accordi[j].durata).code }));
        const casa = r[v]?.[b]?.[1];
        if (casa && gruppo.every((q) => q.p?.gambo === gruppo[0].p?.gambo && q.p?.gambo && q.code)) {
          const sp = (casa[1] - casa[0]) / 4, f = travatura(c, gruppo, sp, resti); if (!f) return;
          dopo.push(f.disegna); battute.add(b);
          posti.forEach((j, i) => { const q = gruppo[i].p; spostati.push({ p: q, sp, b, durata: mis.accordi[j].durata[0] / mis.accordi[j].durata[1], punta: f.punta(q.x), sposta: (d) => { q.x += d; } }); });
        }
      });
      mis.accordi.forEach((a, n) => {
      if (a.pausa) return; const id = mie[n];
      const spostate = a.note.map((q, k) => [k, Number((q.slot.get(mio) ?? [])[0]) || 0]).filter(([, d]) => d); if (!spostate.length || !id) return;
      const p = motore.posizioni(o, id, id).accordi.find((q) => q.id === id), casa = r[v]?.[b]?.[1]; if (!p || !casa) return;
      const sp = (casa[1] - casa[0]) / 4;
      // Con tutte le note sull'altro rigo, bach allunga ancora il gambo verso il rigo di casa: si riporta alla misura
      // normale (3 spazi e mezzo, o fino alla riga di mezzo del rigo d'arrivo). Solo semiminime e minime senza grazia:
      // le altre hanno codetta o travatura sulla punta.
      const arrivo = r[vicina(v + 1, spostate[0][1] > 0 ? -1 : 1) - 1]?.[b]?.[1];
      if (arrivo && p.gambo && !a.grazia && a.durata[0] * 4 >= a.durata[1] && a.durata[0] < a.durata[1] && spostate.length === a.note.length && spostate.every(([, d]) => d * spostate[0][1] > 0)) {
        const ys = p.note.map((n) => n[1]), mezzo = (arrivo[0] + arrivo[1]) / 2;
        const punta = p.gambo > 0 ? Math.min(Math.min(...ys) - 3.5 * sp, mezzo) : Math.max(Math.max(...ys) + 3.5 * sp, mezzo);
        const lunga = (punta - p.punta) * p.gambo;                                              // quanto avanza
        if (lunga > 2) {
          taglia(c, p.x, Math.min(punta, p.punta) - (p.gambo > 0 ? 2 : 0), lunga + 2);
          resti.push([p.x, Math.min(punta, p.punta), Math.max(punta, p.punta)]);
        }
      }
      // Anche le note senza travatura si affiancano; non quelle con la codetta, che si perderebbe.
      const durata = a.durata[0] / a.durata[1];
      if (!a.grazia && durata >= .25 && spostate.length === a.note.length && !spostati.some((q) => q.p.id === id)) {
        const su = resti.find(([x]) => x === p.x); battute.add(b);
        spostati.push({ p, sp, b, durata, punta: su ? (p.gambo > 0 ? su[2] : su[1]) : p.punta, sposta: () => {} });
      }
      for (const [k, d] of spostate) {
        const altro = r[vicina(v + 1, d > 0 ? -1 : 1) - 1]?.[b]?.[1], nota = p.note[k]; if (!altro || !nota) continue;
        const [x, y, largo] = nota, w = largo || sp * 1.2, giu = altro[0] > casa[0];
        // Le righe che bach tira fuori dal nostro rigo fino alla nota si tolgono.
        for (let q = giu ? casa[1] + sp : casa[0] - sp; giu ? q < y + .3 * sp : q > y - .3 * sp; q += giu ? sp : -sp) {
          // Solo ai lati delle teste: passando sopra una testa se ne porterebbe via un pezzo.
          let tratti = [[x - w / 2 - sp, x + w / 2 + sp]];
          for (const [nx, ny, nw] of p.note) if (Math.abs(q - ny) < .4 * sp) {   // a mezzo spazio la riga sfiora solo il bordo: si toglie
            const a = nx - (nw || w) / 2, z = nx + (nw || w) / 2;
            tratti = tratti.flatMap(([da, fino]) => [[da, Math.min(fino, a)], [Math.max(da, z), fino]]).filter(([da, fino]) => fino - da > .4);
          }
          if (q > altro[0] - sp / 2 && q < altro[1] + sp / 2) { sfila(c, x - 2 * sp, x + 2 * sp, q, sp, x - w / 2 - 2.6 * sp); continue; }
          for (const [da, fino] of tratti) cancella(c, da, q, fino - da);
          // Riga che sfiora il bordo di una testa: lì si copia solo dalla parte lontana, o ne uscirebbe un baffo nero.
          for (const [nx, ny, nw] of p.note) if (Math.abs(q - ny) >= .4 * sp && Math.abs(q - ny) < .65 * sp) cancella(c, nx - (nw || w) / 2, q, nw || w, Math.sign(q - ny));
          // La riga copiata si porta dietro un punto del gambo appena accorciato: si toglie anche quello.
          if (resti.some(([gx, da, fino]) => gx === p.x && q > da && q < fino)) { c.fillStyle = fondo(); c.fillRect(p.x - 2, q - Math.min(2.4, .6 * sp), 4, 2 * Math.min(2.4, .6 * sp)); }
        }
        // Togliendo le righe che sfiorano una testa se ne schiaccia il bordo: la testa si rimette com'era.
        for (const [nx, ny] of p.note) {
          const { tela } = base.riquadro, k = c.getTransform().a;
          const rossa = spostate.some(([j]) => p.note[j]?.[0] === nx && p.note[j]?.[1] === ny), g = rossa ? 1.14 : 1;   // il rosso copre anche l'orlo
          c.save(); c.beginPath(); c.ellipse(nx, ny, .62 * g * sp, .48 * g * sp, -.35, 0, 2 * Math.PI); c.clip(); c.drawImage(tela, 0, 0, tela.width / k, tela.height / k);
          // Le note spostate di rigo si vedono in rosso (solo sullo schermo: musica ed esportazione non cambiano).
          if (rossa) { c.globalCompositeOperation = 'lighten'; c.fillStyle = ROSSO; c.fillRect(nx - sp, ny - sp, 2 * sp, 2 * sp); }
          c.restore();
        }
        // I tagli del rigo d'arrivo, che bach non conosce.
        const [da, a1] = [x - w / 2 - .4 * sp, x + w / 2 + .4 * sp]; c.fillStyle = '#000';
        for (let q = altro[0] - sp; q >= y - .3 * sp; q -= sp) c.fillRect(da, q - .5, a1 - da, 1);
        for (let q = altro[1] + sp; q <= y + .3 * sp; q += sp) c.fillRect(da, q - .5, a1 - da, 1);
      }
      });
    }); });
    // Le collisioni si guardano alla fine, con teste e gambi al loro posto; le travature nuove si disegnano dopo.
    if (spostati.length) {
      const fermi = [], righi = r.map((voce, v) => voce?.[spostati[0].b]?.[1]).filter(Boolean);
      musica.forEach((voce, v) => { let i = 0; const suoi = perVoce.get(v + 1) ?? []; voce.forEach((mis, b) => mis.accordi.forEach((a) => {
        if (a.pausa) return; const id = suoi[i++]?.id;
        if (!id || a.grazia || !battute.has(b) || a.note.some((q) => Number((q.slot.get(mio) ?? [])[0]) || 0)) return;
        const q = motore.posizioni(o, id, id).accordi.find((z) => z.id === id); if (q) fermi.push({ p: q, durata: a.durata[0] / a.durata[1] });
      })); });
      affianca(c, spostati, fermi, righi);
    }
    dopo.forEach((f) => f());
  }
  if (base.riquadro) via.push(base.riquadro.livello.aggiungi({ disegna(c) { if (!gia) disegna(c); gia = false; } }));
  const b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;gap:2px;align-items:center';
    gruppo.append(pulsante('Staff ↑', 'Show the selected notes on the staff above (again to bring them back)', () => comando(-1)), pulsante('Staff ↓', 'Show the selected notes on the staff below (again to bring them back)', () => comando(1)));
    b.append(gruppo); via.push(() => gruppo.remove());
  }
  rimetti();
  return () => { via.forEach((f) => f()); delete base.altroRigo; };
}
