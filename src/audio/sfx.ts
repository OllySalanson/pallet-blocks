import type { Speaker } from './speaker';

/**
 * Sound effects, synthesised in the browser with Web Audio: square and
 * triangle voices and a little noise, the palette of a handheld's sound chip.
 * There are no audio files. While the speaker is locked, muted or missing,
 * every call is a silent no-op.
 */

export type SoundName =
  | 'move'
  | 'rotate'
  | 'softDrop'
  | 'hardDrop'
  | 'lock'
  | 'hold'
  | 'holdRefused'
  | 'clear1'
  | 'clear2'
  | 'clear3'
  | 'clear4'
  | 'comeDown'
  | 'smoke'
  | 'engine'
  | 'spin'
  | 'allClear'
  | 'levelUp'
  | 'gameOver'
  | 'pushedUp'
  | 'roundWon'
  | 'roundLost'
  | 'menuMove'
  | 'menuSelect'
  | 'pause'
  | 'ready'
  | 'go'
  | 'type';

interface Note {
  /** Seconds after the sound starts. */
  readonly at: number;
  readonly freq: number;
  readonly dur: number;
  readonly type?: OscillatorType;
  readonly vol?: number;
  /** Slide to this frequency over the note. */
  readonly to?: number;
}

/** Equal-tempered pitch of a MIDI note number. */
const midi = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

const arpeggio = (
  notes: readonly number[],
  step: number,
  dur: number,
  type: OscillatorType = 'square',
  vol = 0.5,
) => notes.map((note, i): Note => ({ at: i * step, freq: midi(note), dur, type, vol }));

/** One picture in every four of 1989's sixty a second: the beat its four rows flashed to. */
export const FOUR_ROWS_BEAT_S = 4 / 60;

interface Sound {
  readonly notes: readonly Note[];
  /** How many seconds of hiss go with it, dying away. */
  readonly noise?: number;
  /** Hiss that swells to the middle instead, below this pitch: a roar. */
  readonly roarBelow?: number;
}

const SOUNDS: Readonly<Record<SoundName, Sound>> = {
  move: { notes: [{ at: 0, freq: 1320, dur: 0.018, vol: 0.18 }] },
  rotate: { notes: [{ at: 0, freq: 740, to: 1180, dur: 0.045, vol: 0.22 }] },
  softDrop: { notes: [{ at: 0, freq: 300, dur: 0.012, type: 'triangle', vol: 0.25 }] },
  hardDrop: {
    notes: [{ at: 0, freq: 220, to: 70, dur: 0.11, type: 'square', vol: 0.4 }],
    noise: 0.06,
  },
  lock: { notes: [{ at: 0, freq: 196, dur: 0.05, type: 'triangle', vol: 0.55 }] },
  hold: { notes: arpeggio([76, 83], 0.045, 0.05, 'square', 0.25) },
  // A low double knock: the hold is used up until the next piece.
  holdRefused: { notes: arpeggio([43, 43], 0.06, 0.035, 'square', 0.22) },
  clear1: { notes: arpeggio([72, 79], 0.06, 0.08) },
  clear2: { notes: arpeggio([72, 76, 79], 0.055, 0.08) },
  clear3: { notes: arpeggio([72, 76, 79, 84], 0.05, 0.08) },
  // Like nothing else, as in 1989, in two parts: a leap over and over while the
  // screen flashes and the rows go, then a call that rings on into the next piece.
  clear4: {
    notes: [
      ...[0, 1, 2, 3, 4].flatMap((i): Note[] => [
        { at: i * FOUR_ROWS_BEAT_S, freq: midi(67), dur: 0.034, vol: 0.45 },
        { at: (i + 0.5) * FOUR_ROWS_BEAT_S, freq: midi(86), dur: 0.034, vol: 0.45 },
        { at: i * FOUR_ROWS_BEAT_S, freq: midi(43), dur: 0.05, type: 'triangle', vol: 0.6 },
      ]),
      { at: 0.37, freq: midi(79), dur: 0.07, vol: 0.45 },
      { at: 0.44, freq: midi(83), dur: 0.07, vol: 0.45 },
      { at: 0.51, freq: midi(91), dur: 0.42, vol: 0.45 },
      { at: 0.37, freq: midi(55), dur: 0.14, type: 'triangle', vol: 0.6 },
      { at: 0.51, freq: midi(47), dur: 0.42, type: 'triangle', vol: 0.6 },
    ],
  },
  // The rows above landing where the full ones were: a thud.
  comeDown: { notes: [{ at: 0, freq: 150, to: 45, dur: 0.12, type: 'triangle', vol: 0.9 }], noise: 0.07 },
  // A rocket on its pad: the hiss of its smoke, and then its engine.
  smoke: { notes: [], noise: 1.9, roarBelow: 2600 },
  engine: {
    notes: [{ at: 0, freq: 38, to: 62, dur: 4.6, type: 'triangle', vol: 0.5 }],
    noise: 5,
    roarBelow: 420,
  },
  spin: { notes: [{ at: 0, freq: 600, to: 2400, dur: 0.16, vol: 0.25 }] },
  allClear: { notes: arpeggio([84, 88, 91, 96, 91, 96], 0.07, 0.1) },
  // A quick climb to a held top note over a low one: unmistakably not a line clear.
  levelUp: {
    notes: [
      ...arpeggio([67, 72, 76, 79], 0.06, 0.07, 'square', 0.4),
      { at: 0.24, freq: midi(84), dur: 0.32, vol: 0.45 },
      { at: 0.24, freq: midi(60), dur: 0.32, type: 'triangle', vol: 0.6 },
    ],
  },
  gameOver: {
    notes: [
      ...arpeggio([72, 67, 64, 60, 55], 0.16, 0.18, 'square', 0.4),
      { at: 0.8, freq: midi(48), dur: 0.5, type: 'triangle', vol: 0.6 },
    ],
  },
  // Something heavy shoved in from below.
  pushedUp: { notes: [{ at: 0, freq: 70, to: 150, dur: 0.16, type: 'triangle', vol: 0.75 }], noise: 0.09 },
  roundWon: { notes: arpeggio([67, 72, 76, 79, 76, 79, 84], 0.09, 0.1, 'square', 0.4) },
  roundLost: { notes: arpeggio([64, 63, 62, 61, 60], 0.14, 0.13, 'square', 0.35) },
  menuMove: { notes: [{ at: 0, freq: 990, dur: 0.03, vol: 0.2 }] },
  menuSelect: { notes: arpeggio([79, 84], 0.05, 0.07, 'square', 0.3) },
  pause: { notes: arpeggio([79, 72], 0.06, 0.07, 'square', 0.3) },
  ready: { notes: [{ at: 0, freq: midi(72), dur: 0.1, vol: 0.35 }] },
  go: { notes: [{ at: 0, freq: midi(84), dur: 0.18, vol: 0.35 }] },
  type: { notes: [{ at: 0, freq: 1500, dur: 0.02, vol: 0.15 }] },
};

export class Sfx {
  private readonly speaker: Speaker;
  /** The roars still sounding. */
  private roars: GainNode[] = [];

  constructor(speaker: Speaker) {
    this.speaker = speaker;
  }

  /** Plays a sound now, or `delaySeconds` from now. */
  play(name: SoundName, delaySeconds = 0): void {
    const ctx = this.speaker.running;
    const out = this.speaker.output;
    if (!ctx || !out) {
      return;
    }
    const sound = SOUNDS[name];
    const start = ctx.currentTime + 0.005 + delaySeconds;
    for (const note of sound.notes) {
      this.tone(ctx, out, start, note);
    }
    if (sound.noise) {
      this.noise(ctx, out, start, sound.noise, sound.roarBelow);
    }
  }

  /** Cuts a roar short: nobody is watching the rocket any more. */
  endRoar(): void {
    for (const roar of this.roars) {
      roar.disconnect();
    }
    this.roars = [];
  }

  private tone(ctx: AudioContext, out: AudioNode, start: number, note: Note): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = start + note.at;
    const t1 = t0 + note.dur;
    osc.type = note.type ?? 'square';
    osc.frequency.setValueAtTime(note.freq, t0);
    if (note.to) {
      osc.frequency.exponentialRampToValueAtTime(note.to, t1);
    }
    const vol = note.vol ?? 0.5;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
    gain.gain.setValueAtTime(vol, Math.max(t0 + 0.004, t1 - 0.02));
    gain.gain.linearRampToValueAtTime(0, t1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t1 + 0.01);
  }

  private noise(ctx: AudioContext, out: AudioNode, start: number, dur: number, roarBelow?: number): void {
    const source = ctx.createBufferSource();
    source.buffer = this.speaker.noise(ctx);
    const gain = ctx.createGain();
    if (roarBelow === undefined) {
      gain.gain.setValueAtTime(0.35, start);
      source.connect(gain);
    } else {
      // Longer than the hiss there is, so it goes round.
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(roarBelow, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.5, start + dur * 0.3);
      gain.gain.setValueAtTime(0.5, start + dur * 0.5);
      source.connect(filter);
      filter.connect(gain);
      this.roars.push(gain);
    }
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    gain.connect(out);
    source.start(start);
    source.stop(start + dur + 0.01);
  }
}
