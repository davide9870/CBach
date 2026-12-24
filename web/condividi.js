// condividi.js — la pagina e Claude lavorano sullo stesso brano. La pagina scrive
// in un archivio (la capacità «db» degli artifact) ciò che c'è adesso; Claude lo
// legge da lì e risponde con messaggi di bach, che la pagina esegue da aperta.
//
// Ogni documento ha un solo autore, così nessuno cancella il lavoro dell'altro:
//   stato/<tipo>         la pagina: versione, corpo, selezione, attributi cambiati
//   intestazione/<tipo>  la pagina: chiavi, voci, slotinfo, marker...
//   parti/<tipo>-<v>-<i> la pagina: il corpo a pezzi, quando è troppo grande
//   messaggi/<tipo>      Claude: { n, su, messaggi: ["...", ...] }
//   risposte/<tipo>      la pagina: { n, esiti: [...], versione }
// «su» è la versione letta da Claude: se nel frattempo il brano è cambiato a mano
// la pagina non esegue nulla e lo dice.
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
export async function creaCondivisione({ motore, oggetto, tipo, db, suonando = () => false, stato = () => {} }) {
  const doc = (cosa) => db.doc(`${cosa}/${tipo}`);
  const attributiCambiati = creaAttributi(motore, tipo);
  let versione = 0, ultimo = null, fatto = 0, attesa = 0, coda = Promise.resolve(), chiuso = false, vecchi = 0;
  const problema = (e) => { stato(`Not saved: ${e?.message || e?.code || e}`); };

  const adesso = () => {
    const { corpo, intestazione } = leggiBrano(motore, oggetto);
    return { corpo, intestazione, selezione: JSON.stringify((motore.chiedi(oggetto, 'dumpselection') ?? []).map(([, t]) => t)), attributi: JSON.stringify(attributiCambiati(oggetto)) };
  };
  const brano = (a) => a && a.corpo + a.intestazione + a.attributi;

  async function salva() {
    const a = adesso(), nuovo = brano(a) !== brano(ultimo);
    if (!nuovo && a.selezione === ultimo?.selezione) return;
    const v = versione + (nuovo ? 1 : 0), pezzi = aPezzi(a.corpo), selezione = JSON.parse(a.selezione);
    if (a.intestazione !== ultimo?.intestazione) await doc('intestazione').set({ testo: a.intestazione });
    if (pezzi.length > 1 && nuovo) for (const [i, testo] of pezzi.entries()) await db.doc(`parti/${tipo}-${v}-${i}`).set({ testo });
    // Una selezione enorme non serve a nessuno: si dice solo quante note sono.
    const corta = a.selezione.length < 40_000;
    await doc('stato').set({ versione: v, parti: pezzi.length > 1 ? pezzi.length : 0, corpo: pezzi.length > 1 ? '' : a.corpo,
      attributi: JSON.parse(a.attributi), selezione: corta ? selezione : [], selezionati: selezione.length });
    if (nuovo) { for (let i = 0; i < vecchi; i++) await db.doc(`parti/${tipo}-${versione}-${i}`).delete(); vecchi = pezzi.length > 1 ? pezzi.length : 0; }
    versione = v; ultimo = a; stato('');
  }
  // Un lavoro alla volta: un salvataggio non si incrocia con un messaggio di Claude.
  const metti = (f) => (coda = coda.then(f).catch(problema));
  function programma() {
    if (chiuso || attesa) return;
    attesa = setTimeout(() => { attesa = 0; if (suonando()) return programma(); metti(salva); }, ATTESA);
  }

  function esegui(testo) {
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
    // Ciò che è stato fatto a mano fino a un istante fa va salvato prima.
    await salva();
    let esiti = [], rifiutato = '';
    if (suonando()) rifiutato = 'The page is playing: stop it, or send the messages again later';
    else if (d.su != null && d.su !== versione) rifiutato = `The music changed after version ${d.su}: read stato/${tipo} again (now version ${versione})`;
    else esiti = d.messaggi.map((m) => esegui(String(m)));
    fatto = d.n; await salva();
    await doc('risposte').set({ n: d.n, rifiutato, esiti, versione });
  }

  // Prima si riapre ciò che era salvato, poi si ascolta. Solo una risposta
  // certa dell'archivio dice che non c'era nulla.
  const letto = async (cosa) => {
    const s = await doc(cosa).get(); if (s.metadata?.fromCache) throw new Error('the saved music cannot be reached right now');
    return s.exists ? s.data() : null;
  };
  const [s, i, r] = await Promise.all(['stato', 'intestazione', 'risposte'].map(letto));
  fatto = r?.n ?? 0;
  if (s) {
    let corpo = s.corpo;
    if (s.parti) {
      const pezzi = await Promise.all(Array.from({ length: s.parti }, (_, k) => db.doc(`parti/${tipo}-${s.versione}-${k}`).get()));
      if (pezzi.some((p) => !p.exists)) throw new Error('part of the saved music is missing');
      corpo = pezzi.map((p) => p.data().testo).join('');
    }
    for (const [n, v] of Object.entries(s.attributi ?? {})) motore.cambia(oggetto, n, v);
    const e = motore.invia(oggetto, 0, i ? unisci({ corpo, intestazione: i.testo }) : corpo);
    if (e.esito) throw new Error(`bach could not open the saved music: ${e.errore}`);
    versione = s.versione; vecchi = s.parti; ultimo = adesso();
  }
  await salva();

  const via = [
    motore.su('cambio', (o) => { if (o === oggetto) programma(); }),
    doc('messaggi').onSnapshot((d) => { if (d.exists && !d.metadata.fromCache) metti(() => ricevi(d.data())); }, problema),
  ];
  return {
    salva: () => metti(salva),
    get versione() { return versione; },
    chiudi() { chiuso = true; clearTimeout(attesa); via.forEach((f) => f()); },
  };
}
