// Il metronomo sta sopra le note alte, non ci passa attraverso.
import { pagina } from '../pagina.mjs';
let male = 0; const ok = (nome, vero, altro = '') => { if (!vero) male++; console.log(`${vero ? 'ok ' : 'NO '} ${nome}${vero ? '' : ` ${altro}`}`); };
const n = (c) => `[1/4 [${c} 100]] `;
const { p, errori, chiudi } = await pagina(`score [ [ [[4 4] [1/4 72]] ${n(6700)}${n(6700)}${n(6700)}${n(6700)} ] [ [[4 4] [1/4 65]] ${n(8900)}${n(6700)}${n(6700)}${n(6700)} ] ]`, { opzioni: { deviceScaleFactor: 2 } });
const w = () => p.waitForTimeout(1500), f = (h, a) => p.evaluate(h, a);
await w(); await f(() => { base.motore.cambia(base.oggetto, 'vzoom', '250'); base.motore.avanza(0); base.spazio.chiedi(); }); await w();
const stato = () => f(() => ({ t: base.motore.leggi(base.oggetto, 'tempovadj'), v: base.motore.leggi(base.oggetto, 'voicespacing'), z: base.motore.leggi(base.oggetto, 'zoom') }));
const alto = await stato(); ok('il tempo è salito', Number(alto.t) > 25, alto.t);
await p.screenshot({ path: '/tmp/h/t1.png', clip: { x: 0, y: 130, width: 1100, height: 470 } });
await f(() => { base.scegli([{ voce: 1, misura: 2, indice: 1 }]); base.azione(['pitch = G4']); }); await w();
const basso = await stato(); ok('senza note alte torna giù', Number(basso.t) === 24, basso.t);
ok('nessun errore', !errori.length, errori.join(' ').slice(0, 300)); await chiudi(); process.exit(male ? 1 : 0);
