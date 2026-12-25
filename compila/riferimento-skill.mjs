#!/usr/bin/env node
// Uso: node compila/riferimento-skill.mjs cartella-skill
// Scrive in riferimenti/ il riferimento di roll e score (dai dati che usa la pagina, presi da bach)
// e la copia degli shortcut di doc/SHORTCUT.md, che resta la sola versione da modificare.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2], r = JSON.parse(readFileSync(join(D, 'app/riferimento.json'), 'utf8'));
copyFileSync(new URL('../doc/SHORTCUT.md', import.meta.url), join(D, 'riferimenti/shortcut.md'));
for (const tipo of ['roll', 'score']) {
  const { m, a } = r[tipo];
  const messaggi = m.map(([nome, sunto, argomenti, testo]) => {
    const arg = (argomenti || []).map(([n, t, f]) => `${n} (${t}${f === '1' ? ', optional' : ''})`).join(', ');
    return `## ${nome}\n${sunto}${arg ? `\nArguments: ${arg}` : ''}${testo ? `\n\n${testo.trim()}` : ''}`;
  });
  const attributi = a.map(([nome, sunto, categoria, , , tipoDato, testo, predefinito]) =>
    `## ${nome}\n${sunto}${[categoria && `category ${categoria}`, tipoDato && `type ${tipoDato}`, predefinito !== '' && predefinito != null && `default ${predefinito}`].filter(Boolean).map((x, i) => `${i ? ', ' : '\n'}${x}`).join('')}${testo ? `\n\n${testo.trim()}` : ''}`);
  const testa = (che, n) => `# bach.${tipo}: ${che} (${n})\n\nDalla documentazione di bach, in inglese. Cerca il titolo «## nome»; non leggere il file intero.\n`;
  writeFileSync(join(D, `riferimenti/${tipo}-messaggi.md`), [testa('messaggi', m.length), ...messaggi].join('\n\n') + '\n');
  writeFileSync(join(D, `riferimenti/${tipo}-attributi.md`), [testa('attributi', a.length), ...attributi].join('\n\n') + '\n');
}
