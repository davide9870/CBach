const { pagina } = await import('../pagina.mjs');
// Legatura e segno di ottava: la più lunga passa fuori dall’ottava, la più corta resta dentro (Dorico).
const n = (c) => `[1/4 [${c} 100]] `, m = `[ [[4 4]] ${n(7600)}${n(7700)}${n(7900)}${n(7600)} ] `;
let no = 0; const ok = (si, t, a = '') => { console.log(`${si ? 'ok ' : 'NO '} ${t}${si ? '' : ` ${a}`}`); if (!si) no++; };
const { p, errori, chiudi } = await pagina(`score [ ${m}${m} ]`);
const w = () => p.waitForTimeout(800); await w();
const sc = (mis, l) => p.evaluate(([mis, l]) => base.scegli(l.map((indice) => ({ voce: 1, misura: mis, indice }))), [mis, l]);
const arco = async (mis, l) => { await sc(mis, l); await p.evaluate(() => base.riquadro.tela.focus()); await p.keyboard.press('s'); await w(); };
const ottava = async (mis, l) => { await sc(mis, l); await p.evaluate(() => base.ottava('8va')); await w(); };
await ottava(1, [2, 3]); await arco(1, [1, 2, 3, 4]); await ottava(2, [1, 2, 3, 4]); await arco(2, [2, 3]);
const l = await p.evaluate(async () => { const { ingombri } = await import(new URL('legature.js', document.baseURI)); const L = base.legature; return { archi: L.archi.map((x) => Math.min(...ingombri(base.motore, L, (y) => y === x).map((b) => b.y0))), ott: base.chiavi.postoOttave(undefined, true).map((o) => o.y0) }; });
ok(l.archi.length === 2 && l.ott.length === 2, 'due archi e due ottave', JSON.stringify(l));
ok(l.archi[0] < l.ott[0], 'la legatura più lunga dell’ottava le passa fuori', JSON.stringify(l));
ok(l.archi[1] > l.ott[1], 'la legatura più corta resta dentro', JSON.stringify(l));
ok(!errori.filter((e) => !/initializing/.test(e)).length, 'nessun errore', errori.join(' '));
console.log(no ? `${no} NO` : 'tutto ok'); await chiudi(); process.exit(no ? 1 : 0);
