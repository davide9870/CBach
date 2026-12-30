// segni-dinamici.js — con l'editor acceso dinamiche e forcelle le disegna la pagina, per catene, come in Dorico:
// bach le tiene tutte sulla stessa riga per tutto il brano (una nota bassa le abbassava tutte). I dati restano
// nello slot 20; quelle di bach si nascondono («showdynamics», «showhairpins»). Il posto lo decide disposizione.js.
// Una catena sono i segni uniti da forcelle: stanno su una riga sola, la più bassa che serve a uno di loro.
import { DISTANZE, taglia } from './disposizione.js';
import { allaFine, segnoScritto } from './testi.js';
import { piu } from './base.js';
import { numeri, paroleDi } from './simboli.js';
import { leggiFermo } from '../script/llll.js';
import { gruppi, secondi } from './righi.js';

// Un rigo di una voce cantata: ha il testo, o si chiama come una voce (non «Alto Sax» né «Tenor Trombone»).
const VOCE = /^(soprano|mezzo([ -]?soprano)?|contralto|alto|tenore?|baritono?e?|basso|bass|voce|voice|canto)( ?(\d+|[ivx]+))?$/i;

// Le lettere nel font (SMuFL). Il resto è una parola, in corsivo.
const LETTERE = { p: '\uE520', m: '\uE521', f: '\uE522', r: '\uE523', s: '\uE524', z: '\uE525', n: '\uE526' };
const LARGA = 1.15;   // larghezza media di una lettera, in spazi: per il posto, prima di disegnare
const APERTE = ['<', '<<', '>'];
const DI_BACH = 3;   // dove bach tiene una dinamica: la base delle lettere, in spazi sotto il rigo (dinamiche.js)

// Le voci con le dinamiche sopra il rigo, come in Dorico: quelle cantate e il rigo sotto di uno strumento a due righi
// (lì stanno fra i due righi).
export function vociSopra(base) {
  const { motore, oggetto } = base;
  const nomi = String(motore.leggi(oggetto, 'voicenames') ?? '').match(/\[[^\[\]]*\]|"[^"]*"|\S+/g) ?? [];
  const nome = (v) => (nomi[v] ?? '').replace(/^[\[" ]+|[\]" ]+$/g, '').replace(/^"|"$/g, '');
  const parti = (motore.leggi(oggetto, 'numparts') ?? '').split(/\s+/).map(Number).filter((n) => n > 0), da = []; let v = 0;
  for (const n of parti) { da.push(v); v += n; }
  const bassi = secondi(gruppi((motore.chiedi(oggetto, 'dump markers') ?? []).map(([, t]) => t).join(' ')), (q) => nome(da[q - 1]));
  const out = new Set();
  for (const q of bassi) if (da[q - 1] !== undefined) for (let i = 0; i < parti[q - 1]; i++) out.add(da[q - 1] + i + 1);
  base.musica().forEach((voce, i) => {
    if (VOCE.test(nome(i)) || voce.some((m) => m.accordi.some((a) => String([a.slot.get(21) ?? []].flat(9).join(' ')).replace(/[`"\u00a0\s]/g, '')))) out.add(i + 1);
  });
  return out;
}
export function creaDinamiche(base) {
  const { motore, oggetto } = base;
  let catene = [];
  const quota = (s) => (s[0] === 'auto' ? 0 : Math.min(1, Number(s[0]) || 0));
  const scritta = (s) => (s[1] === '|' || s[1] === '_' || s[1] === '=' ? '' : s[1]);
  const larga = (t) => (t === 'o' ? .8 : t.length * LARGA);

  // La y della base comune di una catena.
  const riga = (p) => (p.catena.sopra ? p.q.y0 - p.catena.D * p.sp : p.q.y1 + p.catena.D * p.sp);

  // Le catene del brano, senza posti: [{ voce, chiave, segni: [{ a, id, r, testo, forcella }] , D }].
  function leggi() {
    const suoi = Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce), l = [], np = numeri(motore.chiedi(oggetto, 'dump header')?.[0]?.[1] ?? '').parole;
    const alte = vociSopra(base);
    base.musica().forEach((v, iv) => {
      const accordi = v.flatMap((m) => m.accordi).filter((a) => !a.pausa), segni = [];
      accordi.forEach((a, k) => {
        const w = paroleDi(a, np);
        for (const s of (a.slot.get(20) ?? []).map(segnoScritto)) segni.push({ ...(allaFine(s) ? {} : w), a, id: suoi.get(iv + 1)?.[k]?.id, r: allaFine(s) ? 1 : quota(s), testo: scritta(s), forcella: APERTE.includes(s[2]) ? s[2] : '', t: a.misura * 1000 + a.posizione[0] / a.posizione[1] + (allaFine(s) ? 1 : quota(s)) * a.durata[0] / a.durata[1] });
      });
      segni.sort((p, q) => p.t - q.t || p.r - q.r);
      const ultimo = accordi.at(-1);
      let ora = null;
      for (const x of segni) {
        if (!ora) l.push(ora = { voce: iv + 1, chiave: `${iv + 1} ${x.t}`, segni: [], sopra: alte.has(iv + 1), D: DISTANZE[alte.has(iv + 1) ? 'dinamicaSopra' : 'dinamica'].minimo });
        ora.segni.push(x);
        if (!x.forcella) ora = null;
      }
      // Una forcella senza un segno dopo arriva alla fine dell'ultima nota.
      if (ora && ultimo) ora.segni.push({ a: ultimo, id: suoi.get(iv + 1)?.[accordi.length - 1]?.id, r: 1, testo: '', forcella: '', coda: true });
    });
    return (catene = l);
  }

  // I posti di adesso, in pixel: [{ catena, q, sp, lettere: [{ x, testo, w }], forcelle: [{ x0, x1, tipo }] }].
  // In un brano lungo si chiedono più volte per disegno: si rifanno solo se bach o le catene sono cambiati.
  let fatti = null;
  function posti() {
    const v = motore.versione; if (v !== undefined && fatti?.v === v && fatti.c === catene) return fatti.l;
    const l = calcola(); fatti = { v: motore.versione, c: catene, l }; return l;
  }
  function calcola() {
    // Le x delle teste di una voce in una domanda sola, e il rigo di ogni misura: in un brano lungo una domanda per
    // ogni segno («timetopixel», «posizioni») pesava su ogni modifica.
    const teste = new Map(), voci = new Map(); let suoi = null;
    const testa = (voce, id) => {
      if (!voci.has(voce)) {
        suoi ??= Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce);
        const l = suoi.get(voce); voci.set(voce, l);
        if (l?.length) for (const q of motore.posizioni(oggetto, l[0].id, l.at(-1).id).accordi) teste.set(q.id, q.note[0]?.[0]);
      }
      return teste.get(id);
    };
    const righi = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1);
    const out = [];
    for (const c of catene) {
      const punti = c.segni.map((x) => {
        const rigo = righi[x.a.voce - 1]?.[x.a.misura - 1]?.[1], qui = x.r === 0 && rigo ? testa(x.a.voce, x.id) : undefined;
        const q = qui !== undefined ? { x: qui, y0: Number(rigo[0]), y1: Number(rigo[1]) } : base.posto({ voce: x.a.voce, misura: x.a.misura, posizione: x.r ? piu(x.a.posizione, [Math.round(x.r * x.a.durata[0] * 1000), x.a.durata[1] * 1000]) : x.a.posizione });
        if (!q) return null;
        const sp = (q.y1 - q.y0) / 4;
        // In testa: sotto la sua nota. In fondo: poco prima della fine.
        return { ...x, q, sp, x: x.r === 0 ? qui ?? testa(x.a.voce, x.id) ?? q.x : x.r >= 1 ? q.x - 1.5 * sp : q.x };
      });
      if (punti.some((p) => !p)) continue;
      const { q, sp } = punti[0], lettere = [], forcelle = [];
      punti.forEach((p, i) => {
        const w = p.testo ? larga(p.testo) * sp : 0;
        if (p.testo) lettere.push({ x: p.x, testo: p.testo, w, prima: p.prima, dopo: p.dopo, sp });
        const d = punti[i + 1]; if (!p.forcella || !d) return;
        const da = p.x + (w ? w / 2 + .5 * sp : 0), a = d.testo ? d.x - larga(d.testo) * sp / 2 - .5 * sp : d.coda ? d.x + 1.5 * sp : d.x;
        forcelle.push({ x0: da, x1: Math.max(a, da + 3 * sp), tipo: p.forcella });
      });
      out.push({ catena: c, q, sp, lettere, forcelle });
    }
    return out;
  }
  // I pezzi di una catena per disposizione.js.
  const { lettere: L, forcella: F } = DISTANZE;
  const pezzi = (p) => [
    ...p.lettere.map((s) => ({ x0: s.x - s.w / 2 - (s.prima ? (s.prima.length * .95 + .5) * s.sp : 0), x1: s.x + s.w / 2 + (s.dopo ? (s.dopo.length * .95 + .5) * s.sp : 0), su: L.su, giu: L.giu })),
    ...p.forcelle.map((f) => ({ x0: f.x0, x1: f.x1, su: F.meta - F.centro, giu: F.meta + F.centro })),
  ];
  // Di quanti pixel la catena sotto il punto (voce, x) è scesa dal posto normale: per chi la prende con il mouse.
  function giu(voce, x) {
    let meglio = null;
    for (const p of posti()) {
      if (p.catena.voce !== voce) continue;
      const xs = pezzi(p).flatMap((z) => [z.x0, z.x1]); if (!xs.length) continue;
      const d = Math.max(Math.min(...xs) - x, x - Math.max(...xs), 0);
      // Di quanto la base della catena sta sotto quella di una dinamica al suo posto normale (negativo: sta sopra).
      if (d <= 3 * p.sp && (!meglio || d < meglio.d)) meglio = { d, giu: riga(p) - (p.q.y1 + DI_BACH * p.sp) };
    }
    return meglio?.giu ?? 0;
  }

  function disegna(ctx, larghezza) {
    const colore = (motore.leggi(oggetto, 'textcolor') ?? '').split(' ').map(Number);
    ctx.fillStyle = ctx.strokeStyle = colore.length >= 3 && colore.every(Number.isFinite) ? `rgb(${colore.slice(0, 3).map((v) => Math.round(v * 255))})` : '#000';
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const tutti = posti(); if (!tutti.length) return;
    ctx.save(); const inizio = taglia(motore, oggetto, ctx, tutti[0].sp);
    for (const p of tutti) {
      const { sp } = p, y = riga(p);
      for (const s of p.lettere) {
        if (s.x + s.w + 8 * sp < inizio || s.x - s.w > larghezza + 8 * sp) continue;   // chi esce si taglia a poco a poco
        if (s.testo === 'o') { ctx.lineWidth = .13 * sp; ctx.beginPath(); ctx.arc(s.x, y + F.centro * sp, .35 * sp, 0, 2 * Math.PI); ctx.stroke(); continue; }
        const glifi = [...s.testo].every((c) => LETTERE[c]);
        ctx.font = glifi ? `${4 * sp}px Bravura` : `italic ${2.1 * sp}px "Times New Roman", serif`;
        const t = glifi ? [...s.testo].map((c) => LETTERE[c]).join('') : s.testo;
        const w = ctx.measureText(t).width;
        ctx.fillText(t, s.x - w / 2, y);
        if (s.prima || s.dopo) {
          ctx.font = `italic ${2.1 * sp}px "Times New Roman", serif`;
          if (s.prima) ctx.fillText(s.prima, s.x - w / 2 - ctx.measureText(s.prima).width - .5 * sp, y);
          if (s.dopo) ctx.fillText(s.dopo, s.x + w / 2 + .5 * sp, y);
        }
      }
      ctx.lineWidth = Math.max(1, .13 * sp);
      for (const f of p.forcelle) {
        if (f.x1 < 0 || f.x0 > larghezza) continue;
        const c = y + F.centro * sp, chiusa = F.meta * sp, [a0, a1] = f.tipo === '>' ? [chiusa, 0] : [0, chiusa];
        ctx.beginPath();
        for (const v of [-1, 1]) {
          ctx.moveTo(f.x0, c + v * a0);
          if (f.tipo === '<<') ctx.quadraticCurveTo(f.x0 + .75 * (f.x1 - f.x0), c + v * a1 * .4, f.x1, c + v * a1); else ctx.lineTo(f.x1, c + v * a1);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Quelle di bach si spengono con l'editor acceso, e tornano com'erano quando si spegne.
  const prima = {};
  function nascondi(si) {
    for (const n of ['showdynamics', 'showhairpins']) {
      if (si) { if (motore.leggi(oggetto, n) !== '0') { prima[n] ??= motore.leggi(oggetto, n); motore.cambia(oggetto, n, '0'); } }
      else if (prima[n] !== undefined) { motore.cambia(oggetto, n, prima[n]); delete prima[n]; }
    }
  }
  return { leggi, posti, pezzi, riga, giu, disegna, nascondi, catene: () => catene };
}
