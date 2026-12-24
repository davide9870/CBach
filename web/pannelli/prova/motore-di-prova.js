// Lo stesso motore descritto in web/pannelli/LEGGIMI.md, ridotto a ciò che
// serve per provare i pannelli da soli. La pagina vera usa web/motore.js.
import creaModulo from '../../../uscita/wasm/pannelli/motore.mjs';

export async function avvia() {
  const ascolta = { uscita: new Set(), console: new Set(), cambio: new Set() };
  const M = await creaModulo({
    avviso(quale, o, ...resto) { for (const f of [...ascolta[quale]]) f(o || null, ...resto); },
    printErr: () => {},
  });
  const P = 'pointer', S = 'string', N = 'number';
  const c = (nome, da, a) => M.cwrap(nome, da, a);
  const errore = c('ponte_errore', S, []);
  const con_esito = (f) => (...a) => { const esito = f(...a); return { esito, errore: esito ? errore() : '' }; };
  const crea = c('ponte_crea', P, [S, S]), messaggi = c('ponte_messaggi', S, [P]), attributi = c('ponte_attributi', S, [P]);
  const leggi = c('ponte_leggi', P, [P, S]);
  const disattivato = c('ponte_disattivato', N, [P, S]);
  const motore = {
    crea(tipo, argomenti) { const o = crea(tipo, argomenti ?? null); if (!o) throw new Error(errore()); return o; },
    distruggi: c('ponte_distruggi', null, [P]),
    messaggi: (o) => JSON.parse(messaggi(o)),
    attributi: (o) => JSON.parse(attributi(o)),
    leggi: (o, nome) => { const p = leggi(o, nome); return p ? M.UTF8ToString(p) : null; },
    cambia: con_esito(c('ponte_cambia', N, [P, S, S])),
    invia: con_esito(c('ponte_invia', N, [P, N, S])),
    disattivato: (o, nome) => !!disattivato(o, nome),
    avanza: con_esito(c('ponte_avanza', N, [N])),
    su(quale, f) { ascolta[quale].add(f); return () => ascolta[quale].delete(f); },
  };
  const esito = c('prova_avvia', N, [])();
  if (esito) throw new Error(errore());
  return motore;
}
