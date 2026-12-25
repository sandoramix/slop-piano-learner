// Exercises, and how the course, the exercises and the songs belong together.
export interface Drill { id: string; group: string; title: string; about: string; how: string }
export const DRILLS: Drill[] = [
  { id: 'scales', group: 'Hands', title: 'Scales and arpeggios', about: 'Every key, standard fingering', how: 'Watch where the thumb passes under. Start slowly, then switch to In time when no key is wrong.' },
  { id: 'chords', group: 'Hands', title: 'Chords by name', about: 'A name appears, you play it', how: 'Play the notes together or one after the other, in any octave. The chords you miss come back more often.' },
  { id: 'progressions', group: 'Hands', title: 'Chord progressions', about: 'Change chords with the smallest moves', how: 'Each chord is the inversion nearest to the last one, so the hand barely travels.' },
  { id: 'sight', group: 'Reading', title: 'Sight reading', about: 'A new piece every time', how: 'You get one try in time. 85% right moves you up a level, under 50% moves you down.' },
  { id: 'reading', group: 'Reading', title: 'Read single notes', about: 'One note, find it fast', how: 'Any octave counts. The notes you are slow at come back more often.' },
  { id: 'rhythm', group: 'Reading', title: 'Tap the rhythm', about: 'Tap what is written', how: 'Four clicks count you in. Tap with the space bar, a piano key or the button.' },
  { id: 'ear-intervals', group: 'Ear', title: 'Hear intervals', about: 'How far apart are two notes?', how: 'You start with three choices. More appear once you know those.' },
  { id: 'ear-chords', group: 'Ear', title: 'Hear chords', about: 'Major, minor or something else?', how: 'You start with major and minor. More appear once you know those.' },
  { id: 'ear-melody', group: 'Ear', title: 'Play it back', about: 'Repeat a short melody by ear', how: 'The first note is marked. The melody grows as you get better.' },
  { id: 'free', group: 'Your own', title: 'Free play', about: 'Chord names, scale lights, recording', how: 'The app names what you play. Light up a scale, start the metronome, record, and keep what you like in Songs.' },
];
/** One entry per unit of the course: what trains it, and where to use it. */
export const UNIT_LINKS: { drills: string[]; songs: string[] }[] = [
  { drills: ['scales', 'reading'], songs: ['b:Mary Had a Little Lamb', 'b:Au clair de la lune'] },
  { drills: ['reading', 'sight', 'rhythm'], songs: ['b:Ode to Joy', 'b:Frère Jacques'] },
  { drills: ['sight', 'scales'], songs: ['b:Ode to Joy', 'b:Twinkle Twinkle'] },
  { drills: ['scales', 'progressions'], songs: ['b:C major scale', 'b:Happy Birthday'] },
  { drills: ['chords', 'progressions', 'ear-chords'], songs: ['b:Jingle Bells (chorus)', 'b:Amazing Grace'] },
  { drills: ['scales', 'ear-intervals'], songs: ['b:When the Saints Go Marching In', 'b:Minuet in G (first part)'] },
  { drills: ['progressions', 'rhythm'], songs: ['b:Silent Night', 'b:Prelude in C (bars 1–19)', 'b:Für Elise (opening)'] },
  { drills: ['ear-melody', 'rhythm', 'free'], songs: ['b:Canon theme'] },
];
export const drillById = (id: string) => DRILLS.find(d => d.id === id);
export const unitsWith = (kind: 'drills' | 'songs', id: string) => UNIT_LINKS.flatMap((u, i) => (u[kind].includes(id) ? [i] : []));