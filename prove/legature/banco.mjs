// banco.mjs — apre in Chromium una pagina con bach e le legature, senza audio.
// Nella pagina: crea(tipo, contenuto) prepara un oggetto con le sue legature.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const TIPI = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const PAGINA = `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><script type="module">
  import { avvia } from "./motore.js"; import { creaLegature } from "./script/legature.js";
  const motore = window.motore = await avvia(); window.errori = [];
  motore.su("console", (o, l, t) => { if (l === 2) errori.push(t); });
  window.crea = (tipo, testo) => {
    const o = motore.crea(tipo); motore.misura(o, 1000, 300); const l = creaLegature(motore, o, tipo, (t) => errori.push(t));
    const manda = (m) => { const e = motore.invia(o, 0, m); motore.avanza(0); motore.disegna(o); l.aggiorna(); if (e.esito) errori.push(m + ": " + e.errore); };
    if (testo) manda(testo);
    return { o, l, manda, S() { const r = l.comanda(); motore.avanza(0); motore.disegna(o); l.aggiorna(); return r; },
      tasto(k, mod = 0) { const u = motore.tasto(o, typeof k === "string" ? k.codePointAt(0) : k, mod, mod & 6 || typeof k !== "string" ? 0 : k.codePointAt(0)); motore.avanza(0); motore.disegna(o); l.aggiorna(); return u; },
      // Gli archi come posti nella voce, da 1: "v1:1-3".
      archi() { l.aggiorna(); const n = (a) => l.accordi.filter((b) => b.voce === a.voce).indexOf(a) + 1; return l.archi.map((x) => "v" + x.voce + ":" + n(x.inizio) + "-" + n(x.fine)).join(" "); },
      slot() { l.aggiorna(); return motore.accordi(o, l.slot).map((a) => (a.slot ?? ["-"]).join("|")).join(" , "); },
      corpo: () => motore.chiedi(o, "dump body")[0][1], tutto: () => motore.chiedi(o, "dump").map((x) => x[1]).join(" ") };
  };
  window.pronta = true;
</script>`;
export async function apri(radice) {
  const server = createServer(async (q, r) => {
    const nome = new URL(q.url, "http://x").pathname; if (nome === "/legature-prova") { r.writeHead(200, { "content-type": "text/html" }); r.end(PAGINA); return; }
    const f = join(radice, normalize(decodeURIComponent(nome)).replace(/\/$/, "/index.html"));
    try { const d = await readFile(f); r.writeHead(200, { "content-type": TIPI[extname(f)] ?? "application/octet-stream" }); r.end(d); } catch { r.writeHead(404); r.end(); }
  }); await new Promise((f) => server.listen(0, "127.0.0.1", f));
  const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  p.on("pageerror", (e) => console.log("ERRORE nella pagina: " + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/legature-prova`); await p.waitForFunction(() => window.pronta, null, { timeout: 30000 });
  return { p, async chiudi() { await browser.close(); server.close(); } };
}
