// zip.js — un file dentro uno zip, senza compressione. Serve negli artifact, dove
// claude.ai lascia salvare .zip ma non .llll, .mid e .xml.
const TAVOLA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = (byte) => { let c = ~0; for (const b of byte) c = TAVOLA[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };

export function zip(nome, byte, quando = new Date()) {
  const n = new TextEncoder().encode(nome), crc = crc32(byte), inizio = 30 + n.length + byte.length, fuori = new Uint8Array(inizio + 46 + n.length + 22), v = new DataView(fuori.buffer);
  const ora = quando.getHours() << 11 | quando.getMinutes() << 5 | quando.getSeconds() >> 1, giorno = Math.max(0, quando.getFullYear() - 1980) << 9 | quando.getMonth() + 1 << 5 | quando.getDate();
  // I campi comuni alle due intestazioni; 0x800: il nome è in UTF-8.
  const comuni = (p) => { [20, 0x800, 0, ora, giorno].forEach((x, i) => v.setUint16(p + 2 * i, x, true)); [crc, byte.length, byte.length].forEach((x, i) => v.setUint32(p + 10 + 4 * i, x, true)); v.setUint16(p + 22, n.length, true); };
  v.setUint32(0, 0x04034b50, true); comuni(4); fuori.set(n, 30); fuori.set(byte, 30 + n.length);
  v.setUint32(inizio, 0x02014b50, true); v.setUint16(inizio + 4, 20, true); comuni(inizio + 6); fuori.set(n, inizio + 46);
  const fine = inizio + 46 + n.length;
  v.setUint32(fine, 0x06054b50, true); v.setUint16(fine + 8, 1, true); v.setUint16(fine + 10, 1, true); v.setUint32(fine + 12, 46 + n.length, true); v.setUint32(fine + 16, inizio, true);
  return fuori;
}
