// parametri.js — l'elenco di ciò che si sa portare fra Dorico e bach. Per un parametro nuovo basta una voce qui:
//   EVENTI      un oggetto della partitura (nota, legatura, 8va …)
//   PROPRIETA   una proprietà di una nota (staccato, tremolo, force duration …)
// Ogni voce ha un nome in inglese, per gli avvisi, e «leggi», che scrive nel modello (modello.js). L'esportazione in
// .dorico userà lo stesso elenco, con «scrivi» accanto a «leggi».
// Ciò che non è qui, né in FUORI, non si perde in silenzio: finisce nell'elenco «not imported», con il nome di Dorico.
import { figli, figlio, frazione, tipato, valore } from './lettore.js';

// ---- Grafica fatta a mano, spazi, a capo e ascolto di Dorico: non previsti (Davide, 29 dicembre 2026).
export const FUORI = {
  eventi: new Set(['BreakEventDefinition', 'NoteSpacingChangeEventDefinition', 'CoordinationLineEventDefinition', 'CutawayEventDefinition', 'CommentEventDefinition', 'AutomationEventDefinition', 'MIDITriggerEventDefinition', 'CondensingChangeEventDefinition', 'CondensationLabelEventDefinition', 'MultiRestEventDefinition', 'SplitMultirestEventDefinition', 'BracketAndBarlineChangeEventDefinition', 'ChordSymbolVisibilityEventDefinition', 'BarRestEventDefinition']),
  proprieta: /(D[xyXY]|XDelta|YDelta|DeltaX|DeltaY|SecondaryPosition|SecondaryEndPositionOffset|ForcedPlacement|ForcedDirection|RecordedPlay\w+|EraseBackground|Erasure|Border\w*|LengthDelta|SystemBreak|FrameBreak|NewValue|PedalLine(ContinuationType|NotchType|Dashed\w+|EndHookLength))$/,
};

const PASSO = 'CDEFGAB';
export const PROPRIETA = {
  kNoteSpelling: { nome: 'Note spelling', leggi: (v, n) => { const i = PASSO.indexOf(v); if (i < 0) return false; n.passo = i; } },
  kArticulationDuration: { nome: 'Staccato, tenuto', leggi: (v, n) => segno(n, { kStaccato: 'stacc', kStaccatissimo: 'staccmo', kTenuto: 'port', kStaccatoTenuto: 'portstacc' }[v], 'fine') },
  kArticulationForce: { nome: 'Accent, marcato', leggi: (v, n) => segno(n, { kAccent: 'acc', kMarcato: 'mart' }[v], 'inizio') },
  kNoteSingleStemTremolo: { nome: 'Tremolo', leggi: (v, n) => { const [tagli, z] = [tipato(v)].flat(); if (z || !(tagli >= 1 && tagli <= 4)) return false; n.tremolo = tagli; } },
  // Le figure in cui la nota è divisa a mano, in quarti.
  kNoteSplitDurations: { nome: 'Force duration', leggi: (v, n) => { n.figure = [v].flat().map(frazione); } },
  // Una travatura cominciata a mano; il primo numero sono i tagli di un tremolo con l'accordo seguente (0: solo travatura).
  kBeamStart: { nome: 'Beam', leggi: (v, n) => { const tagli = [v].flat()[0]; if (!(tagli >= 1 && tagli <= 4)) return false; n.coppia = tagli; } },
  kBeamEnd: { nome: 'Beam', leggi: () => {} },
  kNoteheadSetOverride: { nome: 'Notehead', leggi: (v, n) => { if (!/\.diamondNoteheads$/.test(v)) return false; n.testa = 'diamond'; } },
  kNoteForcedVoiceDirection: { nome: 'Stem direction', leggi: (v, n) => { n.gambo = { kForceStemsUp: 1, kForceStemsDown: -1 }[v]; if (!n.gambo) return false; } },
  kNoteEndHasLVTie: { nome: 'Laissez vibrer tie', leggi: (v, n) => (v === 'true' ? segno(n, 'lv', 'fine') : undefined) },
  kNoteOrRestEndsVoice: { nome: 'End Voice', leggi: (v, n) => { n.chiude = true; } },
  kNoteAccidentalVisibility: { nome: 'Accidental shown or hidden by hand', leggi: () => false },
  kNoteAccidentalVisibility_v3: { nome: 'Accidental shown or hidden by hand', leggi: () => {} },   // lo stesso dato, scritto due volte
  kNoteVelocity: { nome: 'Velocity', leggi: (v, n) => { n.velocita = Math.max(1, Math.min(127, Number(v))); } },
};
function segno(n, s, dove) { if (!s) return false; (n[dove] ??= []).push(s); }

const nota = (e, c, grazia) => {
  const n = { id: c.id, pos: c.pos, dur: c.dur, altezza: frazione(valore(e, 'pitch')), passo: null, rigo: Number(valore(e, 'logicalStaveIDOverride') || -1) };
  if (grazia) { n.prima = frazione(valore(e, 'secondaryPosition')); n.figura = frazione(valore(e, 'notatedDuration') || '1/2'); n.barretta = valore(e, 'slashed') === 'true'; if (!n.barretta) c.altro('Grace note without slash (drawn with a slash)'); }
  c.proprieta(e, n); return n;
};
// L'altezza scritta sotto gli 8va non si salva: Dorico tiene quella che si sente, come la musica vera di cbach.
const OTTAVE = { 'line.ottava.up.8': '8va', 'line.ottava.down.8': '8vb', 'line.ottava.up.15': '15ma' };
export const CHIAVI = { 'clef.treble': 'G', 'clef.bass': 'F', 'clef.alto': 'Alto', 'clef.tenor': 'Tenor', 'clef.soprano': 'Soprano', 'clef.mezzosoprano': 'Mezzo', 'clef.baritone': 'Barytone' };
const FIGURA = { 10: [1, 1], 9: [1, 2], 8: [1, 4], 7: [1, 8], 6: [1, 16], 5: [1, 32] };   // 8 è la semiminima, 7 la croma
export const figuraDi = (l) => { const f = FIGURA[l?.[0]]; if (!f) return null; let [a, b] = f; for (let k = 0; k < (l[1] ?? 0); k++) { a = a * 2 + 1; b *= 2; } return [a, b]; };
const metriDi = (e) => figli(e, 'barDivisionData', 'timeSignature', 'timeSignaturesAndDivisions').map((x) => figlio(x, 'timeSignature')).filter(Boolean).map((x) => [valore(x, 'numerator'), Number(valore(x, 'denominator'))]);
const STANGHETTE = { kNormal: 'n', kDouble: 't', kFinal: 'f', kDashed: 'd', kThick: 's', kTick: 'k', kNone: 'h', kInvisible: 'h' };
// Un'armatura come la chiama bach: dal numero di diesis o bemolle e dal modo.
const TONI = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
function tonoDi(x) {
  const firma = figlio(x, 'tonalityDivisionData', 'keySignature'), segni = figli(firma, 'accidentals').map((a) => valore(a, 'noteNameAndAccidental', 'accidentalID').replace(/^.*\./, '')); if (!segni.length) return 'CM';
  if (segni.length > 7 || !/^(sharp|flat)$/.test(segni[0]) || segni.some((s) => s !== segni[0])) return null;
  const minore = valore(firma, 'root', 'tonalityType') === 'kKeySigMinor', q = segni.length * (segni[0] === 'sharp' ? 1 : -1); return `${TONI[7 + q + (minore ? 3 : 0)]}${minore ? 'm' : 'M'}`;
}
const CORONE = { kNormal: 'fermup', kShort: 'fermshort', kLong: 'fermlong' };
const parola = (id) => id.replace(/^.*\./, '').replace(/Text$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

// «dove» è il posto del modello che riceve l'oggetto: il brano (tempi e metri), un rigo o una voce.
export const EVENTI = {
  NoteEventDefinition: { nome: 'Notes', leggi: (e, c) => { c.dove.note.push(nota(e, c, false)); } },
  GraceNoteEventDefinition: { nome: 'Grace notes', leggi: (e, c) => { c.dove.grazie.push(nota(e, c, true)); } },
  TupletEventDefinition: { nome: 'Tuplets', leggi: (e, c) => { const [sopra, sotto] = tipato(valore(e, 'tupletDefinition')); c.dove.gruppi.push({ pos: c.pos, dur: c.dur, sopra, sotto }); } },
  SlurEventDefinition: { nome: 'Slurs', leggi: (e, c) => { const verso = c.valoreProprieta(e, 'kSlurForcedDirection'), linea = figli(c.elemento('SlurElementTableDefinition', valore(e, 'slurElementID')), 'propertyTable', 'entries').find((x) => valore(x, 'propertyType') === 'kSlurLineType');
    const stile = linea && tipato(valore(linea, 'value')); if (stile && !/^k(Solid|Dashed)$/.test(stile)) c.altro(`Slur line ${stile.slice(1)}`);
    c.dove.legature.push({ pos: c.pos, prima: c.prima, dur: c.dur, lato: { kUp: 'above', kDown: 'below' }[verso] ?? null, tratteggiata: stile === 'kDashed' }); } },
  // Una pausa scritta da Dorico è una pausa forzata in quel punto, o resa invisibile con un colore trasparente.
  RestEventDefinition: { nome: 'Rests', leggi: (e, c) => { c.dove.riposi?.push({ pos: c.pos, dur: c.dur, nascosta: /^#00/.test(c.valoreProprieta(e, 'kEventColour') ?? '') }); }, sue: ['kRestForcePositionAndDuration', 'kEventColour', 'kRestPositionOnStave', 'kNoteOrRestEndsVoice'] },
  TextEventDefinition: { nome: 'Text', leggi: (e, c) => {
    const paragrafi = figli(e, 'content', 'paragraphs'), pezzi = paragrafi.map((p) => figli(p, 'fragments')), stili = pezzi.flat().filter((x) => valore(x, 'content').trim()).map((x) => figlio(x, 'textFragmentStyle', 'localStyle'));
    const righe = pezzi.map((l) => l.map((x) => valore(x, 'content')).join('')).join('\n').split('\n'); if (!righe.some((r) => r.trim())) return;
    const ha = (s) => ({ corsivo: /italic|oblique/i.test(valore(s, 'fontStyle')), grassetto: /bold|black|heavy/i.test(`${valore(s, 'fontStyle')} ${valore(s, 'fontWeight')}`) }), primo = ha(stili[0]);
    if (stili.some((s) => ha(s).corsivo !== primo.corsivo || ha(s).grassetto !== primo.grassetto)) c.altro('Text with more than one style, written with the first');
    c.dove.testi.push({ pos: c.pos, righe, sotto: (c.valoreProprieta(e, 'kTextEventAboveOrBelow') || valore(e, 'aboveOrBelow')) === 'kBelow', ...primo });
  }, sue: ['kTextEventAboveOrBelow'] },
  GlissandoLineEventDefinition: { nome: 'Glissandi', leggi: (e, c) => { const id = (k) => tipato(valore(e, k))?.[0]; c.dove.glissandi.push({ da: id('fromNoteEventAndBlockInstanceIDs'), a: id('toNoteEventAndBlockInstanceIDs') }); } },
  PlayingTechniqueEventDefinition: { nome: 'Playing techniques', leggi: (e, c) => {
    const id = valore(e, 'appearanceEntityID'), x = c.libreria(id), g = c.valoreProprieta(e, 'kEventGroupId');
    // Il disegno è fatto di pezzi della libreria: un testo («ord.») o un segno del font.
    const pezzi = figli(c.libreria(valore(x, 'compositeEntityID')), 'components').map((q) => c.libreria(valore(q, 'componentId'))), codice = pezzi.length === 1 ? Number(valore(pezzi[0], 'codePoint')) || 0 : 0;
    const testo = valore(e, 'data') || (codice ? '' : pezzi.map((q) => valore(q, 'text')).join('')) || (codice && valore(x, 'name')) || valore(x, 'text') || parola(id);
    c.dove.tecniche.push({ pos: c.pos, testo, gruppo: g ?? null, codice, sotto: valore(x, 'defaultPlacement') === 'kBelow' });
    if (!codice && (x ? valore(x, 'playingTechniqueAppearanceType') === 'kGlyph' : !/Text$/.test(id))) c.altro(`Symbol of a playing technique, written as text (${testo})`);
    if (g === undefined && c.dur[0]) c.altro('Duration line of a playing technique');
  }, sue: ['kEventGroupId'] },

  ClefEventDefinition: { nome: 'Clefs', leggi: (e, c) => { const id = valore(e, 'entityIDs', 'idForTransposingLayouts'), chiave = CHIAVI[id]; if (!chiave) return c.altro(`Clef ${parola(id)}`); c.dove.chiavi.push({ pos: c.pos, chiave }); } },
  OttavaLineEventDefinition: { nome: 'Octave lines', leggi: (e, c) => { const tipo = OTTAVE[valore(e, 'entityID')]; if (!tipo) return c.altro(`Octave line ${valore(e, 'entityID').replace(/^line\.ottava\./, '')}`); c.dove.ottave.push({ pos: c.pos, dur: c.dur, tipo }); } },
  DynamicGroupEventDefinition: { nome: 'Dynamics', leggi: (e, c) => { for (const x of figli(c.elemento('DynamicGroupElementTableDefinition', valore(e, 'dynamicGroupID')), 'subElements')) dinamica(x, c); } },

  BarDivisionEventDefinition: { nome: 'Time signatures', leggi: (e, c) => {
    const x = c.elemento('BarDivisionElementTableDefinition', valore(e, 'barDivisionElementID')), tipo = valore(x, 'barDivisionData', 'barlineChangeIfAny', 'type');
    if (tipo && !STANGHETTE[tipo]) c.altro(`Barline ${tipo.slice(1)}`);
    c.dove.metri.push({ pos: c.pos, metri: metriDi(x), lunga: valore(x, 'barDivisionData', 'irregularBarLength') ? frazione(valore(x, 'barDivisionData', 'irregularBarLength')) : null, nascosto: c.valoreProprieta(e, 'kTimeSignatureHide') !== undefined, stanghetta: STANGHETTE[tipo] ?? null });
  }, sue: ['kTimeSignatureHide'] },
  TonalityDivisionEventDefinition: { nome: 'Key signatures', leggi: (e, c) => { const id = figli(e).find((x) => /ElementID$/.test(x.nome))?.valore, tono = tonoDi(c.elemento('TonalityDivisionElementTableDefinition', id)); if (!tono) return c.altro('Key signature that bach cannot write'); c.dove.toni.push({ pos: c.pos, tono }); } },
  PedalLineEventDefinition: { nome: 'Pedal lines', leggi: (e, c) => { const tipo = valore(e, 'pedalLineType'); if (tipo !== 'kSustainPedal') return c.altro(`Pedal ${tipo.slice(1)}`); c.dove.pedali?.push({ pos: c.pos, dur: c.dur }); }, sue: ['kSustainPedalSignAppearance'] },
  ArpeggioEventDefinition: { nome: 'Arpeggios', leggi: (e, c) => { c.dove.arpeggi?.push({ pos: c.pos }); if (/Down|NonArp/.test(valore(e, 'arpeggioType'))) c.altro(`Arpeggio ${valore(e, 'arpeggioType').slice(1)}, written as a plain one`); } },
  LyricEventDefinition: { nome: 'Lyrics', leggi: (e, c) => {
    const x = c.elemento('LyricElementTableDefinition', valore(e, 'lyricElementID')), testo = valore(x, 'text'), riga = Number(valore(x, 'lineNumber')); if (!testo) return;
    if (riga || valore(x, 'lineType') !== 'kVerse') return c.altro('Lyrics below the first line');
    c.dove.sillabe?.push({ pos: c.pos, testo: testo + (/^k(Start|Middle)$/.test(valore(x, 'syllableType')) ? '-' : '') });
  } },
  ImmediateTempoChangeEventDefinition: { nome: 'Tempo', leggi: (e, c) => {
    const d = figlio(e, 'data'), t = Number(valore(d, 'absoluteTempo', 'tempoValue')), l = tipato(valore(d, 'absoluteTempo', 'beatUnits')), testo = valore(d, 'text');
    const figura = Array.isArray(l) ? figuraDi(l[0]) : null;
    if (t && !figura) c.altro('Metronome mark with an unknown beat unit');
    if (valore(d, 'type') !== 'kAbsolute') c.altro(`Tempo of type ${valore(d, 'type').slice(1)}`);
    const altra = Number(valore(d, 'tempoValueRange')); if (altra && altra !== t) c.altro(`Tempo range (to ${velocita(altra)})`);
    if (testo || (t && figura)) c.dove.tempi.push({ pos: c.pos, figura, bpm: t && figura ? velocita(t) : null, testo });
  } },
  // Le corone valgono per tutti i righi: in bach ogni rigo ha la sua, sulla nota che c'è in quel punto. Respiri e cesure
  // si dicono solo per nome: non si sa ancora se il loro punto è la nota prima o quella dopo.
  PauseEventDefinition: { nome: 'Fermatas', leggi: (e, c) => {
    const d = figlio(e, 'pauseData'), tipo = valore(d, 'pauseType'), lunga = valore(d, 'fermataDuration'), segno = tipo === 'kFermata' ? CORONE[lunga] : null;
    if (!segno || !c.dove.pause) c.altro({ kFermata: `Fermata of type ${lunga.slice(1)}`, kBreathMark: 'Breath mark', kCaesura: 'Caesura' }[tipo] ?? `Pause ${tipo}`); else c.dove.pause.push({ pos: c.pos, segno });
  } },
  GradualTempoChangeEventDefinition: { nome: 'rit., accel.', leggi: (e, c) => { const d = figlio(e, 'data'), fine = Number(valore(d, 'finalTempoPercent')); c.dove.tempi.push({ pos: c.pos, dur: c.dur, testo: valore(d, 'abbreviatedText') || valore(d, 'text') || parola(valore(d, 'presetID')) }); if (fine && fine !== 100) c.altro(valore(d, 'text') ? `Gradual speed change of “${valore(d, 'text')}” (to ${fine}%): written, not played` : 'Gradual speed change without text, not played'); } },
};
// Microsecondi per pulsazione, senza decimali: il numero più corto che li dà di nuovo.
export function velocita(t) {
  for (let q = 1; q <= 10000; q *= 10) { const b = Math.round(6e7 / t * q) / q; if (Math.abs(6e7 / b - t) < 1) return b; }
  return 6e7 / t;
}

// ---- Dinamiche: un gruppo contiene segni e forcelle, con le posizioni contate dal suo inizio.
const ripeti = (x, n) => x.repeat(Math.max(1, Math.min(6, n ?? 1)));
function intensita(l) { const [famiglia, , mezzo, quanti] = l ?? []; const f = famiglia === 0 ? 'f' : famiglia === 1 ? 'p' : null; return !f ? null : mezzo ? `m${f}` : ripeti(f, quanti); }
function dinamica(x, c) {
  const [a, b] = c.pos, [p, q] = frazione(valore(x, 'position')), pos = frazione(`${a * q + p * b}/${b * q}`);
  for (const e of figli(x, 'propertyTable', 'entries')) { const t = valore(e, 'propertyType'); if (!FUORI.proprieta.test(t)) c.altro(`Dynamics: ${t}`); }
  if (valore(x, 'commonDef', 'subito') === 'true') c.altro('Dynamics: subito');
  const metti = (testo) => { if (testo) c.dove.dinamiche.push({ pos, segno: testo }); else c.altro('Dynamic mark of an unknown kind'); };
  if (x.nome === 'ImmediateChangeDynamicDefinition') { metti(intensita(tipato(valore(x, 'intensity')))); if ([tipato(valore(x, 'intensityModifier'))].flat().some((m) => m !== null)) c.altro('Dynamics: più, meno, poco'); }
  else if (x.nome === 'GradualChangeDynamicDefinition') {
    if (valore(x, 'type') !== 'kCrescOrDim') return c.altro('Messa di voce');
    if (valore(x, 'showsPocoAPoco') === 'true') c.altro('Dynamics: poco a poco');
    c.dove.dinamiche.push({ pos, dur: frazione(valore(x, 'duration')), su: valore(x, 'direction') === 'kGradualDynamicUp', niente: valore(x, 'hasNiente') === 'true', svasata: valore(x, 'hasFlaredEnd') === 'true' });
  } else if (x.nome === 'ForceDynamicDefinition') { const due = Number(valore(x, 'intensityLevel')) > 1; metti({ kForceDynamicSfz: due ? 'sffz' : 'sfz', kForceDynamicFz: 'fz', kForceDynamicRfz: 'rfz' }[valore(x, 'type')]); if (due && !/Sfz$/.test(valore(x, 'type'))) c.altro('Dynamics: ffz, rffz'); }
  else if (x.nome === 'CombinedDynamicDefinition' && valore(x, 'direction') === 'kDown' && valore(x, 'startIntensity') === '1' && valore(x, 'endIntensity') === '1') metti('fp');
  else c.altro(`Dynamics: ${x.nome.replace(/Definition$/, '')}`);
}
