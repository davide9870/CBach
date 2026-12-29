// glissando.js — glissandi dell'editor: una linea dritta fra due note, anche lontane, e un suono solo.
//
// Il dato sta tutto in bach:
//   - la nota di partenza ha «gliss» nello slot «glissando» (tipo llll, il primo libero dal 30 in giù);
//     [ gliss 120 ] se l'arrivo è anticipato di 120 ms e non della misura solita;
//   - le note in mezzo hanno la testa «none» (slot 23), non sono legate e stanno sulla linea;
//   - la coda di ogni nota (breakpoints) va all'altezza della seguente: bach da solo, in Max, suona così.
// L'arrivo è la prima nota con la testa visibile. Se è anche una partenza, il glissando continua.
// La linea, i gambi fino alla linea e i punti spostati li disegna la pagina.
// Disegno, correzione e suono valgono anche a editor spento, altrimenti resterebbero i gambi senza testa:
// non fanno nulla in un brano senza glissandi. Comandi e pulsanti solo a editor acceso.
//
// Comando: «gliss» nel campo degli ornamenti (Shift+O, testi.js) o il pulsante. Nessun tasto suo.
// L'anticipo sta nell'inspector, fra i parametri aggiunti (cbach.glissandoearly, aggiunte.js).
//
// Un clic sulla linea sceglie il glissando e Canc lo toglie; le note restano.
//
//   base.glissando()     come g.comanda(); è anche quello che chiama il campo degli ornamenti
//   const g = glissandoDi(base);     anche base.glissando.parte
//   g.comanda()          sulle note scelte: ognuna con la seguente scelta (se è una sola, con la nota dopo);
//                        se ci sono già tutti, li toglie. { ok, errore }
//   g.anticipo(ms)       per i glissandi che partono dalle note scelte; se non ce n'è, per tutti e per i prossimi
//   g.anticipo()         quello degli stessi glissandi: ms, o null se sono diversi
//   Quando cambia, il riquadro manda l'evento «cbach-valore», che l'inspector ascolta.
//   g.stato()            { slot, tratti } come sono letti adesso
import { leggi, leggiFermo } from '../script/llll.js';
import { conGlissandi } from '../script/musicxml.js';
import { VUOTA } from './teste.js';
import { testoDi } from './tecniche.js';
import { valore } from '../ascolto/note.js';
import { leggiMusica } from './base.js';
import { barraDi, pulsante } from './segni.js';

export const ANTICIPO = 60;            // ms: il glissando arriva un poco prima della nota d'arrivo
const SPESSORE = .28;                 // della linea, in spazi del rigo
const NOME = 'glissando', ULTIMO = 30, TESTE = 23, LETTERE = 'CDEFGAB';
const fatti = new WeakMap();
export const glissandoDi = (base) => fatti.get(base);

// ---- Lettura

export function trovaSlot(testo) {
  const info = (leggi(testo).find((e) => Array.isArray(e) && e[0] === 'slotinfo') ?? []).slice(1).filter(Array.isArray).map(([n, ...c]) => ({ n: Number(n), ...Object.fromEntries(c.map(([k, ...v]) => [k, v.join(' ')])) }));
  const mio = info.find((s) => s.name === NOME && s.type === 'llll')?.n ?? 0, tipo = new Map(info.map((s) => [s.n, s.type]));
  let libero = 0; for (let n = ULTIMO; n > 0 && !libero; n--) if ((tipo.get(n) ?? 'none') === 'none') libero = n;
  return { mio, libero };
}
// Il segno di partenza, comunque bach lo metta fra parentesi: i ms dell'anticipo, o null.
export function segno(contenuto) {
  const p = (contenuto ?? []).flat(9).map(String); if (p[0] !== 'gliss') return null;
  const n = Number(p[1]); return p[1] !== undefined && n >= 0 ? n : ANTICIPO;
}
// Con «cross» nel segno le linee si incrociano: la nota più bassa va alla più alta, e così via.
export const incrociato = (contenuto) => (contenuto ?? []).flat(9).map(String).includes('cross');
// Con «wavy» la linea è ondulata.
export const ondulato = (contenuto) => (contenuto ?? []).flat(9).map(String).includes('wavy');
const testoSegno = (ms, incrocio, onda) => `[gliss${ms === ANTICIPO ? '' : ` ${ms}`}${incrocio ? ' cross' : ''}${onda ? ' wavy' : ''}]`;
export const nascosto = (a) => a.note.length > 0 && a.note.every((n) => ['none', VUOTA].includes(String((n.slot.get(TESTE) ?? [])[0]).replace(/^[`"]+|"+$/g, '')));

// I punti di valore di ogni accordo. In un gruppo irregolare la figura è la durata per il numero del gruppo.
const dispari = (n) => { while (n && n % 2 === 0) n /= 2; return n; }, mcd = (a, b) => (b ? mcd(b, a % b) : a);
export function punti(misura) {
  const out = [];
  const giu = (l, q) => {
    const figli = l.filter(Array.isArray).filter((e) => typeof e[0] !== 'string' || /^(-?\d|g$)/.test(e[0])), eAccordo = (e) => typeof e[0] === 'string' && e[0] !== 'g';
    const mio = figli.filter(eAccordo).map((e) => dispari(Number(e[0].split('/')[1] ?? 1))).reduce((a, b) => (a * b) / mcd(a, b), q);
    for (const e of figli) {
      if (!eAccordo(e)) { giu(e, mio); continue; }
      const [a, b = 1] = e[0].replace('-', '').split('/').map(Number), n = a * mio, s = dispari(n / mcd(n, b));
      out.push(s > 1 && Number.isInteger(Math.log2(s + 1)) ? Math.log2(s + 1) - 1 : 0);
    }
  };
  giu(misura.slice(1).filter((e) => Array.isArray(e)), 1); return out;
}

// Gli accordi di una voce in fila, pause comprese. a: accordo legato di valore con tutte le note.
export function fila(musica, corpo, accordi) {
  const grezze = corpo ? leggi(corpo).slice(1).filter(Array.isArray) : null, per = Map.groupBy(accordi ?? [], (a) => a.voce);
  return musica.map((v, iv) => {
    const mie = per.get(iv + 1) ?? []; let k = 0;
    return v.flatMap((m, im) => {
      const p = grezze ? punti(grezze[iv].filter(Array.isArray)[im]) : [];
      return m.accordi.map((a, i) => ({ ...a, punti: p[i] ?? 0, ...(a.pausa ? {} : mie[k++] ?? {}) }));
    });
  });
}
const legato = (a) => a.note.length > 0 && a.note.every((n) => n.legata);
// Lungo le legature di valore: il posto del primo e dell'ultimo accordo.
const capo = (f, i) => { while (i > 0 && !f[i - 1].pausa && legato(f[i - 1])) i--; return i; };
const coda = (f, i) => { while (f[i + 1] && !f[i + 1].pausa && legato(f[i])) i++; return i; };

// I tratti di una voce: { testa, da, mezzo: […], a, fine, anticipo }. da è l'ultimo accordo della nota di
// partenza, a il primo di quella d'arrivo, testa e fine i loro capi opposti.
export function tratti(f, slot) {
  const out = [];
  for (let i = 0; i < f.length; i++) {
    if (f[i].pausa || nascosto(f[i]) || capo(f, i) !== i) continue;
    const u = coda(f, i); let s = null, incrocio = false, onda = false; for (let k = i; k <= u && s === null; k++) for (const n of f[k].note) { s ??= segno(n.slot.get(slot)); incrocio ||= incrociato(n.slot.get(slot)); onda ||= ondulato(n.slot.get(slot)); }
    if (s === null) continue;
    let j = u + 1; while (f[j] && !f[j].pausa && nascosto(f[j])) j++;
    if (!f[j] || f[j].pausa) continue;            // interrotto da una pausa, o dalla fine
    out.push({ testa: f[i], da: f[u], mezzo: f.slice(u + 1, j), a: f[j], fine: f[coda(f, j)], anticipo: s, incrocio, onda });
  }
  return out;
}
// La linea a cui appartiene la nota j di un accordo nascosto, quando le linee sono k.
export const lineaDi = (j, k) => Math.min(j, k - 1);
const quante = (t) => Math.min(t.da.note.length, t.a.note.length);
// La nota d'arrivo della linea l, quando le linee sono k.
export const arrivoDi = (l, k, incrocio) => (incrocio ? k - 1 - l : l);
// Le note di un accordo nascosto stanno in ordine d'altezza: quale linea segue la nota j. «altezze» sono quelle delle linee in quel punto.
const lineeInOrdine = (altezze) => altezze.map((h, l) => [h, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]);

// Una voce senza misure è «[ 0 ]»: non è un campo dell'intestazione.
const corpoDi = (testo) => { const l = leggi(testo), i = l.findLastIndex((e) => Array.isArray(e) && /^[a-z]/i.test(e[0])); return l.slice(i + 1); };
const riscrivi = (l) => l.map((e) => (Array.isArray(e) ? `[ ${riscrivi(e)} ]` : e)).join(' ');

// ---- Altezze: il grado del rigo, senza alterazioni
const grado = (nome, cents) => {
  const m = /^([A-Ga-g])[^\d-]*(-?\d+)/.exec(nome); if (m) return Number(m[2]) * 7 + LETTERE.indexOf(m[1].toUpperCase());
  const o = Math.floor(cents / 1200), r = cents - o * 1200; return o * 7 + [0, 200, 400, 500, 700, 900, 1100].findLastIndex((c) => c <= r + 50);
};
const nomeDi = (g, segno = '') => LETTERE[((g % 7) + 7) % 7] + segno + Math.floor(g / 7);
const NATURALI = [0, 200, 400, 500, 700, 900, 1100], centsDi = (g, s) => Math.floor(g / 7) * 1200 + NATURALI[((g % 7) + 7) % 7] + (s === '#' ? 100 : s === 'b' ? -100 : 0);

export function creaGlissando(base) {
  const { motore, oggetto } = base;
  let voluto = null, detto, letto = { firma: null, forma: null, slot: 0, voci: [], tratti: [] };

  // Come lo score è mostrato: è su quello che si disegna.
  function leggiStato(forza = false) {
    const firma = motore.firma(oggetto, letto.slot); if (!forza && firma === letto.firma) return letto;
    const testo = base.testo({ mostrato: true }), { mio } = trovaSlot(testo);
    if (!mio) return letto = { firma: motore.firma(oggetto, 0), forma: null, slot: 0, voci: [], tratti: [] };
    const corpo = `score ${riscrivi(corpoDi(testo))}`, voci = fila(leggiMusica(corpo), corpo, motore.accordi(oggetto, mio));
    // Riletta la stessa musica, la forma già controllata resta: altrimenti ogni controllo ne chiederebbe un altro, senza fine.
    const nuova = motore.firma(oggetto, mio), forma = nuova === letto.firma ? letto.forma : null;
    return letto = { firma: nuova, forma, slot: mio, voci, tratti: voci.flatMap((f) => tratti(f, mio)) };
  }

  // ---- Comando

  const sigla = (a) => `${a.voce} ${a.misura} ${a.indice}`;
  const no = (errore, muto) => { if (!muto) base.avvisa(errore); return { ok: false, errore }; };
  const codaA = (a, n, cents) => [`unsel all`, `sel tail if voice == ${a.voce} && measure == ${a.misura} && chordindex == ${a.indice} && noteindex == ${n}`, `cents = ${cents}`];
  // Le coppie di note da collegare: [ fila, posto della partenza (ultimo accordo), posto dell'arrivo ].
  function coppie(voci) {
    const scelti = base.scelta().filter((a) => !a.pausa), out = [];
    for (const [v, suoi] of Map.groupBy(scelti, (a) => a.voce)) {
      const f = voci[v - 1], posti = [...new Set(suoi.map((a) => capo(f, f.findIndex((b) => b.misura === a.misura && b.indice === a.indice))))];
      if (posti.length === 1) {
        const u = coda(f, posti[0]); let j = u + 1; while (f[j] && !f[j].pausa && (nascosto(f[j]) || f[j].grazia)) j++;   // le acciaccature si attraversano: per finire su una, la si sceglie
        if (!f[j]) return 'There is no note after the selected one'; if (f[j].pausa) return 'The next note comes after a rest: a glissando cannot cross it';
        out.push([f, u, j]);
      } else for (let k = 1; k < posti.length; k++) out.push([f, coda(f, posti[k - 1]), posti[k]]);
    }
    if (!out.length) return 'Select the first note, or the first and the last note, of the glissando';
    if (out.some(([f, u]) => nascosto(f[u]))) return 'This note is inside another glissando: start from its first note, or remove that glissando';
    if (out.some(([f, u, j]) => f.slice(u + 1, j).some((a) => a.pausa))) return 'There is a rest between the two notes: a glissando cannot cross it';
    return out;
  }
  function comanda({ muto = false } = {}) {
    const voci = fila(base.musica()), c = coppie(voci); if (typeof c === 'string') return no(c, muto);
    const { mio, libero } = trovaSlot(base.testo()), slot = mio || libero; if (!slot) return no('No free slot for the glissando: free one of the 30 slots', muto);
    const scelti = base.scelta();
    const ce = ([f, u, j]) => { const t = tratti(f, slot).find((x) => x.da === f[u]); return t && t.a === f[j]; };
    const m = c.every(ce) ? togli(c, slot) : metti(c, slot, mio);
    const r = base.azione(m, { muto }); if (r.ok) base.scegli(scelti); return r;
  }
  const scioltoDa = (a) => ['unsel all', `sel chord ${sigla(a)}`];
  function togli(c, slot) {
    const m = [];
    for (const [f, u, j] of c) {
      for (let k = capo(f, u); k <= u; k++) m.push(...scioltoDa(f[k]), `eraseslot ${slot}`, 'erasebreakpoints');
      for (const a of f.slice(u + 1, j)) m.push(...scioltoDa(a), `eraseslot ${TESTE}`, 'erasebreakpoints');
    }
    return m;
  }
  function metti(c, slot, definito) {
    const ms = voluto ?? comune(voci().flatMap((x) => tratti(x, slot))) ?? ANTICIPO;
    const m = definito ? [] : [`score [slotinfo [${slot} [name ${NOME}] [type llll]]]`], linee = posizioniDi(c);
    for (const [q, [f, u, j]] of c.entries()) {
      const mezzo = f.slice(u + 1, j), k = Math.min(f[u].note.length, f[j].note.length), nomi = linee[q];
      for (const a of mezzo) m.push(...scioltoDa(a), 'tie 0');
      for (const a of mezzo) m.push(...scioltoDa(a), `eraseslot ${slot}`, `setslot [${TESTE} ${a.grazia ? base.teste?.vuota() ?? 'none' : 'none'}]`);
      for (const [i, a] of mezzo.entries()) for (const [n] of a.note.entries()) m.push('unsel all', `sel note ${sigla(a)} ${n + 1}`, `pitch = ${nomeDi(nomi[i][n])}`);
      if (nascosto(f[j])) for (let i = j; i <= coda(f, j); i++) m.push(...scioltoDa(f[i]), `eraseslot ${TESTE}`);
      m.push(...scioltoDa(f[capo(f, u)]), `setslot [${slot} [gliss${ms === ANTICIPO ? '' : ` ${ms}`}]]`);
      // Le code: ognuna all'altezza che segue.
      const giro = [f[u], ...mezzo];
      giro.forEach((a, i) => a.note.forEach((_, n) => { if (i === 0 && n >= k) return; const l = lineaDi(n, k); m.push(...codaA(a, n + 1, i + 1 < giro.length ? centsDi(nomi[i][Math.min(l, nomi[i].length - 1)]) : f[j].note[l].cents)); }));
    }
    return m;
  }
  // Il grado sulla linea per ogni nota nascosta: dalla pagina se si vede, altrimenti in proporzione al tempo.
  function posizioniDi(c) {
    const vere = motore.accordi(oggetto, 0), per = Map.groupBy(vere, (a) => a.voce);
    return c.map(([f, u, j]) => {
      const suoni = f.filter((a) => !a.pausa), mie = per.get(f[u].voce), io = suoni.indexOf(f[u]), k = Math.min(f[u].note.length, f[j].note.length);
      const p = motore.posizioni(oggetto, mie[io].id, mie[io + j - u].id).accordi;
      return f.slice(u + 1, j).map((a, i) => a.note.map((_, n) => {
        const l = lineaDi(n, k), g0 = grado(f[u].note[l].nome, f[u].note[l].cents), g1 = grado(f[j].note[l].nome, f[j].note[l].cents);
        const A = p[0], Z = p.at(-1), Q = p[i + 1], x = Q ? (Q.x - A.note[l][0]) / (Z.note[l][0] - A.note[l][0] || 1) : (mie[io + i + 1].onset - mie[io].onset) / (mie[io + j - u].onset - mie[io].onset);
        return Math.round(g0 + (g1 - g0) * Math.max(0, Math.min(1, x)));
      }));
    });
  }
  const voci = () => fila(base.musica());
  // L'anticipo di questi glissandi, se è uno solo.
  const comune = (l) => (new Set(l.map((t) => t.anticipo)).size === 1 ? l[0].anticipo : null);
  // Quelli che partono dalle note scelte; se non ce n'è, tutti.
  const interessati = (l, scelto) => { const suoi = l.filter((t) => scelto(t.testa)); return suoi.length ? suoi : l; };
  function anticipo(v) {
    if (v === undefined) {
      const l = leggiStato().tratti; if (!l.length) return voluto ?? ANTICIPO;
      const ora = new Set(motore.accordi(oggetto, 0).filter((a) => a.scelto).map((a) => a.id)); return comune(interessati(l, (a) => ora.has(a.id)));
    }
    if (!(v >= 0 && v <= 1000)) return no('The early arrival takes a number from 0 to 1000 ms', true);
    const { mio } = trovaSlot(base.testo()), tutti = mio ? voci().flatMap((f) => tratti(f, mio)) : [], scelti = base.scelta(), sigle = new Set(scelti.map(sigla)), l = interessati(tutti, (a) => sigle.has(sigla(a)));
    if (l.length === tutti.length) voluto = v;
    const m = l.filter((t) => t.anticipo !== v).flatMap((t) => [...scioltoDa(t.testa), `setslot [${mio} ${testoSegno(v, t.incrocio, t.onda)}]`]);
    if (!m.length) return { ok: true, errore: '' };
    const r = base.azione(m, { muto: true }); if (r.ok) base.scegli(scelti); return r;
  }
  // I glissandi a cui vale il comando: quello cliccato, o quelli che partono dalle note scelte o le attraversano,
  // o quelli che ci arrivano. Con una nota sola per accordo non c'è nulla da incrociare.
  function incrociabili(chi = '') {
    const l = leggiStato(true).tratti.filter((t) => quante(t) > 1);
    if (chi) return l.filter((t) => sigla(t.testa) === chi);
    const scelti = new Set(base.scelta().map(sigla)), dentro = l.filter((t) => [t.testa, ...t.mezzo].some((a) => scelti.has(sigla(a))));
    return dentro.length ? dentro : l.filter((t) => scelti.has(sigla(t.a)));
  }
  function incrocia(chi = '') {
    const l = incrociabili(chi); if (!l.length) return no('Select the notes of a glissando between chords', true);
    const { mio } = trovaSlot(base.testo()), scelti = base.scelta(), si = !l.every((t) => t.incrocio);
    const m = l.flatMap((t) => [...scioltoDa(t.testa), `setslot [${mio} ${testoSegno(t.anticipo, si, t.onda)}]`]);
    const r = base.azione(m, { muto: true }); if (r.ok) { base.scegli(scelti); letto.firma = null; base.ridisegna(); } return r;
  }
  // La linea ondulata sui glissandi scelti (o di nuovo diritta).
  function ondula() {
    const { mio } = trovaSlot(base.testo()), scelti = base.scelta(), sigle = new Set(scelti.map(sigla)), tutti = leggiStato(true).tratti;
    const l = tutti.filter((t) => [t.testa, ...t.mezzo, t.a].some((a) => sigle.has(sigla(a)))); if (!mio || !l.length) return no('Select the notes of a glissando', true);
    const si = !l.every((t) => t.onda), r = base.azione(l.flatMap((t) => [...scioltoDa(t.testa), `setslot [${mio} ${testoSegno(t.anticipo, t.incrocio, si)}]`]), { muto: true });
    if (r.ok) { base.scegli(scelti); letto.firma = null; base.ridisegna(); } else base.avvisa(r.errore); return r;
  }
  // L'inspector rilegge il valore quando cambia da solo: un'altra scelta, un annulla, un brano nuovo. Tutto questo fa
  // ridisegnare; l'avviso «cambio» no: arriva anche quando la musica si legge soltanto.
  let giro = 0;
  const avverti = () => { giro = 0; const v = anticipo(); if (v === detto) return; detto = v; base.riquadro.tela.dispatchEvent(new CustomEvent('cbach-valore', { bubbles: true })); };

  // ---- Dove passano le linee

  const semplici = /^(G|F|Alto|Tenor|Soprano|Mezzo|Bass|Treble|Perc|G8|G15|F8|F15|8G|15G|8F|15F)$/i;
  // I righi di una voce: { passo: mezzo spazio, righi: [[riga in alto, riga in basso], …] }
  function righi(voce, pos) {
    const tutte = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? ''), m = tutte[voce]?.[0]?.[1]?.map(Number); if (!m) return null;
    const altri = tutte.slice(1).flatMap((v, i) => (i + 1 === voce ? [] : [v?.[0]?.[1]?.map(Number)])).filter(Boolean);
    const [y0, y1] = m, chiave = (motore.leggi(oggetto, 'clefs') ?? '').split(/\s+/)[voce - 1] ?? 'G', n = Number((motore.leggi(oggetto, 'stafflines') ?? '5').split(/\s+/)[voce - 1] ?? 5);
    // Senza articolazioni, fra la testa e il bordo dell'accordo c'è un mezzo spazio.
    const visto = Math.min(...pos.map((q) => (q.gambo > 0 ? q.basso - q.note[0][1] : q.note.at(-1)[1] - q.alto)).filter((v) => v > 0));
    const passo = semplici.test(chiave) && n > 1 ? (y1 - y0) / (n - 1) / 2 : visto;
    return { passo, altri, righi: semplici.test(chiave) ? [[y0, y1]] : [[y0, y0 + 8 * passo], [y1 - 8 * passo, y1]] };
  }
  const misura = (t) => {
    const pos = motore.posizioni(oggetto, t.da.id, t.a.id), q = new Map(pos.accordi.map((p) => [p.id, p])), A = q.get(t.da.id), Z = q.get(t.a.id);
    if (!A || !Z || t.mezzo.some((a) => !q.has(a.id))) return null;
    const r = righi(t.da.voce, pos.accordi); if (!r) return null;
    const k = quante(t), linee = Array.from({ length: k }, (_, l) => { const [ax, ay] = A.note[l], [zx, zy] = Z.note[arrivoDi(l, k, t.incrocio)]; return (x) => ay + (zy - ay) * (x - ax) / (zx - ax || 1); });
    return { ...r, sinistra: pos.sinistra, A, Z, mezzo: t.mezzo.map((a) => q.get(a.id)), linee };
  };

  // ---- Correzione: se si è spostata una nota o è cambiata la spaziatura, le note nascoste tornano sulla
  // linea. Non è un passo di annulla: dopo un annulla si rifà da sola.
  let attesa = 0, giri = 0, estremi = '', provati = new Map();
  // Una nota cambiata fra «inhibitundo 1» e «inhibitundo 0» resta per bach «già salvata»: le modifiche fatte dopo a quella
  // nota non si annullerebbero. «addmeasures 0» non cambia nulla e toglie quel segno, ma fa un passo vuoto e cancella ciò
  // che si può ripetere: si manda appena prima della modifica. Il passo vuoto porta un numero (ponte/annulla.h): quando
  // annullando o ripetendo si passa di lì senza che cambi nulla, si va avanti di un altro.
  const segnate = new Set(), VUOTO = 1500000000; let vuoti = 0;
  function pulisci() {
    segnate.clear(); const scelti = base.scelta(); motore.invia(oggetto, 0, 'addmeasures 0'); motore.avanza(0);
    motore.segnaPasso(oggetto, VUOTO + ++vuoti); base.scegli(scelti);
  }
  function salta(ripeti) {
    const segno = motore.segno(oggetto, ripeti), prima = segno >= VUOTO && base.testo();
    if (prima) setTimeout(() => {
      if (motore.segno(oggetto, ripeti) === segno || base.testo() !== prima) return;
      if (base.acceso) base.annulla(ripeti); else motore.invia(oggetto, 0, ripeti ? 'redo' : 'undo');
    });
  }
  const senzaModifica = /^(Arrow.*|Escape|Tab|Enter|CapsLock|Home|End|Page.*| |p)$/;
  function primaDi(e) {
    if (motore.occupato(oggetto)) return;
    const comando = e.metaKey || e.ctrlKey, tasto = e.type === 'keydown';
    if (tasto && comando && e.code === 'KeyZ') return salta(e.shiftKey);
    if (!segnate.size || (tasto && (/^(Shift|Control|Alt|Meta)$/.test(e.key) || (!e.altKey && !comando && senzaModifica.test(e.key))))) return;
    const r = !tasto && e.target === base.riquadro.tela && e.target.getBoundingClientRect();
    if (motore.accordi(oggetto, 0).some((a) => segnate.has(a.id) && (r ? vicino(a.id, e.clientX - r.left) : a.scelto))) pulisci();
  }
  const vicino = (id, x) => motore.posizioni(oggetto, id, id).accordi.some((q) => q.id === id && q.note.some(([nx]) => Math.abs(nx - x) < 15));
  function daCorreggere(tutti) {
    const m = [];
    for (const t of tutti) {
      const g = misura(t); if (!g) continue; const k = g.linee.length;
      t.mezzo.forEach((a, i) => {
        const p = g.mezzo[i], xg = p.gambo ? p.x : p.note[0][0], segnato = p.alterazioni.length > 0;
        const ordine = t.incrocio ? lineeInOrdine(g.linee.map((f) => -f(xg))) : null;
        a.note.forEach((n, j) => {
          const d = (p.note[j][1] - g.linee[ordine ? ordine[lineaDi(j, k)] : lineaDi(j, k)](xg)) / g.passo, g0 = grado(n.nome, n.cents);
          // Il gambo deve finire sulla linea o poco prima; dopo qualche giro ci si accontenta, perché girando può cambiare verso.
          const largo = giri >= 3 ? 1.05 : 0, bene = p.gambo > 0 ? d <= Math.max(.35, largo) && d >= -1.4 : p.gambo < 0 ? d >= -Math.max(.35, largo) && d <= 1.4 : Math.abs(d) <= .75;
          const g1 = bene ? g0 : g0 + (p.gambo > 0 ? Math.ceil(d - .05) : p.gambo < 0 ? Math.floor(d + .05) : Math.round(d));
          const chi = `${sigla(a)} ${j}`, gia = provati.get(chi);
          if (g1 === g0 && !segnato) return;
          // Un'altezza che non fa comparire alterazioni: con l'armatura, o dopo un diesis nella misura, può non essere quella naturale.
          const visti = gia?.g === g1 ? gia.visti : new Set(g1 === g0 ? [n.nome] : []), s = ['', '#', 'b'].find((x) => !visti.has(nomeDi(g1, x)));
          if (s === undefined) return;
          const nome = nomeDi(g1, s); visti.add(nome); provati.set(chi, { g: g1, visti });
          m.push('unsel all', `sel note ${sigla(a)} ${j + 1}`, `pitch = ${nome}`);
        });
      });
    }
    return m;
  }
  // Le code, quando le altezze sono a posto. Dopo un cambio di chiave o d'armatura lo score mostrato ha altri
  // intervalli: la distanza giusta è quella della musica vera, e bach vuole il punto d'arrivo sullo score mostrato.
  function codeDaCorreggere(tutti) {
    const m = [], vera = base.musica(), suoni = (a) => vera[a.voce - 1][a.misura - 1].accordi[a.indice - 1].note.map((n) => n.cents);
    for (const t of tutti) {
      const giro = [t.da, ...t.mezzo, t.a], alt = giro.map(suoni), k = quante(t), g = t.incrocio ? misura(t) : null;
      if (t.incrocio && !g) continue;
      // Per ogni accordo, quale linea segue ogni nota e quale nota sta su ogni linea.
      const linee = giro.map((a, i) => {
        const dritte = Array.from({ length: k }, (_, l) => l);
        if (!g || i === 0) return dritte;
        if (i === giro.length - 1) return dritte.map((j) => arrivoDi(j, k, true));
        const p = g.mezzo[i - 1], x = p.gambo ? p.x : p.note[0][0]; return lineeInOrdine(g.linee.map((f) => -f(x)));
      });
      giro.slice(0, -1).forEach((a, i) => a.note.forEach((n, j) => {
        if (i === 0 && j >= k) return;
        const b = n.llll.find((e) => Array.isArray(e) && e[0] === 'breakpoints'), ultima = b ? Number(b.at(-1)[1]) : 0, l = linee[i][lineaDi(j, k)], nota = linee[i + 1].indexOf(l), voluta = alt[i + 1][Math.min(nota, alt[i + 1].length - 1)] - alt[i][j];
        if (Math.abs(ultima - voluta) > .5) m.push(...codaA(a, j + 1, n.cents + voluta));
      }));
    }
    return m;
  }
  function correggi() {
    attesa = 0;
    if (motore.occupato(oggetto)) { attesa = setTimeout(correggi, 120); return; }   // durante un gesto del mouse bach non si tocca
    const s = leggiStato(true); if (!s.tratti.length) return;
    const ora = s.tratti.map((t) => [t.da, t.a].map((a) => `${a.id}:${a.note.map((n) => n.nome)}`).join(t.incrocio ? 'x' : '>')).join(' ') + motore.leggi(oggetto, 'zoom') + motore.leggi(oggetto, 'vzoom') + motore.leggi(oggetto, 'keys') + motore.leggi(oggetto, 'clefs');
    if (ora !== estremi) { estremi = ora; giri = 0; provati = new Map(); }
    if (giri >= 10) return;
    let m = giri < 8 ? daCorreggere(s.tratti) : []; if (!m.length) m = codeDaCorreggere(s.tratti); if (!m.length) return;
    giri++;
    const scelti = base.scelta(); motore.invia(oggetto, 0, 'inhibitundo 1');
    for (const t of s.tratti) for (const a of [t.da, ...t.mezzo]) if (m.some((x) => x.startsWith(`sel note ${sigla(a)} `) || x.includes(`voice == ${a.voce} && measure == ${a.misura} && chordindex == ${a.indice} &&`))) segnate.add(a.id);
    try { for (const x of m) motore.invia(oggetto, 0, x); motore.avanza(0); } finally { motore.invia(oggetto, 0, 'inhibitundo 0'); }
    base.scegli(scelti); motore.disegna(oggetto); base.riquadro?.chiedi(); letto.firma = null;
    attesa = setTimeout(correggi, 0);   // bach ha rifatto la spaziatura: si ricontrolla
  }

  // ---- Scelta della linea: il clic la sceglie, Canc toglie quel glissando soltanto.
  let tracciate = [], marcato = '';   // marcato: la sigla dell'accordo di partenza
  const sotto = (x, y) => tracciate.find((t) => x >= t.x0 && x <= t.x1 && Math.abs(t.f(x) - y) <= 5)?.chi ?? '';
  const segna = (chi) => { if (chi === marcato) return; marcato = chi; base.riquadro.livello.chiedi(); };
  function cancella_() {
    if (!marcato || base.scorrimento?.attivo) return false;
    const voci_ = voci(), slot = trovaSlot(base.testo()).mio, chi = marcato; segna('');
    for (const f of voci_) for (const t of slot ? tratti(f, slot) : []) if (sigla(t.testa) === chi) { base.azione(togli([[f, f.indexOf(t.da), f.indexOf(t.a)]], slot)); base.ridisegna(); return true; }
    return false;
  }
  const gesti = {
    giu(x, y, e) {
      if (e.button || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const chi = base.acceso ? sotto(x, y) : ''; if (chi) base.scegli([]);
      segna(chi); return !!chi;
    },
    muove: (x, y) => (base.acceso && sotto(x, y) ? 'pointer' : false),
    prima(e) { if (marcato && !/^(Backspace|Delete|Shift|Control|Alt|Meta)$/.test(e.key)) segna(''); return false; },
  };

  // ---- Disegno

  const rgba = (t, altro) => { const v = (t ?? '').split(' ').map(Number); return v.length >= 3 && v.every(Number.isFinite) ? `rgba(${v.slice(0, 3).map((c) => Math.round(c * 255))},${v[3] ?? 1})` : altro; };
  // Una nota senza testa rimasta senza il suo glissando (cancellato un estremo, messa una pausa in mezzo) sarebbe
  // invisibile: la pagina ne segna la testa in grigio, come Dorico per le teste nascoste. La musica non cambia.
  function orfane(c, s) {
    const coperte = new Set(s.tratti.flatMap((t) => t.mezzo.map((a) => a.id)));
    c.save(); c.strokeStyle = '#9a9a9a'; c.lineWidth = 1.2;
    for (const a of s.voci.flat()) if (!a.pausa && nascosto(a) && !coperte.has(a.id)) {
      const q = motore.posizioni(oggetto, a.id, a.id).accordi, sp = q.length && righi(a.voce, q)?.passo; if (!sp) continue;
      for (const [x, y] of q.find((p) => p.id === a.id)?.note ?? []) { c.beginPath(); c.ellipse(x, y, 1.25 * sp, .9 * sp, -0.35, 0, 2 * Math.PI); c.stroke(); }
    }
    c.restore();
  }
  function disegna(c, w, h) {
    tracciate = [];
    const s = leggiStato(); giro ||= setTimeout(avverti, 0); orfane(c, s); if (!s.tratti.length) return;
    const visti = s.tratti.map((t) => [t, misura(t)]).filter(([, g]) => g);
    // Altezze, teste e spaziatura non sono nella firma: si vedono dalle posizioni.
    const forma = visti.map(([, g]) => [g.A, ...g.mezzo, g.Z].map((p) => `${p.id},${p.note},${p.gambo},${p.alterazioni.length},${(p.x - g.A.x).toFixed(1)}`)).join('|');
    if (forma !== s.forma) { if (s.forma !== null) { leggiStato(true); } letto.forma = forma; attesa ||= setTimeout(correggi, 0); }
    const nero = rgba(motore.leggi(oggetto, 'notecolor'), '#000'), rosso = rgba(motore.leggi(oggetto, 'selectioncolor'), '#c00'), sfondo = rgba(motore.leggi(oggetto, 'bgcolor'), '#fff');
    const scelti = new Set(motore.accordi(oggetto, 0).filter((a) => a.scelto).map((a) => a.id));
    c.save(); c.beginPath(); c.rect((visti[0]?.[1].sinistra ?? 0) - 2, 0, w, h); c.clip();
    // Prima si copre ciò che bach ha disegnato per le note nascoste, poi si disegna: così nulla copre una linea.
    const segni = [];
    base.altroRigo?.disegnaPrima?.(c);
    for (const [t, g] of visti) t.mezzo.forEach((a, i) => copri(c, g, a, g.mezzo[i], sfondo, nero, scelti.has(a.id) ? rosso : nero, segni));
    for (const f of segni) f();
    // I tagli di tremolo stanno fra la punta del gambo e la linea: si ridisegnano prima delle linee.
    const fermi = new Map(); for (const [t, g] of visti) t.mezzo.forEach((a, i) => { const p = g.mezzo[i]; if (p.gambo) { const y = g.linee.map((f) => f(p.x)); fermi.set(a.id, p.gambo > 0 ? Math.min(...y) : Math.max(...y)); } });
    base.tremolo?.singoli?.(c, fermi);
    for (const [t, g] of visti) linea(c, t, g, scelti.has(t.da.id) || (marcato === sigla(t.testa) && !base.perImmagine) ? rosso : nero);
    c.restore();
  }
  const fuori = (g, y) => { const r = g.righi; if (y < r[0][0] - 1.5 * g.passo) return -1; if (y > r.at(-1)[1] + 1.5 * g.passo) return 1; return 0; };
  // Il taglio del Do centrale, fra i due righi del pianoforte: la sua altezza, se la nota è lì.
  const centrale = (g, y) => { for (let i = 1; i < g.righi.length; i++) { const q = g.righi[i - 1][1] + 2 * g.passo; if (Math.abs(y - q) < .5 * g.passo) return q; } return null; };
  const tagli = (g, y) => fuori(g, y) !== 0 || centrale(g, y) !== null;
  // Toglie una riga sottile allungandoci sopra ciò che bach ha disegnato appena da una parte e dall'altra:
  // così un gambo, una codetta, il rigo o un'altra voce che la incrociano restano. x, y: l'inizio della riga.
  function cancella(c, x, y, lungo, verticale = false) {
    const tela = base.riquadro.tela, d = c.getTransform().a, mezzo = Math.ceil(1.5 * d), [m, t] = verticale ? [x, y] : [y, x];   // m: di traverso; t: lungo la riga
    const q = Math.round((m + .5) * d), s = Math.round(t * d), l = Math.round(lungo * d); if (l < 1) return;
    c.save(); c.imageSmoothingEnabled = false;
    for (const da of [q - mezzo - 1, q + mezzo]) {
      if (da < 0 || da >= (verticale ? tela.width : tela.height + (tela.su ?? 0))) continue; const a = da < q ? q - mezzo : q;
      if (verticale) c.drawImage(tela, da, s - (tela.su ?? 0), 1, l, a / d, s / d, mezzo / d, l / d); else c.drawImage(tela, s, da - (tela.su ?? 0), l, 1, s / d, a / d, l / d, mezzo / d);
    }
    c.restore();
  }
  function copri(c, g, a, p, sfondo, nero, colore, segni) {
    const sp = 2 * g.passo, X = p.note[0][0], xg = p.gambo ? p.x : X, y = g.linee.map((f) => f(xg)), alto = Math.min(...y), basso = Math.max(...y);
    c.fillStyle = sfondo;
    // Il gambo si ferma alla linea più vicina alla punta: ciò che va oltre si toglie.
    if (p.gambo) { const fine = p.gambo > 0 ? p.note[0][1] : p.note.at(-1)[1], fino = p.gambo > 0 ? alto : basso; if (p.gambo * (fine - fino) > .5) cancella(c, p.x, Math.min(fine, fino) - (p.gambo < 0 ? .5 * sp : 0), Math.abs(fine - fino) + .5 * sp, true); }
    for (const [nx, ny] of p.note) {
      // Tagli addizionali: stanno a uno spazio l'uno dall'altro, fuori dal rigo.
      const lato = fuori(g, ny), riga = lato < 0 ? g.righi[0][0] : g.righi.at(-1)[1], taglio = (q) => { if (!g.altri.some(([a, b]) => q > a - 2 && q < b + 2)) cancella(c, nx - 1.25 * sp, q, 2.6 * sp);
        // Le due cancellature copiano da ciò che ha disegnato bach: dove si incrociano resterebbe un punto.
        if (p.gambo && p.gambo * ((p.gambo > 0 ? p.note[0][1] : p.note.at(-1)[1]) - q) > -.6 * sp && p.gambo * (q - (p.gambo > 0 ? alto : basso)) > -.3 * sp) c.fillRect(p.x - 2, q - 2.4, 4, 4.8);
      };   // le righe dell'altro rigo restano
      if (lato) for (let q = riga + lato * sp; lato * (ny - q) > -.3 * g.passo; q += lato * sp) taglio(q);
      const q = centrale(g, ny); if (q !== null) taglio(q);
      if (a.punti) {
        const [, y1] = g.righi.reduce((m, r) => (Math.abs((r[0] + r[1]) / 2 - ny) < Math.abs((m[0] + m[1]) / 2 - ny) ? r : m)), su = Math.round((y1 - ny) / g.passo) % 2 === 0 ? g.passo : 0;
        // Fuori dal rigo si toglie anche ciò che del punto è rimasto dove c'erano i tagli, senza toccare il rigo.
        let da = ny - su - (tagli(g, ny) ? .7 : .26) * sp, fino = ny - su + (tagli(g, ny) ? .7 : .38) * sp;
        for (const [r0, r1] of g.righi) { if (ny < r0) fino = Math.min(fino, r0 - .8); if (ny > r1) da = Math.max(da, r1 + 1.6); }
        c.fillRect(nx + .34 * sp, da, (.62 + .55 * (a.punti - 1)) * sp, fino - da);
      }
    }
    for (const [x0, y0, x1, y1] of p.alterazioni) {   // solo se nessuna altezza le evitava
      c.fillStyle = sfondo; c.fillRect(x0 - .5, y0 - .5, x1 - x0 + 1, y1 - y0 + 1); c.fillStyle = nero;
      for (const r of g.righi) for (let q = r[0]; q <= r[1] + .1; q += sp) if (q > y0 - 1 && q < y1 + 1) c.fillRect(x0 - .5, q - .5, x1 - x0 + 1, 1);
    }
    segni.push(() => {
      if (p.gambo) {   // una nota più corta della linea più vicina alla punta ci arriva
        // Un tratto disegnato da noi accanto al gambo di bach si vedrebbe come un segmento a parte.
        const fino = p.gambo > 0 ? alto : basso, punta = p.gambo > 0 ? p.note[0][1] : p.note.at(-1)[1], da = punta - 2 * Math.sign(p.gambo);
        if (p.gambo * (fino - da) > 0) {   // si allunga il gambo di bach, dove e quanto largo lo ha disegnato lui
          const s = gambo(g, p.x, punta, p.gambo); c.strokeStyle = colore; c.lineWidth = s.largo; c.beginPath(); c.moveTo(s.x, da); c.lineTo(s.x, fino); c.stroke();
        }
      }
      if (!a.punti) return;
      // Il punto sta dalla parte del gambo, nello spazio libero più vicino alla linea.
      const verso = p.gambo < 0 ? 1 : -1, xs = Array.from({ length: a.punti }, (_, n) => X + (.65 + .55 * n) * sp), y1 = g.righi.at(-1)[1];
      const limite = xs.map((x) => Math[verso < 0 ? 'min' : 'max'](...g.linee.map((f) => f(x)))).reduce((m, v) => (verso < 0 ? Math.min(m, v) : Math.max(m, v))) + verso * .5 * sp;
      const n = (y1 - g.passo - limite) / sp, yp = y1 - g.passo - (verso < 0 ? Math.ceil(n) : Math.floor(n)) * sp;
      c.fillStyle = colore; for (const x of xs) { c.beginPath(); c.arc(x, yp, .19 * sp, 0, 7); c.fill(); }
    });
  }
  // Centro e spessore del gambo di bach, letti dai punti di una riga a metà di uno spazio: lì non c'è nessun rigo né
  // taglio addizionale, che copiato accanto al gambo sembrerebbe una testa.
  let foglio;
  function gambo(g, x, punta, verso) {
    const passo = 2 * g.passo, r0 = g.righi[0][0]; let y = punta - 3 * verso;
    for (let t = 1; t <= 2 * passo; t += .5) { const q = punta - verso * t, f = ((((q - r0) / passo) % 1) + 1) % 1; if (Math.abs(f - .5) <= .2) { y = q; break; } }
    const tela = base.riquadro.tela, k = window.devicePixelRatio || 1, da = Math.round((x - 2) * k), l = Math.round(4 * k);
    // La riga si copia su un foglietto a parte: leggere spesso dallo score rallenta il browser, che avvisa.
    const f = (foglio ??= Object.assign(document.createElement('canvas'), { height: 1 }).getContext('2d', { willReadFrequently: true }));
    f.canvas.width = l; f.drawImage(tela, da, Math.round(y * k) - (tela.su ?? 0), l, 1, 0, 0, l, 1);
    const d = f.getImageData(0, 0, l, 1).data;
    let peso = 0, somma = 0;
    for (let i = 0; i < l; i++) { const q = (d[4 * i + 3] / 255) * (1 - (d[4 * i] + d[4 * i + 1] + d[4 * i + 2]) / 765); peso += q; somma += q * (i + .5); }
    return peso > .5 && peso < .75 * l ? { x: (da + somma / peso) / k, largo: peso / k } : { x, largo: 1 };
  }
  function linea(c, t, g, colore) {
    // Fra acciaccature teste e spazi sono piccoli: margini e spessore si riducono, o la linea quasi sparisce.
    const piccola = (a) => (a.grazia ? .6 : 1), sp = 2 * g.passo, da = sp * piccola(t.da), a = sp * piccola(t.a); c.strokeStyle = colore; c.lineWidth = Math.max(1.2, SPESSORE * Math.min(da, a));
    g.linee.forEach((f, l) => {
      const [ax, ay, aw] = g.A.note[l], [zx, zy, zw] = g.Z.note[arrivoDi(l, g.linee.length, t.incrocio)];
      // Oltre la testa, i suoi tagli addizionali e il suo punto; prima delle alterazioni e dei tagli dell'arrivo.
      let x0 = Math.max(ax + aw / 2, ...(tagli(g, ay) ? [ax + 1.1 * da] : []), ...(t.da.punti ? [ax + aw / 2 + (.85 + .55 * (t.da.punti - 1)) * da] : [])) + .3 * da;
      let x1 = Math.min(zx - zw / 2, ...(tagli(g, zy) ? [zx - .95 * a] : []), ...g.Z.alterazioni.map((r) => r[0])) - .3 * a;
      if (x1 - x0 < .6 * sp) { x0 = ax + aw / 2 + 1; x1 = Math.max(x0 + 1, Math.min(zx - zw / 2, ...g.Z.alterazioni.map((r) => r[0])) - 1); }   // note molto vicine
      c.beginPath(); c.moveTo(x0, f(x0));
      if (t.onda) {   // onde intere di uno spazio e mezzo, lungo la linea diritta
        const onde = Math.max(1, Math.round((x1 - x0) / (1.5 * sp))), passo = (x1 - x0) / onde, alta = .45 * sp;
        for (let k = 0; k < onde; k++) for (const [m, v] of [[.25, -1], [.75, 1]]) { const xm = x0 + (k + m) * passo, xf = x0 + (k + m + .25) * passo; c.quadraticCurveTo(xm, f(xm) + v * 2 * alta, xf, f(xf)); }
      } else c.lineTo(x1, f(x1));
      c.stroke();
      tracciate.push({ chi: sigla(t.testa), x0, x1, f });
    });
  }

  // ---- Suono

  const suono = creaSuono(base, () => leggiStato(true));
  if (base.ascolto) base.ascolto.modificatori.push(suono.modifica);
  const via = [() => { const m = base.ascolto?.modificatori, i = m?.indexOf(suono.modifica) ?? -1; if (i >= 0) m.splice(i, 1); }, motore.su('uscita', (o, n, t) => { if (o === oggetto && t.startsWith('play')) suono.daCapo(); }), base.riquadro?.livello?.aggiungi({ disegna }) ?? (() => {})];
  if (base.riquadro) for (const t of ['keydown', 'pointerdown']) { addEventListener(t, primaDi, true); via.push(() => removeEventListener(t, primaDi, true)); }

  via.push(() => clearTimeout(giro));

  // Per il MusicXML: i tratti per posto fra gli accordi (pause escluse) delle voci che hanno note.
  function perXml() {
    const s = leggiStato(true), voci = s.voci.map((f) => f.filter((a) => !a.pausa)).filter((f) => f.length);
    const tratti_ = s.tratti.map((t) => { const voce = voci.findIndex((f) => f[0].voce === t.da.voce), posto = (a) => voci[voce].findIndex((b) => b.misura === a.misura && b.indice === a.indice); return { voce, da: posto(t.da), a: posto(t.a), note: Math.min(t.da.note.length, t.a.note.length), incrocio: t.incrocio, tipo: t.onda ? 'wavy' : undefined }; });
    return { tratti: tratti_, quanti: voci.map((f) => f.length) };
  }
  const sotto_ = (x, y) => sotto(x, y);
  const g = { comanda, ondula, incrocia, incrociabili, sotto: sotto_, anticipo, gesti, cancellaScelto: cancella_, tracciate: () => tracciate, perXml, stato: () => leggiStato(true), correggi, modifica: suono.modifica, chiudi() { clearTimeout(attesa); via.forEach((f) => f()); fatti.delete(base); } };
  fatti.set(base, g); return g;
}

// ---- Un suono solo dalla nota di partenza alla fine di quella d'arrivo.
// La nota di partenza suona tutta la catena; le altre tacciono, perché sono già dentro quel suono. Se invece Play
// comincia a metà, la prima nota che bach manda suona ciò che resta. Si decide quando la nota sta per
// suonare: per questo durata, forza e curva sono scritte come funzioni.
function creaSuono(base, stato) {
  const { motore, oggetto, ascolto } = base; let catene = [];
  const PARI = 1, MUTA = .001;   // non zero: il pianoforte dell'ascolto non lo accetta
  function modifica(note, o) {
    if (o !== oggetto) return note; catene = [];
    const { tratti: tutti } = stato(); if (!tutti.length) return note;
    const esito = [...note], accordi = new Map();
    note.forEach((n, i) => { const k = `${n.voce} ${n.onset.toFixed(1)}`; if (!accordi.has(k)) accordi.set(k, []); accordi.get(k).push(i); });
    for (const l of accordi.values()) l.sort((a, b) => note[a].cents - note[b].cents);
    const trova = (a) => accordi.get(`${a.voce} ${a.onset.toFixed(1)}`) ?? [];
    // Tratti uno dopo l'altro sulla stessa linea fanno una catena sola.
    const aperte = new Map();   // id dell'accordo d'arrivo e linea -> catena
    for (const t of tutti) {
      const A = trova(t.testa), Z = trova(t.a), M = t.mezzo.map(trova), k = Math.min(A.length, Z.length);
      for (let l = 0; l < k; l++) {
        const z = arrivoDi(l, k, t.incrocio);
        const chiave = `${t.testa.id} ${l}`, catena = aperte.get(chiave) ?? { membri: [A[l]], passi: [], muti: new Set() }; aperte.delete(chiave);
        catena.passi.push({ parte: t.da.onset, arriva: t.a.onset, anticipo: t.anticipo, da: note[A[l]], a: note[Z[z]] });
        M.forEach((m, n) => {
          // Incrociate, a metà strada le linee si scambiano l'ordine d'altezza.
          const giu = t.incrocio && (n + 1) * 2 > M.length + 1 ? z : l;
          m.forEach((i, j) => { if (lineaDi(j, k) !== giu) return; if (j === giu) catena.membri.push(i); else catena.muti.add(i); });
        });
        catena.membri.push(Z[z]); aperte.set(`${t.a.id} ${z}`, catena); catene.push(catena);
      }
    }
    catene = [...new Set(catene)];
    for (const c of catene) {
      const da = note[c.membri[0]], z = note[c.membri.at(-1)], p = [[da.onset, da.cents]];
      for (const s of c.passi) {
        const prima = Math.min(s.anticipo, (s.arriva - s.parte) / 2);   // note brevi: metà del tempo resta al glissando
        if (s.parte > p.at(-1)[0]) p.push([s.parte, s.da.cents]);
        p.push([s.arriva - prima, s.a.cents]); if (prima) p.push([s.arriva, s.a.cents]);
      }
      const fine = Math.max(p.at(-1)[0] + 1, z.onset + z.durata); p.push([fine, z.cents]);
      Object.assign(c, { punti: p, fine, copre: -Infinity, chi: null, quando: null, ultimo: -Infinity });
      c.membri.forEach((i, n) => { esito[i] = membro(c, note[i], z, n); }); for (const i of c.muti) esito[i] = { ...note[i], vel: MUTA };
    }
    return esito;
  }
  // Una nota della catena suona da sola se nessuna di prima la copre.
  function tocca(c, n, primo) {
    const ora = motore.adesso(); if (c.chi === n && c.quando === ora) return c.esito;   // durata, forza e curva si chiedono una alla volta
    Object.assign(c, { chi: n, quando: ora }); const dopo = n.onset > c.ultimo; c.ultimo = n.onset;
    if (!primo && dopo && ora < c.copre - PARI) return c.esito = false;
    const da = Math.max(0, (ascolto?.oggetti.get(oggetto)?.partenza ?? 0) - n.onset);
    c.copre = ora + c.fine - n.onset - (da < n.durata ? da : 0); return c.esito = true;
  }
  function membro(c, n, z, posto) {
    const testa = posto === 0, suona = () => ascolto?.staSuonando(oggetto) ?? true, piano = () => ascolto?.oggetti.get(oggetto)?.suono === 'piano';
    // Il pianoforte non fa glissandi: tiene ogni nota visibile fino alla seguente.
    const visibile = testa || c.passi.some((s) => s.a === n), dopo = c.passi.find((s) => s.arriva > n.onset + PARI)?.arriva ?? n.onset + n.durata;
    const resta = [[n.onset, valore(c.punti, n.onset)], ...c.punti.filter(([t]) => t > n.onset + 1e-6)], D = c.fine - n.onset;
    const curva = resta.map(([t, y]) => [Math.min(1, (t - n.onset) / D), y - resta[0][1], 0]);
    return {
      ...n, cents: testa ? n.cents : resta[0][1],
      get vel() { return !suona() ? n.vel : piano() ? (visibile ? n.vel : MUTA) : tocca(c, n, testa) ? n.vel : MUTA; },
      get durata() { return !suona() ? n.durata : piano() ? dopo - n.onset : tocca(c, n, testa) ? D : n.durata; },
      get breakpoints() { return !suona() || piano() ? [] : curva; },
      get prolunga() { return suona() && !piano() ? z.prolunga : n.prolunga; }, get scende() { return suona() && !piano() ? z.scende : n.scende; },
    };
  }
  return { modifica, daCapo() { for (const c of catene) Object.assign(c, { copre: -Infinity, chi: null, quando: null, ultimo: -Infinity }); } };
}

export function attacca(base) {
  const g = creaGlissando(base), comando = (_, opzioni) => g.comanda(opzioni), b = barraDi(base);
  base.glissando = Object.assign(comando, { parte: g });
  const tolti = [base.aggiungiDisegno(g.gesti), base.aggiungiTasto('Backspace', g.cancellaScelto), base.aggiungiTasto('Delete', g.cancellaScelto)];
  const via = [base.offri('glissando', comando), () => { if (base.glissando === comando) delete base.glissando; }];
  // Il MusicXML di bach non ha questi glissandi: si aggiungono quando lo si esporta.
  if (base.chiavi?.xml) {
    const xml = (testo) => { const { tratti, quanti } = g.perXml(); return conGlissandi(testo, tratti, quanti); }, serve = () => g.perXml().tratti.length > 0;
    base.chiavi.xml.push(xml); base.chiavi.daCorreggere.push(serve);
    via.push(() => { for (const [l, f] of [[base.chiavi?.xml, xml], [base.chiavi?.daCorreggere, serve]]) { const i = l?.indexOf(f) ?? -1; if (i >= 0) l.splice(i, 1); } });
  }
  if (b) { const q = pulsante('Wavy gliss', 'Wavy or straight line for the selected glissandos', () => g.ondula()); b.prepend(q); via.push(() => q.remove()); }
  if (b) { const p = pulsante('Glissando', 'Glissando between the selected notes (or Shift+O, gliss)', () => g.comanda()); b.prepend(p); via.push(() => p.remove()); }
  return () => { [...via, ...tolti].forEach((f) => f()); g.chiudi(); };
}
