// chiavi-mostrate.js — SOLO per l'indagine. Cambi di chiave a metà brano sopra uno score di cbach.
// Lo score mostrato ha una chiave sola e le note spostate di gradi interi; i cambi sono marker di bach
// «chiave-F», quindi si salvano e si annullano con il resto. La musica vera si ricava sempre da lì.
const NOMI = 'CDEFGAB', BASSO = { G: 37, F: 25, Alto: 31, Tenor: 29 };
export const SEGNO = { G: ['\uE07A', 3, 'G', 2], F: ['\uE07C', 1, 'F', 4], Alto: ['\uE07B', 2, 'C', 3], Tenor: ['\uE07B', 1, 'C', 4] };
export function parse(t) { const k = t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s\[\]]+/g) ?? []; let i = 0; const f = () => { const a = []; while (i < k.length) { const x = k[i++]; if (x === '[') a.push(f()); else if (x === ']') return a; else a.push(x); } return a; }; return f(); }
export const S = (a) => (Array.isArray(a) ? `[ ${a.map(S).join(' ')} ]` : a);
const raz = (s) => { const [a, b = 1] = String(s).replace('-', '').split('/').map(Number); return a / b; };
const mossa = (nome, k) => nome.replace(/^([A-G])([^\d-]*)(-?\d+)/, (_, l, alt, o) => { const n = +o * 7 + NOMI.indexOf(l) + k; return NOMI[((n % 7) + 7) % 7] + alt + Math.floor(n / 7); });
export function spostaCorpo(corpo, base, cambi, verso) {
  const l = parse(corpo);
  l.slice(1).filter(Array.isArray).forEach((voce, v) => voce.filter(Array.isArray).forEach((mis, i) => {
    let t = 0; const giu = (x) => { for (const c of x) if (Array.isArray(c) && c[0] !== 'leveltype') { if (c[0] === 'g' || typeof c[0] !== 'string') { giu(c); continue; }
      const qui = cambi.filter((q) => q.v === v + 1 && (q.m < i + 1 || (q.m === i + 1 && raz(q.p) <= t + 1e-9))).at(-1)?.chiave ?? base, k = (BASSO[base] - BASSO[qui]) * verso;
      if (k) for (const n of c.slice(1)) if (Array.isArray(n)) { if (/^-?\d/.test(n[0])) throw Error(`clefs: note without a name (${n[0]})`); n[0] = mossa(n[0], k); }; t += raz(c[0]); } };
    giu(mis.slice(1)); }));
  return `score ${l.slice(1).map(S).join(' ')}`;
}
const cambiDa = (testa) => { const m = parse(testa).find((x) => Array.isArray(x) && x[0] === 'markers'); return (m ?? []).slice(1).filter((x) => /^chiave-/.test(x[1])).map(([[v, n, p], nome]) => ({ v: +v, m: +n, p, chiave: nome.slice(7) })).sort((a, b) => a.v - b.v || a.m - b.m || raz(a.p) - raz(b.p)); };

export async function creaChiavi(motore, riquadro, ascolto) {
  const { leggiBrano, unisci } = await import('/condividi.js'), { creaLivello } = await import('/livello.js'), { leggiNote, completa } = await import('/ascolto/note.js');
  const o = riquadro.oggetto, vero = motore.crea('score'), base = 'G'; motore.misura(vero, 1000, 200);
  const manda = (x, t) => { const r = motore.invia(x, 0, t); motore.avanza(0); if (r.esito) throw Error(r.errore); };
  // Dopo un trascinamento bach scriverebbe i midicents: per spostare di gradi servono i nomi (2 = sempre).
  const attr = 'outputpitchesgathered', prima = motore.leggi(o, attr); motore.cambia(o, attr, '2'); motore.cambia(vero, attr, '2');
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
  const chiedi = (t) => motore.chiedi(o, t)?.[0]?.[1], livello = riquadro.livello ??= creaLivello(riquadro); let disegnate = [];
  await document.fonts.load('28px Bravura', '\uE07A');
  livello.aggiungi({ disegna(c, W) { disegnate = []; const q = cambi(); if (!q.length) return; const N = parse(chiedi('dumpmeasurepixelpos')).slice(1), acc = motore.accordi(o, 0);
    for (const x of q) { const [[a], [y0, y1]] = N[x.v - 1][x.m - 1].map((r) => r.map(Number)), sp = (y1 - y0) / 4, voce = acc.filter((r) => r.voce === x.v), pos = motore.posizioni(o, voce[0].id, voce.at(-1).id), xx = Number(chiedi(`timetopixel [${x.v} ${x.m} ${raz(x.p) ? x.p : '1/100000'}]`).slice(6));
      const n = pos.accordi.length ? pos.accordi.reduce((u, r) => (Math.abs(r.note[0][0] - xx) < Math.abs(u.note[0][0] - xx) ? r : u)) : null, dx = raz(x.p) === 0 ? a - 2 : n ? Math.min(...n.alterazioni.map((r) => r[0]), n.note[0][0] - n.note[0][2] / 2) - 3 : xx; if (!n || dx < pos.sinistra + 8 || dx > W) continue;
      c.font = `${sp * 4}px Bravura`; c.textAlign = 'right'; c.fillStyle = '#000'; c.fillText(SEGNO[x.chiave][0], dx, y0 + SEGNO[x.chiave][1] * sp); disegnate.push([x.chiave, Math.round(dx)]); } } });
  // MusicXML: lo scrive bach dalla musica vera; qui si aggiungono solo i segni <clef>.
  function musicxml() {
    allinea(); manda(vero, 'exportxml /c.musicxml'); const t = motore.file.readFile('/c.musicxml', { encoding: 'utf8' }); motore.file.unlink('/c.musicxml'); const q = cambi(); let parte = 0;
    return t.replace(/<part\s[^>]*>[\s\S]*?<\/part>/g, (P) => { parte++; let m = 0, div = 1; return P.replace(/<measure[\s>][\s\S]*?<\/measure>/g, (M) => { m++; div = Number(/<divisions>(\d+)/.exec(M)?.[1] ?? div); let qui = q.filter((x) => x.v === parte && x.m === m), t0 = 0;
      return M.replace(/<note[\s>][\s\S]*?<\/note>/g, (n) => { let segni = ''; if (!/<chord\s*\/>/.test(n)) { while (qui.length && raz(qui[0].p) * 4 * div <= t0 + .01) { const s = SEGNO[qui.shift().chiave]; segni += `<attributes><clef><sign>${s[2]}</sign><line>${s[3]}</line></clef></attributes>`; } if (!/<grace/.test(n)) t0 += Number(/<duration>(\d+)/.exec(n)?.[1] ?? 0); } return segni + n; }); }); });
  }
  return { nomiPrima: prima, chiave, cambi, musicaVera, allinea, musicxml, vero, disegnate: () => disegnate, togliMarker: () => motore.cambia(o, 'showmarkers', '0') };
}
