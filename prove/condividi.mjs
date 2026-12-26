// Uso: node prove/condividi.mjs   (dopo bash compila/web.sh)
// Prova web/esporta.js e web/condividi.js in Node, con il motore vero e un
// archivio finto che si comporta come la capacità «db» degli artifact.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { avviaNode } from '../skill/strumenti/motore-node.mjs';
const radice = fileURLToPath(new URL('..', import.meta.url)), pagina = radice + 'uscita/web';
const motore = await avviaNode(pagina);
const { esporta } = await import(pagina + '/esporta.js');
const { creaCondivisione, aPezzi, unisci, leggiBrano } = await import(pagina + '/condividi.js');
let riuscite = 0;
const prova = async (nome, f) => { try { await f(); riuscite++; console.log('ok  ', nome); } catch (e) { process.exitCode = 1; console.log('NO  ', nome, '\n', e.message.slice(0, 600)); } };
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const quando = async (f) => { for (let i = 0; i < 100; i++) { const v = f(); if (v) return v; await attendi(50); } throw new Error('non è successo'); };

function archivio() {
  const dati = new Map(), turni = new Map(), ascolta = new Map(); let scritture = 0;
  const foto = (p) => ({ exists: dati.has(p), data: () => dati.get(p), metadata: { fromCache: false } });
  const avvisa = (p) => (ascolta.get(p) ?? []).forEach((f) => queueMicrotask(() => f(foto(p))));
  return { dati, get scritture() { return scritture; }, scrivi(p, d) { dati.set(p, structuredClone(d)); avvisa(p); },
    doc(p) {
      assert.equal(p.split('/').length % 2, 0, `percorso ${p}`);
      return { get: async () => foto(p), delete: async () => { dati.delete(p); },
        acquire: async ({ holder }) => { const c = turni.get(p); if (c && c.holder !== holder && c.fine > Date.now()) return { acquired: false }; turni.set(p, { holder, fine: Date.now() + 10_000 }); return { acquired: true }; },
        set: async (d) => { const t = JSON.stringify(d); assert.ok(Buffer.byteLength(t) <= 256 * 1024, `${p}: documento troppo grande`); scritture++; dati.set(p, JSON.parse(t)); avvisa(p); },
        onSnapshot(f) { ascolta.set(p, [...(ascolta.get(p) ?? []), f]); queueMicrotask(() => f(foto(p))); return () => ascolta.set(p, ascolta.get(p).filter((x) => x !== f)); } };
    } };
}
const apri = (nome) => {
  const tipo = nome.split('-')[0], o = motore.crea(tipo);
  // La divisione del tono va detta prima: bach non la salva con la musica.
  if (nome.startsWith('roll-2')) motore.cambia(o, 'tonedivision', '8');
  motore.file.writeFile('/i.txt', readFileSync(`${radice}kit-max/risultati/${nome}.txt`));
  motore.invia(o, 0, 'read /i.txt'); motore.avanza(600); return [tipo, o];
};
const nomi = readdirSync(radice + 'kit-max/risultati').filter((f) => f.endsWith('.txt') && /^(roll|score)/.test(f)).map((f) => f.slice(0, -4));
const tutto = (o) => unisci(leggiBrano(motore, o));

for (const nome of nomi) await prova(`${nome}: esportazioni e ritorno dall'archivio`, async () => {
  const [tipo, o] = apri(nome), db = archivio();
  assert.equal(Buffer.from(esporta(motore, o, 'midi')).toString('latin1', 0, 4), 'MThd');
  if (tipo === 'score') assert.match(Buffer.from(esporta(motore, o, 'musicxml')).toString(), /<\/score-partwise>/);
  else assert.throws(() => esporta(motore, o, 'musicxml'));
  motore.cambia(o, 'tonedivision', '8'); motore.cambia(o, 'bgcolor', '0.9 1. 1. 1.');
  const a = await creaCondivisione({ motore, oggetto: o, tipo, db }); a.chiudi();
  const p = motore.crea(tipo), b = await creaCondivisione({ motore, oggetto: p, tipo, db }); b.chiudi();
  assert.equal(tutto(p), tutto(o)); assert.equal(motore.leggi(p, 'tonedivision'), '8'); assert.equal(motore.leggi(p, 'bgcolor'), motore.leggi(o, 'bgcolor')); assert.equal(b.versione, a.versione);
});
await prova('messaggi di Claude, risposta e versione', async () => {
  const db = archivio(), o = motore.crea('roll'), c = await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db });
  const v = db.dati.get('stato/roll').versione;
  db.scrivi('messaggi/roll', { n: 1, su: v, messaggi: ['addchord 1 [0. [6000. 500. 100]]', 'dump body', 'nonesiste 3'] });
  const r = await quando(() => db.dati.get('risposte/roll'));
  assert.deepEqual(r.esiti.map((e) => e.riuscito), [true, true, false]); assert.match(r.esiti[1].uscite[0].llll, /6000/);
  assert.equal(r.versione, v + 1); assert.match(db.dati.get('stato/roll').corpo, /6000/);
  // Lo stesso numero non si ripete; dopo una modifica a mano la versione vecchia si rifiuta.
  db.scrivi('messaggi/roll', { n: 1, su: v, messaggi: ['clearall'] }); await attendi(100);
  motore.invia(o, 0, 'addchord 1 [1000. [6200. 500. 100]]');
  db.scrivi('messaggi/roll', { n: 2, su: v + 1, messaggi: ['clearall'] });
  const r2 = await quando(() => db.dati.get('risposte/roll').n === 2 && db.dati.get('risposte/roll'));
  assert.match(r2.rifiutato, /changed after version/); assert.match(leggiBrano(motore, o).corpo, /6000.*6200/); c.chiudi();
});
await prova('i messaggi durante l\'ascolto lo fermano e si eseguono', async () => {
  const db = archivio(), o = motore.crea('roll'); let suona = true, fermate = 0;
  const c = await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db, suonando: () => suona, ferma: () => { suona = false; fermate++; } });
  db.scrivi('messaggi/roll', { n: 1, su: db.dati.get('stato/roll').versione, messaggi: ['addchord 1 [0. [6000. 500. 100]]'] });
  const r = await quando(() => db.dati.get('risposte/roll'));
  assert.deepEqual([r.rifiutato, r.fermato, fermate, r.esiti[0].riuscito], ['', true, 1, true]); assert.match(leggiBrano(motore, o).corpo, /6000/); c.chiudi();
});
await prova('selezione, e nessuna scrittura se non cambia nulla', async () => {
  const [tipo, o] = apri('roll-1-note-semplici'), db = archivio(); motore.misura(o, 900, 300); motore.disegna(o);
  const c = await creaCondivisione({ motore, oggetto: o, tipo, db }), prima = c.versione;
  motore.invia(o, 0, 'sel all'); await quando(() => db.dati.get('stato/roll').selezionati > 0); assert.equal(c.versione, prima);
  const s = db.scritture; motore.disegna(o); await c.salva(); await attendi(1200); assert.equal(db.scritture, s); c.chiudi();
});
await prova('un brano enorme va a pezzi e torna uguale', async () => {
  const db = archivio(), o = motore.crea('roll');
  motore.invia(o, 0, `roll [ ${Array.from({ length: 12000 }, (_, i) => `[ ${i * 100}. [ ${6000 + (i % 1200)}. 100. 90 0 ] 0 ]`).join(' ')} 0 ]`); motore.avanza(600);
  const a = await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db }); assert.ok(db.dati.get('stato/roll').parti > 1);
  motore.invia(o, 0, 'addchord 1 [5000000. [6000. 500. 100]]'); await a.salva(); a.chiudi();
  assert.equal([...db.dati.keys()].filter((k) => k.startsWith('parti/')).length, db.dati.get('stato/roll').parti);
  const p = motore.crea('roll'); (await creaCondivisione({ motore, oggetto: p, tipo: 'roll', db })).chiudi(); assert.equal(tutto(p), tutto(o));
  assert.equal(aPezzi('è ♯ '.repeat(1000), 100).join(''), 'è ♯ '.repeat(1000));
});
await prova('i dati accanto all\'llll (mappa del warp) si salvano e tornano', async () => {
  const db = archivio(), o = motore.crea('roll'); motore.invia(o, 0, 'roll [ [ 1000. [ 6000. 500. 100 ] ] ]'); motore.avanza(600);
  const { Warp } = await import(pagina + '/script/warp.js'), w = new Warp(motore, o);
  const accanto = (x) => ({ leggi: () => (x.marker.length ? x.testo() : ''), metti: (t) => x.riprendi(t), su: (f) => x.su(f) });
  const a = await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db, accanto: accanto(w) });
  w.aggiungi(700); await quando(() => db.dati.get('stato/roll').warp); a.chiudi();
  const p = motore.crea('roll'), z = new Warp(motore, p);
  (await creaCondivisione({ motore, oggetto: p, tipo: 'roll', db, accanto: accanto(z) })).chiudi();
  assert.equal(z.testo(), w.testo()); assert.equal(z.marker.length, 1);
});
await prova('barra rovesciata, titolo, undo dopo la riapertura', async () => {
  const db = archivio(), o = motore.crea('roll'); let nome = 'Il mio brano';
  motore.invia(o, 0, String.raw`roll [ [ 0. [ 6000. 900. 100 [ slots [ 7 "a\\b c\"d" ] ] ] ] ]`); motore.avanza(600);
  (await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db, titolo: { leggi: () => nome, metti() {} } })).chiudi();
  const p = motore.crea('roll'), prima = tutto(o); let letto;
  (await creaCondivisione({ motore, oggetto: p, tipo: 'roll', db, titolo: { leggi: () => letto, metti: (n) => { letto = n; } } })).chiudi();
  assert.equal(tutto(p), prima); assert.match(prima, /a\\b c/); assert.equal(letto, nome); assert.equal(db.dati.get('stato/roll').versione, 1);
  motore.invia(p, 0, 'undo'); motore.avanza(100); assert.equal(tutto(p), prima);
});
await prova('la stessa pagina aperta due volte', async () => {
  const db = archivio(), o = motore.crea('roll'), p = motore.crea('roll');
  const a = await creaCondivisione({ motore, oggetto: o, tipo: 'roll', db }), b = await creaCondivisione({ motore, oggetto: p, tipo: 'roll', db });
  db.scrivi('messaggi/roll', { n: 1, messaggi: ['addchord 1 [0. [6000. 500. 100]]'] });
  await quando(() => /6000/.test(leggiBrano(motore, o).corpo) && /6000/.test(leggiBrano(motore, p).corpo));
  motore.invia(p, 0, 'tonedivision 4'); motore.invia(p, 0, 'addchord 1 [900. [6250. 500. 100]]'); await b.salva();
  await quando(() => tutto(o) === tutto(p)); assert.equal(motore.leggi(o, 'tonedivision'), '4'); assert.equal((tutto(o).match(/6000/g) ?? []).length, 1);
  const s = db.scritture; await attendi(1500); assert.equal(db.scritture, s); a.chiudi(); b.chiudi();
});
console.log(`${riuscite} prove riuscite`);
