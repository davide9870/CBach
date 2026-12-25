// «Find tempo» fra i marker «new tempo»: ogni intervallo si quantizza da solo, poi si mettono in fila.
// Usa quantizza.js senza modificarlo.
const Intervalli = (Q, o) => {
  const UN = Q.UN, TOL = o.tol ?? Q.DEF.tol, NOME = /^\s*new[\s_-]*tempo/i;

  // gli intervalli del roll; null se non ci sono marker «new tempo»
  function dividi(marker, note) {
    const M = marker.filter((m) => NOME.test(m.nome) && m.ms > TOL).sort((a, b) => a.ms - b.ms);
    if (!M.length && !marker.some((m) => NOME.test(m.nome))) return null;
    const primo = marker.filter((m) => NOME.test(m.nome) && m.ms <= TOL)[0];
    const tagli = [{ ms: 0, nome: primo ? primo.nome : 'start' }, ...M.filter((m, i) => !i || m.ms - M[i - 1].ms > TOL)];
    const I = tagli.map((t, k) => {
      const z = k + 1 < tagli.length ? tagli[k + 1].ms : Infinity;
      return { nome: t.nome, a: t.ms, z, note: note.filter((n) => n.on >= (k ? t.ms - TOL : -Infinity) && n.on < z - TOL) };
    });
    while (I.length && !I[I.length - 1].note.length) I.pop();
    return I;
  }

  const soluzioni = (iv) => {
    if (!iv.note.length) return [];
    // per la ricerca le note che scavalcano il marker finiscono lì
    const L = Q.cerca(iv.note.map((n) => ({ ...n, d: Math.max(1, Math.min(n.d, iv.z - n.on)) })), { ...o, inizio: iv.a });
    return L.filter((x) => x.punti < L[0].punti + .9).slice(0, 6);
  };

  // quanti quarti dura l'intervallo: il confine più vicino al marker, senza tagliare fuori un attacco
  function lunghezza(s, iv) {
    const B = s ? s.score.quarti : [], nuovo = (k, prima) => B[k] ?? prima;
    let t = iv.a, k = 0, q = B[0] ?? iv.quarto;
    while (true) { q = nuovo(k, q); if (t + q.d / 2 >= iv.z) break; t += q.d; k++; }
    const attacco = s ? Math.max(0, ...s.score.note.map((n) => n.p0)) : 0;
    return Math.max(1, k, Math.ceil(attacco / UN));
  }

  function unisci(I, scelte) { // scelte[k] = soluzione scelta per l'intervallo k (null se vuoto)
    const quarti = [], note = [], confini = [], code = [];
    let quarto = { d: 1000, bpm: 60 };
    I.forEach((iv, k) => {
      const s = scelte[k], ultimo = k === I.length - 1, base = quarti.length;
      const nq = ultimo ? Math.max(1, Math.ceil(Math.max(...s.score.note.map((n) => n.p1)) / UN)) : lunghezza(s, { ...iv, quarto });
      let t = iv.a;
      for (let b = 0; b < nq; b++) { quarto = s?.score.quarti[b] ?? quarto; quarti.push({ t, d: quarto.d, bpm: quarto.bpm, da: k, curva: s?.modo === 'curva' }); t += quarto.d; }
      confini.push({ scartoMs: ultimo ? 0 : Math.round(t - iv.z) });
      for (const n of s?.score.note ?? []) {
        const vera = iv.note.find((x) => x.id === n.id && x.v === n.v && x.on === n.on0) ?? n;
        const m = { ...n, p0: n.p0 + base * UN, p1: n.p1 + base * UN, d0: vera.d };
        const fineVera = n.on0 + vera.d, fineInt = (base + nq) * UN;
        if (fineVera > iv.z + TOL) code.push({ n: m, t: fineVera, minimo: Math.max(fineInt, m.p0 + UN / 2) });
        else if (!ultimo && m.p0 < fineInt) m.p1 = Math.min(m.p1, fineInt);
        note.push(m);
      }
    });
    // note che passano oltre un marker: finiscono sul quarto più vicino alla loro fine vera
    for (const c of code) {
      const z = quarti[quarti.length - 1], confine = [...quarti.map((q) => q.t)];
      for (let t = z.t + z.d; t < c.t + z.d; t += z.d) confine.push(t);
      let i = 0; confine.forEach((t, k) => { if (Math.abs(t - c.t) < Math.abs(confine[i] - c.t)) i = k; });
      c.n.p1 = Math.max(c.minimo, i * UN);
    }
    // battute: un intervallo o un cambio di tempo apre sempre una battuta
    const ts = o.ts ?? 4, fin = Math.max(quarti.length * UN, ...note.map((n) => n.p1)), battute = [];
    const stesso = (a, b) => a.da === b.da && (a.curva || Math.abs(a.bpm - b.bpm) < .01);
    const allunga = () => { const z = quarti[quarti.length - 1]; quarti.push({ ...z, t: z.t + z.d }); };
    while (quarti.length * UN < fin) allunga();
    for (let i = 0; i < quarti.length;) {
      let j = i + 1; while (j < quarti.length && j - i < ts && stesso(quarti[j], quarti[i])) j++;
      let len = j - i; if (j >= quarti.length) { len = ts; while (quarti.length < i + len) allunga(); j = quarti.length; }
      battute.push({ b: i, n: len, nome: '', barra: 'a', numero: null, mostraNumero: 1, lock: 0, mute: 0, solo: 0, boxes: '' }); i = j;
    }
    return { score: { quarti, battute, note, curva: false }, confini };
  }
  return { dividi, soluzioni, unisci };
};
if (typeof module !== 'undefined') module.exports = Intervalli;
