// condividi.js — la pagina e Claude lavorano sullo stesso brano. La pagina scrive
// in un archivio (la capacità «db» degli artifact) ciò che c'è adesso; Claude lo
// legge da lì e risponde con messaggi di bach, che la pagina esegue da aperta.
//
// Ogni documento ha un solo autore, così nessuno cancella il lavoro dell'altro:
// <tipo> è il nome del modulo: roll, score, roll-2…
//   stato/<tipo>         la pagina: versione, titolo, corpo, selezione, attributi cambiati
//   intestazione/<tipo>  la pagina: chiavi, voci, slotinfo, marker...
//   parti/<tipo>-<v>-<i> la pagina: il corpo a pezzi, quando è troppo grande
//   messaggi/<tipo>      Claude: { n, su, messaggi: ["...", ...] }
//   risposte/<tipo>      la pagina: { n, rifiutato, fermato, esiti: [...], versione }
// «su» è la versione letta da Claude: se nel frattempo il brano è cambiato a mano
// la pagina non esegue nulla e lo dice.
//
// La stessa pagina può essere aperta due volte: ogni copia riprende ciò che salva
// l'altra, e «turno/<tipo>» fa eseguire i messaggi a una sola.
import { creaIniziali } from './pannelli/dati.js';

const ATTESA = 900;          // ms di quiete prima di salvare
const PEZZO = 180_000;       // un documento può arrivare a 256 KiB
const RISPOSTA = 20_000;     // caratteri tenuti di una risposta di bach

const byte = new TextEncoder();
export function aPezzi(testo, massimo = PEZZO) {
  const pezzi = []; let resto = testo;
  while (byte.encode(resto).length > massimo) {
    // Un carattere occupa al massimo 3 byte per unità di JavaScript.
    let i = Math.floor(massimo / 3); if (byte.encode(resto).length === resto.length) i = massimo;
    const s = resto.lastIndexOf(' ', i); if (s > 0) i = s;
    pezzi.push(resto.slice(0, i)); resto = resto.slice(i);
  }
  pezzi.push(resto); return pezzi;
}

// Il contenuto di un oggetto, in modo che rimesso insieme sia tutto il brano.
export function leggiBrano(motore, oggetto) {
  const primo = (m) => {
    const r = motore.chiedi(oggetto, m)?.find(([uscita]) => uscita === 0);
    if (!r) throw new Error(motore.errore() || `bach did not answer “${m}”`);
    return r[1];
  };
  return { corpo: primo('dump body'), intestazione: primo('dump header') };
}
// «roll [ slotinfo … ] …» + «roll [ … ]» → un llll solo.
export const unisci = ({ corpo, intestazione }) => `${intestazione} ${corpo.replace(/^\S+\s*/, '')}`;
// bach scrive a\b senza raddoppiare la barra, e rileggendo un suo testo la perde:
// si raddoppia dove non sta già proteggendo un altro segno.
export const proteggi = (testo) => testo.replace(/`(?:[^\s\\]|\\[^])*|"(?:[^"\\]|\\[^])*"|\\/g, (p) => p === '\\' ? '\\\\'
  : p[0] === '"' ? `"${p.slice(1, -1).replace(/\\(["\\])|\\/g, (m, c) => c ? m : '\\\\')}"` : p);
const ordinati = (o) => JSON.stringify(Object.entries(o ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));

// Gli attributi cambiati, che bach non salva insieme alla musica (tonedivision...).
export function creaAttributi(motore, tipo) {
  const o = motore.crea(tipo); let nomi;
  try { nomi = motore.attributi(o).filter((a) => a.categoria && !a.alias_di && !a.sola_lettura).map((a) => a.nome); } finally { motore.distruggi(o); }
  const iniziali = creaIniziali(motore, tipo, nomi);
  return (oggetto) => {
    const { valori, conMusica } = iniziali(Number(motore.leggi(oggetto, 'numvoices')) || 1), cambiati = {};
    for (const n of nomi) {
      if (conMusica.has(n)) continue;
      const v = motore.leggi(oggetto, n); if (v !== valori.get(n)) cambiati[n] = v;
    }
    return cambiati;
  };
}

// db: quello di claude.use('db'). suonando: dice se l'oggetto sta suonando.
// stato(testo): che cosa mostrare alla persona, in inglese; '' se va tutto bene.
// accanto: dati che stanno fuori dall'llll, per il roll la mappa del warp: { leggi(), metti(testo), su(f) }.
// titolo: { leggi(), metti(nome) }. aperta(): il contenuto è appena stato riaperto.
export async function creaCondivisione({ motore, oggetto, tipo, nome = tipo, db, suonando = () => false, ferma = () => {}, stato = () => {}, titolo = { leggi: () => '', metti() {} }, accanto = { leggi: () => '', metti() {}, su: () => () => {} }, aperta = () => {}, comandi = () => null }) {
  const prova = motore.crea(tipo), vuoto = leggiBrano(motore, prova).corpo;
  const iniziali = new Map(motore.attributi(prova).map((a) => [a.nome, motore.leggi(prova, a.nome)])); motore.distruggi(prova);
  const doc = (cosa) => db.doc(`${cosa}/${nome}`);
  const attributiCambiati = creaAttributi(motore, tipo), pagina = Math.random().toString(36).slice(2);
  let versione = 0, ultimo = null, fatto = 0, attesa = 0, coda = Promise.resolve(), chiuso = false, vecchi = 0;
  const problema = (e) => { stato(`Not saved: ${e?.message || e?.code || e}`); };

  const adesso = () => {
    const { corpo, intestazione } = leggiBrano(motore, oggetto);
    return { corpo, intestazione, selezione: JSON.stringify((motore.chiedi(oggetto, 'dumpselection') ?? []).map(([, t]) => t)), attributi: ordinati(attributiCambiati(oggetto)), titolo: titolo.leggi(), accanto: accanto.leggi() };
  };
  const brano = (a) => a && a.corpo + a.intestazione + a.attributi + a.titolo + a.accanto;

  async function salva() {
    const a = adesso(), nuovo = brano(a) !== brano(ultimo);
    if (!nuovo && a.selezione === ultimo?.selezione) return;
    const v = versione + (nuovo ? 1 : 0), pezzi = aPezzi(a.corpo), selezione = JSON.parse(a.selezione);
    if (a.intestazione !== ultimo?.intestazione) await doc('intestazione').set({ testo: a.intestazione });
    if (pezzi.length > 1 && nuovo) for (const [i, testo] of pezzi.entries()) await db.doc(`parti/${nome}-${v}-${i}`).set({ testo });
    // Una selezione enorme non serve a nessuno: si dice solo quante note sono.
    const corta = a.selezione.length < 40_000;
    await doc('stato').set({ versione: v, pagina, titolo: a.titolo, warp: a.accanto, parti: pezzi.length > 1 ? pezzi.length : 0, corpo: pezzi.length > 1 ? '' : a.corpo,
      attributi: Object.fromEntries(JSON.parse(a.attributi)), selezione: corta ? selezione : [], selezionati: selezione.length });
    if (nuovo) { for (let i = 0; i < vecchi; i++) await db.doc(`parti/${nome}-${versione}-${i}`).delete(); vecchi = pezzi.length > 1 ? pezzi.length : 0; }
    versione = v; ultimo = a; stato('');
  }
  // Un lavoro alla volta: un salvataggio non si incrocia con un messaggio di Claude.
  const metti = (f) => (coda = coda.then(f).catch(problema));
  function programma() {
    if (chiuso || attesa) return;
    attesa = setTimeout(() => { attesa = 0; if (suonando()) return programma(); metti(salva); }, ATTESA);
  }

  function esegui(testo) {
    const mio = comandi(testo);   // i messaggi «cbach.…» non sono di bach
    if (mio) return { messaggio: testo.slice(0, 200), riuscito: mio.ok, errore: mio.ok ? '' : mio.testo, avvisi: [], uscite: [], risposta: mio.testo };
    const righe = [], uscite = [];
    const via = [motore.su('console', (o, livello, t) => { if (livello) righe.push(t); }),
      motore.su('uscita', (o, uscita, t) => { if (o === oggetto) uscite.push([uscita, t.length > RISPOSTA ? t.slice(0, RISPOSTA) + ' …' : t]); })];
    try {
      const r = motore.invia(oggetto, 0, testo);
      return { messaggio: testo.slice(0, 200), riuscito: !r.esito, errore: r.errore, avvisi: righe, uscite: uscite.map(([uscita, llll]) => ({ uscita, llll })) };
    } finally { via.forEach((f) => f()); }
  }
  async function ricevi(d) {
    if (!d || !Array.isArray(d.messaggi) || !(d.n > fatto)) return;
    const turno = await db.doc(`turno/${nome}`).acquire({ holder: pagina, ttlMs: 10_000 });
    if (!turno.acquired) { fatto = d.n; return; }   // li esegue l'altra copia della pagina
    // Ciò che è stato fatto a mano fino a un istante fa va salvato prima.
    await salva();
    let esiti = [], rifiutato = '', fermato = false;
    if (d.su != null && d.su !== versione) rifiutato = `The music changed after version ${d.su}: read stato/${nome} again (now version ${versione})`;
    else {
      // Un ascolto in corso non blocca Claude: si ferma, poi si eseguono i messaggi.
      if (suonando()) { ferma(); fermato = true; }
      esiti = d.messaggi.map((m) => esegui(String(m)));
    }
    fatto = d.n; await salva();
    await doc('risposte').set({ n: d.n, rifiutato, fermato, esiti, versione });
  }

  // Prima si riapre ciò che era salvato, poi si ascolta. Solo una risposta
  // certa dell'archivio dice che non c'era nulla.
  const letto = async (cosa) => {
    const s = await doc(cosa).get(); if (s.metadata?.fromCache) throw new Error('the saved music cannot be reached right now');
    return s.exists ? s.data() : null;
  };
  async function riapri(s) {
    let corpo = s.corpo;
    if (s.parti) {
      const pezzi = await Promise.all(Array.from({ length: s.parti }, (_, k) => db.doc(`parti/${nome}-${s.versione}-${k}`).get()));
      if (pezzi.some((p) => !p.exists)) throw new Error('part of the saved music is missing');
      corpo = pezzi.map((p) => p.data().testo).join('');
    }
    const i = await letto('intestazione'), prima = leggiBrano(motore, oggetto).corpo;
    for (const n of Object.keys(attributiCambiati(oggetto))) if (!(n in (s.attributi ?? {}))) motore.cambia(oggetto, n, iniziali.get(n));
    for (const [n, v] of Object.entries(s.attributi ?? {})) motore.cambia(oggetto, n, v);
    // Un oggetto vuoto non ha nulla da ritrovare con «undo»; altrimenti il passo resta.
    const muto = prima === vuoto; if (muto) motore.invia(oggetto, 0, 'inhibitundo 1');
    const e = motore.invia(oggetto, 0, proteggi(i ? unisci({ corpo, intestazione: i.testo }) : corpo));
    if (muto) motore.invia(oggetto, 0, 'inhibitundo 0');
    if (e.esito) throw new Error(`bach could not open the saved music: ${e.errore}`);
    motore.avanza(0);
    titolo.metti(s.titolo ?? ''); accanto.metti(s.warp ?? ''); versione = s.versione; vecchi = s.parti;
    ultimo = { corpo, intestazione: i?.testo ?? '', attributi: ordinati(s.attributi), titolo: s.titolo ?? '', accanto: s.warp ?? '', selezione: '' };
    aperta();
  }
  const [s, r] = [await letto('stato'), await letto('risposte')];
  fatto = r?.n ?? 0;
  // Se bach, rileggendo, ha riordinato qualcosa, «salva» lo scrive: i numeri degli
  // accordi che legge Claude devono essere quelli veri.
  if (s) await riapri(s);
  await salva();
  // Un'altra copia della pagina ha salvato: si riprende da lì.
  const altrove = (d) => { if (d.pagina !== pagina && d.versione > versione) return riapri(d).then(() => { ultimo = adesso(); }); };
  const subito = () => { if (document.visibilityState === 'hidden' && !suonando()) metti(salva); };
  globalThis.document?.addEventListener?.('visibilitychange', subito);

  const via = [
    motore.su('cambio', (o) => { if (o === oggetto) programma(); }),
    accanto.su(programma),
    doc('stato').onSnapshot((d) => { if (d.exists && !d.metadata.fromCache && !d.metadata.hasPendingWrites) metti(() => altrove(d.data())); }, problema),
    doc('messaggi').onSnapshot((d) => { if (d.exists && !d.metadata.fromCache) metti(() => ricevi(d.data())); }, problema),
  ];
  return {
    salva: () => metti(salva),
    get versione() { return versione; },
    chiudi() { chiuso = true; globalThis.document?.removeEventListener?.('visibilitychange', subito); clearTimeout(attesa); via.forEach((f) => f()); },
    // Il modulo si elimina: via anche ciò che aveva salvato. Resta «risposte», che
    // Claude può dover leggere, e che tiene il conto dei messaggi già eseguiti.
    elimina() {
      this.chiudi();
      return metti(async () => {
        for (let i = 0; i < vecchi; i++) await db.doc(`parti/${nome}-${versione}-${i}`).delete();
        for (const cosa of ['stato', 'intestazione', 'messaggi', 'turno']) await db.doc(`${cosa}/${nome}`).delete();
      });
    },
  };
}
