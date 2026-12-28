// clic.js — Cmd clic su una nota la aggiunge alla scelta, o la toglie dalla scelta, come in Dorico.
// In bach la cancellerebbe. Conta anche il gambo e poco intorno alla testa.
// Sul vuoto Cmd clic non fa nulla: in bach aggiunge misure, e basta mancare di poco una nota. Trascinando
// dal vuoto aggiunge alla scelta le note del riquadro. bach lì apre il suo «dilation rectangle», che resta
// aperto e sposta le altezze al gesto dopo: non si apre nemmeno premendo Cmd a trascinamento cominciato.
// Sulle pause, sugli altri segni di bach e con uno slot aperto Cmd clic resta quello di bach.
import { leggi } from '../script/llll.js';
const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');
const MUOVE = 1, CMD = 2;   // numeri di interazione.js

export function attacca(base) {
  const { motore, oggetto, riquadro } = base, tela = riquadro?.tela;
  if (!tela) return () => {};
  const conCmd = (e) => (MAC ? e.metaKey : e.ctrlKey);

  // Le teste sullo schermo: { voce, i (fra gli accordi della voce), nota, x, y, largo }.
  function teste() {
    const l = [];
    for (const [voce, suoi] of Map.groupBy(motore.accordi(oggetto, 0), (a) => a.voce)) {
      const dove = new Map(motore.posizioni(oggetto, suoi[0].id, suoi.at(-1).id).accordi.map((a) => [a.id, a]));
      suoi.forEach((a, i) => dove.get(a.id)?.note.forEach(([x, y, largo], k) => l.push({ voce, i, nota: k + 1, x, y, largo })));
    }
    // Una nota con la testa nascosta (dentro un glissando) ha larghezza 0: vale quella delle altre, altrimenti
    // il clic non la troverebbe e arriverebbe a bach, che la cancella.
    const misura = l.reduce((m, t) => Math.max(m, t.largo), 0) || 8;
    for (const t of l) t.largo ||= misura;
    return l;
  }
  function sotto(l, x, y) {
    let meglio = null, d = Infinity;
    for (const t of l) {
      const dx = Math.abs(t.x - x) / t.largo, dy = Math.abs(t.y - y) / t.largo; if (dx > 1.2 || dy > 3.4) continue;   // un gambo è lungo circa tre teste
      const q = Math.hypot(dx, dy); if (q < d) { d = q; meglio = t; }
    }
    return meglio;
  }
  function suPausa(x, y, largo) {
    const voci = leggi(motore.chiedi(oggetto, 'dumpnotepixelpos')?.[0]?.[1] ?? '').slice(1);
    return voci.flat(2).some((a) => Array.isArray(a) && !a[2]?.length && Math.abs(a[0] - x) < largo && Math.abs(a[1] - y) < largo * 2);
  }
  // Che cosa c'è sotto il puntatore lo dice bach, con il cursore che sceglie.
  const cursore = (x, y, mod) => { motore.mouse(oggetto, MUOVE, x, y, 0, mod, 0, 0); motore.avanza(0); return tela.style.cursor; };
  const slotAperto = (l) => { const { clientWidth: w, clientHeight: h } = tela, viste = l.filter((t) => t.x > 0 && t.x < w && t.y > 0 && t.y < h).slice(0, 8); return viste.length > 0 && !viste.some((t) => cursore(t.x, t.y, 0).includes('cursor_note')); };

  // Da { voce, i, nota } a ciò che capisce base.scegli.
  function cambia(l, commuta) {
    const musica = base.musica(), scritti = new Map(), scelti = base.scelta().map(({ voce, misura, indice, note }) => ({ voce, misura, indice, note: [...note] }));
    for (const t of l) {
      if (!scritti.has(t.voce)) scritti.set(t.voce, musica[t.voce - 1].flatMap((m, k) => m.accordi.filter((a) => !a.pausa).map((a) => ({ misura: k + 1, indice: a.indice, quante: a.note.length }))));
      const a = scritti.get(t.voce)[t.i]; if (!a) continue;
      const suo = scelti.find((s) => s.voce === t.voce && s.misura === a.misura && s.indice === a.indice);
      if (!suo) { scelti.push({ voce: t.voce, misura: a.misura, indice: a.indice, note: [t.nota] }); continue; }
      const note = suo.note.length ? suo.note : Array.from({ length: a.quante }, (_, k) => k + 1), ha = note.includes(t.nota);
      suo.note = ha ? (commuta ? note.filter((k) => k !== t.nota) : note) : [...note, t.nota].sort((p, q) => p - q);
      if (!suo.note.length) scelti.splice(scelti.indexOf(suo), 1);
    }
    base.scegli(scelti); base.ridisegna();
  }

  let zona = null, vuoto = false;
  const via = base.aggiungiDisegno({
    giu(x, y, e) {
      vuoto = false; if (e.button !== 0) return false;
      if (!conCmd(e)) { vuoto = cursore(x, y, 0) === 'default'; return false; }
      if (e.altKey || e.shiftKey || (MAC && e.ctrlKey)) return false;
      const l = teste(); if (slotAperto(l)) return false;
      const t = sotto(l, x, y), testa = t && Math.hypot((t.x - x) / (t.largo * .7), (t.y - y) / (t.largo * .5)) <= 1;
      if (!testa && suPausa(x, y, l[0]?.largo ?? 8)) return false;
      if (t) { cambia([t], true); return true; }
      const c = cursore(x, y, CMD); if (c.includes('cursor_delete')) return true;   // qualunque cosa sia, con Cmd non si cancella
      if (c !== 'default' && !c.includes('cursor_addpoint')) return false;
      zona = { x, y, x1: x, y1: y }; return true;
    },
    trascina(x, y) { if (zona) { zona.x1 = x; zona.y1 = y; base.ridisegna(); } },
    su(x, y, e) {
      if (!zona) return; const z = zona; zona = null; base.ridisegna();
      if (e?.type === 'pointercancel' || Math.hypot(x - z.x, y - z.y) < 4) return;
      const [a, b] = [z.x, x].sort((p, q) => p - q), [c, d] = [z.y, y].sort((p, q) => p - q), l = teste().filter((t) => t.x >= a && t.x <= b && t.y >= c && t.y <= d);
      if (l.length) cambia(l, false);
    },
    disegna(ctx) {
      if (!zona) return; const r = [zona.x, zona.y, zona.x1 - zona.x, zona.y1 - zona.y];
      ctx.fillStyle = 'rgba(42, 120, 214, .12)'; ctx.fillRect(...r); ctx.strokeStyle = '#2a78d6'; ctx.strokeRect(...r);
    },
  });

  // Trascinamento cominciato sul vuoto senza Cmd: il Cmd premuto dopo a bach non arriva.
  const fine = new AbortController();
  for (const nome of ['pointermove', 'pointerup']) window.addEventListener(nome, (e) => {
    if (!vuoto || e.target !== tela || !conCmd(e)) { if (nome === 'pointerup') vuoto = false; return; }
    e.stopImmediatePropagation(); e.preventDefault();
    if (nome === 'pointerup') vuoto = false;
    tela.dispatchEvent(new PointerEvent(nome, { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, button: e.button, buttons: e.buttons, pointerId: e.pointerId, pointerType: e.pointerType, shiftKey: e.shiftKey, altKey: e.altKey }));
  }, { capture: true, signal: fine.signal });
  return () => { fine.abort(); via(); };
}
