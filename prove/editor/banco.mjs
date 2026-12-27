// banco.mjs — il motore in Node con la base dell'editor, senza pagina.
// Serve uscita/web (compila/web.sh, oppure la cartella app del pacchetto della skill con sopra web/ e script/).
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { avviaNode } from '../../skill/strumenti/motore-node.mjs';
export const APP = process.env.APP ?? join(new URL('../..', import.meta.url).pathname, 'uscita/web');
// I file di adesso, senza rifare la pagina.
for (const [da, a] of [['web', ''], ['script', 'script']]) cpSync(new URL(`../../${da}`, import.meta.url), join(APP, a), { recursive: true, filter: (f) => !f.endsWith('.cpp') });
export const motore = await avviaNode(APP);
export const modulo = (nome) => import(pathToFileURL(join(APP, nome)).href);
const { creaBase } = await modulo('editor/base.js');
export function score(testo) {
  const oggetto = motore.crea('score'); motore.misura(oggetto, 1400, 400);
  const manda = (m) => { const r = motore.invia(oggetto, 0, m); motore.avanza(0); motore.disegna(oggetto); return r; };
  if (testo) manda(testo);
  return { oggetto, manda, base: creaBase({ motore, oggetto }) };
}
