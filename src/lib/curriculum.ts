// The course. Each lesson is a few short steps: read one idea, do it, move on.
import type { MusicSpec } from './score';

export type LessonStep =
  | { k: 'say'; h: string; p: string[]; keys?: string; music?: MusicSpec }              // keys: "C4/R1 E4/R3" = note / hand + finger
  | { k: 'find'; h: string; ask: string[]; exact?: boolean }                            // play these notes, one after the other
  | { k: 'play'; h: string; tip: string; music: MusicSpec; timed?: boolean }            // wait mode, or in time
  | { k: 'quiz'; q: string; a: string[]; ok: number; why: string; music?: MusicSpec };
export interface Lesson { id: string; title: string; goal: string; min: number; steps: LessonStep[] }
export interface Unit { title: string; about: string; lessons: Lesson[] }

const C_POS = 'C4/R1 D4/R2 E4/R3 F4/R4 G4/R5', C_POS_L = 'C3/L5 D3/L4 E3/L3 F3/L2 G3/L1';

export const COURSE: Unit[] = [
  { title: 'First sounds', about: 'Sit well, find any note, play with five fingers.', lessons: [
    { id: 'keys', title: 'Find every {C}', goal: 'Name the white keys', min: 4, steps: [
      { k: 'say', h: 'Black keys are the map', p: ['Black keys come in groups of two and three. The pattern repeats all the way along.', '{C} is the white key just left of any group of two.'], keys: 'C4/R C5/R' },
      { k: 'find', h: 'Play {C} three times, wherever you like', ask: ['C', 'C', 'C'] },
      { k: 'say', h: 'Seven names', p: ['There are seven white-key names, then they start again: {C} {D} {E} {F} {G} {A} {B}, then {C}.', '{F} is just left of any group of three black keys.'], keys: 'C4/R D4/R E4/R F4/R G4/R A4/R B4/R' },
      { k: 'find', h: 'Play these white keys', ask: ['F', 'C', 'G', 'E', 'A', 'D', 'B'] },
      { k: 'quiz', q: 'Which white key sits between the two black keys of a pair?', a: ['{C}', '{D}', '{E}'], ok: 1, why: '{C} is left of the pair, {D} is inside it, {E} is right of it.' },
    ] },
    { id: 'posture', title: 'Sit and shape your hand', goal: 'A relaxed hand that lasts', min: 3, steps: [
      { k: 'say', h: 'Sit', p: ['Sit on the front half of the bench, feet flat.', 'Your forearms should be level with the keys. Adjust the seat, not your shoulders.'] },
      { k: 'say', h: 'Shape', p: ['Let your arm hang loose. Notice how the fingers curve. Bring that shape to the keys.', 'Play on the fingertips. The thumb plays on its side, near the nail.', 'Keep the wrist level and loose. If anything hurts or tightens, stop and shake it out.'], keys: C_POS },
      { k: 'say', h: 'Finger numbers', p: ['Both hands: thumb is 1, index 2, middle 3, ring 4, little finger 5.', 'In this app, yellow is the right hand and blue is the left. The number is the finger.'], keys: `${C_POS_L} ${C_POS}` },
      { k: 'quiz', q: 'Which finger is number 2 on the left hand?', a: ['Ring finger', 'Index finger', 'Thumb'], ok: 1, why: 'Thumbs are 1 on both hands, so the index finger is always 2.' },
    ] },
    { id: 'rh5', title: 'Right hand: {C} position', goal: 'Five notes, five fingers', min: 4, steps: [
      { k: 'say', h: 'One finger per key', p: ['Put your right thumb on middle {C}, the {C} nearest the centre of the piano. Let each finger rest on the next white key.', 'The hand stays still. Only fingers move.'], keys: C_POS },
      { k: 'play', h: 'Up and down', tip: 'Hold each key until the next one goes down. No gaps, no overlap.', music: { R: 'C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4:w/1' } },
      { k: 'play', h: 'Skips', tip: 'Fingers you skip stay resting on their keys.', music: { R: 'C4/1 E4/3 G4/5 E4/3 | D4/2 F4/4 D4/2 F4/4 | E4/3 G4/5 E4/3 C4/1' } },
      { k: 'play', h: 'A tune: Mary Had a Little Lamb', tip: 'Everything is under your hand already.', music: { R: 'E4/3 D4/2 C4/1 D4/2 | E4/3 E4/3 E4:h/3 | D4:q/2 D4/2 D4:h/2 | E4:q/3 G4/5 G4:h/5' } },
    ] },
    { id: 'lh5', title: 'Left hand: {C} position', goal: 'The mirror image', min: 4, steps: [
      { k: 'say', h: 'Little finger on {C}', p: ['Put your left little finger on the {C} below middle {C}. The thumb lands on {G}.', 'Going up, the numbers count down: 5 4 3 2 1.'], keys: C_POS_L },
      { k: 'play', h: 'Up and down', tip: 'Fingers 4 and 5 are weaker. Play slowly and evenly rather than hard.', music: { L: 'C3/5 D3/4 E3/3 F3/2 | G3/1 F3/2 E3/3 D3/4 | C3:w/5' } },
      { k: 'play', h: 'Bass steps', tip: '5 and 1 are the two notes a left hand plays most.', music: { L: 'C3:h/5 G3/1 | E3/3 G3/1 | D3/4 G3/1 | C3:w/5' } },
    ] },
    { id: 'pulse', title: 'Keep a steady beat', goal: 'Quarter, half and whole notes', min: 5, steps: [
      { k: 'say', h: 'Count four', p: ['Music runs on an even pulse. Count 1 2 3 4 and start again. One round is a bar.', 'A quarter note lasts 1 beat, a half note 2, a whole note 4.'], music: { R: 'C4 D4 E4 F4 | G4:h E4 | C4:w', key: 0 } },
      { k: 'quiz', q: 'How many beats does this note get?', a: ['1', '2', '4'], ok: 1, why: 'Hollow with a stem is a half note: two beats.', music: { R: 'E4:h r:h' } },
      { k: 'play', h: 'Play in time', tip: 'You get four clicks first. The notes no longer wait for you. If you miss one, keep going.', timed: true, music: { bpm: 66, R: 'C4/1 C4/1 E4/3 E4/3 | G4:h/5 G4/5 | F4:q/4 E4/3 D4/2 D4/2 | C4:w/1' } },
      { k: 'play', h: 'Left hand in time', tip: 'Count aloud. It feels silly and works.', timed: true, music: { bpm: 66, L: 'C3:h/5 E3/3 | G3:w/1 | F3:h/2 D3/4 | C3:w/5' } },
    ] },
  ] },
  { title: 'Reading music', about: 'From dots on lines to keys under fingers.', lessons: [
    { id: 'treble', title: 'The treble staff', goal: 'Read {C} to {G}', min: 5, steps: [
      { k: 'say', h: 'Higher on the page is higher on the piano', p: ['Five lines, four spaces. Each line and each space is one white key.', 'Middle {C} hangs below the treble staff on its own short line. Next up: {D} under the first line, {E} on it.'], music: { R: 'C4 D4 E4 F4 | G4:w', key: 0 } },
      { k: 'say', h: 'Two landmarks', p: ['The curl of the treble clef wraps around the line for {G}.', 'Know middle {C} and {G} by sight and count from the nearer one.'], music: { R: 'C4:h G4', key: 0 }, keys: 'C4/R1 G4/R5' },
      { k: 'quiz', q: 'Which note is this?', a: ['{E}', '{F}', '{G}'], ok: 1, why: 'First space from the bottom: {F}. One step below {G}.', music: { R: 'F4:w' } },
      { k: 'play', h: 'Read it, then play it', tip: 'Look at the notes first. Steps move line to space, skips move line to line.', music: { R: 'C4 E4 D4 F4 | E4 G4 F4 D4 | C4:w', key: 0 } },
    ] },
    { id: 'bass', title: 'The bass staff', goal: 'Read {C} to {G} with the left hand', min: 5, steps: [
      { k: 'say', h: 'The left hand has its own staff', p: ['The two dots of the bass clef hug the line for {F}, the {F} below middle {C}.', 'The {C} where your little finger sits is in the second space.'], music: { L: 'C3 D3 E3 F3 | G3:w', key: 0 }, keys: C_POS_L },
      { k: 'quiz', q: 'Which note is this?', a: ['{C}', '{E}', '{G}'], ok: 2, why: 'The top space of the bass staff is {G}. {F} is the line just below it.', music: { L: 'G3:w' } },
      { k: 'play', h: 'Read and play', tip: 'Name each note as you play it.', music: { L: 'C3 E3 G3 E3 | F3 D3 E3 C3 | G3:h C3', key: 0 } },
    ] },
    { id: 'steps', title: 'Read by distance', goal: 'See shapes, not letters', min: 4, steps: [
      { k: 'say', h: 'Steps, skips, repeats', p: ['Good readers do not name every note. They name the first and then follow the shape.', 'Line to next space: next finger. Line to next line: skip a finger. Same place: same key.'], music: { R: 'E4 F4 G4 G4 | E4 C4 E4 G4', key: 0 } },
      { k: 'play', h: 'Follow the shape', tip: 'Look one or two notes ahead of the one you are playing.', music: { R: 'E4 F4 G4 E4 | F4 D4 E4 C4 | D4 E4 F4 D4 | C4:w', key: 0 } },
      { k: 'play', h: 'Now in time', tip: 'Slow is fine. Steady matters more.', timed: true, music: { bpm: 60, R: 'C4 D4 E4 C4 | E4 F4 G4:h | G4:q E4 F4 D4 | C4:w', key: 0 } },
    ] },
    { id: 'eighths', title: 'Eighth notes and rests', goal: 'Split the beat', min: 5, steps: [
      { k: 'say', h: 'Two notes per beat', p: ['Eighth notes are joined by a beam. Count 1 and 2 and 3 and 4 and.', 'A rest is counted silence. Lift the key and keep counting.'], music: { R: 'C4:e D4 E4 F4 G4:q r | G4:e F4 E4 D4 C4:h', key: 0 } },
      { k: 'play', h: 'Even eighths', tip: 'The “and” falls exactly halfway. Listen for a gallop and iron it out.', timed: true, music: { bpm: 60, R: 'C4:e/1 D4/2 E4/3 D4/2 C4:q/1 E4/3 | G4:e/5 F4/4 E4/3 F4/4 G4:h/5 | E4:e/3 D4/2 C4/1 D4/2 E4:q/3 D4/2 | C4:w/1' } },
      { k: 'play', h: 'With rests', tip: 'Silence is part of the rhythm. Do not rush into the next note.', timed: true, music: { bpm: 66, R: 'C4:q/1 r E4/3 r | G4:e/5 G4/5 E4:q/3 r D4/2 | C4:h/1 r' } },
    ] },
  ] },
  { title: 'Hands together', about: 'Two simple things at once.', lessons: [
    { id: 'drone', title: 'Hold one, move the other', goal: 'Left holds, right plays', min: 5, steps: [
      { k: 'say', h: 'How to learn anything hands together', p: ['1. Right hand alone until it is easy.  2. Left hand alone.  3. Together at half speed.', 'Find the notes that land at the same moment. Everything else hangs between them.'] },
      { k: 'play', h: 'Long bass notes', tip: 'Press both hands together, then keep the left down while the right moves.', music: { R: 'C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4:w/1', L: 'C3:w/5 | G3/1 | C3/5' } },
      { k: 'play', h: 'In time', tip: 'If the left hand lets go early, slow down.', timed: true, music: { bpm: 60, R: 'E4/3 D4/2 C4/1 D4/2 | E4/3 E4/3 E4:h/3 | D4:q/2 D4/2 E4/3 D4/2 | C4:w/1', L: 'C3:w/5 | C3/5 | G3/1 | C3/5' } },
    ] },
    { id: 'mirror', title: 'Mirror and parallel', goal: 'Move both hands at once', min: 5, steps: [
      { k: 'play', h: 'Mirror: same fingers', tip: 'Thumbs start side by side and the hands move apart. Both hands use the same finger, so this is the easy one.', music: { R: 'C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4:w/1', L: 'G3/1 F3/2 E3/3 D3/4 | C3/5 D3/4 E3/3 F3/2 | G3:w/1' } },
      { k: 'play', h: 'Parallel: same notes', tip: 'Same direction, different fingers. Go slowly until your hands stop arguing.', music: { R: 'C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4:w/1', L: 'C3/5 D3/4 E3/3 F3/2 | G3/1 F3/2 E3/3 D3/4 | C3:w/5' } },
    ] },
    { id: 'ode', title: 'First real piece', goal: 'Ode to Joy, both hands', min: 7, steps: [
      { k: 'play', h: 'Right hand', tip: 'Bar 4 has a dotted quarter: hold it for one and a half beats.', music: { R: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:q. D4:e D4:h' } },
      { k: 'play', h: 'Left hand', tip: 'Two notes at once. Drop them together with one arm movement.', music: { L: 'C3+G3:w/5,1 | B2+G3/5,1 | C3+G3/5,1 | B2+G3/5,1' } },
      { k: 'play', h: 'Together', tip: 'The left hand only moves on beat 1.', music: { R: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:q. C4:e C4:h', L: 'C3+G3:w/5,1 | B2+G3/5,1 | C3+G3/5,1 | B2+G3:h/5,1 C3+G3/5,1' } },
      { k: 'say', h: 'Next', p: ['The full Ode to Joy is in Songs. Play it with Wait for me first, then In time at 60% speed.'] },
    ] },
  ] },
  { title: 'Moving the hand', about: 'How to get from one place to another without looking lost.', lessons: [
    { id: 'shift', title: 'Shift to a new position', goal: 'Lift, travel, land', min: 6, steps: [
      { k: 'say', h: 'Watch the outline', p: ['When your hand must move, the app shows an outline where it goes next and an arrow with the distance.', 'In the falling notes, the coloured band is the five keys your hand covers. When it slides, you slide.'] },
      { k: 'say', h: 'Move the arm, not the fingers', p: ['Your arm carries the whole hand to the new place. Do not reach with a finger.', 'Leave as soon as the last note is done. Arrive early and wait on the keys.'], keys: 'C4/R1 G4/R1' },
      { k: 'play', h: '{C} position to {G} position', tip: 'After the {G} with finger 5, the whole hand moves right so the thumb takes that same {G}.', music: { R: 'C4/1 D4/2 E4/3 F4/4 | G4:h/5 r | G4:q/1 A4/2 B4/3 C5/4 | D5:h/5 r | G4:q/1 B4/3 D5/5 B4/3 | G4:h/1 r | C4:q/1 E4/3 G4/5 E4/3 | C4:w/1' } },
      { k: 'play', h: 'Left hand shift', tip: 'Look at the landing key, not at your hand.', music: { L: 'C3/5 E3/3 G3:h/1 | F2:q/5 A2/3 C3:h/1 | G2:q/5 B2/3 D3:h/1 | C3:w/5' } },
    ] },
    { id: 'under', title: 'Thumb under', goal: 'Pass the thumb without a bump', min: 6, steps: [
      { k: 'say', h: 'Five fingers, eight notes', p: ['To play more than five notes in a row, the thumb passes under the hand and starts a new group.', 'Start moving the thumb as soon as finger 2 plays. By the time you need it, it is already there.', 'Keep the elbow quiet. The wrist glides sideways.'], keys: 'C4/R1 D4/R2 E4/R3 F4/R1' },
      { k: 'play', h: 'Only the crossing', tip: '{E} with 3, {F} with thumb. Repeat until you cannot hear the join.', music: { R: 'E4/3 F4/1 E4/3 F4/1 | D4/2 E4/3 F4/1 G4/2 | F4/1 E4/3 F4/1 E4/3 | C4/1 D4/2 E4/3 F4/1' } },
      { k: 'play', h: 'Finger 3 over', tip: 'Coming down it is the reverse: finger 3 swings over the thumb.', music: { R: 'G4/2 F4/1 E4/3 D4/2 | F4/1 E4/3 F4/1 E4/3 | A4/3 G4/2 F4/1 E4/3 | D4/2 C4:h./1' } },
      { k: 'play', h: 'Left hand crossing', tip: 'Going up, finger 3 crosses over the left thumb.', music: { L: 'F3/2 G3/1 A3/3 G3/1 | E3/3 F3/2 G3/1 A3/3 | G3/1 A3/3 B3/2 C4/1 | A3/3 G3:h./1' } },
    ] },
    { id: 'cscale', title: '{C} major scale', goal: 'Eight notes, one smooth line', min: 6, steps: [
      { k: 'say', h: 'The fingering', p: ['Right hand up: 1 2 3, then 1 2 3 4 5. Left hand up: 5 4 3 2 1, then 3 2 1.', 'Coming down, each hand runs its own numbers backwards.'], keys: 'C4/R1 D4/R2 E4/R3 F4/R1 G4/R2 A4/R3 B4/R4 C5/R5' },
      { k: 'play', h: 'Right hand', tip: 'Watch the thumb pass under after {E}.', music: { R: 'C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5 | B4/4 A4/3 G4/2 F4/1 | E4/3 D4/2 C4:h/1' } },
      { k: 'play', h: 'Left hand', tip: 'Finger 3 comes over after {G}.', music: { L: 'C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1 | B3/2 A3/3 G3/1 F3/2 | E3/3 D3/4 C3:h/5' } },
      { k: 'play', h: 'Contrary motion', tip: 'Both hands from middle {C} outward. Same fingers at the same time, so it is easier than it looks.', music: { R: 'C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5 | B4/4 A4/3 G4/2 F4/1 | E4/3 D4/2 C4:h/1', L: 'C4/1 B3/2 A3/3 G3/1 | F3/2 E3/3 D3/4 C3/5 | D3/4 E3/3 F3/2 G3/1 | A3/3 B3/2 C4:h/1' } },
    ] },
    { id: 'jump', title: 'Jumps', goal: 'Land without looking twice', min: 5, steps: [
      { k: 'say', h: 'Aim, then fly', p: ['For a jump, look at the landing key before you leave. Your hand follows your eyes.', 'Travel in a low, flat arc close to the keys. High arcs miss.', 'Practise the move alone: play the last note, jump, touch the landing key without pressing. Check. Repeat.'] },
      { k: 'play', h: 'Bass, chord, bass, chord', tip: 'Little finger low, then up to the chord. This is how waltzes and stride work.', music: { L: 'C2/5 E3+G3/3,1 C2/5 E3+G3/3,1 | G2/5 F3+G3/2,1 G2/5 F3+G3/2,1 | C2/5 E3+G3/3,1 C2:h/5' } },
      { k: 'play', h: 'Right hand octaves', tip: 'Thumb to little finger is one octave. Feel the width once and keep it.', music: { R: 'C4/1 C5/5 D4/1 D5/5 | E4/1 E5/5 F4/1 F5/5 | G4/1 G5/5 C4:h/1' } },
    ] },
  ] },
  { title: 'Chords', about: 'Three notes at a time, and the four that run most songs.', lessons: [
    { id: 'triads', title: 'Major and minor', goal: 'Build a chord on any key', min: 6, steps: [
      { k: 'say', h: 'Skip, skip', p: ['A triad is a note, skip one, a note, skip one, a note. On white keys from {C}: {C} {E} {G}.', 'Major: 4 half steps, then 3. Minor: 3, then 4. A half step is the very next key, black or white.'], keys: 'C4/R1 E4/R3 G4/R5' },
      { k: 'play', h: '{C}, {F} and {G}', tip: 'All three fingers touch down at once. Drop from the wrist.', music: { R: 'C4+E4+G4:h/1,3,5 C4+E4+G4/1,3,5 | F4+A4+C5/1,3,5 F4+A4+C5/1,3,5 | G4+B4+D5/1,3,5 G4+B4+D5/1,3,5 | C4+E4+G4:w/1,3,5' } },
      { k: 'play', h: 'Major to minor', tip: 'Only the middle note moves, down one half step. Hear it darken.', music: { R: 'C4+E4+G4:h/1,3,5 C4+Eb4+G4/1,3,5 | D4+F#4+A4/1,3,5 D4+F4+A4/1,3,5 | G4+B4+D5/1,3,5 G4+Bb4+D5/1,3,5 | C4+E4+G4:w/1,3,5', key: 0 } },
      { k: 'quiz', q: '{A} {C} {E} is…', a: ['{A} major', '{A} minor'], ok: 1, why: '{A} to {C} is three half steps, so it is minor. {A} major has {C#}.' },
    ] },
    { id: 'inversions', title: 'Inversions', goal: 'Change chords without jumping', min: 6, steps: [
      { k: 'say', h: 'Same notes, other order', p: ['{C} {E} {G}, {E} {G} {C} and {G} {C} {E} are all {C} major. Whichever note is lowest, the chord keeps its name.', 'Pick the order nearest to the chord you are leaving and the hand hardly moves.'], keys: 'E4/R1 G4/R2 C5/R5' },
      { k: 'play', h: '{C} major, three ways', tip: 'Fingers: 1 3 5, then 1 2 5, then 1 3 5.', music: { R: 'C4+E4+G4:h/1,3,5 E4+G4+C5/1,2,5 | G4+C5+E5/1,3,5 E4+G4+C5/1,2,5 | C4+E4+G4:w/1,3,5' } },
      { k: 'play', h: '{C} {F} {G} {C} the long way', tip: 'Root position every time. Notice how far the hand travels.', music: { R: 'C4+E4+G4:w/1,3,5 | F4+A4+C5/1,3,5 | G4+B4+D5/1,3,5 | C4+E4+G4/1,3,5' } },
      { k: 'play', h: '{C} {F} {G} {C} the short way', tip: 'Same chords, nearest inversions. Common notes stay put.', music: { R: 'C4+E4+G4:w/1,3,5 | C4+F4+A4/1,3,5 | B3+D4+G4/1,2,5 | C4+E4+G4/1,3,5' } },
    ] },
    { id: 'fourchords', title: 'The four-chord song', goal: 'I V vi IV with both hands', min: 6, steps: [
      { k: 'say', h: 'Numbers instead of names', p: ['Number the notes of the scale. Chords on 1, 4 and 5 are major, 2, 3 and 6 minor.', '{C} {G} {Am} {F} is 1 5 6 4. The same pattern in any key gives the same feeling.'] },
      { k: 'play', h: 'Bass and chord', tip: 'Left hand plays the name of the chord. Right hand stays in one small area.', music: { bpm: 72, R: 'C4+E4+G4:w/1,3,5 | B3+D4+G4/1,2,5 | C4+E4+A4/1,2,5 | C4+F4+A4/1,3,5 | C4+E4+G4/1,3,5', L: 'C3:w/1 | G2/3 | A2/2 | F2/5 | C3/1' } },
      { k: 'play', h: 'On every beat', tip: 'Keep the wrist loose. Bounce, do not hammer.', timed: true, music: { bpm: 66, R: 'C4+E4+G4/1,3,5 C4+E4+G4/1,3,5 C4+E4+G4/1,3,5 C4+E4+G4/1,3,5 | B3+D4+G4/1,2,5 B3+D4+G4/1,2,5 B3+D4+G4/1,2,5 B3+D4+G4/1,2,5 | C4+E4+A4/1,2,5 C4+E4+A4/1,2,5 C4+E4+A4/1,2,5 C4+E4+A4/1,2,5 | C4+F4+A4/1,3,5 C4+F4+A4/1,3,5 C4+F4+A4/1,3,5 C4+F4+A4/1,3,5', L: 'C3:w/1 | G2/3 | A2/2 | F2/5' } },
    ] },
    { id: 'sevenths', title: 'Seventh chords', goal: 'The chord that wants to go home', min: 5, steps: [
      { k: 'say', h: 'Add one more skip', p: ['Stack one more third on a triad and you get a seventh chord. {G7} is {G} {B} {D} {F}.', 'It sounds unfinished on purpose. It pulls to {C}.'], keys: 'G3/L5 B3/L3 D4/L2 F4/L1' },
      { k: 'play', h: 'Tension, release', tip: '{B} moves up to {C}, {F} moves down to {E}. Those two steps are the whole trick.', music: { L: 'G2:w/5 | C3/1 | G2/5 | C3/1', R: 'B3+F4+G4:w/1,4,5 | C4+E4+G4/1,3,5 | B3+D4+F4/1,2,4 | C4+E4/1,3' } },
      { k: 'play', h: 'ii V I', tip: '{Dm7}, {G7}, {Cmaj7}. The backbone of jazz.', music: { L: 'D3:w/1 | G2/5 | C3:w/2 | C3/2', R: 'C4+F4+A4:w/1,3,5 | B3+F4+G4/1,4,5 | B3+E4+G4/1,3,5 | B3+E4+G4/1,3,5' } },
    ] },
  ] },
  { title: 'Keys and scales', about: 'Black keys on purpose.', lessons: [
    { id: 'gmajor', title: 'Sharps: {G} major', goal: 'One sharp, {F#}', min: 5, steps: [
      { k: 'say', h: 'Why {G} needs {F#}', p: ['Every major scale has the same spacing: two whole steps, a half, three whole, a half.', 'Start on {G} and the seventh note must be {F#} to keep it. The sign at the start of the staff says so once for every {F}.'], keys: 'G4/R1 A4/R2 B4/R3 C5/R1 D5/R2 E5/R3 F#5/R4 G5/R5' },
      { k: 'play', h: '{G} major scale', tip: 'Same fingers as {C}. Finger 4 takes the black key.', music: { key: 1, R: 'G4/1 A4/2 B4/3 C5/1 | D5/2 E5/3 F#5/4 G5/5 | F#5/4 E5/3 D5/2 C5/1 | B4/3 A4/2 G4:h/1' } },
      { k: 'quiz', q: 'The key signature has one sharp. Which key do you press for this note?', a: ['{F}', '{F#}'], ok: 1, why: 'The sharp at the start applies to every {F} in the piece.', music: { key: 1, R: 'F#4:w' } },
    ] },
    { id: 'fmajor', title: 'Flats: {F} major', goal: 'One flat, {Bb}', min: 5, steps: [
      { k: 'say', h: 'The odd fingering', p: ['{F} major has {Bb}. The thumb cannot sit on a black key comfortably, so the right hand uses 1 2 3 4 first, then 1 2 3 4.'], keys: 'F4/R1 G4/R2 A4/R3 Bb4/R4 C5/R1 D5/R2 E5/R3 F5/R4' },
      { k: 'play', h: '{F} major scale', tip: 'The thumb passes under finger 4 this time.', music: { key: -1, R: 'F4/1 G4/2 A4/3 Bb4/4 | C5/1 D5/2 E5/3 F5/4 | E5/3 D5/2 C5/1 Bb4/4 | A4/3 G4/2 F4:h/1' } },
      { k: 'play', h: 'Left hand', tip: 'Ordinary fingers here: 5 4 3 2 1, 3 2 1.', music: { key: -1, L: 'F2/5 G2/4 A2/3 Bb2/2 | C3/1 D3/3 E3/2 F3/1 | E3/2 D3/3 C3/1 Bb2/2 | A2/3 G2/4 F2:h/5' } },
    ] },
    { id: 'minor', title: 'Minor keys', goal: '{A} minor, and why {G} turns sharp', min: 5, steps: [
      { k: 'say', h: 'The shared scale', p: ['{A} minor uses the same white keys as {C} major but starts on {A}. Count three half steps down from any major key to find its minor partner.', 'Harmonic minor raises the seventh note, {G} to {G#}, so the scale leans home.'], keys: 'A3/R1 B3/R2 C4/R3 D4/R1 E4/R2 F4/R3 G#4/R4 A4/R5' },
      { k: 'play', h: '{A} harmonic minor', tip: 'Mind the wide gap between {F} and {G#}.', music: { key: 0, R: 'A3/1 B3/2 C4/3 D4/1 | E4/2 F4/3 G#4/4 A4/5 | G#4/4 F4/3 E4/2 D4/1 | C4/3 B3/2 A3:h/1' } },
      { k: 'play', h: 'Minor chords', tip: '{Am}, {Dm}, {E}. The {E} chord has the {G#}.', music: { key: 0, R: 'C4+E4+A4:w/1,2,5 | D4+F4+A4/1,3,5 | B3+E4+G#4/1,3,5 | C4+E4+A4/1,2,5', L: 'A2:w/5 | D3/1 | E2/5 | A2/2' } },
    ] },
    { id: 'circle', title: 'All twelve keys', goal: 'Read any key signature', min: 4, steps: [
      { k: 'say', h: 'Move by fifths', p: ['Go up five notes from {C}: {G}, one sharp. Again: {D}, two. Then {A}, {E}, {B}, {F#}.', 'Go down five: {F}, one flat. Then {Bb}, {Eb}, {Ab}, {Db}.'], keys: 'C4/R G4/R F4/L' },
      { k: 'say', h: 'Two shortcuts', p: ['Sharps: the last sharp is the note just below the key. Last sharp {C#}: {D} major.', 'Flats: the second-last flat is the key. {Bb} and {Eb}: {Bb} major. One flat is {F}.'], music: { key: 2, R: 'D4:h F#4 | A4:w' } },
      { k: 'quiz', q: 'Three sharps, the last is {G#}. Which major key?', a: ['{E}', '{A}', '{G}'], ok: 1, why: 'One half step above {G#} is {A}.' },
      { k: 'quiz', q: 'Three flats: {Bb}, {Eb}, {Ab}. Which major key?', a: ['{Ab}', '{Eb}', '{Bb}'], ok: 1, why: 'The second-last flat is {Eb}.' },
      { k: 'say', h: 'Train them', p: ['Exercises → Scales has every key with its proper fingering. One new key a week is plenty.'] },
    ] },
  ] },
  { title: 'Accompaniment', about: 'What the left hand does while the tune plays.', lessons: [
    { id: 'alberti', title: 'Broken chords', goal: 'Low, high, middle, high', min: 5, steps: [
      { k: 'say', h: 'One chord, spread out', p: ['Classical left hands often play a chord as low, high, middle, high. It is called Alberti bass.', 'Rock the hand gently toward each note. The fingers barely lift.'], keys: 'C3/L5 E3/L3 G3/L1' },
      { k: 'play', h: 'The pattern', tip: 'Fingers 5 1 3 1. Keep the thumb light: it plays most often.', music: { L: 'C3:e/5 G3/1 E3/3 G3/1 C3/5 G3/1 E3/3 G3/1 | B2/5 G3/1 D3/3 G3/1 B2/5 G3/1 D3/3 G3/1 | C3/5 G3/1 E3/3 G3/1 C3:h/5' } },
      { k: 'play', h: 'With a tune', tip: 'Left hand quiet, right hand singing.', music: { bpm: 60, R: 'E4:h/3 G4/5 | F4/4 D4/2 | C4:w/1', L: 'C3:e/5 G3/1 E3/3 G3/1 C3/5 G3/1 E3/3 G3/1 | B2/5 G3/1 D3/3 G3/1 B2/5 G3/1 D3/3 G3/1 | C3/5 G3/1 E3/3 G3/1 C3:h/5' } },
    ] },
    { id: 'waltz', title: 'Waltz', goal: 'Oom-pah-pah', min: 5, steps: [
      { k: 'say', h: 'Three beats', p: ['In 3/4 there are three beats in a bar. Lean on the first, float the other two.', 'The left hand jumps from a low note to a chord. Move straight after beat 1.'] },
      { k: 'play', h: 'Left hand', tip: 'The arrow shows each jump. Land early.', music: { ts: [3, 4], bpm: 90, L: 'C2:q/5 E3+G3/3,1 E3+G3/3,1 | G2/5 F3+G3/2,1 F3+G3/2,1 | C2/5 E3+G3/3,1 E3+G3/3,1 | C2:h./5' } },
      { k: 'play', h: 'Together', tip: 'Learn beat 1 in both hands first, then fill in.', music: { ts: [3, 4], bpm: 84, R: 'E4:h./3 | D4:h/2 E4:q/3 | G4:h./5 | C4/1', L: 'C2:q/5 E3+G3/3,1 E3+G3/3,1 | G2/5 F3+G3/2,1 F3+G3/2,1 | C2/5 E3+G3/3,1 E3+G3/3,1 | C2:h./5' } },
    ] },
    { id: 'arps', title: 'Arpeggios', goal: 'Chords across two octaves', min: 5, steps: [
      { k: 'say', h: 'Bigger thumb passes', p: ['An arpeggio is a chord played one note at a time over more than an octave.', 'The thumb has to travel further, so let the arm carry the hand sideways the whole time.'], keys: 'C4/R1 E4/R2 G4/R3 C5/R1 E5/R2 G5/R3 C6/R5' },
      { k: 'play', h: '{C} major, right hand', tip: '1 2 3, 1 2 3, 5. A tiny gap before the thumb is fine at first.', music: { R: 'C4:e/1 E4/2 G4/3 C5/1 E5/2 G5/3 C6:q/5 | C6:e/5 G5/3 E5/2 C5/1 G4/3 E4/2 C4:q/1' } },
      { k: 'play', h: 'Left hand', tip: '5 4 2, 1 4 2, 1.', music: { L: 'C2:e/5 E2/4 G2/2 C3/1 E3/4 G3/2 C4:q/1 | C4:e/1 G3/2 E3/4 C3/1 G2/2 E2/4 C2:q/5' } },
    ] },
    { id: 'pedal', title: 'Pedal and touch', goal: 'Join, detach, colour', min: 4, steps: [
      { k: 'say', h: 'The right pedal', p: ['It lets strings ring after you let go of the keys. Heel on the floor, press with the ball of the foot.', 'Change it with every chord: play the new chord, then foot up and straight down. Hands first, foot after.', 'If it sounds muddy, change more often.'] },
      { k: 'say', h: 'Loud, soft, short, long', p: ['p is soft, f is loud. Volume comes from how fast the key goes down, not from pushing.', 'Legato: join the notes. Staccato, a dot over the note: let go at once, like touching something hot.', 'Bring out the top note of a chord by leaning the hand toward it.'] },
      { k: 'play', h: 'Pedal each bar', tip: 'Use the pedal here if you have one. Change just after each new bass note.', music: { bpm: 60, R: 'r:q E4+G4:h./1,3 | r:q D4+G4:h./1,4 | r:q E4+A4:h./1,4 | r:q F4+A4:h./1,3 | E4+G4:w/1,3', L: 'C3:w/1 | G2/3 | A2/2 | F2/5 | C3/1' } },
    ] },
  ] },
  { title: 'Practise like a pro', about: 'Get more out of every minute, and play without a score.', lessons: [
    { id: 'method', title: 'How to learn a piece', goal: 'A routine that works', min: 4, steps: [
      { k: 'say', h: 'Small, slow, right', p: ['Take two to four bars. Hands apart, then together. Slow enough to make no mistakes.', 'Your hands remember what you repeat, mistakes included. Three clean runs in a row, then 5% faster.'] },
      { k: 'say', h: 'Let the app do it', p: ['In a song, pick a part, turn on Loop and Speed up. The tempo rises only when you play it cleanly.', 'Red bars in the overview are your trouble spots. Moves lists the biggest hand shifts. Practise those first, not the start of the piece.'] },
      { k: 'say', h: 'Fifteen minutes', p: ['3 minutes scales or chords. 2 minutes reading something new. 8 minutes on the hard bars of a piece. 2 minutes playing something you enjoy.', 'Every day beats two hours on Sunday. Sleep does part of the work.'] },
      { k: 'quiz', q: 'Bar 12 keeps going wrong. What do you do?', a: ['Start from the top again', 'Loop bars 11 to 13 slowly', 'Play it faster'], ok: 1, why: 'Include the bar before and after, so you practise getting in and out of the problem.' },
    ] },
    { id: 'syncopation', title: 'Off the beat', goal: 'Dotted notes and syncopation', min: 5, steps: [
      { k: 'say', h: 'Between the beats', p: ['A dot adds half the length: a dotted quarter lasts one and a half beats.', 'Syncopation puts notes on the “and”. Tap your foot on the beat and place the note as it comes up.'], music: { R: 'C4:q. D4:e E4:h | C4:e E4:q E4:e G4:h', key: 0 } },
      { k: 'play', h: 'Dotted', tip: 'Count 1 and 2 AND. The short note falls on that last “and”.', timed: true, music: { bpm: 63, R: 'C4:q./1 D4:e/2 E4:h/3 | F4:q./4 E4:e/3 D4:h/2 | E4:q./3 D4:e/2 C4:h/1 | C4:w/1' } },
      { k: 'play', h: 'Syncopated', tip: 'Short, long, short. Feel the long one start between beats.', timed: true, music: { bpm: 60, R: 'C4:e/1 E4:q/3 E4:e/3 G4:h/5 | F4:e/4 E4:q/3 D4:e/2 E4:h/3 | C4:e/1 E4:q/3 E4:e/3 G4:q/5 E4/3 | C4:w/1' } },
    ] },
    { id: 'improvise', title: 'Make something up', goal: 'Five safe notes over four chords', min: 5, steps: [
      { k: 'say', h: 'Notes that cannot clash', p: ['Over chords in {C}, use {C} {D} {E} {G} {A}. This is the major pentatonic scale.', 'Take a short idea of three or four notes. Repeat it. Change the ending. Leave gaps.'], keys: 'C4/R1 D4/R2 E4/R3 G4/R4 A4/R5' },
      { k: 'play', h: 'A sample to steal', tip: 'Then loop the left hand and write your own.', music: { bpm: 72, key: 0, R: 'E4:q G4 A4:h | G4:q E4 D4:h | E4:q G4 A4 C5 | A4 G4 E4:h', L: 'C3+G3:w | G2+D3 | A2+E3 | F2+C3' } },
      { k: 'say', h: 'Carry on', p: ['Open Exercises → Free play. Choose {C} pentatonic to light up the safe keys, start the metronome and record yourself.'] },
    ] },
  ] },
];
export const LESSONS = COURSE.flatMap(u => u.lessons);
export const lessonById = (id: string) => LESSONS.find(l => l.id === id);
export const nextLesson = (done: (id: string) => boolean) => LESSONS.find(l => !done(l.id));
