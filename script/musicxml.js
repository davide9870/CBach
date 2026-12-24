// musicxml.js — aggiunge le legature di portamento al MusicXML scritto da bach.score.
// bach esporta il file come sempre, poi qui si inseriscono i segni <slur>; il resto non cambia.
//
//   motore.invia(oggetto, 0, 'exportxml /x.xml'); motore.avanza(0);
//   const testo = conLegature(motore.file.readFile('/x.xml', { encoding: 'utf8' }), legature);
//
// Accordi del file e di bach si abbinano per ordine: parti, poi voci della parte (divise
// da <backup>), poi accordi, pause escluse. Se i conti non tornano si ferma con un errore.
export function conLegature(testo, legature) {
  legature.aggiorna();
  const { accordi, archi } = legature; if (!archi.length) return testo;
  const perVoce = [...Map.groupBy(accordi, (a) => a.voce)].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const file = [];   // una voce: [{ note, segno }], dove segno è il posto in cui inserire, e la voce dentro la sua parte
  for (const parte of testo.matchAll(/<part\s[^>]*>[\s\S]*?<\/part>/g)) {
    const voci = [];
    for (const misura of parte[0].matchAll(/<measure[\s>][\s\S]*?<\/measure>/g)) {
      let v = 0; voci[0] ??= [];
      for (const n of misura[0].matchAll(/<backup>|<note[\s>][\s\S]*?<\/note>/g)) {
        if (n[0] === '<backup>') { voci[++v] ??= []; continue; }
        if (/<rest\b/.test(n[0]) || /<chord\s*\/>/.test(n[0])) continue;
        voci[v].push({ da: parte.index + misura.index + n.index, nota: n[0] });
      }
    }
    voci.forEach((v, i) => file.push({ note: v, primo: 2 * i + 1 }));
  }
  const piene = file.filter((v) => v.note.length);
  if (piene.length !== perVoce.length || piene.some((v, i) => v.note.length !== perVoce[i].length)) throw new Error('MusicXML: the notes in the file do not match the score, slurs were not added');
  const segni = new Map(), metti = (n, s) => segni.set(n, (segni.get(n) ?? '') + s);
  piene.forEach((v, i) => {
    const posto = new Map(perVoce[i].map((a, k) => [a.id, v.note[k]])), qui = archi.filter((x) => posto.has(x.inizio.id)).sort((a, b) => a.inizio.posto - b.inizio.posto);
    // Due numeri per voce, alternati: dove un arco finisce e un altro comincia non si confondono.
    const fatti = qui.map((x, k) => ({ x, n: v.primo + k % 2 }));
    for (const { x, n } of fatti) metti(posto.get(x.fine.id), `<slur type="stop" number="${n}"/>`);
    for (const { x, n } of fatti) metti(posto.get(x.inizio.id), `<slur type="start" number="${n}"${x.lato ? ` placement="${x.lato}"` : ''}/>`);
  });
  let fuori = '', da = 0;
  for (const [n, s] of [...segni].sort((a, b) => a[0].da - b[0].da)) {
    const chiusa = n.nota.indexOf('</notations>'), vuota = /<notations\s*\/>/.exec(n.nota), fine = n.nota.lastIndexOf('</note>');
    const [a, b, t] = chiusa >= 0 ? [chiusa, chiusa, s] : vuota ? [vuota.index, vuota.index + vuota[0].length, `<notations>${s}</notations>`] : [fine, fine, `<notations>${s}</notations>`];
    fuori += testo.slice(da, n.da + a) + t; da = n.da + b;
  }
  return fuori + testo.slice(da);
}
