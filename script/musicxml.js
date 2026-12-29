// musicxml.js — aggiunge le legature di portamento e i glissandi al MusicXML scritto da bach.score.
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
  const piene = vociDelFile(testo);
  if (piene.length !== perVoce.length || piene.some((v, i) => v.length !== perVoce[i].length)) throw new Error('MusicXML: the notes in the file do not match the score, slurs were not added');
  const segni = new Map(), metti = (n, s) => segni.set(n, (segni.get(n) ?? '') + s);
  const libero = new Map();   // i numeri già presi in ogni parte
  piene.forEach((v, i) => {
    const posto = new Map(perVoce[i].map((a, k) => [a.id, v[k]])), qui = archi.filter((x) => posto.has(x.inizio.id)).sort((a, b) => a.inizio.posto - b.inizio.posto);
    // Ogni voce ha i suoi numeri, almeno due: due archi che si toccano o stanno uno dentro
    // l'altro non hanno lo stesso, e quelli in fila si alternano.
    const base = libero.get(v.parte) ?? 1, fatti = []; let quanti = 2, ultimo = -1;
    for (const x of qui) {
      const occupati = new Set(fatti.filter((f) => f.x.fine.posto >= x.inizio.posto).map((f) => f.n));
      let n = base; while (occupati.has(n) || (n === ultimo && !occupati.size)) n++;
      if (n > base + 1 && !occupati.has(base)) n = base;
      fatti.push({ x, n }); ultimo = n; quanti = Math.max(quanti, n - base + 1);
    }
    libero.set(v.parte, base + quanti);
    for (const { x, n } of fatti) metti(posto.get(x.fine.id), `<slur type="stop" number="${n}"/>`);
    for (const { x, n } of fatti) metti(posto.get(x.inizio.id), `<slur type="start" number="${n}"${x.lato ? ` placement="${x.lato}"` : ''}${x.tratteggiata ? ' line-type="dashed"' : ''}/>`);
  });
  return inserisci(testo, segni);
}
// Le voci che hanno note, nell'ordine di bach. Di ogni accordo: la prima nota (da, nota) e tutte le sue note.
function vociDelFile(testo) {
  const file = [];
  for (const parte of testo.matchAll(/<part\s[^>]*>[\s\S]*?<\/part>/g)) {
    const voci = [];
    for (const misura of parte[0].matchAll(/<measure[\s>][\s\S]*?<\/measure>/g)) {
      let v = 0; voci[0] ??= [];
      for (const n of misura[0].matchAll(/<backup>|<note[\s>][\s\S]*?<\/note>/g)) {
        if (n[0] === '<backup>') { voci[++v] ??= []; continue; }
        if (/<rest\b/.test(n[0])) continue;
        const nota = { da: parte.index + misura.index + n.index, nota: n[0] };
        if (/<chord\s*\/>/.test(n[0])) voci[v].at(-1)?.note.push(nota); else voci[v].push({ ...nota, note: [nota] });
      }
    }
    voci.forEach((v) => file.push({ note: v, parte: parte.index }));
  }
  return file.filter((v) => v.note.length).map((v) => Object.assign(v.note, { parte: v.parte }));
}
// bach non scrive i glissandi disegnati dall'editor: si aggiungono qui. tratti: [ { voce, da, a, note, incrocio } ], dove voce
// conta le voci che hanno note, da e a i loro accordi (pause escluse), quanti[voce] gli accordi della voce.
export function conGlissandi(testo, tratti, quanti) {
  if (!tratti.length) return testo;
  const piene = vociDelFile(testo);
  if (piene.length !== quanti.length || piene.some((v, i) => v.length !== quanti[i])) throw new Error('MusicXML: the notes in the file do not match the score, glissandos were not added');
  const segni = new Map(), metti = (n, s) => segni.set(n, (segni.get(n) ?? '') + s);
  // Prima tutte le fini, poi gli inizi: su una nota che chiude un glissando e ne apre un altro l'ordine è quello.
  // Una linea ondulata su una nota sola è una «wavy-line» che comincia e finisce lì.
  for (const t of tratti) if (t.da === t.a) { const n = piene[t.voce][t.da].note[0]; if (n) metti(n, '<ornaments><wavy-line type="start" number="1"/><wavy-line type="stop" number="1"/></ornaments>'); }
  for (const [dove, tipo] of [['a', 'stop'], ['da', 'start']]) for (const t of tratti) if (t.da !== t.a) {
    for (let i = 0; i < Math.min(t.note, 6); i++) { const q = piene[t.voce][t[dove]].note, n = q[dove === 'a' && t.incrocio ? Math.min(t.note, q.length) - 1 - i : i]; if (n) metti(n, `<glissando type="${tipo}" line-type="${t.tipo ?? 'solid'}" number="${(t.numero ?? 1) + i}"/>`); }
  }
  return inserisci(testo, segni);
}
// Note invisibili e punti nascosti: voci[v][accordo][nota] = { nascosta, senzaPunto }.
export function conAspetto(testo, voci) {
  const piene = vociDelFile(testo);
  if (piene.length !== voci.length || piene.some((v, i) => v.length !== voci[i].length)) throw new Error('MusicXML: the notes in the file do not match the score, hidden notes were not marked');
  const cambi = [];
  piene.forEach((v, i) => v.forEach((accordo, k) => accordo.note.forEach((n, j) => {
    const q = voci[i][k][j]; if (!q || (!q.nascosta && !q.senzaPunto)) return;
    let t = n.nota;
    if (q.nascosta) t = t.replace(/^<note(?![^>]*print-object)/, '<note print-object="no"');
    if (q.nascosta || q.senzaPunto) t = t.replace(/<dot\s*\/>/g, '<dot print-object="no"/>');
    cambi.push([n.da, n.nota.length, t]);
  })));
  let fuori = '', da = 0;
  for (const [d, lungo, t] of cambi.sort((a, b) => a[0] - b[0])) { fuori += testo.slice(da, d) + t; da = d + lungo; }
  return fuori + testo.slice(da);
}
// Mette i segni nelle <notations> di ogni nota.
function inserisci(testo, segni) {
  let fuori = '', da = 0;
  for (const [n, s] of [...segni].sort((a, b) => a[0].da - b[0].da)) {
    const chiusa = n.nota.indexOf('</notations>'), vuota = /<notations\s*\/>/.exec(n.nota), fine = n.nota.lastIndexOf('</note>');
    const [a, b, t] = chiusa >= 0 ? [chiusa, chiusa, s] : vuota ? [vuota.index, vuota.index + vuota[0].length, `<notations>${s}</notations>`] : [fine, fine, `<notations>${s}</notations>`];
    fuori += testo.slice(da, n.da + a) + t; da = n.da + b;
  }
  return fuori + testo.slice(da);
}
