// Uso: BRANO=0|1|2 node prove/editor/finale/mischiati.mjs [semi] [azioni]     (serve uscita/web e playwright)
// Azioni a caso di tutte le parti, una dopo l'altra, sullo stesso brano. Dopo ognuna si controlla che:
//   - un'azione rifiutata non cambi nulla; un annulla riporti il testo di prima e un ripeti quello di dopo, identici;
//   - ogni misura resti piena; la pagina non dia errori. A ogni seme corrisponde sempre la stessa sequenza.
import { pagina } from '../pagina.mjs';
const [semi = '1,2,3', azioni = '40'] = process.argv.slice(2);
const q = (n, d = '1/4') => `[${d} [${n} 100]] `, m = (x) => `[ [[4 4] [[1/4 72]]] ${x}] `;
const V1 = m(q(6000) + q(6200) + q(6400) + q(6500)) + m(q(6700, '1/8') + q(6900, '1/8') + q(7100, '1/2') + q(7200)) + m(q(7400, '1/2') + '[1/4 [6700 100] [7100 100]] [-1/4] ') + m(q(6000, '1/1')) + m(q(6400) + q(6400) + q(6500, '1/2'));
const V2 = m(q(4800, '1/1')) + m(q(5000, '1/2') + q(5200, '1/2')) + m(q(5300) + q(5500) + q(5700) + q(5900)) + m('[-1/1] ') + m(q(4800, '1/2') + q(4300, '1/2'));
const SEMPLICE = `score [clefs G F] [ ${V1}] [ ${V2}]`;
// Insolito: accordi, quarti di tono, terzine annidate, acciaccature, metri corti, note tenute, una misura vuota; e un brano di una sola misura.
const mm = (a, b, x) => `[ [[${a} ${b}] [[1/4 72]]] ${x}] `;
const STRANO = `score [clefs G FG] [ ${mm(5, 8, '[1/4 [6050 100] [6400 100]] [1/8 [6750 80]] [1/4 [7200 100 1]]')}${mm(7, 16, '[1/16 [7200 100]] [1/8 [7100 100]] [-1/8] [1/8 [6900 100] [7300 100] [7650 100]]')}${mm(4, 4, '[1/12 [6000 100]] [1/12 [6200 100]] [1/12 [6400 100]] [1/20 [6500 100]] [1/20 [6600 100]] [1/20 [6700 100]] [1/20 [6800 100]] [1/20 [6900 100]] [1/2 [7000 100]]')}${mm(1, 8, '[1/8 [8450 100]]')} ] [ ${mm(5, 8, '[5/8 [4800 100]]')}${mm(7, 16, '[-7/16]')}${mm(4, 4, '[g1/8 [5000 100]] [1/1 [4800 100] [5500 100]]')}${mm(1, 8, '[-1/8]')} ]`;
const CORTO = `score [clefs G] [ ${mm(4, 4, '[-1/1]')} ]`;
const BRANI = [SEMPLICE, STRANO, CORTO], BRANO = BRANI[Number(process.env.BRANO ?? 0)];
const { p, errori, chiudi } = await pagina(BRANO);
await p.exposeFunction('premi', (t) => p.keyboard.press(t === '.' ? 'Period' : t));
let guasti = 0; const conteggi = {};
for (const seme of semi.split(',').map(Number)) {
  let s = seme * 2654435761 >>> 0; const caso = (n) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; }, uno = (l) => l[caso(l.length)];
  await p.evaluate((t) => { cbach.invia('score', t); base.scegli([]); }, BRANO); await p.waitForTimeout(400);
  const storia = [];
  for (let i = 0; i < Number(azioni); i++) {
    const quante = uno([0, 1, 1, 2, 3, 5]), v = 1 + caso(BRANO === CORTO ? 1 : 2), da = caso(1000);
    const [nome, tipo, ...a] = uno([
      ['Shift+D', 'pop', uno(['p', 'mf<f', 'f>o', 'o<mp', 'pp', '<', '>', 'none'])], ['Shift+C', 'pop', uno(['bass', 'treble', 'alto', '8va', '8vb', '15ma', 'loco', 'none'])],
      ['Shift+M', 'pop', uno(['3/4', '4/4', '5/8', '2/2', '7/8', 'none'])], ['Shift+R', 'pop', uno(['1', '3', '////', '32', '22', '0'])], ['Shift+O', 'pop', uno(['tr', 'gliss', 'none'])],
      ['Shift+P', 'pop', uno(['pizz.', 'arco', 'none'])], ['Shift+H', 'pop', uno(['fermata', 'breath', 'caesura'])], ['Shift+B', 'pop', uno(['1', '+2', '-1', 'double'])], ['Shift+T', 'pop', uno(['q=90', 'rit.', 'none'])],
      ['Shift+G', 'pop', uno(['3:2', '5:4', '3'])],
      ...['Alt+ArrowRight', 'Alt+ArrowLeft', 'Alt+ArrowUp', 'Alt+ArrowDown', 't', 'u', '4', '5', '6', '7', '.', 'Backspace', 'o', 's'].map((t) => [t, 'tasto', t]),
      ['tecniche', 'tec'], ['scorre', 'scorre'],
    ]);
    const r = await p.evaluate(async ([tipo, a, v, da, quante, i]) => {
      const calma = (n = 90) => new Promise((f) => setTimeout(f, n)), tutti = base.musica()[v - 1]?.flatMap((m, j) => m.accordi.map((_, k) => ({ voce: v, misura: j + 1, indice: k + 1 }))) ?? [];
      if (!tutti.length) return { vuoto: true };
      const x = da % tutti.length; base.scegli(tutti.slice(x, x + quante)); base.riquadro.tela.focus(); await calma(40);
      // bach non annulla le definizioni dei segni: contano solo quelle delle tecniche, che la pagina rimette.
      const testo = () => `${base.testo().replace(/\[ articulationinfo .*?(?=\[ noteheadinfo)/s, '')} ${JSON.stringify(base.tecniche.elenco())}`, prima = testo(), passi = [];
      let esito = '';
      if (tipo === 'pop') { const e = base.popover.esegui(a[0], a[1]); esito = String((await e) ?? ''); }
      else if (tipo === 'tasto') await window.premi(a[0]);
      else if (tipo === 'tec') { const l = base.tecniche.elenco(); const r = base.tecniche.salva(l.length ? [] : [{ nome: 'pizz.', breve: '', font: 'Bravura', codice: 0xE631, sotto: false }], new Map()); esito = r.errore ?? ''; }
      else base.scorrimento.accendi(!(i % 2));
      await calma(130);
      const dopo = testo(); let annullato = dopo, rifatto = dopo;
      if (dopo !== prima) { base.annulla(); await calma(130); annullato = testo(); base.annulla(true); await calma(130); rifatto = testo(); }
      const storte = [];
      base.musica().forEach((voce, vi) => voce.forEach((m, mi) => { const [n, d] = m.metro ?? []; if (!n || !m.accordi.length) return; const somma = m.accordi.reduce((t, c) => t + Math.abs(c.durata[0] / c.durata[1]), 0); if (Math.abs(somma - n / d) > 1e-6) storte.push(`v${vi + 1} m${mi + 1}: ${somma} su ${n}/${d}`); }));
      const ferma = base.scelta().some((x) => !x.pausa);
      let riletto = null;
      if (i % 8 === 7) { const numeri = (x) => { const n = new Map(); return x.replace(/ ?\[ widthfactor [\d.]+ \]/g, '').replace(/\[ 21 \] ?/g, '').replace(/\[ slots \] /g, '').replace(/\[ (inizio|fine) (\d+) \]/g, (_, a, k) => `[ ${a} ${n.get(k) ?? (n.set(k, n.size + 1), n.size)} ]`); };   // rileggendo, le legature cambiano numero e lo spazio per le chiavi si rifà
        const t = numeri(base.testo()); cbach.invia('score', `score ${base.testo().replace(/^score /, '')}`); await calma(250); const u = numeri(base.testo());
        // Lo spazio fra i righi è calcolato, e spazio.js lascia fermo chi è a posto entro 1,5: dopo la rilettura può variare di meno di tanto.
        const spazi = (x) => (/\[ voicespacing ([\d. ]+)\]/.exec(x)?.[1] ?? '').trim().split(' ').map(Number), senza = (x) => x.replace(/\[ voicespacing [\d. ]+\]/, ''), a = spazi(t), b = spazi(u);
        if (senza(u) !== senza(t) || a.some((v, k) => Math.abs(v - b[k]) >= 1.5)) riletto = [u, t]; }
      return { ferma, riletto, esito, cambia: dopo !== prima, prima, dopo, annullato, rifatto, storte };
    }, [tipo, tipo === 'pop' ? [nome, ...a] : a, v, da, quante, i]);
    if (r.vuoto) continue;
    const detto = `${nome}${a[0] && tipo === 'pop' ? ` «${a[0]}»` : ''} su ${quante} (voce ${v}, ${da})`; storia.push(detto);
    const c = conteggi[nome] ??= { fatte: 0, rifiutate: 0, ferme: 0 }; if (r.esito) c.rifiutate++; else if (r.cambia) c.fatte++; else c.ferme++;
    const no = [], diverso = (x, y) => { let k = 0; while (k < x.length && x[k] === y[k]) k++; return `…${x.slice(Math.max(0, k - 70), k + 90)}…  invece di  …${y.slice(Math.max(0, k - 70), k + 90)}…`; };
    if (r.esito && r.cambia) no.push(`rifiutata («${r.esito}») ma il brano cambia`);
    // Lo spazio fra i righi è calcolato: dopo un annulla bach può mettere le note qualche pixel più in là, e una scritta
    // ne incontra un'altra. Fino a 3 unità è lo stesso posto.
    const spazi = (x) => (/voicespacing ([\d. ]+)/.exec(x)?.[1] ?? '').trim().split(' ').map(Number), pari = (x, y) => spazi(x).length === spazi(y).length && spazi(x).every((n, k) => Math.abs(n - spazi(y)[k]) <= 3);
    if (pari(r.annullato, r.prima)) r.annullato = r.annullato.replace(/voicespacing [\d. ]+/, /voicespacing [\d. ]+/.exec(r.prima)?.[0] ?? '$&');
    if (pari(r.rifatto, r.dopo)) r.rifatto = r.rifatto.replace(/voicespacing [\d. ]+/, /voicespacing [\d. ]+/.exec(r.dopo)?.[0] ?? '$&');
    if (r.annullato !== r.prima && r.cambia) no.push(`annulla non torna: ${diverso(r.annullato, r.prima)}`);
    if (r.rifatto !== r.dopo) no.push(`ripeti non torna: ${diverso(r.rifatto, r.dopo)}`);
    if (r.riletto) no.push(`salvato e riletto non è uguale: ${diverso(...r.riletto)}`);
    if (process.env.FERME && !r.cambia && !r.esito && r.ferma && /^(Alt|[tuo.4-7s]$)/.test(nome)) console.log(`--  seme ${seme} azione ${i + 1}: ${detto} non cambia nulla`);
    if (r.storte.length) no.push(`misure non piene: ${r.storte.slice(0, 3).join('; ')}`);
    for (let k = errori.length; k--;) if (/no initial dynamics|Incoherent hairpin|mismatch with current microtonal|velocity assignment for dynamic mark/.test(errori[k])) errori.splice(k, 1);   // avviso di bach, senza danno
    if (errori.length) no.push(`errore di pagina: ${errori.splice(0).slice(0, 2).join(' | ').slice(0, 300)}`);
    if (no.length) { guasti++; console.log(`NO  seme ${seme} azione ${i + 1}: ${detto}\n      ${no.join('\n      ')}\n      prima: ${storia.slice(-4, -1).join(', ')}`); if (r.storte.length || r.annullato !== r.prima) { await p.evaluate((t) => cbach.invia('score', t), BRANO); await p.waitForTimeout(300); storia.length = 0; } }
  }
}
for (const [n, c] of Object.entries(conteggi).sort()) console.log(`    ${n}: ${c.fatte} fatte, ${c.rifiutate} rifiutate, ${c.ferme} senza effetto`);
console.log(guasti ? `${guasti} guasti` : 'nessun guasto'); await chiudi(); process.exit(guasti ? 1 : 0);
