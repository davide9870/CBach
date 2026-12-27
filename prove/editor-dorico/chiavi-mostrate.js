// chiavi-mostrate.js — SOLO per l'indagine. Cambi di chiave a metà brano sopra uno score di cbach.
// Lo score mostrato ha una chiave sola e le note spostate di gradi interi; i cambi sono marker di bach
// «chiave-F», quindi si salvano e si annullano con il resto. La musica vera si ricava sempre da lì.
const NOMI = 'CDEFGAB', BASSO = { G: 37, F: 25, Alto: 31, Tenor: 29 };
export const SEGNO = { G: ['\uE07A', 3, 'G', 2], F: ['\uE07C', 1, 'F', 4], Alto: ['\uE07B', 2, 'C', 3], Tenor: ['\uE07B', 1, 'C', 4] };
export function parse(t) { const k = t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s\[\]]+/g) ?? []; let i = 0; const f = () => { const a = []; while (i < k.length) { const x = k[i++]; if (x === '[') a.push(f()); else if (x === ']') return a; else a.push(x); } return a; }; return f(); }
export const S = (a) => (Array.isArray(a) ? `[ ${a.map(S).join(' ')} ]` : a);
const raz = (s) => { const [a, b = 1] = String(s).replace('-', '').split('/').map(Number); return a / b; };
const mossa = (nome, k) => nome.replace(/^([A-G])([^\d-]*)(-?\d+)/, (_, l, alt, o) => { const n = +o * 7 + NOMI.indexOf(l) + k; return NOMI[((n % 7) + 7) % 7] + alt + Math.floor(n / 7); });
// Spazio davanti a una chiave: testo cantato invisibile (slot 21) sull'accordo di prima, con lyricsaffectspacing. Al ritorno si toglie.
const VUOTO = `"${'\u00a0'.repeat(12)}"`, eVuoto = (s) => Array.isArray(s) && s[0] === '21' && /^"?\u00a0+"?$/.test(s[1]);
function spazio(foglie, cambi, verso) {
  for (const f of foglie) for (const n of f.note) { const s = n.find((x) => Array.isArray(x) && x[0] === 'slots'); if (!s) continue; const i = s.findIndex(eVuoto); if (i > 0) s.splice(i, 1); if (s.length === 1) n.splice(n.indexOf(s), 1); }
  if (verso > 0) for (const q of cambi) { const f = foglie.filter((x) => x.m < q.m || (x.m === q.m && x.t < raz(q.p) - 1e-9)).at(-1); const n = f?.note[0]; if (!n) continue;
    let s = n.find((x) => Array.isArray(x) && x[0] === 'slots'); if (!s) n.splice(n.length > 3 ? n.length - 1 : n.length, 0, s = ['slots']); if (!s.some((x) => x[0] === '21')) s.push(['21', VUOTO]); }
}
export function spostaCorpo(corpo, base, cambi, verso) {
  const l = parse(corpo);
  l.slice(1).filter(Array.isArray).forEach((voce, v) => { const foglie = []; voce.filter(Array.isArray).forEach((mis, i) => {
    let t = 0; const giu = (x) => { for (const c of x) if (Array.isArray(c) && c[0] !== 'leveltype') { if (c[0] === 'g' || typeof c[0] !== 'string') { giu(c); continue; }
      const qui = cambi.filter((q) => q.v === v + 1 && (q.m < i + 1 || (q.m === i + 1 && raz(q.p) <= t + 1e-9))).at(-1)?.chiave ?? base, k = (BASSO[base] - BASSO[qui]) * verso;
      foglie.push({ m: i + 1, t, note: c.slice(1).filter(Array.isArray) });
      if (k) for (const n of c.slice(1)) if (Array.isArray(n)) { if (/^-?\d/.test(n[0])) throw Error(`clefs: note without a name (${n[0]})`); n[0] = mossa(n[0], k); }; t += raz(c[0]); } };
    giu(mis.slice(1)); }); spazio(foglie, cambi.filter((q) => q.v === v + 1), verso); });
  return `score ${l.slice(1).map(S).join(' ')}`;
}
const cambiDa = (testa) => { const m = parse(testa).find((x) => Array.isArray(x) && x[0] === 'markers'); return (m ?? []).slice(1).filter((x) => /^chiave-/.test(x[1])).map(([[v, n, p], nome]) => ({ v: +v, m: +n, p, chiave: nome.slice(7) })).sort((a, b) => a.v - b.v || a.m - b.m || raz(a.p) - raz(b.p)); };

export async function creaChiavi(motore, riquadro, ascolto) {
  const { leggiBrano, unisci } = await import('/condividi.js'), { creaLivello } = await import('/livello.js'), { leggiNote, completa } = await import('/ascolto/note.js');
  const o = riquadro.oggetto, vero = motore.crea('score'), base = 'G'; motore.misura(vero, 1000, 200);
  const manda = (x, t) => { const r = motore.invia(x, 0, t); motore.avanza(0); if (r.esito) throw Error(r.errore); };
  // Dopo un trascinamento bach scriverebbe i midicents: per spostare di gradi servono i nomi (2 = sempre).
  const attr = 'outputpitchesgathered', prima = motore.leggi(o, attr); motore.cambia(o, attr, '2'); motore.cambia(vero, attr, '2');
  for (const [a, x] of [['lyricsaffectspacing', '2'], ['showlyricswordextensions', '0'], ['lyricsalignment', '1'], ['legend', '0']]) motore.cambia(o, a, x);
  const cambi = () => cambiDa(leggiBrano(motore, o).intestazione);
  const musicaVera = () => { const b = leggiBrano(motore, o); return unisci({ ...b, corpo: spostaCorpo(b.corpo, base, cambiDa(b.intestazione), -1) }); };
  const allinea = () => { manda(vero, musicaVera()); return leggiBrano(motore, vero).corpo; };
  // Un cambio di chiave: la musica vera non cambia, lo score mostrato si riscrive in un messaggio solo.
  function chiave(v, m, p, nome) {
    const corpo = leggiBrano(motore, o), veri = spostaCorpo(corpo.corpo, base, cambiDa(corpo.intestazione), -1), l = parse(corpo.intestazione); let k = l.find((x) => Array.isArray(x) && x[0] === 'markers'); if (!k) l.push(k = ['markers']);
    const via = k.findIndex((x) => Array.isArray(x) && /^chiave-/.test(x[1]) && +x[0][0] === v && +x[0][1] === m && raz(x[0][2]) === raz(p)); if (via > 0) k.splice(via, 1); if (nome) k.push([[String(v), String(m), p], `chiave-${nome}`, 'none']);
    const testa = l.map(S).join(' '); manda(o, unisci({ intestazione: testa, corpo: spostaCorpo(veri, base, cambiDa(testa), 1) }));
  }
  ascolto.modificatori.unshift((note, x) => { if (x !== o) return note; allinea();
    const giuste = completa(motore.note(vero).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t))); if (giuste.length !== note.length) throw Error('clefs: the notes do not match');
    return note.map((n, i) => ({ ...n, cents: giuste[i].cents, breakpoints: giuste[i].breakpoints })); });
  const chiedi = (t) => motore.chiedi(o, t)?.[0]?.[1], livello = riquadro.livello ??= creaLivello(riquadro); let disegnate = [], inizio = null;
  await document.fonts.load('28px Bravura', '\uE07A');
  livello.aggiungi({ disegna(c, W) { disegnate = []; inizio = null; const q = cambi(); if (!q.length) return; const N = parse(chiedi('dumpmeasurepixelpos')).slice(1), acc = motore.accordi(o, 0);
    for (const v of new Set(q.map((x) => x.v))) { const suoi = acc.filter((r) => r.voce === v), sin = motore.posizioni(o, suoi[0].id, suoi.at(-1).id).sinistra ?? 0, prima = q.filter((x) => x.v === v && Number(chiedi(`timetopixel [${v} ${x.m} ${raz(x.p) ? x.p : '1/100000'}]`).slice(6)) < sin + 14).at(-1); if (!prima) continue;
      const [y0, y1] = N[v - 1][0][1].map(Number), sp = (y1 - y0) / 4, g = SEGNO[prima.chiave]; inizio = prima.chiave; if (g === SEGNO.G) continue;
      c.fillStyle = '#fff'; c.fillRect(4, y0 - 2 * sp, 3.6 * sp, 9 * sp); c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(6, y0 + i * sp); c.lineTo(4 + 3.7 * sp, y0 + i * sp); c.stroke(); }
      c.font = `${sp * 4}px Bravura`; c.textAlign = 'left'; c.fillText({ G: '\uE050', F: '\uE062', C: '\uE05C' }[g[2]], 7, y0 + g[1] * sp); }
    for (const x of q) { const [[a], [y0, y1]] = N[x.v - 1][x.m - 1].map((r) => r.map(Number)), sp = (y1 - y0) / 4, voce = acc.filter((r) => r.voce === x.v), pos = motore.posizioni(o, voce[0].id, voce.at(-1).id), xx = Number(chiedi(`timetopixel [${x.v} ${x.m} ${raz(x.p) ? x.p : '1/100000'}]`).slice(6));
      const n = pos.accordi.length ? pos.accordi.reduce((u, r) => (Math.abs(r.note[0][0] - xx) < Math.abs(u.note[0][0] - xx) ? r : u)) : null, dx = raz(x.p) === 0 ? a - 2 : n ? Math.min(...n.alterazioni.map((r) => r[0]), n.note[0][0] - n.note[0][2] / 2) - 3 : xx; if (!n || dx < pos.sinistra + 8 || dx > W) continue;
      c.font = `${sp * 4}px Bravura`; c.textAlign = 'right'; c.fillStyle = '#000'; c.fillText(SEGNO[x.chiave][0], dx, y0 + SEGNO[x.chiave][1] * sp); disegnate.push([x.chiave, Math.round(dx)]); } } });
  // Trascinamento dopo un cambio di chiave: i semitoni si contano sulla nota vera. Prima del cambio lo fa bach.
  const SEMI = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], ALT = { '': 0, '#': 1, b: -1, x: 2, bb: -2 };
  const semi = (n) => { const [, l, a, k] = /^([A-G])([^\d-]*)(-?\d+)/.exec(n); return +k * 12 + [0, 2, 4, 5, 7, 9, 11][NOMI.indexOf(l)] + ALT[a]; }, nome = (k) => SEMI[((k % 12) + 12) % 12] + Math.floor(k / 12);
  function nota(x, y) { const l = parse(leggiBrano(motore, o).corpo), acc = motore.accordi(o, 0), q = cambi(); let i = 0, trovata = null;
    l.slice(1).filter(Array.isArray).forEach((voce, v) => { const suoi = acc.filter((r) => r.voce === v + 1), pos = suoi.length ? motore.posizioni(o, suoi[0].id, suoi.at(-1).id).accordi : []; voce.filter(Array.isArray).forEach((mis, m) => { let t = 0, a = 0;
      const giu = (z) => { for (const c of z) if (Array.isArray(c) && c[0] !== 'leveltype') { if (typeof c[0] !== 'string') { giu(c); continue; } if (c[0] === 'g') { giu(c); continue; } a++; const note = c.slice(1).filter(Array.isArray); if (note.length) { const p = pos.find((r) => r.id === acc[i].id); i++;
        p?.note.forEach(([nx, ny, w], k) => { if (Math.abs(nx - x) <= w * .7 && Math.abs(ny - y) <= 4.5) { const qui = q.filter((r) => r.v === v + 1 && (r.m < m + 1 || (r.m === m + 1 && raz(r.p) <= t + 1e-9))).at(-1)?.chiave ?? base; const nomi = note.map((n) => n[0]).sort((u, w) => semi(u) - semi(w)); const ord = p.note.map((r) => r[1]).sort((u, w) => w - u).indexOf(ny); trovata = { v: v + 1, m: m + 1, a, k: ord + 1, mostrata: nomi[ord], grado: BASSO[base] - BASSO[qui] }; } }); } t += raz(c[0]); } };
      giu(mis.slice(1)); }); }); return trovata; }
  let presa = null, legenda = null;
  livello.aggiungi({
    giu(x, y, e) { if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.button) return false; const n = nota(x, y); if (!n || !n.grado) return false; const N = parse(chiedi('dumpmeasurepixelpos')).slice(1)[0][0][1].map(Number);
      presa = { ...n, y, sp: (N[1] - N[0]) / 4, da: semi(mossa(n.mostrata, -n.grado)), passi: 0, ora: null }; manda(o, 'unsel all'); manda(o, `sel note ${n.v} ${n.m} ${n.a} ${n.k}`); return true; },
    trascina(x, y) { if (!presa) return; const k = presa.da + Math.round((presa.y - y) / (presa.sp / 2) * 12 / 7); if (k === (presa.ora ?? presa.da)) return; manda(o, `pitch = ${mossa(nome(k), presa.grado)}`); if (presa.passi++) manda(o, 'droplastundo'); presa.ora = k; legenda = nome(k); },
    su() { presa = null; },
    muove(x, y) { const n = nota(x, y), t = n ? mossa(n.mostrata, -n.grado) : null; if (t !== legenda) { legenda = t; livello.chiedi(); } return false; },
    // Il nome giusto al posto della legenda di bach; Do centrale = C4 nei nomi mostrati.
    disegna(c, W, H) { if (legenda) { c.font = '12px sans-serif'; c.textAlign = 'right'; c.fillStyle = '#777'; c.fillText(legenda.replace(/-?\d+$/, (k) => k - 1), W - 10, H - 22); } },
  });
  // MusicXML: lo scrive bach dalla musica vera; qui si aggiungono solo i segni <clef>.
  function musicxml() {
    allinea(); manda(vero, 'exportxml /c.musicxml'); const t = motore.file.readFile('/c.musicxml', { encoding: 'utf8' }); motore.file.unlink('/c.musicxml'); const q = cambi(); let parte = 0;
    return t.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => { parte++; let m = 0, div = 1; return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => { m++; div = Number(/<divisions>(\d+)/.exec(M)?.[1] ?? div); let qui = q.filter((x) => x.v === parte && x.m === m), t0 = 0;
      return M.replace(/<note[\s>][\s\S]*?<\/note>/g, (n) => { let segni = ''; if (!/<chord\s*\/>/.test(n)) { while (qui.length && raz(qui[0].p) * 4 * div <= t0 + .01) { const s = SEGNO[qui.shift().chiave]; segni += `<attributes><clef><sign>${s[2]}</sign><line>${s[3]}</line></clef></attributes>`; } if (!/<grace/.test(n)) t0 += Number(/<duration>(\d+)/.exec(n)?.[1] ?? 0); } return segni + n; }); }); });
  }
  return { nomiPrima: prima, chiave, cambi, musicaVera, allinea, musicxml, vero, disegnate: () => disegnate, inizio: () => inizio, legenda: () => legenda, nota, togliMarker: () => motore.cambia(o, 'showmarkers', '0') };
}
