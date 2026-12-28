// Il trillo si sente: nell'elenco dell'ascolto (non a orecchio), la nota col «tr» esce divisa in colpi alternati con quella di sopra.
import { pagina } from '../pagina.mjs';
let male = 0; const ok = (nome, vero, altro = '') => { if (!vero) male++; console.log(`${vero ? 'ok ' : 'NO '} ${nome}${vero ? '' : ` ${altro}`}`); };
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4] [1/4 120]] [1/2 [6400 100]] [1/2 [6700 100]] ] ]`);
const w = () => p.waitForTimeout(1500), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => base.accendi(true)); await w();
await f(() => { base.scegli([{ voce: 1, misura: 1, indice: 1 }]); base.popover.esegui('Shift+O', 'tr'); base.scegli([]); }); await w();
const s = await f(async () => {
  const { completa, leggiNote } = await import('/ascolto/note.js');
  let l = completa(base.motore.note(base.oggetto).filter(([n, t]) => n === 7 && /^(note|chord) /.test(t)).flatMap(([, t]) => leggiNote(t)));
  for (const m of base.ascolto.modificatori) l = m(l, base.oggetto) ?? l;
  return l.map((n) => ({ cents: n.cents, colpi: n.colpi?.map((c) => [c.cents, Math.round(c.inizio)]) }));
});
const c = s?.[0]?.colpi ?? [];
ok('la nota col trillo è divisa in colpi', c.length >= 9 && c.length % 2 === 1, JSON.stringify(s));
ok('Mi e Fa alternati', c.every(([q], i) => q === (i % 2 ? 6500 : 6400)), JSON.stringify(c.slice(0, 4)));
ok('la nota senza trillo resta intera', s?.[1] && !s[1].colpi, JSON.stringify(s?.[1]));
ok('nessun errore', !errori.length, errori.join(' ').slice(0, 300)); console.log(male ? `${male} prove fallite` : 'tutto ok'); await chiudi(); process.exit(male ? 1 : 0);
