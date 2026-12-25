// dati.js — ciò che i pannelli sanno di un oggetto: quello che bach registra
// nel motore, completato con le descrizioni della documentazione di bach.
// Nessun elenco è scritto a mano.

const NUMERICI = new Set(['char', 'long', 'atom_long', 'int32', 'float32', 'float64']);
const NUMERO = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

export function leggiDati(motore, oggetto, tipo, riferimento) {
  const doc = riferimento[tipo];
  const docAttr = new Map(doc.a.map(([nome, titolo, , , , tipoDoc, testo]) => [nome, { titolo, tipoDoc, testo }]));
  const registrati = motore.attributi(oggetto);

  const attributi = new Map(), altriNomi = new Map();
  for (const a of registrati) {
    if (a.alias_di) altriNomi.set(a.nome, a.alias_di);
    // Senza categoria sono gli attributi della scatola di Max (posizione nel
    // patcher e simili): si raggiungono con un messaggio, non dall'inspector.
    else if (a.categoria) {
      const d = docAttr.get(a.nome);
      attributi.set(a.nome, {
        nome: a.nome, titolo: a.etichetta || d?.titolo || a.nome, categoria: a.categoria,
        stile: a.stile || 'text', tipo: a.tipo, quanti: a.quanti, tipoDoc: d?.tipoDoc || a.tipo,
        scelte: (a.scelte || []).map((s) => s.replaceAll('\u00a0', ' ')),
        solaLettura: a.sola_lettura, testo: d?.testo || '', altriNomi: [],
      });
    }
  }
  for (const [nome, di] of altriNomi) attributi.get(di)?.altriNomi.push(nome);

  const messaggi = new Map();
  for (const [nome, sunto, argomenti, testo] of doc.m) {
    messaggi.set(nome, { nome, sunto, testo, inviabile: !nome.startsWith('(') && nome !== 'llll',
      argomenti: argomenti.map(([n, t, facoltativo]) => ({ nome: n, tipo: t, facoltativo: facoltativo === '1' })) });
  }
  for (const { nome } of motore.messaggi(oggetto)) {
    // Questi tre sono gli ingressi con cui Max consegna un llll: la voce è «llll».
    if (messaggi.has(nome) || ['int', 'float', 'anything'].includes(nome)) continue;
    messaggi.set(nome, { nome, sunto: 'Not described in the bach documentation', testo: '', inviabile: true, argomenti: [] });
  }
  const perNome = (m) => new Map([...m].sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    attributi, messaggi: perNome(messaggi),
    // Tutti i nomi che accettano «nome valore», anche alias e attributi della scatola.
    registrati: new Map(registrati.map((a) => [a.nome, { ...a, tipoDoc: docAttr.get(a.nome)?.tipoDoc }])),
  };
}

// I valori iniziali si chiedono a un oggetto appena creato, con lo stesso numero
// di voci: bach dichiara un valore iniziale solo per una parte degli attributi.
// «conMusica» sono quelli che bach salva insieme alla musica (chiavi, nomi delle
// voci, loop...): compaiono nel suo «dump», e ripristinarli cambierebbe il brano.
export function creaIniziali(motore, tipo, nomi) {
  const perVoci = new Map(); let conMusica;
  return (voci) => {
    if (!perVoci.has(voci)) {
      const o = motore.crea(tipo);
      try {
        motore.cambia(o, 'numvoices', voci);
        motore.cambia(o, 'showfocus', 0);   // nella pagina il valore iniziale è questo (index.html)
        perVoci.set(voci, new Map(nomi.map((n) => [n, motore.leggi(o, n)])));
        if (!conMusica) {
          let testo = '';
          const smetti = motore.su('uscita', (x, uscita, t) => { if (x === o && uscita === 0) testo = t; });
          motore.invia(o, 0, 'dump'); smetti();
          const capi = new Set(primoLivello(testo));
          conMusica = new Set(nomi.filter((n) => n === 'numvoices' || capi.has(n)));
        }
      } finally { motore.distruggi(o); }
    }
    return { valori: perVoci.get(voci), conMusica };
  };
}

// «roll [ slotinfo [ 1 ... ] ] [ clefs G ] ...» → slotinfo, clefs...
function primoLivello(testo) {
  const pezzi = testo.match(/"(?:\\.|[^"\\])*"|\S+/g) || [], capi = []; let dentro = 0;
  pezzi.forEach((p, i) => {
    if (p === ']') dentro--;
    else if (p === '[' && ++dentro === 1) capi.push(pezzi[i + 1]);
  });
  return capi;
}

export const numerico = (a) => NUMERICI.has(a.tipo);

// Max trasforma in zero una parola scritta dove serve un numero, senza dirlo.
// Meglio fermarsi prima e spiegarlo.
export function controllaValore(a, valore) {
  const pezzi = valore.trim().split(/\s+/).filter(Boolean);
  if (!numerico(a)) return '';
  if (!pezzi.length) return a.quanti === 1 || a.quanti === 4 ? `${a.nome} needs a value.` : '';
  const no = pezzi.find((p) => !NUMERO.test(p));
  if (no !== undefined) return `${a.nome} expects ${a.quanti === 1 ? 'a number' : 'numbers'}, not “${no}”.`;
  if (a.stile === 'rgba' && pezzi.length < 3) return `${a.nome} expects four numbers from 0 to 1: red, green, blue, opacity.`;
  return '';
}

const pezzo = (p) => (NUMERO.test(p) ? String(Number(p)) : p);
export const uguali = (a, b) => a === b || (a ?? '').split(/\s+/).map(pezzo).join(' ') === (b ?? '').split(/\s+/).map(pezzo).join(' ');

// Un elenco si svuota senza valori; dove bach ignora «senza valori» serve «null»,
// che è il suo modo di scrivere un llll vuoto.
export function scriviAttributo(motore, oggetto, a, valore) {
  const r = motore.cambia(oggetto, a.nome, valore);
  const elenco = a.tipo === 'atom' && (a.quanti > 1 || a.tipoDoc === 'llll');
  if (r.esito || valore.trim() || !elenco || motore.leggi(oggetto, a.nome) === '') return r;
  return motore.cambia(oggetto, a.nome, 'null');
}

// Cambia un attributo e dice che cosa è successo davvero, rileggendolo da bach.
export function cambiaAttributo(motore, oggetto, a, valore) {
  const errore = controllaValore(a, valore), prima = motore.leggi(oggetto, a.nome);
  if (errore) return { ok: false, testo: errore, valore: prima };
  const r = scriviAttributo(motore, oggetto, a, valore), dopo = motore.leggi(oggetto, a.nome);
  if (r.esito) return { ok: false, testo: r.errore, valore: dopo };
  const mostra = dopo === '' ? 'empty' : dopo;
  if (uguali(daSimbolo(dopo), daSimbolo(valore.trim())) || (!valore.trim() && dopo === 'null')) return { ok: true, testo: `${a.nome} is now ${mostra}`, valore: dopo };
  return uguali(dopo, prima)
    ? { ok: false, testo: `bach kept the previous value of ${a.nome}: ${mostra}`, valore: dopo }
    : { ok: true, corretto: true, testo: `bach set ${a.nome} to ${mostra}`, valore: dopo };
}

// Un simbolo solo si mostra senza le virgolette che servono a bach per rileggerlo.
export const daSimbolo = (v) => (/^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\(["\\])/g, '$1') : v);
export const aSimbolo = (v) => `"${v.replace(/["\\]/g, '\\$&')}"`;
