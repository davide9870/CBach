// chiavi-bach.js — ciò che bach, dopo un cambio di chiave, farebbe sulle altezze mostrate: qui lo fa su quelle vere.
// Lo usa chiavi.js, e vale solo mentre lo score mostrato non è la musica vera.
//   inspector    al suo posto si vede quello dello score nascosto, che ha le altezze vere; ogni modifica torna con un'azione
//   menu         Enharmonicity, Snap Pitch To Grid e Retranscribe Pitches
import { creaRiquadro } from '../riquadro.js';
import { creaInterazione } from '../interazione.js';
import { leggiBrano, proteggi, unisci } from '../condividi.js';
import { centsDi, nomeDi, spezza } from './mostrato.js';
import { mostrato as nomeMostrato } from './base.js';

const CMD = 2, MENU = 0, SPILLA = 471, RISCRIVI = 472, ENARMONIE = 401, ULTIMA = 449;   // i numeri delle voci nel menu di bach

export function attaccaBach({ base, attivo, musicaVera, consegnata, manda, indirizzi, sullaVera, sotto, nomeVero, scriviNome }) {
  const { motore, oggetto: o, riquadro } = base, via = [];

  // ---- Inspector
  let mio = null, visto = '', timer = 0;
  const casa = () => base.pannello?.selezione, chiave = (l) => l.map((a) => a.join(' ')).join(', ');
  const scegliIn = (x, l) => { manda(x, 'unsel all'); for (const a of l) manda(x, `sel ${a.length > 3 ? 'note' : 'chord'} ${a.join(' ')}`); motore.avanza(0); };
  const testoDi = (x) => unisci(leggiBrano(motore, x));
  function nascondi(si) { for (const e of casa()?.children ?? []) if (e !== mio?.elemento) e.style.display = si ? 'none' : ''; }
  function chiudi() { if (!mio) return; mio.interazione.chiudi(); mio.riquadro.chiudi(); mio.elemento.remove(); mio = null; nascondi(false); }
  // Rimette l'inspector in pari con lo score: stessa musica, stessa selezione.
  function segui() {
    const l = attivo() && casa()?.offsetParent ? indirizzi(o) : [];
    if (!l.length) { chiudi(); return; }
    if (mio?.premuto) return;
    const x = musicaVera(); if (chiave(indirizzi(x)) !== chiave(l)) scegliIn(x, l);
    if (!motore.inspector(x)) { motore.tasto(x, 'i'.codePointAt(0), CMD); motore.avanza(0); }
    const i = motore.inspector(x); if (!i) { chiudi(); return; }
    if (mio?.oggetto !== i) { chiudi(); apri(i); }
    nascondi(true); visto = testoDi(x); ridisegna(x);
  }
  function apri(i) {
    const elemento = document.createElement('div'); elemento.className = 'editor-inspector-vero'; elemento.style.cssText = 'position:relative;width:100%;height:100%;min-height:400px;overflow:hidden'; casa().prepend(elemento);
    const q = creaRiquadro(motore, i, elemento); mio = { oggetto: i, elemento, riquadro: q, interazione: creaInterazione(motore, q, { tipo: 'inspector' }), premuto: false };
    const dopo = () => { clearTimeout(timer); timer = setTimeout(verifica, 0); };
    elemento.addEventListener('pointerdown', () => { if (mio) mio.premuto = true; }, true);
    for (const e of ['pointerup', 'pointercancel']) elemento.addEventListener(e, () => { if (mio) mio.premuto = false; dopo(); }, true);
    elemento.addEventListener('focusout', dopo, true);
    elemento.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.target === q.tela) { e.preventDefault(); e.stopPropagation(); base.annulla(e.shiftKey); segui(); return; }
      dopo();
    }, true);
  }
  // Lo score nascosto non si disegna da sé, e bach rilegge i valori dell'inspector mentre lo disegna.
  function ridisegna(x) { motore.disegna(x); mio?.riquadro.chiedi(); }
  // Dopo un gesto nell'inspector: se la musica nascosta è cambiata, la modifica passa allo score.
  function verifica() {
    if (!mio || mio.premuto || !attivo()) return;
    const x = musicaVera.nascosto(), t = testoDi(x), l = indirizzi(x);
    if (t !== visto) {
      const r = base.azione([proteggi(t)]);
      if (r.ok) { scegliIn(o, l); consegnata(t); visto = t; if (!musicaVera.inPari()) segui(); } else { musicaVera.scorda(); segui(); }
    } else if (l.length && chiave(l) !== chiave(indirizzi(o))) scegliIn(o, l);
    ridisegna(x);
  }
  via.push(chiudi, () => clearTimeout(timer));

  // ---- Menu del tasto destro
  let nota = null, enarmonie = [];
  const cliccata = (e) => { const r = riquadro.tela.getBoundingClientRect(); if (e.button === 2 && e.target === riquadro.tela && attivo()) nota = sotto(e.clientX - r.left, e.clientY - r.top); };
  // Gli altri modi di scrivere la stessa altezza, dal nome che ha adesso.
  function altriNomi(nome) {
    const cents = centsDi(nome), qui = spezza(nome).grado, nomi = [nome];
    for (const d of [1, -1, 2, -2]) { const naturale = centsDi(nomeDi({ grado: qui + d, alt: 0 })); if (Math.abs(cents - naturale) <= 200) nomi.push(nomeDi({ grado: qui + d, alt: cents - naturale })); }
    return nomi;
  }
  // La riga del menu porta con sé la sua voce (creaMenu): qui si cambiano i nomi prima che il sottomenu si apra.
  via.push(motore.su('richiesta', (x, cosa) => {
    if (x !== o || cosa !== MENU || !attivo()) return; enarmonie = [];
    for (const r of document.querySelectorAll('[role=menu] > *')) if (r.voce?.voci?.some((v) => v.id === ENARMONIE)) {
      const nome = nota && nomeVero(nota.v, nota.m, nota.a, nota.k); enarmonie = nome ? altriNomi(nome) : [];
      r.voce.voci = enarmonie.map((n, i) => ({ testo: nomeMostrato(n), id: ENARMONIE + i, segno: i === 0, spenta: false }));
    }
  }));
  const nostra = (id) => id === SPILLA || id === RISCRIVI || (id >= ENARMONIE && id <= ULTIMA);
  function rispondi(id) {
    if (id === RISCRIVI) sullaVera((x) => manda(x, 'respell @selection 1'));
    else if (id === SPILLA) sullaVera((x) => manda(x, 'snappitchtogrid'));
    else if (nota && id > ENARMONIE && enarmonie[id - ENARMONIE]) scriviNome(nota, enarmonie[id - ENARMONIE]);
  }
  // Il menu risponde a bach con motore.menu: le voci nostre si chiudono senza scelta e si eseguono qui.
  if (!motore.menu.risposte) { const menu = motore.menu, risposte = new Set(); motore.menu = (x, id) => { const f = id && [...risposte].find((r) => r.di === x && r.vale(id)); if (!f) return menu(x, id); const e = menu(x, 0); f.fai(id); return e; }; motore.menu.risposte = risposte; }
  const mia = { di: o, vale: (id) => attivo() && nostra(id), fai: rispondi };
  motore.menu.risposte.add(mia); via.push(() => motore.menu.risposte.delete(mia));
  if (riquadro) { const casa = riquadro.tela.parentElement; casa.addEventListener('pointerdown', cliccata, true); via.push(() => casa.removeEventListener('pointerdown', cliccata, true)); }

  return { segui, chiudi, smetti() { via.forEach((f) => f()); } };
}
