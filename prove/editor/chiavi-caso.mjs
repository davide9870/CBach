// Uso: node prove/editor/chiavi-caso.mjs [quanti brani] [seme]     (serve uscita/web, vedi pagina.mjs)
// Azioni a caso su brani a caso, nella pagina: chiavi, segni di ottava, metri, gruppi, scrittura, frecce, trascinamento,
// misure tolte e aggiunte. Dopo ogni azione si controlla che:
//   1. chiavi e ottave non cambino la musica più di quanto devono;
//   2. lo score mostrato sia quello che si ricava dalla musica vera;
//   3. l'ascolto dia le altezze vere;
//   4. un annulla riporti musica, chiavi e segni com'erano, e un ripristina li rimetta;
//   5. nessuna chiave copra una nota o una pausa del suo rigo.
import { pagina } from './pagina.mjs';
const quanti = Number(process.argv[2] ?? 12), seme0 = Number(process.argv[3] ?? 1), AZIONI = Number(process.env.AZIONI ?? 14);
let guasti = 0, passi = 0; const conta = {}, rifiutate = {}, avvisi = {}, stretti = {};
for (let seme = seme0; seme < seme0 + quanti; seme++) {
  let s = seme * 7919 + 13; const caso = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); }, uno = (l) => l[caso(l.length)];
  const alt = () => uno(['C', 'D', 'E', 'F', 'G', 'A', 'B']) + uno(['', '', '', '#', 'b']) + uno([4, 5, 5, 5, 6]), voci = 1 + caso(3), parti = voci === 3 ? uno(['[numparts 3]', '[numparts 2 1]', '[numparts 1 2]']) : voci === 2 ? uno(['', '[numparts 2]']) : '';
  const misura = () => { const f = uno([['1/4', '1/4', '1/4', '1/4'], ['1/8', '1/8', '1/4', '1/16', '1/16', '1/8', '1/4'], ['1/2', '1/4', '1/8', '1/8'], ['1/1'], ['3/8', '1/8', '1/4', '1/4']]); return `[ [[4 4]] ${f.map((d) => (caso(6) === 0 ? `[-${d}]` : `[${d} [${alt()} 100]${caso(5) === 0 ? ` [${alt()} 100]` : ''}]`)).join(' ')} ]`; };
  const T = `score [ clefs ${Array(voci).fill('G').join(' ')} ] ${parti} ${Array.from({ length: voci }, () => `[ ${Array.from({ length: 4 }, misura).join(' ')} ]`).join(' ')}`;
  const { p, errori, chiudi } = await pagina(T, { opzioni: { viewport: { width: 1500, height: 900 } } });
  await p.evaluate(async () => {
    const M = await import('/editor/mostrato.js'), metro = await import('/editor/metro.js'), { completa, leggiNote } = await import('/ascolto/note.js'), B = base, m = B.motore, o = B.oggetto;
    const nomi = (t) => [...M.accordi(M.leggi(t))].map((x) => `${x.v}.${x.m}.${x.a}:${x.durata.toFixed(4)}:${x.note.map((n) => M.centsDi(/^[A-G-]/.test(n[0]) && !/^-?\d/.test(n[0]) ? n[0] : M.nomeAutomatico(Number(n[0]))).toFixed(1)).join('+')}${x.note.map((n) => (n[2] === '1' ? '~' : '')).join('')}`).join(' ');
    const segni = (t, k = 'clef') => (M.leggi(t).find((x) => x[0] === 'markers') ?? []).slice(1).filter((x) => String(x[1]).startsWith(`${k}-`)).map((x) => `${x[0].join('.')}=${x[1]}`).sort().join(' ');
    window.stato = () => { const t = B.testo(); return { note: nomi(t), segni: segni(t), testo: t }; };
    window.controlla = () => {
      const male = [], vero = B.testo(), visto = B.testo({ mostrato: true });
      if (/\u00a0/.test(vero)) male.push('spazi invisibili nella musica vera'); if (/\b(chiave|armatura)-/.test(vero)) male.push('marker mostrati nella musica vera');
      const giusto = nomi(M.mostrata(vero)); if (giusto !== nomi(visto)) male.push(`mostrato diverso:\n   ${giusto}\n   ${nomi(visto)}`);
      let l = completa(m.note(o).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t))); try { for (const f of B.ascolto.modificatori) l = f(l, o); } catch (e) { male.push(`ascolto: ${e.message}`); }
      const cents = B.musica().flatMap((v) => v.flatMap((b) => b.accordi.flatMap((a) => a.note.map((n) => Math.round(n.cents))))), escono = new Set(l.map((n) => Math.round(n.cents))); for (const c of escono) if (!cents.includes(c)) male.push(`si sente ${c}, che nella musica non c'è`); for (const c of cents) if (!escono.has(c)) male.push(`${c} non si sente`);
      return male;
    };
    window.coperte = () => {
      const l = [], a = m.accordi(o, 0); if (!a.length) return l; const q = m.posizioni(o, a[0].id, a.at(-1).id).accordi.flatMap((x) => x.note);
      for (const k of B.chiavi.caselle()) for (const [x, y, w] of q) if (y > k.y0 - 6 && y < k.y1 + 6 && x + w / 2 > k.x0 + 3 && x - w / 2 < k.x1 - 3) l.push(`${k.q.chiave} ${k.q.v}.${k.q.m}.${k.q.p} (${Math.round(k.x0)}-${Math.round(k.x1)}) sopra la nota a ${Math.round(x)}`);
      return l;
    };
    // Lo spazio preparato per le chiavi: non è un guasto finché nulla si copre, ma si conta quante volte manca.
    window.spazi = () => { const f = (t) => [...M.accordi(M.leggi(t))].filter((x) => x.note.some((n) => /\u00a0/.test(JSON.stringify(n)))).map((x) => `${x.v}.${x.m}.${x.a}`).join(); return f(metro.mostrata(M.mostrata(B.testo()))) === f(B.testo({ mostrato: true })); };
  });
  const w = (ms = 120) => p.waitForTimeout(ms), registro = [], errore = async (che) => { guasti++; console.log(`GUASTO seme ${seme}, passo ${registro.length}: ${che}\n  brano: ${T}\n  azioni: ${registro.join(" ; ")}`); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-${seme}.png` }); };
  let rotto = false;
  for (let k = 0; k < AZIONI && !rotto; k++) {
    const prima = await p.evaluate(() => stato()), n = (() => { const voce = 1 + caso(voci); return { voce, misura: 1 + caso(4), indice: 1 + caso(5) }; })(), altro = { voce: n.voce, misura: Math.min(4, n.misura + caso(2)), indice: 1 + caso(5) };
    const azione = uno(['chiave', 'chiave', 'ottava', 'ottava', 'metro', 'gruppo', 'scrivi', 'freccia', 'trascina', 'misura', 'toglichiave', 'cancella', 'spostachiave']);
    const dati = { n, altro, chiave: uno(['F', 'G', 'Alto', 'Tenor', 'G8vb', 'F8va']), pos: uno(['0', '1/4', '1/2', '3/4', '1/8', '7/16']), tipo: uno(['8va', '8vb', '15ma', null]), metro: uno(['3/4', '4/4', '5/8', '2/4']), rapporto: uno(['3:2', '5:4']), lettera: uno([...'abcdefg']), su: caso(2), quanto: 3 + caso(20) };
    let r = true;
    if (['chiave', 'toglichiave', 'ottava', 'metro', 'gruppo'].includes(azione)) r = await p.evaluate(([azione, d]) => { const B = base, scegli = () => B.scegli([d.n, d.altro].filter((x) => B.musica()[x.voce - 1]?.[x.misura - 1]?.accordi[x.indice - 1]).map((x) => ({ ...x, note: [] }))); try {
      if (azione === 'chiave') return B.cambiaChiave({ voce: d.n.voce, misura: d.n.misura, posizione: d.pos }, d.chiave).ok;
      if (azione === 'toglichiave') { const q = B.chiavi.cambi()[0]; return q ? B.cambiaChiave({ voce: q.v, misura: q.m, posizione: q.p }, null).ok : false; }
      scegli(); if (azione === 'ottava') return B.ottava(d.tipo).ok; if (azione === 'metro') return B.cambiaMetro(d.n.misura, d.metro).ok; return B.gruppo(d.rapporto).ok; } catch (e) { return `ECCEZIONE ${e.stack}`; } }, [azione, dati]);
    else if (azione === 'misura') r = await p.evaluate((d) => { base.scegli([{ ...d.n, indice: 1, note: [] }]); const q = base.musica()[0].length; return !base.popover.esegui('Shift+B', d.su || q < 3 ? '+1' : '-1'); }, dati);
    else {
      const punto = await p.evaluate((d) => { const B = base, a = B.musica()[d.n.voce - 1]?.[d.n.misura - 1]?.accordi[d.n.indice - 1]; if (!a || a.pausa) return null; B.scegli([{ ...d.n, note: [] }]); const tutti = B.musica().flatMap((v) => v.flatMap((b) => b.accordi)).filter((x) => x.note.length), i = tutti.findIndex((x) => x.voce === d.n.voce && x.misura === d.n.misura && x.indice === d.n.indice), id = B.motore.accordi(B.oggetto, 0)[i].id, q = B.motore.posizioni(B.oggetto, id, id).accordi[0].note[0], r = B.riquadro.tela.getBoundingClientRect(); return [q[0] + r.left, q[1] + r.top]; }, dati);
      if (azione === 'spostachiave') { const c = await p.evaluate(() => { const k = base.chiavi.caselle()[0], r = base.riquadro.tela.getBoundingClientRect(); return k && [(k.x0 + k.x1) / 2 + r.left, (k.y0 + k.y1) / 2 + r.top]; }); if (!c) r = false; else { await p.mouse.move(...c); await p.mouse.down(); for (let i = 1; i <= 5; i++) await p.mouse.move(c[0] + (dati.su ? 1 : -1) * dati.quanto * i, c[1]); await p.mouse.up(); } }
      else if (!punto || punto[0] > 1480) r = false;
      else { await p.mouse.move(...punto);
        if (azione === 'freccia') await p.keyboard.press(`${uno(['Alt+', 'Alt+Shift+', 'Control+Alt+'])}Arrow${dati.su ? 'Up' : 'Down'}`);
        else if (azione === 'cancella') await p.keyboard.press('Backspace');
        else if (azione === 'scrivi') { await p.keyboard.press('Shift+N'); await p.keyboard.press(uno(['5', '6', '7'])); await p.keyboard.press(dati.lettera); await p.keyboard.press('Escape'); await p.evaluate(() => base.inserimento?.attiva(false)); }
        else { await p.mouse.down(); for (let i = 1; i <= 4; i++) await p.mouse.move(punto[0], punto[1] + (dati.su ? -1 : 1) * dati.quanto * i / 4); await p.mouse.up(); } }
    }
    registro.push(`${azione} ${JSON.stringify({ ...dati, n: Object.values(n).join('.'), altro: Object.values(altro).join('.') })}`); if (String(r).startsWith('ECCEZIONE')) { await errore(r); break; } if (r !== true) { registro.pop(); rifiutate[azione] = (rifiutate[azione] ?? 0) + 1; for (const x of errori.splice(0)) avvisi[x] = (avvisi[x] ?? 0) + 1; if ((await p.evaluate(() => stato())).note !== prima.note) { await errore(`${azione} rifiutata, ma la musica è cambiata`); break; } continue; }
    await w(220); passi++; conta[azione] = (conta[azione] ?? 0) + 1;
    const dopo = await p.evaluate(() => stato()), male = await p.evaluate(() => controlla());
    if (['chiave', 'toglichiave', 'spostachiave'].includes(azione) && dopo.note !== prima.note) male.push(`la chiave cambia la musica:\n   ${prima.note}\n   ${dopo.note}`);
    male.push(...await p.evaluate(() => coperte())); if (!(await p.evaluate(() => spazi()))) stretti[azione] = (stretti[azione] ?? 0) + 1; male.push(...errori.splice(0));
    // Un annulla e un ripristina.
    if (dopo.testo !== prima.testo) {
      const [x, y] = await p.evaluate(() => { const r = base.riquadro.tela.getBoundingClientRect(); return [r.left + 60, r.bottom - 6]; }); await p.mouse.move(x, y); await p.keyboard.press('Control+z'); await w(200); const ora = await p.evaluate(() => stato());
      if (ora.note !== prima.note || ora.segni !== prima.segni) male.push(`un annulla non basta:\n   ${prima.note} ${prima.segni}\n   ${ora.note} ${ora.segni}`);
      await p.keyboard.press('Control+Shift+z'); await w(200); const poi = await p.evaluate(() => stato()); if (poi.note !== dopo.note || poi.segni !== dopo.segni) male.push(`ripristina:\n   ${dopo.note} ${dopo.segni}\n   ${poi.note} ${poi.segni}`);
    }
    if (male.length) { await errore(male.join('\n  ')); rotto = true; }
  }
  await chiudi();
}
console.log(`\n${passi} azioni su ${quanti} brani (${Object.entries(conta).map(([k, n]) => `${k} ${n}`).join(', ')}): ${guasti} guasti\nrifiutate: ${JSON.stringify(rifiutate)}; avvisi di bach in quelle: ${JSON.stringify(avvisi)}; spazio per le chiavi da rifare: ${JSON.stringify(stretti)}`); process.exit(guasti ? 1 : 0);
