/**
 * The tunes that play while you play. The old handheld games set pieces that
 * everybody half knows and nobody owns, and so does this one: each is worked
 * from its composer's own score and set here for a handheld's four voices (two
 * pulse waves, a bass and a noise drum).
 *
 * - A-TYPE: Tchaikovsky, Dance of the Sugar Plum Fairy (The Nutcracker, 1892).
 *   The first tune of the 1989 living-room game.
 * - B-TYPE: Tchaikovsky, Trepak (The Nutcracker, 1892). In the American home
 *   computer version of 1988, and the winning tune of the 1989 handheld.
 * - C-TYPE: Bach, the Menuet of the French Suite No. 3 (BWV 814, about 1722).
 *   The third tune of the 1989 handheld.
 * - When a rocket goes up: Bizet, the Toreador Song (Carmen, 1875). In the
 *   endings of the 1989 living-room game.
 *
 * A voice is written as notes and rests with bars between them: `f#5:2` is F
 * sharp in octave 5 for two steps, `-` is a rest, and a length of one step is
 * left off. Drums are `k` (kick), `s` (snare) and `h` (hat).
 */

export type VoiceName = 'lead' | 'harmony' | 'bass' | 'drums';
export type DrumName = 'k' | 's' | 'h';
export type WaveName = 'pulse12' | 'pulse25' | 'pulse50' | 'bass';

/** How a pitched voice sounds. */
export interface Instrument {
  readonly wave: WaveName;
  readonly volume: number;
  /** What a note dies away to, as a share of its volume, and how many seconds that takes. */
  readonly sustain: number;
  readonly decay: number;
  /** How much of its length a note sounds for: less than 1 leaves a gap before the next. */
  readonly gate: number;
}

export interface Tune {
  /** Steps in a bar. */
  readonly barSteps: number;
  readonly stepMs: number;
  /** How many times as fast it plays once the stack is high. */
  readonly dangerRate: number;
  readonly instruments: Readonly<Record<Exclude<VoiceName, 'drums'>, Instrument>>;
  readonly voices: Readonly<Record<VoiceName, string>>;
}

export const MUSIC_TYPES = ['A-TYPE', 'B-TYPE', 'C-TYPE', 'OFF'] as const;
export type MusicType = (typeof MUSIC_TYPES)[number];

const bars = (...parts: readonly string[]): string => parts.join(' | ');
const times = (count: number, bar: string): string => Array.from({ length: count }, () => bar).join(' | ');

// --- A-TYPE: Dance of the Sugar Plum Fairy ----------------------------------------
// 2/4 in E minor, a step to a thirty-second note. Four bars of plucked strings,
// then the celesta's sixteen, with the bass clarinet's runs under it.

const PLUM: Tune = {
  barSteps: 16,
  stepMs: 100,
  dangerRate: 2,
  instruments: {
    lead: { wave: 'pulse50', volume: 0.32, sustain: 0.1, decay: 0.34, gate: 0.95 },
    harmony: { wave: 'pulse25', volume: 0.13, sustain: 0, decay: 0.2, gate: 0.6 },
    bass: { wave: 'bass', volume: 0.3, sustain: 0.2, decay: 0.3, gate: 0.8 },
  },
  voices: {
    lead: bars(
      times(4, '-:16'),
      '-:4 g5:2 e5:2 g5:4 f#5:4',
      'd#5:4 e5:4 d5:2 d5:2 d5:4',
      'c#5:2 c#5:2 c#5:4 c5:2 c5:2 c5:4',
      'b4:2 e5:2 c5:2 e5:2 b4:4 -:4',
      '-:4 g4:2 e4:2 g4:4 f#4:4',
      'c5:4 b4:4 g5:2 g5:2 g5:4',
      'f#5:2 f#5:2 f#5:4 e5:2 e5:2 e5:4',
      'd#5:2 f#5:2 e5:2 f#5:2 d#5:4 -:4',
      '-:4 g5:2 e5:2 g5:4 f#5:4',
      'd#5:4 e5:4 d5:2 d5:2 d5:4',
      'c#5:2 c#5:2 c#5:4 c5:2 c5:2 c5:4',
      'b4:2 e5:2 c5:2 e5:2 b4:4 -:4',
      '-:4 e5:2 c#5:2 e5:4 d#5:4',
      '-:4 d5:2 b4:2 d5:4 c#5:4',
      '-:4 c5:2 a4:2 c5:4 b4:4',
      '-:4 b4 d#5 f#5 b5 e5:4 -:4',
    ),
    harmony: bars(
      times(2, bars('-:4 e4:4 -:4 f#4:4', '-:4 g4:4 -:4 d#4:4')),
      '-:4 b3:4 -:4 c4:4',
      '-:4 c#4:4 -:4 d4:4',
      '-:4 e4:4 -:4 f#4:4',
      'g4:4 a4:4 g4:4 -:4',
      '-:4 e4:4 -:4 d#4:4',
      '-:4 e4:4 -:4 a#4:4',
      '-:4 d5:4 -:4 c#5:4',
      'b4:4 a#4:4 b4:4 -:4',
      '-:4 b3:4 -:4 c4:4',
      '-:4 c#4:4 -:4 d4:4',
      '-:4 e4:4 -:4 f#4:4',
      'g4:4 a4:4 g4:4 -:4',
      '-:4 a#3:4 a#3:4 a3:4',
      '-:4 g#3:4 g#3:4 g3:4',
      '-:4 f#3:4 f#3:4 f3:4',
      'e3:4 a3:4 g3:4 -:4',
    ),
    bass: bars(
      times(6, 'e3:4 -:4 e3:4 -:4'),
      'e3:4 -:4 e3:4 -:4',
      'e3:4 e3:4 e3:4 e3 d3 c3 b2',
      'a#2:4 -:4 a2:4 -:4',
      'g3:4 -:4 f#3:4 -:4',
      'f#3:4 -:4 f#3:4 -:4',
      'b3:4 c4:4 b3:4 b3 a3 g3 f#3',
      times(3, 'e3:4 -:4 e3:4 -:4'),
      'e3:4 e3:4 e3:4 g3 f#3 e3 d3',
      'c#3:4 -:8 f#3 e3 d#3 c#3',
      'b2:4 -:8 e3 d3 c#3 b2',
      'a2:4 -:8 d3 c3 b2 a2',
      'g2:4 b2:4 e3:4 e3:4',
    ),
    drums: bars(times(4, '-:16'), times(15, '-:4 h:4 -:4 h:4'), '-:4 h:4 s:4 -:4'),
  },
};

// --- B-TYPE: Trepak ---------------------------------------------------------------
// 2/4 in G, a step to a sixteenth note. The theme twice, the basses' tune in D
// twice, the theme twice again and the gallop to the end.

const trepakTheme = {
  lead: 'g5:2 g5 f#5 g5:2 g5:2 | e5:2 d5:2 c5:2 e5:2 | d5:2 d5 c#5 d5:2 d5:2 | b4:2 a4:2 g4:2 b4:2 | a4:2 a4 d5 g4:2 g4 d5 | f#4:2 f#4 d5 a4:2 a4 d5',
  harmony: 'b4:2 -:6 | c5:2 b4:2 a4:2 c5:2 | b4:2 -:6 | c#4:2 c4:2 b3:2 g3:2 | f#4:4 e4:4 | d4:4 f#4:4',
  bass: 'g3:2 -:6 | -:8 | g3:2 -:6 | e3:2 f#3:2 g3:2 g2:2 | -:2 g2:2 -:2 g2:2 | -:2 g2:2 -:2 g2:2',
};

const trepakBasses = {
  lead: 'd5:2 d5 c#5 d5:2 c5:2 | b4:4 e4:4 | a4:2 a4 g#4 a4:2 g4:2 | f#4:4 b3:4 | e4:3 d4 f#4:3 e4 | g4:3 f#4 g#4:3 e4',
  harmony: bars(
    'd4:2 d4:2 d4:2 d4:2',
    times(2, 'e4:2 e4:2 e4:2 e4:2'),
    'f#4:2 f#4:2 f#4:2 f#4:2',
    'g4:2 g4:2 f#4:2 f#4:2',
    'e4:2 e4:2 d4:2 d4:2',
  ),
  bass: 'd3:2 d3 c#3 d3:2 c3:2 | b2:4 e3:4 | a2:2 a2 g#2 a2:2 g2:2 | f#3:4 b2:4 | e3:3 d3 f#3:3 e3 | g3:3 f#3 g#3:3 e3',
};

const TREPAK: Tune = {
  barSteps: 8,
  stepMs: 94,
  dangerRate: 1.5,
  instruments: {
    lead: { wave: 'pulse25', volume: 0.28, sustain: 0.55, decay: 0.12, gate: 0.8 },
    harmony: { wave: 'pulse12', volume: 0.15, sustain: 0.5, decay: 0.12, gate: 0.7 },
    bass: { wave: 'bass', volume: 0.28, sustain: 0.6, decay: 0.12, gate: 0.75 },
  },
  voices: {
    lead: bars(
      trepakTheme.lead,
      'b4:2 b4 d5 g4:2 g4 d5 | a4:2 g4:2 a4 d5 e5 f#5',
      trepakTheme.lead,
      'b4:2 b4 d5 a4:2 a4 d5 | g4:2 e4:2 g4:2 -:2',
      trepakBasses.lead,
      'c#5:2 c#5:2 b4:2 b4:2 | a4:2 a4:2 c#5:2 c#5:2',
      trepakBasses.lead,
      'a4:3 g4 b4:3 a4 | c#5:3 b4 d5 d5 e5 f#5',
      trepakTheme.lead,
      'b4:2 b4 d5 g4:2 g4 d5 | a4:2 g4:2 a4 d5 e5 f#5',
      trepakTheme.lead,
      'b4:2 b4 d5 a4:2 a4 d5 | g4:2 g4 d5 b4:2 b4 d5',
      'a4:2 a4 d5 g4:2 g4 d5 | f#4:2 f#4 d5 a4:2 a4 d5 | b4:2 b4 d5 a4:2 a4 d5 | g4:2 g4 d5 b4:2 b4 d5',
      times(2, 'a4:2 a4 d5 c5:2 c5 d5 | b4:2 b4 d5 g4:2 g4 d5'),
      times(3, 'a4:2 a4 d5 g4:2 g4 d5'),
      'a4:2 d5:2 g5:2 -:2',
    ),
    harmony: bars(
      trepakTheme.harmony,
      'g4:4 e4:4 | f#4:2 e4:2 f#4:4',
      trepakTheme.harmony,
      'g4:4 f#4:4 | b3:2 c4:2 b3:2 -:2',
      trepakBasses.harmony,
      'a4:2 a4:2 g4:2 g4:2 | f#4:2 f#4:2 a4:2 a4:2',
      trepakBasses.harmony,
      'c#4:2 c#4:2 d4:2 d4:2 | e4:2 e4:2 f#4:4',
      trepakTheme.harmony,
      'g4:4 e4:4 | f#4:2 e4:2 f#4:4',
      trepakTheme.harmony,
      'g4:4 f#4:4 | e4:4 g4:4',
      'f#4:4 e4:4 | d4:4 f#4:4 | g4:4 f#4:4 | e4:4 g4:4',
      times(2, 'f#4:4 a4:4 | g4:4 e4:4'),
      times(3, 'f#4:4 e4:4'),
      'f#4:2 f#4:2 b4:2 -:2',
    ),
    bass: bars(
      trepakTheme.bass,
      '-:2 g2:2 -:2 g2:2 | -:2 g2:2 d3:4',
      trepakTheme.bass,
      '-:2 g2:2 -:2 g2:2 | -:2 c3:2 g2:2 -:2',
      trepakBasses.bass,
      'a3:2 e3:2 c#3:2 c#3:2 | d3:2 d3:2 e3:2 e3:2',
      trepakBasses.bass,
      'a3:3 g3 b3:3 a3 | c#4:3 b3 d4:4',
      trepakTheme.bass,
      '-:2 g2:2 -:2 g2:2 | -:2 g2:2 d3:4',
      trepakTheme.bass,
      times(13, '-:2 g2:2 -:2 g2:2'),
      '-:2 g2:2 g2:2 -:2',
    ),
    drums: bars(
      times(2, bars(times(7, 'k:4 s:4'), 'k:2 s:2 s:4')),
      times(15, 'k:2 h:2 s:2 h:2'),
      'k:2 s:2 s s s:2',
      times(2, bars(times(7, 'k:4 s:4'), 'k:2 s:2 s:4')),
      times(11, 'k:2 h h s:2 h h'),
      'k:2 s:2 s:2 -:2',
    ),
  },
};

// --- C-TYPE: Menuet, French Suite No. 3 -------------------------------------------
// 3/4 in B minor, a step to a sixteenth note. Bach wrote two voices and they
// are both here whole; the third only marks the beats they leave open.

/** Bars 1 to 5, which come again as 9 to 13; the bass has them all but its first. */
const menuetRise = {
  lead: 'd5:2 f#5:2 b5:2 f#5:2 c#5:2 f#5:2 | d5:2 f#5:2 b4:2 f#5:2 a#4:2 f#5:2 | b4:2 f#5:2 b5:2 f#5:2 c#5:2 f#5:2 | d5:2 f#5:2 b4:2 f#5:2 a#4:2 f#5:2 | d5:2 f#5:2 d5:2 b4:2 g5:2 e5:2',
  bass: 'b3:4 d4:4 f#4:4 | d4:4 b3:4 a#3:4 | b3:4 d3:4 f#3:4 | b2:4 b3:4 e3:4',
};

const MENUET: Tune = {
  barSteps: 12,
  stepMs: 104,
  dangerRate: 1.5,
  instruments: {
    lead: { wave: 'pulse25', volume: 0.28, sustain: 0.45, decay: 0.2, gate: 0.92 },
    harmony: { wave: 'pulse12', volume: 0.1, sustain: 0.3, decay: 0.15, gate: 0.5 },
    bass: { wave: 'bass', volume: 0.22, sustain: 0.6, decay: 0.25, gate: 0.9 },
  },
  voices: {
    lead: bars(
      menuetRise.lead,
      'c#5:2 e5:2 c#5:2 a4:2 f#5:2 d5:2 | b4:2 f#5:2 e5:2 d5:2 c#5:2 b4:2 | a#4:2 f#4:2 a#4:2 c#5:2 f#5:2 e5:2',
      menuetRise.lead,
      'c#5:2 e5:2 c#5:2 a4:2 a5:2 e5:2 | f#5:2 a5:2 f#5:2 d5:2 a4:2 c#5:2 | d5:12',
      'a5:2 g5:2 f#5:2 e5:2 d5:2 c#5:2 | d5:2 e5:2 f#5:2 d5:2 e5:2 g5:2 | f#5:2 g5:2 a5:4 c#5:4 | d5:4 f#5:4 e5:4',
      'f#5:4 b5:4 g#5:4 | b4:2 c#5:2 d5:4 c#5:4 | b4:2 a4:2 g#4:2 f#4:2 g#4:2 f4:2 | f#4:12',
      'a4:6 b4 c5 b4:4 | a4:2 g4:2 a4:2 f#4:2 g4:2 e4:2 | b4:6 c#5 d5 c#5:4 | b4:2 a#4:2 b4:2 g#4:2 a#4:2 f#4:2',
      'e5:2 c#5:2 f#4:2 c#5:2 e5:2 f#5:2 | g5:2 c#5:2 f#5:2 c#5:2 e5:2 c#5:2 | d5:2 b4:2 f#4:2 b4:2 d5:2 b4:2 | f#5:2 b4:2 e5:2 b4:2 d5:2 b4:2',
      'c#5:2 b4:2 d5:2 b4:2 e5:2 b4:2 | f#5:2 b4:2 g5:2 b4:2 e5:2 b4:2 | f#5:4 e5:2 d5:2 c#5:2 d5:2 | b4:12',
    ),
    harmony: bars(
      times(15, '-:12'),
      '-:4 f#4:4 a4:4',
      times(7, '-:12'),
      '-:4 a4:4 c#5:4',
      times(11, '-:12'),
      '-:4 d4:4 f#4:4',
    ),
    bass: bars(
      'b3:4 b2:4 a#3:4',
      menuetRise.bass,
      'a2:4 a3:4 d3:4 | g2:4 g3:4 e3:4 | f#3:2 g3:2 f#3:2 e3:2 d3:2 c#3:2',
      'b2:4 b3:4 a#3:4',
      menuetRise.bass,
      'a2:4 a3:4 c#3:4 | d3:4 f#3:4 a3:4 | d3:4 a2:4 d2:4',
      'f#3:2 a3:2 d4:2 a3:2 c#4:2 a3:2 | f#3:2 a3:2 d3:2 a3:2 c#3:2 a3:2 | d3:2 a3:2 d4:2 a3:2 c#4:2 a3:2 | f#3:2 a3:2 d3:2 a3:2 c#3:2 a3:2',
      'd3:2 f#3:2 d3:2 b2:2 b3:2 g#3:2 | f3:2 g#3:2 f3:2 c#3:2 g#3:2 f3:2 | f#3:4 c#4:4 c#3:4 | f#3:2 a3:2 c#4:2 a3:2 e3:2 a3:2',
      'd#3:2 f#3:2 b2:2 f#3:2 d#3:2 f#3:2 | e3:4 b2:4 e2:4 | f3:2 g#3:2 c#3:2 g#3:2 f3:2 g#3:2 | f#3:4 c#3:4 f#2:4',
      'a#2:4 c#3:4 f#3:4 | a#3:4 f#3:4 a#3:4 | b2:4 d3:4 f#3:4 | b3:4 c#4:4 d4:4',
      'e4:4 f#4:4 g4:4 | d4:4 e4:4 c#4:4 | d4:4 e4:4 f#4:4 | b3:4 f#3:4 b2:4',
    ),
    drums: times(36, 'k:4 h:4 h:4'),
  },
};

// --- The rocket's: the Toreador Song ----------------------------------------------
// 2/4 in F, twelve steps to a crotchet so that its triplets are whole. The song
// as the prelude first has it, quietly, over the basses' march; its last bar
// leads back to its first.

const TOREADOR: Tune = {
  barSteps: 24,
  stepMs: 43,
  dangerRate: 1,
  instruments: {
    lead: { wave: 'pulse25', volume: 0.3, sustain: 0.6, decay: 0.2, gate: 0.9 },
    harmony: { wave: 'pulse12', volume: 0.13, sustain: 0.3, decay: 0.12, gate: 0.7 },
    bass: { wave: 'bass', volume: 0.3, sustain: 0.5, decay: 0.15, gate: 0.8 },
  },
  voices: {
    lead: bars(
      'c5:12 d5:9 c5:3 | a4:12 a4:12 | a4:9 g4:3 a4:9 a#4:3 | a4:18 -:6',
      'a#4:12 g4:9 c5:3 | a4:18 -:6 | f4:12 d4:9 g4:3 | c4:18 -:6',
      'g4:24 | g4:6 d5:6 c5:6 a#4:6 | a4:6 g4:6 a4:6 a#4:6 | a4:18 -:6',
      'e4:12 a4:12 | a4:12 g#4:9 b4:3 | e5:24 | e5:24',
      'e5:6 d5:2 e5:2 d5:2 c5:6 d5:6 | g4:6 a4:6 a#4:12 | a#4:6 a4:2 a#4:2 a4:2 f4:6 d5:6 | c5:18 -:6',
    ),
    harmony: bars(
      times(4, 'a3:6 -:6 c4:6 -:6'),
      'd4:6 -:6 a#3:6 -:6 | c4:6 -:6 c4:6 -:6 | c4:6 -:6 b3:6 -:6 | g3:6 -:6 g3:6 -:6',
      'd4:6 -:6 a#3:6 -:6 | d4:6 -:6 d4:6 -:6 | d4:6 -:6 a3:6 -:6 | a3:6 -:6 a3:6 -:6',
      'c4:6 -:6 a3:6 -:6 | d4:6 -:6 b3:6 -:6 | c#4:6 -:6 c#4:6 -:6 | a3:6 -:6 a3:6 -:6',
      'd4:6 -:6 d4:6 -:6 | d4:6 -:6 d4:6 -:6 | -:24 | -:6 a3:2 a#3:2 a3:2 f3:6 a#3:6',
    ),
    bass: bars(
      times(4, 'f3:6 -:6 c3:6 -:6'),
      'g3:6 -:6 c3:6 -:6 | f3:6 -:6 e3:6 -:6 | d3:6 -:6 g2:6 -:6 | c3:6 -:6 c3:6 -:6',
      'a#2:6 -:6 d3:6 -:6 | a#2:6 -:6 g2:6 -:6 | f3:6 -:6 d3:6 -:6 | f3:6 -:6 d3:6 -:6',
      'e3:6 -:6 c3:6 -:6 | b2:6 -:6 e3:6 -:6 | a2:6 -:6 e3:6 -:6 | c#3:6 -:6 a2:6 -:6',
      'a#2:6 -:6 d3:6 -:6 | a#2:6 -:6 g2:6 -:6 | c3:6 -:18 | c3:6 -:18',
    ),
    drums: bars(times(18, 'k:6 h:6 s:6 h:6'), 'k:12 -:12', 'k:12 s:6 s:6'),
  },
};

export const TUNES: Readonly<Record<Exclude<MusicType, 'OFF'>, Tune>> = {
  'A-TYPE': PLUM,
  'B-TYPE': TREPAK,
  'C-TYPE': MENUET,
};

/** What plays, once through, when a game of 25 rows is won: the 1989 handheld's own choice. */
export const WINNING_TUNE = TREPAK;

/** What plays as a rocket goes up: Bizet, the Toreador Song (Carmen, 1875), as in the 1989 living-room game's endings. */
export const ROCKET_TUNE = TOREADOR;

/** One note or drum, as it is played. */
export interface PlayedNote {
  readonly voice: VoiceName;
  /** A MIDI note number, or which drum. */
  readonly sound: number | DrumName;
  /** How long it is held, in steps. */
  readonly steps: number;
}

const SEMITONES: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** One written note, drum or rest (`null`), and its length in steps. */
export function readNote(token: string): { sound: number | DrumName | null; steps: number } {
  const match = /^(?:([a-g])(#?)(\d)|([ksh-]))(?::(\d+))?$/.exec(token);
  if (!match) {
    throw new Error(`not a note: ${token}`);
  }
  const [, letter, sharp, octave, mark, length] = match;
  const steps = length === undefined ? 1 : Number(length);
  if (letter !== undefined) {
    return { sound: 12 * (Number(octave) + 1) + SEMITONES[letter]! + (sharp ? 1 : 0), steps };
  }
  return { sound: mark === '-' ? null : (mark as DrumName), steps };
}

/** A tune laid out for playing: what starts on each step, from the first bar to the last. */
export function layOut(tune: Tune): readonly (readonly PlayedNote[])[] {
  const steps: PlayedNote[][] = [];
  for (const voice of ['lead', 'harmony', 'bass', 'drums'] as const) {
    let at = 0;
    for (const token of tune.voices[voice].split(/[\s|]+/).filter(Boolean)) {
      const note = readNote(token);
      while (steps.length < at + note.steps) {
        steps.push([]);
      }
      if (note.sound !== null) {
        steps[at]!.push({ voice, sound: note.sound, steps: note.steps });
      }
      at += note.steps;
    }
  }
  return steps;
}
