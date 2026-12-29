// esporta-editor.js — ciò che l'editor disegna e bach non scrive nel MusicXML, per impaginare in Dorico:
//   il testo libero (scritte.js), «rit.», «Lento» (con la linea tratteggiata), la barretta delle acciaccature, le pause nascoste da «End Voice»,
//   gli strumenti a due righi e le note mostrate sull'altro rigo (i due righi diventano una parte sola con <staff>).
// Si applica per ultimo, sul file già corretto da chiavi, ottave, glissandi, tremoli e il resto.
import { raz, leggiMusica } from './base.js';
import { gruppi, secondi } from './righi.js';
import { testiDiTempo } from './tempi.js';
import { NOME, dalloSlot, slotDa } from './scritte.js';
import { simboliXml, numeri, conTeste } from './simboli.js';
import { vociSopra } from './segni-dinamici.js';

const figli = (e, nome) => [...e.children].filter((x) => x.tagName === nome);
const figlio = (e, nome) => figli(e, nome)[0] ?? null;
function crea(doc, nome, testo, attributi = {}) {
  const e = doc.createElement(nome); if (testo != null) e.textContent = String(testo);
  for (const [k, v] of Object.entries(attributi)) e.setAttribute(k, v);
  return e;
}
const prima = (e, nuovo, dopo) => e.insertBefore(nuovo, [...e.children].find((x) => dopo.includes(x.tagName)) ?? null);
const mcd = (a, b) => (b ? mcd(b, a % b) : a);

// Le voci di una misura: gli elementi fra un <backup> e l'altro.
const segmenti = (misura) => [...misura.children].reduce((l, x) => { if (x.tagName === 'backup') l.push([]); else l.at(-1).push(x); return l; }, [[]]);
// Gli accordi (e le pause) di un segmento, ognuno un elenco di <note>.
const accordiXml = (s) => s.filter((x) => x.tagName === 'note').reduce((l, n) => { if (figlio(n, 'chord') && l.length) l.at(-1).push(n); else l.push([n]); return l; }, []);

// Le parti del file con le voci di ciascuna: voce = { parte, k (posto nella parte), v (voce di bach, da 0) }.
function struttura(doc, righi) {
  const parti = figli(doc.documentElement, 'part'); let v = 0;
  return parti.map((parte, i) => ({ parte, voci: Array.from({ length: righi[i] || 1 }, (_, k) => ({ k, v: v++ })), misure: figli(parte, 'measure') }));
}

function acciaccature(doc) {
  for (const parte of figli(doc.documentElement, 'part')) for (const m of figli(parte, 'measure')) for (const s of segmenti(m)) {
    let dentro = false;
    for (const a of accordiXml(s)) {
      const g = figlio(a[0], 'grace');
      if (g && !dentro) for (const n of a) figlio(n, 'grace')?.setAttribute('slash', 'yes');
      dentro = !!g;
    }
  }
}

// Le note senza testa (slot 23 «none»), come quelle di mezzo di un glissando.
function senzaTesta(doc, str, musica) {
  for (const p of str) for (const voce of p.voci) (musica[voce.v] ?? []).forEach((m, j) => {
    const s = p.misure[j] && segmenti(p.misure[j])[voce.k]; if (!s) return;
    const scritte = accordiXml(s).filter((a) => !figlio(a[0], 'rest'));
    m.accordi.filter((a) => !a.pausa).forEach((a, i) => (scritte[i] ?? []).forEach((n, k) => {
      // «none», o la testa vuota che l'editor definisce per le acciaccature.
      const testa = String((a.note[k]?.slot.get(23) ?? [])[0]).replace(/^[`"]+|"+$/g, ''); if (testa !== 'none' && testa !== 'nascosta') return;
      // Dorico non legge «none»: la testa resta, con il colore del tutto trasparente (#AARRGGBB), che è la sua proprietà Color.
      figlio(n, 'notehead')?.remove(); prima(n, crea(doc, 'notehead', 'normal', { color: '#00000000' }), ['notehead-text', 'staff', 'beam', 'notations', 'lyric']);
    }));
  });
}

// Il tempo vale per tutto il brano: la cifra di metronomo si scrive una volta, non per ogni voce.
function unMetronomo(str) {
  str.forEach((p, i) => p.misure.forEach((m) => segmenti(m).forEach((s, k) => { if (i || k) for (const x of s) if (x.tagName === 'direction' && x.querySelector('metronome')) x.remove(); })));
}

function pauseNascoste(str, musica, chiusa, nascosta) {
  for (const p of str) for (const voce of p.voci) (musica[voce.v] ?? []).forEach((m, j) => {
    const s = p.misure[j] && segmenti(p.misure[j])[voce.k]; if (!s) return;
    const fine = voce.k ? m.accordi.findLastIndex(chiusa) : -1, vuota = voce.k > 0 && m.accordi.every((a) => a.pausa);
    const pause = m.accordi.map((a, i) => ({ a, i })).filter((x) => x.a.pausa), scritte = accordiXml(s).filter((a) => figlio(a[0], 'rest'));
    scritte.forEach((n, k) => { if (vuota || (pause.length === scritte.length && ((fine >= 0 && pause[k].i > fine) || nascosta(pause[k].a)))) n[0].setAttribute('print-object', 'no'); });
  });
}

// Le divisioni (per quarto) valide in ogni misura di una parte.
const divisioni = (misure) => { let d = 1; return misure.map((m) => { for (const a of figli(m, 'attributes')) d = Number(figlio(a, 'divisions')?.textContent) || d; return d; }); };

// «rit.», «Lento»: parole sopra la prima voce della prima parte, nel punto del marker; la linea è <dashes>.
function testi(doc, str, musica, marcatori) {
  const p = str[0]; if (!p) return; const div = divisioni(p.misure);
  const metti = (j, pos, ...tipi) => {
    const m = p.misure[j]; if (!m) return;
    const s = segmenti(m)[0], meta = (4 * div[j] * pos[0]) / pos[1]; let t = 0, dove = null;
    for (const a of accordiXml(s)) { if (t >= meta - 1e-6) { dove = a[0]; break; } t += Number(figlio(a[0], 'duration')?.textContent ?? 0); }
    // Se lì c'è già la cifra di metronomo le parole vanno nella stessa indicazione: separate, Dorico perde le parole.
    const note = accordiXml(s).map((a) => a[0]), dopo = (x) => note.filter((n) => x.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)[0] ?? null;
    const cifra = s.find((x) => x.tagName === 'direction' && x.querySelector('metronome') && dopo(x) === dove);
    if (cifra && tipi[0].tagName === 'words') {
      const dt = crea(doc, 'direction-type'); dt.append(tipi.shift()); cifra.insertBefore(dt, cifra.firstElementChild);
      if (!tipi.length) return;
    }
    const d = crea(doc, 'direction', null, { placement: 'above' });
    for (const x of tipi) { const dt = crea(doc, 'direction-type'); dt.append(x); d.append(dt); }
    m.insertBefore(d, dove ?? figlio(m, 'backup') ?? figlio(m, 'barline'));
  };
  let numero = 0;
  for (const t of marcatori) {
    const parole = crea(doc, 'words', t.testo, { 'font-weight': 'bold', 'font-style': 'italic' });
    if (!t.lunga) { metti(t.misura - 1, t.pos, parole); continue; }
    const n = (numero++ % 6) + 1;
    metti(t.misura - 1, t.pos, parole, crea(doc, 'dashes', null, { type: 'start', number: n }));
    // La fine: si avanza per le misure della prima voce.
    let j = t.misura - 1, [a, b] = [t.pos[0] * t.lunga[1] + t.lunga[0] * t.pos[1], t.pos[1] * t.lunga[1]];
    while (musica[0]?.[j + 1]) { const [c, d] = musica[0][j].durata; if (a * d <= c * b) break; [a, b] = [a * d - c * b, b * d]; j++; }
    metti(j, raz([a, b]), crea(doc, 'dashes', null, { type: 'stop', number: n }));
  }
}

// Il testo libero: <words> davanti alla sua nota o pausa. Un a capo resta un a capo.
function scritteLibere(doc, str, musica, n) {
  if (n) for (const p of str) for (const voce of p.voci) (musica[voce.v] ?? []).forEach((m, j) => {
    const s = p.misure[j] && segmenti(p.misure[j])[voce.k]; if (!s) return; const xml = accordiXml(s), visti = new Set();
    // bach può scrivere più pause per una sua: si conta il tempo, e per le acciaccature il posto fra le acciaccature.
    m.accordi.forEach((a, i) => {
      for (const t of (a.note.length ? a.note : [a]).flatMap((x) => dalloSlot(x.slot.get(n) ?? []))) {
        const k = JSON.stringify([i, t]); if (visti.has(k)) continue; visti.add(k);
        const meta = m.accordi.slice(0, i).filter((x) => !x.grazia).reduce((q, x) => q + x.durata[0] / x.durata[1], 0), div = divisioni(p.misure)[j] * 4; let q = 0, dove = null;
        const prima1 = m.accordi.slice(0, i).reverse(), grazie = a.grazia ? prima1.findIndex((x) => !x.grazia) : 0, salta = grazie < 0 ? prima1.length : grazie; let g = 0;
        for (const x of xml) { const mia = !!figlio(x[0], 'grace'); if (q >= meta * div - 1e-6 && mia === !!a.grazia && (!mia || g++ === salta)) { dove = x[0]; break; } q += Number(figlio(x[0], 'duration')?.textContent ?? 0); }
        if (!dove) continue;
        const d = crea(doc, 'direction', null, { placement: t.sotto ? 'below' : 'above' }), dt = crea(doc, 'direction-type');
        dt.append(crea(doc, 'words', t.righe.join('\n'), { 'font-style': t.corsivo ? 'italic' : 'normal', 'font-weight': t.grassetto ? 'bold' : 'normal' })); d.append(dt); dove.before(d);
      }
    });
  });
}

// Unisce due parti (violino sopra, basso sotto) in una parte di pianoforte; «salto(v, j, i, k)» dice dove va la nota.
function unisci(doc, sopra, sotto, salto) {
  const div = [divisioni(sopra.misure), divisioni(sotto.misure)];
  sopra.misure.forEach((m1, j) => {
    const m2 = sotto.misure[j]; if (!m2) return;
    const comune = (div[0][j] * div[1][j]) / mcd(div[0][j], div[1][j]);
    const attributi = [m1, m2].map((m) => (m.firstElementChild?.tagName === 'attributes' ? m.firstElementChild : null));
    const uniti = crea(doc, 'attributes'); uniti.append(crea(doc, 'divisions', comune));
    for (const nome of ['key', 'time']) { const x = attributi[0] && figlio(attributi[0], nome); if (x) uniti.append(x); }
    if (j === 0) uniti.append(crea(doc, 'staves', 2));
    attributi.forEach((a, staff) => { for (const c of a ? figli(a, 'clef') : []) { c.setAttribute('number', staff + 1); uniti.append(c); } });
    attributi.forEach((a) => a?.remove());
    let lungo = 0;
    [[sopra, m1, 0], [sotto, m2, 1]].forEach(([p, m, staff]) => {
      const scala = comune / div[staff][j];
      for (const x of m.querySelectorAll('duration, offset')) x.textContent = String(Number(x.textContent) * scala);
      segmenti(m).forEach((s, k) => {
        const voce = p.voci[k], numVoce = staff * 4 + k + 1;
        for (const x of s) {
          if (x.tagName === 'attributes') { for (const c of figli(x, 'clef')) c.setAttribute('number', staff + 1); const d = figlio(x, 'divisions'); if (d) d.textContent = String(comune); }
          if (x.tagName === 'direction') { figlio(x, 'staff')?.remove(); x.append(crea(doc, 'staff', staff + 1)); }
          if (staff) for (const y of x.querySelectorAll('wedge, slur, glissando, dashes, octave-shift')) if (y.tagName !== 'octave-shift') y.setAttribute('number', ((Number(y.getAttribute('number') ?? 1) + 2) % 6) + 1);
        }
        let i = -1;
        for (const a of accordiXml(s)) {
          const pausa = !!figlio(a[0], 'rest'); if (!pausa) i++;
          a.forEach((n, q) => {
            const va = pausa || !voce ? 0 : salto(voce.v, j, i, q);   // +1 sul rigo di sopra, -1 su quello di sotto
            figlio(n, 'voice')?.remove(); figlio(n, 'staff')?.remove();
            prima(n, crea(doc, 'voice', numVoce), ['type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'beam', 'notations', 'lyric']);
            prima(n, crea(doc, 'staff', Math.min(2, Math.max(1, staff + 1 - va))), ['beam', 'notations', 'lyric']);
          });
        }
      });
      if (!staff) lungo = segmenti(m).at(-1).filter((x) => x.tagName === 'note' && !figlio(x, 'chord')).reduce((t, n) => t + Number(figlio(n, 'duration')?.textContent ?? 0), 0);
    });
    m1.insertBefore(uniti, m1.firstElementChild);
    const stanghetta = figlio(m1, 'barline'), indietro = crea(doc, 'backup'); indietro.append(crea(doc, 'duration', lungo));
    m1.insertBefore(indietro, stanghetta);
    for (const x of [...m2.children]) if (x.tagName !== 'barline') m1.insertBefore(x, stanghetta);
  });
  const id = sotto.parte.getAttribute('id'), elenco = figlio(doc.documentElement, 'part-list');
  elenco?.querySelector(`score-part[id="${id}"]`)?.remove();
  const nome = elenco?.querySelector(`score-part[id="${sopra.parte.getAttribute('id')}"] part-name`); if (nome && !nome.textContent.trim()) nome.textContent = 'Piano';
  sotto.parte.remove();
}

export function completaXml(base, testo) {
  const { motore, oggetto } = base;
  const doc = new DOMParser().parseFromString(testo, 'application/xml'); if (doc.querySelector('parsererror')) return testo;
  const righi = (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((n) => n > 0);
  const musica = leggiMusica((motore.chiedi(oggetto, 'dump body') ?? []).map(([, t]) => t).join(' '));
  const str = struttura(doc, righi);
  // Parentesi e graffe fra i righi (righi.js).
  const tutti = gruppi((motore.chiedi(oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' '));
  const nomi = String(motore.leggi(oggetto, 'voicenames') ?? '').match(/\[[^\[\]]*\]|"[^"]*"|\S+/g) ?? [];
  const due = secondi(tutti, (q) => nomi[str[q - 1]?.voci[0].v]?.replace(/[\[\]" ]/g, ''));
  tutti.forEach((g, i) => {
    if (g.a === g.da + 1 && due.has(g.a)) return;   // lo strumento a due righi è una parte sola
    const elenco = figlio(doc.documentElement, 'part-list'), voce = (p) => elenco?.querySelector(`score-part[id="${p?.parte.getAttribute('id')}"]`);
    const da = voce(str[g.da - 1]), a = voce(str[Math.min(g.a, str.length) - 1]); if (!da || !a) return;
    const nuovo = (type, ...figli) => { const e = doc.createElement('part-group'); e.setAttribute('type', type); e.setAttribute('number', String(i + 1)); for (const [n, t] of figli) { const f = doc.createElement(n); f.textContent = t; e.append(f); } return e; };
    da.before(nuovo('start', ['group-symbol', g.tipo], ['group-barline', 'yes'])); a.after(nuovo('stop'));
  });
  // bach chiama ogni strumento «Grand Piano»: Dorico lo sceglie da quel nome, quindi si usa quello del rigo.
  for (const q of doc.querySelectorAll('score-part')) {
    const nome = q.querySelector('part-name')?.textContent.trim().replace(/ \d+$/, ''), strumento = q.querySelector('instrument-name');
    if (nome && strumento) strumento.textContent = nome;
  }
  corone(doc);
  acciaccature(doc);
  senzaTesta(doc, str, musica);
  unMetronomo(str);
  // Le dinamiche disegnate sopra il rigo lo dicono anche nel file.
  const alte = vociSopra(base);
  for (const p of str) for (const voce of p.voci) if (alte.has(voce.v + 1)) for (const m of p.misure) for (const x of segmenti(m)[voce.k] ?? []) if (x.tagName === 'direction' && x.querySelector('dynamics, wedge')) x.setAttribute('placement', 'above');
  const fine = base.finevoce?.slot?.() ?? 0;
  pauseNascoste(str, musica, (a) => !!fine && !a.pausa && a.note.some((n) => Number((n.slot.get(fine) ?? [])[0]) === 1), (a) => !!fine && Number((a.slot.get(fine) ?? [])[0]) === 2);
  testi(doc, str, musica, testiDiTempo((motore.chiedi(oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ')));
  scritteLibere(doc, str, musica, slotDa(motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '').mio);
  simboliXml(doc, str, musica, motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '', { segmenti, accordiXml, figlio, crea, prima });
  // Le note sull'altro rigo: per parte, quelle senza pause nell'ordine di bach.
  const sposta = base.altroRigo?.slot?.() ?? 0;
  if (sposta || due.size) {
    const conNote = musica.map((voce) => voce.map((m) => m.accordi.filter((a) => !a.pausa)));
    const salto = (v, j, i, k) => !sposta ? 0 : Math.sign(Number((conNote[v]?.[j]?.[i]?.note[k]?.slot.get(sposta) ?? [])[0]) || 0);
    const verso = (p) => p.voci.flatMap((x) => (conNote[x.v] ?? []).flat().flatMap((a) => a.note.map((n) => Math.sign(Number((n.slot.get(sposta) ?? [])[0]) || 0))));
    for (let i = 0; i + 1 < str.length; i++) {
      // i è da 0, «due» conta da 1: due.has(i + 2) vuol dire che il rigo dopo è il secondo dello stesso strumento.
      const stesso = due.has(i + 2), vicini = !due.has(i + 1) && !due.has(i + 3) && (verso(str[i]).includes(-1) || verso(str[i + 1]).includes(1));
      if (stesso || vicini) { unisci(doc, str[i], str[i + 1], salto); i++; }
    }
  }
  const out = new XMLSerializer().serializeToString(doc);
  return out.startsWith('<?xml') ? out : `<?xml version="1.0" encoding="utf-8"?>\n${out}`;
}

// bach scrive le corone dell'editor come articolazioni col nostro nome: in MusicXML sono «fermata».
function corone(doc) {
  for (const n of doc.querySelectorAll('articulations > laissez-vibrer')) { const l = n.parentElement, t = doc.createElement('tied'); t.setAttribute('type', 'let-ring'); l.parentElement.insertBefore(t, l.parentElement.firstElementChild); n.remove(); if (!l.childElementCount) l.remove(); }
  for (const n of doc.querySelectorAll('articulations > fermata-normal, articulations > fermata-angled, articulations > fermata-square')) {
    const lista = n.parentElement, f = doc.createElement('fermata'); f.setAttribute('type', 'upright'); f.textContent = n.tagName.slice(8);
    lista.before(f); n.remove(); if (!lista.childElementCount) lista.remove();
  }
}

// Vero se c'è qualcosa da aggiungere: serve a chi sceglie quale file scrivere.
export function daCompletare(base) {
  const marker = (base.motore.chiedi(base.oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ');
  return !!(vociSopra(base).size || conTeste(base.musica()) || Object.values(numeri(base.motore.chiedi(base.oggetto, 'dump header')?.[0]?.[1] ?? '')).some(Boolean) || (base.motore.chiedi(base.oggetto, 'dump header')?.[0]?.[1] ?? '').includes(NOME) || base.altroRigo?.slot?.() || base.finevoce?.slot?.() || marker.includes('tempotext') || marker.includes('staffgroup') || (base.motore.chiedi(base.oggetto, 'dump body') ?? []).some(([, t]) => /\[ ?g |\bferm(up|short|long)\b|\blv\b/.test(t)));
}
