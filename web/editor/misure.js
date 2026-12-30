// misure.js — la striscia delle misure sopra lo score, come il «system track» di Dorico: si scelgono misure
// intere, in tutte le voci, e si tolgono o se ne aggiungono altrettante. Il calcolo è in scorrimento-calcolo.js.
//
// Clic su una misura: la sceglie. Maiusc clic, o trascinando: fino a lì. Delete toglie le misure scelte e il
// seguito viene indietro. Per aggiungere misure: «Add» in misure-chiavi.js, o Shift+B.
//
// Tasti (provvisori, si verificano alla fine tutti insieme):
const TASTI = {
  mostra: 'Alt+Shift+T',              // mostra o nasconde la striscia (in Dorico Alt+T, che in bach è il trillo)
  togli: ['Backspace', 'Delete'],     // con misure scelte nella striscia: le toglie
  lascia: 'Escape',
};
// Per gli altri file dell'editor, base.striscia:
//   .scelte                      { da, a } o null
//   .scegli(da, a)  .lascia()
//   .aggiungi()  .togli()        sulle misure scelte
//   .visibile  .mostra(si)
const ALTA = 20, BLU = '#2a78d6', ROSSO = '#b3261e';
const STILE = `
.editor-misure { position: relative; height: ${ALTA}px; margin: 0 0 2px; background: #ececec; border: 1px solid #bbb; font: 11px/${ALTA}px Arial, Helvetica, sans-serif; color: #444; user-select: none; -webkit-user-select: none; touch-action: none; cursor: pointer; }
.editor-misure[hidden] { display: none !important; }
.editor-misure i { position: absolute; top: 0; bottom: 0; padding-left: 4px; border-left: 1px solid #999; font-style: normal; box-sizing: border-box; overflow: hidden; white-space: nowrap; }
.editor-misure i.sotto { background: #dcdcdc; }
.editor-misure i.scelta { background: #bcd5f2; color: #10345f; }
.editor-misure.toglie i.scelta { background: #f0c1bd; color: #6d120c; }
.editor-misure > div { position: absolute; inset: 0; overflow: hidden; }
.editor-misure span { position: absolute; top: 0; display: flex; gap: 2px; height: 100%; z-index: 7; }
.editor-misure span.sotto { top: calc(100% + 4px); }
.editor-misure span[hidden] { display: none !important; }
.editor-misure button { height: 100%; margin: 0; padding: 0 7px; font: inherit; line-height: 1; color: #1a1a1a; background: #fff; border: 1px solid #999; border-radius: 0; cursor: pointer; }
.editor-misure button:hover { background: #1a1a1a; color: #fff; }
.editor-misure button:focus-visible { outline: 2px solid #1a5fb4; outline-offset: -2px; }`;
import { leggi, leggiFermo } from '../script/llll.js';

export function attacca(base) {
  const { motore, oggetto, riquadro } = base; if (!riquadro) return () => {};
  const tela = riquadro.tela, via = [], fine = new AbortController(), su = { signal: fine.signal };
  let scelte = null, ancora = 0, visibile = true, toglie = false, posti = [], sotto = 0, visto = '';

  const h = (tag, p = {}, ...figli) => { const e = Object.assign(document.createElement(tag), p); e.append(...figli); return e; };
  const stile = h('style', { textContent: STILE }), celle = h('div'), pulsanti = h('span', { hidden: true }), riga = h('div', { className: 'editor-misure', hidden: true }, celle, pulsanti);
  riga.setAttribute('role', 'group'); riga.setAttribute('aria-label', 'Bars'); riga.title = 'Click a bar to select it; Shift-click or drag to select more';
  document.head.append(stile); tela.parentElement.before(riga);
  const pulsante = (testo, titolo, f) => {
    const b = h('button', { type: 'button', textContent: testo, title: titolo }); b.setAttribute('aria-label', titolo);
    b.addEventListener('click', () => { f(); tela.focus({ preventScroll: true }); }, su); pulsanti.append(b); return b;
  };
  const elimina = pulsante('Delete', 'Delete the selected bars', () => striscia.togli());
  for (const [e, si] of [['pointerenter', true], ['pointerleave', false]]) elimina.addEventListener(e, () => { toglie = si; riga.classList.toggle('toglie', si); base.ridisegna(); }, su);

  // Una misura per ogni posto: { da, a } in pixel dello score. La voce guida è quella con più misure.
  function leggiPosti() {
    const voci = leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).filter((v) => Array.isArray(v) && Array.isArray(v[0]));
    const guida = voci.reduce((x, y) => (y.length > x.length ? y : x), []);
    return guida.map((m) => ({ da: Number(m[0][0]), a: Number(m[0][1]), y0: Number(m[1][0]) })).map((m, i, l) => ({ ...m, a: l[i + 1]?.da ?? m.a }));
  }
  const righi = () => leggiFermo(motore.chiedi(oggetto, 'dumpmeasurepixelpos')?.[0]?.[1] ?? '').slice(1).filter((v) => Array.isArray(v?.[0])).map((v) => v[0][1].map(Number));
  let inizio = 0;   // dov'era la musica quando si sono letti i posti; scorrendo la striscia si sposta con lei
  if (base.riquadro.passi) { const f = (pos, w) => { if (posti.length) { const d = inizio - pos; aggiorna(w, posti.map((p) => ({ ...p, da: p.da + d, a: p.a + d }))); inizio = pos; } }; base.riquadro.passi.add(f); via.push(() => base.riquadro.passi.delete(f)); }
  function aggiorna(w, spostati = null) {
    if (base.riquadro.moto?.tessera) return;
    const si = base.acceso && visibile; if (riga.hidden === si) riga.hidden = !si; if (!si) return;
    if (!spostati && base.riquadro.moto?.altrove && posti.length) { const p = base.riquadro.moto.pos, d = inizio - p; inizio = p; spostati = posti.map((q) => ({ ...q, da: q.da + d, a: q.a + d })); }   // bach adesso sta in un altro punto: vale la striscia letta prima
    posti = spostati ?? leggiPosti(); if (!spostati) inizio = base.riquadro.moto?.pos ?? 0; if (scelte && scelte.a > posti.length) scelte = null;
    const sposta = tela.getBoundingClientRect().left - riga.getBoundingClientRect().left - 1, dentro = posti.map((p, i) => ({ ...p, n: i + 1 })).filter((p) => p.a > 0 && p.da < w);
    const ora = JSON.stringify([sposta, dentro.map((p) => [Math.round(p.da), Math.round(p.a), p.n]), scelte, sotto]); if (ora === visto) return; visto = ora;
    celle.replaceChildren(...dentro.map((p) => {
      const x = Math.max(p.da, 0), e = h('i', { textContent: p.n, className: scelte && p.n >= scelte.da && p.n <= scelte.a ? 'scelta' : p.n === sotto ? 'sotto' : '' });
      e.style.left = `${x + sposta}px`; e.style.width = `${Math.min(p.a, w) - x}px`; e.dataset.misura = p.n; return e;
    }));
    pulsanti.hidden = !scelte; if (!scelte) return;
    // In fondo all'ultima misura scelta, lontano dal suo centro: un clic sulla misura non deve toglierla. Se è stretta, appena sotto.
    const da = Math.max(0, posti[scelte.da - 1].da), a = Math.min(w, posti[scelte.a - 1].a), l = pulsanti.offsetWidth, ci = a - Math.max(0, posti[scelte.a - 1].da) >= 2 * l + 24, x = ci ? a - l - 4 : da;
    pulsanti.className = ci ? '' : 'sotto';
    pulsanti.style.left = `${Math.max(0, Math.min(w - l, x)) + sposta}px`;
  }

  const striscia = {
    get scelte() { return scelte; }, get visibile() { return visibile; },
    mostra(si = true) { visibile = !!si; if (!si) scelte = null; base.ridisegna(); return visibile; },
    scegli(da, a = da) { scelte = { da: Math.min(da, a), a: Math.max(da, a) }; ancora = da; base.scegli([]); base.ridisegna(); return scelte; },
    lascia() { scelte = null; toglie = false; riga.classList.remove('toglie'); base.ridisegna(); },
    aggiungi() { if (!scelte) return null; return base.scorrimento.aggiungiMisure(scelte.a, scelte.a - scelte.da + 1); },
    togli() {
      if (!scelte) return null; const { da, a } = scelte, r = base.scorrimento.togliMisure(da, a); if (!r.ok) return r;
      const p = base.punto(), via = a - da + 1; if (p && p.misura >= da) base.mettiPunto(p.misura > a ? { ...p, misura: p.misura - via } : { voce: p.voce, misura: Math.max(1, Math.min(da, posti.length - via)), posizione: '0' });
      striscia.lascia(); return r;
    },
  };
  base.striscia = striscia;

  // ---- Mouse
  const misuraA = (e) => { const x = e.clientX - tela.getBoundingClientRect().left, i = posti.findLastIndex((p) => p.da <= x); return i < 0 ? 0 : i + 1; };
  let preso = false;
  riga.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return; e.preventDefault(); tela.focus({ preventScroll: true });
    const n = misuraA(e); if (!n) return; preso = true; riga.setPointerCapture(e.pointerId);
    if (e.shiftKey && scelte) { const p = ancora; striscia.scegli(p, n); } else striscia.scegli(n);
  }, su);
  riga.addEventListener('pointermove', (e) => { const n = e.target.closest('button') ? 0 : misuraA(e); if (preso && n) { if (n !== (ancora === scelte?.da ? scelte?.a : scelte?.da)) striscia.scegli(ancora, n); } else if (n !== sotto) { sotto = n; base.ridisegna(); } }, su);
  for (const t of ['pointerup', 'pointercancel']) riga.addEventListener(t, () => { preso = false; }, su);
  riga.addEventListener('pointerleave', () => { if (sotto) { sotto = 0; base.ridisegna(); } }, su);
  // Un clic sullo score sceglie altro: le misure si lasciano, come in Dorico.
  tela.addEventListener('pointerdown', () => { if (scelte) striscia.lascia(); }, { ...su, capture: true });

  // ---- Tasti. Ogni altro tasto lascia le misure, così Canc non toglie ciò che non si guarda più.
  via.push(base.aggiungiDisegno({
    prima(e) { if (scelte && !/^(Shift|Control|Alt|Meta|Backspace|Delete|Escape)$/.test(e.key)) striscia.lascia(); return false; },
    disegna(ctx, w, alto) {
      aggiorna(w); if (!scelte || base.perImmagine || riga.hidden) return;
      const da = posti[scelte.da - 1], a = posti[scelte.a - 1], y = righi(); if (!da || !a || !y.length) return;
      const su2 = Math.max(0, Math.min(...y.map((q) => q[0])) - 8), giu = Math.min(alto, Math.max(...y.map((q) => q[1])) + 8);
      ctx.fillStyle = toglie ? ROSSO : BLU; ctx.globalAlpha = .12; ctx.fillRect(da.da, su2, a.a - da.da, giu - su2);
    },
  }));
  via.push(base.aggiungiTasto(TASTI.mostra, () => { striscia.mostra(!visibile); }));
  for (const t of TASTI.togli) via.push(base.aggiungiTasto(t, () => { if (!scelte) return false; striscia.togli(); }));
  via.push(base.aggiungiTasto(TASTI.lascia, () => { if (!scelte) return false; striscia.lascia(); }));
  via.push(base.su('acceso', () => { scelte = null; visto = ''; riga.hidden = !(base.acceso && visibile); base.ridisegna(); }));
  return () => { fine.abort(); via.forEach((f) => f?.()); riga.remove(); stile.remove(); if (base.striscia === striscia) delete base.striscia; };
}
