// tremolo.js — tremoli come in Dorico: su una nota (tagli sul gambo) e fra due note.
//
// Il dato sta nello slot 22 di bach, sulla nota più alta dell'accordo, come le altre articolazioni:
//   trem1 trem2 trem3   sono di bach, che li disegna da sé
//   trem4               definito qui con «articulationinfo»; il disegno è di bach
//   dtrem1 … dtrem4     definiti qui, senza segno: stanno sulla prima delle due note
// Fra due note, come in Dorico, ogni nota si scrive con il valore di tutte e due (due semiminime diventano due
// minime): la testa è nello slot 23 di bach (white, whole, doublewhole), i tagli li disegna la pagina, che toglie
// anche ciò che bach disegna di troppo (la travatura, o il gambo delle semibrevi). Le durate vere non cambiano.
// I tremoli fra due note si vedono e si sentono anche a editor spento; quelli su una nota si sentono solo da acceso.
//
//   base.tremolo(3)          tre tagli su ogni nota scelta; su note legate di valore vale per tutte, e i tagli si
//                            adattano perché la velocità resti la stessa
//   base.tremolo(3, true)    fra le note scelte a coppie; se è una sola, con quella dopo
//   base.tremolo(0)          li toglie tutti
//   base.tremolo.coppie()    [[voce, misura, indice, tagli], …] disegnate adesso
import { leggi, leggiFermo, scrivi } from '../script/llll.js';
import { leggiMusica, leggiMusicaFermo } from './base.js';
import { barraDi, catena, definizioni } from './segni.js';
import { segni as ammessi } from './filtro.js';

const MIEI = /^d?trem(olo)?[1-4]$/, DOPPIO = /^dtrem([1-4])$/, SINGOLO = /^trem(?:olo)?([1-4])$/;
const QUALCUNO = /\[ 22 [^\][]*d?trem[1-4]/, TESTE = new Set(['white', 'whole', 'doublewhole']);
const PIU_CORTO = 30;   // ms: sotto, le ripetizioni si dimezzano

const blocco = (n, resto) => `[fullname ${n}] [shortname ${n}] [font Bravura] [basept 24] ${resto}`;
export const DEFINITI = {
  trem4: blocco('trem4', '[position manual] [mainchar 57891] [flippedchar 57891] [mainheight 5] [flippedheight 5] [mainyshift 32] [flippedyshift 59] [options centeroverstem] [xmlornament tremolo4]'),
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`dtrem${n}`, blocco(`dtrem${n}`, `[position manual] [mainchar 32] [mainheight 0] [xmlornament dtremolo${n}]`)])),
};
for (const n of Object.keys(DEFINITI)) ammessi.add(n);

// ---- Figure
// La figura scritta: in un gruppo irregolare non è la durata. base: senza punti; code: quante ne ha.
export function figura([n, d]) {
  let q = d; while (q % 2 === 0) q /= 2;
  const scritta = (n / d) * q / 2 ** Math.floor(Math.log2(q)), base = 2 ** Math.floor(Math.log2(scritta) + 1e-9);
  return { scritta, base, code: Math.max(0, Math.round(Math.log2(1 / base)) - 2) };
}
const codeInDue = (f) => Math.max(0, Math.round(Math.log2(1 / f.base)) - 3);
const testaPer = (f) => (f.base >= 1 ? 'doublewhole' : f.base === .5 ? 'whole' : f.base === .25 ? 'white' : null);
const quante = (f, code, tagli) => Math.max(1, Math.round(f.scritta * 4 * 2 ** (code + tagli)));

const nomiDi = (a) => a.note.flatMap((n) => n.slot.get(22) ?? []).flat(9);
const tagliDi = (a, forma) => Number(nomiDi(a).map((x) => forma.exec(x)).find(Boolean)?.[1] ?? 0);
const legata = (a) => a.note.some((n) => n.legata);
// La nota con cui l'accordo i fa coppia, o perché non può.
function compagna(f, i) {
  const a = f[i], b = f[i + 1];
  if (!b || b.pausa) return 'A tremolo between two notes needs another note right after';
  if (a.grazia || b.grazia) return 'Grace notes cannot have a tremolo between them';
  if (a.misura !== b.misura) return 'A tremolo between two notes cannot cross a barline';   // come in Dorico
  if (a.durata[0] * b.durata[1] !== b.durata[0] * a.durata[1]) return 'The two notes of a tremolo must have the same duration';
  if (legata(a)) return 'The two notes of a tremolo cannot be tied to each other';
  return b;
}
// Le coppie di una voce: { a, b, i, tagli, f }.
export function coppieDi(f) {
  const out = [];
  for (let i = 0; i < f.length; i++) {
    const tagli = f[i].pausa ? 0 : tagliDi(f[i], DOPPIO); if (!tagli) continue;
    const b = compagna(f, i); if (typeof b === 'string') continue;
    out.push({ a: f[i], b, i, tagli, f: figura(f[i].durata) }); i++;
  }
  return out;
}

// ---- Il testo «score …», per tenere in ordine teste e segni dopo ogni azione
const campo = (e) => Array.isArray(e) && typeof e[0] === 'string' && /^[a-z]/i.test(e[0]);
const eNota = (e) => Array.isArray(e) && e.length > 1 && typeof e[0] === 'string' && !/^(slots|breakpoints|graphic|name|leveltype|tupletinfo)$/.test(e[0]);
function corpo(albero) { const i = albero.findLastIndex(campo); return albero.slice(i + 1).filter(Array.isArray); }
// Gli accordi di una misura nell'ordine di leggiMusica, con il gruppo (la travatura) a cui appartengono.
function accordiIn(misura) {
  const out = [], giu = (l, gruppo) => { for (const e of l) if (Array.isArray(e)) { if (typeof e[0] !== 'string' || e[0] === 'g') giu(e, gruppo ?? e); else if (/^-?\d/.test(e[0])) out.push({ e, gruppo }); } };
  giu(misura.slice(1), null); return out;
}
function mettiSlot(nota, numero, valori) {
  let s = nota.find((x) => Array.isArray(x) && x[0] === 'slots');
  if (!s) { if (!valori.length) return; s = ['slots']; const i = nota.findIndex((x, k) => k > 2 && !Array.isArray(x)); nota.splice(nota.length > 3 ? nota.length - 1 : i < 0 ? nota.length : i, 0, s); }
  const i = s.findIndex((x) => Array.isArray(x) && x[0] === numero);
  if (valori.length) { if (i < 0) s.push([numero, ...valori]); else s[i] = [numero, ...valori]; } else if (i >= 0) s.splice(i, 1);
  if (s.length === 1) nota.splice(nota.indexOf(s), 1);
}
// Le teste seguono la durata; un segno rimasto senza la sua seconda nota si toglie, con le teste.
// «tagli»: dove hanno tagliato le forbici, [{ v, m, p }] con p esatta. I due pezzi tengono la velocità della nota intera.
export function ordina(prima, dopo, tagli = []) {
  if (!QUALCUNO.test(prima) && !QUALCUNO.test(dopo)) return null;
  const fraDue = /dtrem/.test(prima.split('[ 23 ')[0] + dopo) || /\[ 22 [^\][]*dtrem/.test(prima), albero = leggi(dopo), voci = corpo(albero), musica = leggiMusica(scrivi(['score', ...voci])); let cambiato = false;
  musica.forEach((v, iv) => {
    const grezzi = voci[iv].filter(Array.isArray).flatMap((m) => accordiIn(m).map((x) => x.e)), f = v.flatMap((m) => m.accordi), testa = new Map(), buoni = new Set();
    for (const p of coppieDi(f)) { buoni.add(p.i); testa.set(p.i, testaPer(p.f)); testa.set(p.i + 1, testaPer(p.f)); }
    // Una nota divisa (metro nuovo, forbici, legatura) porta il tremolo su tutti i suoi pezzi, con i tagli adattati.
    const codeDi = (a) => figura(a.durata).code; let velocita = 0;
    for (const t of tagli.filter((x) => x.v === iv + 1)) {
      const i = f.findIndex((a) => a.misura === t.m && !a.grazia && a.posizione[0] * t.p[1] === t.p[0] * a.posizione[1]), a = f[i - 1], b = f[i]; if (!a || !b || a.pausa || b.pausa || a.grazia || legata(a)) continue;
      const suo = tagliDi(a, SINGOLO); if (!suo) continue;
      const pezzi = [i - 1, i]; while (legata(f[pezzi.at(-1)]) && f[pezzi.at(-1) + 1] && !f[pezzi.at(-1) + 1].pausa) pezzi.push(pezzi.at(-1) + 1);
      const intera = codeDi({ durata: pezzi.reduce(([n, d], k) => [n * f[k].durata[1] + f[k].durata[0] * d, d * f[k].durata[1]], [0, 1]) }) + suo;
      for (const [x, g] of pezzi.map((k) => [f[k], grezzi[k]])) {
        const n = x.note.findIndex((y) => (y.slot.get(22) ?? []).flat(9).some((s) => SINGOLO.test(s))), k = n < 0 ? 0 : n;
        const suoi = [...(x.note[k].slot.get(22) ?? []).filter((s) => !SINGOLO.test([s].flat(9)[0])), `trem${Math.max(1, Math.min(4, intera - codeDi(x)))}`];
        mettiSlot(g.slice(1).filter(eNota)[k], '22', suoi); x.note[k].slot.set(22, suoi); cambiato = true;
      }
    }
    f.forEach((a, i) => {
      const note = grezzi[i].slice(1).filter(eNota), orfano = !buoni.has(i);
      const suo = a.pausa || a.grazia ? 0 : tagliDi(a, SINGOLO), continua = i > 0 && velocita && !a.pausa && legata(f[i - 1]);
      if (suo) velocita = codeDi(a) + suo;
      else if (continua) {
        const k = 0, nome = `trem${Math.max(1, Math.min(4, velocita - codeDi(a)))}`;
        mettiSlot(note[k], '22', [...a.note[k].slot.get(22) ?? [], nome]); cambiato = true;
      } else velocita = 0;
      a.note.forEach((n, k) => {
        const ora = n.slot.get(23)?.[0] ?? null, vuole = testa.has(i) ? testa.get(i) : null;
        if (fraDue && (ora === null || TESTE.has(ora)) && ora !== vuole) { mettiSlot(note[k], '23', vuole ? [vuole] : []); cambiato = true; }
        const suoi = n.slot.get(22) ?? [];
        if (orfano && suoi.flat(9).some((x) => DOPPIO.test(x))) { mettiSlot(note[k], '22', suoi.filter((x) => !DOPPIO.test([x].flat(9)[0]))); cambiato = true; }
      });
    });
  });
  return cambiato ? scrivi(albero) : null;
}

export function creaTremolo(base) {
  const { motore, oggetto } = base, via = [];
  const no = (errore, muto) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; };

  // ---- Comando
  function comanda(tagli, due = false, { muto = false } = {}) {
    if (![0, 1, 2, 3, 4].includes(tagli)) return no('A tremolo has 1, 2, 3 or 4 strokes', muto);
    const scelti = base.scelta().filter((a) => !a.pausa); if (!scelti.length) return no('Select one or more notes first', muto);
    const musica = base.musica(), nuovi = new Map();   // accordo -> i suoi segni 22 dopo
    const cambia = (a, togli, metti) => { const ora = nuovi.get(a) ?? [...new Set(nomiDi(a))]; nuovi.set(a, [...ora.filter((x) => !togli.test(x)), ...(metti ? [metti] : [])]); };
    for (const [v, suoi] of Map.groupBy(scelti, (a) => a.voce)) {
      const f = musica[v - 1].flatMap((m) => m.accordi), posti = suoi.map((s) => f.findIndex((a) => a.misura === s.misura && a.indice === s.indice)).sort((x, y) => x - y);
      if (due) {
        const prime = posti.length === 1 ? posti : posti.filter((_, k) => k % 2 === 0);
        if (posti.length > 1 && (posti.length % 2 || prime.some((p, k) => posti[2 * k + 1] !== p + 1))) return no('Select one note, or pairs of notes next to each other', muto);
        for (const i of prime) {
          const b = compagna(f, i); if (typeof b === 'string') return no(b, muto);
          if (i > 0 && !f[i - 1].pausa && tagliDi(f[i - 1], DOPPIO)) cambia(f[i - 1], DOPPIO);   // una nota sta in una coppia sola
          cambia(f[i], DOPPIO, `dtrem${tagli}`); cambia(b, DOPPIO);
        }
      } else {
        const fatti = new Set();
        for (const i of posti) {
          if (fatti.has(f[i])) continue;
          const tutte = catena(f, i), code = (a) => figura(a.durata).code, velocita = code(f[i]) + tagli;
          for (const a of tutte) { fatti.add(a); cambia(a, tagli ? SINGOLO : MIEI, tagli ? `trem${Math.max(1, Math.min(4, velocita - code(a)))}` : null); }
          // Togliendo dalla seconda nota di una coppia, il segno sta sulla prima.
          if (!tagli && i > 0 && !f[i - 1].pausa && tagliDi(f[i - 1], DOPPIO)) cambia(f[i - 1], DOPPIO);
        }
      }
    }
    const m = [], nomi = new Set();
    for (const [a, dopo] of nuovi) {
      const k = `${a.voce} ${a.misura} ${a.indice}`; dopo.forEach((x) => { if (DEFINITI[x]) nomi.add(x); });
      m.push('unsel all', `sel chord ${k}`, 'eraseslot 22'); if (dopo.length) m.push('unsel all', `sel note ${k} ${a.note.length}`, `setslot [22 ${dopo.join(' ')}]`);
    }
    const r = base.azione([...definizioni(base, Object.fromEntries([...nomi].map((n) => [n, DEFINITI[n]]))), ...m], { muto }); if (r.ok) base.scegli(scelti);
    return r;
  }
  const FORBICI = /^slice \[(\d+) (\d+) (\d+)(?:\/(\d+))?\]$/;
  via.push(base.rifinisci(({ prima, dopo, scelti, messaggi, prova }) => {
    const t = ordina(prima, dopo, messaggi.map((m) => FORBICI.exec(m)).filter(Boolean).map((r) => ({ v: +r[1], m: +r[2], p: [+r[3], +(r[4] ?? 1)] }))); return t ? { testo: prova(t), scelti } : null;
  }));

  // ---- Lettura: solo dopo un cambiamento. «dump body» non ne provoca altri; base.musica() sì.
  let letto = null, fresco = false, scritto = null, numero;
  via.push(motore.su('cambio', (o) => { if (o === oggetto) fresco = false; }));
  function stato() {
    if (letto && fresco) return letto; fresco = true;
    const testo = motore.chiedi(oggetto, 'dump body')?.find(([u]) => u === 0)?.[1] ?? ''; const b = motore.brano?.(oggetto); if (letto && b !== undefined && b === numero && testo === scritto) return letto; scritto = testo; numero = b;   // lo stesso testo riconsegnato ha accordi con altri numeri
    if (!/\[ 22 [^\][]*trem/.test(testo)) return letto = { voci: [], coppie: [], singoli: false };
    const voci = corpo(leggi(testo)), per = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce);
    const tutte = leggiMusicaFermo(testo).map((v, iv) => {
      const gruppi = voci[iv].filter(Array.isArray).flatMap((m) => accordiIn(m).map((x) => x.gruppo)), mie = per.get(iv + 1) ?? []; let k = 0;
      return v.flatMap((m) => m.accordi).map((a, i) => ({ ...a, gruppo: gruppi[i], ...(a.pausa ? {} : { ...mie[k++], durata: a.durata }) }));   // durata: in figure, non in ms
    });
    return letto = { voci: tutte, coppie: tutte.flatMap((f) => coppieDi(f).map((p) => ({ ...p, voce: f }))), singoli: true };
  }

  // ---- Disegno, solo per i tremoli fra due note
  const rgba = (n, altro) => { const v = (motore.leggi(oggetto, n) ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  let disegnate = [];
  function righiDi(misure, voce, misura) {
    const y = misure[voce - 1]?.[misura - 1]?.[1]?.map(Number); if (!y) return null;
    const chiave = (motore.leggi(oggetto, 'clefs') ?? '').split(/\s+/)[voce - 1] ?? 'G', n = Number((motore.leggi(oggetto, 'stafflines') ?? '5').split(/\s+/)[voce - 1] ?? 5), h = y[1] - y[0];
    // Più righi per una voce: fra due righi vicini c'è il posto di una riga sola (il Do centrale), salvo fra due uguali.
    const quanti = /^(FG|FGG|FFG|FFGG)$/i.test(chiave) ? chiave.length : 1;
    if (quanti === 1) return { sp: h / Math.max(1, n - 1), linee: Array.from({ length: n }, (_, i) => y[0] + i * h / Math.max(1, n - 1)) };
    return { sp: null, linee: y };
  }
  // ---- Tagli su una nota: bach (con le acciaccature e il gambo in giù, e sui gambi senza testa del glissando) li
  // mette sopra le teste o sulla linea. Si tolgono i suoi e si ridisegnano nel tratto libero del gambo.
  // limiti: id → y dove glissando.js ha fermato il gambo di una nota senza testa. Si chiama prima delle sue linee.
  let gia = false;
  function singoli(c, limiti = new Map()) {
    const s = stato(); if (!s.singoli) return;
    const nero = rgba('notecolor', '#000'), tela = base.riquadro.tela, d = c.getTransform().a;
    const misure = leggiFermo((motore.chiedi(oggetto, 'dumpmeasurepixelpos') ?? [])[0]?.[1] ?? '').slice(1);
    for (const f of s.voci) f.forEach((a, i) => {
      const tagli = a.pausa ? 0 : tagliDi(a, SINGOLO); if (!tagli) return;
      const sp = righiDi(misure, a.voce, a.misura)?.sp; if (!sp) return;
      let da = i, fin = i; while (a.gruppo && f[da - 1]?.gruppo === a.gruppo) da--; while (a.gruppo && f[fin + 1]?.gruppo === a.gruppo) fin++;
      const p = motore.posizioni(oggetto, f[da].id, f[fin].id).accordi.find((q) => q.id === a.id); if (!p?.gambo) return;
      const g = p.gambo, k = a.grazia ? .65 : 1, x = p.x, ys = p.note.map((n) => n[1]), fermo = limiti.get(a.id);
      const vicina = fermo ?? (g > 0 ? Math.min(...ys) : Math.max(...ys)), lontana = g > 0 ? Math.max(...ys) : Math.min(...ys);
      // Toglie la fascia [x0, x1] fra due altezze allungandoci la colonna accanto: rigo e tagli addizionali restano.
      const togli = (x0, x1, y0, y1, fonte) => {
        const t = Math.round(Math.min(y0, y1) * d), h = Math.round(Math.abs(y1 - y0) * d), l = Math.round((x1 - x0) * d); if (h < 1 || l < 1) return;
        c.save(); c.imageSmoothingEnabled = false; c.drawImage(tela, Math.round(fonte * d), t - (tela.su ?? 0), 1, h, Math.round(x0 * d) / d, t / d, l / d, h / d); c.restore();
      };
      const largo = .85 * sp * k, filo = Math.max(.5, .037 * sp), testa = .55 * sp * k, punta = p.punta + g * (a.gruppo ? .45 : 1) * sp * k;
      const lati = (y0, y1) => { togli(x - largo, x - filo, y0, y1, x - largo - 1); togli(x + filo, x + largo, y0, y1, x + largo + 1); };
      lati(punta, vicina - g * (fermo === undefined ? testa : 0));
      // bach a volte li fa sporgere oltre la punta del gambo, o oltre la testa: lì la colonna accanto ha la stessa travatura.
      // Al primo e all'ultimo gambo di una travatura solo verso l'interno, o la travatura si allungherebbe.
      const primo = fin > da && i === da, ultimo = fin > da && i === fin;
      if (g > 0 && !(a.grazia && i === da)) togli(primo ? x : x - largo, ultimo ? x : x + largo, p.punta + .25 * sp * k, p.punta - 1.2 * sp * k, ultimo ? x - largo - 1 : x + largo + 1);
      if (fermo === undefined) togli(x - largo, x + largo, lontana + g * testa, lontana + g * 1.5 * sp * k, x + largo + 1);
      if (fermo === undefined) {   // fra le teste, e dalla parte dove non ce ne sono
        const teste = [...ys].sort((u, v) => u - v);
        for (let n = 0; n + 1 < teste.length; n++) if (teste[n + 1] - teste[n] > 2 * testa) lati(teste[n] + testa, teste[n + 1] - testa);
        const lato = g > 0 ? 1 : -1; togli(...(lato > 0 ? [x + filo, x + largo] : [x - largo, x - filo]), vicina + testa, lontana - testa, x + lato * (largo + 1));
      } else {   // oltre la linea il gambo non c'è più: via anche il centro
        const fine = g > 0 ? Math.max(...ys) : Math.min(...ys);
        togli(x - largo, x + largo, fermo + g * filo, fine + g * testa, x + largo + 1);
      }
      // Il gambo si ripassa: dei tagli di bach resterebbe il pezzo di mezzo.
      c.fillStyle = nero; c.fillRect(x - filo, Math.min(punta, vicina), 2 * filo, Math.abs(punta - vicina));
      // I tagli, al centro del tratto libero; se è poco, si stringono.
      const arrivo = vicina - g * (fermo === undefined ? testa : .15 * sp), lungo = Math.max(0, g * (arrivo - punta)), passo = Math.min(.62 * sp * k, lungo / (tagli + .2));
      // Behind Bars: i tagli stanno dentro il rigo, mai sui tagli addizionali di una nota che ne sta fuori.
      const linee = righiDi(misure, a.voce, a.misura).linee, meta = (tagli - 1) / 2 * passo + .38 * sp * k; let m = (punta + arrivo) / 2;
      if (vicina > linee.at(-1)) m = Math.min(m, linee.at(-1) - meta); else if (vicina < linee[0]) m = Math.max(m, linee[0] + meta);
      c.save(); c.fillStyle = nero;
      for (let n = 0; n < tagli; n++) {
        const y = m + (n - (tagli - 1) / 2) * passo, w = .6 * sp * k, sale = .2 * sp * k, h = Math.min(.18 * sp * k, passo * .3);
        c.beginPath(); c.moveTo(x - w, y + sale - h); c.lineTo(x + w, y - sale - h); c.lineTo(x + w, y - sale + h); c.lineTo(x - w, y + sale + h); c.closePath(); c.fill();
      }
      c.restore();
    });
  }
  function disegna(c, W, H) {
    if (!gia) singoli(c); gia = false;
    disegnate = []; const s = stato(); if (!s.coppie.length) return;
    const misure = leggiFermo((motore.chiedi(oggetto, 'dumpmeasurepixelpos') ?? [])[0]?.[1] ?? '').slice(1);
    const nero = rgba('notecolor', '#000'), rosso = rgba('selectioncolor', '#c00'), sfondo = rgba('bgcolor', '#fff'), rigo = rgba('mainstaffcolor', '#000'), scelti = new Set(motore.accordi(oggetto, 0).filter((a) => a.scelto).map((a) => a.id));
    for (const p of s.coppie) {
      const vicino = (k) => { const x = p.voce[k]; return x && !x.pausa && x.gruppo && x.gruppo === p.a.gruppo ? x : null; };
      const prima = vicino(p.i - 1), dopo = p.b.gruppo === p.a.gruppo ? vicino(p.i + 2) : null, pos = motore.posizioni(oggetto, (prima ?? p.a).id, (dopo ?? p.b).id), q = new Map(pos.accordi.map((x) => [x.id, x]));
      const A = q.get(p.a.id), B = q.get(p.b.id); if (!A || !B || A.sistema !== B.sistema || B.x < pos.sinistra || A.x > W) continue;
      const r = righiDi(misure, p.a.voce, p.a.misura); if (!r) continue;
      const sp = r.sp ?? Math.min(...pos.accordi.map((x) => (x.gambo > 0 ? x.basso - x.note[0][1] : x.note.at(-1)[1] - x.alto)).filter((v) => v > 0)) * 2;
      const linee = r.sp ? [...r.linee] : [0, 1, 2, 3, 4].flatMap((k) => [r.linee[0] + k * sp, r.linee[1] - k * sp]);
      // Una nota mostrata sull'altro rigo (altrorigo.js) sta sulle righe di quello: si rifanno anche quelle.
      misure.forEach((_, v) => { if (v !== p.a.voce - 1) linee.push(...(righiDi(misure, v + 1, p.a.misura)?.linee ?? [])); });
      c.save(); c.beginPath(); c.rect(pos.sinistra - 2, 0, W, H); c.clip();
      // Toglie un pezzo e rifà le righe del rigo che ci passavano.
      const togli = (punti) => {
        c.save(); c.beginPath(); punti.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
        c.fillStyle = sfondo; c.fillRect(0, 0, W, H); c.fillStyle = rigo; for (const y of linee) c.fillRect(0, y, W, 1); c.restore();
      };
      const fascia = (P, Q, alto) => { const su = P.gambo, v = .2 * sp; togli([[P.x + .8, P.punta - su * v], [Q.x - .8, Q.punta - su * v], [Q.x - .8, Q.punta + su * (alto * sp + v)], [P.x + .8, P.punta + su * (alto * sp + v)]]); };
      c.fillStyle = c.strokeStyle = scelti.has(p.a.id) || scelti.has(p.b.id) ? rosso : nero;
      const barra = (x0, y0, x1, y1, g = .42) => { const h = g * sp / 2; c.beginPath(); c.moveTo(x0, y0 - h); c.lineTo(x1, y1 - h); c.lineTo(x1, y1 + h); c.lineTo(x0, y0 + h); c.closePath(); c.fill(); };
      const passo = .75 * sp, code = p.f.code, resta = codeInDue(p.f), insieme = p.b.gruppo === p.a.gruppo && p.a.gruppo;
      // Fra due righi, con i gambi uno verso l'altro: come in Dorico i tagli stanno in mezzo e i gambi ci arrivano.
      const vicina = (S) => (S.gambo > 0 ? Math.min : Math.max)(...S.note.map((n) => n[1])), ya = vicina(A), yb = vicina(B);
      if (p.f.base < .5 && A.gambo * B.gambo < 0 && (ya - yb) * A.gambo > 5 * sp) {
        const m = (ya + yb) / 2, h = ((p.tagli - 1) / 2 + resta) * passo + .3 * sp, xa = A.x + .6 * sp, xb = B.x - .6 * sp, d = Math.sign(yb - ya) * Math.min(.45 * sp, .12 * (xb - xa));
        for (const [S, y] of [[A, ya], [B, yb]]) {
          const g = S.gambo, da = y - .35 * g * sp;
          togli([[S.x - 1.3, da], [S.x + 1.3, da], [S.x + 1.3, S.punta - g * 1.5], [S.x - 1.3, S.punta - g * 1.5]]);
          const coda = S.punta + g * Math.min(4.6 * sp, (y - S.punta) * g - .7 * sp); if (code) togli([[S.x - .8, S.punta - g * .8 * sp], [S.x + 1.35 * sp, S.punta - g * .8 * sp], [S.x + 1.35 * sp, coda], [S.x - .8, coda]]);
          c.fillRect(S.x - .06 * sp, Math.min(da, m - g * h), .12 * sp, Math.abs(da - m + g * h));
        }
        for (let k = 0; k < p.tagli + resta; k++) { const y = m + (k - (p.tagli + resta - 1) / 2) * passo; barra(xa, y - d, xb, y + d, .45); }
      } else if (p.f.base >= .5) {   // semibrevi: senza gambo
        for (const [x, S] of [[p.a, A], [p.b, B]]) if (S.gambo && p.f.base < 1) {
          const y = S.note.map((n) => n[1]).sort((a, b) => a - b), tratti = S.gambo > 0 ? [[S.punta - 1, y[0]], ...y.slice(1).map((v, i) => [y[i], v])] : [...y.slice(1).map((v, i) => [y[i], v]), [y.at(-1), S.punta + 1]];
          for (const [da, a] of tratti) { const d0 = y.includes(da) ? da + .3 * sp : da, d1 = y.includes(a) ? a - .3 * sp : a; if (d1 > d0) togli([[S.x - 1.3, d0], [S.x + 1.3, d0], [S.x + 1.3, d1], [S.x - 1.3, d1]]); }
        }
        const centro = (S) => (S.note[0][1] + S.note.at(-1)[1]) / 2, x0 = Math.max(...A.note.map((n) => n[0] + n[2] / 2)) + .6 * sp, x1 = Math.min(...B.note.map((n) => n[0] - n[2] / 2), ...B.alterazioni.map((a) => a[0])) - .6 * sp;
        const lungo = Math.min(x1 - x0, 5 * sp), m = (x0 + x1) / 2, y = (centro(A) + centro(B)) / 2, d = Math.max(-sp, Math.min(sp, (centro(B) - centro(A)) / 2)) / 2;
        for (let k = 0; k < p.tagli; k++) { const dy = (k - (p.tagli - 1) / 2) * passo; barra(m - lungo / 2, y - d + dy, m + lungo / 2, y + d + dy); }
      } else {
        // La travatura di bach (o le codette) vale per la durata vera: se ne scrive una di meno.
        const pari = A.gambo === B.gambo, spessa = (code - 1) * .75 + .55;
        if (code && insieme && pari) {
          fascia(A, B, spessa);
          if (!resta) for (const [P, Q, altro, fuori] of [[prima && q.get(prima.id), A, prima, -1], [B, dopo && q.get(dopo.id), dopo, 1]]) if (P && Q && P.gambo === Q.gambo) {
            fascia(P, Q, spessa);
            // Una nota rimasta sola nella travatura riprende la sua codetta.
            const oltre = p.voce[fuori < 0 ? p.i - 2 : p.i + 3], sola = !(oltre && !oltre.pausa && oltre.gruppo === altro.gruppo), S = fuori < 0 ? P : Q, f = figura(altro.durata), coppia = s.coppie.some((z) => z.a.id === altro.id || z.b.id === altro.id);
            if (sola && !coppia && f.code) { c.save(); c.fillStyle = scelti.has(altro.id) ? rosso : nero; c.font = `${4 * sp}px Bravura`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(String.fromCodePoint(0xE240 + 2 * (f.code - 1) + (S.gambo < 0 ? 1 : 0)), S.x - .5, S.punta); c.restore(); }
          }
          const alta = (P, Q) => { for (let k = 0; k < resta; k++) { const y = S0(k); barra(P.x - .5, P.punta + y, Q.x + .5, Q.punta + y, .5); } };
          alta(A, B);
          // Fra una coppia e la seguente, nella stessa travatura, vale la figura scritta di tutte e due.
          const C = resta && dopo && s.coppie.some((z) => z.a.id === dopo.id && z.f.code === code) && q.get(dopo.id);
          if (C && C.gambo === B.gambo) { fascia(B, C, spessa); alta(B, C); }
        } else if (code) for (const S of [A, B]) {   // codette: stanno a destra del gambo
          const testa = S.gambo > 0 ? S.note.at(-1)[1] : S.note[0][1], fino = S.gambo < 0 ? testa + .62 * sp : Math.min(testa - .1 * sp, S.punta + 3.3 * sp);
          togli([[S.x + .8, S.punta - S.gambo], [S.x + 1.35 * sp, S.punta - S.gambo], [S.x + 1.35 * sp, fino], [S.x + .8, fino]]);
          if (resta) { c.font = `${4 * sp}px Bravura`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(String.fromCodePoint(0xE240 + 2 * (resta - 1) + (S.gambo < 0 ? 1 : 0)), S.x - .5, S.punta); }
        }
        const mezzo = (S) => (S.punta + (S.gambo > 0 ? S.note.at(-1)[1] : S.note[0][1])) / 2, largo = B.x - A.x, bordo = Math.min(.6 * sp, largo / 5);
        const y0 = pari ? A.punta : mezzo(A), y1 = pari ? B.punta : mezzo(B), a = (x) => y0 + (y1 - y0) * (x - A.x) / (largo || 1), xa = A.x + bordo, xb = B.x - bordo;
        for (let k = 0; k < p.tagli; k++) { const dy = pari ? S0(k + resta) + (resta ? 0 : A.gambo * .35 * sp) : (k - (p.tagli - 1) / 2) * passo; barra(xa, a(xa) + dy, xb, a(xb) + dy); }
        function S0(k) { return A.gambo * (k * .75 + .25) * sp; }
      }
      c.restore(); disegnate.push([p.a.voce, p.a.misura, p.a.indice, p.tagli]);
    }
  }
  if (base.riquadro) { via.push(base.riquadro.livello.aggiungi({ disegna })); document.fonts.load('28px Bravura', '\uE240').then(() => base.riquadro.livello.chiedi()); }

  // ---- Ascolto: ogni nota si divide in colpi (vedi ascolto.js); il numero delle note non cambia.
  // Un tremolo fra due note suona, nel tempo di ciascuna, tutte e due alternate: così va bene da qualunque punto si parta.
  function modifica(note, o) {
    if (o !== oggetto) return note;
    const { voci, singoli } = stato(); if (!singoli) return note;
    const per = Map.groupBy(note.map((_, i) => i), (i) => `${note[i].voce} ${note[i].onset.toFixed(1)}`), esito = [...note];
    // Dentro un glissando la durata si sa solo mentre suona: lì il tremolo tace.
    const libera = (n) => !Object.getOwnPropertyDescriptor(n, 'durata')?.get;
    const con = (n, colpi) => Object.create(Object.getPrototypeOf(n), { ...Object.getOwnPropertyDescriptors(n), colpi: { value: colpi, enumerable: true } });
    const passi = (durata, n) => { while (n > 1 && durata / n < PIU_CORTO) n = Math.ceil(n / 2); return n; };
    for (const f of voci) {
      const coppie = new Map(coppieDi(f).flatMap((p) => [[p.i, p], [p.i + 1, p]]));
      f.forEach((a, i) => {
        if (a.pausa || a.grazia || a.onset === undefined) return;
        const mie = per.get(`${a.voce} ${a.onset.toFixed(1)}`) ?? []; if (!mie.length || !mie.every((k) => libera(note[k]))) return;
        const p = coppie.get(i);
        if (p) {
          const altra = i === p.i ? f[i + 1] : f[i - 1], sue = (per.get(`${altra.voce} ${altra.onset.toFixed(1)}`) ?? []).map((k) => note[k]); if (!sue.length) return;
          const n = passi(note[mie[0]].durata, quante(p.f, codeInDue(p.f), p.tagli)), lungo = note[mie[0]].durata / n, da = i === p.i ? 0 : n;
          // Quando tocca all'altra nota, la suona la prima di queste.
          const colpi = (x, parita) => Array.from({ length: n }, (_, k) => k).filter((k) => (da + k) % 2 === parita).map((k) => ({ inizio: k * lungo, durata: lungo, cents: x.cents, vel: x.vel }));
          const io = i === p.i ? 0 : 1;
          mie.forEach((k, j) => { esito[k] = con(note[k], [...colpi(note[k], io), ...(j ? [] : sue.flatMap((x) => colpi(x, 1 - io)))]); });
          return;
        }
        if (!base.acceso) return;
        for (const k of mie) {
          const n = note[k], fine = n.onset + n.durata, colpi = []; let c = false;
          for (let j = i; j < f.length && !f[j].pausa && f[j].onset < fine - 1; j++) {   // lungo le legature di valore
            const x = f[j], tagli = tagliDi(x, SINGOLO), fg = figura(x.durata), D = Math.min(fine, f[j + 1]?.pausa === false && !f[j + 1].grazia ? f[j + 1].onset : fine) - x.onset;
            const quanti = tagli ? passi(D, quante(fg, fg.code, tagli)) : 1; c ||= tagli > 0;
            for (let h = 0; h < quanti; h++) colpi.push({ inizio: x.onset - n.onset + h * D / quanti, durata: D / quanti, cents: n.cents, vel: n.vel });
          }
          if (c) esito[k] = con(n, colpi);
        }
      });
    }
    return esito;
  }
  if (base.ascolto) { base.ascolto.modificatori.push(modifica); via.push(() => { const m = base.ascolto.modificatori, i = m.indexOf(modifica); if (i >= 0) m.splice(i, 1); }); }

  if (base.chiavi?.xml) { base.chiavi.xml.push(conTremoli); base.chiavi.daCorreggere?.push(() => stato().singoli); }
  comanda.coppie = () => disegnate; comanda.singoli = (c, limiti) => { singoli(c, limiti); gia = true; }; comanda.modifica = modifica; comanda.stato = stato;
  comanda.chiudi = () => via.forEach((f) => f());
  return comanda;
}

// Nel MusicXML di bach: quattro tagli, e i tremoli fra due note, che vogliono il valore scritto doppio con
// <time-modification> 2:1 e <tremolo type="start"> e "stop".
const DOPPI = { breve: 'long', whole: 'breve', half: 'whole', quarter: 'half', eighth: 'quarter', '16th': 'eighth', '32nd': '16th', '64th': '32nd', '128th': '64th' };
export function conTremoli(testo) {
  if (!/<d?tremolo[1-4]\b/.test(testo)) return testo;
  const pulita = (N) => N.replace(/<other-articulation\b[^>]*(?:\/>|>[^<]*<\/other-articulation>)/g, (t) => (/font-family="Bravura"/.test(t) && /> ?[\uE223]?\s*</.test(t) ? '' : t));
  testo = testo.replace(/<note[\s>][\s\S]*?<\/note>/g, (N) => (/<tremolo4\b/.test(N) ? pulita(N).replace(/<tremolo4\s*(?:\/>|>[^<]*<\/tremolo4>)/, '<tremolo type="single">4</tremolo>') : N));
  return testo.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => {
    const aperti = new Map(), pezzi = P.split(/(<note[\s>][\s\S]*?<\/note>)/), accordi = [];
    pezzi.forEach((N, i) => { if (!N.startsWith('<note')) return; if (/<chord\s*\/>/.test(N)) accordi.at(-1)?.i.push(i); else accordi.push({ i: [i], voce: /<voice>(.*?)<\/voice>/.exec(N)?.[1] ?? '1' }); });
    const doppia = (N) => {
      N = N.replace(/<type>(.*?)<\/type>/, (_, t) => `<type>${DOPPI[t] ?? t}</type>`).replace(/<notehead\b[^>]*>normal<\/notehead>\s*/, '');
      const alte = [...N.matchAll(/<beam number="(\d+)"/g)].map((m) => Number(m[1])); if (alte.length) N = N.replace(new RegExp(`<beam number="${Math.max(...alte)}"[^>]*>[^<]*</beam>\\s*`), '');
      if (/<time-modification>/.test(N)) return N.replace(/<actual-notes>(\d+)<\/actual-notes>/, (_, n) => `<actual-notes>${2 * n}</actual-notes>`);
      const dopo = [...N.matchAll(/<\/type>|<dot\s*\/>|<\/accidental>|<accidental\b[^>]*\/>/g)].at(-1); if (!dopo) return N;
      const k = dopo.index + dopo[0].length; return `${N.slice(0, k)}<time-modification><actual-notes>2</actual-notes><normal-notes>1</normal-notes></time-modification>${N.slice(k)}`;
    };
    const segna = (N, t) => { const T = `<ornaments>${t}</ornaments>`; return /<ornaments\s*\/>/.test(N) ? N.replace(/<ornaments\s*\/>/, T) : /<ornaments>/.test(N) ? N.replace('<ornaments>', `<ornaments>${t}`) : /<notations>/.test(N) ? N.replace('</notations>', `${T}</notations>`) : N.replace('</note>', `<notations>${T}</notations></note>`); };
    for (const a of accordi) {
      const n = a.i.map((i) => /<dtremolo([1-4])\b/.exec(pezzi[i])?.[1]).find(Boolean), aperto = aperti.get(a.voce); aperti.delete(a.voce); if (!n && !aperto) continue;
      if (n) aperti.set(a.voce, n);
      a.i.forEach((i, k) => { let N = doppia(pezzi[i]); if (/<dtremolo/.test(N)) N = pulita(N).replace(/<dtremolo\d\s*(?:\/>|>[^<]*<\/dtremolo\d>)/, ''); pezzi[i] = k ? N : segna(N, `<tremolo type="${n ? 'start' : 'stop'}">${n ?? aperto}</tremolo>`); });
    }
    return pezzi.join('');
  });
}

export function attacca(base) {
  const comando = base.tremolo = creaTremolo(base), via = [base.offri('tremolo', comando)], b = barraDi(base);
  // Canc di bach non passa dalle azioni dell'editor: su una nota di una coppia lo si manda da qui, così la
  // nota che resta riprende la sua testa nello stesso annulla. In inserimento ci pensa scorrimento.js.
  for (const t of ['Backspace', 'Delete']) via.push(base.aggiungiTasto(t, () => {
    if (base.scorrimento?.attivo || base.inserimento?.attivo) return false;
    const scelti = base.scelta(); if (!comando.coppie().some(([v, m, i]) => scelti.some((a) => a.voce === v && a.misura === m && (a.indice === i || a.indice === i + 1)))) return false;
    base.azione(['delete']);
  }));
  if (b) {
    const s = document.createElement('select'); s.setAttribute('aria-label', 'Tremolo'); s.title = 'Tremolo (or Shift+R)'; s.style.height = '28px';
    const voci = [['', 'Tremolo…'], ...[1, 2, 3, 4].map((n) => [`${n}`, `${'/'.repeat(n)} on each note`]), ...[1, 2, 3, 4].map((n) => [`${n}2`, `${'/'.repeat(n)} between two notes`]), ['0', 'None']];
    s.append(...voci.map(([v, t]) => new Option(t, v)));
    s.addEventListener('change', () => { const v = s.value; s.value = ''; if (v) comando(Number(v[0]), v.length > 1); base.riquadro.tela.focus({ preventScroll: true }); });
    b.append(s); via.push(() => s.remove());
  }
  return () => { via.forEach((f) => f()); comando.chiudi(); if (base.tremolo === comando) delete base.tremolo; };
}
