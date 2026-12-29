// righi.js — i righi e i sistemi: aggiungere un rigo o un pianoforte, rinominare, raggruppare con parentesi e graffe.
// Come in Engrave di Dorico: si scelgono note sul primo e sull'ultimo rigo del gruppo e si preme il pulsante.
//
// I gruppi stanno in un solo marker di bach al primo istante, «staffgroup <tipo> <primo> <ultimo> …»: resta nel file e si
// annulla come il resto. bach non disegna le parentesi: le disegna la pagina.
//   base.righi.aggiungi(strumento)  .togli()  .rinomina(nome)  .raggruppa('bracket'|'brace'|'square')  .separa()  .gruppi()
import { leggi, leggiFermo } from '../script/llll.js';
import { barraDi, pulsante } from './segni.js';

const MARCA = 'staffgroup';
const FRA_DUE = 36;      // fra i due righi di uno strumento, nell'unità di «voicespacing» (24 = un rigo)
// Nell'ordine d'orchestra di Dorico: [famiglia, nome, chiavi (una per rigo)]. Con due chiavi lo strumento ha due righi:
// due parti di bach unite da una graffa, ognuna con le sue pause e uno spazio vero fra loro.
export const STRUMENTI = [
  ['Woodwinds', 'Flute', ['G']], ['Woodwinds', 'Oboe', ['G']], ['Woodwinds', 'Clarinet', ['G']], ['Woodwinds', 'Bass Clarinet', ['G']], ['Woodwinds', 'Bassoon', ['F']],
  ['Brass', 'Horn', ['G']], ['Brass', 'Trumpet', ['G']], ['Brass', 'Trombone', ['F']], ['Brass', 'Tuba', ['F']],
  ['Percussion', 'Timpani', ['F']], ['Percussion', 'Vibraphone', ['G']], ['Percussion', 'Marimba', ['G', 'F']],
  ['Keyboards', 'Harp', ['G', 'F']], ['Keyboards', 'Piano', ['G', 'F']],
  ['Singers', 'Soprano', ['G']], ['Singers', 'Alto', ['G']], ['Singers', 'Tenor', ['G']], ['Singers', 'Bass', ['F']],
  ['Strings', 'Violin', ['G']], ['Strings', 'Viola', ['Alto']], ['Strings', 'Violoncello', ['F']], ['Strings', 'Double Bass', ['F']],
].map(([famiglia, nome, chiavi], ordine) => ({ famiglia, nome, chiavi, ordine }));
// Il rigo senza strumento: nessun nome, va in fondo.
STRUMENTI.push({ famiglia: 'Other', nome: 'Blank staff', chiavi: ['G'], ordine: Infinity, bianco: true });
const FAMIGLIE = new Set(['Woodwinds', 'Brass', 'Singers', 'Strings']);
const strumentoDi = (nome) => STRUMENTI.find((x) => x.nome === String(nome ?? '').replace(/ \d+$/, ''));
export function gruppi(testo) {
  return [...String(testo).matchAll(/\bstaffgroup((?: (?:bracket|brace|square) \d+ \d+)+)/g)].flatMap((m) => [...m[1].matchAll(/(bracket|brace|square) (\d+) (\d+)/g)])
    .map((m) => ({ tipo: m[1], da: Number(m[2]), a: Number(m[3]) }));
}

// I righi (da 1) che sono il secondo di uno strumento a due righi: graffa di due righi, il secondo senza nome.
export const secondi = (lista, nomeDelRigo) => new Set(lista.filter((g) => g.tipo === 'brace' && g.a === g.da + 1 && !nomeDelRigo(g.a)).map((g) => g.a));

export function attacca(base) {
  const { motore, oggetto } = base, via = [];
  const chiedi = (m) => (motore.chiedi(oggetto, m) ?? []).map(([, t]) => t).join(' ');
  const elenco = () => gruppi(chiedi('dump markers'));
  // Le voci di ogni rigo (numparts), e il rigo di una voce.
  // Nel disegno il numero delle voci si passa da fuori: base.musica() dà un avviso «cambio» e la pagina non si fermerebbe.
  function parti(quante = base.musica().length) {
    const n = (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((q) => q > 0);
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
  const stato = () => {
    const n = nomi(), p = parti(), due = secondi(elenco(), (q) => n[(p[q - 1]?.da ?? 0) - 1]);
    const out = p.map((x) => ({ ...x, nome: n[x.da - 1] ?? '', strumento: strumentoDi(n[x.da - 1]), secondo: false }));
    for (const q of due) if (out[q - 1]) Object.assign(out[q - 1], { strumento: out[q - 2].strumento, secondo: true });
    return out;
  };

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
    const vuoto = !nuovo.bianco && prima.length === 1 && !prima[0].nome && musica.every((v) => v.every((m) => m.accordi.every((a) => a.pausa)));
    let k = vuoto ? 0 : prima.findIndex((p) => p.strumento && p.strumento.ordine > nuovo.ordine); if (k < 0) k = prima.length;
    const v0 = k < prima.length ? prima[k].da - 1 : quante;
    const chiavi = lista('clefs', 'G', quante), voce = lista('voicenames', '[ ]', quante);
    chiavi.splice(v0, 0, ...nuovo.chiavi); voce.splice(v0, 0, ...nuovo.chiavi.map(() => '[ ]'));
    const righi = prima.map((p) => p.a - p.da + 1); righi.splice(k, 0, ...Array(voci).fill(1));
    const dopo = [...prima]; dopo.splice(k, 0, ...nuovo.chiavi.map((_, i) => ({ strumento: nuovo, secondo: i > 0 })));
    // Due strumenti uguali: «Flute 1», «Flute 2».
    const uguali = dopo.map((p, i) => [p, i]).filter(([p]) => p.strumento === nuovo && !p.secondo);
    let v = 0; const inizi = righi.map((q) => { const x = v; v += q; return x; });
    if (!nuovo.bianco) uguali.forEach(([, i], n) => { voce[inizi[i]] = perBach(uguali.length > 1 ? `${nuovo.nome} ${n + 1}` : nuovo.nome); });
    // I gruppi: quelli di prima scalano; quelli di famiglia si rifanno.
    const vecchi = famiglia(prima).map(marca), scala = (q) => (q > k ? q + voci : q);
    const restano = elenco().filter((g) => !vecchi.includes(marca(g))).map((g) => ({ tipo: g.tipo, da: scala(g.da), a: scala(g.a) }));
    const gruppiNuovi = [...restano, ...famiglia(dopo).filter((g) => !restano.some((x) => marca(x) === marca(g))), ...(voci > 1 ? [{ tipo: 'brace', da: k + 1, a: k + voci }] : [])];
    // Lo spazio fra i righi: «voicespacing» ha un posto sopra il primo, uno fra ogni coppia e uno sotto l'ultimo.
    const spazi = (motore.leggi(oggetto, 'voicespacing') ?? '').trim().split(/\s+/).map(Number);
    while (spazi.length < quante + 1) spazi.push(26);
    if (vuoto) spazi.splice(1, spazi.length - 2, ...Array(voci - 1).fill(FRA_DUE));
    else spazi.splice(v0 + 1, 0, ...Array(voci - 1).fill(FRA_DUE), v0 === quante ? 26 : spazi[v0 + 1] ?? 26);
    const inserite = nuovo.chiavi.map((_, i) => `insertvoice ${v0 + i + 1} [ ${misure} ]`);
    const messaggi = vuoto
      ? [...inserite, 'deletevoice 1', `numparts ${nuovo.chiavi.map(() => 1).join(' ')}`, `clefs ${nuovo.chiavi.join(' ')}`, `voicenames ${[perBach(nuovo.nome), ...Array(voci - 1).fill('[ ]')].join(' ')}`, `voicespacing ${spazi.join(' ')}`, ...marcatori(gruppiNuovi)]
      : [...inserite, `numparts ${righi.join(' ')}`, `clefs ${chiavi.join(' ')}`, `voicenames ${voce.join(' ')}`, `voicespacing ${spazi.join(' ')}`, ...marcatori(gruppiNuovi)];
    if (motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0');
    base.scegli([]);
    return base.azione(messaggi).ok;
  }
  const famiglia = (l) => { const out = []; for (let i = 0; i < l.length; i++) { const f = l[i].strumento?.famiglia; if (!FAMIGLIE.has(f)) continue; let j = i; while (l[j + 1]?.strumento?.famiglia === f) j++; if (j > i) out.push({ tipo: 'bracket', da: i + 1, a: j + 1 }); i = j; } return out; };
  // Gli strumenti dall'alto: ognuno con i suoi righi (indici delle parti, da 0).
  const strumenti = () => stato().reduce((l, p, i) => { if (p.secondo && l.length) l.at(-1).righi.push(i); else l.push({ nome: p.nome, righi: [i] }); return l; }, []);
  // Il testo di ogni voce, preso tale e quale da «dump body».
  function vociScritte() {
    const testo = chiedi('dump body'), out = []; let dentro = 0, da = 0, citato = false;
    for (let i = 0; i < testo.length; i++) {
      const c = testo[i];
      if (c === '"') citato = !citato; if (citato) continue;
      if (c === '[') { if (!dentro++) da = i; } else if (c === ']') { if (!--dentro) out.push(testo.slice(da, i + 1)); }
    }
    return out.filter((v) => /^\[\s*\[\s*\[/.test(v));   // le voci cominciano con la loro prima misura
  }
  // Sposta lo strumento k (da 0) di un posto, in su (-1) o in giù (+1), con note, nome, chiave e parentesi.
  function sposta(k, verso) {
    const blocchi = strumenti(), j = k + verso; if (!blocchi[k] || !blocchi[j]) return false;
    const prima = stato(), p = parti(), quante = base.musica().length, scritte = vociScritte();
    if (scritte.length !== quante) return no('Could not read the staves');
    const nuovi = [...blocchi]; [nuovi[k], nuovi[j]] = [nuovi[j], nuovi[k]];
    const ordine = nuovi.flatMap((b) => b.righi);                                   // posto nuovo -> parte vecchia
    const voci = ordine.flatMap((r) => Array.from({ length: p[r].a - p[r].da + 1 }, (_, i) => p[r].da - 1 + i));   // voci vecchie nel nuovo ordine
    const primaVoce = voci.findIndex((v, i) => v !== i), ultima = voci.findLastIndex((v, i) => v !== i);
    if (primaVoce < 0) return false;
    const messaggi = ['unsel all', ...voci.slice(primaVoce, ultima + 1).map((v, i) => `insertvoice ${primaVoce + 1 + i} ${scritte[v]}`)];
    for (let v = ultima + 1 + (ultima - primaVoce); v > ultima; v--) messaggi.push(`deletevoice ${v + 1}`);
    const riordina = (attributo, vuoto) => { const ora = lista(attributo, vuoto, quante); return `${attributo} ${voci.map((v) => ora[v]).join(' ')}`; };
    // Lo spazio dentro uno strumento lo segue; quello fra uno strumento e l'altro resta al suo posto.
    const spazi = (motore.leggi(oggetto, 'voicespacing') ?? '').trim().split(/\s+/).map(Number); while (spazi.length < quante + 1) spazi.push(26);
    const nuoviSpazi = [spazi[0]]; let v = 0, fatti = 0;
    for (const b of nuovi) {
      for (const r of b.righi) for (let q = p[r].da - 1; q < p[r].a; q++, fatti++) if (fatti) nuoviSpazi.push(q === p[b.righi[0]].da - 1 ? spazi[v] ?? 26 : spazi[q] ?? 26);
      v = fatti;
    }
    nuoviSpazi.push(spazi[quante] ?? 26);
    const dopo = ordine.map((r) => prima[r]), posto = (r) => ordine.indexOf(r) + 1;
    const vecchi = famiglia(prima).map(marca);
    const restano = elenco().filter((g) => !vecchi.includes(marca(g))).map((g) => { const x = Array.from({ length: g.a - g.da + 1 }, (_, i) => posto(g.da - 1 + i)).filter((q) => q > 0); return { tipo: g.tipo, da: Math.min(...x), a: Math.max(...x) }; });
    const gruppiNuovi = [...restano, ...famiglia(dopo).filter((g) => !restano.some((x) => marca(x) === marca(g)))];
    messaggi.push(`numparts ${ordine.map((r) => p[r].a - p[r].da + 1).join(' ')}`, riordina('clefs', 'G'), riordina('voicenames', '[ ]'), riordina('keys', 'CM'), `voicespacing ${nuoviSpazi.join(' ')}`, ...marcatori(gruppiNuovi));
    base.scegli([]);
    if (motore.leggi(oggetto, 'showmarkers') !== '0') motore.cambia(oggetto, 'showmarkers', '0');
    const e = base.azione(messaggi); base.ridisegna(); return e.ok;
  }

  // Toglie il rigo (lo strumento) delle note scelte.
  function togli() {
    const suoi = scelti(); if (!suoi.length) return no('Select a note or a rest on the staff to remove');
    // Uno strumento a due righi va via intero.
    const s = stato(), k = [...new Set(suoi.flatMap((q) => (s[q - 1]?.secondo ? [q - 1, q] : s[q]?.secondo ? [q, q + 1] : [q])))].sort((a, b) => a - b);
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
    const q = stato()[k[0] - 1].secondo ? k[0] - 1 : k[0];
    return base.attributoRigo('voicenames', String(nome).trim() || '[ ]', [parti()[q - 1].da]).ok;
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
  base.righi = { aggiungi, togli, rinomina, raggruppa, separa, sposta, strumenti, gruppi: elenco };

  // ---- Disegno, a sinistra del rigo.
  const banco = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // Dove comincia il rigo: il primo tratto scuro lungo sulla sua riga più alta.
  // Leggere i pixel del disegno di bach è lento: si fa una volta e si tiene finché non cambiano grandezza, nomi o chiavi
  // (lo scorrimento non sposta l'inizio dei righi).
  let letto = { chiave: '', x: Infinity };
  const dentro = (ctx, y) => { const t = ctx.getTransform(), q = y * t.a + t.f; return q > 2 && q < ctx.canvas.height - 2; };   // la tela può essere una fascia
  function inizio(ctx, y) {
    const chiave = [Math.round(y), base.riquadro.tela.width, ...['zoom', 'vzoom', 'voicenames', 'clefs', 'inset'].map((k) => motore.leggi(oggetto, k))].join('|');
    if (letto.chiave === chiave && Number.isFinite(letto.x)) return letto.x;
    const d = ctx.getTransform().a, largo = Math.round(Math.min(400, base.riquadro.tela.width / d) * d), righe = Math.max(3, Math.round(3 * d));
    banco.canvas.width = largo; banco.canvas.height = righe; banco.drawImage(base.riquadro.tela, 0, Math.round(y * d) - 1 - (base.riquadro.tela.su ?? 0), largo, righe, 0, 0, largo, righe);
    const t = banco.getImageData(0, 0, largo, righe).data;
    let primo = Infinity;
    for (let r = 0; r < righe; r++) for (let x = 0, n = 0; x < largo; x++) {
      const k = (r * largo + x) * 4; n = t[k + 3] > 100 && t[k] + t[k + 1] + t[k + 2] < 500 ? n + 1 : 0;
      if (n > 40 * d) { primo = Math.min(primo, (x - n + 1) / d); break; }
    }
    letto = { chiave, x: primo };
    return primo;
  }
  // Come in Dorico le stanghette uniscono i righi di un gruppo (parentesi o graffa) e si spezzano fra un gruppo e l'altro.
  let spezzate = '';
  function stanghette(righe, p, lista) {
    const unici = [];                       // i righi disegnati, dall'alto, con le voci che ci stanno
    righe.forEach(([y0, y1], v) => { const u = unici.at(-1); if (u && Math.abs(u.y0 - y0) < 1) u.voci.push(v + 1); else unici.push({ y0, y1, voci: [v + 1] }); });
    const rigoDi = (voce) => p.findIndex((r) => voce >= r.da && voce <= r.a) + 1;
    const uniti = (a, b) => lista.some((g) => g.tipo !== 'square' && g.da <= rigoDi(a) && g.a >= rigoDi(b));
    const tratti = [];
    unici.forEach((u, i) => { if (i && uniti(unici[i - 1].voci.at(-1), u.voci[0])) tratti.at(-1)[1] = u.y1; else tratti.push([u.y0, u.y1]); });
    const nuovo = tratti.length > 1 ? { da: unici[0].y0, a: unici.at(-1).y1, tratti } : null, testo = JSON.stringify(nuovo);
    if (testo === spezzate) return;
    spezzate = testo; motore.schermo.stanghette = nuovo;
    motore.invia(base.oggetto, 0, 'refresh'); base.riquadro.chiedi();   // senza «refresh» bach rimette il livello già disegnato, con le stanghette di prima
  }
  // bach scrive il nome accanto al primo rigo: con due righi va a metà della graffa, come in Dorico.
  let spostati = '';
  function centraNomi(righe, p, lista, x) {
    const n = nomi(), nuovo = Number.isFinite(x) ? [...secondi(lista, (q) => n[(p[q - 1]?.da ?? 0) - 1])].flatMap((q) => {
      const su = righe[(p[q - 2]?.da ?? 0) - 1], giu = righe[(p[q - 1]?.da ?? 0) - 1], testo = n[(p[q - 2]?.da ?? 0) - 1]; if (!su || !giu || !testo) return [];
      const sp = (su[1] - su[0]) / 4; return [{ testo, x, y0: su[0] - 2 * sp, y1: su[1] + 2 * sp, dx: -.6 * sp, dy: (giu[0] - su[0]) / 2 }];
    }) : [], testo = JSON.stringify(nuovo);
    if (testo === spostati) return;
    spostati = testo; motore.schermo.nomi = nuovo.length ? nuovo : null; base.riquadro.chiedi();
  }
  function disegna(ctx) {
    const lista = elenco();
    const righe = leggiFermo(chiedi('dumpmeasurepixelpos')).slice(1).filter((v) => Array.isArray(v?.[0])).map((v) => v[0][1].map(Number));
    if (!righe.length) return;
    const p = parti(righe.length);
    stanghette(righe, p, lista);
    if (righe.length < 2 && !lista.length) return;
    const sp = Math.min(...righe.map(([a, b]) => (b - a) / 4)), x = inizio(ctx, (righe.find(([y]) => dentro(ctx, y)) ?? righe[0])[0]); centraNomi(righe, p, lista, x); if (!Number.isFinite(x)) return;
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = '#000'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    // La linea d'inizio sistema unisce tutti i righi.
    if (righe.at(-1)[1] - righe[0][0] > 5 * sp) { ctx.lineWidth = Math.max(1, .14 * sp); ctx.beginPath(); ctx.moveTo(x, righe[0][0]); ctx.lineTo(x, righe.at(-1)[1]); ctx.stroke(); }
    for (const g of lista) {
      const y0 = righe[(p[g.da - 1]?.da ?? 0) - 1]?.[0], y1 = righe[(p[Math.min(g.a, p.length) - 1]?.a ?? 0) - 1]?.[1]; if (y0 === undefined || y1 === undefined) continue;
      if (g.tipo === 'bracket') {
        const l = .5 * sp, q = x - .9 * sp;
        ctx.fillRect(q, y0 - .1 * sp, l, y1 - y0 + .2 * sp);
        ctx.font = `${4 * sp}px Bravura`; ctx.fillText('\uE003', q, y0); ctx.fillText('\uE004', q, y1);
      } else if (g.tipo === 'brace') {
        // La graffa di Bravura è alta un quadrato: si allunga fino al gruppo senza ingrassare troppo.
        ctx.font = `${y1 - y0}px Bravura`; const w = ctx.measureText('\uE000').width, l = Math.min(w, 1.1 * sp);
        ctx.save(); ctx.translate(x - .35 * sp - l, y1); ctx.scale(l / (w || 1), 1); ctx.fillText('\uE000', 0, 0); ctx.restore();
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
    // Il pannello dell'ordine dei righi: un elenco con le frecce.
    const ordine = document.createElement('div'); ordine.hidden = true; ordine.setAttribute('role', 'dialog'); ordine.setAttribute('aria-label', 'Staff order');
    ordine.style.cssText = 'position:absolute;z-index:30;background:#fff;border:1px solid #888;padding:6px;box-shadow:0 4px 12px rgba(0,0,0,.2);font:13px Arial,sans-serif;max-height:60vh;overflow:auto';
    const mostra = () => {
      const l = strumenti();
      ordine.replaceChildren(...l.map((x, i) => {
        const riga = document.createElement('div'); riga.style.cssText = 'display:flex;gap:4px;align-items:center;margin:2px 0';
        const nome = document.createElement('span'); nome.textContent = x.nome || `Staff ${i + 1}`; nome.style.cssText = 'min-width:130px';
        const su = pulsante('\u2191', `Move ${nome.textContent} up`, () => { if (sposta(i, -1)) mostra(); }), giu = pulsante('\u2193', `Move ${nome.textContent} down`, () => { if (sposta(i, 1)) mostra(); });
        su.disabled = !i; giu.disabled = i === l.length - 1; riga.append(nome, su, giu); return riga;
      }), pulsante('Close', 'Close', () => { ordine.hidden = true; }));
    };
    ordine.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') ordine.hidden = true; });
    gruppo.append(
      scelta,
      pulsante('Staff order\u2026', 'Change the order of the staves', (e) => { ordine.hidden = !ordine.hidden; if (ordine.hidden) return; const q = gruppo.getBoundingClientRect(); ordine.style.position = 'fixed'; ordine.style.left = `${q.left}px`; ordine.style.top = `${q.bottom + 2}px`; mostra(); }),
      ordine,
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
  return () => { via.forEach((f) => f()); motore.schermo.stanghette = motore.schermo.nomi = null; delete base.righi; };
}
