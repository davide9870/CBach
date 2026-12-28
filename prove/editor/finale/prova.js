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
  ['Shift+M', 'Time signature; none removes the change there'], ['Shift+T', 'Tempo'], ['Shift+D', 'Dynamics; the velocities follow them'], ['Drag a dynamic', 'Move it to another note'], ['Shift+O', 'Ornaments; gliss for a glissando between the selected notes'],
  ['Shift+H', 'Holds and pauses'], ['Shift+P', 'Playing techniques'], ['Shift+B', 'Bars and barlines'],
  ['Shift+G', 'Tuplet'], ['Shift+C', 'Clef; 8va, 8vb or 15ma over the selected notes, none removes it'], ['Click or drag a clef', 'Select or move a clef change; Backspace removes it, the Clef menu changes it'], ['Shift+K', 'Key signature'], ['Shift+R', 'Tremolo: 1 to 4 (or / to ////) on each note, 32 between two notes, 0 removes it'],
  ['Shift+N (Esc to leave)', 'Note input'], ['A … G', 'In note input: write a note (Shift+Alt: octave up, Alt: octave down)'], ['/', 'In note input: grace notes'], ['O', 'Force duration on the selected notes; in note input, on and off'],
  ['1 … 9 and .', 'Note value, 1/128 to breve (6 = quarter), and dot: next note in note input, selected notes outside it'], ['T', 'Tie: to the next note of the same pitch'], ['U', 'Scissors: split at the caret, or the selected notes in two; on a tied note, remove the tie'], [', Q', 'In note input: rest, chord'],
  ['= - 0', 'In note input: sharp, flat, natural; press = or - again for quarter tones'], ['[ ]', 'In note input: finer or wider grid'],
  ['Arrows, Space', 'In note input: move the caret'], ['Arrows', 'Outside note input: select the next note, or the note above / below, also in other staves'], ['Alt+Up / Alt+Down', 'Pitch of the selected notes'], ['Ctrl+Alt+Up / Down', 'Octave up / down'], ['Cmd+click', 'Add a note to the selection, or take it out'], ['Cmd+drag', 'Add the notes inside the box to the selection'], ['P', 'Play from the selected note; with two or more, play only those; again to stop'], ['Bar strip: click, Shift+click, drag', 'Select whole bars in all staves, then Delete'], ['Alt+Shift+T', 'Show or hide the bar strip'], ['Alt+Left / Alt+Right', 'Move the selected notes by one grid unit'],
  ['I', 'Insert mode: the music after moves along'], ['Delete / Backspace', 'In insert mode: remove notes and close the gap'],
  ['Alt+Shift+A', 'Stress accent'], ['Cmd+Z / Cmd+Shift+Z', 'Undo / redo'],
];
