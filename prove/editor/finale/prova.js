// Il brano della pagina di prova e i tasti mostrati sotto lo score.
const m = (x) => `[ [[4 4] [[1/4 72]]] ${x} ]`;
const su = [
  '[1/4 [6000 100]] [1/4 [6400 100]] [1/4 [6700 100]] [1/4 [7200 100]]',
  '[1/8 [7200 100]] [1/8 [7100 100]] [1/4 [6900 100]] [1/2 [6700 100]]',
  '[1/2 [6500 100]] [-1/4] [1/4 [6400 100]]',
  '[1/1 [6000 100]]',
  '[-1/1]', '[-1/1]',
];
const giu = ['[1/1 [4800 100]]', '[1/2 [5300 100]] [1/2 [5500 100]]', '[1/1 [5000 100]]', '[1/1 [4800 100]]', '[-1/1]', '[-1/1]'];
export const BRANO = [`score [clefs G F] [keys CM CM] [ ${su.map(m).join(' ')} ] [ ${giu.map(m).join(' ')} ]`, 'zoom 200'];
export const TASTI = [
  ['Shift+M', 'Time signature'], ['Shift+T', 'Tempo'], ['Shift+D', 'Dynamics'], ['Shift+O', 'Ornaments'],
  ['Shift+H', 'Holds and pauses'], ['Shift+P', 'Playing techniques'], ['Shift+B', 'Bars and barlines'],
  ['Shift+G', 'Tuplet'], ['Shift+C', 'Clef'], ['Shift+K', 'Key signature'],
  ['I', 'Insert mode: the music after moves along'], ['Delete / Backspace', 'In insert mode: remove notes and close the gap'],
  ['Cmd+Z / Cmd+Shift+Z', 'Undo / redo'],
];
