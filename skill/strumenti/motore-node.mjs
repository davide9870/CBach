// motore-node.mjs — carica in Node lo stesso motore della pagina (motore.js),
// senza browser. Il disegno fa tutto il giro ma non lascia segni: per le
// immagini serve un browser (immagine.mjs).
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname, join } from 'node:path';

const TIPI = { '.wasm': 'application/wasm', '.json': 'application/json' };

// Ciò che motore.js e schermo.js chiedono al browser, ridotto al minimo.
function fingiBrowser() {
  const rete = globalThis.fetch;
  globalThis.fetch = async (u, opzioni) => {
    const url = String(u); if (!url.startsWith('file:')) return rete(u, opzioni);
    return new Response(await readFile(fileURLToPath(url)), { headers: { 'content-type': TIPI[extname(url)] ?? 'application/octet-stream' } });
  };
  const penna = () => new Proxy({ measureText: () => ({ width: 0, fontBoundingBoxAscent: 0, fontBoundingBoxDescent: 0 }) },
    { get: (o, nome) => o[nome] ?? (() => {}), set: () => true });
  globalThis.document = { fonts: { add() {} }, createElement: () => { const g = penna(); return { width: 0, height: 0, getContext: () => g, toDataURL: () => '' }; } };
  globalThis.FontFace = class { async load() { return this; } };
  globalThis.ImageData = class {};
  // Larghezza e altezza stanno nei primi byte del PNG.
  globalThis.Image = class { async decode() { const b = await readFile(fileURLToPath(this.src)); this.width = b.readUInt32BE(16); this.height = b.readUInt32BE(20); } };
}

export async function avviaNode(pagina) {
  if (!globalThis.document) fingiBrowser();
  const { avvia } = await import(pathToFileURL(join(pagina, 'motore.js')).href);
  return avvia();
}
