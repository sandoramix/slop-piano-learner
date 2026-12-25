// Built-in pieces. All are traditional or public-domain works, arranged here for two hands and graded.
import { music, type MusicSpec, type Score } from './score';

export interface Piece { title: string; credit: string; level: number; sec: number; notes: number; make: () => Score }
function piece(title: string, credit: string, level: number, spec: MusicSpec): Piece {
  const make = () => music({ title, ...spec });
  const sc = make();
  return { title, credit, level, sec: sc.end, notes: sc.notes.length, make };
}

const C = 'C3+E3+G3', F = 'C3+F3+A3', G7 = 'B2+F3+G3';
const TWINKLE_R = 'C4:q C4 G4 G4 | A4 A4 G4:h | F4:q F4 E4 E4 | D4 D4 C4:h |';
const TWINKLE_L = 'C3:h E3 | F3 E3 | D3 C3 | G2 C3 |';
const ODE_R = 'E4:q E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 |', ODE_L = 'C3+G3:w | B2+G3 | C3+G3 |';

// Bach, Prelude in C: five notes per half bar; the left hand has the lowest two
const PRELUDE = `C4 E4 G4 C5 E5,C4 D4 A4 D5 F5,B3 D4 G4 D5 F5,C4 E4 G4 C5 E5,C4 E4 A4 E5 A5,C4 D4 F#4 A4 D5,B3 D4 G4 D5 G5,
B3 C4 E4 G4 C5,A3 C4 E4 G4 C5,D3 A3 D4 F#4 C5,G3 B3 D4 G4 B4,G3 Bb3 E4 G4 C#5,F3 A3 D4 A4 D5,F3 Ab3 D4 F4 B4,E3 G3 C4 G4 C5,
E3 F3 A3 C4 F4,D3 F3 A3 C4 F4,G2 D3 G3 B3 F4,C3 E3 G3 C4 E4`.split(',').map(s => s.trim().split(' '));
const twice = (s: string) => `${s} ${s} |`;

export const PIECES: Piece[] = [
  piece('C major scale', 'Warm-up', 1, { bpm: 100, R: 'C4 D4 E4 F4 | G4 A4 B4 C5 | B4 A4 G4 F4 | E4 D4 C4:h' }),
  piece('Mary Had a Little Lamb', 'Traditional', 1, {
    bpm: 100,
    R: 'E4 D4 C4 D4 | E4 E4 E4:h | D4:q D4 D4:h | E4:q G4 G4:h | E4:q D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:w',
    L: 'C3+G3:w | C3+G3 | B2+G3 | C3+G3 | C3+G3 | C3+G3 | B2+G3 | C3+G3',
  }),
  piece('Ode to Joy', 'Ludwig van Beethoven', 2, {
    bpm: 100,
    R: `${ODE_R} E4:q. D4:e D4:h | ${ODE_R} D4:q. C4:e C4:h | D4:q D4 E4 C4 | D4 E4:e F4 E4:q C4 | D4 E4:e F4 E4:q D4 | C4 D4 G3:h | ${ODE_R} D4:q. C4:e C4:h`,
    L: `${ODE_L} G2+B2 | ${ODE_L} G2+B2:h C3 | G2+B2:w | G2+B2 | G2+B2 | A2:h D3 | ${ODE_L} G2+B2:h C3`,
  }),
  piece('Twinkle Twinkle', 'Traditional', 2, {
    bpm: 96, R: `${TWINKLE_R} ${twice('G4:q G4 F4 F4 | E4 E4 D4:h |')} ${TWINKLE_R}`, L: `${TWINKLE_L} ${twice('E3 D3 | C3 G2 |')} ${TWINKLE_L}`,
  }),
  piece('Frère Jacques', 'Traditional', 2, {
    bpm: 100,
    R: `${twice('C4:q D4 E4 C4 |')} ${twice('E4:q F4 G4:h |')} ${twice('G4:e A4 G4 F4 E4:q C4 |')} ${twice('C4:q G3 C4:h |')}`,
    L: 'C3:h E3 | C3 E3 | C3 E3 | C3 E3 | C3 E3 | C3 E3 | C3:q D3 C3:h | C3:q D3 C3:h',
  }),
  piece('Au clair de la lune', 'Traditional', 2, {
    bpm: 100,
    R: `${twice('C4:q C4 C4 D4 | E4:h D4 | C4:q E4 D4 D4 | C4:w |')} D4:q D4 D4 D4 | A3:h A3 | D4:q C4 B3 A3 | G3:w | C4:q C4 C4 D4 | E4:h D4 | C4:q E4 D4 D4 | C4:w`,
    L: `${twice('C3:w | C3:h G2 | C3 G2 | C3:w |')} G2:w | D3 | G2:h D3 | G2:w | C3 | C3:h G2 | C3 G2 | C3:w`,
  }),
  piece('Jingle Bells (chorus)', 'James Lord Pierpont', 3, {
    bpm: 120,
    R: 'E4 E4 E4:h | E4:q E4 E4:h | E4:q G4 C4:q. D4:e | E4:w | F4:q F4 F4:q. F4:e | F4:q E4 E4 E4:e E4 | E4:q D4 D4 E4 | D4:h G4 | E4:q E4 E4:h | E4:q E4 E4:h | E4:q G4 C4:q. D4:e | E4:w | F4:q F4 F4:q. F4:e | F4:q E4 E4 E4:e E4 | G4:q G4 F4 D4 | C4:w',
    L: `${C}:w | ${C} | ${C} | ${C} | ${F} | ${C} | ${G7} | ${G7} | ${C} | ${C} | ${C} | ${C} | ${F} | ${C} | ${G7} | ${C}`,
  }),
  piece('When the Saints Go Marching In', 'Traditional', 3, {
    bpm: 126, pickup: 3,
    R: 'C4:q E4 F4 | G4:w | r:q C4 E4 F4 | G4:w | r:q C4 E4 F4 | G4:h E4 | C4 E4 | D4:w | r:q E4 E4 D4 | C4:h. C4:q | E4:h G4 | G4:q F4:h. | r:h E4:q F4 | G4:h E4 | C4 D4 | C4:w',
    L: `r:h. | ${C}:w | ${C} | ${C} | ${C} | ${C} | ${C} | ${G7} | ${G7} | ${C} | C3+E3+Bb3 | ${F} | ${F} | ${C} | ${C}:h ${G7} | ${C}:w`,
  }),
  piece('Happy Birthday', 'Traditional', 3, {
    bpm: 100, ts: [3, 4], key: -1, pickup: 1,
    R: 'C4:e. C4:s | D4:q C4 F4 | E4:h C4:e. C4:s | D4:q C4 G4 | F4:h C4:e. C4:s | C5:q A4 F4 | E4 D4 Bb4:e. Bb4:s | A4:q F4 G4 | F4:h.',
    L: 'r:q | A2+C3+F3:h. | G2+C3+E3 | G2+C3+E3 | A2+C3+F3 | A2+C3+F3 | Bb2+D3+F3 | C3+F3:h C3+E3:q | A2+C3+F3:h.',
  }),
  piece('Amazing Grace', 'Traditional, words by John Newton', 3, {
    bpm: 84, ts: [3, 4], pickup: 1,
    R: 'G3:q | C4:h E4:e C4 | E4:h D4:q | C4:h A3:q | G3:h G3:q | C4:h E4:e C4 | E4:h D4:q | G4:h. | r:h E4:q | G4:h E4:e C4 | E4:h D4:q | C4:h A3:q | G3:h G3:q | C4:h E4:e C4 | E4:h D4:q | C4:h.',
    L: 'r:q | C3+E3:h. | C3+E3 | A2+F3 | C3+E3 | C3+E3 | C3+E3 | B2+D3 | B2+D3 | C3+E3 | C3+E3 | A2+F3 | C3+E3 | C3+E3 | B2+D3 | C3+E3',
  }),
  piece('Silent Night', 'Franz Xaver Gruber', 4, {
    bpm: 92, ts: [3, 4],
    R: `${twice('G4:q. A4:e G4:q | E4:h. |')} D5:h D5:q | B4:h. | C5:h C5:q | G4:h. | ${twice('A4:h A4:q | C5:q. B4:e A4:q | G4:q. A4:e G4:q | E4:h. |')} D5:h D5:q | F5:q. D5:e B4:q | C5:h. | E5:h. | C5:q G4 E4 | G4:q. F4:e D4:q | C4:h. | C4`,
    L: (() => { const c = 'C3 G3 E3 |', g = 'G2 F3 D3 |', f = 'F2 C3 A2 |'; return `${c}${c}${c}${c}${g}${g}${c}${c}${f}${f}${c}${c}${f}${f}${c}${c}${g}${g}${c}${c}${c}${g}${c} C3:h.`; })(),
  }),
  piece('Canon theme', 'Johann Pachelbel, in C', 5, {
    bpm: 80,
    R: 'E5:h D5 | C5 B4 | A4 G4 | A4 B4 | C5+E5 B4+D5 | A4+C5 G4+B4 | F4+A4 E4+G4 | F4+A4 G4+B4 | E4+G4+C5:w',
    L: `${twice('C3:e E3 G3 E3 G2 B2 D3 B2 | A2 C3 E3 C3 E2 G2 B2 G2 | F2 A2 C3 A2 C3 E3 G3 E3 | F2 A2 C3 A2 G2 B2 D3 B2 |')} C3+G3:w`,
  }),
  piece('Minuet in G (first part)', 'Christian Petzold', 6, {
    bpm: 112, ts: [3, 4], key: 1,
    R: 'D5:q G4:e A4 B4 C5 | D5:q G4 G4 | E5 C5:e D5 E5 F#5 | G5:q G4 G4 | C5 D5:e C5 B4 A4 | B4:q C5:e B4 A4 G4 | F#4:q G4:e A4 B4 G4 | A4:h. | D5:q G4:e A4 B4 C5 | D5:q G4 G4 | E5 C5:e D5 E5 F#5 | G5:q G4 G4 | C5 D5:e C5 B4 A4 | B4:q C5:e B4 A4 G4 | A4:q B4:e A4 G4 F#4 | G4:h.',
    L: 'G3+B3+D4:h A3:q | B3:h. | C4 | B3 | A3 | G3 | D4:q B3 G3 | D4 D3:e C4 B3 A3 | B3:h A3:q | G3 B3 G3 | C4:h. | B3:q C4:e B3 A3 G3 | A3:h F#3:q | G3:h B3:q | C4 D4 D3 | G3:h G2:q',
  }),
  piece('Prelude in C (bars 1–19)', 'Johann Sebastian Bach, BWV 846', 6, {
    bpm: 66,
    R: PRELUDE.map(n => twice(`r:e ${n[2]}:s ${n[3]} ${n[4]} ${n[2]} ${n[3]} ${n[4]}`)).join(' ') + ' E4+G4+C5:w',
    L: PRELUDE.map(n => twice(`${n[0]}:s ${n[1]} r:q.`)).join(' ') + ' C3:w',
  }),
  piece('Für Elise (opening)', 'Ludwig van Beethoven, WoO 59', 6, {
    bpm: 66, ts: [3, 8], pickup: 0.5,
    R: 'E5:s D#5 | E5 D#5 E5 B4 D5 C5 | A4:e r:s C4 E4 A4 | B4:e r:s E4 G#4 B4 | C5:e r:s E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:e r:s C4 E4 A4 | B4:e r:s E4 C5 B4 | A4:q.',
    L: 'r:e | r:q. | A2:s E3 A3 r:e. | E2:s E3 G#3 r:e. | A2:s E3 A3 r:e. | r:q. | A2:s E3 A3 r:e. | E2:s E3 G#3 r:e. | A2:s E3 A3 r:e.',
  }),
];
