// banco.mjs — apre la pagina in Chromium, suona e registra ciò che esce dai suoni,
// prima del limitatore. Serve alle prove in prova.mjs.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const TIPI = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };

export async function apri(radice, { senza } = {}) {
  const server = createServer(async (q, r) => {
    const f = join(radice, normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/\/$/, "/index.html"));
    try { const d = await readFile(f); r.writeHead(200, { "content-type": TIPI[extname(f)] ?? "application/octet-stream" }); r.end(d); } catch { r.writeHead(404); r.end(); }
  }); await new Promise((f) => server.listen(0, "127.0.0.1", f));
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const p = await browser.newPage({ viewport: { width: 1100, height: 700 } }), console_ = [];
  p.on("console", (m) => { if (m.type() !== "log") console_.push(m.text()); }); p.on("pageerror", (e) => console_.push("ERRORE " + e.message));
  await p.addInitScript(() => { window.CBACH_INTERFACCIA = true; });
  if (senza) await p.route(senza, (r) => r.abort());   // per provare che cosa succede quando un file manca
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.waitForFunction(() => window.ascolto, null, { timeout: 30000 });
  await p.evaluate(async () => {
    // Play premuto quando l'audio non è ancora stato preparato: la prima nota deve aspettarlo.
    const adAudioSpento = async () => {
      const o = riquadri.roll.oggetto, r = [], v = ascolto.suoni.suona; ascolto.suoni.suona = function (...a) { r.push(a[3] - this.ora); return v.apply(this, a); };
      motore.invia(o, 0, "roll [ [ 0. [ 6000. 100. 100 ] ] [ 200. [ 6400. 100. 100 ] ] ]"); const t = performance.now(); ascolto.suona(o);
      while (r.length < 2 && performance.now() - t < 15000) await new Promise((f) => setTimeout(f, 20));
      await new Promise((f) => setTimeout(f, 400)); ascolto.suoni.suona = v; return { anticipi: r, tardi: ascolto.conta.tardi, attesa: performance.now() - t - 600 };
    };
    const s = ascolto.suoni; window.adAudioSpento = await adAudioSpento(); await s.prepara();
    const codice = `registerProcessor("registra", class extends AudioWorkletProcessor { process([i]) { this.port.postMessage([currentFrame, i[0]?.slice() ?? null]); return true; } });`;
    await s.contesto.audioWorklet.addModule(URL.createObjectURL(new Blob([codice], { type: "text/javascript" })));
    const n = new AudioWorkletNode(s.contesto, "registra", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" }); s.uscita.connect(n);
    window.nastro = null; n.port.onmessage = ({ data }) => { if (window.nastro) window.nastro.push(data); };
    window.dorme = (ms) => new Promise((f) => setTimeout(f, ms));
    // Suona e registra. passi: [[ms dall'inizio, funzione]]. Dà il segnale, il primo campione e il cursore a ogni fotogramma.
    window.registra = async (tipo, ms, passi = []) => {
      const o = riquadri[tipo].oggetto, c = s.contesto; ascolto.conta = { note: 0, tardi: 0, peggio: 0 }; window.nastro = []; const cursore = [], uscite = [];
      const smetti = motore.su("uscita", (x, n, t) => { if (x === o && n >= 6 && !t.startsWith("domain")) uscite.push([motore.adesso(), t]); });
      const inizio = performance.now(); let vivo = true;
      (function segna() { if (!vivo) return; cursore.push([c.currentTime - s.latenza, ascolto.cursore(o)]); requestAnimationFrame(segna); })();
      for (const [quando, f] of passi) { await dorme(Math.max(0, quando - (performance.now() - inizio))); await f(o, ascolto, motore); }
      await dorme(Math.max(0, ms - (performance.now() - inizio))); vivo = false; smetti(); await dorme(50);
      const n = window.nastro; window.nastro = null; const primo = n[0][0], y = new Float32Array(n.length * 128); n.forEach(([f, b]) => { if (b) y.set(b, f - primo); });
      const u = new Uint8Array(y.buffer); let t = ""; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
      return { sr: c.sampleRate, primo, y: btoa(t), cursore, uscite, conta: ascolto.conta, base: ascolto.base };
    };
  });
  return { p, console: console_, async chiudi() { await browser.close(); server.close(); },
    async registra(tipo, ms, passi) {
      const r = await p.evaluate(`registra(${JSON.stringify(tipo)}, ${ms}, [${(passi ?? []).map(([t, f]) => `[${t}, ${f}]`)}])`);
      const b = Buffer.from(r.y, "base64"); return { ...r, y: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) };
    } };
}
