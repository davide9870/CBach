// Uso: node prove/editor/finale/monta.mjs <cartella vuota>     (APP come in banco.mjs)
// La pagina di prova: la app di cbach, sopra i file di web/ e script/, sopra questa cartella.
import { cpSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
const radice = new URL('../../..', import.meta.url).pathname, APP = process.env.APP ?? join(radice, 'uscita/web');
const dove = resolve(process.argv[2] ?? '');
if (!process.argv[2] || (existsSync(dove) && readdirSync(dove).length)) { console.error('serve una cartella vuota'); process.exit(1); }
const filtro = (f) => !f.endsWith('.cpp');
for (const [da, a] of [[APP, ''], [join(radice, 'web'), ''], [join(radice, 'script'), 'script']]) cpSync(da, join(dove, a), { recursive: true, filter: filtro });
for (const f of ['index.html', 'prova.js']) cpSync(new URL(f, import.meta.url), join(dove, f));
const voci = readdirSync(dove, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name)).sort();
console.log(JSON.stringify(voci.map((path) => ({ as: relative(dove, path), path }))));
