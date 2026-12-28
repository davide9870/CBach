// lettore.js — apre un file .dorico (uno zip) e ne legge l'albero «score.dtn». Niente browser: gira anche in Node.
// Il formato non è pubblicato da Steinberg: la descrizione è di Kamil Barański (dorico-file-format, vedi LICENZE.md).
//
//   const radice = await leggiDorico(byte)       byte: Uint8Array
//   nodo: { nome, valore } oppure { nome, figli: [ … ], elenco: vero se è una lista }
//   figlio(nodo, 'flows', 'array')    il nodo in fondo al percorso, o null
//   valore(nodo, 'data', 'text')      il suo testo, '' se manca
//   tipato('list: {int: 3}, {bool: true}, {}')   → [3, true, null]
//   frazione('53/2')                  → [53, 2]

// ---- Zip: si parte dall'elenco in fondo al file.
export function voci(byte) {
  if (byte.length < 22) throw new Error('This is not a Dorico project.');
  const v = new DataView(byte.buffer, byte.byteOffset, byte.byteLength); let e = byte.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This is not a Dorico project.');
  const fuori = new Map(); let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('This Dorico project is damaged.');
    const nome = v.getUint16(p + 28, true), inizio = v.getUint32(p + 42, true), da = inizio + 30 + v.getUint16(inizio + 26, true) + v.getUint16(inizio + 28, true);
    fuori.set(new TextDecoder().decode(byte.subarray(p + 46, p + 46 + nome)), { metodo: v.getUint16(p + 10, true), byte: byte.subarray(da, da + v.getUint32(p + 20, true)) });
    p += 46 + nome + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return fuori;
}
async function apri({ metodo, byte }) {
  if (metodo === 0) return byte;
  if (metodo !== 8) throw new Error('This Dorico project uses an unknown compression.');
  return new Uint8Array(await new Response(new Blob([byte]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

// ---- Albero: due tabelle di testi, poi i record in ordine di visita. Il tipo si conta dal primo record.
export function albero(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), testo = new TextDecoder(); let p = 8;
  const u32 = () => { const n = v.getUint32(p, true); p += 4; return n; };
  const tavola = () => { const n = u32(), l = []; for (let i = 0; i < n; i++) { const fine = b.indexOf(0, p); if (fine < 0) throw new Error('This Dorico project is damaged.'); l.push(testo.decode(b.subarray(p, fine))); p = fine + 1; } return l; };
  const leb = () => { let n = 0, peso = 1, x; do { x = b[p++]; if (x === undefined) throw new Error('This Dorico project is damaged.'); n += (x & 127) * peso; peso *= 128; } while (x > 127); return n; };
  const nomi = tavola(), valori = tavola(), quanti = u32(), base = b[p], nodi = [];
  while (p < b.length) {
    const tipo = (b[p++] - base) & 255, nome = nomi[leb()];
    if (tipo === 254) nodi.push({ nome, valore: valori[leb()] });
    else if (tipo === 255) { leb(); nodi.push({ nome, figli: [], elenco: true }); }
    else if (tipo < 2) { leb(); const figli = []; for (let n = leb(); n > 0; n--) figli.push(leb()); nodi.push({ nome, figli, elenco: tipo === 1 }); }
    else throw new Error('This Dorico project has a format that cannot be read yet.');
  }
  if (nodi.length !== quanti) throw new Error('This Dorico project is damaged.');
  for (const n of nodi) if (n.figli) n.figli = n.figli.map((i) => nodi[i]);
  return nodi[0];
}

// Un file col nome .dorico, o uno zip con dentro un progetto (un .llll di bach non comincia mai come uno zip).
export function eDorico(byte, nomeFile = '') {
  if (/\.dorico$/i.test(nomeFile)) return true;
  try { return byte[0] === 0x50 && byte[1] === 0x4b && voci(byte).has('score.dtn'); } catch { return false; }
}
export async function leggiDorico(byte) {
  const l = voci(byte), s = l.get('score.dtn');
  if (!s) throw new Error(l.has('score.xml') ? 'This project comes from an old Dorico: open it in a recent one, save it and try again.' : 'This is not a Dorico project.');
  const r = albero(await apri(s)); if (r.nome !== 'kScore') throw new Error('This is not a Dorico project.');
  return r;
}

// ---- Camminare nell'albero
export function figlio(n, ...percorso) { for (const k of percorso) { n = n?.figli?.find((x) => x.nome === k); if (!n) return null; } return n; }
export const valore = (n, ...percorso) => figlio(n, ...percorso)?.valore ?? '';
export const figli = (n, ...percorso) => figlio(n, ...percorso)?.figli ?? [];

// I valori con il tipo scritto davanti: «int: 3», «string: "kAccent"», «steamVariantList:list: {int: 0}, {}, {bool: true}».
export function tipato(t) {
  const s = String(t ?? ''); let p = 0;
  const uno = () => {
    if (s.startsWith('steamVariantList:', p)) p += 17;
    const m = /^(list|int|bool|double|string|null): ?/.exec(s.slice(p)); if (!m) return s.slice(p);
    p += m[0].length;
    if (m[1] === 'null') return null;
    if (m[1] === 'string') {
      if (s[p] === '"') { let q = p + 1; while (q < s.length && s[q] !== '"') q += s[q] === '\\' ? 2 : 1; const r = s.slice(p + 1, q).replace(/\\(.)/g, '$1'); p = q + 1; return r; }
      const q = /[,}]|$/.exec(s.slice(p)).index, r = s.slice(p, p + q); p += q; return r;
    }
    if (m[1] === 'list') { const l = []; while (s[p] === '{') { p++; l.push(s[p] === '}' ? null : uno()); while (p < s.length && s[p] !== '}') p++; p++; if (s.startsWith(', ', p)) p += 2; } return l; }
    const q = /[,}]|$/.exec(s.slice(p)).index, r = s.slice(p, p + q); p += q;
    return m[1] === 'bool' ? r === 'true' : Number(r);
  };
  return uno();
}
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
export const frazione = (t) => { const [a, b = 1] = String(t || 0).split('/').map(Number); if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error(`Not a position: ${t}`); const g = mcd(a, b) || 1; return [a / g, b / g]; };
