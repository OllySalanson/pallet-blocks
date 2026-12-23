import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audible, FakeContext } from './fakeAudio';
import { FOUR_ROWS_BEAT_S, Sfx, type SoundName } from './sfx';
import { Speaker } from './speaker';

describe('sound', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { AudioContext: FakeContext });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muting cuts a jingle that is still playing', () => {
    const speaker = new Speaker();
    const sfx = new Sfx(speaker);
    speaker.unlock();
    const ctx = FakeContext.last!;
    sfx.play('gameOver');
    sfx.play('hardDrop');
    expect(audible(ctx).length).toBeGreaterThan(0);

    speaker.muted = true;
    expect(audible(ctx)).toEqual([]);
    sfx.play('lock');
    expect(audible(ctx)).toEqual([]);
  });

  it('plays again once sound is back on, without bringing back what was cut', () => {
    const speaker = new Speaker();
    const sfx = new Sfx(speaker);
    speaker.unlock();
    const ctx = FakeContext.last!;
    sfx.play('levelUp', 0.32);
    const cut = [...ctx.sources];
    speaker.muted = true;
    speaker.muted = false;
    sfx.play('menuSelect');
    const heard = audible(ctx);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.some((source) => cut.includes(source))).toBe(false);
  });

  describe('for four rows', () => {
    /** When each note of a sound starts, from its first, and how high it is. */
    const notesOf = (name: SoundName) => {
      const speaker = new Speaker();
      speaker.unlock();
      new Sfx(speaker).play(name);
      const heard = FakeContext.last!.sources.map((source) => ({ at: source.startedAt!, hz: source.hz! }));
      const first = Math.min(...heard.map(({ at }) => at));
      return heard.map(({ at, hz }) => ({ at: at - first, hz })).sort((a, b) => a.at - b.at || a.hz - b.hz);
    };

    it("goes over and over on the flash's beat, five times as in 1989, and then has a second part", () => {
      const notes = notesOf('clear4');
      const beat = (n: number) =>
        notes
          .filter(({ at }) => at > (n - 0.25) * FOUR_ROWS_BEAT_S && at < (n + 0.75) * FOUR_ROWS_BEAT_S)
          .map(({ hz }) => Math.round(hz));
      expect(beat(0)).toHaveLength(3);
      for (const n of [1, 2, 3, 4]) {
        expect(beat(n)).toEqual(beat(0));
      }
      const second = notes.filter(({ at }) => at > 4.75 * FOUR_ROWS_BEAT_S);
      expect(second.length).toBeGreaterThan(0);
      expect(second.some(({ hz }) => beat(0).includes(Math.round(hz)))).toBe(false);
    });

    it('sounds like nothing fewer rows do', () => {
      const opening = new Set(
        notesOf('clear4')
          .map(({ hz }) => Math.round(hz))
          .slice(0, 3),
      );
      for (const name of ['clear1', 'clear2', 'clear3'] as const) {
        expect(opening.has(Math.round(notesOf(name)[0]!.hz))).toBe(false);
      }
    });
  });
});
