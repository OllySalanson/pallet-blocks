import { layOut, type DrumName, type Instrument, type PlayedNote, type Tune, type WaveName } from './tunes';
import type { Speaker } from './speaker';

/** The most a host may turn the tunes up: three times the level they are written at, short of clipping. */
export const LOUDEST = 3;

/** Notes are handed to the audio clock this far ahead, so a slow frame never leaves a hole in the tune. */
export const LOOKAHEAD_S = 0.25;

/** Harmonics of a pulse wave that is high for `duty` of its length: the handheld's own two voices. */
const pulse = (duty: number): number[] =>
  Array.from({ length: 24 }, (_, i) => (i === 0 ? 0 : (2 / (i * Math.PI)) * Math.sin(Math.PI * i * duty)));

/** The bass has enough above its lowest note to be heard on a phone's speaker. */
const WAVES: Readonly<Record<WaveName, readonly number[]>> = {
  pulse12: pulse(0.125),
  pulse25: pulse(0.25),
  pulse50: pulse(0.5),
  bass: [0, 0.6, 0.3, 0.2, 0.08, 0.06],
};

const DRUMS: Readonly<
  Record<DrumName, { readonly volume: number; readonly dur: number; readonly hz: number }>
> = {
  k: { volume: 0.3, dur: 0.05, hz: 500 },
  s: { volume: 0.12, dur: 0.07, hz: 5000 },
  h: { volume: 0.06, dur: 0.025, hz: 9000 },
};

const hertz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Plays a tune round and round through the speaker. `update` is called every
 * frame and books the next quarter of a second of notes with the audio clock,
 * so the beat is the clock's and not the frame rate's.
 *
 * Muted, the tune goes on unheard, as it does with a handheld's volume turned
 * down, and comes back in where it has got to.
 */
export class Music {
  private readonly speaker: Speaker;
  private readonly volume: number;
  private readonly waves = new Map<WaveName, PeriodicWave>();

  private tune: Tune | null = null;
  private steps: readonly (readonly PlayedNote[])[] = [];
  /** Played once through and not round again. */
  private once = false;
  private paused = false;
  private inDanger = false;
  /** The next step to book, and when it sounds; null until the clock is known. */
  private step = 0;
  private stepAt: number | null = null;
  /** This tune's own volume, dropped to cut every note already booked. */
  private bus: { readonly gain: GainNode; readonly output: GainNode } | null = null;

  /** `volume` is the host's music setting: 0 is no music, 1 the level the tunes are written at. */
  constructor(speaker: Speaker, volume = 1) {
    this.speaker = speaker;
    this.volume = Math.min(LOUDEST, Math.max(0, volume));
  }

  /** The tune that is on, whether or not it is paused. */
  get playing(): Tune | null {
    return this.tune;
  }

  /** Plays a tune from its beginning, at its own speed: round and round, or `once` through. */
  play(tune: Tune, once = false): void {
    this.stop();
    this.tune = tune;
    this.once = once;
    this.steps = layOut(tune);
  }

  stop(): void {
    this.cut();
    this.tune = null;
    this.paused = false;
    this.inDanger = false;
    this.step = 0;
    this.stepAt = null;
  }

  /** Holds the tune where it is. */
  pause(): void {
    const now = this.speaker.running?.currentTime;
    if (this.paused || !this.tune) {
      return;
    }
    if (this.stepAt !== null && now !== undefined) {
      // Notes booked but not yet heard are played after the pause instead.
      const ahead = Math.max(0, Math.floor((this.stepAt - now) / this.stepSeconds()));
      const length = this.steps.length;
      this.step = (((this.step - ahead) % length) + length) % length;
    }
    this.cut();
    this.stepAt = null;
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  /**
   * The stack is high, or no longer is: the tune starts again from its
   * beginning, faster or back at its own speed.
   */
  setDanger(danger: boolean): void {
    if (!this.tune || danger === this.inDanger) {
      return;
    }
    this.inDanger = danger;
    this.cut();
    this.step = 0;
    this.stepAt = null;
  }

  update(): void {
    const ctx = this.speaker.running;
    if (!ctx || !this.tune || this.paused || this.volume === 0) {
      return;
    }
    const now = ctx.currentTime;
    const out = this.output(ctx);
    // After a stall the tune takes up where it was, rather than rushing to catch up.
    if (this.stepAt === null || (out && this.stepAt < now)) {
      this.stepAt = now + 0.02;
    }
    const seconds = this.stepSeconds();
    // Unheard, it only keeps count, so that it can come back in on the very next note.
    const until = out ? now + LOOKAHEAD_S : now;
    while (this.stepAt < until && this.step < this.steps.length) {
      if (out) {
        for (const note of this.steps[this.step]!) {
          this.book(ctx, out, this.tune, note, this.stepAt, note.steps * seconds);
        }
      }
      this.step += 1;
      if (!this.once) {
        this.step %= this.steps.length;
      }
      this.stepAt += seconds;
    }
  }

  private stepSeconds(): number {
    return (this.tune?.stepMs ?? 0) / 1000 / (this.inDanger ? (this.tune?.dangerRate ?? 1) : 1);
  }

  private cut(): void {
    this.bus?.gain.disconnect();
    this.bus = null;
  }

  /** Muting drops the speaker's output, and the tune's bus with it. */
  private output(ctx: AudioContext): GainNode | null {
    const output = this.speaker.output;
    if (!output) {
      this.bus = null;
      return null;
    }
    if (this.bus?.output !== output) {
      const gain = ctx.createGain();
      gain.gain.value = this.volume;
      gain.connect(output);
      this.bus = { gain, output };
    }
    return this.bus.gain;
  }

  private book(
    ctx: AudioContext,
    out: AudioNode,
    tune: Tune,
    note: PlayedNote,
    at: number,
    held: number,
  ): void {
    if (typeof note.sound !== 'number') {
      this.drum(ctx, out, note.sound, at);
    } else if (note.voice !== 'drums') {
      this.tone(ctx, out, tune.instruments[note.voice], note.sound, at, held);
    }
  }

  private tone(
    ctx: AudioContext,
    out: AudioNode,
    voice: Instrument,
    midi: number,
    at: number,
    held: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const end = at + held * voice.gate;
    osc.setPeriodicWave(this.wave(ctx, voice.wave));
    osc.frequency.setValueAtTime(hertz(midi), at);
    const decayEnd = Math.min(at + 0.003 + voice.decay, end);
    // A note cut short is only part of the way down when it ends.
    const reached =
      voice.volume * (1 - (1 - voice.sustain) * Math.min(1, (decayEnd - at) / (0.003 + voice.decay)));
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(voice.volume, at + 0.003);
    gain.gain.linearRampToValueAtTime(reached, decayEnd);
    gain.gain.setValueAtTime(reached, end);
    gain.gain.linearRampToValueAtTime(0, end + 0.008);
    osc.connect(gain);
    gain.connect(out);
    osc.start(at);
    osc.stop(end + 0.02);
  }

  private drum(ctx: AudioContext, out: AudioNode, name: DrumName, at: number): void {
    const { volume, dur, hz } = DRUMS[name];
    const source = ctx.createBufferSource();
    source.buffer = this.speaker.noise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = name === 'k' ? 'lowpass' : 'highpass';
    filter.frequency.setValueAtTime(hz, at);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start(at);
    source.stop(at + dur + 0.01);
  }

  private wave(ctx: AudioContext, name: WaveName): PeriodicWave {
    let wave = this.waves.get(name);
    if (!wave) {
      const imag = Float32Array.from(WAVES[name]);
      wave = ctx.createPeriodicWave(new Float32Array(imag.length), imag);
      this.waves.set(name, wave);
    }
    return wave;
  }
}
