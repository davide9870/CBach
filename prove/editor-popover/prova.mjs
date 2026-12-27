// prova.mjs — il popover nella pagina vera, con un collegamento di prova al posto di base.js.
//   CBACH=/percorso/skill/cbach node prova.mjs
import { readFile } from 'node:fs/promises';
import { pagina } from './immagini.mjs';

const { p, errori, chiudi } = await pagina({ opzioni: { viewport: { width: 1000, height: 420 } } });
await p.route('**/editor/*.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: await readFile(new URL(`../../web/editor/${r.request().url().split('/').pop()}`, import.meta.url)) }));
await p.evaluate(async () => {
  const { creaCbach } = await import('/cbach.js'), { leggiBrano } = await import('/condividi.js');
  const { creaLivello } = await import('/livello.js'), { creaPopover, testiDiTempo, disegnaTesti } = await import('/editor/popover.js');
  const cbach = await creaCbach(), casa = document.createElement('div'); document.body.append(casa);
  const mod = cbach.crea('score', casa), { motore } = cbach, o = mod.oggetto;
  let uscite = [];
  motore.su('uscita', (x, n, t) => { if (x === o) uscite.push(t); });
  const manda = (t) => { const r = motore.invia(o, 0, t); motore.avanza(600); motore.disegna(o); return r; };
  const chiedi = (t) => { uscite = []; manda(t); return uscite[0] ?? ''; };
  manda('score [ [ [[4 4] [[1/4 60]]] [1/4 [6700 100 0 [slots [22 acc]]]] [1/4 [6700 100]] [1/4 [6700 100]] [1/4 [6700 100]] ] [ [[4 4]] [1/1 [6700 100]] ] ]');
  manda('zoom 140');
  const parse = (t) => { const k = t.match(/"(?:[^"\\]|\\.)*"|\[|\]|[^\s\[\]]+/g) ?? []; let i = 0; const f = () => { const a = []; while (i < k.length) { const x = k[i++]; if (x === '[') a.push(f()); else if (x === ']') return a; else a.push(x); } return a; }; return f(); };
  const R = (s) => { const [a, b = 1] = String(s).split('/').map(Number); return [a, b]; };
  const piu = ([a, b], [c, d]) => [a * d + c * b, b * d];
  const voci = () => parse(leggiBrano(motore, o).corpo.replace(/\[ ?leveltype \d+ ?\]/g, '')).slice(1).filter(Array.isArray).map((v) => v.filter(Array.isArray).map((m) => {
    const [sopra, sotto] = m[0][0]; let t = [0, 1], n = 0; const accordi = [];
    const giu = (l) => l.forEach((c) => { if (!Array.isArray(c)) return; if (typeof c[0] !== 'string') return giu(c); const dur = R(c[0].replace('-', '')), slot = {};
      for (const nota of c.slice(1)) for (const s of nota?.find?.((x) => x?.[0] === 'slots')?.slice(1) ?? []) slot[s[0]] = s.slice(1);
      accordi.push({ indice: ++n, pos: t, dur, pausa: c[0][0] === '-', slot }); t = piu(t, dur); });
    giu(m.slice(1)); return { metro: { sopra, sotto: +sotto }, accordi };
  }));
  const posizione = ({ voce, misura, pos }) => { const x = /pixel (-?[\d.]+)/.exec(chiedi(`timetopixel [${voce} ${misura} ${pos[0] ? `${pos[0]}/${pos[1]}` : '1/100000'}]`)); const y = parse(chiedi('dumpmeasurepixelpos')).slice(1)[voce - 1]?.[misura - 1]?.[1]; return x && y ? { x: +x[1], y: +y[0] } : null; };
  window.punto = { voce: 1, misura: 1, pos: [0, 1] };
  const storia = [];
  const editor = {
    casa: mod.riquadro.tela.parentElement, tela: mod.riquadro.tela,
    contesto: () => ({ punto: window.punto, scelta: [], voci: voci(), chiavi: String(motore.leggi(o, 'clefs')).split(' '), armature: String(motore.leggi(o, 'keys')).split(' '), pronte: new Set() }),
    esegui: (m) => { for (const x of m) { const r = manda(x); if (r.esito) return { ok: false, errore: r.errore }; } livello.chiedi(); return { ok: true }; },
    chiama: () => ({ ok: false }), posizione,
  };
  const pop = creaPopover(editor);
  const livello = mod.riquadro.livello ??= creaLivello(mod.riquadro);
  livello.aggiungi({ disegna: (c) => disegnaTesti(c, testiDiTempo(chiedi('dump markers')), posizione),
    prima: (e) => { if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return false; const t = pop.tasti.find(([k]) => k === `Shift+${e.code.slice(3)}`); if (!t) return false; t[1](); return true; } });
  window.cbachProva = { pop, corpo: () => leggiBrano(motore, o).corpo, fuoco: () => document.activeElement === mod.riquadro.tela };
  mod.riquadro.tela.focus();
});
const corpo = () => p.evaluate(() => cbachProva.corpo());
const campi = () => p.locator('.cbach-popover').count();
let fallite = 0; const attendi = (cond, nome) => { console.log(cond ? 'ok ' : 'NO ', nome); if (!cond) fallite++; };
async function scrivi(tasto, testo, punto = { voce: 1, misura: 1, pos: [0, 1] }) {
  await p.evaluate((q) => { window.punto = q; }, punto);
  await p.keyboard.press(tasto); await p.keyboard.type(testo);
}
await p.waitForTimeout(400);
const inizio = await corpo();
await scrivi('Shift+M', '7/9'); await p.screenshot({ path: '/tmp/p/aperto.png' });
await p.keyboard.press('Enter');
attendi(await campi() === 1 && await corpo() === inizio, 'errore: il campo resta aperto e nulla cambia');
await p.screenshot({ path: '/tmp/p/errore.png' });
await p.keyboard.press('Escape');
attendi(await campi() === 0 && await p.evaluate(() => cbachProva.fuoco()), 'Esc chiude e il fuoco torna allo score');
await scrivi('Shift+M', '3/4'); await p.keyboard.press('Enter');
attendi(await corpo() === inizio, 'metro che taglierebbe note: nulla cambia'); await p.keyboard.press('Escape');
await scrivi('Shift+D', 'mf<f'); await p.keyboard.press('Enter');
attendi(await campi() === 0 && /auto mf </.test(await corpo()), 'dinamiche con forcella');
await scrivi('Shift+P', 'sul pont.', { voce: 1, misura: 1, pos: [1, 4] }); await p.keyboard.press('Enter');
attendi(/24 "sul pont\."/.test(await corpo()), 'tecnica nello slot 24');
await scrivi('Shift+O', 'tr', { voce: 1, misura: 1, pos: [1, 2] }); await p.keyboard.press('Enter');
attendi(/22 tr/.test(await corpo()), 'trillo');
await scrivi('Shift+T', 'poco rit.', { voce: 1, misura: 1, pos: [3, 4] }); await p.keyboard.press('Enter');
await scrivi('Shift+B', 'double', { voce: 1, misura: 2, pos: [0, 1] }); await p.keyboard.press('Enter');
attendi(/barline t/.test(await corpo()), 'doppia stanghetta');
await scrivi('Shift+K', 'D'); await p.keyboard.press('Enter');
await scrivi('Shift+C', 'alto'); await p.keyboard.press('Enter');
await p.waitForTimeout(300);
await p.screenshot({ path: '/tmp/p/dopo.png' });
const gravi = errori.filter((x) => !/bell|SuperSonic/.test(x));
attendi(!gravi.length, `nessun errore nella pagina ${gravi.join(' | ')}`);
await chiudi(); process.exit(fallite ? 1 : 0);
