/** Everything the game plays comes out of here, at this share of full volume. */
const MASTER_VOLUME = 0.16;

/**
 * The game's one loudspeaker, which the sound effects and the music share, so
 * one sound setting covers both.
 *
 * Browsers only let a page make sound after the player has done something, so
 * the audio context is created on the first key press (`unlock`). Until then,
 * and whenever Web Audio is missing, there is nothing to play through.
 */
export class Speaker {
  private isMuted: boolean;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor(muted = false) {
    this.isMuted = muted;
  }

  get muted(): boolean {
    return this.isMuted;
  }

  /** Muting also cuts what is still sounding or due, such as the end of a jingle. */
  set muted(muted: boolean) {
    if (muted && !this.isMuted && this.context && this.master) {
      this.master.disconnect();
      this.master = this.createMaster(this.context);
    }
    this.isMuted = muted;
  }

  /** The audio clock's own context, running, or null. It runs on while muted. */
  get running(): AudioContext | null {
    return this.context?.state === 'running' ? this.context : null;
  }

  /** What to connect a voice to, or null when nothing should be heard. */
  get output(): GainNode | null {
    return this.isMuted || !this.running ? null : this.master;
  }

  /** Creates (or resumes) the audio context. Call from a user gesture. */
  unlock(): void {
    try {
      if (!this.context) {
        const Context =
          window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) {
          return;
        }
        this.context = new Context();
        this.master = this.createMaster(this.context);
      }
      if (this.context.state === 'suspended') {
        void this.context.resume();
      }
    } catch {
      this.context = null;
    }
  }

  /** Two seconds of white noise, for thuds, drums and a rocket's engine. */
  noise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 2);
      this.noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return this.noiseBuffer;
  }

  close(): void {
    void this.context?.close();
    this.context = null;
    this.master = null;
  }

  /** Every sound goes through the master volume, so dropping it silences them all. */
  private createMaster(ctx: AudioContext): GainNode {
    const master = ctx.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(ctx.destination);
    return master;
  }
}
