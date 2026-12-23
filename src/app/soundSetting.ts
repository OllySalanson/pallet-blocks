import type { Speaker } from '../audio/speaker';

/** Where the setting is kept between visits: the browser's own storage, or a test's. */
export interface FlagStore {
  read(): boolean;
  write(on: boolean): void;
}

/** What a host with a sound setting of its own hands the game. */
export interface HostSound {
  /** The host's setting. Given at all, it rules: this game's own is neither read nor written. */
  readonly muted?: boolean;
  /** Told whenever the player turns the sound off or on in the game. */
  readonly onMutedChange?: (muted: boolean) => void;
}

/**
 * Whether the sound is off, music and all. On its own page the game keeps the
 * player's choice for next time. A host with a sound setting has the two of them
 * be one: the game opens as the host is set, and tells it of every change the
 * player makes.
 */
export class SoundSetting {
  private readonly speaker: Pick<Speaker, 'muted'>;
  private readonly host: HostSound;
  private readonly store: FlagStore;

  constructor(speaker: Pick<Speaker, 'muted'>, host: HostSound, store: FlagStore) {
    this.speaker = speaker;
    this.host = host;
    this.store = store;
    speaker.muted = host.muted ?? store.read();
  }

  get muted(): boolean {
    return this.speaker.muted;
  }

  /** The player's doing: M, or SOUND on the title. */
  toggle(): void {
    const muted = !this.speaker.muted;
    this.speaker.muted = muted;
    if (this.host.muted === undefined) {
      this.store.write(muted);
    }
    this.host.onMutedChange?.(muted);
  }

  /** The host's doing, which it does not need to be told of. */
  set(muted: boolean): void {
    if (muted !== this.speaker.muted) {
      this.speaker.muted = muted;
    }
  }
}
