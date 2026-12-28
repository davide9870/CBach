// righi.js — i righi e i sistemi: aggiungere un rigo o un pianoforte, rinominare, raggruppare con parentesi e graffe.
// Come in Engrave di Dorico: si scelgono note sul primo e sull'ultimo rigo del gruppo e si preme il pulsante.
//
// I gruppi stanno in un solo marker di bach al primo istante, «staffgroup <tipo> <primo> <ultimo> …»: resta nel file e si
// annulla come il resto. bach non disegna le parentesi: le disegna la pagina.
//   base.righi.aggiungi(strumento)  .togli()  .rinomina(nome)  .raggruppa('bracket'|'brace'|'square')  .separa()  .gruppi()
import { leggi } from '../script/llll.js';
import { barraDi, pulsante } from './segni.js';

const MARCA = 'staffgroup';
// Nell'ordine d'orchestra di Dorico: [famiglia, nome, chiavi (una per voce: FG è il doppio rigo)].
export const STRUMENTI = [
  ['Woodwinds', 'Flute', ['G']], ['Woodwinds', 'Oboe', ['G']], ['Woodwinds', 'Clarinet', ['G']], ['Woodwinds', 'Bass Clarinet', ['G']], ['Woodwinds', 'Bassoon', ['F']],
  ['Brass', 'Horn', ['G']], ['Brass', 'Trumpet', ['G']], ['Brass', 'Trombone', ['F']], ['Brass', 'Tuba', ['F']],
  ['Percussion', 'Timpani', ['F']], ['Percussion', 'Vibraphone', ['G']], ['Percussion', 'Marimba', ['FG', 'FG']],
  ['Keyboards', 'Harp', ['FG', 'FG']], ['Keyboards', 'Piano', ['FG', 'FG']],
  ['Singers', 'Soprano', ['G']], ['Singers', 'Alto', ['G']], ['Singers', 'Tenor', ['G']], ['Singers', 'Bass', ['F']],
  ['Strings', 'Violin', ['G']], ['Strings', 'Viola', ['Alto']], ['Strings', 'Violoncello', ['F']], ['Strings', 'Double Bass', ['F']],
].map(([famiglia, nome, chiavi], ordine) => ({ famiglia, nome, chiavi, ordine }));
const FAMIGLIE = new Set(['Woodwinds', 'Brass', 'Singers', 'Strings']);
const strumentoDi = (nome) => STRUMENTI.find((x) => x.nome === String(nome ?? '').replace(/ \d+$/, ''));
export function gruppi(testo) {
  return [...String(testo).matchAll(/\bstaffgroup((?: (?:bracket|brace|square) \d+ \d+)+)/g)].flatMap((m) => [...m[1].matchAll(/(bracket|brace|square) (\d+) (\d+)/g)])
    .map((m) => ({ tipo: m[1], da: Number(m[2]), a: Number(m[3]) }));
}

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  const chiedi = (m) => (motore.chiedi(oggetto, m) ?? []).map(([, t]) => t).join(' ');
  const elenco = () => gruppi(chiedi('dump markers'));
  // Le voci di ogni rigo (numparts), e il rigo di una voce.
  function parti() {
    const n = (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0), quante = base.musica().length;
    while (n.reduce((a, b) => a + b, 0) < quante) n.push(1);
    let v = 1; return n.map((q) => { const p = { da: v, a: v + q - 1 }; v += q; return p; }).filter((p) => p.da <= quante);
  }
  // I righi delle note scelte o, in inserimento, quello del cursore.
  function scelti() {
    const p = parti(), voci = base.scelta().map((a) => a.voce); if (!voci.length && base.punto()) voci.push(base.punto().voce);
    return [...new Set(voci.map((v) => p.findIndex((r) => v >= r.da && v <= r.a) + 1).filter((k) => k > 0))].sort((a, b) => a - b);
  }
  const no = (t) => { base.avvisa(t); return false; };

  const nomi = () => String(motore.leggi(oggetto, 'voicenames') ?? '').match(/\[[^\[\]]*\]|"[^"]*"|\S+/g)?.map((n) => n.replace(/^\[ ?|^"| ?\]$|"$/g, '')) ?? [];
  const perBach = (n) => (!n ? '[ ]' : /\s/.test(n) ? `[${n}]` : n);
  const lista = (attributo, vuoto, quante) => { const ora = String(motore.leggi(oggetto, attributo) ?? '').match(/\[[^\[\]]*\]|"[^"]*"|\S+/g) ?? []; return Array.from({ length: quante }, (_, i) => ora[i] ?? vuoto); };
  // I righi come li vede la pagina: voci, nome e strumento (se il nome è uno di quelli dell'elenco).
  const stato = () => { const n = nomi(); return parti().map((p) => ({ ...p, nome: n[p.da - 1] ?? '', strumento: strumentoDi(n[p.da - 1]) })); };

  // Come in Dorico: lo strumento porta nome, chiave e numero di righi, va al suo posto nell'ordine d'orchestra,
  // due uguali si numerano e quelli della stessa famiglia vicini prendono la parentesi.
  function aggiungi(nome) {
    const nuovo = strumentoDi(nome); if (!nuovo) return no(`Unknown instrument: ${nome}`);
    const musica = base.musica(), corpo = leggi(chiedi('dump body')).slice(1).filter((q) => Array.isArray(q) && Array.isArray(q[0]?.[0]))[0];
    if (!musica.length || !corpo) return no('The score is empty');
    const testa = corpo.filter(Array.isArray), scrivi = (x) => (Array.isArray(x) ? `[ ${x.map(scrivi).join(' ')} ]` : String(x));
    const misure = musica[0].map(({ durata: [a, b] }, j) => `[ ${scrivi(testa[j][0])} [ -${a}/${b} ] ]`).join(' ');
    const prima = stato(), quante = musica.length, voci = nuovo.chiavi.length;
    // Un rigo solo, senza nome e senza note, è lo score appena aperto: lo strumento lo sostituisce.
    const vuoto = prima.length === 1 && !prima[0].nome && musica.every((v) => v.every((m) => m.accordi.every((a) => a.pausa)));
    let k = prima.findIndex((p) => p.strumento && p.strumento.ordine > nuovo.ordine); if (k < 0) k = prima.length;
    const v0 = k < prima.length ? prima[k].da - 1 : quante;
    const chiavi = lista('clefs', 'G', quante), voce = lista('voicenames', '[ ]', quante);
    chiavi.splice(v0, 0, ...nuovo.chiavi); voce.splice(v0, 0, ...nuovo.chiavi.map(() => '[ ]'));
    const righi = prima.map((p) => p.a - p.da + 1); righi.splice(k, 0, voci);
    const dopo = [...prima]; dopo.splice(k, 0, { strumento: nuovo });
    // Due strumenti uguali: «Flute 1», «Flute 2».
    const uguali = dopo.map((p, i) => [p, i]).filter(([p]) => p.strumento === nuovo);
    let v = 0; const inizi = righi.map((q) => { const x = v; v += q; return x; });
    uguali.forEach(([, i], n) => { voce[inizi[i]] = perBach(uguali.length > 1 ? `${nuovo.nome} ${n + 1}` : nuovo.nome); });
    // I gruppi: quelli di prima scalano; quelli di famiglia si rifanno.
    const famiglia = (l) => { const out = []; for (let i = 0; i < l.length; i++) { const f = l[i].strumento?.famiglia; if (!FAMIGLIE.has(f)) continue; let j = i; while (l[j + 1]?.strumento?.famiglia === f) j++; if (j > i) out.push({ tipo: 'bracket', da: i + 1, a: j + 1 }); i = j; } return out; };
    const vecchi = famiglia(prima).map(marca), scala = (q) => (q > k ? q + 1 : q);
    const restano = elenco().filter((g) => !vecchi.includes(marca(g))).map((g) => ({ tipo: g.tipo, da: scala(g.da), a: scala(g.a) }));
    const gruppiNuovi = [...restano, ...famiglia(dopo).filter((g) => !restano.some((x) => marca(x) === marca(g)))];
    const inserite = nuovo.chiavi.map((_, i) => `insertvoice ${v0 + i + 1} [ ${misure} ]`);
    const messaggi = vuoto
      ? [...inserite, 'deletevoice 1', `numparts ${voci}`, `clefs ${nuovo.chiavi.join(' ')}`, `voicenames ${[perBach(nuovo.nome), ...Array(voci - 1).fill('[ ]')].join(' ')}`]
      : [...inserite, `numparts ${righi.join(' ')}`, `clefs ${chiavi.join(' ')}`, `voicenames ${voce.join(' ')}`, ...marcatori(gruppiNuovi)];
    base.scegli([]);
    return base.azione(messaggi).ok;
  }
  // Toglie il rigo (lo strumento) delle note scelte.
  function togli() {
    const k = scelti(); if (!k.length) return no('Select a note or a rest on the staff to remove');
    const p = parti(), quante = base.musica().length, via2 = k.map((q) => p[q - 1]), tolte = new Set(via2.flatMap((r) => Array.from({ length: r.a - r.da + 1 }, (_, i) => r.da + i)));
    if (tolte.size >= quante) return no('The score needs at least one staff');
    const resta = (l) => l.filter((_, i) => !tolte.has(i + 1)), nuovoPosto = (q) => q - k.filter((x) => x < q).length;
    const gruppiNuovi = elenco().flatMap((g) => { const dentro = Array.from({ length: g.a - g.da + 1 }, (_, i) => g.da + i).filter((q) => !k.includes(q)); return dentro.length ? [{ tipo: g.tipo, da: nuovoPosto(dentro[0]), a: nuovoPosto(dentro.at(-1)) }] : []; });
    const messaggi = [...[...tolte].sort((a, b) => b - a).map((v) => `deletevoice ${v}`), `numparts ${p.filter((_, i) => !k.includes(i + 1)).map((r) => r.a - r.da + 1).join(' ')}`,
      `clefs ${resta(lista('clefs', 'G', quante)).join(' ')}`, `voicenames ${resta(lista('voicenames', '[ ]', quante)).join(' ')}`, ...marcatori(gruppiNuovi)];
    base.scegli([]);   // bach cade se si toglie una voce con note scelte
    return base.azione(['unsel all', ...messaggi]).ok;
  }
  function rinomina(nome) {
    const k = scelti(); if (!k.length) return no('Select a note or a rest on the staff to rename');
    return base.attributoRigo('voicenames', String(nome).trim() || '[ ]', [parti()[k[0] - 1].da]).ok;
  }
  const marca = (g) => `${g.tipo} ${g.da} ${g.a}`;
  const marcatori = (tutti) => [...(elenco().length ? [`deletemarker ${MARCA}`] : []), ...(tutti.length ? [`addmarker [1 0] [${MARCA} ${tutti.map(marca).join(' ')}]`] : [])];
  function cambia(tolti, aggiunti) {
    const messaggi = marcatori([...elenco().filter((g) => !tolti.includes(marca(g))), ...aggiunti]);
    if (motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0');
    const e = base.azione(messaggi); base.ridisegna(); return e.ok;
  }
  function raggruppa(tipo) {
    const k = scelti(); if (!k.length) return no('Select notes on the first and on the last staff of the group');
    const g = { tipo, da: k[0], a: k.at(-1) };
    return cambia(elenco().filter((x) => x.tipo === tipo && x.da <= g.a && x.a >= g.da).map(marca), [g]);
  }
  function separa() {
    const k = scelti(), via2 = elenco().filter((g) => k.some((q) => q >= g.da && q <= g.a));
    return via2.length ? cambia(via2.map(marca), []) : no('Select a note on a bracketed staff');
  }
  base.righi = { aggiungi, togli, rinomina, raggruppa, separa, gruppi: elenco };

  // ---- Disegno, a sinistra del rigo.
  const banco = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // Dove comincia il rigo: il primo tratto scuro lungo sulla sua riga più alta.
  function inizio(ctx, y) {
    const d = ctx.getTransform().a, largo = Math.round(Math.min(400, base.riquadro.tela.width / d) * d), righe = Math.max(3, Math.round(3 * d));
    banco.canvas.width = largo; banco.canvas.height = righe; banco.drawImage(base.riquadro.tela, 0, Math.round(y * d) - 1, largo, righe, 0, 0, largo, righe);
    const t = banco.getImageData(0, 0, largo, righe).data;
    let primo = Infinity;
    for (let r = 0; r < righe; r++) for (let x = 0, n = 0; x < largo; x++) {
      const k = (r * largo + x) * 4; n = t[k + 3] > 100 && t[k] + t[k + 1] + t[k + 2] < 500 ? n + 1 : 0;
      if (n > 40 * d) { primo = Math.min(primo, (x - n + 1) / d); break; }
    }
    return primo;
  }
  function disegna(ctx) {
    const lista = elenco(); if (!lista.length) return;
    const righe = leggi(chiedi('dumpmeasurepixelpos')).slice(1).filter((v) => Array.isArray(v?.[0])).map((v) => v[0][1].map(Number));
    const p = parti(); if (!righe.length) return;
    const sp = Math.min(...righe.map(([a, b]) => (b - a) / 4)), x = inizio(ctx, righe[0][0]); if (!Number.isFinite(x)) return;
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = '#000'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    for (const g of lista) {
      const y0 = righe[(p[g.da - 1]?.da ?? 0) - 1]?.[0], y1 = righe[(p[Math.min(g.a, p.length) - 1]?.a ?? 0) - 1]?.[1]; if (y0 === undefined || y1 === undefined) continue;
      if (g.tipo === 'bracket') {
        const l = .5 * sp, q = x - .9 * sp;
        ctx.fillRect(q, y0 - .1 * sp, l, y1 - y0 + .2 * sp);
        ctx.font = `${4 * sp}px Bravura`; ctx.fillText('\uE003', q, y0); ctx.fillText('\uE004', q, y1);
      } else if (g.tipo === 'brace') {
        // La graffa di Bravura è alta un quadrato: si allunga fino al gruppo senza ingrassare troppo.
        ctx.font = `${y1 - y0}px Bravura`; const w = ctx.measureText('\uE000').width, l = Math.min(w, 2 * sp);
        ctx.save(); ctx.translate(x - 1.6 * sp - l, y1); ctx.scale(l / (w || 1), 1); ctx.fillText('\uE000', 0, 0); ctx.restore();
      } else {
        // Sotto-parentesi: un filo a squadra, più in fuori.
        const q = x - 1.8 * sp; ctx.lineWidth = Math.max(1, .16 * sp); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(q, y0); ctx.lineTo(q, y1); ctx.lineTo(x, y1); ctx.stroke();
      }
    }
    ctx.restore();
  }
  via.push(base.aggiungiDisegno(disegna));
  if (elenco().length && motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0');

  // ---- Pulsanti
  const b = barraDi(base);
  if (b) {
    const gruppo = document.createElement('span'); gruppo.style.cssText = 'display:inline-flex;flex-wrap:wrap;gap:2px;align-items:center';
    const campo = document.createElement('input'); campo.type = 'text'; campo.placeholder = 'Staff name, then Enter'; campo.hidden = true; campo.style.cssText = 'height:22px;width:170px'; campo.setAttribute('aria-label', 'Staff name');
    let tenuti = [];
    const chiudi = () => { campo.hidden = true; base.riquadro.tela.focus({ preventScroll: true }); };
    campo.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') return chiudi();
      if (e.key !== 'Enter') return;
      if (tenuti.length) base.scegli(tenuti);
      rinomina(campo.value); chiudi();
    });
    const scelta = document.createElement('select'); scelta.setAttribute('aria-label', 'Add instrument'); scelta.title = 'Add an instrument, with its name, clef and staves'; scelta.style.height = '28px';
    scelta.append(new Option('Add instrument…', ''), ...[...new Set(STRUMENTI.map((x) => x.famiglia))].map((f) => { const g = document.createElement('optgroup'); g.label = f; g.append(...STRUMENTI.filter((x) => x.famiglia === f).map((x) => new Option(x.nome, x.nome))); return g; }));
    scelta.addEventListener('change', () => { const v = scelta.value; scelta.value = ''; if (v) { if (motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0'); aggiungi(v); base.ridisegna(); } base.riquadro.tela.focus({ preventScroll: true }); });
    gruppo.append(
      scelta,
      pulsante('Remove instrument', 'Remove the instrument of the selected note', togli),
      pulsante('Rename staff', 'Rename the staff of the selected note', () => { if (!scelti().length) return no('Select a note or a rest on the staff to rename'); tenuti = base.scelta(); campo.value = ''; campo.hidden = false; campo.focus(); }),
      campo,
      pulsante('Bracket', 'Bracket from the first to the last selected staff', () => raggruppa('bracket')),
      pulsante('Brace', 'Brace from the first to the last selected staff', () => raggruppa('brace')),
      pulsante('Sub-bracket', 'Sub-bracket from the first to the last selected staff', () => raggruppa('square')),
      pulsante('Remove bracket', 'Remove the brackets and braces of the selected staves', separa),
    );
    b.append(gruppo); via.push(() => gruppo.remove());
  }
  return () => { via.forEach((f) => f()); delete base.righi; };
}
