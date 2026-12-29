// metro.js — un cambio di metro uguale a quello di prima (4/4 su 4/4) si vede sullo score.
//
// Il dato è un marker di bach, «timesig-again», a inizio misura nella voce 1: lo mette e lo toglie
// scorrimento-calcolo.js (cambiaMetro, togliMetro) e segue la sua misura. bach scrive il metro solo dove cambia:
// qui la pagina lo disegna. Sullo score mostrato il marker si chiama «timesig-shown» e la prima nota della misura
// ha davanti uno spazio, come per chiavi e armature (mostrato.js); la musica vera non cambia.
// Dove il metro accanto è diverso lo scrive bach, e il marker non fa nulla.
//
//   base.metriRipetuti()          le misure che ne hanno uno, da 1
import { accordi, conSpazio, leggi, scrivi, senzaSpazio } from './mostrato.js';   // leggi: qui lo spazio fisso non divide, come in bach
import { proteggi } from '../condividi.js';
import { leggiFermo } from '../script/llll.js';

const VERO = 'timesig-again', FINTO = 'timesig-shown';
const SPAZIO = .555, INTORNO = 2.36, DOPO_PAUSA = 3.2;   // uno spazio fisso dello slot 21, e quanto ne assorbe bach, in spazi del rigo
const CIFRA = 1.75, PIU = 1.3, PRIMA = .6, DOPO = .9;    // larghezze delle cifre di Bravura e margini, in spazi del rigo
const PARI = 1e-9;
const elenco = (x) => [x].flat();
// Quanto è largo un metro: la riga più lunga fra sopra e sotto.
const larga = ([sopra, sotto]) => { const n = elenco(sopra); return Math.max(n.join('').length * CIFRA + (n.length - 1) * PIU, String(sotto).length * CIFRA); };
const posto = (metro) => PRIMA + larga(metro) + DOPO;

const marker = (l) => (l.find((e) => Array.isArray(e) && e[0] === 'markers') ?? []).slice(1).filter((m) => Array.isArray(m?.[0]));
const misureDi = (l) => l.slice(1).filter((v) => Array.isArray(v) && (Array.isArray(v[0]) || /^\d/.test(v[0] ?? '')) ).map((v) => v.filter(Array.isArray));
// Il metro da scrivere alla misura m, o null se lì lo scrive già bach.
function metroA(voci, m) { const v = voci.find((x) => x[m - 1]); if (!v || m < 2) return null; const a = v[m - 1][0]?.[0], b = v[m - 2][0]?.[0]; return JSON.stringify(a) === JSON.stringify(b) ? a : null; }

export function mostrata(testo) {
  if (!testo.includes(VERO)) return testo;
  const l = leggi(testo), voci = misureDi(l), tutti = [...accordi(l)];
  for (const k of marker(l)) if (k[1] === VERO) {
    k[1] = FINTO; const m = Number(k[0].at(-2)), metro = metroA(voci, m); if (!metro) continue;
    const note = tutti.filter((x) => x.m === m && x.note.length).map((x) => ({ x, t: x.t - (x.grazia ? 1e-6 : 0) })), t0 = Math.min(...note.map((y) => y.t)), prime = note.filter((y) => y.t < t0 + PARI); if (!prime.length) continue;
    const segno = prime.some((y) => y.x.note.some((n) => /^[A-Ga-g][#bxqd^v]/.test(n[0]) || (Number(n[0]) / 100) % 12 % 1 || [1, 3, 6, 8, 10].includes((Number(n[0]) / 100) % 12)));
    conSpazio(prime[0].x.note[0], Math.ceil((posto(metro) + INTORNO + (segno ? 1.3 : 0) + (t0 > PARI ? DOPO_PAUSA : 0)) / SPAZIO));
  }
  return scrivi(l);
}
export function vera(testo) {
  if (!testo.includes(FINTO)) return testo;
  const l = leggi(testo), quali = new Set();
  for (const k of marker(l)) if (k[1] === FINTO) { k[1] = VERO; quali.add(Number(k[0].at(-2))); }
  for (const x of accordi(l)) if (quali.has(x.m)) for (const n of x.note) senzaSpazio(n);
  return scrivi(l);
}

export function attacca(base) {
  const { motore, oggetto: o, riquadro } = base, via = [], chiedi = (m) => motore.chiedi(o, m)?.[0]?.[1] ?? '';
  let fermo = false, letti = null, lista = [];
  const testoMarker = () => chiedi('dump markers');
  function ripetuti() {
    const t = testoMarker(); if (t === letti) return lista;
    letti = t; lista = /\btimesig-(again|shown)\b/.test(t) ? [...new Set(marker(leggi(chiedi('dump header'))).filter((k) => k[1] === VERO || k[1] === FINTO).map((k) => Number(k[0].at(-2))))] : [];
    return lista;
  }
  const attivo = () => ripetuti().length > 0;
  via.push(base.traduci({ vera, mostrata }));
  base.metriRipetuti = () => ripetuti().slice();
  base.chiavi?.attivi?.push(attivo); base.chiavi?.xml?.push((t) => (attivo() ? conMetri(t, ripetuti()) : t));

  // Uno score appena arrivato, o rifatto da chi disegna chiavi e armature, ha il marker ma non lo spazio.
  let rotto = null;
  function rimetti() {
    const t = testoMarker(); if (!t.includes(VERO) || t === rotto || motore.occupato(o) || base.ascolto?.staSuonando?.(o)) return;
    rotto = t; motore.invia(o, 0, proteggi(mostrata(base.testo({ mostrato: true })))); motore.avanza(0); motore.invia(o, 0, 'droplastundo'); letti = null; rotto = null;
  }

  // ---- Disegno
  const colore = (n, altro) => { const v = (motore.leggi(o, n) ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  let foglio = null, disegnati = [];
  // Ciò che bach ha messo prima della prima nota (una pausa) si sposta a destra di «quanto», su un rigo pulito.
  function sposta(c, W, da, a, quanto, y, h) {
    const tela = riquadro.tela, d = tela.width / W, px = (n) => Math.round(n * d), w = px(a) - px(da), alto = Math.ceil(h * d), q = px(quanto); if (w < 1 || q < 1) return;
    foglio ??= document.createElement('canvas'); foglio.width = w; foglio.height = alto; foglio.getContext('2d').drawImage(tela, -px(da), (tela.su ?? 0) - px(y));
    c.save(); c.setTransform(1, 0, 0, 1, 0, -(tela.su ?? 0)); c.imageSmoothingEnabled = false; c.fillStyle = colore('bgcolor', '#fff'); c.fillRect(px(da), px(y), w + q, alto);
    c.drawImage(foglio, 0, 0, 1, alto, px(da), px(y), w + q, alto); c.drawImage(foglio, 0, 0, w, alto, px(da) + q, px(y), w, alto); c.restore();
  }
  function scriviMetro(c, [sopra, sotto], x, y, sp) {
    const righe = [elenco(sopra).join('+'), String(sotto)], centro = x + larga([sopra, sotto]) * sp / 2;
    c.font = `${sp * 4}px Bravura`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    righe.forEach((t, i) => c.fillText([...t].map((q) => String.fromCodePoint(q === '+' ? 0xE08C : 0xE080 + Number(q))).join(''), centro, y + (i * 2 + 1) * sp + 1));
  }
  function disegna(c, W) {
    disegnati = []; const l = ripetuti(); if (!l.length || motore.leggi(o, 'showtimesignatures') === '0') return;
    const misure = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1).map((v) => (Array.isArray(v) ? v : [])), sinistra = Number(leggi(chiedi('getdomainpixels'))[1]);
    const info = leggi(chiedi('dump measureinfo')).slice(0).filter(Array.isArray); let nx = null;
    for (const m of l) {
      const guida = info.find((v) => v[m - 1]), metro = guida && m > 1 && JSON.stringify(guida[m - 1][0]) === JSON.stringify(guida[m - 2][0]) ? guida[m - 1][0] : null; if (!metro) continue;
      const fatti = new Set();
      misure.forEach((v, i) => {
        const r = v[m - 1]; if (!r) return; const [x0, x1] = r[0].map(Number), [y0, y1] = r[1].map(Number), sp = (y1 - y0) / 4; if (x0 < sinistra + 1 || x0 > W || fatti.has(y0)) return; fatti.add(y0);
        const px = ((nx ??= leggiFermo(chiedi('dumpnotepixelpos')).slice(1))[i]?.[m - 1] ?? []).filter(Array.isArray), posti = nx.map((z) => (z?.[m - 1] ?? []).filter(Array.isArray));
        const quanto = posto(metro) * sp, note = posti.flat().filter((z) => z[2]?.length), prima = note.length ? Math.min(...note.map((z) => Number(z[0]))) : null, mie = px.filter((z) => !z[2]?.length && (prima === null || Number(z[0]) < prima - sp)).map((z) => Number(z[0]));
        // Una sola pausa in tutta la misura sta in mezzo: lì c'è già posto.
        if (mie.length && !(px.length === 1 && Number(px[0][0]) - 1.2 * sp > x0 + quanto)) {
          const fine = prima === null ? x1 - .3 * sp - quanto : prima - 1.6 * sp - quanto; sposta(c, W, x0 + .3 * sp, Math.max(fine, Math.min(x1 - .3 * sp - quanto, Math.max(...mie) + 1.2 * sp)), quanto, y0 - .4 * sp, y1 - y0 + .8 * sp);
        }
        c.save(); c.fillStyle = colore('timesigcolor', colore('mainstaffcolor', '#000')); 
        // Con un'armatura nuova nella stessa misura il metro viene dopo, contro la prima nota.
        const dopoArmatura = prima !== null && !mie.length && base.armature?.cambi?.().some((q) => q.misura === m && q.voce === i + 1);
        scriviMetro(c, metro, dopoArmatura ? prima - (DOPO + larga(metro) + 2) * sp : x0 + PRIMA * sp, y0, sp); c.restore();
        disegnati.push([i + 1, m, `${elenco(metro[0]).join('+')}/${metro[1]}`]);
      });
    }
  }
  base.metriRipetuti.disegnati = () => disegnati;

  let attesa = 0, visti = '';
  function dopo() {
    attesa = 0; if (fermo) return; if (motore.occupato(o)) { attesa = requestAnimationFrame(dopo); return; }
    const t = testoMarker(); if (t === visti) return;
    try { rimetti(); } catch (e) { base.avvisa(e.message); } visti = testoMarker(); riquadro.livello?.chiedi();
  }
  if (riquadro) {
    document.fonts.load('28px Bravura', '\uE084').then(() => riquadro.livello?.chiedi());
    via.push(riquadro.livello.aggiungi({ disegna }), motore.su('cambio', (x) => { if (x === o) attesa ||= requestAnimationFrame(dopo); }));
    dopo();
  }
  return () => { fermo = true; cancelAnimationFrame(attesa); via.forEach((f) => f?.()); delete base.metriRipetuti; };
}

// Nel MusicXML di bach il metro c'è solo dove cambia: qui si aggiunge dove è ripetuto.
export function conMetri(testo, misure) {
  return testo.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => {
    let m = 0, ultimo = null;
    return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => {
      m++; const suo = /<time[\s>][\s\S]*?<\/time>/.exec(M)?.[0]; if (suo) { ultimo = suo; return M; } if (!ultimo || !misure.includes(m)) return M;
      const testa = /^<measure[^>]*>\s*(?:<print[\s\S]*?(?:\/>|<\/print>)\s*)?<attributes>(?:\s*<divisions>[\s\S]*?<\/divisions>)?(?:\s*<key[\s>][\s\S]*?<\/key>)?/.exec(M);
      return testa ? testa[0] + ultimo + M.slice(testa[0].length) : M.replace(/^<measure[^>]*>/, (t) => `${t}<attributes>${ultimo}</attributes>`);
    });
  });
}
