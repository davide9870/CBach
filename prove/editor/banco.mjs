// banco.mjs — il motore in Node con la base dell'editor, senza pagina.
// Serve uscita/web (compila/web.sh, oppure la cartella app del pacchetto della skill con sopra web/ e script/).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { avviaNode } from '../../skill/strumenti/motore-node.mjs';
export const APP = process.env.APP ?? join(new URL('../..', import.meta.url).pathname, 'uscita/web');
export const motore = await avviaNode(APP);
export const modulo = (nome) => import(pathToFileURL(join(APP, nome)).href);
const { creaBase } = await modulo('editor/base.js');
export function score(testo) {
  const oggetto = motore.crea('score'); motore.misura(oggetto, 1400, 400);
  const manda = (m) => { const r = motore.invia(oggetto, 0, m); motore.avanza(0); motore.disegna(oggetto); return r; };
  if (testo) manda(testo);
  return { oggetto, manda, base: creaBase({ motore, oggetto }) };
}
